<script lang="ts">
  // Taper une valeur : le champ s'ouvre sur ce que l'écran montrait, tout choisi. Entrée pose, Échap
  // renonce, quitter le champ pose ce qui se comprend. Ce qui ne se comprend pas se dit, en rouge.
  import type { Reglage } from '../../gen/registre';
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { lireSaisie, texteDeSaisie } from './saisie';

  interface Props {
    r: Reglage;
    valeur: number;
    poser: (valeur: number) => void;
    /** « rendre » : le focus revient à ce qu'on réglait. */
    fermer: (rendre: boolean) => void;
  }
  let { r, valeur, poser, fermer }: Props = $props();

  // Ce que montrait l'écran à l'ouverture : on ne le suit pas pendant qu'on tape.
  // svelte-ignore state_referenced_locally
  const depart = texteDeSaisie(r, valeur);
  let texte = $state(depart);
  let refuse = $state(false);
  let fini = false;

  function finir(rendre: boolean): void {
    if (fini) return;
    // Rien de changé : la valeur garde ses décimales, que l'écran arrondit.
    const v = texte === depart ? null : lireSaisie(r, texte, valeur);
    if (v === null && texte !== depart && rendre) {
      refuse = true;
      return;
    }
    fini = true;
    if (v !== null) poser(v);
    fermer(rendre);
  }

  function touche(e: KeyboardEvent): void {
    e.stopPropagation();
    if (e.key === 'Enter') finir(true);
    else if (e.key === 'Escape') {
      fini = true;
      fermer(true);
    }
  }
</script>

<input
  type="text"
  bind:value={texte}
  class={{ refuse }}
  aria-label={TEXTES_COMPOSANTS.cellule.saisir(r.nomLong)}
  aria-invalid={refuse}
  autocomplete="off"
  spellcheck="false"
  onkeydown={touche}
  oninput={() => (refuse = false)}
  onblur={() => finir(false)}
  {@attach (champ) => {
    champ.focus();
    champ.select();
  }}
/>

<style>
  input {
    display: block;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    margin: 0;
    padding: 0 3px;
    border: 0;
    border-radius: 5px;
    background: var(--ecran);
    color: var(--blanc);
    font: inherit;
    font-size: 15px;
    line-height: 19px;
    font-weight: 620;
    user-select: text;
    cursor: text;
  }
  input:focus,
  input:focus-visible {
    outline: none;
    box-shadow: 0 0 0 1.5px var(--piste);
  }
  .refuse,
  .refuse:focus,
  .refuse:focus-visible {
    box-shadow: 0 0 0 1.5px var(--rouge);
  }
</style>
