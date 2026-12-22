// TakoTakt Atelier : lance l'app entière pour un essai. Fenêtre cachée, moteur sans carte son,
// données dans mac/build/essais-app/ : rien ne se voit, rien ne s'entend, rien ne sort du worktree.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import electron from 'electron';

import type { ResultatEssai } from '../../src/principal/essai';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
/** L'app compilée par « npm run construire ». */
export const APP = join(BUILD, 'app');
/** Le moteur compilé par « make -C mac moteur ». */
export const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');

export interface Lancee {
  processus: ChildProcess;
  /** Le dossier de cet essai : sa capture, son résultat, les données de l'app. */
  dossier: string;
  capture: string;
  /** Ce que l'app a vu, une fois qu'elle l'a écrit. */
  resultat(): Promise<ResultatEssai>;
  /** Le code de sortie de l'app, quand elle a fini (null : tuée). */
  fin: Promise<number | null>;
}

/** Lance l'app en mode d'essai. « nom » : le dossier de l'essai, unique. */
export function lancerApp(nom: string, env: Record<string, string> = {}): Lancee {
  const dossier = join(BUILD, 'essais-app', `${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const capture = join(dossier, 'fenetre.png');
  const ou = join(dossier, 'resultat.json');
  // Sous Node, le paquet electron donne le chemin de son programme.
  const programme = electron as unknown as string;
  const processus = spawn(programme, ['--force-device-scale-factor=1', '--force-color-profile=srgb', APP], {
    env: {
      ...process.env,
      ATELIER_ESSAI: '1',
      ATELIER_DONNEES: join(dossier, 'donnees'),
      ATELIER_CAPTURE: capture,
      ATELIER_RESULTAT: ou,
      ATELIER_MOTEUR: MOTEUR,
      ...env,
    },
    stdio: 'ignore',
  });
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
  return { processus, dossier, capture, resultat, fin };
}

/** Ce processus tourne-t-il encore ? */
export function vivant(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Attend que ce processus ait fini ; rend faux s'il tourne toujours après « patience » millisecondes. */
export async function attendreLaFin(pid: number, patience = 20_000): Promise<boolean> {
  for (let t = 0; t < patience; t += 50) {
    if (!vivant(pid)) return true;
    await new Promise((suite) => setTimeout(suite, 50));
  }
  return !vivant(pid);
}
