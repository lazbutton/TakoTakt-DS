<script lang="ts">
  // Un choix parmi quelques-uns, toujours visible. Quatre formes, un seul comportement :
  //   segments    un rail noir (Série | Parallèle)
  //   pastilles   l'interrupteur de la DS (DS | ATELIER)
  //   ecran       de petits onglets dans la ligne de titre d'un écran (Ampli, Filtre, Mod)
  //   pages       les onglets d'une page, soulignés (Son, Modulation, Effets…)
  // On entre dans la rangée par Tab, on y va aux flèches.
  import { choixParTouche } from './gestes';
  import { enTeinte } from './teintes';

  interface Props {
    noms: readonly string[];
    choisi: number;
    choisir: (rang: number) => void;
    etiquette: string;
    forme?: 'segments' | 'pastilles' | 'ecran' | 'pages';
    hauteur?: number | undefined;
    teinte?: string | undefined;
    /** Les rangs qu'on ne peut pas encore choisir. */
    grises?: readonly number[];
  }
  let { noms, choisi, choisir, etiquette, forme = 'segments', hauteur, teinte, grises = [] }: Props = $props();

  const pages = $derived(forme === 'pages');
  const h = $derived(hauteur ?? { segments: 26, pastilles: 26, ecran: 20, pages: 56 }[forme]);

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // On ne va que d'un choix permis à un autre.
    const permis = noms.map((_, k) => k).filter((k) => !grises.includes(k));
    const place = choixParTouche(permis.indexOf(i), permis.length, e.key);
    const vers = place === null ? undefined : permis[place];
    if (vers === undefined) return;
    e.preventDefault();
    choisir(vers);
    const b = e.currentTarget.parentElement?.children[vers];
    if (b instanceof HTMLElement) b.focus();
  }
</script>

<div
  class={forme}
  role={pages ? 'tablist' : 'radiogroup'}
  aria-label={etiquette}
  style={enTeinte(teinte)}
  style:--h="{h}px"
>
  {#each noms as nom, i (nom)}
    <button
      type="button"
      role={pages ? 'tab' : 'radio'}
      aria-checked={pages ? undefined : i === choisi}
      aria-selected={pages ? i === choisi : undefined}
      tabindex={i === choisi || (choisi < 0 && i === 0) ? 0 : -1}
      class={{ ici: i === choisi }}
      disabled={grises.includes(i)}
      onclick={() => choisir(i)}
      onkeydown={(e) => touche(e, i)}
    >
      {nom}
    </button>
  {/each}
</div>

<style>
  div {
    display: flex;
    flex: none;
  }
  button {
    white-space: nowrap;
    color: var(--legende);
  }
  button:hover {
    color: var(--texte);
  }
  button:disabled {
    color: var(--eteint);
    cursor: default;
  }
  .segments {
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    background: var(--ecran);
  }
  .segments button {
    height: calc(var(--h) - 4px);
    padding: 0 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
  }
  .segments .ici {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    color: var(--blanc);
  }
  .pastilles {
    padding: 2px;
    border-radius: var(--h);
    box-shadow: inset 0 0 0 1.5px var(--creux);
  }
  .pastilles button {
    height: calc(var(--h) - 4px);
    padding: 0 11px;
    border-radius: var(--h);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
  }
  .pastilles .ici {
    background: var(--piste);
    color: var(--encre);
  }
  .ecran {
    gap: 1px;
  }
  .ecran button {
    height: var(--h);
    padding: 0 7px;
    border-radius: 5px;
    font-size: 12px;
    font-weight: 600;
  }
  .ecran .ici {
    background: color-mix(in srgb, var(--piste) 30%, var(--ecran));
    color: var(--blanc);
  }
  .pages {
    gap: 22px;
  }
  .pages button {
    position: relative;
    height: var(--h);
    display: flex;
    align-items: center;
    padding: 0 2px;
    border-radius: 6px;
    font-size: 15px;
    font-weight: 620;
  }
  .pages .ici {
    color: var(--blanc);
  }
  .pages .ici::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 8px;
    height: 3px;
    border-radius: 2px;
    background: var(--piste);
  }
  .pages button:focus-visible {
    outline-offset: -8px;
  }
</style>
