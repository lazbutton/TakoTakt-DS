<script lang="ts">
  // Le morceau en une vue : les cinq pistes empilées autour d'un axe, mesure par mesure, la tête de lecture, et
  // ce qui n'est pas encore joué en plus sombre (ecran_morceau() des maquettes).
  import { TRANCHES } from '../../../gen/registre';
  import { chemin, Ecran, Titre, Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { MIXAGE } from '../../textes/mixage';
  import { profil, tete } from './profil';

  let { hauteur = 104 }: { hauteur?: number } = $props();

  let largeur = $state(1200);
  const PISTES = TRANCHES.slice(0, 5);
  const dessin = $derived(profil(atelier.projet, 400, atelier.entendues, atelier.futsEntendus));
  const position = $derived(atelier.ecoute === null ? atelier.magasin.position : null);
  /** À l'arrêt au début, il n'y a rien à marquer. */
  const ici = $derived(
    position === null || (position.lecture === 0 && position.pas_morceau === 0)
      ? null
      : tete(position.pas_morceau, dessin.mesures),
  );

  const Y0 = 32;
  const MARGE = 14;
  const y1 = $derived(hauteur - 8);
  const largeurUtile = $derived(largeur - 2 * MARGE);
  const x = (part: number): number => MARGE + largeurUtile * part;

  /** Une bande par piste, l'une sur l'autre, centrées. */
  const bandes = $derived.by(() => {
    const n = dessin.pistes[0]?.length ?? 0;
    const somme = Array.from({ length: n }, (_, i) => dessin.pistes.reduce((s, p) => s + (p[i] ?? 0), 0));
    const total = Math.max(...somme, 1e-9);
    const k = (y1 - Y0) / total;
    const milieu = (Y0 + y1) / 2;
    const bas = somme.map((s) => milieu - (s * k) / 2);
    return dessin.pistes.map((poids) => {
      const de = bas.map((v, i): [number, number] => [x(i / (n - 1)), v]);
      poids.forEach((v, i) => (bas[i] = (bas[i] ?? 0) + v * k));
      const a = bas.map((v, i): [number, number] => [x(i / (n - 1)), v]);
      return chemin([...de, ...a.reverse()], true);
    });
  });
  const mesures = $derived(Array.from({ length: dessin.mesures }, (_, i) => i));
</script>

<Ecran {hauteur} seul>
  <div class="vue" bind:clientWidth={largeur}>
    <svg width={largeur} height={hauteur} role="img" aria-label={MIXAGE.morceau.dessin}>
      {#each mesures as m (m)}
        {const xm = $derived(x(m / dessin.mesures))}
        <path class="barre" d="M{xm} {Y0 - 4}V{y1 + 2}" />
      {/each}
      {#each bandes as d, t (t)}
        <path {d} data-piste={t} style:fill="color-mix(in srgb, var(--{PISTES[t]?.teinte}) 82%, var(--ecran))" />
      {/each}
      {#if ici !== null}
        {const xi = $derived(x(ici))}
        <rect class="voile" x={xi} y={Y0 - 4} width={x(1) - xi + 1} height={y1 - Y0 + 6} />
        <path class="tete" data-tete={ici.toFixed(4)} d="M{xi} {Y0 - 6}V{y1 + 2}" />
      {/if}
      {#each mesures as m (m)}
        <text x={x(m / dessin.mesures) + 6} y={y1 + 1}>{m + 1}</text>
      {/each}
    </svg>
    <div class="legende">
      <Titre ton="texte">{MIXAGE.morceau.titre}</Titre>
      {#each PISTES as p, t (p.id)}
        <span class="piste"><Voyant teinte={p.teinte} allume={atelier.entendues[t] ?? true} />{p.nom}</span>
      {/each}
    </div>
  </div>
</Ecran>

<style>
  .vue {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
  }
  .barre {
    stroke: var(--bord);
  }
  .voile {
    fill: var(--ecran);
    opacity: 0.52;
  }
  .tete {
    stroke: var(--vert);
    stroke-width: 1.5;
  }
  text {
    fill: var(--second);
    font-size: 11px;
    font-weight: 650;
  }
  .legende {
    position: absolute;
    left: 12px;
    right: 12px;
    top: 8px;
    height: 18px;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .piste {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 550;
    color: var(--second);
    white-space: nowrap;
  }
</style>
