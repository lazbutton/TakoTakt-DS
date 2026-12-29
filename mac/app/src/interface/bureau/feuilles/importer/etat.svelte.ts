// Reprendre un morceau de la DS (S660). Ce qui lit la carte, un dossier, ou écoute le Wi-Fi est à l'app : « imports »
// (etat/import.svelte.ts), le même que dans la fenêtre d'avant ; ici, ce que la liste montre, l'image des deux écrans, et la
// reprise elle-même.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { imports } from '../../../etat/import.svelte';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { toutEntendre } from '../../../feuilles/importer/arrivees';
import { pousser } from '../../../feuilles/importer/pousses';
import { POUSSES, sonsDeLImport } from '../../../feuilles/importer/sons.svelte';
import { bureau } from '../../etat.svelte';
import { faireVoir } from '../songs/loi';

const FEUILLE = 'importer';

class Reprise {
  /** Le premier morceau montré ; combien en tiennent, dit par la liste quand elle se dessine. */
  private voulu = $state(0);
  tient = 1;
  /** L'image décodée, et de quel aperçu elle est. */
  image = $state.raw<{ readonly de: string; readonly lui: HTMLImageElement } | null>(null);
  private dessous: string | null = null;
  enRoute = $state(false);

  get ouverte(): boolean {
    return bureau.feuille === FEUILLE;
  }
  montrer(): void {
    if (this.ouverte) return;
    atelier.finirEssai();
    this.dessous = bureau.feuille;
    bureau.ouvrir(FEUILLE);
  }
  fermer(): void {
    const { dessous } = this;
    this.dessous = null;
    bureau.fermer();
    if (dessous !== null) bureau.ouvrir(dessous);
  }

  get debut(): number {
    return Math.min(this.voulu, Math.max(imports.fichiers.length - this.tient, 0));
  }
  defiler(de: number): void {
    this.voulu = Math.min(Math.max(this.debut + de, 0), Math.max(imports.fichiers.length - this.tient, 0));
  }
  choisir(rang: number): void {
    const n = imports.fichiers.length;
    if (n === 0) return;
    const i = Math.min(Math.max(rang, 0), n - 1);
    imports.choisir(i);
    this.voulu = faireVoir(this.debut, i, this.tient, n);
  }

  /** L'écran s'ouvre : c'est là que macOS peut demander l'accès au volume. Il se ferme : ce qu'on écoutait se tait. */
  arriver(): () => void {
    void imports.regarderLesCartes();
    void imports.regarderLeWifi();
    return () => atelier.finirEcoute();
  }
  /** Les deux écrans du morceau qu'on regarde (Fenetre.svelte). */
  suivre(): void {
    if (!this.ouverte || imports.lecture.etat !== 'lu') return;
    const { apercu } = imports;
    untrack(() => {
      if (apercu === undefined) void imports.dessinerApercu();
      if (typeof apercu !== 'string' || this.image?.de === apercu) return;
      const lui = new Image();
      lui.src = apercu;
      // Le dernier demandé gagne : on a pu en regarder un autre pendant qu'il se décodait.
      void lui.decode().then(
        () => imports.apercu === apercu && (this.image = { de: apercu, lui }),
        () => undefined,
      );
    });
  }

  /** Un à la fois. Le morceau entier s'entend : une scène de la DS a pu laisser des bras coupés. */
  async prendre(): Promise<void> {
    const l = imports.lecture;
    if (this.enRoute || l.etat !== 'lu') return;
    this.enRoute = true;
    try {
      const p = sonsDeLImport.choix === POUSSES ? await pousser(l.projet, sonotheque.index, (id) => sonotheque.fichier(id)) : l.projet; // prettier-ignore
      if (await atelier.ouvrirImporte(toutEntendre(p))) {
        this.dessous = null;
        bureau.fermer();
      }
    } finally {
      this.enRoute = false;
    }
  }
}
export const reprise = new Reprise();
