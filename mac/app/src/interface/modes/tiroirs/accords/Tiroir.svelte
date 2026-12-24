<script lang="ts">
  // Les accords, à la place de la grille : ce qu'ouvre la bande d'accords qui la surmonte. La palette de la tonalité,
  // celle de son mode parallèle, la progression, la couleur de l'accord choisi : tout vient de lieux/accords/, avec
  // ses gestes ; ici, seule la mise en page change avec la place que reçoit le tiroir (modes.taille.tiroirs.accords,
  // que la fenêtre pose : rien ne se calcule ici). Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { Cap, enTeinte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { dureeDe, progression } from '../../../lieux/accords/actions';
  import Couleur from '../../../lieux/accords/Couleur.svelte';
  import { paletteDe } from '../../../lieux/accords/harmonie';
  import Progression from '../../../lieux/accords/Progression.svelte';
  import { ACCORDS } from '../../../textes/accords';
  import { rangALaMesure } from './choisi';
  import Palette from './Palette.svelte';
  import Tete from './Tete.svelte';

  const accords = $derived(progression());
  const rang = $derived(lieux.accord ?? rangALaMesure(accords.map(dureeDe), lieux.mesure));
  const choisi = $derived(accords[rang] ?? {});
  const palette = $derived(paletteDe(atelier.projet, choisi));

  // Sans accord choisi (le tiroir ouvert autrement que par la bande, ou une piste choisie depuis), celui qu'on
  // montre devient le choisi : les gestes de lieux/accords/ visent lieux.accord.
  $effect(() => {
    if (lieux.accord === null) untrack(() => lieux.choisirAccord(rang));
  });

  let tous = $state(false);
</script>

<!-- La teinte des accords, celle de la bande de la grille, quelle que soit la piste choisie. -->
<div class="tiroir-accords" style={enTeinte('rose')}>
  <div class="dedans">
    <Tete {accords} {rang} {choisi} />
    <div class={['corps', { deplie: tous }]}>
      <div class="a-gauche"><Palette {accords} {choisi} {palette} bind:tous /></div>
      <div class="a-droite"><Couleur gamme={palette.gamme} {choisi} /></div>
      <div class="en-bas">
        <div class="legende"><Cap>{ACCORDS.progression.titre}</Cap><span>{ACCORDS.progression.quoi}</span></div>
        <Progression {accords} choisi={rang} />
      </div>
    </div>
  </div>
</div>

<style>
  /* Le contenant des seuils : la largeur et la hauteur du tiroir lui-même. */
  .tiroir-accords {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    justify-content: center;
    container-type: size;
  }
  /* La tuile de l'accord choisi porte déjà le cadre blanc que prend le focus : au clavier, un second, en dedans. */
  .tiroir-accords :global(button.tenu:focus-visible) {
    box-shadow: inset 0 0 0 2px var(--encre);
  }
  .dedans {
    width: 100%;
    max-width: 1408px;
    box-sizing: border-box;
    padding: 14px 16px 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  /* La palette, la couleur à sa droite, la progression dessous sur toute la largeur. */
  .corps {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 288px;
    grid-template-areas:
      'gauche droite'
      'bas bas';
    column-gap: 16px;
    row-gap: 8px;
    align-items: start;
  }
  /* La hauteur de la palette ne change pas quand « Autre accord » la remplace : la progression ne bouge pas. Elle
     n'est jamais sous les 355 de la couleur, que « Autre accord » efface dans une fenêtre étroite. */
  .a-gauche {
    grid-area: gauche;
    height: 418px;
    padding-left: 22px;
  }
  .a-droite {
    grid-area: droite;
  }
  .en-bas {
    grid-area: bas;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 14px;
    padding-left: 22px;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  /* « Autre accord » dans moins de 1000 : ses vingt et une qualités prennent la largeur, la couleur s'efface. */
  @container (max-width: 999px) {
    .deplie {
      grid-template-areas:
        'gauche gauche'
        'bas bas';
    }
    .deplie .a-droite {
      display: none;
    }
  }
  /* La fenêtre basse : des tuiles de 64 (Palette.svelte). */
  @container (max-width: 1279px) and (max-height: 575px) {
    .a-gauche {
      height: 355px;
    }
    .en-bas {
      margin-top: 8px;
    }
  }
  /* La grande : la disposition du lieu d'aujourd'hui, la couleur sur toute la hauteur de droite. */
  @container (min-width: 1280px) {
    .corps {
      grid-template-areas:
        'gauche droite'
        'bas droite';
      grid-template-rows: max-content 1fr;
    }
    .a-gauche {
      height: 234px;
    }
  }
</style>
