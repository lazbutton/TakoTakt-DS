<script lang="ts">
  // Trente dessins animés à la fois, chacun avec des données neuves à chaque image : de quoi compter les
  // images que tient la boucle.
  import { Ecran, Filtre, Niveau, Onde, Relief, Spectre, suivre } from '../composants';
  import { AXE, FILTRES, SPECTRES, TABLE } from './donnees';

  let n = $state(0);
  $effect(() => suivre(() => (n += 1)));

  const onde = (i: number): Float32Array =>
    Float32Array.from(
      { length: 256 },
      (_, k) => Math.sin((k * (i + 2)) / 40 + n / 9) * 0.6 + Math.sin(k / 7 - n / 5) * 0.3,
    );
  const spectre = (i: number): Float32Array =>
    Float32Array.from(SPECTRES[i % 5] ?? [], (v, k) => v + 6 * Math.sin(n / 6 + k + i));
  const niveau = (i: number): number => 0.55 + 0.4 * Math.sin(n / 11 + i);
  const raies = $derived(FILTRES.raies.map(([f, db], k) => [f, db + 5 * Math.sin(n / 7 + k)] as const));
</script>

<div data-images={n}>
  {#each { length: 10 }, i (i)}<Ecran seul hauteur={118}><Onde points={onde(i)} /></Ecran>{/each}
  {#each { length: 8 }, i (i)}<Ecran seul hauteur={118}><Spectre couches={[{ bandes: spectre(i) }]} /></Ecran>{/each}
  {#each { length: 3 }, i (i)}
    <Ecran seul hauteur={118}><Filtre reponse={FILTRES.reponse} seule={FILTRES.seule} {raies} axe={AXE} /></Ecran>
  {/each}
  {#each { length: 1 }, i (i)}
    <Ecran seul hauteur={118}>
      <Relief images={TABLE.images} courante={TABLE.courante} position={0.5 + 0.4 * Math.sin(n / 30 + i)} />
    </Ecran>
  {/each}
  {#each { length: 8 }, i (i)}
    <Niveau valeurs={[niveau(i), niveau(i + 0.4)]} diodes={44} longueur={3} largeur={9} ecart={1.4} />
  {/each}
</div>

<style>
  div {
    width: 1440px;
    height: 900px;
    box-sizing: border-box;
    padding: 12px;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 10px;
    align-content: start;
  }
</style>
