<script lang="ts">
  // Le clavier ivoire de la DS. Il montre les notes qui sonnent, à la teinte de la piste ; il joue au
  // doigt (en glissant de touche en touche, plus fort vers le bas) et au clavier : les flèches vont
  // d'une note à l'autre, Entrée ou Espace la tient.
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { nomDeNote, sousLeDoigt, toutesLesTouches } from './touches';

  interface Props {
    largeur: number;
    hauteur: number;
    /** La note la plus à gauche : un do. */
    premiere?: number;
    octaves?: number;
    /** Les notes qui sonnent. */
    tenues?: readonly number[];
    /** Des notes à peine teintées : celles de l'accord, par exemple. */
    secondes?: readonly number[];
    jouer?: ((note: number, velocite: number) => void) | undefined;
    relacher?: ((note: number) => void) | undefined;
  }
  let { largeur, hauteur, premiere = 36, octaves = 5, tenues = [], secondes = [], jouer, relacher }: Props = $props();

  const touches = $derived(toutesLesTouches(largeur, hauteur, premiere, octaves));
  const derniere = $derived(premiere + octaves * 12);
  // La note que montrent les flèches, seulement quand on y vient au clavier.
  let choisie = $state(60);
  let auClavier = $state(false);
  const visee = $derived(Math.min(Math.max(choisie, premiere), derniere));
  const cible = $derived([...touches.noires, ...touches.blanches].find((k) => k.note === visee));
  // Ce que chaque doigt tient, et ce que tient Entrée. Rien ne s'affiche d'après eux : ils n'ont pas à être réactifs.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const doigts = new Map<number, number>();
  let tenue: number | null = null;

  function suivreDoigt(e: PointerEvent & { currentTarget: HTMLElement }): void {
    const cadre = e.currentTarget.getBoundingClientRect();
    const sous = sousLeDoigt(
      touches,
      ((e.clientX - cadre.left) * largeur) / cadre.width,
      ((e.clientY - cadre.top) * hauteur) / cadre.height,
    );
    const avant = doigts.get(e.pointerId);
    if (sous?.note === avant) return;
    if (avant !== undefined) relacher?.(avant);
    if (sous === null) doigts.delete(e.pointerId);
    else {
      doigts.set(e.pointerId, sous.note);
      choisie = sous.note;
      jouer?.(sous.note, sous.velocite);
    }
  }

  function lever(e: PointerEvent): void {
    const note = doigts.get(e.pointerId);
    doigts.delete(e.pointerId);
    if (note !== undefined) relacher?.(note);
  }

  function lacher(): void {
    if (tenue !== null) relacher?.(tenue);
    tenue = null;
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const pas = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat || tenue !== null) return;
      tenue = visee;
      jouer?.(visee, 100);
    } else if (pas !== undefined || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      choisie = e.key === 'Home' ? premiere : e.key === 'End' ? derniere : visee + (pas ?? 0);
      // Une note tenue se déplace avec le doigt.
      if (tenue !== null && tenue !== visee) {
        lacher();
        tenue = visee;
        jouer?.(visee, 100);
      }
    }
  }
</script>

<div
  role="slider"
  tabindex="0"
  aria-label={TEXTES_COMPOSANTS.clavier}
  aria-valuemin={premiere}
  aria-valuemax={derniere}
  aria-valuenow={visee}
  aria-valuetext={TEXTES_COMPOSANTS.touche(nomDeNote(visee))}
  style:width="{largeur}px"
  style:height="{hauteur}px"
  onpointerdown={(e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    suivreDoigt(e);
  }}
  onpointermove={(e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) suivreDoigt(e);
  }}
  onpointerup={lever}
  onpointercancel={lever}
  onfocus={(e) => (auClavier = e.currentTarget.matches(':focus-visible'))}
  onblur={() => {
    auClavier = false;
    lacher();
  }}
  onkeydown={touche}
  onkeyup={(e) => {
    if (e.key === 'Enter' || e.key === ' ') lacher();
  }}
>
  <svg width={largeur} height={hauteur} aria-hidden="true">
    {#each touches.blanches as k (k.note)}
      {const sonne = $derived(tenues.includes(k.note))}
      <g class={{ sonne, seconde: !sonne && secondes.includes(k.note) }}>
        <rect class="blanche" x={k.x + 0.75} width={k.largeur - 1.5} height={hauteur} rx="3" />
        <rect class="bord" x={k.x + 0.75} y={hauteur - 6} width={k.largeur - 1.5} height="6" rx="3" />
        {#if k.note % 12 === 0}<text x={k.x + k.largeur / 2} y={hauteur - 11}>{nomDeNote(k.note)}</text>{/if}
      </g>
    {/each}
    {#each touches.noires as k (k.note)}
      {const sonne = $derived(tenues.includes(k.note))}
      <g class={{ sonne }}>
        <rect class="noire" x={k.x} y="-4" width={k.largeur} height={k.hauteur + 4} rx="3" />
        {#if !sonne}
          <rect class="reflet" x={k.x + 2} y={k.hauteur - 7} width={k.largeur - 4} height="4" rx="1.5" />
        {/if}
      </g>
    {/each}
    {#if auClavier && cible}
      <rect class="visee" x={cible.x + 2} y="2" width={cible.largeur - 4} height={cible.hauteur - 4} rx="3" />
    {/if}
  </svg>
</div>

<style>
  div {
    flex: none;
    border-radius: 4px;
    touch-action: none;
    cursor: pointer;
  }
  svg {
    display: block;
    border-radius: 4px;
    overflow: hidden;
  }
  .blanche {
    fill: var(--ivoire);
  }
  .bord {
    fill: var(--ivoire_ombre);
  }
  .noire {
    fill: var(--noire);
  }
  .reflet {
    fill: var(--reflet);
  }
  .seconde .blanche {
    fill: color-mix(in srgb, var(--piste) 35%, var(--ivoire));
  }
  .sonne .blanche,
  .sonne .noire {
    fill: var(--piste);
  }
  .sonne .bord {
    fill: color-mix(in srgb, black 25%, var(--piste));
  }
  text {
    fill: var(--encre_note);
    font-size: 11px;
    font-weight: 600;
    text-anchor: middle;
  }
  .seconde text,
  .sonne text {
    fill: var(--encre);
  }
  .visee {
    fill: none;
    stroke: color-mix(in srgb, var(--piste) 70%, black);
    stroke-width: 2.5;
  }
</style>
