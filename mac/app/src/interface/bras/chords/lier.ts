// LINK : la loi d'accord_lier (source/coeur/accords.c), refaite. D'après l'accord d'avant, le renversement et l'octave où
// les voix du haut bougent le moins, la fondamentale dessous (« + Basse »). Sans écran.
import { reglage } from '../../../gen/registre';
import {
  auMorceau,
  rangDAccord,
  suiteDuRang,
  valeurParmi,
  type Operation,
  type Projet,
  type Reglages,
} from '../../../modele';
import { notesDe } from '../../etat/accords';
import { lAccord, nombreDAccords } from './loi';

const [RENV, VOICING, OCTAVE] = ['accord.renversement', 'accord.voicing', 'accord.octave'] as const;
const PLUS_BASSE = 3;

/** Ce que bougent les voix du haut : chacune jusqu'à la plus proche d'avant, en demi-tons. La plus grave ne compte pas. */
function ecartDesVoix(avant: readonly number[], notes: readonly number[]): number {
  const dessus = avant.slice(1);
  return notes.slice(1).reduce((total, x) => total + Math.min(127, ...dessus.map((y) => Math.abs(x - y))), 0);
}

/** Cet accord, relié à celui d'avant : sa fondamentale, sa sorte et sa durée restent. */
export function accordLie(avant: Reglages, accord: Reglages): Reglages {
  const renversements = reglage(RENV).max + 1;
  const notesDeSaSorte = notesDe({ 'accord.qualite': valeurParmi(accord, reglage('accord.qualite')) }).length;
  const depuis = notesDe(avant);
  const dAvant = valeurParmi(avant, reglage(OCTAVE));
  const { min, max } = reglage(OCTAVE);
  let [choix, mieux] = [accord, Number.POSITIVE_INFINITY];
  for (let octave = dAvant - 1; octave <= dAvant + 1; octave++) {
    for (let renv = 0; renv < Math.min(renversements, notesDeSaSorte); renv++) {
      const x = { ...accord, [VOICING]: PLUS_BASSE, [RENV]: renv, [OCTAVE]: Math.min(Math.max(octave, min), max) };
      const notes = notesDe(x);
      // À égalité, le plus près de l'octave d'avant, puis le premier trouvé.
      const ecart =
        Math.trunc((ecartDesVoix(depuis, notes) * 120) / (notes.length - 1)) * 4 + Number(octave !== dAvant);
      if (ecart < mieux) [choix, mieux] = [x, ecart];
    }
  }
  return choix;
}

export interface Lien {
  /** Ce qui l'écrit, d'un seul « défaire » ; null : il n'y a rien à changer. */
  readonly operation: Operation | null;
  readonly accord: Reglages;
  /** Celui qu'on choisit ensuite : appuyer encore parcourt la suite. */
  readonly suivant: number;
}

/** LINK à cette place : le premier se relie au dernier. */
export function lienDe(p: Projet, rang: number): Lien {
  const suite = suiteDuRang(rang);
  const n = nombreDAccords(p, suite);
  /** Une place de sa suite, qui tourne. */
  const au = (k: number): number => rangDAccord(suite, k % n);
  const k = rang - au(0);
  const a = lAccord(p, rang);
  const lie = n > 1 ? accordLie(lAccord(p, au(k + n - 1)), a) : a;
  const operations = [RENV, VOICING, OCTAVE].flatMap((id): Operation[] => {
    const valeur = valeurParmi(lie, reglage(id));
    return valeur === valeurParmi(a, reglage(id)) ? [] : [{ op: 'regler', adresse: auMorceau(id, rang), valeur }];
  });
  return {
    operation: operations.length > 0 ? { op: 'ensemble', nom: 'accord', operations } : null,
    accord: lie,
    suivant: au(k + 1),
  };
}
