// Ce que la boucle dessine, sans écran : chaque piste en miniature sur quatre mesures, et la progression sur ses
// seize temps (mini() et bande_accords() des maquettes). Des fonctions pures.
import { NOMBRES, reglage } from '../../../gen/registre';
import { auMorceau, estUnKit, valeurDe, valeurParmi, type Piste, type Projet, type Reglages } from '../../../modele';
import { estActif, MESURE, Partition, SENS, valeurDuPas } from '../pas/partition';
import { nomDeLAccord } from '../../etat/accords';
import { MESURES, PAS_PAR_MESURE } from '../../etat/lieux.svelte';
import { forceDe } from './force';
import { degreDe, echelon, gammeDe } from './gamme';

/** La boucle, en doubles croches : quatre mesures. */
export const TOUR = MESURES * PAS_PAR_MESURE;
/** Et en temps. */
export const TEMPS = TOUR / 4;
/** Une double croche, en impulsions : la Partition compte ainsi. */
const DOUBLE = MESURE / PAS_PAR_MESURE;
/** La rangée de chaque degré de la basse (pas.degre : R, 3, 5, 7, 8, 5b), du bas : R, 3, 5b, 5, 7, 8. */
const RANGEE_DU_DEGRE = [0, 1, 3, 4, 5, 2];

/** Une note de la miniature : sa place et sa durée en doubles croches, sa rangée comptée du bas. */
export interface NoteMini {
  readonly pas: number;
  readonly rangee: number;
  readonly duree: number;
  /** De 0 à 1. */
  readonly force: number;
}
export interface Miniature {
  readonly notes: readonly NoteMini[];
  readonly rangees: number;
}

const v = (r: Reglages, id: Parameters<typeof reglage>[0]): number => valeurParmi(r, reglage(id));

/** Un tirage qui ne change pas : la même note au même pas, à chaque dessin. */
const semer = (i: number): number => (Math.imul(i + 1, 2654435761) >>> 16) & 0xffff;

/** La dernière miniature de chaque piste, et ce qu'elle doit au morceau : sa gamme, ses accords. Un projet ne se
 * modifie jamais sur place : la même piste sous les mêmes rend la même miniature, que la boucle ne redessine alors pas. */
interface Faite {
  readonly tonique: number;
  readonly mode: number;
  readonly accords: Projet['morceau']['accords'];
  readonly combien: number;
  readonly mini: Miniature;
}
const faites = new WeakMap<Piste, Faite>();

/** Une piste en petit : ce qu'elle joue sur les quatre mesures de la boucle, d'après son motif. */
export function miniatureDe(p: Projet, tranche: number): Miniature {
  const piste = p.pistes[tranche];
  if (piste === undefined) return { notes: [], rangees: 8 };
  const { tonique, mode } = gammeDe(p);
  const { accords } = p.morceau;
  const combien = valeurDe(p, auMorceau('morceau.nb_accords'));
  const kit = estUnKit(tranche, piste);
  const faite = faites.get(piste);
  if (
    faite !== undefined &&
    faite.tonique === tonique &&
    faite.mode === mode &&
    // Un kit n'écoute pas la progression.
    (kit || (faite.accords === accords && faite.combien === combien))
  )
    return faite.mini;
  const mini = kit ? leKit(p, piste, tranche) : lesNotes(p, piste, tranche);
  faites.set(piste, { tonique, mode, accords, combien, mini });
  return mini;
}

/** Une note posée dans la boucle ; ce qui en dépasse est coupé. */
const noter = (place: number, rangee: number, duree: number, velocite: number): NoteMini => ({
  pas: place,
  rangee,
  duree: Math.min(duree, TOUR - place),
  force: forceDe(velocite),
});

/** Un kit : un fût par rangée, le premier en haut. Les places se comptent en impulsions : des tiers de pas, eux,
 * s'arrondissent, et le dernier triolet tombait après la fin. */
function leKit(p: Projet, piste: Piste, tranche: number): Miniature {
  const q = new Partition(p.morceau, piste, tranche);
  const notes: NoteMini[] = [];
  for (const [f, fut] of piste.futs.entries()) {
    for (let k = 0; k * q.d < TOUR * DOUBLE; k++) {
      const frappe = fut.frappes[q.rang(k)]?.reglages ?? {};
      if (v(frappe, 'frappe.actif') === 0) continue;
      notes.push(noter((k * q.d) / DOUBLE, NOMBRES.futs - 1 - f, q.d / DOUBLE, v(frappe, 'frappe.velocite')));
    }
  }
  return { notes, rangees: NOMBRES.futs };
}

/** La marche de l'arpège à son rang « i », parmi « m », comptée du bas. */
function marcheDe(sens: number, i: number, m: number): number {
  if (sens === SENS.descend) return m - 1 - (i % m);
  if (sens !== SENS.allerRetour) return i % m;
  const j = i % Math.max(2 * m - 2, 1);
  return j < m ? j : 2 * m - 2 - j;
}

/** Les quatre autres, comme à la grille de Composer et au rouleau (la Partition). Un accord y a toutes ses notes ;
 * l'arpège n'avance que sur les pas qui jouent, et repart à chaque accord. */
function lesNotes(p: Projet, piste: Piste, tranche: number): Miniature {
  const q = new Partition(p.morceau, piste, tranche);
  const pasQuiJouent: number[] = [];
  for (let k = 0; k * q.d < TOUR * DOUBLE; k++) if (estActif(q.pas(k))) pasQuiJouent.push(k);
  const poser = (k: number, rangee: number): NoteMini => {
    const pas = q.pas(k);
    const duree = (valeurDuPas(pas, 'pas.duree') * q.d) / DOUBLE;
    return noter((k * q.d) / DOUBLE, rangee, duree, valeurDuPas(pas, 'pas.velocite'));
  };

  if (q.hauteur === 'degre') {
    // La basse : le degré de chaque pas dans l'accord.
    const degre = (k: number): number => RANGEE_DU_DEGRE[valeurDuPas(q.pas(k), 'pas.degre')] ?? 0;
    return { notes: pasQuiJouent.map((k) => poser(k, degre(k))), rangees: RANGEE_DU_DEGRE.length };
  }
  if (q.hauteur === 'note') {
    // La mélodie : chaque note sur l'échelle de la gamme, la plus grave en bas.
    if (pasQuiJouent.length === 0) return { notes: [], rangees: 8 };
    const gamme = gammeDe(p);
    // Sa note écrite ; un arpège qui ne suit pas les accords la déroule, lui, sur ses octaves.
    const note = (k: number): number =>
      q.sens === SENS.joue
        ? Math.min(Math.max(valeurDuPas(q.pas(k), 'pas.note') + q.plus, 0), 127)
        : (q.notes(k).notes[0] ?? 0);
    const echelons = pasQuiJouent.map((k) => echelon(gamme, note(k)));
    const bas = Math.floor(Math.min(...echelons));
    return {
      notes: pasQuiJouent.map((k, i) => poser(k, (echelons[i] ?? bas) - bas)),
      rangees: Math.max(8, Math.ceil(Math.max(...echelons) - bas) + 1),
    };
  }

  // Sous chaque accord, l'accord plaqué ou l'arpège. Une seule passe : la Partition recompterait l'arpège depuis le
  // début de l'accord à chaque pas.
  const plaque = q.sens === SENS.accord;
  const octaves = plaque ? 1 : v(piste.motif, 'motif.octaves');
  const notes: NoteMini[] = [];
  let rangees = plaque ? 1 : 8;
  for (const a of q.accordsEntre(0, TOUR * DOUBLE)) {
    const marches = Array.from({ length: octaves }, (_, o) => a.notes.map((n) => n + 12 * o))
      .flat()
      .sort((x, y) => x - y);
    const m = marches.length;
    rangees = Math.max(rangees, m);
    // Une note que deux octaves ont en commun n'a qu'une marche : la première, comme à la grille.
    const rangee = (i: number): number => marches.indexOf(marches[i] ?? 0);
    const siens = pasQuiJouent.filter((k) => k * q.d >= a.debut && k * q.d < a.fin);
    for (const [i, k] of siens.entries()) {
      if (plaque) for (let r = 0; r < m; r++) notes.push(poser(k, r));
      // Au hasard, la note n'est pas connue d'avance : une d'elles, la même à chaque dessin.
      else notes.push(poser(k, rangee(q.sens === SENS.hasard ? semer(q.rang(k)) % m : marcheDe(q.sens, i, m))));
    }
  }
  return { notes, rangees };
}

/** Un trait de la boucle : les notes d'une même force qui partent dans une même mesure, d'un seul contour. */
export interface Trait {
  /** Sa mesure et sa force : d'un motif au suivant, le même trait. */
  readonly cle: number;
  readonly opacite: number;
  /** Le contour, comme l'écrit un <path>. */
  readonly d: string;
}
/** L'opacité d'une note forte, moyenne, douce. */
const OPACITES = [1, 0.78, 0.5] as const;
/** Le rayon des coins d'une note. */
const COIN = 1.2;
const n1 = (x: number): number => Math.round(x * 100) / 100;

/**
 * Une miniature dans une voie : « pas » est la largeur d'une double croche, « hauteur » celle de la voie, en points.
 * Un trait par note en faisait 512 pour la batterie, que la page reprenait un à un dès que le motif changeait. Il y en
 * a trois au plus par mesure, un par force : une note changée ne redessine que le sien.
 */
export function traitsDe(mini: Miniature, pas: number, hauteur: number): Trait[] {
  const hr = (hauteur - 6) / mini.rangees;
  const h = n1(Math.max(hr - 1, 1.6));
  const ry = n1(Math.min(COIN, h / 2));
  const haut = n1(h - 2 * ry);
  /** Le contour d'une note de cette durée, sans sa place : elles sont peu à être différentes. */
  const contours = new Map<number, { rx: number; d: string }>();
  const contourDe = (duree: number): { rx: number; d: string } => {
    const fait = contours.get(duree);
    if (fait !== undefined) return fait;
    const l = n1(Math.max(duree * pas - 3, 1));
    const rx = n1(Math.min(COIN, l / 2));
    const droit = n1(l - 2 * rx);
    const coin = `a${rx} ${ry} 0 0 1 `;
    const d = `h${droit}${coin}${rx} ${ry}v${haut}${coin}${-rx} ${ry}h${-droit}${coin}${-rx} ${-ry}v${-haut}${coin}${rx} ${-ry}z`;
    contours.set(duree, { rx, d });
    return { rx, d };
  };
  const ds = Array.from({ length: MESURES * OPACITES.length }, () => '');
  for (const n of mini.notes) {
    const { rx, d } = contourDe(n.duree);
    const place = `M${n1(n.pas * pas + 1.5 + rx)} ${n1(3 + (mini.rangees - 1 - n.rangee) * hr + 0.5)}`;
    const force = n.force >= 1 ? 0 : n.force > 0.5 ? 1 : 2;
    ds[Math.floor(n.pas / PAS_PAR_MESURE) * OPACITES.length + force] += place + d;
  }
  return ds.flatMap((d, cle) => (d === '' ? [] : [{ cle, opacite: OPACITES[cle % OPACITES.length] ?? 1, d }]));
}

/** Ce qu'entoure la loupe, en mesures de la boucle. */
export interface Loupe {
  readonly debut: number;
  readonly mesures: number;
}
/** La fenêtre du rouleau (son début en impulsions, depuis celui du morceau) dans les quatre mesures de la boucle. */
export function loupeDuRouleau(debut: number, mesures: number): Loupe {
  const n = Math.min(mesures, MESURES);
  return { debut: n === MESURES ? 0 : Math.min(Math.floor(debut / MESURE) % MESURES, MESURES - n), mesures: n };
}

/** Un accord de la progression, à sa place dans la boucle. */
export interface AccordDeBoucle {
  /** Son rang dans la progression. */
  readonly rang: number;
  readonly nom: string;
  /** « I », « ii », « bIII ». */
  readonly degre: string;
  /** En temps, depuis le début de la boucle ; la boucle en a seize. */
  readonly debut: number;
  readonly duree: number;
}

/** La progression sur les seize temps de la boucle : elle tourne, et son dernier accord s'arrête au bord. */
export function accordsDeLaBoucle(p: Projet): AccordDeBoucle[] {
  const n = Math.min(valeurDe(p, auMorceau('morceau.nb_accords')), NOMBRES.accords);
  const tonique = valeurDe(p, auMorceau('morceau.tonique'));
  const accords = p.morceau.accords.slice(0, n);
  const places: AccordDeBoucle[] = [];
  let debut = 0;
  for (let tour = 0; debut < TEMPS && accords.length > 0 && tour < TEMPS; tour++) {
    for (const [rang, a] of accords.entries()) {
      if (debut >= TEMPS) break;
      const duree = Math.min(v(a, 'accord.duree'), TEMPS - debut);
      places.push({ rang, nom: nomDeLAccord(a), degre: degreDe(tonique, a), debut, duree });
      debut += duree;
    }
  }
  return places;
}

/** L'accord de la boucle où tombe ce pas du morceau (des doubles croches) ; la progression tourne à sa longueur. */
export function rangDeLAccordAuPas(p: Projet, pas: number): number {
  const n = Math.min(valeurDe(p, auMorceau('morceau.nb_accords')), NOMBRES.accords);
  const durees = p.morceau.accords.slice(0, n).map((a) => v(a, 'accord.duree'));
  const total = durees.reduce((s, d) => s + d, 0);
  if (total <= 0) return 0;
  const temps = (Math.max(pas, 0) / 4) % total;
  let fin = 0;
  for (const [i, d] of durees.entries()) {
    fin += d;
    if (temps < fin) return i;
  }
  return 0;
}
