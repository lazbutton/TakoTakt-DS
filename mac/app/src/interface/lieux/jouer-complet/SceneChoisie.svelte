<script lang="ts">
  // La scène choisie (jouer_complet() des maquettes) : son nom, sa durée par quatre mesures, quand part une scène
  // lancée (le réglage du morceau : il vaut pour toutes), Garder ici (ce qui joue à cet instant s'écrit dans ses treize
  // cases), la doubler, la retirer.
  import { NOMBRES, reglage } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import { Bouton, Cap, Carte, Segments } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { mesuresDe } from '../../etat/live.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { JOUER_COMPLET } from '../../textes/jouer-complet';
  import { doublerLaScene, nombreDeScenes, nomDeScene, nommerLaScene, retirerLaScene } from '../jouer/gestes';
  import { dureeVoisine, garderIci } from './scene';

  interface Props {
    rang: number;
    /** On a mis la main dessus : elle ne doit plus changer toute seule. */
    prendre: () => void;
    /** Une copie vient d'être faite à ce rang, ou la scène retirée : la choisie est celle-là. */
    choisir: (rang: number) => void;
  }
  let { rang, prendre, choisir }: Props = $props();

  const T = JOUER_COMPLET.scene;
  const DEPART = auMorceau('morceau.depart');
  const CYCLE = reglage('scene.cycle');

  const n = $derived(nombreDeScenes());
  const nom = $derived(nomDeScene(rang));
  const mesures = $derived(mesuresDe(atelier.projet, rang));
  const court = $derived(dureeVoisine(mesures, -1));
  const long = $derived(dureeVoisine(mesures, 1));
  const peutGarder = $derived(atelier.joue && magasin.jouent !== null);

  function durer(vers: number | null): void {
    if (vers !== null && vers >= CYCLE.min && vers <= CYCLE.max) atelier.regler(auMorceau('scene.cycle', rang), vers);
  }
  // Le rang et le compte se prennent avant le geste : après lui, ils disent déjà autre chose.
  function doubler(): void {
    const copie = rang + 1;
    doublerLaScene(rang);
    choisir(copie);
  }
  function retirer(): void {
    const reste = Math.min(rang, n - 2);
    retirerLaScene(rang);
    choisir(reste);
  }
  function nommer(champ: HTMLInputElement): void {
    nommerLaScene(rang, champ.value);
    champ.value = nomDeScene(rang);
  }
</script>

<div data-scene-choisie={rang} role="presentation" onpointerdown={prendre} onfocusin={prendre}>
  <Carte marge="14px 16px">
    <div class="titre"><Cap>{T.titre}</Cap><span class="rang">{rang + 1}</span></div>
    <div class="ligne">
      <span class="mot">{T.nom}</span>
      <!-- La clé : en changeant de scène, ce qui était tapé sans Entrée se perd avec le champ. -->
      {#key rang}
        <input
          type="text"
          value={nom}
          aria-label={T.nomDeLaScene}
          maxlength="80"
          autocomplete="off"
          spellcheck="false"
          onkeydown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') e.currentTarget.blur();
            else if (e.key === 'Escape') {
              e.preventDefault();
              e.currentTarget.value = nom;
              e.currentTarget.blur();
            }
          }}
          onblur={(e) => nommer(e.currentTarget)}
        />
      {/key}
    </div>
    <div class="ligne">
      <span class="mot">{T.mesures}</span>
      <div class="pas">
        <Bouton icone="moins" hauteur={28} etiquette={T.moins} disabled={court === null} onclick={() => durer(court)} />
        <span class="nombre" data-mesures>{mesures}</span>
        <Bouton icone="plus" hauteur={28} etiquette={T.plus} disabled={long === null} onclick={() => durer(long)} />
      </div>
    </div>
    <div class="ligne">
      <span class="mot">{T.part}</span>
      <Segments
        neutre
        etiquette={T.departQuand}
        noms={T.departs}
        corps={11}
        hauteur={28}
        largeur={164}
        choisi={atelier.valeur(DEPART)}
        choisir={(k) => atelier.regler(DEPART, k)}
      />
    </div>
    <div class="actions">
      <span class="garder" title={peutGarder ? T.garderQuoi : T.garderArret}>
        <Bouton icone="entrer" hauteur={30} corps={12} disabled={!peutGarder} onclick={() => garderIci(rang)}>
          {T.garder}
        </Bouton>
      </span>
      <Bouton icone="copier" hauteur={30} etiquette={T.dupliquer} disabled={n >= NOMBRES.scenes} onclick={doubler} />
      <Bouton icone="corbeille" hauteur={30} etiquette={T.retirer} disabled={n <= 1} onclick={retirer} />
    </div>
  </Carte>
</div>

<style>
  div[data-scene-choisie] {
    flex: none;
  }
  .titre {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    height: 14px;
    margin-bottom: 8px;
  }
  .rang {
    font-size: 11px;
    font-weight: 650;
    color: var(--legende);
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 30px;
    margin-bottom: 2px;
  }
  .mot {
    width: 58px;
    flex: none;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
    white-space: nowrap;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 28px;
    box-sizing: border-box;
    padding: 0 10px;
    border: 0;
    border-radius: 8px;
    outline: none;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--blanc);
    font: inherit;
    font-size: 13px;
    font-weight: 650;
  }
  input:focus {
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  .pas {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .nombre {
    width: 44px;
    text-align: center;
    font-size: 14px;
    font-weight: 700;
  }
  .actions {
    display: flex;
    gap: 6px;
    margin-top: 10px;
  }
  .garder {
    flex: 1;
    min-width: 0;
    display: grid;
  }
</style>
