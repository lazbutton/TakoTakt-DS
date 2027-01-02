// Qui bouge quoi : une ligne par lien, « LFO 2 → CUTOFF +25 ». L'enveloppe et la force d'une note y sont aussi, qui sont des
// réglages et non des fils (quiBouge de ../liens.ts). Un clic mène au réglage ; ce qui ne se voit sur aucune page ne se clique pas.
import { nomDeLaSource } from '../../../etabli/sections/sound/etapes/motion/liens';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { CLAIR, coupe, FAIBLE, largeurMot, lib, MOT, trait } from '../../traits';
import { montre, son } from '../etat.svelte';
import { ouSeRegle, quiBouge } from '../liens';
import { allerVoir, type Aller } from './aller';
import { autour, TITRE, titre } from './communs';
import { suite } from './suite.svelte';

/** Une ligne, au plus serré : vingt-quatre points dans la plus petite fenêtre. */
const LIGNE = 20;
const Z = 1.35;

export function quiBougeQuoi(X: Contexte, l: number, h: number, aller: Aller = allerVoir): void {
  const { E } = X;
  const { tranche } = son;
  titre(X, l, T.quiBouge);
  const p = montre();
  const ligne = autour(l);
  const tous = quiBouge(p, tranche);
  const places = Math.max(Math.floor((h - TITRE) / LIGNE), 1);
  if (tous.length === 0) return void lib(E, 0, TITRE + LIGNE / 2 - 3.5, T.rienNeBouge, { n: FAIBLE, z: Z });
  // Plus que de place : la dernière ligne mène à la suite.
  const tient = tous.length <= places;
  const de = tient ? 0 : suite.debut(tranche, tous.length);
  const vus = tous.slice(de, de + (tient ? places : Math.max(places - 1, 1)));
  vus.forEach((b, i) => {
    const y = TITRE + i * LIGNE;
    const m = y + LIGNE / 2;
    const source = T.sources[b.source] ?? nomDeLaSource(b.source).toUpperCase();
    let x = lib(E, 0, m - 3.5, source, { n: MOT, z: Z }) + 5;
    trait(E, [[x, m], [x + 9, m]], MOT, { gras: 0.6 }); // prettier-ignore
    trait(E, [[x + 6, m - 2.5], [x + 9, m], [x + 6, m + 2.5]], MOT, { gras: 0.6 }); // prettier-ignore
    x += 15;
    const combien = b.combien === null ? '' : ` ${b.combien > 0 ? '+' : ''}${b.combien}`;
    const reste = l - x;
    const nom = (largeurMot(b.cible + combien, Z) <= reste ? b.cible : b.court).toUpperCase();
    lib(E, x, m - 3.5, coupe(nom, reste - largeurMot(combien, Z), Z) + combien, { n: CLAIR, z: Z });
    X.cible(ligne.x, y, ligne.l, LIGNE, {
      nom: `qui ${b.cle}`,
      curseur: 'pointer',
      faire: () => {
        const ou = ouSeRegle(montre(), b.adresse);
        if (ou !== null) aller(ou);
      },
    });
  });
  if (tient) return;
  const y = TITRE + vus.length * LIGNE;
  lib(E, 0, y + LIGNE / 2 - 3.5, T.deplus(tous.length - vus.length), { n: MOT, z: Z });
  X.cible(ligne.x, y, ligne.l, LIGNE, {
    nom: 'qui, la suite',
    faire: () => suite.montrer(tranche, de + vus.length < tous.length ? de + vus.length : 0),
  });
}
