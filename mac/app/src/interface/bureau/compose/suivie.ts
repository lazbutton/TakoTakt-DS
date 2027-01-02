// La page suit la lecture, sans écran : en SONG, ou quand une scène est lancée d'ailleurs. Tant qu'un champ ou un menu est
// ouvert, elle reste : ils parlent de la section qu'on voit. Refermés, elle rejoint ce qu'on entend, sauf si l'on est allé
// ailleurs entre-temps, ou si l'on regardait exprès une autre section que celle qui joue.
export class Suivie {
  /** La section que la page montrait quand la lecture est partie sans elle ; null : elle n'a rien manqué. */
  private laissee: number | null = null;

  /** La lecture passe à une section. Rend celle qu'il faut montrer ; null : la page reste où elle est. */
  passer(joue: number, montree: number, ouvert: boolean): number | null {
    this.laissee = ouvert ? (this.laissee ?? montree) : null;
    return ouvert ? null : joue;
  }
  /** Le champ, ou le menu, se referme ; « joue » : ce qu'on entend, null à l'arrêt. */
  refermer(joue: number | null, montree: number): number | null {
    const { laissee } = this;
    this.laissee = null;
    return laissee === montree ? joue : null;
  }
}
