// Ce que la carte montre, tenu à jour : par son texte, pour qu'un fader, une note tenue ou une molette ne la refasse pas.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { pincer } from '../../mouvement';
import { lecture } from '../lecture.svelte';
import { carte } from './etat.svelte';
import { vueDeLaCarte, type VueDeLaCarte } from './loi';

class Vue {
  private readonly ecrite = $derived(JSON.stringify(vueDeLaCarte(carte.propose?.projet ?? atelier.projet)));
  /** Le morceau, ou celui qu'on propose. */
  readonly tout = $derived(JSON.parse(this.ecrite) as VueDeLaCarte);
  private readonly lesMesures = $derived(JSON.stringify(this.tout.sections.map((s) => s.mesures)));
  readonly mesures = $derived(JSON.parse(this.lesMesures) as readonly number[]);
}
export const vue = new Vue();

// La section qui part se pince, comme dans la maquette.
$effect.root(() => {
  $effect(() => {
    const { joue } = lecture;
    if (joue !== null) untrack(() => pincer(`section ${joue}`, 1.4));
  });
});
