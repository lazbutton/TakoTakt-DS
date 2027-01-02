// Où l'on est dans la fenêtre du Mac. Rien du morceau : il se lit dans « atelier » et s'écrit par lui. Le bras choisi est
// atelier.piste ; sa place, de 1 à 8, dit sa couleur.
//
//   bureau.lieu        'compo' | 'sound' | 'mix' | 'live'      bureau.aller('sound')
//                      'compose' : la page qui remplacera les deux premiers ; la barre ne la montre pas encore
//   bureau.ecrit       on écrit ici : COMPO, ou COMPOSE
//   bureau.feuille     ce qui est ouvert à la place du lieu ; null : rien
//                      bureau.ouvrir('type')                   bureau.fermer()
//   bureau.croix       ce qu'on a choisi, LE cadre de l'écran (le nom d'un réglage) ; null : rien
//   bureau.saisie      un nom qu'on écrit                      bureau.nommer('bras', 'Bass', (nom) => …)
//
// Le lieu se garde avec le morceau (etat/garder.ts) ; le reste, non.
import { untrack } from 'svelte';

import { bras } from '../bras/etat.svelte';
import { atelier } from '../etat/atelier.svelte';
import { Garde } from '../etat/garder';
import { magasin } from '../etat/magasin.svelte';
import type { Json } from '../../modele';
import { feuilleNommee, lieuNomme } from './trouver.svelte';

export const LIEUX = ['compo', 'sound', 'mix', 'live'] as const;
/** COMPOSE s'ouvre par « aller », à côté de ceux de la barre, jusqu'à la bascule (S832). */
export type NomDeLieu = (typeof LIEUX)[number] | 'compose';
const estUnLieu = (v: Json): v is NomDeLieu => v === 'compose' || (LIEUX as readonly Json[]).includes(v);

/** Les feuilles qui parlent d'un bras : sans aucun bras, elles n'ont plus rien à dire. */
const D_UN_BRAS: readonly string[] = ['type', 'banque', 'scene'];

/** Un nom qu'on écrit. Le clavier va dans un vrai champ, caché (Fenetre.svelte) : la toile ne fait que le montrer. */
export interface Saisie {
  /** Ce qu'on nomme : qui dessine le champ se reconnaît. */
  readonly quoi: string;
  readonly avant: string;
  readonly texte: string;
  /** Ce qui y est pris, de « de » à « a » ; les deux pareils : où l'on écrit. */
  readonly de: number;
  readonly a: number;
  readonly max: number;
  readonly poser: (texte: string) => void;
  /** D'une valeur qu'on tape (taper.ts) : ce qui s'écrit à côté, et dessous. */
  readonly plus?: { readonly unite: string; readonly bornes: string } | undefined;
}

export class Bureau {
  private readonly garde = new Garde<NomDeLieu>('bureau.lieu', 'compo', estUnLieu);
  private ouverte = $state<string | null>(null);
  /** Combien de fois on a choisi un bras, le même compris : ce qui montrait l'écho ou ALL à sa place le lui rend. */
  fois = $state.raw(0);
  saisie = $state.raw<Saisie | null>(null);

  // --- Où l'on est ------------------------------------------------------------------------------------------

  /** Ce lieu est-il fait ? Sinon il est éteint. */
  estFait(lieu: NomDeLieu): boolean {
    return lieuNomme(lieu) !== null;
  }
  get lieu(): NomDeLieu {
    const l = this.garde.v;
    return this.estFait(l) ? l : (LIEUX.find((x) => this.estFait(x)) ?? 'compo');
  }
  /** On écrit ici ce que joue un bras. */
  get ecrit(): boolean {
    return this.lieu === 'compo' || this.lieu === 'compose';
  }
  /** Va à ce lieu ; ce qui était ouvert se referme. Rend faux s'il n'est pas fait. */
  aller(lieu: NomDeLieu): boolean {
    if (!this.estFait(lieu)) return false;
    this.fermer();
    this.garde.v = lieu;
    return true;
  }
  /** Le lieu d'après, ou d'avant (−1), parmi ceux qui sont faits. COMPOSE a la place de COMPO. */
  voisin(sens: 1 | -1): void {
    const faits = LIEUX.filter((l) => this.estFait(l));
    const ici = this.lieu === 'compose' ? 'compo' : this.lieu;
    const l = faits[(faits.indexOf(ici) + sens + faits.length) % faits.length];
    if (l !== undefined) this.aller(l);
  }

  // --- Ce qui s'ouvre à sa place ------------------------------------------------------------------------------

  get feuille(): string | null {
    // Le moteur parti pour de bon se dit par-dessus tout. Sans aucun bras, il n'y a qu'une chose à faire : en demander un.
    if (magasin.moteur.etat === 'absent') return 'panne';
    // (« Défaire » peut ôter le dernier sous une feuille qui parlait de lui.)
    if (atelier.places.length === 0 && (this.ouverte === null || D_UN_BRAS.includes(this.ouverte))) return 'neuf';
    return this.ouverte;
  }
  /** Ouvre cette feuille ; redemandée, elle se referme. */
  ouvrir(nom: string): void {
    this.oublier();
    this.ouverte = this.ouverte === nom || feuilleNommee(nom) === null ? null : nom;
  }
  fermer(): void {
    this.oublier();
    this.ouverte = null;
  }
  /** Échap : le plus proche se referme. Rend faux s'il n'y avait rien. */
  echapper(): boolean {
    if (this.saisie !== null) this.saisie = null;
    else if (this.ouverte !== null) this.fermer();
    else if (this.croix !== null) this.croix = null;
    else return false;
    return true;
  }

  // --- Ce qu'on a choisi ----------------------------------------------------------------------------------------

  /** La même que sur l'iPhone : une pièce qu'on lui emprunte et une des nôtres ne font jamais deux cadres. */
  get croix(): string | null {
    return bras.croix;
  }
  set croix(nom: string | null) {
    bras.croix = nom;
  }
  /** Le bras choisi : sa place, de 1 à 8 ; 0 : il n'y en a aucun. */
  get place(): number {
    return atelier.placeDe(atelier.piste) ?? 0;
  }
  /** Choisit ce bras. La feuille d'un bras de plus se referme ; celle du type reste, et montre le sien. Un bras qui vient de
   * s'en aller (un « défaire ») est encore à l'écran le temps d'une image : il ne se choisit plus. */
  choisir(tranche: number): void {
    if (atelier.placeDe(tranche) === null) return;
    this.fois = untrack(() => this.fois) + 1;
    if (tranche !== atelier.piste) {
      this.oublier();
      atelier.choisirPiste(tranche);
    }
    if (this.ouverte === 'neuf') this.ouverte = null;
  }

  // --- Un nom qu'on écrit ---------------------------------------------------------------------------------------

  /** Entrée le pose, Échap le laisse, un clic ailleurs le pose. Vide, ou le même : rien ne change. */
  nommer(quoi: string, avant: string, poser: (texte: string) => void, max = 24, plus?: Saisie['plus']): void {
    this.poserLaSaisie();
    this.saisie = { quoi, avant, texte: avant, de: 0, a: avant.length, max, poser, plus };
  }
  ecrire(texte: string, de: number, a: number): void {
    if (this.saisie !== null) this.saisie = { ...this.saisie, texte, de, a };
  }
  poserLaSaisie(): void {
    const s = this.saisie;
    if (s === null) return;
    this.saisie = null;
    const nom = s.texte.trim();
    if (nom !== '' && nom !== s.avant) s.poser(nom);
  }

  private oublier(): void {
    this.poserLaSaisie();
    this.croix = null;
  }
}

export const bureau = new Bureau();

// Un bras de plus est venu de lui-même (une boucle qu'on attendait) : la feuille qui le demandait se referme. Il n'en reste
// aucun : ce que le dernier a laissé ouvert ne se rouvrira pas sur le suivant.
$effect.root(() => {
  let avant = -1;
  $effect(() => {
    const t = atelier.piste;
    const aucun = atelier.places.length === 0;
    untrack(() => {
      if (bureau.feuille === 'neuf' && (aucun || (avant >= 0 && t !== avant))) bureau.fermer();
      avant = t;
    });
  });
});
