// L'écran de l'iPad : trois dessins du Pupitre, tels quels. En grand, ce qui passe dans la mini-fenêtre : le réglage qu'on
// touche, une vue, une annonce, le carton d'une scène. Dessous, à moitié taille, la pieuvre qui tient les pistes, et la roue
// des scènes. Deux fois plus larges que hauts, ils remplissent à eux trois un écran de quatre sur trois.
//
// Rien ici n'est dessiné pour l'iPad : le trait, la pieuvre et les passages d'un dessin à l'autre sont les leurs.
//
// L'Atelier parle soixante fois par seconde, mais le Wi-Fi hésite : une image n'attend jamais une nouvelle. Chacune porte
// l'heure du Mac ; entre deux, le morceau avance ici tout seul, au tempo.
import { dessiner, type Sujet } from '../interface/pupitre/dessin';
import { PIEUVRE } from '../interface/pupitre/ecrans/pages.js';
import { DUREE } from '../interface/pupitre/ecrans/passages.js';
import { ECRANS } from '../interface/pupitre/ecrans/tous.js';
import { avancer, jouerALaMain, lire } from '../interface/pupitre/lecture';
import type { Nouvelle, Reponse } from './nouvelle';
import { ToileLumiere, type Page, type Photo } from './toile-lumiere';

/** La dalle d'un dessin. */
const LARGE = 128;
/** Un dessin qui a des mots les met à ras bord : ici, il prend un peu d'air. */
const MARGE = 0.96;
/** Autour des trois, et entre le grand et les deux autres : une part de la largeur. */
const BORD = 0.015;
const ENTRE = 0.02;
/** Sans nouvelle pendant ce temps, en secondes, l'Atelier est parti. */
export const SILENCE = 2.5;
/** Sur combien de nouvelles se cherche la plus rapide. */
const FENETRE = 600;
/** Le téléphone à ficelle : personne au bout. */
const SANS_LE_MAC = 'ficelle';

const borne = (x: number): number => Math.min(Math.max(x, 0), 1);
const sansMac = (n: number): Sujet => ({
  cle: SANS_LE_MAC,
  ecran: SANS_LE_MAC,
  nature: 'veille',
  t: n,
  v: 1,
  tranche: -1,
  etat: { v: [0, 0, 0, 0], actif: -1, lien: 0 },
});

/** Un dessin, le coin de sa case et sa largeur. */
type Place = readonly [s: Sujet, x: number, y: number, large: number];

/** Un dessin à sa place. Quand un autre vient, la pieuvre passe de l'un à l'autre, comme dans la mini-fenêtre. */
class Case {
  private vu: Sujet | null = null;
  private t = 0;
  private vie = 0;
  private passage: { ecran: string; debut: number } | null = null;
  private large = 0;
  private passages = Math.floor(Math.random() * PIEUVRE.passages.length);
  private avant: Photo | null = null;

  constructor(
    private readonly toile: ToileLumiere,
    private readonly refuser: (ecran: string, raison: string) => void,
  ) {}

  /** Ce qui vient n'aura rien à remplacer. */
  oublier(): void {
    this.vu = this.passage = null;
  }
  /** Avant l'image : ce qui passe, où il en est, et la photo de ce qui s'en va. « depuis » : ce qui s'est passé, en secondes,
   * depuis que le Mac a dit cela. */
  preparer(s: Sujet, large: number, n: number, dt: number, depuis: number): void {
    const { toile: T, vu } = this;
    this.large = large;
    const cible = s.t + depuis * s.v;
    if (vu?.cle === s.cle) {
      const ici = this.t + dt * s.v;
      this.t = Math.abs(cible - ici) > 0.2 ? cible : ici + (cible - ici) * 0.15;
    } else {
      if (vu !== null) {
        const l = PIEUVRE.passages;
        this.passage = { ecran: l[this.passages++ % l.length] ?? '', debut: n };
        this.avant = T.photographier(this.avant, large, large / 2, () => this.poser(vu, 0, 0, large));
      }
      this.vie = 0;
      this.t = cible;
    }
    this.vu = s;
    this.vie = borne(this.vie + (s.calme === true ? dt : -4 * dt));
    if (this.passage !== null && n - this.passage.debut >= DUREE) this.passage = null;
  }
  /** L'image elle-même. */
  montrer(x: number, y: number, n: number): void {
    const { vu: s, large, passage } = this;
    if (s === null) return;
    if (passage === null || !this.melanger(passage.ecran, (n - passage.debut) / DUREE, s, x, y, n))
      this.poser(s, x, y, large);
  }
  /** Un passage pour rien, que personne ne verra : la première fois, la carte graphique prépare ses programmes et sa mémoire, et
   * cela se verrait. Faux : ce n'est pas le moment. */
  repeter(ecran: string, k: number, n: number): boolean {
    const { toile: T, vu: s, large } = this;
    if (s === null || this.passage !== null) return false;
    this.avant ??= T.photographier(null, large, large / 2, () => this.poser(s, 0, 0, large));
    T.commencer();
    this.melanger(ecran, k, s, 0, 0, n);
    T.montrer();
    return true;
  }
  private melanger(ecran: string, k: number, s: Sujet, x: number, y: number, n: number): boolean {
    const { toile: T, large, avant } = this;
    const melange = ECRANS[ecran];
    if (melange === undefined || avant === null) return false;
    const z = large / LARGE;
    T.effacer();
    T.placer(x, y, z, [x, y, x + large, y + large / 2]);
    // Celui qui vient se trace à l'écran, en direct : le geste le découvre.
    const apres: Page = { tracer: (dx, dy) => this.poser(s, x, y, large, dx * z, dy * z) };
    const etat = { v: [0, 0, 0, 0], actif: -1, avant, apres, k: Math.min(k, 0.999) };
    melange.dessiner(T, { ...melange.FICHE.repos, ...etat }, n);
    T.finir();
    return true;
  }

  /** Décalé de (dx, dy), en points de l'écran, il reste dans sa case. */
  private poser(s: Sujet, x: number, y: number, large: number, dx = 0, dy = 0): void {
    const { toile: T } = this;
    const k = (ECRANS[s.ecran]?.FICHE.molettes.length ?? 0) === 0 ? 1 : MARGE;
    T.effacer();
    T.placer(x + dx + (large * (1 - k)) / 2, y + dy + (large * (1 - k)) / 4, (large * k) / LARGE, [
      x,
      y,
      x + large,
      y + large / 2,
    ]);
    try {
      dessiner(T, { ...s, t: this.t }, this.vie);
    } catch (e) {
      this.refuser(s.ecran, String(e));
    }
    T.finir();
  }
}

export class Ecran {
  repondre: (r: Reponse) => void = () => undefined;
  readonly toile: ToileLumiere;
  /** Trois dessins, ou un seul. */
  seul = false;
  private readonly refuses = new Set<string>();
  private readonly cases: readonly Case[];
  private nouvelle: Nouvelle | null = null;
  private n = 0;
  private recue = -Infinity;
  /** De combien notre montre avance sur celle du Mac : le plus petit écart vu, celui de la nouvelle la plus rapide. */
  private ecarts: number[] = [];
  private decalage = 0;
  private pas = 0;
  /** Les passages à répéter avant qu'ils servent, chacun à deux moments : un par image, les premières. */
  private readonly repetitions = [0.3, 0.7].flatMap((k) => PIEUVRE.passages.map((ecran) => ({ ecran, k })));

  constructor(canvas: HTMLCanvasElement) {
    this.toile = new ToileLumiere(canvas);
    this.cases = [0, 1, 2].map(() => new Case(this.toile, (ecran, raison) => this.refuser(ecran, raison)));
  }

  /** Une nouvelle de l'Atelier ; « ms » : l'heure d'ici, celle que donne performance.now(). */
  recevoir(x: Nouvelle, ms: number): void {
    const n = ms / 1000;
    // Elle se réveille sur un écran noir.
    if (this.nouvelle === null) this.cases[0]?.oublier();
    // Un autre Mac, ou le même reparti de zéro : sa montre n'est plus la même.
    if (this.nouvelle === null || Math.abs(n - x.h - this.decalage) > 5) this.ecarts = [];
    this.ecarts.push(n - x.h);
    if (this.ecarts.length > FENETRE) this.ecarts.shift();
    this.decalage = Math.min(...this.ecarts);
    this.nouvelle = x;
    this.recue = n;
    if (x.lu !== undefined) lire(x.lu);
    for (const [tranche, note, velocite] of x.mains ?? []) jouerALaMain(tranche, note, velocite, n);
  }
  /** L'Atelier est parti. */
  perdre(): void {
    if (this.nouvelle !== null) this.cases[0]?.oublier();
    this.nouvelle = null;
  }
  /** On a touché l'écran. */
  toucher(): void {
    this.repondre({ quoi: 'suivante' });
  }
  private refuser(ecran: string, raison: string): void {
    if (this.refuses.has(ecran)) return;
    this.refuses.add(ecran);
    this.repondre({ quoi: 'refus', ecran, raison });
  }

  /** Une image. */
  image(ms: number): void {
    const n = ms / 1000;
    const dt = Math.min(Math.max(n - this.n, 0), 0.1);
    this.n = n;
    if (n - this.recue > SILENCE) this.perdre();
    const { toile: T, nouvelle: x } = this;
    const { width: l, height: h } = T.canvas;
    // Personne au bout du fil.
    if (x === null) {
      const large = Math.floor(Math.min(l, h * 2) / 4) * 4;
      const [gauche, haut] = [Math.round((l - large) / 2), Math.round((h - large / 2) / 2)];
      return this.peindre([[sansMac(n), gauche, haut, large]], n, dt, 0);
    }
    // Depuis que le Mac a dit cela, à sa montre.
    const depuis = Math.max(n - this.decalage - x.h, 0);
    const cible = x.pas + (x.joue ? (depuis * x.tempo) / 15 : 0);
    const ici = this.pas + (x.joue ? (dt * x.tempo) / 15 : 0);
    this.pas = !x.joue || Math.abs(cible - ici) > 0.75 ? cible : ici + (cible - ici) * 0.15;
    avancer({ pas: this.pas, joue: x.joue, niveaux: x.niveaux }, n);
    // Le grand sur la largeur, les deux autres dessous : quatre sur trois, tout juste.
    const large = Math.floor(Math.min(l * (1 - 2 * BORD), this.seul ? h * 2 : h / (0.75 + ENTRE)) / 4) * 4;
    const dessous = Math.round(large * (0.5 + ENTRE));
    const tout = this.seul ? large / 2 : dessous + large / 4;
    const [gauche, haut] = [Math.round((l - large) / 2), Math.round((h - tout) / 2)];
    const places: Place[] = [[x.sujet, gauche, haut, large]];
    if (!this.seul)
      x.cotes.slice(0, 2).forEach((s, i) => places.push([s, gauche + (i * large) / 2, haut + dessous, large / 2]));
    this.peindre(places, n, dt, depuis);
  }
  /** S'il faut une photo, elle d'abord ; puis l'écran, d'un trait. */
  private peindre(places: readonly Place[], n: number, dt: number, depuis: number): void {
    const { toile: T, cases } = this;
    const bonnes = places.map(([s]) => !this.refuses.has(s.ecran));
    places.forEach(([s, , , large], i) => {
      if (bonnes[i] === true) cases[i]?.preparer(s, large, n, dt, depuis);
    });
    const { repetitions: r } = this;
    const suivante = r[r.length - 1];
    if (suivante !== undefined && cases[0]?.repeter(suivante.ecran, suivante.k, n) === true) r.pop();
    T.commencer();
    places.forEach(([, x, y], i) => {
      if (bonnes[i] === true) cases[i]?.montrer(x, y, n);
    });
    T.montrer();
  }
}
