// La carte du ciel de PICK, sans écran : la place d'un son dans sa famille, telle que le dessin la compte. Une famille est
// une constellation, un son une étoile, dans l'ordre du nom ; au-delà de douze, le dessin tourne la page.
import { FAMILLES, FAMILLES_DE_LA_SORTE, sorteDe, type Famille, type Projet } from '../../../../modele';
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { nomSansVariation, numeroDeVariation } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { nomDuSon } from '../../../etat/vues';
import type { AuCiel } from '../../../pupitre/pages';
import { SONS } from '../../../textes/sons';

/** Les neuf constellations, dans l'ordre du dessin : toutes les familles, moins celle des kits. */
export const CONSTELLATIONS: readonly Famille[] = FAMILLES.filter((f) => f !== 'kits');
/** Autant d'étoiles que le dessin en montre à la fois. */
export const PAR_PAGE = 12;

const rangees = new WeakMap<readonly Entree[], ReadonlyMap<string, readonly Entree[]>>();
/** Les sons d'une constellation, dans l'ordre où l'on passe de l'un à l'autre. */
export function sonsDe(famille: string): readonly Entree[] {
  const { entrees } = sonotheque;
  let par = rangees.get(entrees);
  if (par === undefined) {
    par = new Map(FAMILLES.map((f) => [f, entrees.filter((e) => e.son.famille === f)]));
    rangees.set(entrees, par);
  }
  return par.get(famille) ?? [];
}

/** Les douze places d'une constellation, recopiées du dessin (pupitre/ecrans/ciel.js, « CIEL »), qui ne les donne pas et ne
 * se change pas : essais/unitaires/etabli-sound.test.ts les compare. */
export const PLACES_DU_CIEL: readonly (readonly (readonly [number, number])[])[] = [
  // PADS
  [
    [26, 21],
    [33, 16],
    [40, 20],
    [37, 29],
    [42, 37],
    [58, 42],
    [80, 41],
    [104, 25],
    [88, 29],
    [80, 17],
    [66, 22],
    [56, 31],
  ],
  // BASSES
  [
    [94, 13],
    [112, 15],
    [100, 25],
    [84, 24],
    [64, 16],
    [40, 15],
    [23, 24],
    [25, 35],
    [44, 41],
    [55, 33],
    [64, 41],
    [86, 37],
  ],
  // KEYS
  [
    [42, 38],
    [30, 38],
    [23, 28],
    [30, 18],
    [42, 18],
    [49, 28],
    [64, 28],
    [78, 28],
    [83, 37],
    [89, 28],
    [95, 38],
    [105, 28],
  ],
  // LEADS
  [
    [23, 17],
    [42, 15],
    [54, 39],
    [28, 34],
    [61, 33],
    [68, 41],
    [76, 34],
    [83, 39],
    [90, 30],
    [96, 34],
    [103, 24],
    [109, 27],
  ],
  // BELLS
  [
    [42, 38],
    [50, 32],
    [52, 22],
    [58, 16],
    [70, 16],
    [76, 22],
    [78, 32],
    [86, 38],
    [72, 38],
    [64, 42],
    [56, 38],
    [64, 11],
  ],
  // PERC
  [
    [70, 41],
    [56, 41],
    [40, 41],
    [46, 31],
    [52, 21],
    [57, 13],
    [63, 22],
    [69, 31],
    [75, 41],
    [88, 37],
    [95, 27],
    [102, 17],
  ],
  // FX
  [
    [64, 28],
    [70, 24],
    [76, 29],
    [69, 35],
    [57, 35],
    [48, 28],
    [54, 19],
    [70, 15],
    [88, 19],
    [95, 30],
    [84, 40],
    [60, 43],
  ],
  // TEXTURES
  [
    [20, 41],
    [31, 35],
    [38, 23],
    [56, 15],
    [80, 14],
    [106, 20],
    [88, 33],
    [66, 39],
    [46, 40],
    [48, 30],
    [66, 25],
    [84, 21],
  ],
  // VOICES
  [
    [34, 27],
    [46, 19],
    [56, 14],
    [64, 18],
    [72, 14],
    [82, 19],
    [94, 27],
    [80, 38],
    [64, 42],
    [48, 38],
    [54, 27],
    [74, 27],
  ],
];
/** Le ciel est entre ces deux lignes du dessin ; au-dessus et au-dessous, ce sont ses molettes. */
export const CIEL = { haut: 11, bas: 45 } as const;
/** De combien un doigt peut manquer une étoile, en points du dessin : vingt-deux points d'écran sur l'iPhone. */
const PRES = 9.5;
/** L'étoile sous le doigt : le rang de son son dans la famille, sur la page de douze qu'on voit ; null : aucune. */
export function etoileSous(famille: number, rang: number, combien: number, x: number, y: number): number | null {
  const page = Math.floor(rang / PAR_PAGE) * PAR_PAGE;
  // Le dessin en montre deux au moins, même d'une famille qui n'a qu'un son.
  const la = Math.min(PAR_PAGE, combien - page);
  const montrees = Math.max(2, la);
  let [ici, loin]: [number | null, number] = [null, PRES];
  for (let i = 0; i < la; i++) {
    const p = PLACES_DU_CIEL[famille]?.[Math.round((i * (PAR_PAGE - 1)) / (montrees - 1))];
    const d = p === undefined ? Infinity : Math.hypot(p[0] - x, p[1] - y);
    if (d < loin) [ici, loin] = [page + i, d];
  }
  return ici;
}

/** Le nom du son d'une piste, sans son numéro de variation. Un son de la DS qui n'en a pas porte celui de la sonothèque
 * dont il est proche, sans dire « from » : la place est comptée. */
function nomDe(p: Projet, tranche: number): string {
  const nom = nomSansVariation(nomDuSon(p, tranche));
  const proche = sonotheque.deLaPiste(p, tranche)?.son.nom ?? '';
  return nom === SONS.dApres(proche) ? proche : nom;
}
/** Tel que l'établi l'écrit : « STAB DOUX 3 » pour sa troisième variation. */
export function nomCourt(p: Projet, tranche: number): string {
  const n = numeroDeVariation(nomDuSon(p, tranche));
  return n === 0 ? nomDe(p, tranche) : `${nomDe(p, tranche)} ${n}`;
}

/** Où est le son de cette piste. Celui que la sonothèque ne connaît pas est à la première étoile de la première famille
 * de sa sorte, sous son nom à lui. */
export function auCiel(p: Projet, tranche: number): AuCiel {
  const e = sonotheque.deLaPiste(p, tranche);
  const sorte = sorteDe(p, tranche) ?? 'accords';
  const connue = e !== null && CONSTELLATIONS.some((f) => f === e.son.famille) ? e : null;
  const famille = connue?.son.famille ?? FAMILLES_DE_LA_SORTE[sorte][0];
  return {
    famille: Math.max(
      CONSTELLATIONS.findIndex((f) => f === famille),
      0,
    ),
    rang: Math.max(
      sonsDe(famille).findIndex((x) => x.son.id === connue?.son.id),
      0,
    ),
    variation: numeroDeVariation(nomDuSon(p, tranche)),
    nom: nomDe(p, tranche),
    sons: CONSTELLATIONS.map((f) => sonsDe(f).length),
  };
}
