<script lang="ts">
  // Sous la grille, les numéros des pas (numeros2() des maquettes) : de 1 à 16 pour une mesure ; pour plusieurs, les
  // temps (« 2 », « 2.3 »). Celui qui joue est vert.
  import { ecriture } from './ecriture.svelte';
  import { xDe } from './geometrie';
  import { pose } from './pose.svelte';

  const laDisposition = pose(() => ecriture.disposition);
  const laLecture = pose(() => ecriture.joue);
  const d = $derived(laDisposition.v);
  const mesures = pose(() => ecriture.montrees);
  const premiere = pose(() => ecriture.premiere);
  /** Sous cette largeur, un numéro par pas ne se lit plus : celui de chaque temps suffit. */
  const LARGE = 15;

  const numeros = $derived.by(() => {
    const total = d.xs.length;
    const parMesure = total / mesures.v;
    return Array.from({ length: total }, (_, c) => {
      const dans = c % parMesure;
      const temps = c % d.parTemps === 0;
      const mesure = premiere.v + Math.floor(c / parMesure) + 1;
      const seule = mesures.v === 1 && !d.rouleau;
      const texte = seule
        ? temps || d.pw >= LARGE
          ? String(c + 1)
          : ''
        : temps
          ? dans === 0
            ? String(mesure)
            : `${mesure}.${dans / d.parTemps + 1}`
          : '';
      return { c, texte, temps, fort: seule ? temps : dans === 0 };
    });
  });
</script>

<div class={['numeros', { rouleau: d.rouleau }]} style:width="{d.largeur}px" aria-hidden="true">
  {#each numeros as n (n.c)}
    {const joue = $derived(laLecture.v === n.c && !d.rouleau)}
    {#if n.texte !== '' || !d.rouleau}
      <span
        class={{ temps: n.temps, fort: n.fort, joue }}
        style:left="{xDe(d, n.c) + (d.rouleau ? 3 : 0)}px"
        style:width={d.rouleau ? undefined : `${d.pw}px`}
      >
        {n.texte === '' && joue ? '·' : n.texte}
      </span>
    {/if}
  {/each}
</div>

<style>
  .numeros {
    position: relative;
    height: 16px;
  }
  span {
    position: absolute;
    top: 0;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--discret);
  }
  .temps {
    font-weight: 700;
  }
  .rouleau .temps {
    font-weight: 500;
  }
  .fort {
    color: var(--second);
  }
  .rouleau .fort {
    font-weight: 720;
  }
  .joue {
    font-weight: 700;
    color: var(--vert);
  }
</style>
