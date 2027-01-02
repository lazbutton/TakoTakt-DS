// ARRANGE : de la section qu'on regarde, un morceau entier. Il se dessine sur la carte, en pointillé, et ne s'entend pas :
// atelier.essayer ne sait pas défaire un changement de rang des scènes. KEEP le prend sans numéro de geste : avec un, « défaire »
// ne dirait pas au moteur où est passée la section qui joue.
//
// Le mot, KEEP et BACK sont sur la carte (../carte/) ; la ligne, elle, dit ce qu'il en est du roulement.
import { untrack } from 'svelte';

import { appliquer, oreille, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { LIGNE as T } from '../../../textes/compose-ligne';
import { bureau } from '../../etat.svelte';
import { idee } from '../../harmonie/idee.svelte';
import { pincer } from '../../mouvement';
import { carte } from '../carte/etat.svelte';
import { compose } from '../etat.svelte';
import { dit } from './dit.svelte';
import { tirage } from './tirage.svelte';

class Arrangement {
  /** « de » : le morceau dont elle part. */
  private x = $state.raw<{ readonly forme: oreille.PropositionDeForme; readonly de: Projet } | null>(null);

  /** Ce qui attend KEEP ; null : rien. */
  get tient(): oreille.PropositionDeForme | null {
    return this.x?.forme ?? null;
  }
  demander(): void {
    // L'app ne propose qu'une chose à la fois.
    idee.revenir();
    tirage.revenir();
    const de = atelier.projet;
    const forme = oreille.arranger(de, compose.section);
    if (forme === null) return dit.dire(T.personne);
    dit.dire(null);
    this.x = { forme, de };
    carte.proposer({
      projet: appliquer(de, forme.operation).projet,
      garder: () => this.garder(),
      rendre: () => this.rendre(),
    });
  }
  garder(): void {
    const la = this.x;
    this.rendre();
    if (la === null) return;
    atelier.faire(la.forme.operation);
    // Elle est devenue le DROP : on regarde toujours la même.
    compose.montrer(la.forme.rang);
    pincer(`section ${la.forme.rang}`, 1.4);
  }
  rendre(): void {
    if (this.x === null) return;
    this.x = null;
    carte.propose = null;
  }
  /** Le morceau a changé, ou l'on regarde ailleurs : elle ne vaut plus. */
  get perdu(): boolean {
    return this.x !== null && (this.x.de !== atelier.projet || bureau.lieu !== 'compose');
  }
}
export const arrangement = new Arrangement();
carte.arranger = () => arrangement.demander();

$effect.root(() => {
  $effect(() => {
    if (arrangement.perdu) untrack(() => arrangement.rendre());
  });
});
