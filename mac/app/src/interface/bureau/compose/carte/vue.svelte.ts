// Ce que la carte montre, tenu à jour : par son texte, pour qu'un fader, une note tenue ou une molette ne la refasse pas.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { estCoupee } from '../../../modes/zones/pistes/gestes';
import { estSeule } from '../../gestes';
import { pincer } from '../../mouvement';
import { lecture } from '../lecture.svelte';
import { carte } from './etat.svelte';
import { enReste } from './gestes.svelte';
import { vueDeLaCarte, type VueDeLaCarte } from './loi';

class Vue {
  private readonly ecrite = $derived(JSON.stringify(vueDeLaCarte(carte.propose?.projet ?? atelier.projet)));
  /** Le morceau, ou celui qu'on propose. */
  readonly tout = $derived(JSON.parse(this.ecrite) as VueDeLaCarte);
  private readonly lesMesures = $derived(JSON.stringify(this.tout.sections.map((s) => s.mesures)));
  readonly mesures = $derived(JSON.parse(this.lesMesures) as readonly number[]);
  /** Ceux qu'on a coupés à la main, ou que tait un autre écouté seul : ils pâlissent dans toutes les sections. */
  private readonly tus = $derived.by((): string => {
    const { places } = atelier;
    const seuls = places.some(estSeule);
    return places.filter((t) => estCoupee(t) || (seuls && !estSeule(t))).join(' ');
  });
  readonly seTaisent = $derived(new Set(this.tus.split(' ').filter(Boolean).map(Number)));
  /** Il y a la place d'une section de plus. */
  readonly enReste = $derived(enReste());
}
export const vue = new Vue();

// La section qui part se pince, comme dans la maquette.
$effect.root(() => {
  $effect(() => {
    const { joue } = lecture;
    if (joue !== null) untrack(() => pincer(`section ${joue}`, 1.4));
  });
});
