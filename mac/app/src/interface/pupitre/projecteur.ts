// Ce que la régie choisit, sur la toile de la mini-fenêtre : le dessin qui passe, le passage de l'un à l'autre, et la
// pieuvre qui s'y cache quand on ne touche plus à rien.
import { dessiner, type Sujet } from './dessin';
import { PIEUVRE } from './ecrans/pages.js';
import { DUREE } from './ecrans/passages.js';
import type { ToileCanvas } from './ecrans/toile-hd.js';
import { ECRANS } from './ecrans/tous.js';
import type { Regie } from './regie.svelte';

export class Projecteur {
  private passage: { ecran: string; avant: HTMLCanvasElement; debut: number } | null = null;
  private passages = Math.floor(Math.random() * PIEUVRE.passages.length);
  private cle = '';
  private vie = 0;
  private n = 0;

  constructor(
    private readonly regie: Regie,
    private readonly principale: ToileCanvas,
    private readonly autre: ToileCanvas,
  ) {}

  /** La largeur de l'image, en points de l'écran. */
  tailler(largeur: number): void {
    this.principale.tailler(largeur);
    this.autre.tailler(largeur);
  }

  /** Une image de plus ; « ms » : l'instant que donne la boucle. */
  image(ms: number): void {
    const n = ms / 1000;
    const dt = Math.min(Math.max(n - this.n, 0), 0.1);
    this.n = n;
    const s = this.regie.voir(ms);
    if (s.cle !== this.cle) {
      if (this.cle !== '') {
        const l = PIEUVRE.passages;
        this.passage = { ecran: l[this.passages++ % l.length] ?? '', avant: this.principale.photo(), debut: n };
      }
      this.cle = s.cle;
      this.vie = 0;
    }
    this.vie = Math.min(Math.max(this.vie + (s.calme === true ? dt : -4 * dt), 0), 1);
    if (this.passage !== null && n - this.passage.debut >= DUREE) this.passage = null;
    const { passage } = this;
    const melange = passage === null ? undefined : ECRANS[passage.ecran];
    if (passage === null || melange === undefined) return this.poser(this.principale, s);
    this.poser(this.autre, s);
    this.principale.effacer();
    const k = Math.min((n - passage.debut) / DUREE, 0.999);
    const etat = { v: [0, 0, 0, 0], actif: -1, avant: passage.avant, apres: this.autre.canvas, k };
    melange.dessiner(this.principale, { ...melange.FICHE.repos, ...etat }, n);
    this.principale.finir();
  }

  private poser(toile: ToileCanvas, s: Sujet): void {
    toile.effacer();
    try {
      if (!(s.ecran in this.regie.erreurs)) dessiner(toile, s, this.vie);
    } catch (x) {
      this.regie.refuser(s.ecran, String(x));
    }
    toile.finir();
  }
}
