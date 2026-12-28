<!-- VIEW : le morceau en images, rien à y régler ; un toucher passe à la suivante. Le rang est gardé avec le morceau. -->
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { regarder } from '../../../etat/regarder.svelte';
  import { pageDUneVue } from '../../../pupitre/pages';
  import { enBandes } from '../../../pupitre/regie.svelte';
  import Brique from '../../Brique.svelte';
  import type { Pose } from '../../places';
  import { vueAu, VUES } from './vues';

  const { id, pose }: { id: string; pose: Pose } = $props();
  const GENERAL = 7;

  const vue = $derived(vueAu(pose.quel));
  // Le moteur ne calcule un spectre que si on le lui demande, et une seule vue s'en sert.
  const auSpectre = $derived(vue === 'aurore');
  regarder(() => ({ spectres: auSpectre }));
  const plus = $derived.by((): Readonly<Record<string, unknown>> => {
    const bandes = auSpectre ? enBandes(atelier.regards.spectre(GENERAL)) : null;
    return bandes === null ? {} : { bandes };
  });

  function suivante(): boolean {
    etabli.regler(id, (pose.quel + 1) % VUES.length);
    return true;
  }
</script>

<Brique {id} page={pageDUneVue(vue)} {plus} toucher={suivante} largeur={pose.largeur} ou={pose.ou} />
