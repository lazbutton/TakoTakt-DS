<script lang="ts">
  // L'écran de l'iPad (etat/aquarium.svelte.ts) : l'allumer, et de quoi y venir avec un iPad. L'app de l'iPad trouve ce Mac
  // toute seule ; sans elle, son appareil photo lit le code, et l'écran s'ouvre dans Safari. Puis ce qu'il montre, qu'on range
  // soi-même (EcranDeLIPad.svelte). Un iPad regarde : le code n'a plus à passer devant.
  import { Bouton, Cap } from '../../composants/grille';
  import { qr, traceDuQr } from '../../composants/qr';
  import { aquarium } from '../../etat/aquarium.svelte';
  import { AQUARIUM as T } from '../../textes/aquarium';
  import EcranDeLIPad from './EcranDeLIPad.svelte';

  const { ecoute, adresses, ecrans } = $derived(aquarium.etat);
  const allume = $derived(ecoute === 'oui');
  // Son nom, qui reste le même d'un réseau à l'autre, puis ses adresses.
  const adresse = $derived(adresses[0] ?? '');
  const seule = $derived(allume && adresses.length < 2 && !adresse.startsWith('127.'));
  const etat = $derived.by(() => {
    if (ecoute === 'pris' || ecoute === 'refuse') return T.etat[ecoute];
    if (!allume) return T.etat.non;
    if (seule) return T.etat.sansReseau;
    return ecrans === 0 ? T.etat.attend : T.etat.regarde(ecrans);
  });
  const code = $derived(adresse === '' ? null : qr(T.adresse(adresse)));
</script>

<section>
  <div class="tete">
    <Cap>{T.titre}</Cap>
    <span class={{ dit: true, regarde: ecrans > 0 }} role="status" data-ipad={ecoute}>{etat}</span>
    <Bouton hauteur={28} corps={12} aria-pressed={allume} onclick={() => void aquarium.ecouter(!allume)}>
      {allume ? T.eteindre : T.allumer}
    </Bouton>
  </div>
  <p>{T.dit}</p>
  <p>{T.toucher}</p>
</section>

{#if allume && code !== null}
  <section class={{ venir: true, apres: ecrans > 0 }}>
    <svg viewBox="-3 -3 {code.length + 6} {code.length + 6}" role="img" aria-label={T.code(T.adresse(adresse))}>
      <rect x="-3" y="-3" width={code.length + 6} height={code.length + 6} rx="2" fill="var(--qr-papier)" />
      <path d={traceDuQr(code)} fill="var(--qr-encre)" shape-rendering="crispEdges" />
    </svg>
    <div>
      <Cap>{T.brancher}</Cap>
      <ol>
        {#each T.etapes as e (e)}<li>{e}</li>{/each}
      </ol>
      <p class="adresses">
        {#each adresses as a (a)}<span>{T.adresse(a)}</span>{/each}
      </p>
      {#if ecrans === 0}<p class="autoriser">{T.autoriser}</p>{/if}
    </div>
  </section>
{/if}

<EcranDeLIPad />

<style>
  section {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 8px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .dit {
    flex: 1;
    font-size: 13px;
    color: var(--legende);
  }
  .dit.regarde {
    color: var(--blanc);
  }
  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--legende);
  }
  .venir {
    flex-direction: row;
    align-items: flex-start;
    gap: 20px;
  }
  svg {
    flex: none;
    width: 196px;
    height: 196px;
  }
  .apres {
    order: 1;
  }
  .venir div {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    gap: 10px;
  }
  ol {
    display: flex;
    margin: 0;
    padding-left: 18px;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--texte);
  }
  .adresses {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    color: var(--texte);
    user-select: text;
  }
</style>
