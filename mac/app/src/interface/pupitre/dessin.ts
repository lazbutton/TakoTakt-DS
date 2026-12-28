// Poser un dessin du Pupitre sur une toile : la mini-fenêtre et l'iPad (../../aquarium) font la même chose, chacun sur la
// sienne. Ce qui passe se décide ailleurs (regie.svelte.ts) ; ce qu'il y a à lire du morceau est déjà là (lecture.ts).
import type { Fine } from './ecrans/toile-hd.js';
import { ECRANS, type Etat, type Molette } from './ecrans/tous.js';
import { dessinerA, ranger } from './lecture';

/** Pourquoi il passe : ce qu'on fait, ce qui arrive, ou rien de tout cela. */
export type Nature = 'geste' | 'annonce' | 'scene' | 'compte' | 'vue' | 'veille';

/** Ce qui passe en ce moment. Deux fois la même clé : rien ne change à l'écran, que ce qui bouge. */
export interface Sujet {
  readonly cle: string;
  readonly ecran: string;
  readonly nature: Nature;
  /** Son temps, en secondes, et de combien il avance en une : 1 à la montre, sinon au tempo du morceau. */
  readonly t: number;
  readonly v: number;
  readonly tranche: number;
  readonly etat: Etat;
  /** Les noms de ses molettes, quand le son a les siens. */
  readonly noms?: readonly string[];
  /** Par molette, le mot d'un choix que le dessin n'a pas : il s'écrit à la place de celui que désigne sa valeur. */
  readonly dits?: readonly (string | undefined)[];
  /** La pieuvre cachée peut sortir. */
  readonly calme?: boolean;
}

/** Ceux qui veulent les pistes à leurs places, et non par rôle. */
const AUX_PLACES = new Set(['bougies', 'bras-mixage', 'bras-pistes']);

/** Ce dessin a-t-il une pieuvre qui s'y cache ? */
export const seCache = (ecran: string): boolean => ECRANS[ecran]?.cachette !== undefined;

/** « vie » : de 0 à 1, la pieuvre qui s'y cache. Lève l'erreur d'un dessin qui échoue. */
export function dessiner(toile: Fine, s: Sujet, vie: number): void {
  const e = ECRANS[s.ecran];
  if (e === undefined) return;
  const molettes = e.FICHE.molettes as (Molette & { nom?: string })[];
  const siens = molettes.map((m) => m.nom);
  s.noms?.forEach((nom, i) => {
    const m = molettes[i];
    if (m !== undefined && nom !== '') m.nom = nom;
  });
  // Le temps d'un dessin, son choix s'appelle autrement : ses listes sont rendues telles quelles.
  const rendre = (s.dits ?? []).map((dit, i) => {
    const choix = molettes[i]?.choix as string[] | undefined;
    const rang = s.etat.v[i] ?? -1;
    const sien = choix?.[rang];
    if (dit === undefined || choix === undefined || sien === undefined) return null;
    choix[rang] = dit;
    return () => void (choix[rang] = sien);
  });
  ranger(AUX_PLACES.has(s.ecran));
  dessinerA(s.t, s.tranche);
  try {
    // Ce qu'il lui manque, sa fiche le dit : mais jamais un chiffre de démonstration à la place d'un vrai.
    const etat = { ...e.FICHE.repos, ...s.etat };
    e.dessiner(toile, etat, s.t);
    if (e.cachette !== undefined && vie > 0) {
      const nul = e.FICHE.calme !== undefined && s.etat.v.every((x) => x === 0);
      e.cachette(toile, nul ? { ...etat, ...e.FICHE.calme } : etat, s.t, vie);
    }
  } finally {
    rendre.forEach((f) => f?.());
    molettes.forEach((m, i) => {
      const nom = siens[i];
      if (nom !== undefined) m.nom = nom;
    });
  }
}
