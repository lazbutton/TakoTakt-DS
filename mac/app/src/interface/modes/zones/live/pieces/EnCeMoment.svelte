<script lang="ts">
  // « En ce moment », en plus court qu'à Jouer (jouer_complet() des maquettes) : la mesure en haut, la scène qui joue,
  // sa barre, et un bouton qui dit la suivante. « Quand elle part » est dans la carte de la scène choisie. Recopié de
  // modes/zones/live/pieces/Moment.svelte, dont la carte est plus haute.
  import { Bouton, Cap, Carte } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { live } from '../../../../etat/live.svelte';
  import { magasin } from '../../../../etat/magasin.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import { JOUER_COMPLET } from '../../../../textes/jouer-complet';
  import { nombreDeScenes, nomDeScene } from '../../scenes/matrice/gestes';

  const T = JOUER_COMPLET.moment;
  const m = $derived(live.moment);
  const arret = $derived(m.quoi === 'arret');
  const boucle = $derived(m.quoi === 'boucle');
  /** Ce que lance le bouton. Une boucle n'a pas de suite : ce sera la scène d'après. */
  const aLancer = $derived(m.suivante ?? (boucle && m.scene + 1 < nombreDeScenes() ? m.scene + 1 : null));
  /** À droite du titre : la mesure ; demandée, dans combien elle part ; et ce qui ne joue pas. */
  const dit = $derived(
    m.demandee && m.suivante !== null
      ? T.dans(nomDeScene(m.suivante), m.reste)
      : arret
        ? T.arret
        : boucle
          ? T.boucle
          : T.mesure(m.mesure, m.mesures),
  );
</script>

<Carte marge="14px 16px">
  <div class="titre">
    <Cap>{JOUER.moment.titre}</Cap><span class="mot" role="status" aria-live="off">{dit}</span>
  </div>
  <div class="scene">{nomDeScene(m.scene)}</div>
  <div class={['barre', { arret }]} title={JOUER.moment.reste(m.reste)}>
    <div style:width="{(m.avance * 100).toFixed(2)}%"></div>
  </div>
  <div class="bouton">
    {#if arret}
      <Bouton
        icone="lecture"
        plein
        teinte="blanc"
        hauteur={40}
        corps={14}
        disabled={!magasin.pret}
        onclick={() => atelier.lireLeMorceau(0)}
      >
        {JOUER.moment.duDebut}
      </Bouton>
    {:else}
      <Bouton
        icone={m.demandee ? 'croix' : 'fleche'}
        plein
        teinte={m.demandee ? 'citron' : 'blanc'}
        hauteur={40}
        corps={14}
        disabled={aLancer === null}
        onclick={() => {
          if (aLancer !== null) atelier.lancerScene(aLancer);
        }}
      >
        {aLancer === null
          ? boucle
            ? T.rien
            : T.fin
          : m.demandee
            ? T.annuler(nomDeScene(aLancer))
            : T.suivante(nomDeScene(aLancer))}
      </Bouton>
    {/if}
  </div>
</Carte>

<style>
  .titre {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    height: 14px;
    margin-bottom: 6px;
    white-space: nowrap;
  }
  .mot {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .scene {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 26px;
    font-weight: 740;
    line-height: 30px;
    letter-spacing: -0.02em;
    color: var(--blanc);
  }
  .barre {
    height: 5px;
    margin: 8px 0 10px;
    border-radius: 3px;
    background: var(--releve);
  }
  .barre div {
    height: 5px;
    border-radius: 3px;
    background: var(--vert);
  }
  .barre.arret div {
    background: var(--eteint);
  }
  .bouton {
    display: grid;
    min-width: 0;
  }
  .bouton :global(button) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
