// La grille d'une mélodie et d'une basse : une ligne par note de la gamme, ou par degré de l'accord ; une colonne par pas.
// `grille` de la maquette (outils/maquettes_bureau/source/compo.js). Ce que fait la souris : souris.ts.
import { rangEnTour, tourDe } from '../../../modele';
import { nomDeNote } from '../../composants/touches';
import { enPhrase } from '../../ecrans/pas/phrase';
import { jouee, luA } from '../../bras/pas/jouee';
import { seTait } from '../../bras/pas/tours';
import { atelier } from '../../etat/atelier.svelte';
import { GRILLE as T } from '../../textes/bureau-grille';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import {
  BLANC,
  CLAIR,
  couleurDuBras,
  FAIBLE,
  FOND,
  grain,
  lib,
  MOT,
  mot,
  pave,
  semis,
  trait,
  type Teinte,
} from '../traits';
import { entendreUneNote } from './entendre';
import { ecriture } from './etat.svelte';
import { DEGRES, ecrit, estLaTonique, futJoue, hauteurDeLaLigne, ligneDe, notes, pasDe, type Note, type Vue } from './loi'; // prettier-ignore
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from './souris';

/** Les noms des lignes, à gauche. */
export const NOMS = 40;
/** Une ligne d'une mélodie : jamais moins de tant, ni moins de neuf lignes. */
const [LIGNE, AU_MOINS, AU_PLUS] = [17, 9, 22] as const;
/** Le bout droit d'une note, qui l'allonge : huit unités, et jamais plus de la moitié d'un pas court. */
const BOUT = 8;

export const lignesDe = (v: Vue, h: number): number =>
  v.sorte === 'degre' ? DEGRES.length : Math.min(Math.max(Math.floor(h / LIGNE), AU_MOINS), AU_PLUS);
const hautDe = (v: Vue, lignes: number): number => (v.sorte === 'note' ? ecriture.haut(v, lignes) : 0);

/** Où passe la lecture dans la phrase qu'on montre, en pas entiers ; null : à l'arrêt, ou elle joue une autre lettre. */
export function tete(X: Contexte, v: Vue): number | null {
  if (!X.joue || jouee(v.tranche) !== v.depart) return null;
  const piste = atelier.projet.pistes[v.tranche];
  if (piste === undefined) return null;
  const w = Math.floor(luA(atelier.projet, v.tranche, enPhrase(piste, 0), X.pasEntier));
  return rangEnTour(v.depart, w, tourDe(piste));
}
/** Ce que l'app propose et qui n'est pas écrit : les autres se voient d'un trait plein. */
export function neuves(v: Vue): (x: Note) => boolean {
  if (atelier.essai === null) return () => false;
  const ecrites = new Set(ecriture.ecrites(v).map((x) => `${x.k} ${x.hauteur} ${x.duree} ${x.velocite}`));
  return (x) => !ecrites.has(`${x.k} ${x.hauteur} ${x.duree} ${x.velocite}`);
}
export const teinteDuBras = (tranche: number): Teinte | null =>
  atelier.entendues[tranche] === false ? null : couleurDuBras(bureau.place);

// --- Les noms ----------------------------------------------------------------------------------------------------

export function hauteurs(X: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  if (v === null) return;
  const nb = lignesDe(v, h);
  const haut = hautDe(v, nb);
  const r = h / nb;
  const prises = new Set(ecriture.sel);
  const la = new Set(notes(v).filter((x) => prises.has(x.c)).map((x) => x.hauteur)); // prettier-ignore
  for (let i = 0; i < nb; i++) {
    const n = hauteurDeLaLigne(v, haut, i);
    const nom = v.sorte === 'degre' ? (T.degres[n] ?? '') : nomDeNote(n);
    lib(X.E, 0, (i + 0.5) * r - 3.2, nom, {
      n: la.has(n) ? BLANC : estLaTonique(v, haut, i) ? CLAIR : v.sorte === 'degre' ? MOT : FAIBLE,
      z: 1.25,
    });
  }
  if (v.sorte !== 'note') return;
  // Cliquer la fait entendre ; tirer, ou la molette, fait défiler.
  X.cible(-4, 0, l + 4, h, {
    nom: 'hauteurs',
    curseur: 'ns-resize',
    valeur: () => hautDe(v, nb),
    faire: (g) => entendreUneNote(v.tranche, hauteurDeLaLigne(v, hautDe(v, nb), Math.floor(g.y / r))),
    glisser: (_, haut0, g) => ecriture.defiler(v, nb, haut0 + Math.round(g.dy / r)),
    molette: (crans) => ecriture.defiler(v, nb, hautDe(v, nb) + crans),
  });
}

// --- La grille ------------------------------------------------------------------------------------------------------

export function grille(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const nb = lignesDe(v, h);
  const haut = hautDe(v, nb);
  const [w, r] = [l / v.n, h / nb];

  for (let k = 0; k <= v.n; k += 4)
    trait(E, [[k * w, 0], [k * w, h]], k % 16 === 0 ? 4 : 2, { gras: 0.6 }); // prettier-ignore
  const fond: Record<'temps' | 'pas' | 'muet', [number, number][]> = { temps: [], pas: [], muet: [] };
  for (let i = 0; i < nb; i++) {
    const m = (i + 0.5) * r;
    if (estLaTonique(v, haut, i)) trait(E, [[0, m], [l, m]], 1.6, { gras: 0.5 }); // prettier-ignore
    for (let k = 0; k < v.n; k += v.n > 32 ? 2 : 1)
      fond[k >= v.lus ? 'muet' : k % 4 === 0 ? 'temps' : 'pas'].push([(k + 0.5) * w, m]);
  }
  semis(E, fond.muet, 1.4);
  semis(E, fond.pas, 2.6);
  semis(E, fond.temps, 4);
  const ici = tete(X, v);
  if (ici !== null && ici < v.n) trait(E, [[ici * w, 0], [ici * w, h]], CLAIR, { gras: 0.7 }); // prettier-ignore

  const prises = new Set(ecriture.sel);
  const neuve = neuves(v);
  const teinte = teinteDuBras(v.tranche);
  finDeLaPhrase(X, v, w, 0, h, v.lus, teinte);
  const toutes = notes(v);
  for (const x of toutes) {
    const y = ligneDe(v, haut, x.hauteur);
    if (y < -0.5 || y > nb - 0.5) auBord(X, (x.k + 0.5) * w, y < 0 ? 1.5 : h - 1.5, y < 0 ? 1 : -1, teinte);
    else uneNote(X, x, (y + 0.5) * r, w, r, tue(X, v, x) ? null : teinte, prises.has(x.c), neuve(x), x.k >= v.lus);
  }
  if (toutes.length === 0) invite(X, l, h);
  cadreDeChoix(X, w, r);

  const s: Surface = { lignes: nb, haut, bout: Math.min(BOUT / w, 0.5) };
  const ou = (x: number, y: number): Ici => ({ k: x / w, l: Math.min(Math.max(y / r, 0), nb - 1e-6), force: 0 });
  X.cible(0, 0, l, h, {
    nom: 'grille',
    nue: true,
    curseur: ecriture.choisit ? 'cell' : 'crosshair',
    suivre: (x, y, debut, numero, g) => (debut ? commencer(s, ou(x, y), numero, g) : suivre(ou(x, y), g)),
    lacher,
    droit: (g) => oterSous(s, ou(g.x, g.y), g.numero),
    ...(v.sorte === 'note' ? { molette: (crans: number) => ecriture.defiler(v, nb, hautDe(v, nb) + crans) } : {}),
  });
}

/** La boucle finit avant ce qu'on voit : un trait dit où ; ce qui vient après ne joue pas, et s'éteint. */
export function finDeLaPhrase(
  { E }: Contexte,
  v: Vue,
  w: number,
  haut: number,
  bas: number,
  lus: number,
  teinte: Teinte | null,
): void {
  if (lus >= v.n) return;
  trait(E, [[lus * w, haut], [lus * w, bas]], teinte === null ? FAIBLE : MOT + 2, { gras: 1.1, teinte }); // prettier-ignore
}
/** L'encre de ce qui est écrit après la fin ; choisi, il se voit encore. */
export const apresLaFin = (prise: boolean): number => (prise ? MOT : FOND);

/** Ce n'est pas son tour : la note s'éteint, le temps de ce passage. */
export const tue = (X: Contexte, v: Vue, x: Note): boolean =>
  X.joue && seTait(x.condition, v.tranche, pasDe(ecrit(v, x.c)), X.pasEntier, futJoue(v, x.c));

/** Un pavé aussi long que sa note. En tirets : elle est proposée, ou ne joue pas toujours. */
function uneNote(
  { E }: Contexte,
  x: Note,
  m: number,
  w: number,
  r: number,
  teinte: Teinte | null,
  prise: boolean,
  neuve: boolean,
  apres: boolean,
): void {
  const e = Math.min(5.4, r / 2 - 1.8);
  const [a, long] = [x.k * w + 1, Math.max(e * 1.2, x.duree * w - 2)];
  const rayon = Math.min(e, long / 2);
  const n = apres ? apresLaFin(prise) : prise ? BLANC : teinte === null ? FAIBLE : 7 + (8 * x.velocite) / 127;
  const sienne = apres ? null : teinte;
  trait(E, pave(a, m - e, long, 2 * e, rayon), n, {
    teinte: prise ? null : sienne,
    gras: prise ? 1.3 : 0.9,
    tirets: neuve || x.chance < 100 || x.condition !== 0 ? [2.4, 2.4] : null,
  });
  if (prise) trait(E, [[a + rayon, m], [a + long - rayon, m]], n, { teinte: sienne, gras: 1.4 }); // prettier-ignore
  for (let i = 1; i < x.roulement; i++) {
    const xx = a + (long * i) / x.roulement;
    trait(E, [[xx, m - e + 1.5], [xx, m + e - 1.5]], n, { teinte: sienne, gras: 0.8 }); // prettier-ignore
  }
  if (x.verrou) grain(E, a + rayon, m, apres ? n : BLANC, 1.1);
}
/** Au-delà des lignes qu'on voit : une flèche au bord, dans sa colonne. */
const auBord = ({ E }: Contexte, x: number, y: number, s: 1 | -1, teinte: Teinte | null): void =>
  trait(E, [[x - 3, y + 3 * s], [x, y], [x + 3, y + 3 * s]], CLAIR, { teinte }); // prettier-ignore

/** Rien d'écrit : deux mots, le temps d'une première note. */
export function invite({ E }: Contexte, l: number, h: number): void {
  E.vider(l / 2 - 92, h / 2 - 12, 184, 24);
  mot(E, l / 2, h / 2 - 5, T.ecrire, { a: 'c', n: MOT });
}
export function cadreDeChoix({ E }: Contexte, w: number, r: number): void {
  const c = ecriture.cadre;
  if (c === null) return;
  const [a, b] = [c.k0 * w, c.l0 * r];
  trait(E, pave(a, b, Math.max(3, c.k1 * w - a), Math.max(3, c.l1 * r - b), 1), CLAIR, { tirets: [3, 2.4], gras: 0.8 }); // prettier-ignore
}
