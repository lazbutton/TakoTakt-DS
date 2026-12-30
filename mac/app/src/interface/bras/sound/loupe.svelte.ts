// La loupe : le réglage qu'un doigt vise sur sa case, et que le ruban montre de près tant qu'il y reste.
class Loupe {
  /** L'identifiant de sa case (Montre.id) ; null : aucun. */
  ici = $state.raw<string | null>(null);
}
export const loupe = new Loupe();
