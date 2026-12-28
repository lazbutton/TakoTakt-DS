// Les pages du plan : une section (ou une étape de SOUND) dit les siennes par `export const auPlan` dans le
// `<script module>` de son fichier. Le plan les trouve seul et grandit quand une section arrive ; une section qui n'en
// dit rien y est quand même, par son nom (etabli/plan/LISEZMOI.md). Ici, les lois sans écran.
import type { Projet } from '../../../modele';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Page } from '../../pupitre/pages';
import { SECTIONS, type Section } from '../../etat/etabli.svelte';

/** Ce qu'une section dit d'une de ses pages. */
export interface PageDeSection {
  /** En anglais, dans ses textes (« TIME »). */
  readonly nom: string;
  /** Y aller : la section l'écrit dans `etabli` (l'étape, le volet, la rangée). */
  readonly aller: () => void;
  /** Ce que montre son écran : la page que lit sa brique, avec ses vraies valeurs. Sans rien : la vignette est noire. */
  readonly brique?: (projet: Projet) => Page | null;
  /** Son dessin, s'il n'est pas au Pupitre (Brique, « dessin »). */
  readonly dessin?: Ecran;
  /** Pour un écran qui n'est pas au Pupitre (la grille, l'arc, le gué) : de quoi le peindre, avec ses vraies valeurs, sur
   * une toile de `L` × `H` unités, de deux sur un. */
  readonly libre?: (projet: Projet) => (toile: Fine, L: number, H: number) => void;
  /** Sa largeur en unités : 128 comme une dalle, ou 172, celle de la grille (sans rien). */
  readonly unites?: number;
  /** Elle n'est que pour un instrument, ou que pour un kit. */
  readonly pour?: 'inst' | 'kit';
  /** Sa place parmi les pages de sa section, quand plusieurs fichiers en disent (les étapes de SOUND). */
  readonly rang?: number;
}

export interface PageDuPlan extends PageDeSection {
  readonly section: Section;
}

export interface SectionDuPlan {
  readonly section: Section;
  readonly pages: readonly PageDuPlan[];
}

/** Un fichier de section ou d'étape : ce que son `<script module>` exporte. */
export interface ModuleDeSection {
  readonly auPlan?: readonly PageDeSection[];
}

const nomDeSection = (chemin: string): Section | null => {
  const m = /sections\/([a-z]+)\//.exec(chemin);
  return SECTIONS.find((s) => s === m?.[1]) ?? null;
};

/**
 * Le plan, d'après les fichiers trouvés (chemin → module) : les cinq sections dans l'ordre de la ligne du haut (leur nom
 * y mène, qu'elles aient dit des pages ou non), et sous chacune les pages de ce qu'est la piste choisie, par leur rang.
 */
export function lePlan(
  fichiers: Readonly<Record<string, ModuleDeSection>>,
  sorte: 'inst' | 'kit',
): readonly SectionDuPlan[] {
  return SECTIONS.map((section) => ({
    section,
    pages: Object.entries(fichiers)
      .filter(([chemin]) => nomDeSection(chemin) === section)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, m]) => m.auPlan ?? [])
      .filter((p) => p.pour === undefined || p.pour === sorte)
      .sort((a, b) => (a.rang ?? 0) - (b.rang ?? 0))
      .map((p) => ({ ...p, section })),
  }));
}
