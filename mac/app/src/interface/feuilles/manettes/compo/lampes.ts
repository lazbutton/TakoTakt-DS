// Les lumières des rôles de la fenêtre à deux modes (modele/manettes/compo/) relues de leurs octets, pour les dessins.
// Elles ont les mêmes messages que celles d'aujourd'hui (../lampes.ts) ; ce qui change, ce sont les couleurs : un pad de
// l'APC a la teinte de sa piste, parmi huit, et les pads du MiniLab montrent les scènes et Shift autrement.
import { rvb } from '../../../../modele/manettes/palette';
import { teinteApc, TEINTES } from '../../../../modele/manettes/compo/teintes';
import { BLANC, CITRON, ROUGE, VERT } from '../../../../modele/manettes/teintes';
import type { Lumiere } from '../../../../modele/manettes';
import { lireApc, lireMinilab, type Lampe, type NomTeinte, type VoyantsApc, type VoyantsMinilab } from '../lampes';

/** La teinte d'une piste que dit cette vélocité de pad ; toute autre (le blanc d'un pas tenu) : blanc. */
const DE_LA_PISTE = new Map<number, NomTeinte>(
  (Object.keys(TEINTES) as (keyof typeof TEINTES)[]).map((t) => [teinteApc(t), t]),
);

const octetsDe = (lumieres: readonly Lumiere[]) => new Map(lumieres.map((l) => [l.cle, l.octets]));

/** « lumiere » : le réglage « Lumière des pads ». */
export function lireApcDeCompo(lumieres: readonly Lumiere[], lumiere: number): VoyantsApc {
  const m = octetsDe(lumieres);
  const lus = lireApc(lumieres, lumiere);
  return {
    ...lus,
    pads: lus.pads.map((p, n): Lampe | null =>
      p === null ? null : { force: p.force, teinte: DE_LA_PISTE.get(m.get(`pad ${n}`)?.[2] ?? 0) ?? 'blanc' },
    ),
  };
}

/** Ce que peut montrer un pad de la banque B : la scène qui joue et les autres, celle qu'on a demandée. */
const SCENES: readonly (readonly [NomTeinte, string])[] = [
  ['vert', VERT],
  ['citron', CITRON],
];
/** Un pad de Shift : Compo ou Live, stop et tap, lecture, garder. */
const AVEC_SHIFT: readonly (readonly [NomTeinte, string])[] = [
  ['rose', TEINTES.rose],
  ['blanc', BLANC],
  ['vert', VERT],
  ['rouge', ROUGE],
];

/** La teinte la plus proche à la force près, et cette force (de 0 à 1) ; null : éteint. Les trois couleurs d'un message
 * du MiniLab sont ses octets 10 à 12, de 0 à 127. */
function lampe(octets: readonly number[] | undefined, candidats: typeof SCENES): Lampe | null {
  const c = [octets?.[10] ?? 0, octets?.[11] ?? 0, octets?.[12] ?? 0];
  const fort = Math.max(...c);
  if (fort === 0) return null;
  let mieux: Lampe = { teinte: 'blanc', force: 0 };
  let ecart = Infinity;
  for (const [teinte, hex] of candidats) {
    const plein = rvb(hex).map((x) => x >> 1);
    const max = Math.max(...plein);
    const e = c.reduce((s, x, k) => s + (x / fort - (plein[k] ?? 0) / max) ** 2, 0);
    if (e < ecart) [mieux, ecart] = [{ teinte, force: Math.min(1, fort / max) }, e];
  }
  return mieux;
}

export function lireMinilabDeCompo(lumieres: readonly Lumiere[]): VoyantsMinilab {
  const m = octetsDe(lumieres);
  return {
    // Les effets sont les mêmes d'une fenêtre à l'autre : leur teinte, blanc tant qu'on tient.
    a: lireMinilab(lumieres).a,
    b: Array.from({ length: 8 }, (_, k) => lampe(m.get(`b ${k}`), SCENES)),
    shift: Array.from({ length: 8 }, (_, k) => lampe(m.get(`shift ${k}`), AVEC_SHIFT)),
  };
}
