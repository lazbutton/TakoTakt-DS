// La molette du MiniLab : écouter le son d'à côté sans l'écrire, comme la feuille des sons, puis le garder. Sur la piste
// de l'écran, c'est la sonothèque qui écoute : le dock et la feuille le montrent. Détaché, le MiniLab a sa piste à lui,
// que la sonothèque ne connaît pas : l'essai se fait ici, avec les mêmes opérations.
import { BATTERIE, type FichierSon, type Projet } from '../../../modele';
import { voisinDansLaListe, type Entree } from '../../ecrans/sonotheque/catalogue';
import { operationCharger } from '../../ecrans/sonotheque/charger';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../atelier.svelte';

const KITS = 'kits';

export class SonsDACote {
  /** Le dernier demandé, tant que son fichier se lit : un cran de plus part de lui. */
  private enRoute: { readonly piste: number; readonly entree: Entree } | null = null;
  /** Ce qu'on essaie sur une autre piste que celle de l'écran. */
  private ailleurs: {
    readonly piste: number;
    readonly id: string;
    readonly son: FichierSon;
    readonly essai: Projet;
  } | null = null;

  /** Fait entendre le son suivant (1) ou précédent (−1). Le même ordre que les flèches du dock. */
  async tourner(piste: number, sens: 1 | -1): Promise<void> {
    if (atelier.ecoute !== null) return;
    const ici = sonotheque.deLaPiste(atelier.projet, piste);
    const suivant = voisinDansLaListe(this.liste(piste, ici), this.vise(piste) ?? ici?.son.id ?? null, sens);
    if (suivant === null) return;
    const demande = { piste, entree: suivant };
    this.enRoute = demande;
    if (piste === atelier.piste) await sonotheque.ecouter(suivant);
    else await this.essayerAilleurs(demande);
    if (this.enRoute === demande) this.enRoute = null;
  }

  /** Garde celui qu'on écoute : une seule annulation. Sans rien d'écouté, rien. */
  async garder(piste: number): Promise<void> {
    const route = this.enRoute?.piste === piste ? this.enRoute.entree : null;
    if (piste === atelier.piste) {
      this.enRoute = null;
      if (route !== null) await sonotheque.charger(route);
      else sonotheque.chargerEcoute();
      return;
    }
    if (route !== null) {
      const demande = this.enRoute;
      const son = await sonotheque.fichier(route.son.id);
      if (son !== null && this.enRoute === demande) this.charger(piste, route.son.id, son);
      return;
    }
    const a = this.ici(piste);
    if (a !== null) this.charger(piste, a.id, a.son);
  }

  private charger(piste: number, id: string, son: FichierSon): void {
    this.enRoute = null;
    this.ailleurs = null;
    atelier.faire(operationCharger(atelier.projet, piste, id, son).operation);
  }

  private liste(piste: number, ici: Entree | null): readonly Entree[] {
    if (piste === atelier.piste) {
      const l = sonotheque.liste;
      if (ici === null || l.some((e) => e.son.id === ici.son.id)) return l;
    }
    // Un son que les filtres ne montrent pas, ou la piste du MiniLab détaché : on avance dans sa famille.
    if (ici !== null)
      return sonotheque.entrees.filter((e) => e.son.famille === ici.son.famille && e.origine === ici.origine);
    return sonotheque.entrees.filter((e) => (e.son.famille === KITS) === (piste === BATTERIE));
  }

  /** L'identifiant de ce qu'on écoute déjà sur cette piste, ou qu'on vient de demander. */
  private vise(piste: number): string | null {
    if (this.enRoute?.piste === piste) return this.enRoute.entree.son.id;
    if (piste === atelier.piste) return sonotheque.ecoute?.id ?? null;
    return this.ici(piste)?.id ?? null;
  }
  /** L'essai d'une autre piste, s'il s'entend encore : toute action sur le projet le défait. */
  private ici(piste: number): typeof this.ailleurs {
    const a = this.ailleurs;
    return a !== null && a.piste === piste && atelier.essai === a.essai ? a : null;
  }

  private async essayerAilleurs(demande: { readonly piste: number; readonly entree: Entree }): Promise<void> {
    const { piste, entree } = demande;
    const son = await sonotheque.fichier(entree.son.id);
    if (son === null || this.enRoute !== demande) return;
    // Ce que la sonothèque faisait entendre sur la piste de l'écran ne s'entend plus : elle doit l'oublier.
    if (sonotheque.ecoute !== null) sonotheque.rendre();
    atelier.essayer(operationCharger(atelier.projet, piste, entree.son.id, son).operation);
    const essai = atelier.essai;
    this.ailleurs = essai === null ? null : { piste, id: entree.son.id, son, essai };
  }
}
