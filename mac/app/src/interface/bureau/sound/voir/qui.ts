// Qui bouge quoi : une ligne par lien, « LFO 2 → CUTOFF +25 ». L'enveloppe et la force d'une note y sont aussi, qui sont des
// réglages et non des fils (quiBouge de ../liens.ts). Un clic mène au réglage ; ce qui ne se voit sur aucune page ne se clique pas.
import { nomDeLaSource } from '../../../etabli/sections/sound/etapes/motion/liens';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { CLAIR, coupe, FAIBLE, lib, MOT, trait } from '../../traits';
import { montre, son } from '../etat.svelte';
import { ouSeRegle, quiBouge } from '../liens';
import { allerVoir, type Aller } from './aller';
import { TITRE, titre } from './communs';

/** Une ligne, au plus serré : vingt-quatre points dans la plus petite fenêtre. */
const LIGNE = 20;
const Z = 1.35;

export function quiBougeQuoi(X: Contexte, l: number, h: number, aller: Aller = allerVoir): void {
  const { E } = X;
  const { tranche } = son;
  titre(X, l, T.quiBouge);
  const p = montre();
  const tous = quiBouge(p, tranche);
  const places = Math.max(Math.floor((h - TITRE) / LIGNE), 1);
  if (tous.length === 0) return void lib(E, 0, TITRE + LIGNE / 2 - 3.5, T.rienNeBouge, { n: FAIBLE, z: Z });
  const vus = tous.length > places ? places - 1 : tous.length;
  tous.slice(0, vus).forEach((b, i) => {
    const y = TITRE + i * LIGNE;
    const m = y + LIGNE / 2;
    const source = T.sources[b.source] ?? nomDeLaSource(b.source).toUpperCase();
    let x = lib(E, 0, m - 3.5, source, { n: MOT, z: Z }) + 5;
    trait(E, [[x, m], [x + 9, m]], MOT, { gras: 0.6 }); // prettier-ignore
    trait(E, [[x + 6, m - 2.5], [x + 9, m], [x + 6, m + 2.5]], MOT, { gras: 0.6 }); // prettier-ignore
    x += 15;
    const combien = b.combien === null ? '' : ` ${b.combien > 0 ? '+' : ''}${b.combien}`;
    const reste = l - x;
    lib(E, x, m - 3.5, coupe(b.cible.toUpperCase(), reste - combien.length * 6, Z) + combien, { n: CLAIR, z: Z });
    X.cible(0, y, l, LIGNE, {
      nom: `qui ${b.cle}`,
      curseur: 'pointer',
      faire: () => {
        const ou = ouSeRegle(montre(), b.adresse);
        if (ou !== null) aller(ou);
      },
    });
  });
  if (vus < tous.length)
    lib(E, 0, TITRE + vus * LIGNE + LIGNE / 2 - 3.5, T.deplus(tous.length - vus), { n: FAIBLE, z: Z });
}
