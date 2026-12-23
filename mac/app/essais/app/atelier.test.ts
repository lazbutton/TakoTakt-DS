// L'app entière avec le vrai moteur, sans carte son : elle lit une fausse carte de la R4, importe la vraie
// démo de la DS, la joue, coupe et isole une piste, enregistre, rouvre, exporte. Et elle ne se ferme pas
// sur un projet non enregistré sans demander.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { MsgNiveaux } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { IMPORTER } from '../../src/interface/textes/importer';
import { lireProjet, valeurDe } from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';
import { VUES_DU_CADRE } from '../../outils/galerie';
import { comparerAMaquette, type Zone } from '../captures/comparer';
import { lancerApp, montrerLInterface, MOTEUR, vivant, type Lancee } from './lancer';

const DEMO = join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds');
const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const s = JSON.stringify;

const ouvertes: Lancee[] = [];
afterEach(() => {
  for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
});

interface Essai {
  app: Lancee;
  dossier: string;
  projets: string;
  /** Touche le bouton, l'onglet ou la case de ce nom, une fois qu'on peut. */
  toucher(nom: string): Promise<void>;
  photo(nom: string): Promise<string>;
}

/** Ouvre l'app devant une carte R4 qui porte la démo, une copie plus ancienne et un fichier abîmé. */
async function ouvrir(nom: string, env: Record<string, string> = {}): Promise<Essai> {
  const dossier = join(BUILD, `atelier-${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  const projets = join(dossier, 'volumes', 'R4', 'takotakt', 'projets');
  mkdirSync(projets, { recursive: true });
  copyFileSync(DEMO, join(projets, 'demo.sds'));
  copyFileSync(DEMO, join(projets, 'demo_2.sds'));
  writeFileSync(join(projets, 'casse.sds'), 'rien de bon');
  ['demo', 'demo_2', 'casse'].forEach((f, i) => {
    const jour = new Date(Date.now() - i * 86_400_000);
    utimesSync(join(projets, `${f}.sds`), jour, jour);
  });
  const app = lancerApp(nom, { ATELIER_RESTE: '1', ATELIER_VOLUMES: join(dossier, 'volumes'), ...env });
  ouvertes.push(app);
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
  // Tout ce que dit le moteur, à partir de maintenant ; et de quoi trouver un bouton par son nom.
  await app.page(`(() => {
    window.recus = [];
    window.atelier.moteur.recevoir((lot) => window.recus.push(...lot));
    window.bouton = (nom) => [...document.querySelectorAll('button, [role=slider]')].find(
      (b) => !b.disabled && (b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0]) === nom);
  })()`);
  return {
    app,
    dossier,
    projets,
    toucher: async (quoi) => {
      await app.quand(`window.bouton(${s(quoi)}) !== undefined`);
      await app.page(`window.bouton(${s(quoi)}).click()`);
    },
    photo: async (quoi) => {
      const chemin = join(app.dossier, `${quoi}.png`);
      await app.demander({ faire: 'capture', chemin });
      return chemin;
    },
  };
}

const texte = (app: Lancee): Promise<string> => app.page('document.body.innerText');
/** Oublie ce que le moteur a dit jusqu'ici. */
const oublier = (app: Lancee): Promise<unknown> => app.page('void (window.recus.length = 0)');
const recus = async <T extends MessageDuMoteur['type']>(app: Lancee, type: T) =>
  (await app.page<MessageDuMoteur[]>('window.recus')).filter((m) => m.type === type) as Extract<
    MessageDuMoteur,
    { type: T }
  >[];
const crete = (m: MsgNiveaux, t: number): number => Math.max(m.tranches[t]?.crete_g ?? 0, m.tranches[t]?.crete_d ?? 0);
/** Le code d'une expression : la plus haute crête d'une tranche dans les n derniers niveaux reçus. */
const derniers = (n: number, t: number): string =>
  `Math.max(...window.recus.filter((m) => m.type === 'niveaux').slice(-${n}).map((m) => Math.max(m.tranches[${t}].crete_g, m.tranches[${t}].crete_d)))`;
const nombre = "window.recus.filter((m) => m.type === 'niveaux').length";
const MUETTE = -199;

/** Importe la démo : la fenêtre la montre, sans fichier. */
async function importer(e: Essai): Promise<void> {
  await e.toucher(CADRE.pistes.importer);
  await e.toucher(IMPORTER.importer(1));
  await e.app.quand(`document.body.innerText.includes(${s(CADRE.barre.deLaDs)})`);
}

describe('de la carte de la DS au WAV', () => {
  it('importe la démo, la joue, coupe, isole, enregistre, rouvre, exporte', async () => {
    const e = await ouvrir('jalon');
    const { app } = e;
    await e.photo('depart');

    // La carte
    await e.toucher(CADRE.pistes.importer);
    await app.quand(`document.body.innerText.includes(${s(IMPORTER.illisible)})`);
    await app.quand(`window.bouton(${s(IMPORTER.importer(1))}) !== undefined`);
    const vue = await texte(app);
    for (const t of [IMPORTER.projets(3), 'B majeur', '124,0', 'demo.sds', IMPORTER.scenes(6), 'Rond, Claire, 808']) {
      expect(vue, t).toContain(t);
    }
    const vraie = await e.photo('importer');
    // Ce qui ne dépend pas des projets de la carte est à sa place dans la vraie app aussi.
    const zones = VUES_DU_CADRE.find((v) => v.planche === 'Importer')?.zones ?? {};
    for (const nom of [
      'le titre et la source',
      'la console, sans ses écrans : la charnière',
      'les fils',
      'le nom, Écouter',
    ]) {
      expect(comparerAMaquette(vraie, 'Importer', { zone: zones[nom] as Zone }).part, nom).toBeLessThan(0.0005);
    }

    // Écouter, avant d'importer : c'est la démo qui joue, et le projet ouvert (vide) revient après.
    await e.toucher(IMPORTER.ecouter);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.lecture === 1 && m.pas_morceau > 2)`);
    await app.quand(`${derniers(1000, 7)} > -60`);
    await oublier(app);
    await e.toucher(IMPORTER.arreter);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.lecture === 0 && m.pas_morceau === 0)`);

    await e.toucher(IMPORTER.importer(1));
    await app.quand(`document.body.innerText.includes(${s(CADRE.barre.deLaDs)})`);
    expect(await texte(app)).toContain('Démo');
    await e.photo('importe');

    // Jouer : la position avance, les niveaux bougent, et l'écran le montre.
    await oublier(app);
    await e.toucher(CADRE.barre.lire);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.pas_morceau > 18)`);
    const places = await recus(app, 'position');
    const lues = places.filter((p) => p.lecture === 1).map((p) => p.pas_morceau);
    expect(lues.length).toBeGreaterThan(10);
    expect(lues.every((p, i) => i === 0 || p >= (lues[i - 1] ?? 0))).toBe(true);
    const niveaux = await recus(app, 'niveaux');
    for (const t of [0, 1, 2, 4, 7]) {
      const vus = niveaux.map((m) => crete(m, t));
      expect(Math.max(...vus), `tranche ${t}`).toBeGreaterThan(-40);
      expect(new Set(vus).size, `tranche ${t}`).toBeGreaterThan(3);
    }
    await app.quand(`/^2\\./.test(document.querySelector('.position').innerText)`);
    await e.photo('joue');

    // Couper la Basse : elle se tait, les autres non. La rétablir : elle revient.
    const [accords, basse] = ['Accords', 'Basse'];
    await e.toucher(CADRE.pistes.couper(basse));
    await app.quand(`${nombre} > 40 && ${derniers(20, 1)} < ${MUETTE} && ${derniers(20, 2)} > -60`);
    expect(await app.page(`window.bouton(${s(CADRE.pistes.couper(basse))}).getAttribute('aria-pressed')`)).toBe('true');
    await e.photo('coupe');
    await e.toucher(CADRE.pistes.couper(basse));
    await app.quand(`${derniers(20, 1)} > -60`);

    // Isoler les Accords : tout le reste se tait.
    await e.toucher(CADRE.pistes.seule(accords));
    await app.quand(
      `${[1, 2, 3, 4].map((t) => `${derniers(20, t)} < ${MUETTE}`).join(' && ')} && ${derniers(20, 0)} > -60`,
    );
    await e.photo('isole');

    // Annuler rend l'état d'avant, dans le moteur aussi.
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true }))`);
    await app.quand(`${derniers(20, 2)} > -60`);
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, shiftKey: true }))`);
    await app.quand(`${derniers(20, 2)} < ${MUETTE}`);

    // La barre d'espace arrête.
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }))`);
    await app.quand(`window.recus.filter((m) => m.type === 'position').at(-1).lecture === 0`);

    // Enregistrer, isolé comme il l'est ; rouvrir : le même projet, la même écoute seule.
    const fichier = join(e.dossier, 'Ma démo.atelier');
    await app.demander({ faire: 'dialogues', chemins: [fichier, fichier] });
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true }))`);
    await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.enregistre('Ma démo'))})`);
    const ecrit = lireProjet(readFileSync(fichier, 'utf8'));
    expect(valeurDe(ecrit, { tranche: 0, rang: 0, id: 'tranche.solo' })).toBe(1);
    expect(ecrit.nom).toBe('Démo');
    await e.toucher(CADRE.pistes.seule(accords));
    // Rétabli dans le projet ouvert, donc non enregistré : on enregistre encore, sans boîte cette fois.
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true }))`);
    for (;;) {
      const lu = lireProjet(readFileSync(fichier, 'utf8'));
      if (valeurDe(lu, { tranche: 0, rang: 0, id: 'tranche.solo' }) === 0) break;
      await new Promise((suite) => setTimeout(suite, 50));
    }
    await oublier(app);
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', metaKey: true }))`);
    // Le projet entier repart au moteur, qui répond par sa place, au début.
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.lecture === 0 && m.pas_morceau === 0)`);
    expect(await texte(app)).toContain('Ma démo');
    await oublier(app);
    await e.toucher(CADRE.barre.lire);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.pas_morceau > 4)`);
    for (const t of [0, 1, 2, 4]) await app.quand(`${derniers(1000, t)} > -60`);
    await e.toucher(CADRE.barre.arreter);

    // Exporter : le WAV du projet rouvert est celui du rendu de la DS, octet pour octet.
    const wav = join(e.dossier, 'Ma démo.wav');
    await app.demander({ faire: 'dialogues', chemins: [wav] });
    await e.toucher(CADRE.barre.exporter);
    await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.exporte('Ma démo.wav'))})`);
    const reference = join(e.dossier, 'reference.wav');
    execFileSync(MOTEUR, ['--rendre', DEMO, reference]);
    const [a, b] = [readFileSync(wav), readFileSync(reference)];
    expect(a.length).toBeGreaterThan(1_000_000);
    expect(a.equals(b)).toBe(true);

    // La carte n'a pas été touchée.
    expect(readdirSync(e.projets).sort()).toEqual(['casse.sds', 'demo.sds', 'demo_2.sds']);
    expect(readFileSync(join(e.projets, 'demo.sds')).equals(readFileSync(DEMO))).toBe(true);
    // Rien n'a été refusé au passage.
    expect(app.journal()).not.toMatch(/message refusé|Uncaught/);
  });

  it('joue la piste choisie au clavier du Mac et aux pads', async () => {
    const e = await ouvrir('clavier');
    const { app } = e;
    await importer(e);
    const appuyer = (type: 'keydown' | 'keyup', code: string): Promise<unknown> =>
      app.page(`window.dispatchEvent(new KeyboardEvent('${type}', { key: 'x', code: '${code}' }))`);
    await e.toucher('Basse');
    await oublier(app);
    await appuyer('keydown', 'KeyA');
    await app.quand(`${derniers(1000, 1)} > -60`);
    await e.photo('note');
    expect((await recus(app, 'niveaux')).every((m) => crete(m, 0) < MUETTE)).toBe(true);
    await appuyer('keyup', 'KeyA');
    await e.toucher('Batterie');
    await app.quand(`document.body.innerText.includes('Kick')`);
    await oublier(app);
    await appuyer('keydown', 'KeyS');
    await app.quand(`${derniers(1000, 4)} > -60`);
    await appuyer('keyup', 'KeyS');
    await e.photo('batterie');
  });

  it('importe plusieurs projets d’un coup, chacun dans son fichier', async () => {
    const e = await ouvrir('plusieurs');
    const { app } = e;
    await e.toucher(CADRE.pistes.importer);
    await app.quand(`document.body.innerText.includes(${s(IMPORTER.illisible)})`);
    await app.quand(
      `[...document.querySelectorAll('tbody tr')].filter((l) => l.innerText.includes('124,0')).length === 2`,
    );
    await e.toucher(IMPORTER.toutChoisir);
    expect(await texte(app)).toContain(IMPORTER.choisis(2));
    const dossier = join(e.dossier, 'projets');
    mkdirSync(dossier);
    writeFileSync(join(dossier, 'Démo.atelier'), 'déjà là');
    await app.demander({ faire: 'dialogues', chemins: [dossier] });
    await e.toucher(IMPORTER.importer(2));
    await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.importes(2, 'projets'))})`);
    expect(readdirSync(dossier).sort()).toEqual(['Démo 2.atelier', 'Démo 3.atelier', 'Démo.atelier']);
    expect(readFileSync(join(dossier, 'Démo.atelier'), 'utf8')).toBe('déjà là');
    expect(await texte(app)).toContain('Démo 2');
  });

  it('survit à la carte retirée pendant qu’on l’écoute', async () => {
    const e = await ouvrir('retiree');
    const { app } = e;
    await e.toucher(CADRE.pistes.importer);
    await e.toucher(IMPORTER.ecouter);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.lecture === 1)`);
    rmSync(join(e.dossier, 'volumes', 'R4'), { recursive: true });
    await app.quand(`document.body.innerText.includes(${s(IMPORTER.pasDeCarte)})`);
    await app.quand(`window.recus.filter((m) => m.type === 'position').at(-1).lecture === 0`);
    await e.photo('sans-carte');
  });

  it('un export coupé par la mort du moteur se dit, et le projet revient au moteur suivant', async () => {
    const e = await ouvrir('coupe');
    const { app } = e;
    await importer(e);
    const pid = ((await app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
    // Le moteur est figé avant la demande : l'export ne peut pas finir avant sa mort.
    process.kill(pid, 'SIGSTOP');
    await app.demander({ faire: 'dialogues', chemins: [join(e.dossier, 'jamais.wav')] });
    await e.toucher(CADRE.barre.exporter);
    process.kill(pid, 'SIGKILL');
    await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.exportCoupe)})`);
    await app.quand(`document.body.innerText.includes(${s(COQUE.moteur.reparti)})`);
    await oublier(app);
    await e.toucher(CADRE.barre.lire);
    for (const t of [0, 1, 4]) await app.quand(`${derniers(1000, t)} > -60`);
  });
});

describe('fermer sur un projet non enregistré', () => {
  const fermer = (app: Lancee, faire: 'fermer' | 'quitter'): void =>
    void app.demander({ faire }).catch(() => undefined);

  it('demande ; « Annuler » garde l’app, « Ne pas enregistrer » la ferme', async () => {
    const e = await ouvrir('fermer');
    const { app } = e;
    await importer(e);
    // Aucune réponse prévue : c'est « annuler ». L'app est toujours là, et son projet aussi.
    fermer(app, 'fermer');
    await app.page('new Promise((ok) => setTimeout(ok, 300))');
    fermer(app, 'quitter');
    await app.page('new Promise((ok) => setTimeout(ok, 300))');
    expect(await texte(app)).toContain('Démo');
    expect(((await app.demander({ faire: 'etat' })) as { moteur: { etat: string } }).moteur.etat).toBe('pret');
    await app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    fermer(app, 'fermer');
    expect(await app.fin).toBe(0);
  });

  it('« Enregistrer » écrit le projet, puis ferme ; la boîte refermée garde l’app', async () => {
    const e = await ouvrir('fermer-enregistrer');
    const { app } = e;
    await importer(e);
    // Enregistrer, puis la boîte « où » refermée sans réponse : rien n'est écrit, l'app reste.
    await app.demander({ faire: 'dialogues', chemins: ['enregistrer'] });
    fermer(app, 'quitter');
    await app.page('new Promise((ok) => setTimeout(ok, 500))');
    const fichier = join(e.dossier, 'gardé.atelier');
    await app.demander({ faire: 'dialogues', chemins: ['enregistrer', fichier] });
    fermer(app, 'quitter');
    expect(await app.fin).toBe(0);
    expect(existsSync(fichier)).toBe(true);
    expect(lireProjet(readFileSync(fichier, 'utf8')).nom).toBe('Démo');
  });

  it('demande aussi avant d’ouvrir un autre projet', async () => {
    const e = await ouvrir('remplacer');
    const { app } = e;
    await importer(e);
    await e.toucher(CADRE.pistes.importer);
    await e.toucher(IMPORTER.importer(1));
    await app.page('new Promise((ok) => setTimeout(ok, 300))');
    // « Annuler » : on est toujours dans Importer.
    expect(await texte(app)).toContain(IMPORTER.arrivent);
    await app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await e.toucher(IMPORTER.importer(1));
    await app.quand(`!document.body.innerText.includes(${s(IMPORTER.arrivent)})`);
  });
});
