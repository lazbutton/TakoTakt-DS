// Ce que joue le kit qu'on regarde, tel que les lignes et la loupe le montrent : ce qui est écrit, et ce qu'y changent
// l'énergie et le fill. Un seul endroit le calcule. null : rien ne change ce qui est écrit.
import type { JeuDUnFut } from './lignes/cases';

class JeuMontre {
  /** Le jeu de ce fût ; null : ce qui est écrit, tel quel. */
  readonly du: (fut: number) => JeuDUnFut | null = () => null;
}

export const jeuMontre = new JeuMontre();
