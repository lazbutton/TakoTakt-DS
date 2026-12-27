// Trier à l'oreille (mac/PLAN-SIMPLE.md, S221) : on passe d'un son au suivant dans l'ordre que garder et jeter ne
// bougent pas (`sonotheque.aTrier`, que la feuille donne à `ChoixDeSon`), chacun joue dans la boucle, et → le garde,
// ← le jette, ↑ ↓ passent sans décider. Ce qui est jugé, et où l'on en est, est à la Sonothèque (`sonotheque.tri`,
// gardé avec l'app) : on reprend où l'on s'était arrêté.
import type { Entree, EtatDuTri } from '../../ecrans/sonotheque/catalogue';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { avancer } from './choix';
import type { ChoixDeSon } from './choix.svelte';

export class Triage {
  actif = $state(false);

  constructor(private readonly choix: ChoixDeSon) {}

  /** Le son qu'on juge : celui qu'on tient, s'il est de la liste ; sinon rien, et l'on ne juge rien d'invisible. */
  get courant(): Entree | null {
    const id = this.choix.demandee;
    return this.choix.liste.find((e) => e.son.id === id) ?? null;
  }

  /** La recherche se vide : ses flèches sont à présent « garder » et « jeter ». */
  commencer(): void {
    this.actif = true;
    this.choix.chercher('');
    this.reprendre();
  }
  quitter(): void {
    this.actif = false;
  }

  /** Le premier son pas encore jugé à partir de celui où l'on s'était arrêté ; tout jugé, celui-là, ou le premier. */
  reprendre(): void {
    const liste = this.choix.liste;
    const e = sonotheque.tri.reprise(liste) ?? liste.find((x) => x.son.id === sonotheque.tri.ici) ?? liste[0];
    if (e !== undefined) this.montrer(e);
  }

  /** Après un filtre ou un changement de piste : ce qu'on tenait n'est plus à l'écran, on reprend dans la liste. */
  recaler(): void {
    if (this.actif && this.courant === null) this.reprendre();
  }

  /** ↑ ↓ : au son d'à côté, sans rien décider. Au bout, on reste. */
  passer(pas: 1 | -1): void {
    const e = this.courant;
    if (e === null) return this.reprendre();
    const liste = this.choix.liste;
    const vers = liste[avancer(liste.length, liste.indexOf(e), pas) ?? -1];
    if (vers !== undefined && vers !== e) this.montrer(vers);
  }

  /** → garde, ← jette, puis passe au suivant ; après le dernier, au premier qui reste à entendre. */
  juger(etat: EtatDuTri): void {
    const e = this.courant;
    if (e === null) return this.reprendre();
    const liste = this.choix.liste;
    const i = liste.indexOf(e);
    if (etat === 'garde') sonotheque.tri.garder(e.son.id);
    else sonotheque.tri.jeter(e.son.id);
    const suite = liste[i + 1] ?? sonotheque.tri.reprise(liste);
    if (suite !== null) this.montrer(suite);
  }

  private montrer(e: Entree): void {
    sonotheque.tri.noterIci(e.son.id);
    void this.choix.ecouter(e);
  }
}
