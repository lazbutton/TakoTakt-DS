// Ce que la boucle dessine, sans écran : chaque piste en miniature sur quatre mesures, et la progression sur ses
// seize temps (mini() et bande_accords() des maquettes). Des fonctions pures.
import { NOMBRES, reglage } from '../../gen/registre';
import { auMorceau, valeurDe, valeurParmi, type Pas, type Piste, type Projet, type Reglages } from '../../modele';
import { nomDeLAccord } from '../etat/accords';
import { MESURES, PAS_PAR_MESURE } from '../etat/lieux.svelte';
import { forceDe } from './force';
import { degreDe, echelon, gammeDe } from './gamme';

/** La boucle, en doubles croches : quatre mesures. */
export const TOUR = MESURES * PAS_PAR_MESURE;
/** Et en temps. */
export const TEMPS = TOUR / 4;
/** Ce que dure un pas de chaque division (motif.division), en doubles croches. */
const DIVISIONS = [4, 2, 4 / 3, 1, 0.5];
/** Les rangs de « motif.sens ». */
const [DESCEND, ALLER_RETOUR, HASARD, ACCORD, JOUE] = [1, 2, 3, 4, 5];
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

/** Les pas d'un motif qui jouent, recopiés jusqu'au bout de la boucle : (le rang du pas, sa place). */
function* tours(longueur: number, pasDe: number): Generator<readonly [number, number]> {
  const tour = longueur * pasDe;
  if (tour <= 0) return;
  for (let depart = 0; depart < TOUR; depart += tour) {
    for (let i = 0; i < longueur && depart + i * pasDe < TOUR; i++) yield [i, depart + i * pasDe];
  }
}

/** La dernière miniature de chaque piste, et la gamme où elle a été faite. Un projet ne se modifie jamais sur
 * place : la même piste dans la même gamme rend la même miniature, que la boucle ne redessine alors pas. */
const faites = new WeakMap<Piste, { tonique: number; mode: number; mini: Miniature }>();

/** Une piste en petit : ce qu'elle joue sur les quatre mesures de la boucle, d'après son motif. */
export function miniatureDe(p: Projet, tranche: number): Miniature {
  const piste = p.pistes[tranche];
  if (piste === undefined) return { notes: [], rangees: 8 };
  const { tonique, mode } = gammeDe(p);
  const faite = faites.get(piste);
  if (faite !== undefined && faite.tonique === tonique && faite.mode === mode) return faite.mini;
  const mini = dessiner(p, piste);
  faites.set(piste, { tonique, mode, mini });
  return mini;
}

function dessiner(p: Projet, piste: Piste): Miniature {
  const longueur = v(piste.motif, 'motif.longueur');
  const pasDe = DIVISIONS[v(piste.motif, 'motif.division')] ?? 1;
  const notes: NoteMini[] = [];
  const poser = (place: number, rangee: number, duree: number, velocite: number): void => {
    notes.push({ pas: place, rangee, duree: Math.min(duree, TOUR - place), force: forceDe(velocite) });
  };

  if (piste.futs.length > 0) {
    // La batterie : un fût par rangée, le premier en haut.
    for (const [f, fut] of piste.futs.entries()) {
      for (const [i, place] of tours(longueur, pasDe)) {
        const frappe = fut.frappes[i]?.reglages ?? {};
        if (v(frappe, 'frappe.actif') !== 0) poser(place, NOMBRES.futs - 1 - f, pasDe, v(frappe, 'frappe.velocite'));
      }
    }
    return { notes, rangees: NOMBRES.futs };
  }

  const sens = v(piste.motif, 'motif.sens');
  const joues = (i: number): Reglages | null => {
    const pas: Pas | undefined = piste.pas[i];
    return pas !== undefined && v(pas.reglages, 'pas.actif') !== 0 ? pas.reglages : null;
  };
  const duree = (r: Reglages): number => v(r, 'pas.duree') * pasDe;

  if (sens === ACCORD) {
    // L'accord plaqué : ses quatre notes, d'un bloc.
    for (const [i, place] of tours(longueur, pasDe)) {
      const r = joues(i);
      if (r !== null) for (let k = 0; k < 4; k++) poser(place, k, duree(r), v(r, 'pas.velocite'));
    }
    return { notes, rangees: 4 };
  }
  if (sens === JOUE && v(piste.motif, 'motif.suit') !== 0) {
    // La basse : le degré de chaque pas dans l'accord.
    for (const [i, place] of tours(longueur, pasDe)) {
      const r = joues(i);
      if (r !== null) poser(place, RANGEE_DU_DEGRE[v(r, 'pas.degre')] ?? 0, duree(r), v(r, 'pas.velocite'));
    }
    return { notes, rangees: RANGEE_DU_DEGRE.length };
  }
  if (sens === JOUE) {
    // La mélodie : chaque note sur l'échelle de la gamme, la plus grave en bas.
    const gamme = gammeDe(p);
    const places: [number, number, Reglages][] = [];
    for (const [i, place] of tours(longueur, pasDe)) {
      const r = joues(i);
      if (r !== null) places.push([place, echelon(gamme, v(r, 'pas.note')), r]);
    }
    const bas = Math.floor(Math.min(...places.map(([, e]) => e)));
    const haut = Math.max(...places.map(([, e]) => e));
    for (const [place, e, r] of places) poser(place, e - bas, duree(r), v(r, 'pas.velocite'));
    return { notes, rangees: places.length === 0 ? 8 : Math.max(8, Math.ceil(haut - bas) + 1) };
  }
  // L'arpège : l'accord déroulé sur ses octaves, une marche par pas, dans le sens du motif.
  const marches = 4 * v(piste.motif, 'motif.octaves');
  for (const [i, place] of tours(longueur, pasDe)) {
    const r = joues(i);
    if (r === null) continue;
    const m = i % marches;
    const retour = i % Math.max(2 * marches - 2, 1);
    const rangee =
      sens === DESCEND
        ? marches - 1 - m
        : sens === ALLER_RETOUR
          ? retour < marches
            ? retour
            : 2 * marches - 2 - retour
          : sens === HASARD
            ? semer(i) % marches
            : m;
    poser(place, rangee, pasDe, v(r, 'pas.velocite'));
  }
  return { notes, rangees: Math.max(8, marches) };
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
