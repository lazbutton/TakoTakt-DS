<script lang="ts">
  // Les pas en pads (grille2() des maquettes), colonne par colonne. La lecture n'allume que sa colonne, par une seule
  // classe : à mille pads, aucun ne regarde où elle en est. Ce qui n'a pas changé reste le même objet (vueDe) : une
  // frappe ne redessine que son pad.
  import { Icone, Pad } from '../../../composants/grille';
  import { ecriture } from './ecriture.svelte';
  import type { Cellule } from '../../../lieux/composer/grille';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { COMPOSER } from '../../../textes/composer';
  import { ecartAvant, xDe, yDe } from './geometrie';
  import { pose } from './pose.svelte';

  const v = $derived(ecriture.vue);

  // Tout ce qu'un pad lit et qui n'est pas sa cellule (pose.svelte.ts) : une note ne réveille que son pad.
  const d = pose(() => ecriture.disposition);
  const joue = pose(() => ecriture.joue);
  const mesures = pose(() => v.mesures);
  const premiere = pose(() => v.premiere);
  const eteintes = pose(
    () => ecriture.eteintes,
    (a, b) => a.join() === b.join(),
  );
  /** Le nom de chaque rangée, mesure par mesure, d'un seul texte. */
  const dits = pose(nomsDesRangees);

  function nomsDesRangees(): string {
    const g = ecriture.grille;
    return Array.from({ length: v.mesures }, (_, i) => {
      const l = g.mesure(v.premiere + i).rangees;
      const vides = Array.from({ length: v.rangees - l.length }, () => '');
      const noms = l.map(({ court, long }) =>
        g.genre === 'basse' ? `${court} ${long}` : g.genre === 'melodie' || g.genre === 'arpege' ? court + long : court,
      );
      return [...vides, ...noms].join('\n');
    }).join('\r');
  }
  const noms = $derived(dits.v.split('\r').map((m) => m.split('\n')));
  const parMesure = $derived(d.v.xs.length / mesures.v);
  const nomDe = (x: Cellule): string => {
    const m = Math.floor(x.c / parMesure);
    const rangee = x.nom !== '' ? x.nom : (noms[m]?.[x.r] ?? '');
    const pas = (x.c % parMesure) + 1;
    return mesures.v === 1 ? COMPOSER.case(rangee, pas) : COMPO_GRILLE.case(rangee, premiere.v + m + 1, pas);
  };
</script>

<div class="pads">
  {#each v.colonnes as col (col.c)}
    {const avant = $derived(ecartAvant(d.v, col.c))}
    <!-- À part : la colonne d'une note qui change est neuve, et réveillerait ses vingt-cinq autres pads. -->
    {const temps = $derived(col.temps)}
    <!-- À chaque pas de la lecture, deux colonnes changent : les soixante-deux autres ne refont ni classe ni style. -->
    {const ici = $derived(joue.v === col.c)}
    {const redite = $derived(col.redite)}
    <div
      class={['colonne', { joue: ici, redite }]}
      style:left="{xDe(d.v, col.c)}px"
      style:width="{d.v.pw}px"
      style:height="{d.v.hauteur}px"
    >
      {#each col.cellules as x (x.r)}
        {const eteint = $derived(eteintes.v[x.r] === true)}
        <span class={['case', { eteint }]} style:top="{yDe(d.v, x.r)}px">
          <Pad
            garde
            tabindex={-1}
            etiquette={nomDe(x)}
            largeur={d.v.pw}
            hauteur={d.v.ph}
            rayon={d.v.rayon}
            allume={x.quoi !== 'vide'}
            queue={x.quoi === 'queue'}
            force={eteint ? x.force * 0.6 : x.force}
            {temps}
            fantome={x.fantome}
            verrou={x.verrou}
            data-hors={x.hors ?? undefined}
            onclick={(e: MouseEvent) => {
              // La souris passe par la surface ; un clic sans place vient d'un lecteur d'écran.
              if (e.detail === 0) ecriture.basculer(x);
            }}
          >
            {#if x.quoi === 'note' && d.v.pw >= 24}
              {#if x.hors !== null}<Icone nom={x.hors} taille={10} epaisseur={2} />{/if}
              {#if x.nom !== ''}<span class="dit">{x.nom}</span>{/if}
            {/if}
          </Pad>
          {#if x.quoi === 'queue' && x.c > 0}
            <span class="lien" style:left="{-avant}px" style:width="{avant}px" style:top="{d.v.ph / 2 - 2}px"></span>
          {/if}
        </span>
      {/each}
    </div>
  {/each}
</div>

<style>
  .pads {
    /* La teinte de la piste, avant qu'une rangée éteinte ne la ternisse. */
    --vive: var(--piste);
  }
  .colonne,
  .case {
    position: absolute;
  }
  /* Une colonne se dessine d'un bloc, que Chromium garde tant que rien n'y change : une note ne redessine que la
     sienne. Il ne le fait que d'un bloc à part (contain) et qui a une taille : sans elle, les mille six cents pads se
     repeignaient à chaque note (1,6 ms, contre 0,2). */
  .colonne {
    top: 0;
    contain: layout;
  }
  .redite {
    opacity: 0.5;
  }
  /* La lecture : ce que dit .joue de Pad, pour toute la colonne. */
  .joue :global(.pad:not(.allume, .queue)) {
    background: var(--releve);
  }
  .joue :global(.pad:not(.allume, .queue, .fantome)) {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bord) 50%, var(--filet));
  }
  .eteint {
    --piste: color-mix(in srgb, var(--vive) 25%, var(--eteint));
  }
  .case :global(.pad[data-hors]) {
    box-shadow: inset 0 0 0 1.5px var(--piste);
    gap: 2px;
    background: color-mix(in srgb, var(--piste) 26%, var(--ecran));
    color: color-mix(in srgb, var(--blanc) 45%, var(--piste));
  }
  .case :global(.pad[data-hors] .dit) {
    color: inherit;
  }
  .dit {
    font-size: 11px;
    font-weight: 700;
    color: var(--encre);
  }
  .lien {
    position: absolute;
    height: 4px;
    background: color-mix(in srgb, var(--piste) 34%, var(--ecran));
    pointer-events: none;
  }
</style>
