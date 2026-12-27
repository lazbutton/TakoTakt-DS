// Ce que montre un étage du fil quand le moteur ne le mesure pas (rien ne sonne, ou la DS joue la piste) : l'onde à
// cet endroit du son, calculée d'après les réglages. Les lois sont celles de l'ancien écran Son (ecrans/son/ondes.ts,
// filtre.ts, loiEnveloppe.ts), importées ; l'assemblage est recopié de son Fil.svelte, qui le garde dans un composant.
import { enDb, reponse, type Filtre } from '../../../../ecrans/son/filtre';
import { valeur, type Enveloppe } from '../../../../ecrans/son/loiEnveloppe';
import { melanger, recomposer, spectre, type Spectre } from '../../../../ecrans/son/ondes';
import type { OscDeLaPiste } from '../../../../ecrans/son/piste';

/** Les harmoniques des oscillateurs mêlés, sur la note jouée. */
export const harmoniques = (oscs: readonly OscDeLaPiste[]): Spectre =>
  melanger(oscs.map((o) => ({ spectre: spectre(o), niveau: o.niveau, demiTons: o.demiTons }))).somme;

/** Un spectre passé dans les filtres, harmonique par harmonique, pour une note de f0 Hz. */
export function filtrer(s: Spectre, filtres: readonly [Filtre, Filtre], parallele: boolean, f0: number): Spectre {
  const sortie = { amplitude: s.amplitude.slice(), phase: s.phase.slice() };
  for (let k = 1; k <= sortie.amplitude.length; k++) {
    const [re, im] = reponse(filtres, parallele, f0 * k);
    sortie.amplitude[k - 1] = (sortie.amplitude[k - 1] ?? 0) * 10 ** (enDb([re, im]) / 20);
    sortie.phase[k - 1] = (sortie.phase[k - 1] ?? 0) + Math.atan2(im, re);
  }
  return sortie;
}

/** « n » points de cette onde, sur « cycles » cycles. */
export const dessiner = (s: Spectre, n: number, cycles: number): Float64Array => recomposer(s, n, cycles);

/** Une note tenue puis lâchée, de 0 à 1 sur toute sa durée. */
function forme(env: Enveloppe): (u: number) => number {
  const total = Math.max((env.delai + env.attaque + env.palier + env.declin) * 1.4, 200) + env.relache;
  return (u) => valeur(env, total - env.relache, u * total);
}

/** Ce que l'ampli fait du son : « notes » notes à la suite. */
export function salve(env: Enveloppe, n: number, notes = 2, tours = 20): Float64Array {
  const f = forme(env);
  return Float64Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    return f((u * notes) % 1) * Math.sin(2 * Math.PI * tours * u);
  });
}

/** La même, avec ce que lui ajoutent les effets : un reste entre les notes, d'autant plus qu'il y en a. */
export function salveEtEffets(env: Enveloppe, n: number, effets: number, notes = 2, tours = 20): Float64Array {
  const f = forme(env);
  const reste = Math.min(effets, 4) * 0.08;
  return Float64Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    const place = (u * notes) % 1;
    const autour = (place + 0.5) % 1;
    return (f(place) * (1 - reste) + reste * Math.exp(-2.4 * autour)) * Math.sin(2 * Math.PI * tours * u);
  });
}

/** Le chemin d'une onde de −1 à 1 dans un cadre l × h, avec ces marges de côté et de haut. */
export function trace(points: ArrayLike<number>, l: number, h: number, mx: number, my: number, echelle = 1): string {
  let d = '';
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const x = mx + ((l - 2 * mx) * i) / (n - 1);
    const y = h / 2 - (h / 2 - my) * (points[i] ?? 0) * echelle;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}
