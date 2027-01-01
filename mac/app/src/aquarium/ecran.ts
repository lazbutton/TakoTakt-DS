// L'écran de l'iPad : des dessins du Pupitre dans des cases, un écran pour Compo, un pour Live. Lesquels et où, l'Atelier le dit
// (disposition.ts, Réglages › iPad) : ce qu'on touche, la phrase qu'on écrit, le son qu'on règle, qui joue, où l'on en est…
//
// Le trait et la pieuvre sont ceux du Pupitre. Un dessin prend la place d'un autre d'un coup, sans
// les passages de la mini-fenêtre : l'utilisateur les a fait retirer (27 décembre 2026).
//
// L'Atelier parle soixante fois par seconde, mais le Wi-Fi hésite : une image n'attend jamais une nouvelle. Chacune porte
// l'heure du Mac ; entre deux, le morceau avance ici tout seul, au tempo.
import { dessiner, type Sujet } from '../interface/pupitre/dessin';
import { ECRANS } from '../interface/pupitre/ecrans/tous.js';
import { avancer, jouerALaMain, lire, lireLeMotif } from '../interface/pupitre/lecture';
import { Suivi, SUIT } from '../interface/pupitre/suivi';
import { cadrer, CASES, placesDe } from './disposition';
import type { Nouvelle, Reponse } from './nouvelle';
import { ToileLumiere } from './toile-lumiere';

/** La dalle d'un dessin. */
const LARGE = 128;
/** Un dessin qui a des mots les met à ras bord : ici, il prend un peu d'air. */
const MARGE = 0.96;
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

/** Un dessin à sa place, et où il en est. */
class Case {
  private cle: string | null = null;
  private t = 0;
  private vie = 0;

  constructor(
    private readonly toile: ToileLumiere,
    private readonly refuser: (ecran: string, raison: string) => void,
  ) {}

  /** « depuis » : ce qui s'est passé, en secondes, depuis que le Mac a dit cela. */
  montrer([s, x, y, large]: Place, dt: number, depuis: number): void {
    const cible = s.t + depuis * s.v;
    if (this.cle === s.cle) {
      const ici = this.t + dt * s.v;
      this.t = Math.abs(cible - ici) > 0.2 ? cible : ici + (cible - ici) * 0.15;
    } else {
      this.cle = s.cle;
      this.vie = 0;
      this.t = cible;
    }
    this.vie = borne(this.vie + (s.calme === true ? dt : -4 * dt));
    this.poser(s, x, y, large);
  }
  private poser(s: Sujet, x: number, y: number, large: number): void {
    const { toile: T } = this;
    const k = (ECRANS[s.ecran]?.FICHE.molettes.length ?? 0) === 0 ? 1 : MARGE;
    T.effacer();
    T.placer(x + (large * (1 - k)) / 2, y + (large * (1 - k)) / 4, (large * k) / LARGE, [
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
  /** Toutes les cases, ou la première seule. */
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
  /** Le doigt, que la pieuvre suit quand rien ne joue ; et la place de son dessin, pour savoir où il est. */
  private readonly suivi = new Suivi();
  private grand: readonly [gauche: number, haut: number, large: number] = [0, 0, 1];

  constructor(canvas: HTMLCanvasElement) {
    this.toile = new ToileLumiere(canvas);
    this.cases = Array.from(
      { length: CASES },
      () => new Case(this.toile, (ecran, raison) => this.refuser(ecran, raison)),
    );
  }

  /** Une nouvelle de l'Atelier ; « ms » : l'heure d'ici, celle que donne performance.now(). */
  recevoir(x: Nouvelle, ms: number): void {
    const n = ms / 1000;
    // Un autre Mac, ou le même reparti de zéro : sa montre n'est plus la même.
    if (this.nouvelle === null || Math.abs(n - x.h - this.decalage) > 5) this.ecarts = [];
    this.ecarts.push(n - x.h);
    if (this.ecarts.length > FENETRE) this.ecarts.shift();
    this.decalage = Math.min(...this.ecarts);
    this.nouvelle = x;
    this.recue = n;
    if (x.lu !== undefined) lire(x.lu);
    if (x.motif !== undefined) lireLeMotif(x.motif);
    for (const [tranche, note, velocite] of x.mains ?? []) jouerALaMain(tranche, note, velocite, n);
  }
  /** L'Atelier est parti. */
  perdre(): void {
    this.nouvelle = null;
  }
  /** Le doigt est là, en points de l'image. */
  viser(x: number, y: number): void {
    const [gauche, haut, large] = this.grand;
    this.suivi.viser(((x - gauche) / large) * LARGE, ((y - haut) / large) * LARGE, this.n);
  }
  /** Le Mac ne sait pas où est le doigt : c'est ici qu'on le dit au dessin. La page d'exemple a le sien, tant qu'il n'y en a pas. */
  private suivre(s: Sujet, dt: number): Sujet {
    const vise = this.suivi.avancer(this.n, dt);
    if (s.ecran !== SUIT || (s.etat['film'] === 1 && !this.suivi.attentive(this.n))) return s;
    return { ...s, etat: { ...s.etat, vise, film: 0 } };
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
      return this.peindre([[sansMac(n), gauche, haut, large]], dt, 0);
    }
    // Depuis que le Mac a dit cela, à sa montre.
    const depuis = Math.max(n - this.decalage - x.h, 0);
    const cible = x.pas + (x.joue ? (depuis * x.tempo) / 15 : 0);
    const ici = this.pas + (x.joue ? (dt * x.tempo) / 15 : 0);
    this.pas = !x.joue || Math.abs(cible - ici) > 0.75 ? cible : ici + (cible - ici) * 0.15;
    avancer({ pas: this.pas, joue: x.joue, niveaux: x.niveaux }, n);
    const forme = this.seul ? 'un' : x.forme;
    const { gauche, haut, large } = cadrer(forme, l, h);
    const places = placesDe(forme).flatMap(([cx, cy, cl], i): Place[] => {
      const s = x.cases[i];
      if (s === undefined) return [];
      const place = [gauche + Math.round(cx * large), haut + Math.round(cy * large), cl * large] as const;
      if (s !== null) return [[s, ...place]];
      this.grand = place;
      return [[this.suivre(x.sujet, dt), ...place]];
    });
    this.peindre(places, dt, depuis);
  }
  /** L'écran, d'un trait. */
  private peindre(places: readonly Place[], dt: number, depuis: number): void {
    const { toile: T } = this;
    T.commencer();
    places.forEach((place, i) => {
      if (!this.refuses.has(place[0].ecran)) this.cases[i]?.montrer(place, dt, depuis);
    });
    T.montrer();
  }
}
