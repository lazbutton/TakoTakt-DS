<script lang="ts">
  // Le niveau d'une tranche, à côté de son fader : la plus forte de ses deux voies pour une piste, les deux pour le
  // général. À part : il change à chaque image, et la place n'a rien d'autre à redire.
  import { NiveauDePlace } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { placeDuNiveau, SILENCE } from '../../../etat/niveaux.svelte';

  interface Props {
    tranche: number;
    hauteur: number;
    deux?: boolean;
    eteint?: boolean;
  }
  let { tranche, hauteur, deux = false, eteint = false }: Props = $props();

  const voies = $derived(atelier.niveaux.tranches[tranche] ?? ([SILENCE, SILENCE] as const));
  const niveaux = $derived(deux ? voies.map(placeDuNiveau) : [placeDuNiveau(Math.max(...voies))]);
</script>

<NiveauDePlace {niveaux} {hauteur} {eteint} />
