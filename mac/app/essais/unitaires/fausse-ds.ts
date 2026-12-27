// Une DS qui envoie un morceau par le Wi-Fi : le code de la vraie (source/coeur/colis.c), mené par essais/colis.c, que
// « make -C mac moteur » compile à côté du moteur. En vrai UDP, à la boucle locale.
import { spawn } from 'node:child_process';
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
