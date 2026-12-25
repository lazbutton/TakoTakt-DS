<script lang="ts">
  // Les effets d'une piste dans L'essentiel (S213), hors « Expert » : sa chaîne, celle du mixage telle quelle
  // (tiroirs/mixage/Effets.svelte : poser, couper, monter, descendre, retirer), et sous elle les huit premiers réglages
  // de l'effet choisi. Un clic sur un effet le choisit, en plus d'ouvrir son menu ; y arriver au clavier aussi. L'effet
  // choisi est celui de la page Effets (« sculpter.emplacement », avec le projet).
  import { tick, untrack } from 'svelte';

  import { NOMBRES } from '../../../../../../../gen/registre';
  import { nouveauGeste, Voyant } from '../../../../../../composants/grille';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { SIMPLE_SCULPTER } from '../../../../../../textes/simple-sculpter';
  import Effets from '../../../../mixage/Effets.svelte';
  import Rangee from '../../Rangee.svelte';
  import { couper, estAllume, type Chaine } from '../effets/chaine';
  import { rangeesDe } from '../effets/effets';
  import { moduleDe } from '../effets/facade';
  import { reglagesMontres } from '../effets/montres';
  import { montre, suivre } from './choisi';
  import RangeeDePlugin from './RangeeDePlugin.svelte';

  const T = SIMPLE_SCULPTER.effets;
  const garde = new Garde('sculpter.emplacement', 0, parmi(NOMBRES.emplacements));

  const tranche = $derived(atelier.piste);
  const chaine = $derived<Chaine>(atelier.projet.pistes[tranche]?.effets ?? []);
  const combien = $derived(chaine.filter((e) => e !== null).length);
  const choisi = $derived(montre(chaine, garde.v));
  const effet = $derived(choisi === null ? null : (chaine[choisi] ?? null));
  const module = $derived(effet === null ? undefined : moduleDe(effet.sorte));
  /** Ses huit premiers réglages ; les autres sont à la page Effets, en « Expert ». */
  const reglages = $derived.by(() => {
    if (effet === null || choisi === null) return [];
    const [huit] = rangeesDe(effet.sorte, (id) => atelier.valeur({ tranche, rang: choisi, id }));
    return huit === undefined ? [] : reglagesMontres(huit, tranche, choisi);
  });

  // La chaîne ne dit pas ce qu'elle vient de faire : on compare. Une autre piste repart de la sienne.
  let vue: { tranche: number; chaine: Chaine } | null = null;
  let pastilles: HTMLElement | undefined = $state();
  /** Un effet déplacé ou retiré au clavier perd le focus avec sa pastille : celle qu'on montre le reprend. */
  async function garderLeFocus(): Promise<void> {
    if (pastilles?.contains(document.activeElement) !== true) return;
    await tick();
    if (document.activeElement !== document.body) return;
    const la = choisi === null ? 'button.ajouter' : `[data-rang="${choisi}"]`;
    pastilles.querySelector<HTMLElement>(la)?.focus();
  }
  $effect.pre(() => {
    const ici = { tranche, chaine };
    untrack(() => {
      if (vue?.tranche === tranche && vue.chaine !== chaine) {
        const la = suivre(vue.chaine, chaine, montre(vue.chaine, garde.v) ?? garde.v);
        if (la !== garde.v) garde.v = la;
        void garderLeFocus();
      }
      vue = ici;
    });
  });

  function choisir(e: Event): void {
    const rang =
      e.target instanceof Element ? e.target.closest<HTMLElement>('[data-rang]')?.dataset['rang'] : undefined;
    if (rang !== undefined) garde.v = Number(rang);
  }
</script>

<div class="effets" role="group" aria-label={T.nom} data-rangee-effets>
  <div class="ligne">
    <div class="tete">
      <span class="titre"><Voyant allume={combien > 0} taille={9} /><span class="nom">{T.nom}</span></span>
      <span class="note">{T.combien(combien, NOMBRES.emplacements)}</span>
    </div>
    <div
      class="chaine-ici"
      role="presentation"
      data-choisi={choisi ?? undefined}
      data-aide="sculpter-effets"
      onclickcapture={choisir}
      onfocusin={choisir}
      bind:this={pastilles}
    >
      <!-- « bus » : sans « Open in Shape », qui mènerait ici. La piste est dans la clé : en changer ferme son menu. -->
      {#key tranche}<Effets {tranche} nom={atelier.nomDe(tranche)} bus />{/key}
    </div>
  </div>
  {#if effet?.plugin && choisi !== null}
    <RangeeDePlugin {tranche} rang={choisi} {effet} plugin={effet.plugin} />
  {:else if effet !== null && choisi !== null}
    <Rangee
      nom={module?.nom ?? effet.sorte}
      note={module?.famille ?? ''}
      {reglages}
      allume={estAllume(effet)}
      basculer={() => atelier.faire(couper(tranche, choisi, effet), nouveauGeste())}
    />
  {:else}
    <p>{T.aucun}</p>
  {/if}
</div>

<style>
  .effets {
    flex: none;
    border-radius: 12px;
    background: var(--panneau);
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px 0;
  }
  .tete {
    flex: none;
    width: 104px;
    display: flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .nom {
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
  }
  .note {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  /* La hauteur de la rangée de réglages, vide ou non : poser un premier effet ne déplace rien. */
  .effets :global(.rangee),
  p {
    box-sizing: border-box;
    height: 74px;
    padding-block: 2px 4px;
  }
  p {
    display: flex;
    align-items: center;
    margin: 0;
    padding-left: 128px;
    font-size: 12px;
    font-weight: 500;
    color: var(--discret);
  }

  /* La chaîne du mixage, couchée : ses effets de gauche à droite, le « + » au bout, toujours là. */
  .chaine-ici {
    flex: 1;
    min-width: 0;
  }
  .chaine-ici :global(.chaine .liste) {
    flex-direction: row;
    gap: 6px;
  }
  .chaine-ici :global(.chaine .effet) {
    flex: 0 1 auto;
    min-width: 0;
    gap: 6px;
    padding: 0 10px;
    font-size: 11px;
  }
  .chaine-ici :global(.chaine.bus .liste .ajouter) {
    position: static;
    width: 40px;
    height: 24px;
    opacity: 1;
  }
  .chaine-ici[data-choisi='0'] :global(.chaine .effet[data-rang='0']),
  .chaine-ici[data-choisi='1'] :global(.chaine .effet[data-rang='1']),
  .chaine-ici[data-choisi='2'] :global(.chaine .effet[data-rang='2']),
  .chaine-ici[data-choisi='3'] :global(.chaine .effet[data-rang='3']),
  .chaine-ici[data-choisi='4'] :global(.chaine .effet[data-rang='4']),
  .chaine-ici[data-choisi='5'] :global(.chaine .effet[data-rang='5']),
  .chaine-ici[data-choisi='6'] :global(.chaine .effet[data-rang='6']),
  .chaine-ici[data-choisi='7'] :global(.chaine .effet[data-rang='7']) {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--piste);
    color: var(--texte);
  }
</style>
