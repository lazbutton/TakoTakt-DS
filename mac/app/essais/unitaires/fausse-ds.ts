// Une DS qui envoie un morceau par le Wi-Fi : le code de la vraie (source/coeur/colis.c), mené par essais/colis.c, que
// « make -C mac moteur » compile à côté du moteur. En vrai UDP, à la boucle locale.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { BUILD } from './dossier';

/** Le morceau et les sons du Lab des vecteurs de l'import. */
export const VECTEURS = join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs', 'import');

/**
 * Envoie ce `.sds`, avec ceux des sons qu'il nomme qui sont dans ce dossier, en perdant « pertes » paquets sur cent dans
 * les deux sens. « fin » : ce que la DS en dit (« reçu… », « refusé… », « sans réponse… », « perdu… »).
 */
export function fausseDs(
  port: number,
  sds: string,
  sons = VECTEURS,
  pertes = 0,
): { fin: Promise<string>; tuer(): void } {
  const p = spawn(join(BUILD, 'moteur', 'atelier-fausse-ds'), ['ds', String(port), sds, sons, String(pertes)]);
  let dit = '';
  p.stdout.on('data', (o: Buffer) => (dit += o.toString()));
  return {
    fin: new Promise((ok, non) => {
      p.on('error', non);
      p.on('close', () => ok(dit.trim().split('\n').at(-1) ?? ''));
    }),
    tuer: () => void p.kill(),
  };
}

/**
 * Une DS qui attend un morceau du Mac, son vrai code (vers_atelier.c, stockage.c, mené par essais/recevoir.c), sa carte dans ce
 * dossier (créé s'il manque). « arret » : à tant pour cent, son utilisateur l'arrête. « fin » : « rangé moon_2 », « perdu »,
 * « arrêté », « illisible »…
 */
export function dsQuiAttend(
  port: number,
  carte: string,
  { pertes = 0, arret = 0, nom = 'Laz' }: { pertes?: number; arret?: number; nom?: string } = {},
): { fin: Promise<string>; tuer(): void } {
  mkdirSync(carte, { recursive: true });
  const args = ['ds', String(port), carte, String(pertes), String(arret), nom];
  const p = spawn(join(BUILD, 'moteur', 'atelier-ds-qui-attend'), args);
  let dit = '';
  p.stdout.on('data', (o: Buffer) => (dit += o.toString()));
  return {
    fin: new Promise((ok, non) => {
      p.on('error', non);
      p.on('close', () => ok(dit.trim().split('\n').at(-1)?.trim() ?? ''));
    }),
    tuer: () => void p.kill('SIGKILL'),
  };
}

/** Ce morceau, tel qu'une DS l'écrit et l'envoie : toujours à sa version d'aujourd'hui, la 11. De la 10, il n'y manquait que les
 * progressions B à H, des zéros (source/coeur/projet.h). */
export function telQueLEcritLaDs(sds: Uint8Array): Uint8Array {
  const [V10, V11] = [3632, 4312];
  if (sds.length !== V10) return sds;
  const o = new Uint8Array(V11);
  o.set(sds);
  const v = new DataView(o.buffer);
  v.setUint16(4, 11, true);
  v.setUint16(6, V11, true);
  return o;
}
