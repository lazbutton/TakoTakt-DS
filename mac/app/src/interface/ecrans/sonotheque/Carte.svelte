<script lang="ts">
  // La carte des sons : ceux qui sont proches se ressemblent. À gauche le percuté, à droite le lent, en bas le sombre.
  // Un clic fait entendre un son, un double clic le charge. Autour de celui qu'on regarde, un cercle : les voisins.
  import { FAMILLES } from '../../../modele';
  import { CelluleLibre, Menu, Module, Rang } from '../../composants';
  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import { convient, type Entree } from './catalogue';
  import { aLEcran, cercle, etiquettes, MARGES, sous, versLeCote, type ADire, type Point } from './carte';
  import Reglette from './Reglette.svelte';
  import { RAYON, sonotheque as s } from './sonotheque.svelte';

  let { hauteur, ouvrirListe }: { hauteur: number; ouvrirListe: () => void } = $props();

  /** Les noms qu'on lit en premier sur la carte, pour s'y repérer. */
  const REPERES = [
    'Clave',
    'Kick',
    '8 bits',
    'Contrebasse',
    'Charley',
    'Vagues',
    'Harpe',
    'Basse acide',
    'Gong',
    'Sub',
    'Laser',
    'Violon',
    'Marimba',
  ];

  let largeur = $state(562);
  let haut = $state(322);

  const entrees = $derived(s.entrees.filter((e) => convient(e, s.kits) && s.placesCarte.has(e.son.id)));
  const points = $derived(
    new Map(
      entrees.map((e) => [e.son.id, aLEcran(s.placesCarte.get(e.son.id) ?? { x: 0, y: 0 }, largeur, haut)] as const),
    ),
  );
  const centre = $derived(s.autour === null ? null : (points.get(s.autour.son.id) ?? null));
  const rayons = $derived(cercle(s.rayon, largeur, haut));
  /** La famille qu'on montre : celle qu'on filtre, sinon celle du son qu'on regarde. */
  const allumee = $derived(s.famille === '' ? (s.autour?.son.famille ?? null) : s.famille);

  const forme = (e: Entree): { r: number; classe: string } => {
    const ds = e.origine === 'ds';
    if (e.son.famille === allumee) return { r: ds ? 4 : 3, classe: ds ? 'allume' : 'allume2' };
    return { r: ds ? 2.6 : 2, classe: ds ? 'autre' : 'autre2' };
  };
  // Ceux qu'on n'allume pas d'abord : les autres passent devant.
  const dessines = $derived(entrees.toSorted((a, b) => forme(a).r - forme(b).r));

  const noms = $derived.by(() => {
    const dire = (e: Entree, sorte: ADire['sorte']): ADire | null => {
      const point = points.get(e.son.id);
      return point === undefined ? null : { id: e.son.id, texte: e.son.nom, point, sorte };
    };
    const choisi = s.autour === null ? [] : [dire(s.autour, 'choisi')];
    const famille = entrees.filter((e) => e.origine === 'ds' && e.son.famille === allumee && e !== s.autour);
    const reperes = REPERES.flatMap((n) => entrees.find((e) => e.son.nom === n && e.son.famille !== allumee) ?? []);
    return [...choisi, ...famille.map((e) => dire(e, 'allume')), ...reperes.map((e) => dire(e, 'repere'))].filter(
      (n) => n !== null,
    );
  });
  const ecrits = $derived(
    etiquettes(
      noms,
      noms.filter((n) => n.sorte === 'allume').map((n) => n.point),
      largeur,
      haut,
    ),
  );

  const lignes = $derived({
    x0: MARGES.gauche,
    x1: largeur - MARGES.droite,
    y0: MARGES.haut,
    y1: haut - MARGES.bas,
  });

  let survol = $state<string | null>(null);
  const ou = (e: MouseEvent & { currentTarget: Element }): Point => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * largeur, y: ((e.clientY - b.top) / b.height) * haut };
  };
  const vise = (e: MouseEvent & { currentTarget: Element }): Entree | null => {
    const p = ou(e);
    const id = sous(points, p.x, p.y);
    return entrees.find((x) => x.son.id === id) ?? null;
  };

  const FLECHES: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  /** Au clavier : les flèches vont au son voisin, Entrée le charge, Échap rend celui de la piste. */
  function toucheDeLaCarte(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const de = FLECHES[e.key];
    if (de !== undefined) {
      e.preventDefault();
      const depuis = s.autour?.son.id ?? entrees[0]?.son.id;
      if (depuis === undefined) return;
      const id = versLeCote(points, depuis, de[0], de[1]);
      const vers = entrees.find((x) => x.son.id === id);
      if (vers !== undefined) void s.ecouter(vers);
    } else if (e.key === 'Enter' && s.autour !== null) {
      e.preventDefault();
      void s.charger(s.autour);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      s.rendre();
    }
  }

  // --- Les cellules --------------------------------------------------------------------------------
  let menu = $state.raw<HTMLElement | null>(null);
  const montres = $derived([
    '',
    ...FAMILLES.filter((f) => (f === 'kits') === s.kits),
    ...(s.autour === null ? [] : ['voisins' as const]),
  ] as const);
  const dit = (m: (typeof montres)[number]): string =>
    m === '' ? T.familles.tous : m === 'voisins' ? T.carte.voisins : T.familles.noms[m];
  const montre = $derived(s.voisinage ? ('voisins' as const) : s.famille);
</script>

<div class="carte">
  <Module titre={T.carte.titre} droite={T.carte.sons(entrees.length)} {hauteur}>
    {#snippet ecran()}
      <!-- La carte se joue aussi au clavier : ce rôle dit qu'elle prend les flèches. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        class={['zone', { pointe: survol !== null }]}
        role="application"
        tabindex="0"
        aria-label={T.carte.etiquette}
        bind:clientWidth={largeur}
        bind:clientHeight={haut}
        onpointermove={(e) => (survol = vise(e)?.son.id ?? null)}
        onpointerleave={() => (survol = null)}
        onclick={(e) => {
          const v = vise(e);
          if (v !== null) void s.ecouter(v);
        }}
        ondblclick={(e) => {
          const v = vise(e);
          if (v !== null) void s.charger(v);
        }}
        onkeydown={toucheDeLaCarte}
      >
        <svg viewBox="0 0 {largeur} {haut}" width="100%" height="100%" aria-hidden="true">
          {#each [1, 2, 3, 4, 5] as i (i)}
            {const x = $derived(lignes.x0 + ((lignes.x1 - lignes.x0) * i) / 6)}
            <line class="trait" x1={x} x2={x} y1={lignes.y0} y2={lignes.y1} />
          {/each}
          {#each [1, 2, 3] as i (i)}
            {const y = $derived(lignes.y0 + ((lignes.y1 - lignes.y0) * i) / 4)}
            <line class="trait" x1={lignes.x0} x2={lignes.x1} y1={y} y2={y} />
          {/each}
          {#if centre !== null}
            <ellipse class="cercle" cx={centre.x} cy={centre.y} rx={rayons.rx} ry={rayons.ry} />
          {/if}
          {#each dessines as e (e.son.id)}
            {#if e !== s.autour}
              {const p = $derived(points.get(e.son.id))}
              {const f = $derived(forme(e))}
              <circle class={f.classe} data-son={e.son.id} cx={p?.x} cy={p?.y} r={f.r} />
            {/if}
          {/each}
          {#if centre !== null}
            <circle class="choisi" data-son={s.autour?.son.id} cx={centre.x} cy={centre.y} r="6.5" />
          {/if}
          {#each ecrits as n (n.id)}
            <text class={['nom', n.sorte]} x={n.x} y={n.y} font-size={n.taille} text-anchor={n.ancre}>{n.texte}</text>
          {/each}
          <text class="axe" x={lignes.x0} y={haut - 11}>{T.carte.percute}</text>
          <text class="axe" x={(lignes.x0 + lignes.x1) / 2} y={haut - 11} text-anchor="middle">{T.carte.tenu}</text>
          <text class="axe" x={lignes.x1} y={haut - 11} text-anchor="end">{T.carte.lent}</text>
          <text class="axe" transform="translate(22 {lignes.y1}) rotate(-90)">{T.carte.sombre}</text>
          <text class="axe" transform="translate(22 {lignes.y0}) rotate(-90)" text-anchor="end">
            {T.carte.brillant}
          </text>
        </svg>
      </div>
    {/snippet}
    <Rang>
      <CelluleLibre
        premiere
        part={1.2}
        legende={T.carte.autour}
        texte={s.autour?.son.nom ?? T.carte.personne}
        onclick={ouvrirListe}
      />
      <Reglette
        legende={T.carte.rayon}
        valeur={s.rayon}
        min={RAYON.min}
        max={RAYON.max}
        changer={(v) => (s.rayon = v)}
      />
      <CelluleLibre
        part={1.2}
        legende={T.carte.montre}
        texte={dit(montre)}
        onclick={(e) => (menu = e.currentTarget as HTMLElement)}
      />
      <CelluleLibre
        part={1.9}
        legende={T.carte.mode}
        texte={T.carte.modes[s.mode === 'note' ? 0 : 1] ?? ''}
        segments={[s.mode === 'note' ? 0 : 1, 2]}
        onclick={() => s.basculerMode()}
      />
    </Rang>
  </Module>
</div>

{#if menu}
  {const ancre = $derived(menu)}
  <Menu
    etiquette={T.carte.montre}
    options={montres.map(dit)}
    choisi={montres.indexOf(montre)}
    {ancre}
    choisir={(i) => {
      const m = montres[i];
      if (m === 'voisins') s.montrerVoisins();
      else if (m !== undefined) s.choisirFamille(m);
    }}
    fermer={(rendre) => {
      const a = ancre;
      menu = null;
      if (rendre) a.focus();
    }}
  />
{/if}

<style>
  .carte {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  .zone {
    position: absolute;
    inset: 0;
  }
  .zone.pointe {
    cursor: pointer;
  }
  .zone:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: -2px;
  }
  svg {
    display: block;
  }
  .trait {
    stroke: var(--filet);
    stroke-width: 1;
  }
  .cercle {
    fill: color-mix(in srgb, var(--piste) 10%, var(--ecran));
    stroke: color-mix(in srgb, var(--piste) 45%, var(--ecran));
    stroke-width: 1;
  }
  .autre {
    fill: var(--discret);
  }
  .autre2 {
    fill: color-mix(in srgb, var(--eteint) 80%, var(--ecran));
  }
  .allume {
    fill: var(--piste);
  }
  .allume2 {
    fill: color-mix(in srgb, var(--piste) 60%, var(--ecran));
  }
  .choisi {
    fill: var(--blanc);
  }
  text {
    pointer-events: none;
  }
  .nom {
    stroke: var(--ecran);
    stroke-width: 3.5;
    paint-order: stroke;
    stroke-linejoin: round;
  }
  .nom.choisi {
    fill: var(--blanc);
    font-weight: 700;
  }
  .nom.allume {
    fill: var(--second);
    font-weight: 600;
  }
  .nom.repere {
    fill: var(--discret);
    font-weight: 500;
  }
  .axe {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 600;
  }
</style>
