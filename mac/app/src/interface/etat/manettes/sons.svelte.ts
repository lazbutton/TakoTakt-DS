// La molette du MiniLab : écouter le son d'à côté sans l'écrire, comme la feuille des sons, puis le garder. Elle joue
// sur la piste choisie, celle que montrent la zone du son et la feuille : c'est la sonothèque qui écoute.
import { voisinDansLaListe, type Entree } from '../../ecrans/sonotheque/catalogue';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../atelier.svelte';

export class SonsDACote {
  /** Le dernier demandé, tant que son fichier se lit : un cran de plus part de lui. */
  private enRoute: { readonly piste: number; readonly entree: Entree } | null = null;

  /** Fait entendre le son suivant (1) ou précédent (−1). Le même ordre que les flèches de la feuille. */
  async tourner(piste: number, sens: 1 | -1): Promise<void> {
    if (atelier.ecoute !== null || piste !== atelier.piste) return;
    const ici = sonotheque.deLaPiste(atelier.projet, piste);
    const suivant = voisinDansLaListe(this.liste(ici), this.vise(piste) ?? ici?.son.id ?? null, sens);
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

  private liste(ici: Entree | null): readonly Entree[] {
    const l = sonotheque.liste;
    if (ici === null || l.some((e) => e.son.id === ici.son.id)) return l;
    // Un son que les filtres ne montrent pas : on avance dans sa famille.
    return sonotheque.entrees.filter((e) => e.son.famille === ici.son.famille && e.origine === ici.origine);
  }

  /** L'identifiant de ce qu'on écoute déjà, ou qu'on vient de demander. */
  private vise(piste: number): string | null {
    if (this.enRoute?.piste === piste) return this.enRoute.entree.son.id;
    return sonotheque.ecoute?.id ?? null;
  }
}
