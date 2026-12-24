// TakoTakt Atelier : lance l'app entière pour un essai. Fenêtre cachée, moteur sans carte son,
// données dans mac/build/essais-app/ : rien ne se voit, rien ne s'entend, rien ne sort du worktree.
import { spawn, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import electron from 'electron';

import type { Ordre, ResultatEssai } from '../../src/principal/essai';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
/** L'app compilée par « npm run construire ». */
export const APP = join(BUILD, 'app');
/** Le moteur compilé par « make -C mac moteur », ou celui que dit ATELIER_AUTRE_MOTEUR (comparer avant et après). */
export const MOTEUR = process.env['ATELIER_AUTRE_MOTEUR'] ?? join(BUILD, 'moteur', 'atelier-moteur');
/** Un moteur d'essai qui parle le protocole et rejoue une télémétrie écrite d'avance (ATELIER_MOTEUR). */
export const FAUX_MOTEUR = join(import.meta.dirname, 'faux-moteur.ts');

export { attendreLaFin, vivant } from './processus';

export interface Lancee {
  processus: ChildProcess;
  /** Le dossier de cet essai : sa capture, son résultat, les données de l'app. */
  dossier: string;
  capture: string;
  /** Ce que l'app a vu, une fois qu'elle l'a écrit. */
  resultat(): Promise<ResultatEssai>;
  /** Le code de sortie de l'app, quand elle a fini (null : tuée). */
  fin: Promise<number | null>;
  /** Donne un ordre à l'app restée ouverte (ATELIER_RESTE=1) ; rend sa réponse. */
  demander(ordre: Ordre): Promise<unknown>;
  /** Exécute ce code dans la page ; rend sa valeur (une promesse est attendue). window.atelier y est. */
  page<T>(code: string): Promise<T>;
  /** Attend que cette expression de la page soit vraie ; rend sa valeur. */
  quand<T>(expression: string): Promise<T>;
  /** Ce que l'app et le moteur ont écrit sur leur sortie d'erreur. */
  journal(): string;
}

/**
 * ATELIER_JOURNAL=1 : ce que le moteur reçoit, avec la trame où chaque message arrive, dans messages.txt du dossier de
 * l'essai. De quoi rejouer une panne sans l'app (mac/moteur/essais/garde/LISEZMOI.md). L'app ne sait pas qu'on écoute :
 * son moteur est un script, qui devient le vrai. (L'import et l'export le lancent aussi, sans prise : rien à y noter.)
 */
function moteurQuiNote(dossier: string): string {
  const chemin = join(dossier, 'moteur-qui-note.sh');
  writeFileSync(
    chemin,
    `#!/bin/sh
if [ "$1" = --prise ]; then set -- "$@" --journal "${join(dossier, 'messages.txt')}"; fi
exec "${MOTEUR}" "$@"
`,
    { mode: 0o755 },
  );
  return chemin;
}

/** Les deux fenêtres de l'app, comme src/interface/etat/modes.svelte.ts. */
export type Fenetre = 'modes' | 'lieux';
/** La page montre-t-elle celle à deux modes ? */
const A_MODES = `document.querySelector('.fenetre.modes') !== null`;

/**
 * Lance l'app en mode d'essai. « nom » : le dossier de l'essai, unique. « fenetre » : celle qu'il lui faut. Sans rien,
 * celle des quatre lieux, d'avant la bascule (S114), qu'il ouvre comme on le ferait, par le menu Présentation, avant le
 * premier ordre ; 'modes' : celle à deux modes ; null : celle qui s'ouvre, quelle qu'elle soit. (Une app qui ne reste
 * pas ouverte montre celle-là.)
 */
export function lancerApp(nom: string, env: Record<string, string> = {}, fenetre: Fenetre | null = 'lieux'): Lancee {
  const dossier = join(BUILD, 'essais-app', `${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const capture = join(dossier, 'fenetre.png');
  const ou = join(dossier, 'resultat.json');
  // L'app empaquetée (essais/paquet/) : son programme, qui sait où sont son interface et son moteur. Sinon l'app
  // construite dans build/app/, lancée par l'Electron des dépendances.
  const paquet = process.env['ATELIER_PAQUET'];
  // Sous Node, le paquet electron donne le chemin de son programme.
  const programme =
    paquet === undefined
      ? (electron as unknown as string)
      : join(paquet, 'Contents', 'MacOS', basename(paquet, '.app'));
  const sortie = join(dossier, 'journal.txt');
  const versJournal = openSync(sortie, 'w');
  const args = ['--force-device-scale-factor=1', '--force-color-profile=srgb', ...(paquet === undefined ? [APP] : [])];
  const processus = spawn(programme, args, {
    env: {
      ...process.env,
      ATELIER_ESSAI: '1',
      ATELIER_DONNEES: join(dossier, 'donnees'),
      ATELIER_CAPTURE: capture,
      ATELIER_RESULTAT: ou,
      ...(paquet === undefined
        ? { ATELIER_MOTEUR: process.env['ATELIER_JOURNAL'] === '1' ? moteurQuiNote(dossier) : MOTEUR }
        : {}),
      ...env,
    },
    // Le dernier : le canal des ordres (voir src/principal/essai.ts).
    stdio: ['ignore', versJournal, versJournal, 'ipc'],
  });
  closeSync(versJournal);
  const fin = new Promise<number | null>((ok) => processus.once('exit', (code) => ok(code)));
  const resultat = async (): Promise<ResultatEssai> => {
    for (;;) {
      if (existsSync(ou)) {
        try {
          return JSON.parse(readFileSync(ou, 'utf8')) as ResultatEssai;
        } catch {
          // Pas encore écrit en entier.
        }
      }
      if (processus.exitCode !== null || processus.signalCode !== null) {
        if (existsSync(ou)) return JSON.parse(readFileSync(ou, 'utf8')) as ResultatEssai;
        throw new Error(`l'app a fini (${processus.exitCode}) sans écrire son résultat`);
      }
      await new Promise((suite) => setTimeout(suite, 50));
    }
  };
  let ordres = 0;
  const attendus = new Map<number, { ok: (valeur: unknown) => void; non: (e: Error) => void }>();
  let ouverte: () => void = () => undefined;
  const prete = new Promise<void>((ok) => (ouverte = ok));
  processus.on('message', (m: { pret?: true; n?: number; valeur?: unknown; erreur?: string }) => {
    if (m.pret === true) ouverte();
    const attendu = attendus.get(m.n ?? -1);
    attendus.delete(m.n ?? -1);
    if (m.erreur !== undefined) attendu?.non(new Error(m.erreur));
    else attendu?.ok(m.valeur);
  });
  const partie = fin.then(() => {
    for (const a of attendus.values()) a.non(new Error("l'app a fini sans répondre"));
    throw new Error("l'app a fini");
  });
  partie.catch(() => undefined);
  const envoyer = (ordre: Ordre): Promise<unknown> =>
    new Promise((ok, non) => {
      attendus.set(++ordres, { ok, non });
      processus.send({ n: ordres, ordre }, (e) => {
        if (e !== null) non(e);
      });
    });
  const lue = (code: string): Promise<unknown> => envoyer({ faire: 'page', code });
  const menee = prete.then(async () => {
    if (fenetre === null || (await lue(A_MODES)) === (fenetre === 'modes')) return;
    await envoyer({ faire: 'menu', id: 'fenetre' });
    while ((await lue(A_MODES)) !== (fenetre === 'modes')) await new Promise((suite) => setTimeout(suite, 20));
  });
  menee.catch(() => undefined);
  const demander = async (ordre: Ordre): Promise<unknown> => {
    await Promise.race([menee, partie]);
    return envoyer(ordre);
  };
  const page = <T>(code: string): Promise<T> =>
    (demander({ faire: 'page', code }) as Promise<T>).catch((e: unknown) => {
      // Electron ne dit pas quel code a échoué.
      throw new Error(`${e instanceof Error ? e.message : String(e)}\nle code : ${code.slice(0, 400)}`);
    });
  return {
    processus,
    dossier,
    capture,
    resultat,
    fin,
    demander,
    page,
    quand: (expression) =>
      page(`new Promise((ok) => {
        const voir = () => { const v = (${expression}); if (v) ok(v); else setTimeout(voir, 20); };
        voir();
      })`),
    journal: () => readFileSync(sortie, 'utf8'),
  };
}
