<script lang="ts">
  // Réglages dans la fenêtre à deux modes : ceux d'aujourd'hui (../Reglages.svelte) sans « Les pads suivent l'écran » ni
  // « Liés » : ses rôles n'ont pas ces choix (les pads suivent toujours l'écran, une seule piste est choisie pour tous).
  // Tout est gardé par les contrôleurs de l'app (etat/manettes.svelte.ts).
  import { Icone, Segments, Voyant, type NomIcone } from '../../../composants/grille';
  import type { NomAppareil } from '../../../../modele/manettes';
  import { lieux } from '../../../etat/lieux.svelte';
  import { manettes } from '../../../etat/manettes.svelte';
  import { MANETTES_PAGES } from '../../../textes/manettes-pages';
  import Bascule from '../Bascule.svelte';
  import Titre from '../Titre.svelte';

  const T = MANETTES_PAGES.reglages;

  /** Ce qui est là : vu par les ports de macOS, ou dit par la barre. */
  const branches = $derived({
    apc: manettes.presents.apc !== null || lieux.manettes.apc,
    minilab: manettes.presents.minilab !== null || lieux.manettes.minilab,
    bcr: lieux.manettes.bcr,
  });
  const APPAREILS: readonly { a: NomAppareil | 'bcr'; icone: NomIcone }[] = [
    { a: 'apc', icone: 'grille' },
    { a: 'minilab', icone: 'clavier' },
    { a: 'bcr', icone: 'molette' },
  ];
  const arturia = $derived(manettes.compo.etat.minilab.programme === 'arturia');
  const reglages = $derived(manettes.reglages);

  /** Vers Réglages › Claviers, où un appareil que l'app ne connaît pas s'apprend. */
  function apprendre(): void {
    lieux.ouvrirPardessus('reglages', { page: 'claviers' });
  }
</script>

<div class="page">
  <Titre titre={T.titre} sous={T.sous} />

  <div class="cartes">
    {#each T.cas as [titre, texte] (titre)}
      <div class="carte">
        <strong>{titre}</strong>
        <span>{texte}</span>
      </div>
    {/each}
    <button type="button" class="carte autre" data-apprendre onclick={apprendre}>
      <strong>{T.autre[0]}</strong>
      <span>{T.autre[1]}</span>
    </button>
  </div>

  <div class="rangees">
    {#each APPAREILS as { a, icone } (a)}
      {const branche = $derived(branches[a])}
      <div class="appareil" data-appareil={a}>
        <span class={['boite', { branche }]}><Icone nom={icone} taille={22} /></span>
        <div class="qui">
          <div class="nom">
            <strong class={{ branche }}>{T[a].nom}</strong>
            <Voyant allume={branche} teinte="vert" taille={8} />
            <span class={['etat', { branche }]}>{branche ? T.branche[a] : T.absent[a]}</span>
          </div>
          <span class="role">{T[a].role}</span>
          {#if a === 'minilab' && arturia}
            <span class="arturia" data-arturia>{MANETTES_PAGES.minilab.programme}</span>
          {/if}
        </div>
        <div class="options">
          {#if a === 'apc'}
            <label class="option">
              <span>{T.lumiere}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={reglages.lumiere}
                aria-label={T.lumiere}
                style:--plein="{reglages.lumiere * 100}%"
                oninput={(e) => manettes.regler({ lumiere: Number(e.currentTarget.value) })}
              />
            </label>
          {:else if a === 'minilab'}
            <div class="option">
              <span>{T.clavier}</span>
              <Segments
                neutre
                etiquette={T.clavier}
                noms={T.claviers}
                choisi={reglages.clavier === 'choisie' ? 0 : 1}
                choisir={(rang) => manettes.regler({ clavier: rang === 0 ? 'choisie' : 'melodie' })}
              />
            </div>
            <div class="option">
              <span>{T.gamme}</span>
              <Segments
                neutre
                etiquette={T.gamme}
                noms={T.gammes}
                choisi={reglages.ramene ? 1 : 0}
                choisir={(rang) => manettes.regler({ ramene: rang === 1 })}
              />
            </div>
          {:else}
            <span class="dit">{T.bcr.dit}</span>
          {/if}
        </div>
        <Bascule
          etiquette={T.utiliser(T[a].nom)}
          mis={a !== 'bcr' && manettes.utilise(a)}
          disabled={a === 'bcr'}
          basculer={(mis) => {
            if (a !== 'bcr') manettes.utiliser(a, mis);
          }}
        />
      </div>
    {/each}
  </div>

  <div class="appareil court" data-reperes>
    <div class="titre-ensemble">
      <strong>{T.reperes.nom}</strong>
      <span>{T.reperes.dit}</span>
    </div>
    <Segments
      neutre
      etiquette={T.reperes.nom}
      noms={T.ouiNon}
      choisi={manettes.reperes ? 0 : 1}
      choisir={(rang) => manettes.montrerLesReperes(rang === 0)}
    />
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .cartes {
    display: flex;
    gap: 12px;
  }
  .carte {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 5px;
    padding: 14px 16px;
    border-radius: 14px;
    box-shadow: inset 0 0 0 1px var(--filet);
    text-align: left;
  }
  .autre:hover {
    background: var(--panneau);
  }
  .carte strong {
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
  }
  .carte span {
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
  .rangees {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .appareil {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px 18px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .court {
    padding: 12px 18px;
  }
  .boite {
    display: flex;
    flex: none;
    width: 46px;
    height: 46px;
    align-items: center;
    justify-content: center;
    border-radius: 13px;
    background: var(--releve);
    color: var(--discret);
  }
  .boite.branche {
    color: var(--blanc);
  }
  .qui,
  .titre-ensemble {
    display: flex;
    flex: none;
    width: 330px;
    flex-direction: column;
    gap: 4px;
  }
  .court .titre-ensemble {
    width: auto;
    min-width: 232px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .qui strong,
  .titre-ensemble strong {
    font-size: 16px;
    font-weight: 720;
    color: var(--blanc);
  }
  .qui strong:not(.branche) {
    color: var(--second);
  }
  .etat {
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .etat.branche {
    color: var(--vert);
  }
  .role,
  .titre-ensemble span,
  .dit {
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .arturia {
    font-size: 12px;
    font-weight: 600;
    color: var(--citron);
  }
  .options {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    align-items: center;
    gap: 18px;
  }
  .option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
  }
  .option > span {
    line-height: 12px;
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  input[type='range'] {
    width: 120px;
    height: 30px;
    margin: 0;
    appearance: none;
    background: transparent;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--blanc) var(--plein), var(--creux) var(--plein));
  }
  input[type='range']::-webkit-slider-thumb {
    width: 12px;
    height: 14px;
    margin-top: -5px;
    appearance: none;
    border-radius: 4px;
    background: var(--blanc);
  }
</style>
