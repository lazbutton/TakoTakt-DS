<script lang="ts">
  // La ligne du haut : la piste et son son ; l'outil, les mesures qu'on voit, les pistes derrière, la gamme ou toutes
  // les notes ; proposer un motif, le doubler.
  import { TRANCHES } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Bouton, Icone, Menu, Puce, Segments, type NomIcone } from '../../composants/grille';
  import { choixParTouche } from '../../composants/gestes';
  import { LARGEURS } from '../../ecrans/pas/edition.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { ROULEAU } from '../../textes/composer-complet';
  import { prochaineIdee } from './idees';
  import { OUTILS, rouleau } from './rouleau.svelte';

  const T = ROULEAU;
  const ICONES_DES_PISTES: readonly NomIcone[] = ['clavier', 'vague', 'haut', 'note', 'grille'];
  const ICONES_DES_OUTILS = { choisir: 'main', ecrire: 'crayon', effacer: 'corbeille' } as const;

  const tranche = $derived(atelier.piste);
  const e = $derived(rouleau.e);
  const vue = $derived(rouleau.pas.vue);

  const autres = $derived(Array.from({ length: BATTERIE }, (_, t) => t).filter((t) => t !== tranche));
  const vues = $derived(autres.filter((t) => vue.derriere[t] === true));
  let menu = $state<HTMLElement | null>(null);
  function basculer(t: number | undefined): void {
    vue.derriere = Array.from({ length: BATTERIE }, (_, i) => (vue.derriere[i] === true) !== (i === t));
  }

  function idees(): void {
    const o = prochaineIdee(atelier.projet, tranche);
    if (o !== null) atelier.faire(o);
  }
  /** Plusieurs pas choisis : eux, juste après. Sinon tout le motif, deux fois plus long. */
  const peutDoubler = $derived(e.choisis.length > 1 || e.peutDoubler);
  function doubler(): void {
    if (e.choisis.length > 1) e.dupliquer();
    else e.doubler();
    rouleau.montrer(e.ici);
  }

  function touche(ev: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    const vers = ev.metaKey || ev.ctrlKey || ev.altKey ? null : choixParTouche(i, OUTILS.length, ev.key);
    if (vers === null) return;
    ev.preventDefault();
    rouleau.outil = OUTILS[vers] ?? 'choisir';
    const b = ev.currentTarget.parentElement?.children[vers];
    if (b instanceof HTMLElement) b.focus();
  }
</script>

<div class="tete">
  <span class="tuile"><Icone nom={ICONES_DES_PISTES[tranche] ?? 'note'} taille={16} epaisseur={1.8} /></span>
  <span class="nom">{TRANCHES[tranche]?.nom}</span>
  <span class="son"><Puce teintee hauteur={24} corps={12}>{nomDuSon(atelier.projet, tranche)}</Puce></span>
  <span class="ressort"></span>

  <div class="outils" role="radiogroup" aria-label={T.outils}>
    {#each OUTILS as o, i (o)}
      <button
        type="button"
        role="radio"
        aria-checked={rouleau.outil === o}
        aria-label={T.outil[o]}
        title={T.outil[o]}
        tabindex={rouleau.outil === o ? 0 : -1}
        class={{ ici: rouleau.outil === o }}
        onclick={() => (rouleau.outil = o)}
        onkeydown={(ev) => touche(ev, i)}
      >
        <Icone nom={ICONES_DES_OUTILS[o]} taille={14} />
      </button>
    {/each}
  </div>

  <div class="groupe">
    <span class="mot">{T.voir}</span>
    <Segments
      etiquette={T.voirCombien}
      noms={T.mesures}
      choisi={LARGEURS.findIndex((l) => l === rouleau.mesures)}
      choisir={(i) => rouleau.montrerMesures(LARGEURS[i] ?? 4)}
    />
  </div>

  {#if !e.futs}
    <div class="groupe">
      <button
        type="button"
        class="mot"
        aria-haspopup="listbox"
        aria-label={T.derriereChoisir}
        title={T.derriereChoisir}
        onclick={(ev) => (menu = ev.currentTarget)}
      >
        {T.derriere}
      </button>
      {#each vues as t (t)}
        {const nom = $derived(TRANCHES[t]?.nom ?? '')}
        <button type="button" class="puce" aria-label={T.derriereRetirer(nom)} onclick={() => basculer(t)}>
          <Puce teinte={TRANCHES[t]?.teinte} hauteur={24}>{nom}</Puce>
        </button>
      {:else}
        <button
          type="button"
          class="puce"
          tabindex="-1"
          aria-label={T.derriereAucune}
          onclick={(ev) => (menu = ev.currentTarget)}
        >
          <Puce hauteur={24}>{T.derriereAucune}</Puce>
        </button>
      {/each}
    </div>

    <div class="groupe">
      <span class="mot">{T.notes}</span>
      <Segments
        etiquette={T.lesquellesDire}
        noms={T.lesquelles}
        choisi={rouleau.lesquelles}
        choisir={(i) => (rouleau.lesquelles = i)}
      />
    </div>
  {/if}

  <div class="groupe serre">
    <Bouton icone="de" corps={12} hauteur={30} title={T.ideesDire} onclick={idees}>{T.idees}</Bouton>
    <Bouton
      icone="copier"
      hauteur={30}
      etiquette={T.doubler}
      title={T.doubler}
      disabled={!peutDoubler}
      onclick={doubler}
    />
  </div>
</div>

{#if menu}
  {const ancre = $derived(menu)}
  <Menu
    etiquette={T.derriereChoisir}
    {ancre}
    options={autres.map((t) => TRANCHES[t]?.nom ?? '')}
    choisi={autres.findIndex((t) => vues.includes(t))}
    choisir={(i) => basculer(autres[i])}
    fermer={(rendre) => {
      const appelant = ancre;
      menu = null;
      if (rendre) appelant.focus();
    }}
  />
{/if}

<style>
  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 34px;
    flex: none;
  }
  .tuile {
    width: 30px;
    height: 30px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: var(--piste);
    color: var(--encre);
  }
  .nom {
    font-size: 19px;
    font-weight: 720;
    letter-spacing: -0.01em;
    white-space: nowrap;
    color: var(--blanc);
  }
  .son {
    display: flex;
    min-width: 0;
    overflow: hidden;
    border-radius: 24px;
  }
  .ressort {
    flex: 1;
  }
  .outils {
    display: flex;
    gap: 2px;
    padding: 2px;
    border-radius: 9px;
    background: var(--ecran);
    flex: none;
  }
  .outils button {
    width: 30px;
    height: 26px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--legende);
  }
  .outils button:hover {
    color: var(--texte);
  }
  .outils .ici {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
    color: var(--blanc);
  }
  .groupe {
    display: flex;
    align-items: center;
    gap: 7px;
    flex: none;
  }
  .serre {
    gap: 6px;
  }
  .mot {
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
  button.mot {
    height: 24px;
    border-radius: 6px;
  }
  button.mot:hover {
    color: var(--texte);
  }
  .puce {
    display: flex;
    border-radius: 24px;
  }
  .puce:hover {
    opacity: 0.8;
  }
</style>
