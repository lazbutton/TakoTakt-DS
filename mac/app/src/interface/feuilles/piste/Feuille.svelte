<script lang="ts">
  // « Nouvelle piste » (feuille_piste() d'outils/maquettes_compo.py) : ce qu'ouvre une place libre. Cinq sortes ; un clic
  // en crée une, avec son premier son, et la choisit. Au clavier : les flèches, Entrée, Échap. La MiniLab fait de même,
  // une molette et un appui (S111) : la sorte montrée et la place demandée sont à la bande (modes/zones/pistes/).
  //
  // Elle se pose au-dessus de sa place, pas au milieu, et rien ne s'assombrit : on voit où ira la piste. Le voile de la
  // fenêtre reste, transparent : un clic ailleurs la ferme.
  import { onMount, tick } from 'svelte';

  import { choixParTouche } from '../../composants/gestes';
  import { enTeinte, Etiquette, Icone, type NomIcone } from '../../composants/grille';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { modes } from '../../etat/modes.svelte';
  import { tranchePour, type Sorte } from '../../../modele';
  import { bande, ORDRE_DES_SORTES, PLACES } from '../../modes/zones/pistes/bande.svelte';
  import Bec from '../../modes/zones/pistes/Bec.svelte';
  import { bulleSur } from '../../modes/zones/pistes/geometrie';
  import { creer, PREMIERS_SONS, sorteProposee } from '../../modes/zones/pistes/gestes';
  import { BARRE } from '../../modes/taille';
  import { COMPO_MANETTES } from '../../textes/compo-manettes';
  import { COMPO_PISTES } from '../../textes/compo-pistes';

  const T = COMPO_PISTES.nouvelle;
  /** Cinq tuiles de 118, à 8 l'une de l'autre, dans une marge de 16. */
  const LARGEUR = 654;
  const ICONES: Readonly<Record<Sorte, NomIcone>> = {
    batterie: 'grille',
    basse: 'vague',
    accords: 'clavier',
    arpege: 'haut',
    melodie: 'note',
  };
  const TEINTES: Readonly<Record<Sorte, string>> = {
    batterie: 'cyan',
    basse: 'bleu',
    accords: 'rose',
    arpege: 'vert',
    melodie: 'violet',
  };

  const premiereLibre = $derived(atelier.places.length + 1);
  const place = $derived(bande.nouvelle?.place ?? premiereLibre);
  const sorte = $derived(bande.nouvelle?.sorte ?? 'melodie');
  const bulle = $derived(bulleSur(modes.taille, place, LARGEUR));
  const libre = (s: Sorte): boolean => tranchePour(atelier.projet, s) !== null;
  const permises = $derived(ORDRE_DES_SORTES.filter(libre));
  const son = $derived(sonotheque.index.find((s) => s.id === PREMIERS_SONS[sorte])?.nom ?? '');

  let tuiles: HTMLElement | undefined = $state();
  const viser = (s: Sorte): void => tuiles?.querySelector<HTMLElement>(`[data-sorte="${s}"]`)?.focus();

  onMount(() => {
    // Ouverte sans passer par la bande, elle ne montre jamais une sorte qu'on ne peut pas créer.
    if (!libre(sorte)) bande.montrer(sorteProposee(atelier.projet, ORDRE_DES_SORTES) ?? sorte);
    void tick().then(() => viser(sorte));
  });

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const rang = choixParTouche(permises.indexOf(sorte), permises.length, e.key);
    const vers = rang === null ? undefined : permises[rang];
    if (vers === undefined) return;
    e.preventDefault();
    bande.montrer(vers);
    viser(vers);
  }
  // Le MiniLab choisit la sorte (bande.montrer) : le focus la suit, pour qu'Entrée crée celle qu'on voit.
  $effect(() => {
    const vers = sorte;
    if (tuiles?.contains(document.activeElement) === true) viser(vers);
  });

  /** Créer, puis choisir tout de suite un autre son que le premier. */
  async function avecUnAutreSon(): Promise<void> {
    if ((await creer(place, sorte)) !== null) lieux.ouvrir('sons-complet');
  }
</script>

<div
  class="nouvelle-piste"
  role="dialog"
  aria-modal="true"
  aria-label={T.titre}
  tabindex="-1"
  style:width="{LARGEUR}px"
  style:left="{bulle.gauche}px"
  style:bottom="calc(100% - {bulle.fin - BARRE}px)"
  onkeydown={touche}
>
  <div class="tete">
    <span class="titre">{T.titre}</span>
    <span class="place">{place <= premiereLibre ? T.place(place) : T.ira(premiereLibre)}</span>
    <span class="ressort"></span>
    <span class="premier">{T.premierSon}</span>
    <button
      type="button"
      class="son"
      style={enTeinte(TEINTES[sorte])}
      aria-label={T.autreSon(son)}
      title={T.autreSon(son)}
      onclick={() => void avecUnAutreSon()}
    >
      {son}
    </button>
  </div>
  <div class="tuiles" role="group" aria-label={T.sortes} bind:this={tuiles}>
    {#each ORDRE_DES_SORTES as s (s)}
      {const permise = $derived(libre(s))}
      <button
        type="button"
        data-sorte={s}
        class={{ montree: s === sorte }}
        aria-pressed={s === sorte}
        disabled={!permise}
        title={permise ? undefined : premiereLibre > PLACES ? COMPO_PISTES.plusDePlace : COMPO_PISTES.plusDInstrument}
        style={enTeinte(TEINTES[s])}
        onpointermove={() => permise && bande.montrer(s)}
        onfocus={() => bande.montrer(s)}
        onclick={() => void creer(place, s)}
      >
        <span class="icone"><Icone nom={ICONES[s]} taille={16} epaisseur={1.8} /></span>
        <span class="nom">{T.sorte[s].nom}</span>
        <span class="quoi">{T.sorte[s].quoi}</span>
      </button>
    {/each}
  </div>
  {#if lieux.manettes.minilab && lieux.manettes.reperes}
    <Etiquette gauche={16}>{COMPO_MANETTES.sorte}</Etiquette>
  {/if}
  <Bec x={bulle.bec} />
</div>

<style>
  :global(.fenetre .voile:has(> .nouvelle-piste)) {
    background: none;
  }
  .nouvelle-piste {
    position: absolute;
    box-sizing: border-box;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    border-radius: 16px;
    background: var(--survol);
    box-shadow:
      0 24px 60px color-mix(in srgb, var(--nuit) 60%, transparent),
      inset 0 0 0 1px var(--creux);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .titre {
    font-size: 15px;
    font-weight: 720;
    color: var(--blanc);
  }
  .place {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
  }
  .premier {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--legende);
  }
  .son {
    height: 22px;
    padding: 0 8px;
    border-radius: 22px;
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
    font-size: 11px;
    font-weight: 650;
    white-space: nowrap;
  }
  .son:hover {
    background: color-mix(in srgb, var(--piste) 40%, var(--panneau));
  }
  .tuiles {
    display: flex;
    gap: 8px;
  }
  .tuiles button {
    width: 118px;
    height: 116px;
    flex: none;
    box-sizing: border-box;
    padding: 12px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    border-radius: 12px;
    background: var(--panneau);
    text-align: left;
  }
  .tuiles .montree {
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
    background: var(--releve);
  }
  /* Sur deux lignes de texte, la tuile est pleine : l'icône y cède un pixel, comme sur la planche. */
  .icone {
    width: 30px;
    height: 30px;
    min-height: 29px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: var(--piste);
    color: var(--encre);
  }
  .nom {
    font-size: 14px;
    font-weight: 720;
    color: var(--blanc);
  }
  .quoi {
    font-size: 11.5px;
    font-weight: 500;
    line-height: 15px;
    color: var(--legende);
  }
  button:disabled {
    cursor: default;
  }
  button:disabled .icone {
    background: var(--eteint);
  }
  button:disabled .nom,
  button:disabled .quoi {
    color: var(--discret);
  }
</style>
