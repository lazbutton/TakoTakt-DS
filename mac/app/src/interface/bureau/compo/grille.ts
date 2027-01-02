// La grille d'une mélodie et d'une basse : une ligne par note de la gamme, ou par degré de l'accord ; une colonne par pas.
// `grille` de la maquette (outils/maquettes_bureau/source/compo.js). Ce que fait la souris : souris.ts.
//
// Rien ici ne suit la lecture pas à pas : la tête et les éclats sont à part (reperes/tete.ts), et la grille ne se refait que si
// une note, un accord ou ce qu'on en voit a changé.
import { lesPistes, rangEnTour, sorteDe, tourDe } from '../../../modele';
import { nomDeNote } from '../../composants/touches';
import { enPhrase } from '../../ecrans/pas/phrase';
import { jouee, luA } from '../../bras/pas/jouee';
import { seTait } from '../../bras/pas/tours';
import { atelier } from '../../etat/atelier.svelte';
import { GRILLE as T } from '../../textes/bureau-grille';
import { bureau } from '../etat.svelte';
import type { Contexte, Geste } from '../page';
import {
  BLANC,
  CLAIR,
  couleurDuBras,
  FAIBLE,
  FOND,
  grain,
  largeurMot,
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
import { ecrit, estLaTonique, futJoue, hauteurDeLaLigne, ligneDe, pasDe, type Note, type Vue } from './loi';
import { filets, lumiereDeLaForce, plein } from './reperes/encre';
import { lignesDeLAccord, notesDesDegres } from './reperes/lois';
import { moment } from './reperes/moment.svelte';
import { hautDe, lignesDe, paveDe, type Pave } from './reperes/paves';
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from './souris';
import { glisser, grossir, lignesApres, zoom, type Fenetre } from './zoom.svelte';

export { NOMS } from './reperes/place';
/** Le bout droit d'une note, qui l'allonge : huit unités, et jamais plus de la moitié d'un pas court. */
const BOUT = 8;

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

/** Une ligne plus basse ne porte plus son nom, sauf la tonique. */
const LISIBLE = 7.4;

export function hauteurs(X: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  if (v === null) return;
  const nb = lignesDe(v, h);
  const haut = hautDe(v, nb);
  const r = h / nb;
  const prises = new Set(ecriture.sel);
  const la = new Set(ecriture.notes.filter((x) => prises.has(x.c)).map((x) => x.hauteur)); // prettier-ignore
  // Un petit trait devant chaque note de l'accord qui passe, à la teinte du bras des accords.
  const accord = moment.accords[moment.ici]?.classes ?? new Set<number>();
  for (const y of lignesDeLAccord(v, haut, nb, accord))
    trait(X.E, [[l - 5, (y + 0.5) * r - 2.2], [l - 5, (y + 0.5) * r + 2.2]], BLANC, { teinte: teinteDesAccords(), gras: 1.1 }); // prettier-ignore
  for (let i = 0; i < nb; i++) {
    const n = hauteurDeLaLigne(v, haut, i);
    const tonique = estLaTonique(v, haut, i);
    const dedans = v.sorte === 'note' && accord.has(n % 12);
    const m = (i + 0.5) * r;
    if (r < LISIBLE && !tonique) continue;
    const nom = v.sorte === 'degre' ? (T.degres[n] ?? '') : nomDeNote(n);
    lib(X.E, 0, m - 3.2, nom, {
      n: la.has(n) ? BLANC : tonique || dedans ? CLAIR : v.sorte === 'degre' ? MOT : FAIBLE,
      z: 1.25,
    });
  }
  if (v.sorte !== 'note') return;
  // Cliquer la fait entendre ; tirer, ou la molette, fait défiler ; ⌥ molette grossit.
  X.cible(-4, 0, l + 4, h, {
    nom: 'hauteurs',
    curseur: 'ns-resize',
    valeur: () => hautDe(v, nb),
    faire: (g) => entendreUneNote(v.tranche, hauteurDeLaLigne(v, hautDe(v, nb), Math.floor(g.y / r))),
    glisser: (_, haut0, g) => ecriture.defiler(v, nb, haut0 + Math.round(g.dy / r)),
    molette: (crans, g) => (g.alt ? enHauteur(v, h, crans, g.y) : ecriture.defiler(v, nb, hautDe(v, nb) + crans)),
  });
}
const teinteDesAccords = (): Teinte => {
  const p = atelier.projet;
  return couleurDuBras(lesPistes(p).find((x) => sorteDe(p, x.tranche) === 'accords')?.place ?? 1);
};

// --- La molette ---------------------------------------------------------------------------------------------------------

/** ⌥ molette : moins de lignes, ou plus ; celle qui est sous la souris y reste. */
function enHauteur(v: Vue, h: number, crans: number, y: number): void {
  const nb = lignesDe(v, h);
  const apres = lignesApres(nb, crans, h);
  if (v.sorte !== 'note' || apres === nb) return;
  const part = Math.min(Math.max(y / h, 0), 1);
  const haut = hautDe(v, nb);
  zoom.mettreLesLignes(v.tranche, v.n, apres);
  // Les lignes se choisissent d'abord pour leur nouveau nombre, puis se calent sous la souris.
  hautDe(v, apres);
  ecriture.defiler(v, apres, haut - Math.round(part * nb - part * apres));
}
/** Combien de crans de côté passent d'un bord à l'autre de ce qu'on voit. */
const TOURS = 16;
/** ⌘ : de côté, autour de la souris ; ⌥ : en hauteur ; de côté, elle glisse ; sinon, les lignes défilent. */
export function molette(v: Vue, l: number, h: number): (crans: number, g: Geste) => void {
  return (crans, g) => {
    const f = zoom.fenetre(v.tranche, v.n);
    if (g.cmd) return zoom.montrer(v.tranche, v.n, grossir(f, v.n, crans, g.x / l));
    if (g.alt) return enHauteur(v, h, crans, g.y);
    if (g.sens === 'x') return zoom.montrer(v.tranche, v.n, glisser(f, v.n, (g.dx * f.large) / TOURS));
    if (v.sorte !== 'note') return;
    const nb = lignesDe(v, h);
    ecriture.defiler(v, nb, hautDe(v, nb) + crans);
  };
}

// --- La grille ------------------------------------------------------------------------------------------------------

/** Les traits des temps, et les pas qu'on voit. */
export function temps(
  { E }: Contexte,
  v: Vue,
  f: Fenetre,
  w: number,
  h: number,
): readonly [premier: number, fin: number] {
  for (let k = Math.ceil(f.de / 4) * 4; k <= f.de + f.large + 1e-6; k += 4)
    trait(E, [[(k - f.de) * w, 0], [(k - f.de) * w, h]], k % 16 === 0 ? 4 : 2, { gras: 0.6 }); // prettier-ignore
  return [Math.floor(f.de), Math.min(Math.ceil(f.de + f.large), v.n)];
}

export function grille(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const nb = lignesDe(v, h);
  const haut = hautDe(v, nb);
  const f = zoom.fenetre(v.tranche, v.n);
  const [w, r] = [l / f.large, h / nb];

  const [premier, fin] = temps(X, v, f, w, h);
  const fond: Record<'temps' | 'pas' | 'muet', [number, number][]> = { temps: [], pas: [], muet: [] };
  const accords: [number, number, number][] = [];
  const saute = w < 6 ? 2 : 1;
  for (let i = 0; i < nb; i++) {
    const m = (i + 0.5) * r;
    if (estLaTonique(v, haut, i)) trait(E, [[0, m], [l, m]], 1.6, { gras: 0.5 }); // prettier-ignore
    for (let k = Math.ceil(premier / saute) * saute; k < fin; k += saute)
      fond[k >= v.lus ? 'muet' : k % 4 === 0 ? 'temps' : 'pas'].push([(k + 0.5 - f.de) * w, m]);
  }
  semis(E, fond.muet, 1.4);
  semis(E, fond.pas, 2.6);
  semis(E, fond.temps, 4);
  // Sous chaque accord, les lignes de ses notes ; celle que la gamme n'a pas passe entre deux.
  for (const a of moment.accords)
    for (const y of lignesDeLAccord(v, haut, nb, a.classes))
      accords.push([(a.k - f.de) * w + 2, (a.fin - f.de) * w - 3, (y + 0.5) * r]);
  filets(E, accords, ACCORD, 0.8);

  const prises = new Set(ecriture.sel);
  const neuve = neuves(v);
  const teinte = teinteDuBras(v.tranche);
  finDeLaPhrase(X, v, w, 0, h, v.lus, teinte, f.de);
  const toutes = ecriture.notes;
  const nom = nomsDesNotes(v);
  for (const x of toutes) {
    const y = ligneDe(v, haut, x.hauteur);
    const cx = (x.k + 0.5 - f.de) * w;
    if ((y < -0.5 || y > nb - 0.5) && cx >= 0 && cx <= l) auBord(X, cx, y < 0 ? 1.5 : h - 1.5, y < 0 ? 1 : -1, teinte);
    const q = paveDe(v, x, f, l, h, nb, haut);
    if (q === null) continue;
    uneNote(X, q, {
      teinte: moment.seTaisent.has(x.c) ? null : teinte,
      prise: prises.has(x.c),
      neuve: neuve(x),
      apres: x.k >= v.lus,
      nom,
    });
  }
  if (toutes.length === 0) invite(X, l, h);
  cadreDeChoix(X, w, r, f.de);

  const s: Surface = { lignes: nb, haut, bout: Math.min(BOUT / w, 0.5) };
  const ou = (x: number, y: number): Ici => ({ k: f.de + x / w, l: Math.min(Math.max(y / r, 0), nb - 1e-6), force: 0 });
  X.cible(0, 0, l, h, {
    nom: 'grille',
    nue: true,
    curseur: ecriture.choisit ? 'cell' : 'crosshair',
    suivre: (x, y, debut, numero, g) => (debut ? commencer(s, ou(x, y), numero, g) : suivre(ou(x, y), g)),
    lacher,
    droit: (g) => oterSous(s, ou(g.x, g.y), g.numero),
    molette: molette(v, l, h),
  });
}
/** Le gris des lignes d'un accord : entre les pas et les temps. */
const ACCORD = 3.4;

/** Ce qu'on lit dans une note : la hauteur qu'on entend. Un degré la prend à l'accord qui passe. */
function nomsDesNotes(v: Vue): (x: Note) => string {
  if (v.sorte === 'note') return (x) => nomDeNote(x.hauteur);
  const n = notesDesDegres(atelier.essai ?? atelier.projet, v, moment.tour);
  return (x) => {
    const la = n(x.k);
    return la === null ? '' : nomDeNote(la);
  };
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
  de = 0,
): void {
  if (lus >= v.n || lus < de) return;
  trait(E, [[(lus - de) * w, haut], [(lus - de) * w, bas]], teinte === null ? FAIBLE : MOT + 2, { gras: 1.1, teinte }); // prettier-ignore
}
/** L'encre de ce qui est écrit après la fin ; choisi, il se voit encore. */
export const apresLaFin = (prise: boolean): number => (prise ? MOT : FOND);

/** Ce n'est pas son tour : la note s'éteint, le temps de ce passage. */
export const tue = (X: Contexte, v: Vue, x: Note): boolean =>
  X.joue && x.condition !== 0 && seTait(x.condition, v.tranche, pasDe(ecrit(v, x.c)), X.pasEntier, futJoue(v, x.c));

/** Ce qu'il faut autour du nom d'une note ; sa taille, et la hauteur qu'il demande. */
const [AUTOUR, LETTRES, ASSEZ_HAUTE] = [7, 1.15, 8.4] as const;

interface CommeElleEst {
  readonly teinte: Teinte | null;
  readonly prise: boolean;
  readonly neuve: boolean;
  readonly apres: boolean;
  readonly nom: (x: Note) => string;
}
/** Un pavé aussi long que sa note, pâle quand elle est douce, plein quand elle est forte ; son nom dedans, s'il y tient. En
 * tirets : elle est proposée, ou ne joue pas toujours. */
function uneNote({ E }: Contexte, q: Pave, { teinte, prise, neuve, apres, nom }: CommeElleEst): void {
  const { note: x, x: a, l: long, h, r } = q;
  const m = q.y + h / 2;
  const n = apres ? apresLaFin(prise) : prise ? BLANC : teinte === null ? FAIBLE : 9 + (6 * x.velocite) / 127;
  const sienne = apres ? null : teinte;
  plein(E, a, q.y, long, h, r, lumiereDeLaForce(x.velocite) * (apres || teinte === null ? 0.3 : 1), sienne);
  trait(E, pave(a, q.y, long, h, r), n, {
    teinte: prise ? null : sienne,
    gras: prise ? 1.4 : 0.9,
    tirets: neuve || x.chance < 100 || x.condition !== 0 ? [2.4, 2.4] : null,
  });
  const ecrit = !apres && teinte !== null ? BLANC : n;
  for (let i = 1; i < x.roulement; i++) {
    const xx = a + (long * i) / x.roulement;
    trait(E, [[xx, q.y + 1.5], [xx, q.y + h - 1.5]], n, { teinte: sienne, gras: 0.8 }); // prettier-ignore
  }
  if (x.verrou) grain(E, a + Math.min(r, 4), m, ecrit, 1.1);
  if (x.roulement > 1 || h < ASSEZ_HAUTE || long < 14) return;
  const dit = nom(x);
  const large = largeurMot(dit, LETTRES);
  // Serré, il se met au milieu ; un verrou garde son point devant lui.
  const devant = x.verrou ? AUTOUR : Math.min(AUTOUR / 2 + 0.5, (long - large) / 2);
  if (devant >= 1.5 && devant + large + 1.5 <= long)
    lib(E, a + devant, m - 2.5 * LETTRES, dit, { n: ecrit, z: LETTRES });
}
/** Au-delà des lignes qu'on voit : une flèche au bord, dans sa colonne. */
const auBord = ({ E }: Contexte, x: number, y: number, s: 1 | -1, teinte: Teinte | null): void =>
  trait(E, [[x - 3, y + 3 * s], [x, y], [x + 3, y + 3 * s]], CLAIR, { teinte }); // prettier-ignore

/** Rien d'écrit : deux mots, le temps d'une première note. */
export function invite({ E }: Contexte, l: number, h: number): void {
  E.vider(l / 2 - 92, h / 2 - 12, 184, 24);
  mot(E, l / 2, h / 2 - 5, T.ecrire, { a: 'c', n: MOT });
}
export function cadreDeChoix({ E }: Contexte, w: number, r: number, de = 0): void {
  const c = ecriture.cadre;
  if (c === null) return;
  const [a, b] = [(c.k0 - de) * w, c.l0 * r];
  trait(E, pave(a, b, Math.max(3, (c.k1 - de) * w - a), Math.max(3, c.l1 * r - b), 1), CLAIR, { tirets: [3, 2.4], gras: 0.8 }); // prettier-ignore
}
