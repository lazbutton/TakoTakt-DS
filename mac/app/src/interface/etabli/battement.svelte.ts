// Le battement de l'établi : une seule boucle d'image pour toutes ses briques, et ce que le moteur dit en ce moment, tel
// que les dessins du Pupitre le lisent (../pupitre/pages.ts, « Direct »). Quand rien ne joue et que rien n'a changé, rien
// ne tourne : une brique ne se redessine que si son état change, si la lecture tourne, ou si elle vit (une annonce qui
// passe, une note qu'on vient de jouer).
//
// C'est la part de la régie de la mini-fenêtre (../pupitre/regie.svelte.ts, « avancer ») qui sert ici : où en est la
// lecture, rejointe doucement entre deux positions du moteur, les niveaux, les scènes. La régie décide aussi de ce qui
// passe à l'écran (une annonce, une vue, la pieuvre au repos) : ici chaque brique a sa place et son dessin, on ne lui
// demande donc rien.
import { auMorceau, TRANCHES_DE_PISTE, valeurDe } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { live } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import { SILENCE } from '../etat/niveaux.svelte';
import { sousLaSuite } from '../etat/suite.svelte';
import { jouerALaMain, suivre, TEMPO, type Instant } from '../pupitre/morceau';
import type { Direct } from '../pupitre/pages';

/** Ce qui se dessine au battement : une brique, une vignette qui bouge. */
export interface Dessinable {
  /** Son état a changé : elle se refait à la prochaine image. */
  sale: boolean;
  /** Elle bouge d'elle-même en ce moment (une annonce passe) : elle se refait à chaque image. */
  vivante?(): boolean;
  dessiner(): void;
  /** Lâche son image, qui se refera à la prochaine : la mémoire manque, et personne ne la regarde (S452). */
  lacher?(): void;
}

/** Soixante images par seconde au plus, même sur un écran qui en fait cent vingt. */
const IMAGE = 15;
/** Une note jouée à la main fait respirer les dessins : le temps qu'ils restent éveillés, en secondes. */
const SOUFFLE = 2.5;
/** La position arrive par à-coups : on la rejoint doucement, ou d'un saut quand elle est ailleurs. */
const SAUT = 0.75;
const borne = (x: number): number => Math.min(Math.max(x, 0), 1);
/** Un niveau en dB, tel que le montrent les dessins : de 0 à 1 (la même loi que la régie). */
const enForce = (db: number): number => borne((db + 42) / 36) ** 1.2;

export class Battement {
  /** Ce que le moteur dit en ce moment ; null : aucune image n'a encore passé. */
  direct: Direct | null = null;
  /** De combien avance, en une seconde, un dessin qui suit le morceau. */
  allure = 0;
  /** La lecture tourne. */
  joue = false;
  /** La montre, en secondes. */
  n = 0;
  /** Les images dessinées depuis le début : les essais les comptent, jamais les secondes. */
  images = 0;
  private pas = 0;
  private dite: { pas: number; recue: number } | null = null;
  private position: typeof magasin.position = null;
  private eveil = 0;
  private derniere = -Infinity;
  private demandee = false;
  private dessins: readonly Dessinable[] = [];
  private branches = 0;
  private fin: (() => void) | null = null;

  /** Inscrit ce qui se dessine ; rend de quoi l'ôter. */
  inscrire(d: Dessinable): () => void {
    this.dessins = [...this.dessins, d];
    d.sale = true;
    this.reveiller();
    return () => (this.dessins = this.dessins.filter((x) => x !== d));
  }
  /** Tout ce qui suit l'image bouge : la lecture tourne, ou l'on vient de jouer quelque chose à la main. */
  get vif(): boolean {
    return this.joue || performance.now() / 1000 < this.eveil;
  }
  /** Une image de plus, bientôt. */
  reveiller(): void {
    if (this.demandee || typeof requestAnimationFrame === 'undefined') return;
    this.demandee = true;
    requestAnimationFrame(this.image);
  }
  /** Tout reste éveillé ce temps-là : quelque chose bouge sans que l'état d'une brique change. */
  tenir(secondes = SOUFFLE): void {
    this.eveil = Math.max(this.eveil, performance.now() / 1000 + secondes);
    this.reveiller();
  }

  /** Tout se refait à la prochaine image : on revient devant. */
  refaire(): void {
    for (const d of this.dessins) d.sale = true;
    this.reveiller();
  }
  /** Lâche les images de tout ce qui sait les refaire. */
  lacher(): void {
    for (const d of this.dessins) {
      if (d.lacher === undefined) continue;
      d.lacher();
      d.sale = true;
    }
  }

  /** Se met à écouter l'app, tant qu'une page de l'établi est montrée ; rend de quoi arrêter. */
  brancher(): () => void {
    if (this.branches++ === 0) {
      const fins = [
        magasin.entendre((m) => {
          if (m.type !== 'note_jouee') return;
          jouerALaMain(m.tranche, m.note, m.velocite, performance.now() / 1000);
          this.tenir();
        }),
        $effect.root(() => {
          // Le moteur dit où il en est, le morceau change, on en écoute un autre : une image, au moins.
          $effect(() => {
            void [magasin.position, atelier.entendu, atelier.entendues, live.moment];
            this.reveiller();
          });
        }),
      ];
      this.fin = () => fins.forEach((f) => f());
    }
    return () => {
      if (--this.branches > 0) return;
      this.fin?.();
      this.fin = null;
    };
  }

  private readonly image = (ms: number): void => {
    this.demandee = false;
    if (ms - this.derniere < IMAGE) return this.reveiller();
    const n = ms / 1000;
    const dt = Math.min(Math.max(n - this.n, 0), 0.1);
    this.derniere = ms;
    this.n = n;
    this.avancer(dt);
    const vif = this.joue || n < this.eveil;
    let encore = vif;
    for (const d of this.dessins) {
      const vivante = d.vivante?.() === true;
      encore ||= vivante;
      if (!(d.sale || vif || vivante)) continue;
      d.sale = false;
      d.dessiner();
      this.images++;
    }
    if (encore) this.reveiller();
  };

  private avancer(dt: number): void {
    const p = atelier.entendu;
    const { position } = magasin;
    const tempo = position?.tempo ?? valeurDe(p, auMorceau('morceau.tempo'));
    const joue = position?.lecture === 1;
    if (position !== this.position) {
      this.position = position;
      this.dite = position === null ? null : { pas: position.pas_morceau, recue: this.n };
      if (!joue && position !== null) this.pas = position.pas_morceau;
    }
    if (joue && this.dite !== null) {
      const cible = this.dite.pas + ((this.n - this.dite.recue) * tempo) / 15;
      const ici = this.pas + (dt * tempo) / 15;
      this.pas = Math.abs(cible - ici) > SAUT ? cible : ici + (cible - ici) * 0.15;
    }
    const m = live.moment;
    const notre = atelier.ecoute === null;
    const niveaux = atelier.niveaux.tranches.map(([g, d]) => {
      const db = Math.max(g, d);
      return db <= SILENCE ? 0 : enForce(db);
    });
    const entendues = notre ? atelier.entendues : p.pistes.map(() => true);
    const dites = notre ? magasin.variations : null;
    const variations: number[] = [];
    if (dites !== null) TRANCHES_DE_PISTE.forEach((t, i) => (variations[t] = dites.jouent[i] ?? 0));
    // Les dessins lisent le morceau d'un trait : la section qu'on entend leur est donnée ainsi.
    const [vue, { pas }] = notre ? sousLaSuite(p, { pas: this.pas }) : [p, { pas: this.pas }];
    const instant: Instant = {
      projet: vue,
      pas,
      joue,
      entendues,
      futs: notre ? atelier.futsEntendus : [],
      niveaux,
      scene: m.scene,
      variations,
    };
    suivre(instant, this.n);
    this.joue = joue;
    this.allure = joue ? tempo / TEMPO : 0;
    this.direct = {
      montre: this.n,
      pas: Math.max(this.pas, 0),
      niveaux,
      baisses: magasin.baisses?.tranches ?? [],
      entendues,
      scene: m.scene,
      suivante: m.suivante,
      faites: m.avance * m.mesures,
      reste: m.reste,
      doses: live.doses,
      energie: live.energie,
    };
  }
}

export const battement = new Battement();
