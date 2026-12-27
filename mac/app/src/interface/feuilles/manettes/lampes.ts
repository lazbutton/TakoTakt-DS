// Les lumières d'un appareil relues de leurs octets : un dessin montre ce que montre l'appareil, ni plus ni moins. Les
// octets sont ceux de modele/manettes/ (mac/contrats/MANETTES.md) ; la teinte est rendue par son nom dans teintes.css.
import type { Lumiere } from '../../../modele/manettes';
import { niveau, PADS, TEINTES_APC } from '../../../modele/manettes/apc';
import { BLANC, CITRON, ROUGE, VERT } from '../../../modele/manettes/teintes';
import { rvb } from '../../../modele/manettes/palette';

export type NomTeinte =
  | 'rose'
  | 'bleu'
  | 'vert'
  | 'violet'
  | 'cyan'
  | 'kick'
  | 'charley'
  | 'grave'
  | 'aigu'
  | 'blanc'
  | 'rouge'
  | 'citron'
  | 'menthe'
  | 'lilas'
  /* Celle d'une sixième piste, que la fenêtre à deux modes a de plus (modes/teintes.css). */
  | 'ambre';

/** Une lumière allumée : sa teinte, sa force de 0 à 1. */
export interface Lampe {
  readonly teinte: NomTeinte;
  readonly force: number;
}

/** Les huit colonnes de l'APC, dans l'ordre de TEINTES_APC (la Batterie et la Caisse ont la même). */
const COLONNES: readonly NomTeinte[] = ['rose', 'bleu', 'vert', 'violet', 'cyan', 'kick', 'cyan', 'charley'];
/** Les huit effets tenus du MiniLab, dans l'ordre de TEINTES_TENUS. */
export const EFFETS: readonly NomTeinte[] = ['rouge', 'cyan', 'bleu', 'citron', 'menthe', 'violet', 'rose', 'lilas'];
/** Les lumières fixes d'un pad de l'APC, en pour cent, dans l'ordre des canaux (MANETTES.md). */
const NIVEAUX = [10, 25, 50, 65, 75, 90, 100];

export interface VoyantsApc {
  /** Les 64 pads depuis le bas à gauche, comme l'appareil ; null : éteint. */
  readonly pads: readonly (Lampe | null)[];
  /** 0 éteint, 1 allumé, 2 clignote. */
  readonly bas: readonly number[];
  readonly droite: readonly number[];
}

const octet = (l: Lumiere | undefined, k: number): number => l?.octets[k] ?? 0;
const parCle = (lumieres: readonly Lumiere[]): ReadonlyMap<string, Lumiere> => new Map(lumieres.map((l) => [l.cle, l]));

/** « lumiere » : le réglage « Lumière des pads » ; le plus fort qu'elle permet vaut 1 sur le dessin. */
export function lireApc(lumieres: readonly Lumiere[], lumiere: number): VoyantsApc {
  const m = parCle(lumieres);
  const plein = NIVEAUX[niveau(1, lumiere)] ?? 100;
  const pad = (n: number): Lampe | null => {
    const l = m.get(`pad ${n}`);
    const teinte = octet(l, 2);
    if (teinte === 0) return null;
    const rang = TEINTES_APC.indexOf(teinte);
    return {
      teinte: COLONNES[rang] ?? 'blanc',
      force: Math.min(1, (NIVEAUX[octet(l, 0) & 15] ?? 100) / plein),
    };
  };
  return {
    pads: Array.from({ length: PADS }, (_, n) => pad(n)),
    bas: Array.from({ length: 8 }, (_, k) => octet(m.get(`bas ${k}`), 2)),
    droite: Array.from({ length: 8 }, (_, k) => octet(m.get(`droite ${k}`), 2)),
  };
}

export interface VoyantsMinilab {
  /** Les huit pads de la banque A (les effets), de la banque B (les scènes), et les pads 4 à 8 avec Shift. */
  readonly a: readonly (Lampe | null)[];
  readonly b: readonly (Lampe | null)[];
  /** Les rangs 3 à 7 ; 0 à 2 sont à l'appareil, qui les allume lui-même. */
  readonly shift: readonly (Lampe | null)[];
}

/** Ce que peut montrer un pad de la banque B ou un pad de Shift. */
const CANDIDATS: readonly (readonly [NomTeinte, string])[] = [
  ['vert', VERT],
  ['citron', CITRON],
  ['rouge', ROUGE],
  ['blanc', BLANC],
];

/** Les trois couleurs d'un message du MiniLab, de 0 à 127 ; null : éteint. */
function couleurs(l: Lumiere | undefined): readonly [number, number, number] | null {
  if (l === undefined) return null;
  const c = [octet(l, 10), octet(l, 11), octet(l, 12)] as const;
  return c.some((x) => x > 0) ? c : null;
}

/** La teinte la plus proche à la force près, et cette force. */
function lampe(c: readonly [number, number, number] | null): Lampe | null {
  if (c === null) return null;
  const fort = Math.max(...c);
  let mieux: Lampe = { teinte: 'blanc', force: 0 };
  let ecart = Infinity;
  for (const [teinte, hex] of CANDIDATS) {
    const plein = rvb(hex).map((x) => x >> 1);
    const max = Math.max(...plein);
    const e = c.reduce((s, x, k) => s + (x / fort - (plein[k] ?? 0) / max) ** 2, 0);
    if (e < ecart) [mieux, ecart] = [{ teinte, force: Math.min(1, fort / max) }, e];
  }
  return mieux;
}

export function lireMinilab(lumieres: readonly Lumiere[]): VoyantsMinilab {
  const m = parCle(lumieres);
  const blanc = rvb(BLANC).map((x) => x >> 1);
  const effet = (k: number): Lampe | null => {
    const c = couleurs(m.get(`a ${k}`));
    if (c === null) return null;
    // Tenu, il est blanc ; au repos, la teinte de son effet.
    const tenu = c.every((x, j) => Math.abs(x - (blanc[j] ?? 0)) < 2);
    return { teinte: tenu ? 'blanc' : (EFFETS[k] ?? 'blanc'), force: 1 };
  };
  return {
    a: Array.from({ length: 8 }, (_, k) => effet(k)),
    b: Array.from({ length: 8 }, (_, k) => lampe(couleurs(m.get(`b ${k}`)))),
    shift: Array.from({ length: 8 }, (_, k) => lampe(couleurs(m.get(`shift ${k}`)))),
  };
}
