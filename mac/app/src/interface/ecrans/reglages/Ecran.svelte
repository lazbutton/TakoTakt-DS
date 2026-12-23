<script lang="ts">
  // Les réglages de l'app : la sortie son, les claviers MIDI, les raccourcis, À propos. Une fenêtre par
  // dessus l'écran (Échap la ferme), ouverte par le menu de macOS.
  import { onMount } from 'svelte';

  import tiers from '../../../../../TIERS.md?raw';
  import paquet from '../../../../package.json';
  import { Bouton, Choix, enTeinte, Liste, Titre } from '../../composants';
  import { magasin } from '../../etat/magasin.svelte';
  import { CHARGE } from '../../textes/charge';
  import { COMMANDES } from '../../textes/menus';
  import { REGLAGES as T } from '../../textes/reglages';
  import Claviers from './Claviers.svelte';
  import { BLOCS, enKHz, enMs, enSymboles, lireTiers, presente } from './ecriture';
  import { ONGLETS, vue } from './ouvert.svelte';
  import { sortie } from './sortie.svelte';

  let { fermer }: { fermer: () => void } = $props();

  let boite: HTMLDialogElement;
  onMount(() => boite.showModal());

  const sorties = $derived(magasin.sorties);
  const liste = $derived(sorties?.liste ?? []);
  const choix = $derived(sortie.choix);
  const absente = $derived(sorties !== null && !presente(choix, liste));

  const lignes = $derived([
    { nom: T.son.systeme },
    ...liste.map((s) => ({ nom: s.nom })),
    ...(absente ? [{ nom: choix.nom, detail: T.son.debranchee }] : []),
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
      : T.son.enCours(
          jouee.nom,
          enKHz(sorties.frequence),
          `${T.son.echantillons(sorties.bloc)} (${enMs(sorties.bloc, sorties.frequence)})`,
        ),
  );

  const embarques = lireTiers(tiers);
  const version = $derived(paquet.version === '0.0.0' ? T.apropos.travail : T.apropos.version(paquet.version));
  const moteur = $derived(
    magasin.moteur.etat === 'pret' ? T.apropos.moteur(magasin.moteur.version) : T.apropos.sansMoteur,
  );
  const raccourcis = Object.values(COMMANDES).flatMap((c) =>
    c.raccourci === null ? [] : [{ nom: c.nom, touches: enSymboles(c.raccourci) }],
  );
</script>

<dialog bind:this={boite} aria-label={T.titre} onclose={fermer} style={enTeinte('rose')}>
  <header>
    <h1>{T.titre}</h1>
    <Choix
      forme="pages"
      etiquette={T.titre}
      noms={T.onglets}
      choisi={ONGLETS.indexOf(vue.onglet)}
      choisir={(rang) => (vue.onglet = ONGLETS[rang] ?? 'son')}
    />
    <Bouton onclick={() => boite.close()}>{T.fermer}</Bouton>
  </header>

  <div class="corps">
    {#if vue.onglet === 'son'}
      <section>
        <Titre>{T.son.sortie}</Titre>
        {#if sorties === null}
          <p class="discret">{T.son.sansMoteur}</p>
        {:else}
          <Liste etiquette={T.son.sortie} {lignes} {choisie} choisir={choisirSortie} />
        {/if}
      </section>
      <section>
        <Titre>{T.son.frequence}</Titre>
        <Choix
          etiquette={T.son.frequence}
          noms={frequences.map((f) => (f === 0 ? T.son.carte : enKHz(f)))}
          choisi={frequences.indexOf(choix.frequence)}
          choisir={(rang) => sortie.choisir({ ...choix, frequence: frequences[rang] ?? 0 })}
        />
      </section>
      <section>
        <Titre>{T.son.bloc}</Titre>
        <Choix
          etiquette={T.son.bloc}
          noms={BLOCS.map((b) => (b === 0 ? T.son.carte : String(b)))}
          choisi={(BLOCS as readonly number[]).indexOf(choix.bloc)}
          choisir={(rang) => sortie.choisir({ ...choix, bloc: BLOCS[rang] ?? 0 })}
        />
      </section>
      <p class={['discret', { alerte: sortie.refusee }]} role="status">
        {sortie.refusee ? T.son.refusee : (enCours ?? '')}
      </p>
      {#if magasin.fils !== null}
        <p class="discret alerte fils" role="status">
          {CHARGE.filsEtQuoiFaire(magasin.fils.hors_groupe, magasin.fils.fils)}
        </p>
      {/if}
    {:else if vue.onglet === 'claviers'}
      <Claviers />
    {:else if vue.onglet === 'raccourcis'}
      <div class="colonnes">
        <section>
          <Titre>{T.raccourcis.commandes}</Titre>
          <dl>
            {#each raccourcis as r (r.nom)}
              <dt>{r.touches}</dt>
              <dd>{r.nom}</dd>
            {/each}
          </dl>
        </section>
        <section>
          <Titre>{T.raccourcis.jouer}</Titre>
          <dl class="larges">
            {#each T.raccourcis.touches as [touche, quoi] (touche)}
              <dt>{touche}</dt>
              <dd>{quoi}</dd>
            {/each}
          </dl>
        </section>
      </div>
    {:else}
      <section>
        <h2>{T.apropos.app}</h2>
        <p>{version} · {moteur}</p>
      </section>
      <section>
        <Titre>{T.apropos.licences}</Titre>
        <ul>
          {#each embarques as t (t.quoi)}
            <li><span>{t.quoi}</span><span>{t.version}</span><span class="licence">{t.licence}</span></li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    width: 760px;
    height: 600px;
    max-width: calc(100vw - 48px);
    max-height: calc(100vh - 48px);
    box-sizing: border-box;
    padding: 0;
    border: 0;
    border-radius: 14px;
    background: var(--panneau);
    color: var(--blanc);
    box-shadow:
      inset 0 1px 0 var(--filet),
      0 24px 64px var(--creux);
    overflow: hidden;
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  dialog::backdrop {
    background: color-mix(in srgb, var(--facade) 72%, transparent);
  }
  header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 0 16px 0 20px;
    border-bottom: 1px solid var(--filet);
  }
  h1 {
    margin: 0 auto 0 0;
    font-size: 15px;
    font-weight: 620;
  }
  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 650;
  }
  .corps {
    flex: 1;
    min-height: 0;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--eteint) transparent;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  section {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  section :global([role='listbox']) {
    align-self: stretch;
  }
  p {
    margin: 0;
    font-size: 13px;
  }
  .discret {
    color: var(--legende);
    font-size: 12px;
  }
  .alerte {
    color: var(--rouge);
  }
  /* À la suite de la carte en cours : c'est d'elle qu'on parle. */
  .fils {
    margin-top: -12px;
  }
  .colonnes {
    display: flex;
    gap: 40px;
  }
  .colonnes section {
    flex: 1;
  }
  dl {
    display: grid;
    grid-template-columns: 52px 1fr;
    gap: 6px 12px;
    margin: 0;
    font-size: 13px;
  }
  dl.larges {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  dt {
    font-weight: 620;
  }
  dd {
    margin: 0;
    color: var(--legende);
  }
  .larges dd {
    margin-bottom: 8px;
  }
  ul {
    align-self: stretch;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
  }
  li {
    display: grid;
    grid-template-columns: 1fr 70px 320px;
    gap: 12px;
    padding: 7px 0;
    border-bottom: 1px solid var(--filet);
  }
  li span + span {
    color: var(--legende);
  }
</style>
