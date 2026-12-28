// Le son d'avant (S420) : pour chaque piste, le son tel qu'on l'a pris, ou gardé en dernier. C'est lui que rend COMPARE
// tant qu'on le tient, et contre lui qu'un onglet dit qu'on a touché à son étape.
//
// Rien ne s'en écrit dans le morceau, et rien ne s'annule : c'est un repère. Il est noté par piste et par origine du son :
// annuler le choix d'un son retrouve le repère du son d'avant. À l'ouverture d'un morceau (rien à défaire ni à refaire),
// le repère de chaque piste est son son tel qu'il s'ouvre.
import { untrack } from 'svelte';

import { lesPistes, sorteDe, type Projet } from '../../../../modele';
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { operationCharger } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { ETABLI_SOUND as T } from '../../../textes/etabli-sound';
import { briques } from '../../briques.svelte';
import { autreSon, touchee, type IdEtape } from './etapes';

/** La piste et l'origine de son son. */
const cleDe = (p: Projet, tranche: number): string => `${tranche} ${p.pistes[tranche]?.son.origine ?? ''}`;
/** Ce que dure la note qui fait entendre un son à l'arrêt, en ms. */
const NOTE = 700;
const NOTES_DE_LA_SORTE = { accords: 60, basse: 36, arpege: 60, melodie: 72, batterie: 36 } as const;

export class LeSonDAvant {
  /** Un morceau entier par repère : il ne change jamais, et tous partagent ce qui n'a pas bougé. */
  private reperes = $state.raw<Readonly<Record<string, Projet>>>({});
  private note: { readonly tranche: number; readonly n: number; readonly fin: ReturnType<typeof setTimeout> } | null =
    null;
  /** On tient COMPARE. */
  compare = $state(false);

  /** Note le repère des pistes qui n'en ont pas ; « neuf » : le morceau vient de s'ouvrir, tous se reprennent. */
  suivre(p: Projet, neuf: boolean): void {
    const avant = neuf ? {} : this.reperes;
    const plus = lesPistes(p)
      .map((x) => cleDe(p, x.tranche))
      .filter((cle) => avant[cle] === undefined);
    if (neuf || plus.length > 0) this.reperes = { ...avant, ...Object.fromEntries(plus.map((cle) => [cle, p])) };
  }
  /** Le morceau où cette piste avait encore le son d'avant ; null : on ne le connaît pas. */
  de(p: Projet, tranche: number): Projet | null {
    return this.reperes[cleDe(p, tranche)] ?? null;
  }
  /** Le son que la piste a maintenant devient son repère, ou celui de ce morceau-là. */
  noter(tranche: number, repere: Projet = atelier.projet): void {
    this.reperes = { ...this.reperes, [cleDe(atelier.projet, tranche)]: repere };
  }

  /** A-t-on changé le son de cette piste ? */
  change(tranche: number): boolean {
    const [avant, ici] = this.pistes(tranche);
    return avant !== undefined && ici !== undefined && autreSon(avant, ici);
  }
  /** A-t-on touché à ce que porte cette étape ? */
  touche(etape: IdEtape, tranche: number): boolean {
    const [avant, ici] = this.pistes(tranche);
    return avant !== undefined && ici !== undefined && touchee(etape, avant, ici);
  }
  private pistes(tranche: number) {
    const p = atelier.projet;
    return [this.de(p, tranche)?.pistes[tranche], p.pistes[tranche]] as const;
  }

  // --- Les gestes -----------------------------------------------------------------------------------

  /** COMPARE, tant qu'on le tient : le son d'avant s'entend, et tous les écrans le montrent. */
  comparer(oui: boolean): void {
    if (!oui) {
      if (this.compare) atelier.finirEssai();
      this.compare = false;
      return;
    }
    const tranche = atelier.piste;
    const p = atelier.projet;
    const repere = this.de(p, tranche);
    const avant = repere?.pistes[tranche];
    if (repere === null || avant === undefined) return;
    atelier.essayer(
      operationCharger(p, tranche, avant.son.origine, sonotheque.sonDeLaPiste(repere, tranche), true).operation,
    );
    this.compare = atelier.essai !== null;
    this.entendre(tranche);
  }
  /** KEEP : le son qu'on s'est fait entre dans « My sounds », et c'est désormais lui, le son d'avant. */
  garder(sur?: string): void {
    const tranche = atelier.piste;
    sonotheque.garder();
    this.noter(tranche);
    briques.passer('bocal', { quoi: T.garde, nom: sonotheque.sonDeLaPiste(atelier.projet, tranche).nom }, 1.6, sur);
  }
  /** VARY : une autre version du son ; le son d'avant reste celui qu'il était. */
  varier(geste?: number): void {
    const tranche = atelier.piste;
    const repere = this.de(atelier.projet, tranche) ?? atelier.projet;
    sonotheque.varier(geste);
    // Un son sans origine prend celle dont il est proche : son repère le suit.
    if (this.de(atelier.projet, tranche) === null) this.noter(tranche, repere);
    this.entendre(tranche);
  }
  /** Revenir au son d'avant : la molette VARY ramenée à zéro. Une annulation. */
  revenir(geste?: number): void {
    const tranche = atelier.piste;
    const p = atelier.projet;
    const repere = this.de(p, tranche);
    const avant = repere?.pistes[tranche];
    if (repere === null || avant === undefined || !this.change(tranche)) return;
    atelier.faire(
      operationCharger(p, tranche, avant.son.origine, sonotheque.sonDeLaPiste(repere, tranche), true).operation,
      geste,
    );
    this.entendre(tranche);
  }
  /** Prend ce son sur la piste choisie. */
  async prendre(e: Entree, geste?: number): Promise<void> {
    await this.apres(() => sonotheque.charger(e, geste));
  }
  /** Prend celui d'à côté dans sa famille : ‹ et ›. */
  async voisin(sens: -1 | 1): Promise<void> {
    await this.apres(() => sonotheque.voisin(sens));
  }
  /** Un son arrive : il est son propre repère, et il s'entend. */
  private async apres(charger: () => Promise<void>): Promise<void> {
    const [tranche, avant] = [atelier.piste, atelier.projet];
    await charger();
    if (atelier.piste !== tranche || atelier.projet === avant) return;
    this.noter(tranche);
    this.entendre(tranche);
  }

  /** Fait entendre le son de cette piste, si la lecture ne le fait pas déjà. */
  entendre(tranche: number): void {
    this.taire();
    if (atelier.joue) return;
    if (atelier.estUnKit(tranche)) {
      atelier.jeu.frapper(tranche, 0, 100, false);
      atelier.jeu.lever(0);
      return;
    }
    const p = atelier.projet;
    const n =
      sonotheque.dejaLu(p.pistes[tranche]?.son.origine ?? '')?.note ??
      NOTES_DE_LA_SORTE[sorteDe(p, tranche) ?? 'accords'];
    atelier.jeu.jouer(tranche, n, 100);
    this.note = { tranche, n, fin: setTimeout(() => this.taire(), NOTE) };
  }
  taire(): void {
    if (this.note === null) return;
    clearTimeout(this.note.fin);
    atelier.jeu.relacher(this.note.n);
    this.note = null;
  }
}
export const avant = new LeSonDAvant();

/** Suit le morceau tant que la page est là, quelle que soit la section : un son changé depuis MIX a aussi son repère. */
$effect.root(() => {
  $effect(() => {
    const p = atelier.projet;
    const neuf = atelier.aAnnuler === null && atelier.aRefaire === null;
    untrack(() => avant.suivre(p, neuf));
  });
});
