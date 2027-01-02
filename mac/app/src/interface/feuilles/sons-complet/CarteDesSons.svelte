<script lang="ts">
  // La carte des sons : ceux qui sont proches se ressemblent (bref à gauche, tenu à droite, sombre en bas). Un point
  // cliqué se fait entendre, deux clics le choisissent ; les flèches vont au son de ce côté, Entrée choisit. Le son
  // qu'on regarde a son cercle, et ses voisins leur nom. La place des sons, les voisins et la marche des flèches sont
  // ceux de la Sonothèque ; le dessin est celui de la planche (recopié et adapté d'ecrans/sonotheque/Carte.svelte).
  import { convient, type Entree } from '../../ecrans/sonotheque/catalogue';
  import { sous, versLeCote, voisins, type Point } from '../../ecrans/sonotheque/carte';
  import { sonotheque as s } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { SONS_COMPLET as T } from '../../textes/sons-complet';
  import type { ChoixDeSon } from '../sons/choix.svelte';
  import { ellipse, nommer, placer, type ANommer } from './carte';

  let { choix }: { choix: ChoixDeSon } = $props();

  /** Les noms qu'on écrit autour du son qu'on regarde, au plus. */
  const NOMS_AU_PLUS = 8;
  /** La teinte d'un point dit sa famille. */
  const TEINTES: Readonly<Record<string, string>> = {
    nappes: 'rose',
    basses: 'bleu',
    claviers: 'vert',
    solos: 'violet',
    cloches: 'cyan',
    percussions: 'citron',
    bruitages: 'menthe',
    textures: 'lilas',
    voix: 'rouge',
    kits: 'cyan',
  };

  let largeur = $state(634);
  let hauteur = $state(424);

  const entrees = $derived(s.entrees.filter((e) => convient(e, s.kits) && s.placesCarte.has(e.son.id)));
  const points = $derived(
    new Map(
      entrees.map((e) => [e.son.id, placer(s.placesCarte.get(e.son.id) ?? { x: 0, y: 0 }, largeur, hauteur)] as const),
    ),
  );
  const autour = $derived(s.autour);
  const centre = $derived(autour === null ? null : (points.get(autour.son.id) ?? null));
  const rayons = $derived(ellipse(s.rayon, largeur, hauteur));
  /** Les voisins qu'on montre : les plus proches d'abord, comme ceux de la Sonothèque. */
  const proches = $derived(
    autour === null
      ? []
      : voisins(s.placesCarte, autour.son.id, s.rayon)
          .filter((id) => points.has(id))
          .slice(0, NOMS_AU_PLUS),
  );
  const autres = $derived(entrees.filter((e) => e.son.id !== autour?.son.id && !proches.includes(e.son.id)));
  const entreesProches = $derived(proches.flatMap((id) => entrees.find((e) => e.son.id === id) ?? []));
  const noms = $derived.by(() => {
    const dire = (e: Entree, choisi: boolean): ANommer[] => {
      const point = points.get(e.son.id);
      return point === undefined ? [] : [{ id: e.son.id, texte: e.son.nom, point, choisi }];
    };
    const aDire = [...(autour === null ? [] : dire(autour, true)), ...entreesProches.flatMap((e) => dire(e, false))];
    const occupes: Point[] = aDire.map((n) => n.point);
    return nommer(aDire, occupes, largeur, hauteur);
  });

  let survol = $state(false);
  const ou = (e: MouseEvent & { currentTarget: Element }): Entree | null => {
    const b = e.currentTarget.getBoundingClientRect();
    const id = sous(points, e.clientX - b.left, e.clientY - b.top);
    return entrees.find((x) => x.son.id === id) ?? null;
  };

  const FLECHES: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const de = FLECHES[e.key];
    if (de !== undefined) {
      e.preventDefault();
      const depuis = autour?.son.id ?? entrees[0]?.son.id;
      if (depuis === undefined) return;
      const vers = entrees.find((x) => x.son.id === versLeCote(points, depuis, de[0], de[1]));
      if (vers !== undefined) void choix.ecouter(vers);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) void choix.choisir();
    }
  }
</script>

<!-- La carte se joue aussi au clavier : ce rôle dit qu'elle prend les flèches. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class={['carte-des-sons', { survol }]}
  data-garde-focus
  role="application"
  tabindex="0"
  aria-label={T.carteEtiquette}
  bind:clientWidth={largeur}
  bind:clientHeight={hauteur}
  onpointermove={(e) => (survol = ou(e) !== null)}
  onpointerleave={() => (survol = false)}
  onclick={(e) => {
    const v = ou(e);
    if (v !== null) void choix.ecouter(v).then(() => (e.detail >= 2 ? choix.choisir() : undefined));
  }}
  onkeydown={touche}
>
  <svg viewBox="0 0 {largeur} {hauteur}" width="100%" height="100%" aria-hidden="true">
    {#each [1, 2, 3] as k (k)}
      {const x = $derived((largeur * k) / 4)}
      {const y = $derived(((hauteur - 22) * k) / 4)}
      <line class="trait" x1={x} x2={x} y1="10" y2={hauteur - 22} />
      <line class="trait" x1="12" x2={largeur - 12} y1={y} y2={y} />
    {/each}
    {#each autres as e (e.son.id)}
      {const p = $derived(points.get(e.son.id))}
      <circle
        class="point"
        data-point={e.son.id}
        cx={p?.x}
        cy={p?.y}
        r="2.6"
        fill="var(--{TEINTES[e.son.famille] ?? 'discret'})"
      />
    {/each}
    {#if centre !== null}
      <ellipse class="cercle" cx={centre.x} cy={centre.y} rx={rayons.rx} ry={rayons.ry} />
    {/if}
    {#each entreesProches as e (e.son.id)}
      {const p = $derived(points.get(e.son.id))}
      <circle class="proche" data-point={e.son.id} cx={p?.x} cy={p?.y} r="4" />
    {/each}
    {#if centre !== null}
      <circle class="choisi" data-point={autour?.son.id} cx={centre.x} cy={centre.y} r="7" />
    {/if}
    {#each noms as n (n.id)}
      <text class={['nom', { choisi: n.choisi }]} x={n.x} y={n.y} font-size={n.taille} text-anchor={n.ancre}>
        {n.texte}
      </text>
    {/each}
    <text class="axe" x="14" y={hauteur - 7}>{T.bref}</text>
    <text class="axe" x={largeur - 14} y={hauteur - 7} text-anchor="end">{T.tenu}</text>
    <text class="axe" x="12" y={hauteur - 30} transform="rotate(-90 12 {hauteur - 30})">{T.sombre}</text>
    <text class="axe" x="12" y="52" transform="rotate(-90 12 52)">{T.brillant}</text>
  </svg>
</div>

<style>
  .carte-des-sons {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border-radius: 10px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .carte-des-sons.survol {
    cursor: pointer;
  }
  .carte-des-sons:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: -2px;
  }
  /* La souris est à la carte, qui cherche elle-même le point visé : un son qu'on écoute change de cercle, et Chromium ne
     dit aucun clic quand l'élément pressé n'est plus là au relâché. Le second d'un double clic se perdait. */
  svg {
    position: absolute;
    inset: 0;
    display: block;
    pointer-events: none;
  }
  .trait {
    stroke: var(--filet);
    stroke-width: 1;
    stroke-dasharray: 2 6;
  }
  .point {
    fill-opacity: 0.5;
  }
  .cercle {
    fill: color-mix(in srgb, var(--piste) 10%, transparent);
    stroke: color-mix(in srgb, var(--piste) 60%, var(--ecran));
    stroke-width: 1.2;
  }
  .proche {
    fill: var(--piste);
  }
  .choisi {
    fill: var(--blanc);
    stroke: var(--piste);
    stroke-width: 3;
  }
  .nom {
    fill: var(--second);
    font-weight: 560;
  }
  .nom.choisi {
    fill: var(--blanc);
    stroke: none;
    font-weight: 720;
  }
  .axe {
    fill: var(--legende);
    font-size: 10.5px;
    font-weight: 600;
  }
</style>
