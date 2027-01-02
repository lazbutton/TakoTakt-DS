// Pour les essais : des morceaux dont les scènes ont leurs accords, et ce qu'on y entend à chaque temps (S841). Les deux témoins
// ne se servent d'aucune loi du modèle : l'un lit le morceau comme le moteur (Sequenceur::accord_a), l'autre un projet de la DS
// comme elle (projet_accord_a, source/coeur/projet.c).
import type { IdReglage } from '../../gen/registre';
import { appliquer, auMorceau, projetNeuf, valeurDe, type Operation, type Projet } from '../index';
import type { Hasard } from './hasard';

const nombreDe = (suite: number): IdReglage =>
  (suite === 0 ? 'morceau.nb_accords' : `morceau.nb_accords_${'abcdefghijklmnop'[suite] ?? ''}`) as IdReglage;

/** De une à huit scènes, parfois plus ; chacune joue l'une des seize suites, ou l'une de quelques-unes. */
export function desProgressionsAuHasard(h: Hasard, scenesMax = 8): Projet {
  const entre = (bas: number, haut: number): number => bas + Math.floor(h.part() * (haut - bas + 1));
  const operations: Operation[] = [];
  const regler = (id: IdReglage, valeur: number, rang = 0): void =>
    void operations.push({ op: 'regler', adresse: auMorceau(id, rang), valeur });
  const scenes = entre(1, scenesMax);
  const parmi = [1, 3, 8, 16][entre(0, 3)] ?? 16;
  regler('morceau.nb_scenes', scenes);
  regler('morceau.repart', entre(0, 1));
  const jouees = new Set([0]);
  for (let k = 0; k < scenes; k++) {
    const suite = entre(0, parmi - 1);
    jouees.add(suite);
    regler('scene.cycle', entre(1, 9), k);
    regler('scene.suite', suite, k);
  }
  for (const s of jouees) {
    const n = entre(1, entre(0, 3) === 0 ? 16 : 5);
    regler(nombreDe(s), n);
    for (let k = 0; k < n; k++) {
      regler('accord.fondamentale', entre(0, 11), s * 16 + k);
      regler('accord.qualite', entre(0, 30), s * 16 + k);
      regler('accord.renversement', entre(0, 3), s * 16 + k);
      regler('accord.voicing', entre(0, 3), s * 16 + k);
      regler('accord.octave', entre(-3, 3), s * 16 + k);
      regler('accord.duree', entre(0, 1) === 0 ? 4 : entre(1, 16), s * 16 + k);
    }
  }
  return operations.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Tide'));
}

/** L'accord de chaque temps, scène par scène, jouées l'une après l'autre : tel que l'Atelier le joue. */
export function accordsDeLAtelier(p: Projet): string[][] {
  const v = (id: IdReglage, rang = 0): number => valeurDe(p, auMorceau(id, rang));
  const repart = v('morceau.repart') !== 0;
  let debut = 0;
  return Array.from({ length: v('morceau.nb_scenes') }, (_, scene) => {
    const suite = v('scene.suite', scene);
    const un = (k: number): string =>
      [
        v('accord.fondamentale', k), v('accord.qualite', k), v('accord.renversement', k), v('accord.voicing', k), v('accord.octave', k) + 3,
      ].join(' '); // prettier-ignore
    const tour = Array.from({ length: v(nombreDe(suite)) }, (_x, k) => suite * 16 + k).flatMap((k) =>
      Array.from({ length: v('accord.duree', k) }, () => un(k)),
    );
    const combien = 4 * v('scene.cycle', scene);
    const de = suite === 0 && !repart ? debut : 0;
    debut += combien;
    return Array.from({ length: combien }, (_x, t) => tour[(de + t) % tour.length] ?? '');
  });
}

interface AccordDs {
  readonly fond: number;
  readonly qualite: number;
  readonly renv: number;
  readonly voicing: number;
  readonly octave: number;
  readonly duree: number;
}
/** Un projet de la DS : la demande de « versDs », ou ce que l'import en dit. */
export interface ProjetDs {
  readonly accords: readonly AccordDs[];
  readonly progressions?: readonly (readonly AccordDs[])[];
  readonly scenes: readonly { readonly cycle: number; readonly progression: number }[];
}
/** Les mêmes, tels que la DS les joue. */
export function accordsDeLaDs(p: ProjetDs): string[][] {
  let debut = 0;
  return p.scenes.map(({ cycle, progression }) => {
    const siens = progression === 0 ? p.accords : (p.progressions?.[progression - 1] ?? []);
    const tour = siens.flatMap((a) =>
      Array.from({ length: a.duree }, () => [a.fond, a.qualite, a.renv, a.voicing, a.octave].join(' ')),
    );
    const de = progression === 0 ? debut : 0;
    debut += 4 * cycle;
    return Array.from({ length: 4 * cycle }, (_, t) => tour[(de + t) % tour.length] ?? '');
  });
}
