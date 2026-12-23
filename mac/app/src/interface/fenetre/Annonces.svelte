<script lang="ts">
  // Ce que l'app annonce, sur une ligne qui flotte sous la barre et ne pousse rien : ce qui arrive au moteur tant
  // que ce n'est pas réglé, et ce qui vient de se faire. Recopié de cadre/Annonces.svelte, au milieu de la fenêtre
  // entière (il n'y a plus de colonne à gauche) et devant les feuilles.
  import { Bouton, BoutonNu, Voyant } from '../composants/grille';
  import { atelier } from '../etat/atelier.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { CADRE } from '../textes/cadre';
  import { COQUE } from '../textes/coque';
  import { TEXTES } from '../textes/textes';

  const moteur = $derived(magasin.moteur);
  const annonce = $derived(atelier.annonce);
</script>

<div class="annonces" role="status">
  {#if moteur.etat === 'pret' && moteur.apres !== null}
    <p><Voyant teinte="citron" />{COQUE.moteur.reparti}</p>
  {:else if moteur.etat === 'muet'}
    <p><Voyant teinte="citron" />{COQUE.moteur.muet}</p>
  {:else if moteur.etat === 'relance'}
    <p>
      <Voyant teinte="citron" />{COQUE.moteur.tombe[moteur.raison]}
      <span class="detail">{COQUE.moteur.relance}</span>
    </p>
  {:else if moteur.etat === 'absent'}
    <p>
      <Voyant teinte="rouge" />{TEXTES.moteur.absent}
      <Bouton hauteur={24} corps={12} onclick={() => magasin.relancer()}>{COQUE.moteur.relancer}</Bouton>
    </p>
  {:else if moteur.etat === 'attente'}
    <p><Voyant allume={false} /><span class="detail">{TEXTES.moteur.attente}</span></p>
  {/if}
  {#if annonce !== null}
    <p>
      <Voyant teinte={annonce.erreur ? 'rouge' : 'vert'} />{annonce.texte}
      {#if annonce.erreur}
        <BoutonNu
          icone="croix"
          cote={22}
          taille={14}
          ton="second"
          etiquette={CADRE.annonces.fermer}
          onclick={() => atelier.annoncer('')}
        />
      {/if}
    </p>
  {/if}
</div>

<style>
  .annonces {
    position: absolute;
    z-index: 5;
    left: 0;
    right: 0;
    top: 60px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    pointer-events: none;
  }
  p {
    margin: 0;
    height: 36px;
    padding: 0 14px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    background: var(--releve);
    box-shadow:
      inset 0 0 0 1px var(--creux),
      0 8px 24px var(--nuit);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }
  /* Elle flotte sur ce qui est dessous (l'en-tête de Sculpter, le nom des tranches) : on y touche à travers elle, sauf à
     ses boutons. */
  p :global(button) {
    pointer-events: auto;
  }
  .detail {
    font-weight: 500;
    color: var(--legende);
  }
</style>
