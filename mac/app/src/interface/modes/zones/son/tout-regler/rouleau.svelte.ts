// L'état du rouleau : l'outil, la gamme ou toutes les notes, la fenêtre de temps (une, deux ou quatre mesures), et ce
// qu'on édite. La fenêtre et les pistes de derrière se gardent avec le projet là où l'écran Pas les garde déjà
// (pas.0 à pas.4) : on les retrouve d'une interface à l'autre.
import { auMorceau, valeurDe } from '../../../../../modele';
import { Edition, edition, LARGEURS } from '../../../../ecrans/pas/edition.svelte';
import { MESURE } from '../../../../ecrans/pas/partition';
import { atelier } from '../../../../etat/atelier.svelte';
import { Garde, parmi } from '../../../../etat/garder';
import { lieux, MESURES } from '../../../../etat/lieux.svelte';
import { gammeDe } from '../../../../ecrans/morceau/gamme';
import type { Editeur } from './editeur';
import { Frappes } from './frappes.svelte';
import { Notes } from './notes';

export const OUTILS = ['choisir', 'ecrire', 'effacer'] as const;
export type Outil = (typeof OUTILS)[number];

const TOUR = MESURES * MESURE;
const auDebutDe = (n: number, pas: number): number => Math.floor(n / pas) * pas;

export class Rouleau {
  outil = $state<Outil>('choisir');
  private readonly garde = new Garde('composer-complet.notes', 1, parmi(2));
  /** On n'écrit que dans la gamme : elle ; toutes les notes : null. */
  readonly gamme = $derived.by(() => (this.garde.v === 0 ? gammeDe(atelier.projet) : null));

  private readonly notes: Notes;
  private readonly frappes: Frappes;
  /** Ce qu'édite le rouleau : la piste choisie. */
  readonly e: Editeur = $derived.by(() => (atelier.kit ? this.frappes : this.notes));

  /** Où passe la lecture, ramené dans la période ; null à l'arrêt, ou pendant qu'on écoute un autre projet. */
  readonly tete = $derived.by(() => {
    const p = atelier.ecoute === null ? atelier.magasin.position : null;
    return p === null || p.lecture !== 1 ? null : (Math.max(p.pas_morceau, 0) * 6) % this.e.periode;
  });
  private suivie: number | null = null;

  constructor(readonly pas: Edition) {
    this.notes = new Notes(pas, () => this.gamme);
    this.frappes = new Frappes(pas);
  }

  /** 0 : la gamme ; 1 : toutes. */
  get lesquelles(): number {
    return this.garde.v;
  }
  set lesquelles(v: number) {
    this.garde.v = v;
  }

  // La fenêtre

  get debut(): number {
    return this.pas.vue.debut;
  }
  get mesures(): number {
    return this.pas.vue.mesures;
  }
  get duree(): number {
    return this.mesures * MESURE;
  }
  /** Ce qu'on regarde se dit aussi à la boucle, et aux contrôleurs. */
  private aller(debut: number): void {
    this.pas.vue.debut = debut;
    if (this.mesures < MESURES) lieux.regarder((debut / MESURE) % MESURES);
  }
  /** Montre une, deux ou quatre mesures, autour de cet instant ; sans lui, de ce qui est choisi. */
  montrerMesures(mesures: number, autour = this.e.k(this.e.ici) * this.e.d): void {
    this.pas.vue.mesures = mesures;
    this.aller(auDebutDe(autour, this.duree));
  }
  elargir(crans: number, autour: number): void {
    const i = LARGEURS.findIndex((l) => l === this.mesures) + crans;
    this.montrerMesures(LARGEURS[Math.min(Math.max(i, 0), LARGEURS.length - 1)] ?? MESURES, autour);
  }
  get peutTourner(): readonly [boolean, boolean] {
    return [this.debut > 0, this.debut + this.duree < this.e.periode];
  }
  tourner(pages: number): void {
    const dernier = auDebutDe(Math.max(this.e.periode - 1, 0), this.duree);
    this.aller(Math.min(Math.max(this.debut + pages * this.duree, 0), dernier));
  }
  /** La page où est ce pas. */
  montrer(id: number): void {
    const t = this.e.k(id) * this.e.d;
    if (t < this.debut || t >= this.debut + this.duree) this.aller(auDebutDe(t, this.duree));
  }
  /** On a touché une mesure dans la boucle. */
  montrerLaMesure(mesure: number): void {
    if (this.mesures >= MESURES) return;
    const debut = auDebutDe(auDebutDe(this.debut, TOUR) + mesure * MESURE, this.duree);
    if (debut !== this.debut && debut < this.e.periode) this.pas.vue.debut = debut;
  }
  /** La fenêtre va avec la lecture tant qu'on la laisse avec elle. */
  suivreLaLecture(t: number | null): void {
    if (this.pas.enMain) return;
    const page = t === null ? null : auDebutDe(t, this.duree);
    if (page !== null && page !== this.suivie && (this.suivie === null || this.debut === this.suivie)) this.aller(page);
    this.suivie = page;
  }
  /** La période a raccourci (un motif, la progression, un autre projet) : ce qu'on regardait au-delà y revient. */
  revenir(): void {
    const { e } = this;
    const nombre = Math.ceil(e.periode / e.d);
    if (this.debut >= e.periode) this.pas.vue.debut = 0;
    if (![e.ici, ...e.choisis].some((id) => e.k(id) >= nombre)) return;
    e.choisir(e.idA(e.k(e.ici) % nombre, e.futs ? e.rang(e.ici) >> 6 : 0));
  }

  // Le pas tenu : celui que voient la boucle et les contrôleurs

  /** Dit aux contrôleurs le pas qu'on vient de choisir. « rangee » : la sienne à l'écran, comptée du haut. */
  tenir(id: number, rangee: number): void {
    const { e } = this;
    lieux.tenir({ pas: e.rang(id) % 64, rangee });
    // Sa mesure se compte dans la boucle, pas dans le motif, qui peut être plus court ou plus lent.
    lieux.regarder(Math.floor((e.k(id) * e.d) / MESURE) % MESURES);
  }
  /** Un contrôleur en tient un autre : c'est lui qu'on choisit, dans la fenêtre. */
  prendre(pas: number, rangee: number): void {
    const { e } = this;
    const note = e.futs ? rangee : 0;
    if (e.rang(e.ici) % 64 === pas && (!e.futs || e.rang(e.ici) >> 6 === note)) return;
    const premier = Math.ceil(this.debut / e.d);
    const tour = premier - (premier % e.longueur);
    const k = tour + pas >= premier ? tour + pas : tour + e.longueur + pas;
    const id = e.idA(k * e.d < e.periode ? k : pas, note);
    e.choisir(id);
    this.montrer(id);
  }
}

/** Le swing du motif quand il suit celui du morceau (à son minimum). */
export const swingDuMorceau = (): number => valeurDe(atelier.projet, auMorceau('morceau.swing'));

export const rouleau = new Rouleau(edition);
