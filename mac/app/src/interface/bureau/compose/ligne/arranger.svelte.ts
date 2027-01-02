// ARRANGE : d'une section, un morceau entier : celle qu'on a touchée au clic droit, sinon celle qu'on regarde. Il se dessine sur la carte, en pointillé, et ne s'entend pas :
// atelier.essayer ne sait pas défaire un changement de rang des scènes. KEEP le prend sans numéro de geste : avec un, « défaire »
// ne dirait pas au moteur où est passée la section qui joue.
//
// Le mot, KEEP et BACK sont sur la carte (../carte/) ; la ligne, elle, dit ce qu'il en est du roulement.
import { untrack } from 'svelte';

import { appliquer, lesSections, oreille, type Projet } from '../../../../modele';
import { laScene } from '../../../bras/scenes/jeu.svelte';
import { annulation } from '../../../etabli/defaire';
import { atelier } from '../../../etat/atelier.svelte';
import { LIGNE as T } from '../../../textes/compose-ligne';
import { bureau } from '../../etat.svelte';
import { idee } from '../../harmonie/idee.svelte';
import { pincer } from '../../mouvement';
import { rendreALaSection } from '../../rec/section';
import { carte } from '../carte/etat.svelte';
import { compose } from '../etat.svelte';
import { dit } from './dit.svelte';
import { tirage } from './tirage.svelte';

class Arrangement {
  /** « de » : le morceau dont elle part. */
  private x = $state.raw<{
    readonly forme: oreille.PropositionDeForme;
    readonly de: Projet;
    readonly nom: string;
  } | null>(null);

  /** Ce qui attend KEEP ; null : rien. */
  get tient(): oreille.PropositionDeForme | null {
    return this.x?.forme ?? null;
  }
  /** Le nom de la section d'où elle part ; null : rien n'attend. */
  get source(): string | null {
    return this.x?.nom ?? null;
  }
  demander(section = compose.section): void {
    // L'app ne propose qu'une chose à la fois.
    idee.revenir();
    tirage.revenir();
    const de = atelier.projet;
    const forme = oreille.arranger(de, section);
    if (forme === null) return dit.dire(T.personne);
    dit.dire(null);
    const nom = lesSections(de)[section]?.nom ?? '';
    this.x = { forme, de, nom };
    carte.proposer({
      projet: appliquer(de, forme.operation).projet,
      de: { nom, rang: forme.rang },
      garder: () => this.garder(),
      rendre: () => this.rendre(),
    });
  }
  garder(): void {
    const la = this.x;
    this.rendre();
    if (la === null) return;
    // Un bras lancé à la main dans LIVE masquerait les sections neuves : ceux de la section qu'on entend y reviennent.
    for (const t of atelier.places) rendreALaSection(laScene(), t);
    atelier.faire(la.forme.operation);
    // Elle est devenue le DROP : c'est elle qu'on regarde.
    compose.montrer(la.forme.rang);
    pincer(`section ${la.forme.rang}`, 1.4);
  }
  /** Pour « défaire » : ce n'est pas un essai, mais cela se rend d'abord. */
  get attend(): boolean {
    return this.x !== null;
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
annulation.suivre(arrangement);
carte.arranger = (section) => arrangement.demander(section);

$effect.root(() => {
  $effect(() => {
    if (arrangement.perdu) untrack(() => arrangement.rendre());
  });
});
