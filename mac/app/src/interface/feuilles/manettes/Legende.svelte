<script lang="ts">
  // La légende d'un dessin (legende() des maquettes) : un numéro, un nom, ce que ça fait.
  interface Point {
    readonly n: number;
    readonly teinte: string;
    readonly titre: string;
    readonly texte: string;
  }
  let { points, ecart = 13, colonnes = 1 }: { points: readonly Point[]; ecart?: number; colonnes?: number } = $props();
</script>

<ol style:gap="{ecart}px 22px" style:grid-template-columns="repeat({colonnes}, minmax(0, 1fr))">
  {#each points as p (p.n)}
    <li>
      <span class="numero" style:--marque="var(--{p.teinte})">{p.n}</span>
      <span class="texte"><strong>{p.titre}</strong><span>{p.texte}</span></span>
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    align-content: start;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 11px;
  }
  .numero {
    flex: none;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--marque);
    color: var(--nuit);
    font-size: 12px;
    font-weight: 800;
  }
  .texte {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 2px;
  }
  strong {
    font-size: 14px;
    font-weight: 700;
    line-height: 22px;
    color: var(--blanc);
  }
  .texte > span {
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
</style>
