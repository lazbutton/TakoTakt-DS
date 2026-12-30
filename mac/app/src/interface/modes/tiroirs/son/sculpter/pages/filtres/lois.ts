// La page « Les filtres » sans Svelte : quels réglages sur quelle face, ce que dit la note d'une rangée, et les barres
// du son derrière la réponse d'un filtre. Les lois sont celles d'ecrans/son/filtre.ts, importées ; les barres sont
// recopiées de pages/essentiel/Page.svelte, qui les garde dans son composant. Essayé dans
// essais/unitaires/grille-sculpter-source.test.ts.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { Ouverture } from '../../../../../../../modele';
import { module_, reponse, type Filtre } from '../../../../../../ecrans/son/filtre';
import type { Spectre } from '../../../../../../ecrans/son/ondes';
import { SOURCE } from '../../../../../../textes/sculpter-source';
import { barresDesRaies, barresMesurees } from '../../dessins/spectre';
import type { Faces } from '../source/lois';

const de = (module: string, courts: readonly string[]): IdReglage[] => courts.map((c) => `${module}.${c}` as IdReglage);

/** « ouverture » : la voyelle d'un Formant et la bouche d'un AOU prennent la place de la coupure, qu'ils ne lisent pas. */
export function facesFiltre(n: 1 | 2, ouverture: Ouverture): Faces {
  const communs = ['type', ouverture, 'reso', 'env', 'suivi', 'velocite'];
  const filtre = `filtre${n}`;
  if (n === 1) {
    return {
      devant: [...de(filtre, [...communs, 'saturation']), 'filtres.routage'],
      derriere: de(filtre, ['melange']),
    };
  }
  return { devant: de(filtre, [...communs, 'melange', 'saturation']), derriere: [] };
}

export type PrefixeDeLaPage = 'env_ampli' | 'env_filtre';

/** L'enveloppe du volume porte l'ampli de la voix derrière elle : c'est là que mène l'étage « Ampli » du fil. */
export function facesEnveloppe(prefixe: PrefixeDeLaPage): Faces {
  return {
    devant: de(prefixe, ['delai', 'attaque', 'palier', 'declin', 'maintien', 'relache', 'courbe', 'boucle']),
    derriere: [
      `${prefixe}.courbe_attaque` as IdReglage,
      ...(prefixe === 'env_ampli' ? de('ampli', ['volume', 'pano', 'velocite', 'molette', 'longueur']) : []),
    ],
  };
}

export const noteFiltre = (type: number, actif: boolean): string =>
  actif ? (SOURCE.filtre.types[type] ?? '') : SOURCE.filtre.coupe;

/** Les barres derrière la réponse : le spectre mesuré quand la piste sonne ; au silence, les raies de la note montrée,
 * passées dans les filtres. */
export function barresDuSon(
  mesure: readonly number[] | null,
  somme: Spectre,
  filtres: readonly [Filtre, Filtre],
  parallele: boolean,
  f0: number,
): { barres: number[]; sonne: boolean } {
  const sonne = mesure !== null && Math.max(...mesure) > -80;
  if (mesure !== null && sonne) return { barres: barresMesurees(mesure), sonne };
  const raies = Array.from(somme.amplitude, (a, i): [number, number] => {
    const f = f0 * (i + 1);
    return [f, 20 * Math.log10(Math.max(a * module_(reponse(filtres, parallele, f)), 1e-6))];
  });
  return { barres: barresDesRaies(raies), sonne };
}
