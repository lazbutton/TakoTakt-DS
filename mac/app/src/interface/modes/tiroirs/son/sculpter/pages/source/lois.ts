// La page « La source » sans Svelte : quels réglages sur quelle face, ce que dit la note d'une rangée, les voix de
// l'unisson et les hauteurs des harmoniques. Les lois des ondes sont celles d'ecrans/son/ondes.ts, importées.
// Essayé dans essais/unitaires/grille-sculpter-source.test.ts.
import type { IdReglage } from '../../../../../../../gen/registre';
import { melanger, ONDE, onde, spectre, type Osc } from '../../../../../../ecrans/son/ondes';
import { SOURCE } from '../../../../../../textes/sculpter-source';

export type NumeroOsc = 1 | 2 | 3;

/** Les deux faces d'une rangée : huit places devant, le reste derrière (le bouton « de plus »). */
export interface Faces {
  readonly devant: readonly IdReglage[];
  readonly derriere: readonly IdReglage[];
}

const osc = (n: NumeroOsc, courts: readonly string[]): IdReglage[] => courts.map((c) => `osc${n}.${c}` as IdReglage);

/** Un réglage qui ne s'applique pas n'a pas de cellule : il en prend une quand la forme ou la torsion l'appelle. */
export function facesOsc(n: NumeroOsc, { table, tordu }: { table: boolean; tordu: boolean }): Faces {
  return {
    devant: osc(n, [
      'onde',
      'demi_tons',
      'fin',
      table ? 'position' : 'phase',
      'torsion',
      ...(tordu ? ['quantite'] : []),
      'unisson',
      'ecart',
      ...(tordu ? [] : ['stereo']),
    ]),
    // La phase d'une table et la stéréo d'une onde tordue n'ont plus de place devant.
    derriere: osc(n, [...(table ? ['table', 'phase'] : []), ...(tordu ? ['stereo'] : [])]),
  };
}

const melange = (courts: readonly string[]): IdReglage[] => courts.map((c) => `melange.${c}` as IdReglage);

/** En FM, son indice prend la place de la glisse, à côté du mode. */
export function facesMelange(fm: boolean): Faces {
  return {
    devant: melange(['osc1', 'osc2', 'osc3', 'sub', 'bruit', 'mode', ...(fm ? ['fm', 'jeu'] : ['jeu', 'glisse'])]),
    derriere: melange([
      'bruit_sorte',
      'bruit_frequence',
      'sub_octave',
      'sub_onde',
      'unisson',
      'glisse_loi',
      ...(fm ? ['glisse'] : []),
    ]),
  };
}

/** Ce que dit la rangée d'un oscillateur sous son nom : « Sinus, cinq voix », « Une table : les voyelles ». */
export function noteOsc(o: {
  actif: boolean;
  onde: number;
  table: number;
  unisson: number;
  demiTons: number;
  porteur: boolean;
}): string {
  const T = SOURCE.osc;
  if (!o.actif) return T.coupe;
  if (o.porteur) return T.porteur;
  if (o.onde === ONDE.table) return T.uneTable(T.tables[o.table] ?? '');
  const forme = T.ondes[o.onde] ?? '';
  if (o.unisson > 1) return T.voix(forme, o.unisson);
  if (o.demiTons === 0) return forme;
  if (o.demiTons % 12 === 0) return T.octave(forme, o.demiTons / 12);
  return T.demiTons(forme, o.demiTons);
}

/** Les cycles que montre l'écran d'un oscillateur : deux à sa hauteur, le double une octave plus haut. */
export const cycles = (demiTons: number): number => Math.min(Math.max(2 * 2 ** (demiTons / 12), 0.5), 8);

/** Les voix de l'unisson derrière l'onde : leur décalage en cycles, de part et d'autre, d'autant plus écartées que
 * « écart » l'est. Une seule voix : aucune. */
export function decalages(unisson: number, ecart: number): number[] {
  const voix = Math.min(Math.max(unisson, 1), 7) - 1;
  const force = Math.min(Math.max(ecart / 14, 0.2), 2);
  return Array.from({ length: voix }, (_, i) => {
    const rang = Math.floor(i / 2) + 1;
    return ((i % 2 === 0 ? -1 : 1) * (0.06 * rang * force)) / Math.ceil(voix / 2);
  });
}

/** Les copies à dessiner, derrière l'onde de « n » points sur « tours » cycles. */
export const copies = (o: Osc, n: number, tours: number, decale: readonly number[]): Float64Array[] =>
  decale.map((d) => onde(o, n, tours, d));

export const RAIES = 30;

/** La hauteur de 0 à 1 d'une raie d'amplitude a (échelle de 54 dB, celle des harmoniques de l'ancien écran). */
export const hauteurDe = (a: number): number => (a <= 0 ? 0 : Math.min(Math.max((20 * Math.log10(a) + 54) / 54, 0), 1));

/** Ce que chaque rang de la note pèse dans le mélange des trois oscillateurs. */
export function raies(oscs: readonly (Osc & { niveau: number; demiTons: number })[]): number[] {
  const { parts } = melanger(
    oscs.map((o) => ({ spectre: spectre(o, RAIES), niveau: o.niveau, demiTons: o.demiTons })),
    RAIES,
  );
  return parts.map((p) => hauteurDe(p.reduce((s, x) => s + x, 0)));
}

/** Le lit du bruit sous les raies : sa part de la hauteur, selon sa sorte et, en bande, sa fréquence. */
export function lit(niveau: number, sorte: number, frequence: number): number[] {
  const haut = hauteurDe(niveau / 100) * 0.25;
  if (haut <= 0) return [];
  const hasard = (i: number): number => {
    const x = Math.sin((i + 1) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const milieu = Math.min(Math.max((frequence / 8000) * RAIES, 1), RAIES);
  return Array.from({ length: RAIES }, (_, i) => {
    const forme = sorte === 1 ? 1 - i / 48 : sorte === 2 ? Math.exp(-(((i - milieu) / 6) ** 2)) : 1;
    return haut * forme * (0.6 + 0.4 * hasard(i));
  });
}
