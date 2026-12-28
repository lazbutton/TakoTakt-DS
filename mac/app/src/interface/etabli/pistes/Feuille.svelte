<!--
  La feuille des pistes (le « + » après les pistes), planches Tracks, Eight, TracksIphone, EightIphone : huit instruments
  à prendre, chacun à son dessin ; dessous, DUPLICATE et REMOVE pour la piste choisie. Le socle écrit son titre et CLOSE.
-->
<script lang="ts" module>
  import { PISTES } from '../../textes/etabli-pistes';

  export const titre = PISTES.titre;
</script>

<script lang="ts">
  import { nomDeLaPiste } from '../../../modele';
  import { atelier } from '../../etat/atelier.svelte';
  import { ECRANS } from '../../pupitre/ecrans/tous.js';
  import { INSTRUMENTS as NOMS } from '../../textes/etabli-pistes';
  import { icone, mot } from '../toile';
  import { ajouter, dupliquer, retirer } from './gestes';
  import { INSTRUMENTS, peutAjouter, seRetire } from './loi';

  interface Props {
    /** Ce qu'elle a pour elle, en points de la page. */
    largeur: number;
    hauteur: number;
  }
  const { largeur, hauteur }: Props = $props();

  /** Ce que montrent les dessins des joueurs : deux notes muettes, comme la maquette. */
  const MUETTES = [
    { p: 0, n: 65, l: 0, f: 0 },
    { p: 8, n: 86, l: 0, f: 0 },
  ];

  /** Un grand moniteur agrandit aussi les mots, un peu. */
  const z = $derived(Math.min(1.4, Math.max(1, Math.min(largeur / 1100, hauteur / 560))));
  const w = $derived(Math.max(48, Math.floor((largeur - 24) / 8) - 14));
  const h = $derived(Math.round(w * 0.56));
  const k = $derived(largeur > 1000 ? 2.2 * z : 1.8);
  const projet = $derived(atelier.essai ?? atelier.projet);
  const choisie = $derived(nomDeLaPiste(projet, atelier.piste));
</script>

<div class="feuille" data-feuille="pistes" style:height="{hauteur}px">
  <div class="instruments" role="listbox" aria-label={PISTES.choisir}>
    {#each INSTRUMENTS as i (i.id)}
      {const plein = $derived(!peutAjouter(projet, i))}
      <button
        type="button"
        role="option"
        aria-selected="false"
        aria-label={PISTES.ajouter(NOMS[i.id])}
        data-instrument={i.id}
        data-plein={plein}
        onclick={() => void ajouter(i)}
      >
        <canvas
          aria-hidden="true"
          {@attach (c) => {
            const dessin = ECRANS[i.dessin];
            const etat = { piste: NOMS[i.id], son: '', notes: MUETTES };
            if (dessin) icone(c, dessin, etat, w, h, { epais: 1.4, lueur: plein ? 0.4 : 0.9 });
          }}
        ></canvas>
        <canvas aria-hidden="true" {@attach (c) => mot(c, NOMS[i.id], { k, gris: plein ? 6 : 11 })}></canvas>
      </button>
    {/each}
  </div>

  <div class="actes">
    <canvas aria-hidden="true" {@attach (c) => mot(c, choisie, { r: 2, k: 2.2 * z })}></canvas>
    <button
      type="button"
      data-acte="dupliquer"
      aria-label={PISTES.dupliquerDit(choisie)}
      onclick={() => dupliquer(atelier.piste)}
    >
      <canvas aria-hidden="true" {@attach (c) => mot(c, PISTES.dupliquer, { k: 2.4 * z, gris: 12, cadre: true })}
      ></canvas>
    </button>
    {#if seRetire(projet, atelier.piste)}
      <button
        type="button"
        data-acte="retirer"
        aria-label={PISTES.retirerDit(choisie)}
        onclick={() => retirer(atelier.piste)}
      >
        <canvas aria-hidden="true" {@attach (c) => mot(c, PISTES.retirer, { k: 2.4 * z, gris: 12, cadre: true })}
        ></canvas>
      </button>
    {/if}
  </div>
</div>

<style>
  .feuille {
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    padding: 0 12px;
    box-sizing: border-box;
    overflow: hidden;
  }
  .instruments {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
  }
  .actes {
    display: flex;
    align-items: center;
    gap: clamp(14px, 2vw, 30px);
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  button:hover {
    filter: brightness(1.8);
  }
</style>
