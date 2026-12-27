// La molette du MiniLab : écouter le son d'à côté sans l'écrire, puis le garder. Elle joue sur la piste choisie, celle
// que montre la zone du son, et suit la même liste que ses ‹ › (sonotheque.aCote) : la famille du son, les gardés seuls
// dès que le tri en a gardé un. C'est la sonothèque qui écoute.
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../atelier.svelte';

export class SonsDACote {
  /** Le dernier demandé, tant que son fichier se lit : un cran de plus part de lui. */
  private enRoute: { readonly piste: number; readonly entree: Entree } | null = null;

  /** Fait entendre le son suivant (1) ou précédent (−1) : le même ordre que ‹ › du panneau du son. */
  async tourner(piste: number, sens: 1 | -1): Promise<void> {
    if (atelier.ecoute !== null || piste !== atelier.piste) return;
    const suivant = sonotheque.aCote(sens, this.vise(piste) ?? undefined);
    if (suivant === null) return;
    const demande = { piste, entree: suivant };
    this.enRoute = demande;
    await sonotheque.ecouter(suivant);
    if (this.enRoute === demande) this.enRoute = null;
  }

  /** Garde celui qu'on écoute : une seule annulation. Sans rien d'écouté, rien. */
  async garder(piste: number): Promise<void> {
    if (piste !== atelier.piste) return;
    const route = this.enRoute?.piste === piste ? this.enRoute.entree : null;
    this.enRoute = null;
    if (route !== null) await sonotheque.charger(route);
    else sonotheque.chargerEcoute();
  }

  /** L'identifiant de ce qu'on écoute déjà, ou qu'on vient de demander. */
  private vise(piste: number): string | null {
    if (this.enRoute?.piste === piste) return this.enRoute.entree.son.id;
    return sonotheque.ecoute?.id ?? null;
  }
}
