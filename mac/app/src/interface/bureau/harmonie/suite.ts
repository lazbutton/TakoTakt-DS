// La suite d'accords que suivent tous les bras, en haut de COMPO ; la tonalité au bout. `suite` de la maquette
// (outils/maquettes_bureau/source/compo.js). Chaque accord est large de ce qu'il dure. Cliquer l'ouvre à droite, recliquer
// ramène au son ; tirer l'allonge, d'un temps à la fois. Au-delà de huit, deux rangées : les seize se lisent toujours.
//
// C'est la suite de la section qu'on entend, lue à la place d'A (./accord.svelte.ts) : ses accords s'y comptent de 0.
import { NOMBRES, reglage } from '../../../gen/registre';
import { auMorceau, type Projet } from '../../../modele';
import {
  ACCORDS_MAX,
  apres,
  fondamentaleDe,
  lAccord,
  largeurs,
  nomDe,
  qualiteDe,
  tempsDe,
} from '../../bras/chords/loi';
import { rangAuPas } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { ouSuite } from '../../etat/suite.svelte';
import { CHORDS } from '../../textes/bras-chords';
import type { Contexte } from '../page';
import { BLANC, CLAIR, FOND, grain, largeurNombre, lib, MOT, mot, nombre, plus, trait } from '../traits';
import { accord } from './accord.svelte';
import { cote } from './cote.svelte';
import { enLettres } from './nom';

/** Sa hauteur, en unités. */
export const SUITE = 42;
/** Ce que prennent la tonalité, au bout, et le + avant elle. */
const [TON, PLUS] = [62, 26] as const;
const PAR_RANG = 8;
/** Un temps de plus, en unités tirées. */
const PAR_TEMPS = 14;
/** Une double croche, en impulsions. */
const DOUBLE = 6;
const DUREE = reglage('accord.duree');
const TONIQUES = reglage('morceau.tonique').choix;

export function suite(X: Contexte, l: number, h: number): void {
  // Un accord se lit tel qu'il est écrit : une idée ne touche jamais la suite.
  const { vue: p, nombre: n } = accord;
  const rangs = n > PAR_RANG ? 2 : 1;
  const parRang = Math.ceil(n / rangs);
  const joue = X.joue ? rangAuPas(atelier.projet, X.pasEntier) % NOMBRES.accords : -1;
  const large = l - TON - (n < ACCORDS_MAX ? PLUS : 0);
  const r = h / rangs;
  for (let i = 0; i < rangs; i++) {
    const ks = Array.from({ length: Math.min(parRang, n - i * parRang) }, (_, k) => i * parRang + k);
    const temps = ks.map((k) => tempsDe(lAccord(p, k)));
    // Une dernière rangée moins pleine garde la mesure de la première.
    const ls = largeurs(temps, (large * ks.length) / parRang, Math.min(24, large / parRang));
    let x = 0;
    for (const [j, k] of ks.entries()) {
      const w = ls[j] ?? 0;
      unAccord(X, p, k, x, i * r, w, r, k === joue);
      x += w;
    }
  }
  if (n < ACCORDS_MAX) {
    plus(X.E, large + PLUS / 2, h / 2 - 1, MOT, 4.5);
    X.cible(large, 0, PLUS, h, {
      nom: 'un accord de plus',
      faire: () => {
        accord.faire((q, [k = 0]) => [{ op: 'inserer_accord', rang: k + 1, accord: apres(q, k) }, k + 1]);
        cote.montrer('accord');
        accord.choisir(accord.place, true);
      },
    });
  }
  laTonalite(X, l, h);
}

function unAccord(X: Contexte, p: Projet, k: number, x: number, y: number, l: number, h: number, joue: boolean): void {
  const { E } = X;
  const a = lAccord(p, k);
  const la = cote.nom === 'accord' && k === accord.place;
  const nom = enLettres(nomDe(fondamentaleDe(a), qualiteDe(a)));
  // Toujours en lettres fines : les petites capitales écriraient « m7 » comme « M7 ».
  const z = Math.min(h > 30 ? 2 : 1.15, (l - 8) / largeurNombre(nom, 2, 1));
  const bas = y + h - 4;
  nombre(E, x + 4, y + (h > 30 ? h / 2 - 3 : 7) - 4.5 * z, nom, { z, n: la || joue ? BLANC : MOT });
  const gris = la ? BLANC : joue ? CLAIR : FOND;
  trait(E, [[x + 1, bas - (h > 30 ? 5 : 3)], [x + 1, bas], [x + l - 5, bas]], gris, { gras: la ? 1.1 : 0.8 }); // prettier-ignore
  if (joue) grain(E, x + 1 + (l - 6) * partFaite(p, X.pasEntier), bas, BLANC, 1.4);
  X.cible(x, y, l, h, {
    nom: `accord ${k + 1}`,
    curseur: 'pointer',
    faire: () => {
      if (la) return cote.montrer('son');
      cote.montrer('accord');
      accord.choisir(k);
    },
    valeur: () => tempsDe(a),
    glisser: (d, v0, g) => {
      const v = Math.min(Math.max(Math.round(v0 + d / PAR_TEMPS), DUREE.min), DUREE.max);
      accord.allonger(k, v, g.numero);
    },
  });
}
/** Où en est l'accord qui joue, de 0 à 1. */
function partFaite(p: Projet, pas: number): number {
  const durees = Array.from({ length: accord.nombre }, (_, k) => 4 * tempsDe(lAccord(p, k)));
  const total = durees.reduce((s, x) => s + x, 0);
  let reste = total > 0 ? Math.max(pas - ouSuite().depuis / DOUBLE, 0) % total : 0;
  for (const d of durees) {
    if (reste < d) return reste / d;
    reste -= d;
  }
  return 0;
}

/** Au bout : la tonique et la gamme. Cliquer montre les réglages du morceau. */
function laTonalite(X: Contexte, l: number, h: number): void {
  const la = cote.nom === 'morceau';
  const v = (id: 'morceau.tonique' | 'morceau.mode'): number => atelier.valeur(auMorceau(id));
  mot(X.E, l, h / 2 - 9, TONIQUES[v('morceau.tonique')] ?? '', { a: 'd', n: la ? BLANC : CLAIR });
  lib(X.E, l, h / 2 + 4, CHORDS.gammes[v('morceau.mode')] ?? '', { a: 'd', n: la ? CLAIR : MOT, z: 1.25 });
  X.cible(l - TON + 12, 0, TON - 8, h, {
    nom: 'la tonalité',
    faire: () => cote.basculer('morceau', 'morceau.tonique'),
  });
}
