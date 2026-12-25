<script lang="ts">
  // « En ce moment » (jouer_droite() des maquettes) : la scène qui joue, sa mesure, celle qui suit et quand ; Suivante,
  // qui la lance à la prochaine mesure plutôt qu'à la fin, ou l'annule si on l'a demandée ; et quand part une scène
  // lancée. À l'arrêt : d'où l'on repartira, et de quoi partir du début.
  import { auMorceau } from '../../../../../modele';
  import { Bouton, Cap, Carte, Segments } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { live, mesuresDe } from '../../../../etat/live.svelte';
  import { magasin } from '../../../../etat/magasin.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import { nombreDeScenes, nomDeScene } from '../../scenes/matrice/gestes';

  const T = JOUER.moment;
  const DEPART = auMorceau('morceau.depart');
  const m = $derived(live.moment);
  const arret = $derived(m.quoi === 'arret');
  const boucle = $derived(m.quoi === 'boucle');
  /** Ce que lance le bouton. Une boucle n'a pas de suite : ce sera la scène d'après. */
  const aLancer = $derived(m.suivante ?? (boucle && m.scene + 1 < nombreDeScenes() ? m.scene + 1 : null));
</script>

<Carte marge="14px 16px">
  <div class="titre"><Cap>{T.titre}</Cap></div>
  <div class="scene">{nomDeScene(m.scene)}</div>
  <div class="mesure" role="status" aria-live="off">
    {#if arret && m.mesure === 1}
      <span>{T.arret}</span>
    {:else}
      <span>{T.mesure}</span><span class="nombre">{m.mesure}</span><span>{T.sur(m.mesures)}</span>
      {#if arret || boucle}<span class="etat">{arret ? T.arret : T.boucle}</span>{/if}
    {/if}
  </div>
  <div class={['barre', { arret }]} title={T.reste(m.reste)}>
    <div style:width="{(m.avance * 100).toFixed(2)}%"></div>
  </div>
  <div class="ensuite">
    <Cap>{T.ensuite}</Cap><span class="ressort"></span>
    {#if m.suivante !== null}
      <span class="nom">{nomDeScene(m.suivante)}</span>
      <!-- Demandée, on veut savoir quand elle part ; sinon, ce qu'elle dure. -->
      <span class="mes">
        {m.demandee ? T.dans(m.reste) : JOUER.scenes.mesures(mesuresDe(atelier.projet, m.suivante))}
      </span>
    {:else}
      <span class="nom">{boucle ? T.rien : T.fin}</span>
    {/if}
  </div>
  <div class="bouton">
    {#if arret}
      <Bouton
        icone="lecture"
        plein
        teinte="blanc"
        hauteur={46}
        corps={15}
        disabled={!magasin.pret}
        onclick={() => atelier.lireLeMorceau(0)}
      >
        {T.duDebut}
      </Bouton>
    {:else}
      <Bouton
        icone={m.demandee ? 'croix' : 'fleche'}
        plein
        teinte={m.demandee ? 'citron' : 'blanc'}
        hauteur={46}
        corps={15}
        disabled={aLancer === null}
        onclick={() => {
          if (aLancer !== null) atelier.lancerScene(aLancer);
        }}
      >
        {m.demandee ? T.annuler : T.suivante}
      </Bouton>
    {/if}
  </div>
  <Segments
    neutre
    etiquette={T.depart}
    noms={T.departs}
    corps={11}
    largeur={232}
    choisi={atelier.valeur(DEPART)}
    choisir={(rang) => atelier.regler(DEPART, rang)}
  />
</Carte>

<style>
  .titre {
    display: flex;
    margin-bottom: 8px;
  }
  .scene {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 30px;
    font-weight: 740;
    line-height: 34px;
    letter-spacing: -0.02em;
    color: var(--blanc);
  }
  .mesure {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .nombre {
    font-weight: 700;
    color: var(--blanc);
  }
  .etat {
    margin-left: auto;
  }
  .barre {
    height: 6px;
    margin-bottom: 16px;
    border-radius: 3px;
    background: var(--releve);
  }
  .barre div {
    height: 6px;
    border-radius: 3px;
    background: var(--vert);
  }
  .barre.arret div {
    background: var(--eteint);
  }
  .ensuite {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    white-space: nowrap;
  }
  .ressort {
    flex: 1;
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    font-weight: 680;
    color: var(--citron);
  }
  .mes {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .bouton {
    display: grid;
    margin-bottom: 10px;
  }
</style>
