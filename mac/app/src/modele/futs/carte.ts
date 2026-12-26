// La carte des sons d'un fût : court à gauche, long à droite, sombre en bas, brillant en haut. Seize sons par fût, les
// huit kits et les huit modèles (mac/sons/futs.json, que refait « atelier-moteur --mesurer-futs »), et ceux qu'on a gardés.
// On y glisse : tout ce qui est entre deux sons se joue.
//
// Rien ne saute en chemin : la part d'un voisin s'annule là où le quatrième prend sa place, et vaut tout sur un son.
import futs from '../../../../sons/futs.json';
import { melerUnFut } from '../croiser';
import type { Echantillon, Reglages, SonDuFut } from '../projet';
import { telQuel } from '../varier.commun';

/** Un son de la carte : ce qu'il pose sur le fût, et sa place, de 0 à 1 (y monte vers le brillant). */
export interface SonDeFut extends SonDuFut {
  readonly fut: number;
  readonly x: number;
  readonly y: number;
  readonly reglages: Reglages;
  /** Son sample, si c'en est un qu'on a gardé. */
  readonly echantillon?: Echantillon;
  /** Ce que rend sa frappe la plus forte : la somme des carrés, par seconde, d'une voie à l'autre en moyenne. */
  readonly energie: number;
}
export interface SonDUsine extends SonDeFut {
  /** Son rang dans futs.json. */
  readonly rang: number;
  /** ms. */
  readonly duree: number;
  /** Le centre de son spectre, en Hz. */
  readonly brillance: number;
}

/** Les 128, rangés par fût : ses huit modèles, puis ceux des huit kits. */
export const SONS_DES_FUTS: readonly SonDUsine[] = futs.sons.map((s, rang) => ({
  rang,
  fut: s.fut,
  nom: s.nom,
  sorte: s.kit === '' ? 'modele' : 'kit',
  de: s.kit,
  x: s.x,
  y: s.y,
  duree: s.duree,
  brillance: s.brillance,
  energie: s.energie,
  reglages: s.reglages,
}));
const PAR_FUT = Array.from({ length: 8 }, (_, f) => SONS_DES_FUTS.filter((s) => s.fut === f));
export const sonsDuFut = (f: number): readonly SonDUsine[] => PAR_FUT[f] ?? [];

/** Un voisin, et ce qu'il pèse. La somme des parts est 1. */
export interface Voisin {
  readonly son: SonDeFut;
  readonly part: number;
}

/** Une hauteur compte pour moins qu'une largeur : la carte est couchée. */
const COUCHEE = 0.55;
export const ecartSurLaCarte = (a: PlaceSurLaCarte, b: PlaceSurLaCarte): number =>
  Math.hypot(a.x - b.x, COUCHEE * (a.y - b.y));
export interface PlaceSurLaCarte {
  readonly x: number;
  readonly y: number;
}
/** Aussi près d'un son, c'est lui. */
export const SUR_LUI = 0.012;
/** Un sample ne se mêle à rien : il a sa place à lui, un peu plus grande, et ne pèse nulle part ailleurs. */
export const SUR_UN_SAMPLE = 0.045;
const VOISINS = 3;

/** Les trois sons les plus proches de cette place, chacun d'autant plus qu'il l'est, le plus proche d'abord ; sur un son,
 * lui seul. « miens » : ceux qu'on a gardés pour ce fût. */
export function autourDe(f: number, x: number, y: number, miens: readonly SonDeFut[] = []): readonly Voisin[] {
  const samples = miens.filter((s) => s.echantillon !== undefined);
  const sample = samples.find((s) => ecartSurLaCarte(s, { x, y }) <= SUR_UN_SAMPLE);
  if (sample !== undefined) return [{ son: sample, part: 1 }];
  const l = [...sonsDuFut(f), ...miens.filter((s) => s.echantillon === undefined)]
    .map((son) => ({ son, d: ecartSurLaCarte(son, { x, y }) - SUR_LUI }))
    .sort((a, b) => a.d - b.d);
  const [premier] = l;
  if (premier === undefined) return [];
  if (premier.d <= 0) return [{ son: premier.son, part: 1 }];
  // Le quatrième dit où s'arrête leur cercle : celui qui sort du cercle ne pesait déjà plus rien.
  const bord = l[VOISINS]?.d ?? Infinity;
  const poids = l.slice(0, VOISINS).map(({ son, d }) => ({ son, w: Math.max(0, 1 / d - 1 / bord) ** 2 }));
  const tout = poids.reduce((n, p) => n + p.w, 0);
  if (tout === 0) return [{ son: premier.son, part: 1 }];
  return poids.filter((p) => p.w > 0).map(({ son, w }) => ({ son, part: w / tout }));
}

/** Un son de la DS joué tel quel n'a pas de couches à mêler : entre deux sons, il joue les siennes. */
const enCouches = (r: Reglages): Reglages => (telQuel(r) ? { ...r, 'fut.couches': 1 } : r);

/** L'énergie qu'aurait ce mélange si elle allait en ligne droite d'un son à l'autre, en dB. Le volume se pose d'après
 * elle : aucune place de la carte ne saute. */
export const energieVisee = (parts: readonly Voisin[]): number =>
  Math.exp(parts.reduce((n, { son, part }) => n + part * Math.log(Math.max(son.energie, 1e-12)), 0));

/** Ce que pose ce mélange : un son seul, le sien, tel quel. */
export function melerLesFuts(parts: readonly Voisin[]): Reglages {
  const [un] = parts;
  if (un !== undefined && parts.length === 1) return un.son.reglages;
  return melerUnFut(parts.map(({ son, part }) => ({ reglages: enCouches(son.reglages), part })));
}

/** Le son qu'on entend à cette place, prêt à prendre (prendreUnFut), et ce qui le fait. */
export function sonALaPlace(
  f: number,
  x: number,
  y: number,
  miens: readonly SonDeFut[] = [],
): { readonly son: SonDeFut; readonly parts: readonly Voisin[] } | null {
  const parts = autourDe(f, x, y, miens);
  const proche = parts.reduce<Voisin | null>((a, b) => (a === null || b.part > a.part ? b : a), null);
  if (proche === null) return null;
  if (parts.length === 1) return { son: proche.son, parts };
  const son: SonDeFut = {
    fut: f,
    nom: proche.son.nom,
    sorte: 'mele',
    de: '',
    x,
    y,
    reglages: melerLesFuts(parts),
    energie: energieVisee(parts),
  };
  return { son, parts };
}
