// Ce qu'on vient de demander au moteur, tant qu'il n'a pas répondu. L'écran apprend ce qui joue par la télémétrie, un
// instant après l'avoir demandé : un second toucher plus rapide qu'elle déciderait d'après ce qui n'est déjà plus vrai
// (arrêter puis relancer sous 40 ms arrêtait deux fois ; une scène puis une case sous 60 ms perdait la case).
//
// Rien ici ne se dessine : l'écran montre ce que dit le moteur. Seul le geste d'après s'y fie.

/** Une réponse vient en deux images d'ordinaire. Passé ce temps, en ms, le moteur a refusé, ou n'a pas entendu : on le croit. */
export const RETENUE = 150;

export class Demande<T> {
  private dite: { readonly quoi: T; readonly fin: number } | null = null;
  constructor(private readonly heure: () => number = () => performance.now()) {}

  dire(quoi: T): void {
    this.dite = { quoi, fin: this.heure() + RETENUE };
  }
  /** Ce qui sera vrai : la demande si le moteur ne l'a pas encore dite, sinon ce qu'il dit. */
  ou(dit: T): T {
    if (this.dite === null) return dit;
    if (dit !== this.dite.quoi && this.heure() < this.dite.fin) return this.dite.quoi;
    this.dite = null;
    return dit;
  }
}
