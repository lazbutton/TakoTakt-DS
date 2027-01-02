// La réponse des deux filtres, pour la dessiner : les lois de voix/filtres/lois.h et le tableau « Les types » de
// leur LISEZMOI, en TypeScript. Les types de la DS sont dessinés par le filtre d'état qu'ils imitent (la
// console calcule à 32 728,5 Hz : sa réponse diffère tout en haut). Essayé dans essais/unitaires/son-filtre.test.ts.

import { ouvertureDe } from '../../../modele';

/** Les choix de « filtre.type », dans l'ordre du registre. */
export const TYPE = {
  bas12: 0,
  bas24: 1,
  haut: 2,
  bande: 3,
  coupe: 4,
  peigne: 5,
  formant: 6,
  dsBas: 7,
  dsBande: 8,
  dsHaut: 9,
  aou: 10,
} as const;

export interface Filtre {
  actif: boolean;
  type: number;
  /** En Hz. */
  coupure: number;
  /** De 0 à 100 %. */
  reso: number;
  voyelle: number;
  bouche: number;
  /** La part du son filtré, de 0 à 100 %. */
  melange: number;
}

/** Un nombre complexe : [réel, imaginaire]. */
type C = [number, number];
const c = (re: number, im = 0): C => [re, im];
const plus = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const fois = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const par = (a: C, b: C): C => {
  const d = b[0] * b[0] + b[1] * b[1] || 1e-12;
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const echelle = (a: C, k: number): C => [a[0] * k, a[1] * k];
export const module_ = (a: C): number => Math.hypot(a[0], a[1]);

const AMORTI_NEGATIF = 0.05;
const RESO_ENTRETIEN = Math.SQRT2 / (Math.SQRT2 + AMORTI_NEGATIF);
/** Sous ce amortissement le dessin partirait au ciel : un filtre qui s'entretient se montre par une crête haute. */
const PLANCHER = 0.08;

const amortissement = (r: number): number => Math.max(Math.SQRT2 - (Math.SQRT2 + AMORTI_NEGATIF) * r, PLANCHER);
const amortissementCoupe = (r: number): number => Math.SQRT2 - (Math.SQRT2 - 0.02) * r;
const amortissementDs = (r: number): number => 2 - (2 - 5243 / 65536) * r;

/** Le filtre d'état : « bas », « haut », « bande » ou « coupe », à la fréquence s (en multiples de la coupure). */
function etat(sorte: 'bas' | 'haut' | 'bande' | 'coupe', f: number, fc: number, k: number): C {
  const s = c(0, f / fc);
  const s2 = fois(s, s);
  const bas = plus(plus(s2, echelle(s, k)), c(1));
  if (sorte === 'bas') return par(c(1), bas);
  if (sorte === 'haut') return par(s2, bas);
  // Sa crête vaut 1 / k : la résonance la monte.
  if (sorte === 'bande') return par(s, bas);
  return par(plus(s2, c(1)), bas);
}

interface Voyelle {
  readonly hz: readonly number[];
  readonly db: readonly number[];
}
const A: Voyelle = { hz: [730, 1250, 2550], db: [0, -5, -12] };
const E: Voyelle = { hz: [400, 2050, 2700], db: [0, -12, -14] };
const I: Voyelle = { hz: [280, 2250, 3000], db: [0, -16, -14] };
const O: Voyelle = { hz: [420, 820, 2500], db: [0, -9, -20] };
const OU: Voyelle = { hz: [300, 760, 2300], db: [0, -14, -24] };

/** Le formant « i » (0 à 2) à cette place, de 0 à 100 %, d'une voyelle à l'autre : sa fréquence et son niveau signé. */
function formantEntre(chemin: readonly Voyelle[], pour100: number, i: number): { hz: number; niveau: number } {
  const place = (Math.min(Math.max(pour100, 0), 100) * (chemin.length - 1)) / 100;
  const v = Math.min(Math.floor(place), chemin.length - 2);
  const t = place - v;
  const [a, b] = [chemin[v], chemin[v + 1]];
  const [fa, fb] = [a?.hz[i] ?? 1000, b?.hz[i] ?? 1000];
  const db = (a?.db[i] ?? 0) + ((b?.db[i] ?? 0) - (a?.db[i] ?? 0)) * t;
  return { hz: fa * (fb / fa) ** t, niveau: (i % 2 === 0 ? 1 : -1) * 10 ** (db / 20) };
}
/** La voyelle d'un Formant, de A à OU par É et I. */
export const formant = (voyelle: number, i: number): { hz: number; niveau: number } =>
  formantEntre([A, E, I, O, OU], voyelle, i);
/** La bouche d'un AOU, de OU (fermée) à A (ouverte) par O. */
export const formantDeLaBouche = (bouche: number, i: number): { hz: number; niveau: number } =>
  formantEntre([OU, O, A], bouche, i);
const leFormant = (x: Filtre, i: number): { hz: number; niveau: number } =>
  x.type === TYPE.aou ? formantDeLaBouche(x.bouche, i) : formant(x.voyelle, i);

/** La réponse d'un filtre à la fréquence f, sans son mélange. */
function reponseSeule(x: Filtre, f: number): C {
  const r = x.reso / 100;
  switch (x.type) {
    case TYPE.bas24: {
      const rho = Math.min(r / RESO_ENTRETIEN, 0.97);
      const retour = 4 * rho ** 4;
      const s = plus(c(0, f / x.coupure), c(1));
      const s2 = fois(s, s);
      return par(c(1 + retour), plus(fois(s2, s2), c(retour)));
    }
    case TYPE.haut:
      return etat('haut', f, x.coupure, amortissement(r));
    case TYPE.bande:
      return etat('bande', f, x.coupure, amortissement(r));
    case TYPE.coupe:
      return etat('coupe', f, x.coupure, amortissementCoupe(r));
    case TYPE.peigne: {
      const retour = Math.min(0.5 + 0.54 * r, 0.98);
      const a = (-2 * Math.PI * f) / x.coupure;
      const g = Math.sqrt(1 - Math.min(retour, 0.9) ** 2);
      // Le continu est ôté de la boucle, à 0,05 % de la coupure : cela se voit sous 60 Hz quand elle résonne.
      const tour = fois(par(c(0, f), c(0.0005 * x.coupure, f)), c(Math.cos(a), Math.sin(a)));
      return par(c(g), plus(c(1), echelle(tour, -retour)));
    }
    case TYPE.formant:
    case TYPE.aou: {
      const finesse = 2.5 * 12 ** r;
      const gain = Math.sqrt(finesse / 2.5);
      let somme = c(0);
      for (let i = 0; i < 3; i++) {
        const q = leFormant(x, i);
        somme = plus(somme, echelle(etat('bande', f, q.hz, 1 / finesse), (q.niveau * gain) / finesse));
      }
      return somme;
    }
    case TYPE.dsBas:
      return etat('bas', f, x.coupure, amortissementDs(r));
    case TYPE.dsBande:
      return etat('bande', f, x.coupure, amortissementDs(r));
    case TYPE.dsHaut:
      return etat('haut', f, x.coupure, amortissementDs(r));
    default:
      return etat('bas', f, x.coupure, amortissement(r));
  }
}

/** Ce qu'un filtre fait du son à la fréquence f : éteint, il laisse tout passer ; en série, son mélange y met
 * une part du son reçu. */
export function reponseDe(x: Filtre, f: number): C {
  if (!x.actif) return c(1);
  const m = x.melange / 100;
  return plus(c(1 - m), echelle(reponseSeule(x, f), m));
}

/** Les deux filtres ensemble. En série l'un reçoit l'autre ; en parallèle leurs sorties (à leur mélange) s'ajoutent,
 * et le son passe quand les deux sont éteints. */
export function reponse(filtres: readonly [Filtre, Filtre], parallele: boolean, f: number): C {
  const [un, deux] = filtres;
  if (!parallele) return fois(reponseDe(un, f), reponseDe(deux, f));
  if (!un.actif && !deux.actif) return c(1);
  let somme = c(0);
  for (const x of filtres) if (x.actif) somme = plus(somme, echelle(reponseSeule(x, f), x.melange / 100));
  return somme;
}

/** Le gain en dB, borné en bas. */
export const enDb = (z: C): number => 20 * Math.log10(Math.max(module_(z), 1e-6));

/** La réponse en dB à « n » fréquences réparties en octaves de min à max. */
export function courbe(
  filtres: readonly [Filtre, Filtre],
  parallele: boolean,
  min: number,
  max: number,
  n = 170,
): number[] {
  return Array.from({ length: n }, (_, i) => enDb(reponse(filtres, parallele, min * (max / min) ** (i / (n - 1)))));
}

/** La fréquence où se tient la pastille d'un filtre : sa coupure, ou le premier formant de sa voyelle. */
export const frequenceDe = (x: Filtre): number => (ouvertureDe(x.type) === 'coupure' ? x.coupure : leFormant(x, 0).hz);
