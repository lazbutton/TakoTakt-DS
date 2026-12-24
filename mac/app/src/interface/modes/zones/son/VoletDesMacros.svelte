<script lang="ts">
  // Le volet des macros (S120) : ce que mène l'une des huit, et de quoi l'assigner, la doser, la renommer, la vider, la
  // remettre comme d'office. « Assigner » attend le prochain réglage touché : un de ceux qu'il propose, un verrou du
  // panneau, une tranche du mixage, ou n'importe lequel du son en grand. Une molette du MiniLab dit alors de quelle macro
  // on parle. L'état est dans macros.svelte.ts, ce que cela fait au projet dans modele/macros.ts.
  //
  // Un popover, à gauche du panneau ; ou dans le son en grand, où il s'efface pendant qu'il attend : il cacherait les
  // réglages. Rien ne se bloque derrière lui.
  import { onMount, untrack } from 'svelte';

  import { NOMBRES, reglage, reglageNomme } from '../../../../gen/registre';
  import {
    ciblesUsuelles,
    filsDeMacro,
    lireCible,
    remettreLaMacro,
    poserLesMacros,
    sansMacro,
    valeurParmi,
    viderLaMacro,
    type Fil,
  } from '../../../../modele';
  import { Bouton, BoutonNu, Cap, Glissiere, nouveauGeste, Segments } from '../../../composants/grille';
  import { retirerFil } from '../../../ecrans/modulation/fils';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { magasin } from '../../../etat/magasin.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { combien, nomDeCible, nomDeSource } from '../../../lieux/sculpter/noms';
  import { COMPO_MACROS as T } from '../../../textes/compo-macros';
  import { detail } from './detail.svelte';
  import { macros, toucheSous } from './macros.svelte';

  /** Dans le son en grand, il se pose dans son coin et non à côté du panneau. */
  let { enGrand = false }: { enGrand?: boolean } = $props();

  const LARGEUR = 304;
  const ECART = 8;
  /** Au-delà, le son en grand les a tous. */
  const PROPOSES = 14;

  const tranche = $derived(atelier.piste);
  const rang = $derived(macros.montree ?? 0);
  const son = $derived(atelier.projet.pistes[tranche]?.son);
  const nom = $derived(son?.macros[rang]?.nom ?? '');
  const vides = $derived(son !== undefined && sansMacro(son));
  const minilab = $derived(lieux.manettes.minilab);

  /** Les fils qui vont ensemble : le même réglage de plusieurs fûts, ou des oscillateurs, de la même quantité. */
  interface Groupe {
    readonly cle: string;
    readonly nom: string;
    readonly rangs: readonly number[];
    readonly fil: Fil;
    readonly quantite: number;
  }
  const groupes = $derived.by((): readonly Groupe[] => {
    if (son === undefined) return [];
    const l: Groupe[] = [];
    for (const i of filsDeMacro(son, rang)) {
      const fil = son.fils[i];
      if (fil === null || fil === undefined) continue;
      const r = reglageNomme(lireCible(fil.cible).id);
      const quantite = valeurParmi(fil.reglages, reglage('fil.quantite'));
      const cle = `${fil.source} ${r?.module ?? fil.cible}.${r?.court ?? ''} ${quantite}`;
      const deja = l.findIndex((g) => g.cle === cle);
      const g = l[deja];
      if (g !== undefined) {
        const rangs = [...g.rangs, i];
        l[deja] = { ...g, rangs, nom: T.plusieurs(r?.nom ?? fil.cible, rangs.length) };
        continue;
      }
      const but = nomDeCible(fil.cible);
      const par = fil.source === `macro${rang + 1}` ? but : T.parLe(nomDeSource(fil.source), but);
      l.push({ cle, nom: par, rangs: [i], fil, quantite });
    }
    return l;
  });
  const proposes = $derived(
    macros.attend && !enGrand ? ciblesUsuelles(atelier.projet, tranche).slice(0, PROPOSES) : [],
  );

  const place = $derived.by(() => {
    const { son: panneau } = modes.taille.zones;
    const tiroir = modes.placeDuTiroir;
    return enGrand && tiroir !== null
      ? { x: tiroir.x + tiroir.largeur - LARGEUR - 14, y: tiroir.y + 50 }
      : { x: panneau.x - LARGEUR - ECART, y: panneau.y };
  });

  let boite: HTMLElement | undefined = $state();
  onMount(() => {
    // Les deux volets du panneau prennent la même place.
    detail.ouvert = false;
    boite?.showPopover();
  });
  $effect(() => {
    if (detail.ouvert) untrack(() => macros.fermer());
  });

  const doser = (g: Groupe, valeur: number, geste: number): void => {
    for (const r of g.rangs) atelier.regler({ tranche, rang: r, id: 'fil.quantite' }, valeur, geste);
  };
  const retirer = (g: Groupe): void => {
    const geste = nouveauGeste();
    for (const r of g.rangs) retirerFil(atelier, magasin, tranche, r, geste);
  };

  // --- Son nom -----------------------------------------------------------------------------------------------

  function garderLeNom(e: { currentTarget: HTMLInputElement }): void {
    if (e.currentTarget.value.trim() !== nom)
      atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche, rang }, nom: e.currentTarget.value });
  }
  function dansLeNom(e: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    // Rien de ce qu'on tape ne va à la fenêtre.
    e.stopPropagation();
    if (e.key === 'Escape') e.currentTarget.value = nom;
    if (e.key === 'Enter') garderLeNom(e);
    if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
  }

  // --- Attendre un réglage -----------------------------------------------------------------------------------

  function appuyer(e: PointerEvent): void {
    if (!macros.attend || e.button !== 0) return;
    if (e.target instanceof Node && boite?.contains(e.target) === true) return;
    const t = toucheSous(e.target);
    if (t === null) return;
    // Il se lie, il ne se règle pas.
    e.preventDefault();
    e.stopPropagation();
    macros.toucher(t);
  }
  /** Échap renonce d'abord à assigner, puis ferme le volet, avant de replier le son en grand ou de lâcher le pas. Une
   * saisie, un menu ou une feuille ouverts gardent la leur. */
  function touche(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || lieux.feuille !== null || e.target instanceof HTMLInputElement) return;
    if (e.target instanceof Element && (e.target.closest('[popover]') ?? boite) !== boite) return;
    e.preventDefault();
    e.stopPropagation();
    if (macros.attend) macros.renoncer();
    else macros.fermer();
  }
</script>

<svelte:window onkeydowncapture={touche} onpointerdowncapture={appuyer} />

<div
  class={['volet', { efface: enGrand && macros.attend }]}
  popover="manual"
  role="group"
  aria-label={T.titre}
  data-volet-des-macros
  bind:this={boite}
  style:left="{place.x}px"
  style:top="{place.y}px"
  style:width="{LARGEUR}px"
>
  <div class="tete">
    <Cap>{T.titre}</Cap>
    <span class="ressort"></span>
    <BoutonNu icone="croix" etiquette={T.fermer} cote={22} taille={13} onclick={() => macros.fermer()} />
  </div>
  <Segments
    noms={T.numeros.slice(0, NOMBRES.macros)}
    choisi={rang}
    choisir={(i) => (macros.attend ? macros.designer(i) : macros.ouvrir(i))}
    etiquette={T.laquelle}
    largeur={LARGEUR - 24}
    hauteur={28}
  />
  {#key `${tranche} ${rang}`}
    <input
      type="text"
      class="nom"
      value={nom}
      placeholder={macros.nomDe(rang)}
      aria-label={T.nom(rang + 1)}
      autocomplete="off"
      spellcheck="false"
      onkeydown={dansLeNom}
      onblur={garderLeNom}
    />
  {/key}

  {#if macros.attend}
    <div class="attente" role="status">
      <span class="dit">{T.attend(rang + 1)}</span>
      <span class="aussi">{T.attendAussi(minilab)}</span>
      <div class="proposes" role="group" aria-label={T.proposes}>
        {#each proposes as c (c)}
          <button type="button" class="propose" data-propose={c} onclick={() => macros.lier(c)}>{nomDeCible(c)}</button>
        {/each}
      </div>
    </div>
    <div class="gestes">
      <Bouton hauteur={28} corps={12} icone="reglages" onclick={() => modes.ouvrirTiroir('son')}>{T.sonEnGrand}</Bouton>
      <span class="ressort"></span>
      <Bouton hauteur={28} corps={12} onclick={() => macros.renoncer()}>{T.renoncer}</Bouton>
    </div>
  {:else}
    <div class="mene" role="group" aria-label={T.mene}>
      {#each groupes as g (g.rangs[0])}
        <div class="but" data-but={g.fil.cible}>
          <span class="quoi" title={g.nom}>{g.nom}</span>
          <Glissiere
            id="fil.quantite"
            valeur={g.quantite}
            centre
            largeur={84}
            etiquette={T.course(g.nom)}
            changer={(v, geste) => doser(g, v, geste)}
          />
          <span class="dose">{combien(g.fil, tranche)}</span>
          <BoutonNu icone="croix" etiquette={T.retirer(g.nom)} cote={20} taille={11} onclick={() => retirer(g)} />
        </div>
      {:else}
        <span class="rien">{T.rien}</span>
      {/each}
    </div>
    <div class="gestes">
      <span title={T.assignerDit}>
        <Bouton hauteur={28} corps={12} icone="lien" colore onclick={() => macros.assigner(true)}>{T.assigner}</Bouton>
      </span>
      {#if groupes.length > 0}
        <span title={T.ajouterDit}>
          <Bouton hauteur={28} corps={12} icone="plus" onclick={() => macros.assigner(false)}>{T.ajouter}</Bouton>
        </span>
      {/if}
    </div>
    <div class="gestes">
      {#if vides}
        <Bouton hauteur={28} corps={12} onclick={() => macros.faire(poserLesMacros(atelier.projet, tranche))}>
          {T.toutesDOffice}
        </Bouton>
      {:else}
        <span title={T.dOfficeDit}>
          <Bouton hauteur={28} corps={12} onclick={() => macros.faire(remettreLaMacro(atelier.projet, tranche, rang))}>
            {T.dOffice}
          </Bouton>
        </span>
        <span title={T.viderDit}>
          <Bouton
            hauteur={28}
            corps={12}
            disabled={groupes.length === 0 && nom === ''}
            onclick={() => macros.faire(viderLaMacro(atelier.projet, tranche, rang))}
          >
            {T.vider}
          </Bouton>
        </span>
      {/if}
    </div>
  {/if}
</div>

<style>
  .volet {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 8px 12px 12px;
    border: 0;
    box-sizing: border-box;
    border-radius: 14px;
    background: var(--survol);
    color: inherit;
    box-shadow:
      0 12px 34px color-mix(in srgb, var(--nuit) 65%, transparent),
      inset 0 0 0 1px var(--creux);
  }
  .volet:popover-open {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .volet.efface {
    display: none;
  }
  .tete {
    height: 22px;
    margin-bottom: -4px;
    display: flex;
    align-items: center;
  }
  .ressort {
    flex: 1;
  }
  .nom {
    height: 30px;
    box-sizing: border-box;
    padding: 0 10px;
    border: 0;
    border-radius: 8px;
    background: var(--ecran);
    color: var(--blanc);
    font: inherit;
    font-size: 14px;
    font-weight: 650;
    user-select: text;
  }
  .nom::placeholder {
    color: var(--discret);
  }
  .nom:focus-visible,
  .nom:focus {
    outline: none;
    box-shadow: 0 0 0 1.5px var(--piste);
  }
  .mene {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 210px;
    overflow: hidden auto;
    scrollbar-width: thin;
    scrollbar-color: var(--releve) transparent;
  }
  .but {
    flex: none;
    height: 28px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .quoi {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 600;
    color: var(--texte);
  }
  .dose {
    width: 46px;
    text-align: right;
    white-space: nowrap;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--second);
  }
  .rien {
    font-size: 12px;
    font-weight: 500;
    line-height: 28px;
    color: var(--discret);
  }
  .gestes {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .attente {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 10px;
    border-radius: 10px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  .dit {
    font-size: 13px;
    font-weight: 680;
    color: var(--citron);
  }
  .aussi {
    font-size: 11.5px;
    font-weight: 500;
    line-height: 15px;
    color: var(--legende);
  }
  .proposes {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 5px;
  }
  .propose {
    height: 24px;
    padding: 0 9px;
    border-radius: 7px;
    font-size: 11.5px;
    font-weight: 620;
    white-space: nowrap;
    background: var(--releve);
    color: var(--texte);
  }
  .propose:hover {
    background: var(--survol);
    box-shadow: inset 0 0 0 1px var(--citron);
  }
</style>
