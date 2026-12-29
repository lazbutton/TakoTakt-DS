// Où l'on est dans la feuille du morceau : elle a sept vues, une à la fois. Rien du morceau, rien qui se garde.
//
//   morceau.vue                 'morceau', 'neuf', 'ouvrir', 'un', 'dossier', 'partager', 'reglages'
//   morceau.aller('ouvrir')     y va ; le dossier se relit
//   morceau.toucherLeNom()      le nom, en haut à gauche : ouvre la feuille, revient à sa première vue, la referme
import { atelier } from '../../etat/atelier.svelte';
import { etagere } from '../../etabli/sections/song/etagere.svelte';
import { bras } from '../etat.svelte';

export type Vue = 'morceau' | 'neuf' | 'ouvrir' | 'un' | 'dossier' | 'partager' | 'reglages';
export const FEUILLE = 'song';

class Morceau {
  private ici = $state<Vue>('morceau');
  /** On a touché REMOVE : la question est posée. */
  question = $state(false);

  get vue(): Vue {
    return this.ici;
  }
  aller(vue: Vue): void {
    this.question = false;
    bras.croix = null;
    this.ici = vue;
    if (vue !== 'ouvrir') return;
    void etagere.relire();
    this.suivre();
  }
  toucherLeNom(): void {
    if (bras.feuille === FEUILLE && this.ici !== 'morceau') return this.aller('morceau');
    this.aller('morceau');
    bras.ouvrir(FEUILLE);
    if (bras.feuille !== FEUILLE) return;
    this.devant(atelier.fichier?.chemin ?? null);
    // Ôter le morceau ouvert en ouvre un autre : il faut savoir lesquels il y a.
    void etagere.relire();
  }
  /** La liste ouverte, un morceau que le Mac vient d'y mettre arrive tout seul. */
  private suivre(): void {
    if (this.suivi) return;
    this.suivi = true;
    etagere.pont()?.suivre(() => {
      if (bras.feuille === FEUILLE && this.ici === 'ouvrir') void etagere.relire();
    });
  }
  private suivi = false;
  /** Amène ce morceau devant : c'est sur lui que portent COPY, SHARE et REMOVE (etagere). null : le morceau ouvert. */
  devant(chemin: string | null): void {
    const la = etagere.liste.findIndex((d) => d.chemin === chemin);
    if (la >= 0) etagere.choisir(la);
  }
  /** REMOVE touché deux fois : la seconde est le oui. Un autre morceau prend sa place s'il était ouvert. */
  async oter(): Promise<void> {
    this.question = false;
    const [ouvert, deLaListe] = [etagere.estOuvert, this.ici === 'un'];
    await etagere.retirer();
    if (deLaListe) this.aller('ouvrir');
    else if (ouvert) bras.fermer();
  }
}
export const morceau = new Morceau();
