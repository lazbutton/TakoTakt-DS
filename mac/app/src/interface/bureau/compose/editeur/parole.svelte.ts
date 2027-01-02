// Ce que dit l'éditeur en ce moment, pour la section et le bras qu'on regarde. À part du dessin : ce qui ne change ni les bras, ni
// les scènes, ne le recalcule pas.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { compose } from '../etat.svelte';
import { avis } from './avis.svelte';
import { ceQuIlDit, type Dit } from './dire';

class Parole {
  private readonly piste = $derived(atelier.projet.pistes[atelier.piste]);
  private readonly scenes = $derived(atelier.projet.morceau.scenes);
  private readonly combien = $derived(atelier.projet.morceau.reglages);
  readonly ici = $derived.by((): Dit | null => {
    void [this.piste, this.scenes, this.combien];
    const { section } = compose;
    const fait = avis.ici;
    const tranche = atelier.piste;
    return untrack(() => ceQuIlDit(atelier.projet, section, tranche, fait));
  });
}
export const parole = new Parole();
