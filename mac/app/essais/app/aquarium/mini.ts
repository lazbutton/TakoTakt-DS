// Un dessin sur la toile de la mini-fenêtre, comme l'app le fait. Un programme à part de comparer.ts : lui passe par la
// réécriture pour iOS 12, et une faute de celle-ci ne doit pas se retrouver des deux côtés.
import { dessiner, type Sujet } from '../../../src/interface/pupitre/dessin';
import { ToileCanvas } from '../../../src/interface/pupitre/ecrans/toile-hd.js';

export function mini(canvas: HTMLCanvasElement, large: number): (s: Sujet, vie: number) => void {
  const toile = new ToileCanvas(canvas).tailler(large);
  return (s, vie) => {
    toile.effacer();
    dessiner(toile, s, vie);
    toile.finir();
  };
}
