// Où l'on est dans l'iPhone debout. Rien du morceau : il se lit dans « atelier » et s'écrit par lui. Le bras choisi est
// atelier.piste ; sa place, de 1 à 8, dit sa couleur.
//
//   bras.mode                 'compo' | 'live'        bras.passerEn('live')
//   bras.onglet               celui de ce mode        bras.aller('sound')
//   bras.feuille              ce qui est ouvert à la place de la page ; null : rien
//                             bras.ouvrir('type')     bras.fermer()
//   bras.croix                ce qu'on a choisi dans la page, LE cadre de l'écran (le nom d'un réglage) ; null : rien
//
// Le mode et les onglets se gardent avec le morceau (etat/garder.ts) ; la feuille et la croix, non.
import type { Json } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { Garde } from '../etat/garder';
import { sousLeDoigt } from './sousledoigt.svelte';
import { feuilleDe, pageDeLOnglet } from './trouver.svelte';

export const MODES = ['compo', 'live'] as const;
export type Mode = (typeof MODES)[number];
export const ONGLETS = {
  compo: ['tracks', 'steps', 'sound', 'chords'],
  live: ['scenes', 'touch', 'mix', 'view'],
} as const satisfies Record<Mode, readonly string[]>;
export type Onglet = (typeof ONGLETS)[Mode][number];

/** Les feuilles qui parlent d'un bras : sans aucun bras, elles n'ont plus rien à dire. */
const D_UN_BRAS: readonly string[] = ['type', 'plus', 'sons', 'effets', 'scene', 'scene-son'];

const estUnMode = (v: Json): v is Mode => (MODES as readonly Json[]).includes(v);
const de =
  (m: Mode) =>
  (v: Json): v is Onglet =>
    (ONGLETS[m] as readonly Json[]).includes(v);

/** Le premier onglet de ce mode dont la page existe ; null : aucun, le mode ne s'ouvre pas encore. */
const premier = (m: Mode): Onglet | null => ONGLETS[m].find((o) => pageDeLOnglet(o) !== null) ?? null;

export class Bras {
  private readonly modeGarde = new Garde<Mode>('bras.mode', 'compo', estUnMode);
  private readonly gardes = {
    compo: new Garde<Onglet>('bras.compo', 'tracks', de('compo')),
    live: new Garde<Onglet>('bras.live', 'scenes', de('live')),
  };
  private ouverte = $state<string | null>(null);
  private choisi = $state<string | null>(null);
  /** Le dernier réglage choisi dans SOUND : c'est lui que tourne le dessin quand on tient un pas (STEPS). */
  duSon = $state<string | null>(null);

  /** Ce mode a-t-il au moins une page ? */
  aDesPages(m: Mode): boolean {
    return premier(m) !== null;
  }
  get mode(): Mode {
    const m = this.modeGarde.v;
    return this.aDesPages(m) ? m : 'compo';
  }
  get onglet(): Onglet {
    const o = this.gardes[this.mode].v;
    return pageDeLOnglet(o) === null ? (premier(this.mode) ?? 'tracks') : o;
  }
  passerEn(mode: Mode): void {
    if (mode === this.mode || !this.aDesPages(mode)) return;
    this.oublier();
    this.modeGarde.v = mode;
  }
  /** Va à cet onglet, et au mode qui le porte ; sa page manque : rien. */
  aller(onglet: Onglet): void {
    if (pageDeLOnglet(onglet) === null) return;
    const mode = de('compo')(onglet) ? 'compo' : 'live';
    this.oublier();
    this.modeGarde.v = mode;
    this.gardes[mode].v = onglet;
  }

  get feuille(): string | null {
    // Sans aucune piste, il n'y a qu'une chose à faire : en demander une. « Défaire » peut ôter la dernière sous une feuille
    // qui parlait d'elle.
    if (atelier.places.length === 0 && (this.ouverte === null || D_UN_BRAS.includes(this.ouverte))) return 'neuf';
    return this.ouverte;
  }
  /** Ouvre cette feuille ; redemandée, elle se referme. */
  ouvrir(nom: string): void {
    this.choisi = null;
    this.ouverte = this.ouverte === nom || feuilleDe(nom) === null ? null : nom;
  }
  fermer(): void {
    this.choisi = null;
    this.ouverte = null;
  }

  get croix(): string | null {
    return this.choisi;
  }
  set croix(nom: string | null) {
    this.choisi = nom;
    if (nom !== null && this.onglet === 'sound') this.duSon = nom;
  }

  /** Le bras choisi : sa place, de 1 à 8 ; 0 : il n'y en a aucun. */
  get place(): number {
    return atelier.placeDe(atelier.piste) ?? 0;
  }
  /** Choisit ce bras. La feuille d'une piste de plus se referme ; celle du type reste, et montre le sien. Un bras qui vient
   * de s'en aller (un « défaire », un autre doigt) est encore à l'écran le temps d'une image : il ne se choisit plus. */
  choisir(tranche: number): void {
    if (atelier.placeDe(tranche) === null) return;
    if (tranche !== atelier.piste) {
      this.choisi = null;
      sousLeDoigt.pendant(() => atelier.choisirPiste(tranche));
    }
    if (this.ouverte === 'neuf') this.ouverte = null;
  }
  private oublier(): void {
    this.fermer();
  }
}

export const bras = new Bras();
