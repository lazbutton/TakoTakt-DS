// Le morceau s'enregistre seul (S650) : dans la nouvelle fenêtre du Mac, rien ne dit « modifié » et rien ne se demande. Il
// s'écrit dès qu'on lève la main, et dix secondes au plus après un changement quand on ne la lève pas ; avant d'en ouvrir un
// autre, et avant de fermer l'app (principal/document.ts). Un morceau neuf va dans le dossier de l'app à son premier
// changement ; un morceau qui vit ailleurs s'écrit où il est.
//
// Changé sur un autre appareil : s'il n'a rien de neuf ici, il se relit, sans arrêter la musique ; sinon l'écriture trouve
// que ce n'est plus le même, et l'on garde les deux (principal/morceaux.ts).
//
//   const fin = seul.commencer();     la fenêtre arrive ; fin() quand elle s'en va
//   seul.rate                         pourquoi la dernière écriture n'a pas pu ; null : tout est écrit, ou le sera
import { untrack } from 'svelte';

import type { Echec } from '../../pont/api';
import { COQUE } from '../textes/coque';
import { atelier, type Atelier } from './atelier.svelte';

/** Le calme qu'on attend avant d'écrire ; et l'attente au plus, quand il ne vient pas. En millisecondes. */
export const CALME = 1500;
export const AU_PLUS = 10_000;
/** Une écriture qui a raté se retente. */
const ENCORE = 15_000;

export class Seul {
  rate = $state.raw<Echec['raison'] | null>(null);
  private dire: (quoi: 'relu' | 'separe', nom: string) => void = () => undefined;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Quand a commencé ce qui n'est pas encore écrit ; null : rien n'attend. */
  private depuis: number | null = null;

  constructor(private readonly a: Atelier) {}

  /** « dire » : le morceau a changé ailleurs, et l'on vient de le relire, ou d'en garder deux ; son nom. */
  commencer(dire: (quoi: 'relu' | 'separe', nom: string) => void = () => undefined): () => void {
    const { a } = this;
    this.dire = dire;
    a.enregistrerSeul(true);
    const finir = $effect.root(() => {
      $effect(() => {
        // Tout changement du morceau, et l'ouverture d'un autre.
        void [a.projet, a.modifie];
        untrack(() => this.noter());
      });
    });
    const relire = (): void =>
      void a.relireAilleurs().then((relu) => {
        if (relu) dire('relu', a.titre);
      });
    const cachee = (): void => (document.visibilityState === 'hidden' ? void this.ecrire() : relire());
    const lacher = window.atelier.dossier?.suivre(relire);
    window.addEventListener('focus', relire);
    document.addEventListener('visibilitychange', cachee);
    return () => {
      finir();
      lacher?.();
      window.removeEventListener('focus', relire);
      document.removeEventListener('visibilitychange', cachee);
      this.rien();
      a.enregistrerSeul(false);
    };
  }

  /** Le morceau vient de changer, ou de s'écrire. */
  noter(): void {
    if (this.a.modifie) this.attendre();
    else this.rien();
  }
  private rien(): void {
    clearTimeout(this.minuterie);
    this.depuis = null;
    this.rate = null;
  }
  private attendre(): void {
    const maintenant = performance.now();
    this.depuis ??= maintenant;
    // Après un échec, un geste de plus ne fait pas recommencer aussitôt.
    if (this.rate !== null) return;
    this.dans(Math.max(Math.min(CALME, this.depuis + AU_PLUS - maintenant), 0));
  }
  private dans(ms: number): void {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => void this.ecrire(), ms);
  }
  private async ecrire(): Promise<void> {
    clearTimeout(this.minuterie);
    if (!this.a.seul || !this.a.modifie) return;
    this.depuis = null;
    const r = await this.a.ecrireEnPassant();
    if (typeof r === 'object') {
      // Une fois : la barre le montre ensuite tant que cela dure.
      if (this.rate === null) this.a.annoncer(COQUE.fichiers[r.raison === 'annule' ? 'ecriture' : r.raison], true);
      console.warn(`${r.raison} : ${r.detail}`);
      this.rate = r.raison;
      return this.dans(ENCORE);
    }
    this.rate = null;
    if (r === 'separe') this.dire('separe', this.a.titre);
    // Une prise en cours, une écriture en route, ou un geste pendant celle-ci : la suite attend son tour.
    if (this.a.modifie && this.a.seul) this.attendre();
  }
}

export const seul = new Seul(atelier);
