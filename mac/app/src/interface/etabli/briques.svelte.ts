// Les briques posées sur la page, et ce qui passe un instant sur l'une d'elles. Une annonce (S414) est un dessin du
// Pupitre qui prend la place d'un écran une seconde ou deux, puis l'écran revient : la brique le dessine d'elle-même,
// il suffit de dire sur laquelle (« passer »). Les briques s'inscrivent seules en se posant, dans l'ordre de la page.
import { battement } from './battement.svelte';

/** Une brique sur la page, pour qui cherche où faire passer quelque chose. */
export interface Posee {
  /** Son nom sur la page (l'attribut data-ecran). */
  readonly id: string;
  /** Où elle est : sur l'établi, sur l'étagère d'un grand moniteur, ou une petite (une des quatre demandes). */
  readonly ou: 'etabli' | 'etagere' | 'petite';
  /** On est en train de la régler : rien ne doit la couvrir. */
  tenue(): boolean;
}
/** Ce qui passe sur une brique : un dessin, ce qu'il lit par-dessus sa fiche, depuis quand, pour combien de temps. */
export interface Passage {
  readonly sur: string;
  readonly ecran: string;
  readonly etat: Readonly<Record<string, unknown>>;
  /** À la montre de la page, en secondes (performance.now() / 1000). */
  readonly debut: number;
  readonly duree: number;
}

class Briques {
  /** Celles de la page, dans l'ordre où elles se sont posées. */
  posees = $state.raw<readonly Posee[]>([]);
  /** Ce qui passe en ce moment ; null : rien. */
  passage = $state.raw<Passage | null>(null);

  /** Une brique se pose ; rend de quoi l'ôter. */
  poser(b: Posee): () => void {
    this.posees = [...this.posees, b];
    return () => (this.posees = this.posees.filter((x) => x !== b));
  }
  /** Où une annonce irait : l'étagère s'il y en a une, sinon le premier grand écran qu'on ne règle pas ; null : nulle
   * part (on règle le seul écran qu'il y a). « sur » : cette brique-là, si elle est sur la page et libre. */
  ouPasser(sur?: string): string | null {
    const libres = this.posees.filter((b) => !b.tenue());
    const voulue = libres.find((b) => b.id === sur);
    const choisie = voulue ?? libres.find((b) => b.ou === 'etagere') ?? libres.find((b) => b.ou === 'etabli');
    return choisie?.id ?? null;
  }
  /** Fait passer ce dessin sur une brique, « duree » secondes ; rend faux s'il n'y avait nulle part où passer. */
  passer(ecran: string, etat: Passage['etat'] = {}, duree = 1.5, sur?: string): boolean {
    const ou = this.ouPasser(sur);
    if (ou === null) return false;
    this.passage = { sur: ou, ecran, etat, debut: performance.now() / 1000, duree };
    battement.tenir(duree + 0.2);
    return true;
  }
  /** Ce qui passe sur cette brique en ce moment ; null : rien, ou c'est fini. */
  sur(id: string): Passage | null {
    const p = this.passage;
    return p !== null && p.sur === id && performance.now() / 1000 < p.debut + p.duree ? p : null;
  }
}

export const briques = new Briques();
