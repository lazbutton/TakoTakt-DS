// TakoTakt Atelier : ce que l'interface voit du reste de l'app. Rien d'autre ne traverse : la
// fenêtre est isolée (contextIsolation, sandbox), et pont.ts ne pose que ceci sur window.atelier.

/** Où en est le moteur sonore. */
export type EtatMoteur =
  { etat: 'attente' } | { etat: 'pret'; version: string; reglages: number } | { etat: 'absent'; pourquoi: string };

export interface Pont {
  moteur: {
    /** L'état du moteur, maintenant. */
    etat(): Promise<EtatMoteur>;
    /** Appelle « suite » à chaque changement d'état ; rend de quoi ne plus suivre. */
    suivre(suite: (etat: EtatMoteur) => void): () => void;
  };
  /** L'interface est dessinée (les polices sont là). */
  prete(): void;
}

/** Les canaux entre la fenêtre et le processus principal. */
export const CANAUX = {
  moteurEtat: 'moteur:etat',
  moteurChange: 'moteur:change',
  interfacePrete: 'interface:prete',
} as const;

declare global {
  interface Window {
    atelier: Pont;
  }
}
