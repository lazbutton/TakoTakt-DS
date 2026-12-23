<script lang="ts">
  // La sortie du son : la carte, sa fréquence, son bloc ; et ce que le moteur en dit en ce moment. Le choix est gardé et
  // redit au moteur par ecrans/reglages/sortie.svelte.ts, commun aux deux interfaces.
  import { Cap, Segments } from '../../composants/grille';
  import { BLOCS, enKHz, enMs, presente } from '../../ecrans/reglages/ecriture';
  import { sortie } from '../../ecrans/reglages/sortie.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { CHARGE } from '../../textes/charge';
  import { REGLAGES } from '../../textes/reglages';
  import { REGLAGES_GRILLE as G } from '../../textes/reglages-grille';
  import Liste from './Liste.svelte';

  const T = REGLAGES.son;
  // Tant que la page se montre, un moteur neuf redonne la liste.
  $effect(() => {
    sortie.montree = true;
    magasin.envoyer({ type: 'sorties_lire' });
    return () => (sortie.montree = false);
  });

  const sorties = $derived(magasin.sorties);
  const liste = $derived(sorties?.liste ?? []);
  const choix = $derived(sortie.choix);
  const absente = $derived(sorties !== null && !presente(choix, liste));
  const lignes = $derived([
    { nom: T.systeme },
    ...liste.map((s) => ({ nom: s.nom })),
    ...(absente ? [{ nom: choix.nom, detail: T.debranchee }] : []),
  ]);
  const choisie = $derived(
    choix.id === '' ? 0 : absente ? lignes.length - 1 : 1 + liste.findIndex((s) => s.id === choix.id),
  );
  /** La carte qui joue, ou jouerait : ce sont ses fréquences qu'on propose. */
  const jouee = $derived(liste.find((s) => s.id === sorties?.id));
  const frequences = $derived([0, ...(jouee?.frequences ?? [])]);

  function choisirSortie(rang: number): void {
    if (rang === 0) return sortie.choisir({ ...choix, id: '', nom: '', frequence: 0 });
    const s = liste[rang - 1];
    if (s === undefined) return;
    const frequence = s.frequences.includes(choix.frequence) ? choix.frequence : 0;
    sortie.choisir({ ...choix, id: s.id, nom: s.nom, frequence });
  }

  const enCours = $derived(
    sorties === null || jouee === undefined
      ? null
      : `${jouee.nom} · ${enKHz(sorties.frequence)} · ${T.echantillons(sorties.bloc)} (${enMs(sorties.bloc, sorties.frequence)})`,
  );
  const calcul = $derived(
    magasin.charge === null ? null : G.calcul(Math.round(magasin.charge.part * 100), magasin.voix?.total ?? 0),
  );
  const decrochages = $derived(magasin.charge?.decrochages ?? 0);
</script>

<section>
  <Cap>{T.sortie}</Cap>
  {#if sorties === null}
    <p>{T.sansMoteur}</p>
  {:else}
    <Liste etiquette={T.sortie} {lignes} {choisie} choisir={choisirSortie} />
  {/if}
</section>
<section class="rangee">
  <span class="nom">{T.frequence}</span>
  <Segments
    neutre
    etiquette={T.frequence}
    noms={frequences.map((f) => (f === 0 ? T.carte : enKHz(f)))}
    choisi={frequences.indexOf(choix.frequence)}
    choisir={(rang) => sortie.choisir({ ...choix, frequence: frequences[rang] ?? 0 })}
  />
</section>
<section class="rangee">
  <span class="nom">{T.bloc}</span>
  <Segments
    neutre
    etiquette={T.bloc}
    noms={BLOCS.map((b) => (b === 0 ? T.carte : String(b)))}
    choisi={(BLOCS as readonly number[]).indexOf(choix.bloc)}
    choisir={(rang) => sortie.choisir({ ...choix, bloc: BLOCS[rang] ?? 0 })}
  />
</section>
<section data-en-ce-moment>
  <Cap>{G.enCeMoment}</Cap>
  <p role="status" class={{ alerte: sortie.refusee }}>{sortie.refusee ? T.refusee : (enCours ?? T.sansMoteur)}</p>
  {#if calcul !== null}
    <p>
      {calcul}{#if decrochages > 0}<span class="alerte"> · {G.decrochages(decrochages)}</span>{/if}
    </p>
  {/if}
  {#if magasin.fils !== null}
    <p class="alerte" role="status">{CHARGE.filsEtQuoiFaire(magasin.fils.hors_groupe, magasin.fils.fils)}</p>
  {/if}
</section>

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
  .rangee {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 9px 16px;
  }
  .nom {
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
  }
  p {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    line-height: 18px;
    color: var(--second);
  }
  .alerte {
    color: var(--rouge);
  }
</style>
