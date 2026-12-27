<script lang="ts">
  // Un choix parmi quelques-uns, dans un rail (segments() des maquettes), ou en pastilles (pastilles() : l'interrupteur
  // de la DS, SIMPLE | COMPLET). On entre dans la rangée par Tab, on y va aux flèches.
  import { choixParTouche } from '../gestes';
  import { enTeinte } from '../teintes';

  interface Props {
    noms: readonly string[];
    choisi: number;
    choisir: (rang: number) => void;
    etiquette: string;
    forme?: 'segments' | 'pastilles';
    hauteur?: number | undefined;
    corps?: number | undefined;
    /** En pixels : les choix se partagent alors cette largeur. */
    largeur?: number | undefined;
    teinte?: string | undefined;
    /** Sans teinte : le choix est gris (un format de fichier, pas une piste). */
    neutre?: boolean;
    /** Les rangs qu'on ne peut pas encore choisir. */
    grises?: readonly number[];
  }
  let {
    noms,
    choisi,
    choisir,
    etiquette,
    forme = 'segments',
    hauteur,
    corps,
    largeur,
    teinte,
    neutre = false,
    grises = [],
  }: Props = $props();

  const h = $derived(hauteur ?? (forme === 'pastilles' ? 28 : 30));

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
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
  class={[forme, { neutre, large: largeur !== undefined }]}
  role="radiogroup"
  aria-label={etiquette}
  style={enTeinte(teinte)}
  style:--h="{h}px"
  style:width={largeur === undefined ? undefined : `${largeur}px`}
  style:font-size={corps === undefined ? undefined : `${corps}px`}
>
  {#each noms as nom, i (i)}
    <button
      type="button"
      role="radio"
      aria-checked={i === choisi}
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
    box-sizing: border-box;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: center;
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
    border-radius: 9px;
    background: var(--ecran);
    font-size: 12px;
  }
  .segments button {
    height: calc(var(--h) - 4px);
    padding: 0 11px;
    border-radius: 7px;
    font-weight: 620;
  }
  .large button {
    flex: 1 1 0;
    min-width: 0;
  }
  .segments .ici {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
    color: var(--blanc);
  }
  .segments.neutre .ici {
    background: var(--survol);
  }
  .pastilles {
    padding: 2px;
    border-radius: var(--h);
    box-shadow: inset 0 0 0 1.5px var(--creux);
    font-size: 11px;
  }
  .pastilles button {
    height: calc(var(--h) - 4px);
    padding: 0 12px;
    border-radius: var(--h);
    font-weight: 720;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .pastilles .ici {
    background: var(--piste);
    color: var(--encre);
  }
</style>
