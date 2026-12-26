// Ce que montre chaque appareil, d'après l'app et ce qu'il retient. Les rôles et les lumières lisent la même vue : un
// pad allumé est donc toujours le pad qui agit.
import { reglage, type IdReglage } from '../../../gen/registre';
import { BATTERIE } from '../../projet';
import type { Banque, NoteDeGrille } from '../types';
import {
  PLACES,
  SORTES,
  type CaseVisee,
  type Etat,
  type GrilleMontree,
  type KitMontre,
  type Image,
  type Mene,
  type Mode,
  type PisteMontree,
  type PisteVisee,
  type Reglages,
  type RoleDuBas,
  type Sorte,
} from './types';

const PAS = 64;
const GENERAL = 7;
const FUTS = 8;
const RANGEES_DE_PADS = 8;

/** Les boutons de droite de l'APC, de haut en bas : ce qui est imprimé dessous. */
export const DROITE = { effacer: 0, seule: 1, couper: 2, garder: 3, choisir: 4, pas: 5, notes: 6, lire: 7 } as const;

// --- Les places ------------------------------------------------------------------------------------

/** Une piste et sa place. */
export type PisteALaPlace = PisteMontree & PisteVisee;

export function pisteA(i: Image, place: number | null): PisteALaPlace | null {
  const p = place === null || place > PLACES ? undefined : i.places[place - 1];
  return p === undefined || p === null || place === null ? null : { ...p, place };
}
export const pisteChoisie = (i: Image): PisteALaPlace | null => pisteA(i, i.choisie);
/** La piste de cette tranche, où qu'elle soit maintenant. */
export function pisteDe(i: Image, tranche: number): PisteALaPlace | null {
  const k = i.places.findIndex((p) => p?.tranche === tranche);
  return k < 0 ? null : pisteA(i, k + 1);
}
export const viser = ({ place, tranche }: PisteVisee): PisteVisee => ({ place, tranche });

/** La piste d'à côté, sans s'arrêter aux places libres ni faire le tour ; sans piste choisie, la première. */
export function voisine(i: Image, sens: 1 | -1): PisteALaPlace | null {
  for (let place = i.choisie ?? 0; (place += sens) >= 1 && place <= PLACES;) {
    const p = pisteA(i, place);
    if (p !== null) return p;
  }
  return null;
}

/** Les sortes qu'une piste de plus peut prendre : toutes, autant de fois qu'on veut, tant qu'il y a une place ; la tranche
 * de la batterie, si elle reste la dernière, ne prend qu'un kit. La même loi que tranchePour (modele/pistes.ts). */
export function sortesPermises(i: Image): readonly Sorte[] {
  const pistes = i.places.filter((p) => p !== null);
  if (pistes.length >= PLACES) return [];
  const instruments = pistes.filter((p) => p.tranche !== BATTERIE).length < PLACES - 1;
  return SORTES.map((s) => s.id).filter((s) => s === 'batterie' || instruments);
}

// --- Les boutons du bas, les pads --------------------------------------------------------------------

/** Le bas et les faders de l'APC sont aux huit fûts de ce kit : en Compo, dès que DRUM y est entré ; en
 * Live, comme l'écran. null : aux pistes. */
export function kitEnMain(e: Etat, i: Image): KitMontre | null {
  if (i.mode === 'live') return i.scenesDesFuts?.kit ?? null;
  return i.kit !== null && e.apc.dansLeKit === i.kit.tranche ? i.kit : null;
}

/** Ce que font les boutons du bas : ce que dit le bouton de droite tenu, sinon le rôle gardé, sinon choisir en Compo et
 * couper en Live. C'est aussi ce que l'écran rappelle. */
export function roleDuBas(e: Etat, mode: Mode): { readonly role: RoleDuBas; readonly garde: boolean } {
  switch (e.apc.droite.at(-1)?.bouton) {
    case DROITE.effacer:
      return { role: 'effacer', garde: false };
    case DROITE.seule:
      return { role: 'isoler', garde: false };
    case DROITE.couper:
      return { role: 'couper', garde: false };
    case DROITE.choisir:
      return { role: 'choisir', garde: false };
    default:
      if (e.apc.garde !== null) return { role: e.apc.garde, garde: true };
      return { role: mode === 'live' ? 'couper' : 'choisir', garde: false };
  }
}

/** « kits » : pour un kit seulement ; « scenes_futs » : la batterie. */
export type VueDesPads = 'pas' | 'notes' | 'kits' | 'scenes' | 'scenes_futs';
export function vueDesPads(e: Etat, i: Image): VueDesPads {
  if (i.mode === 'live') return i.scenesDesFuts === null ? 'scenes' : 'scenes_futs';
  if (!e.apc.notes) return 'pas';
  return e.apc.kits && i.kit !== null ? 'kits' : 'notes';
}

export const pageDe = (i: Image): number => Math.min(Math.max(Math.trunc(i.page) || 0, 0), PAS / 8 - 1);
/** Les pages de huit pas d'un motif. */
export const pagesDe = (longueur: number): number => Math.ceil(longueur / 8);
/** Les pas qu'on peut écrire : ceux du motif, ou du plus long des fûts. */
export const longueurDe = (i: Image): number =>
  Math.min(Math.max(i.grille?.longueur ?? 0, ...(i.kit?.futs ?? []).map((f) => f.longueur)), PAS);

/** Combien de rangées de pads prend une rangée de l'écran : deux pour les quatre voix d'un accord. */
const hauteurDe = (g: GrilleMontree): number =>
  g.rangees > 0 && g.rangees <= RANGEES_DE_PADS / 2 ? Math.floor(RANGEES_DE_PADS / g.rangees) : 1;
/** La rangée de l'écran que tient celle du bas des pads. */
const premiereDe = (g: GrilleMontree): number =>
  g.rangees > RANGEES_DE_PADS ? Math.min(Math.max(Math.trunc(g.premiere) || 0, 0), g.rangees - RANGEES_DE_PADS) : 0;

/** Ce que tiennent les pads de la grille de l'écran, bornes comprises : les coins blancs de compo/CompoReperes. null :
 * ils montrent autre chose. */
export function cadreDesPads(
  e: Etat,
  i: Image,
): { readonly pas: readonly [number, number]; readonly rangees: readonly [number, number] } | null {
  const g = i.grille;
  if (!e.apc.branche || g === null || vueDesPads(e, i) !== 'pas') return null;
  const [debut, bas] = [pageDe(i) * 8, premiereDe(g)];
  return { pas: [debut, debut + 7], rangees: [bas, Math.min(bas + RANGEES_DE_PADS, g.rangees) - 1] };
}

/** Le pas et la rangée d'un pad en vue Pas ; null : il ne sert à rien (hors du motif, ou au-dessus des rangées). Un fût
 * plus court redit ses premiers pas : le pad mène à celui qu'il redit. */
export function caseDuPad(pad: number, i: Image): CaseVisee | null {
  const g = i.grille;
  if (g === null) return null;
  const pas = pageDe(i) * 8 + (pad % 8);
  const rangee = premiereDe(g) + Math.floor(Math.floor(pad / 8) / hauteurDe(g));
  if (rangee >= g.rangees || pas >= longueurDe(i)) return null;
  const longueur = i.kit?.futs[futDeRangee(rangee)]?.longueur ?? 0;
  return { pas: longueur > 0 ? pas % longueur : pas, rangee };
}

/** La note que montre cette case : celle qui y commence, sinon celle qui s'y tient encore. */
export function noteDeLaCase(i: Image, { pas, rangee }: CaseVisee): NoteDeGrille | undefined {
  const ici = (i.grille?.notes ?? []).filter(
    (n) => n.rangee === rangee && n.pas <= pas && pas < n.pas + Math.max(n.duree, 1),
  );
  return ici.find((n) => n.pas === pas) ?? ici.at(-1);
}

/** Le fût d'une rangée de la grille : le Kick est en haut. */
export const futDeRangee = (rangee: number): number => 7 - rangee;
/** Ce fût n'a aucune frappe. */
export const futVide = (i: Image, fut: number): boolean =>
  !(i.grille?.notes ?? []).some((n) => futDeRangee(n.rangee) === fut);

/** Le rang d'un pas dans sa piste, comme dans le projet : fût × 64 + pas pour un kit. */
export const rangDuPas = (sorte: Sorte, { pas, rangee }: CaseVisee): number =>
  sorte === 'batterie' ? futDeRangee(rangee) * PAS + pas : pas;

/** Le fût que joue ou que montre ce pad d'un kit ; null : aucun. */
export function futDuPad(pad: number, e: Etat, i: Image): number | null {
  const vue = vueDesPads(e, i);
  if (pisteChoisie(i)?.sorte !== 'batterie' || vue === 'scenes') return null;
  if (vue === 'kits' || vue === 'scenes_futs') return pad % 8;
  if (vue === 'notes') return futDeRangee(Math.floor(pad / 8));
  // Un pad après la fin du motif est encore dans la rangée de son fût.
  const rangee = Math.floor(pad / 8);
  return rangee < (i.grille?.rangees ?? 0) ? futDeRangee(rangee) : null;
}

/** La piste et la scène d'un pad en Live : une rangée par scène, la première en haut ; une colonne par place. */
export function caseDeScene(
  pad: number,
  i: Image,
): { readonly scene: number; readonly piste: PisteALaPlace; readonly joue: boolean } | null {
  const [scene, k] = [7 - Math.floor(pad / 8), pad % 8];
  const [jouent, piste] = [i.scenes[scene], pisteA(i, k + 1)];
  return jouent === undefined || piste === null ? null : { scene, piste, joue: jouent[k] === true };
}

/** La scène et le fût d'un pad en Live, les scènes ouvertes par fût ; null : pas de telle scène. */
export function caseDeSceneDuFut(
  pad: number,
  i: Image,
): { readonly scene: number; readonly fut: number; readonly joue: boolean } | null {
  const [scene, fut] = [7 - Math.floor(pad / 8), pad % 8];
  const jouent = i.scenesDesFuts?.jouent[scene];
  return jouent === undefined ? null : { scene, fut, joue: jouent[fut] === true };
}

/** Les quatre forces d'un fût joué d'un pad, de gauche à droite ; puis ses quatre roulements, de 1/16 à 1/64. */
export const FORCES = [40, 70, 100, 127] as const;
export function jeuDuPad(
  pad: number,
): { readonly fut: number } & ({ readonly force: number } | { readonly pas: number }) {
  const [fut, k] = [futDeRangee(Math.floor(pad / 8)), pad % 8];
  const force = FORCES[k];
  return force === undefined ? { fut, pas: k - FORCES.length + 1 } : { fut, force };
}
/** Le kit d'usine et le fût d'un pad : le premier kit en haut ; null : pas de tel kit. */
export function kitDuPad(pad: number, i: Image): { readonly kit: number; readonly fut: number } | null {
  const kit = 7 - Math.floor(pad / 8);
  return i.kit !== null && kit < i.kit.kits ? { kit, fut: pad % 8 } : null;
}

// --- Les faders, les macros, les molettes ------------------------------------------------------------------

/** Les huit molettes d'un fût, de Tune à Space. */
export const HUIT_DU_FUT = [
  'fut_huit.accord',
  'fut_huit.couleur',
  'fut_huit.saturation',
  'fut_huit.bruit',
  'fut_huit.claque',
  'fut_huit.declin',
  'fut_huit.largeur',
  'fut_huit.espace',
] as const satisfies readonly IdReglage[];

/** Cette molette d'un fût : son adresse, sa valeur. */
export function huitDe(i: Image, fut: number, k: number): Mene | null {
  const [p, id] = [pisteChoisie(i), HUIT_DU_FUT[k]];
  const f = i.kit?.futs[fut];
  if (p === null || id === undefined || f === undefined) return null;
  return { adresse: { tranche: p.tranche, rang: fut, id }, valeur: f.huit[k] ?? reglage(id).defaut };
}
/** Ce que règle une molette du MiniLab : le fût choisi, si le panneau est au sien ; sinon une macro de la piste. */
export const moletteDe = (i: Image, k: number): Mene | null =>
  i.kit?.onglet === 'fut' ? huitDe(i, i.kit.choisi, k) : macroDe(i, k);

export function macroDe(i: Image, k: number): Mene | null {
  const p = pisteChoisie(i);
  if (p === null) return null;
  const regle = reglage('macro.valeur');
  return { adresse: { tranche: p.tranche, rang: k, id: regle.id }, valeur: i.macros[k] ?? regle.defaut };
}

const PAR_BANQUE = {
  volumes: ['tranche.volume', 'volume'],
  panos: ['tranche.pano', 'pano'],
  echo: ['tranche.envoi_echo', 'echo'],
  reverbe: ['tranche.envoi_reverbe', 'reverbe'],
} as const satisfies Readonly<Record<Exclude<Banque, 'macros'>, readonly [IdReglage, keyof PisteMontree]>>;

/** Ce que règle un fader de l'APC : la piste de sa place, ou une macro de la choisie ; le neuvième, le général. Aux
 * fûts, le fût de sa place, et le neuvième est le volume du kit. null : une place libre. */
export function faderDe(e: Etat, i: Image, k: number): Mene | null {
  const kit = kitEnMain(e, i);
  if (kit !== null && k >= FUTS) {
    return { adresse: { tranche: kit.tranche, rang: 0, id: 'tranche.volume' }, valeur: kit.volume };
  }
  if (kit !== null && i.banque !== 'macros') return kit.futs[k]?.menes[i.banque] ?? null;
  if (k >= PLACES) return { adresse: { tranche: GENERAL, rang: 0, id: 'tranche.volume' }, valeur: i.general };
  if (i.banque === 'macros') return macroDe(i, k);
  const p = pisteA(i, k + 1);
  if (p === null) return null;
  const [id, quoi] = PAR_BANQUE[i.banque];
  return { adresse: { tranche: p.tranche, rang: 0, id }, valeur: p[quoi] };
}

// --- Le clavier ----------------------------------------------------------------------------------------------

/** Ce que joue le clavier du MiniLab (null : aucune piste), et si ses notes sont ramenées dans la gamme : à redire au
 * moteur quand cela change. */
export function clavier(i: Image, r: Reglages): { readonly tranche: number | null; readonly ramene: boolean } {
  const melodie = r.clavier === 'melodie' ? i.places.find((p) => p?.sorte === 'melodie') : undefined;
  return { tranche: (melodie ?? pisteChoisie(i))?.tranche ?? null, ramene: r.ramene };
}

/** Ce que le moteur doit donner à l'app, du MiniLab, en plus de ses commandes de toujours : sa bande, tant que la piste
 * choisie est un kit ; ses touches, tant qu'on tient une frappe de ce kit (il ne dit d'elles que leur fût). */
export function surfaceDuMinilab(e: Etat, i: Image): { readonly bande: boolean; readonly touches: boolean } {
  const p = pisteChoisie(i);
  if (i.kit === null || p === null || !e.minilab.branche) return { bande: false, touches: false };
  const tenue = Object.values(e.apc.tenus).some((t) => t.quoi === 'pas' && t.tranche === p.tranche);
  const choisies = i.choisis.length > 0 && e.apc.droite.some((d) => d.bouton === DROITE.choisir);
  return { bande: true, touches: tenue || choisies };
}
