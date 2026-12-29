<script lang="ts" module>
  /** La page qu'on avait sous les yeux : on la retrouve en rouvrant. */
  let derniere = 0;
</script>

<script lang="ts">
  // Réglages (S82) : la sortie, l'horloge et les claviers, les raccourcis, À propos, aux éléments de la nouvelle
  // interface. Ouverte par le menu de macOS (« Réglages… » ⌘, « À propos ») et par Contrôleurs › Réglages. Aucune planche
  // ne la montre. Ce qu'elle choisit, garde et relit est celui de l'ancienne : ecrans/reglages/.
  import tiers from '../../../../../TIERS.md?raw';
  import paquet from '../../../../package.json';
  import { BoutonNu, Cap, Feuille, Logo, Segments, Touche } from '../../composants/grille';
  import { enSymboles, lireTiers } from './ecriture';
  import { ONGLETS } from './ouvert.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { COMMANDES, type CommandeMenu } from '../../textes/menus';
  import { REGLAGES as T } from '../../textes/reglages';
  import { REGLAGES_GRILLE } from '../../textes/reglages-grille';
  import { AQUARIUM } from '../../textes/aquarium';
  import { SIMPLE_PLUGINS } from '../../textes/simple-plugins';
  import Claviers from './Claviers.svelte';
  import Ipad from './Ipad.svelte';
  import Plugins from './Plugins.svelte';
  import Son from './Son.svelte';

  // « pour » : { page: 'claviers' }. Demandée pendant qu'elle est ouverte (« À propos » du menu), la page change aussi.
  const demandee = $derived.by(() => {
    const pour = lieux.feuille?.pour;
    return typeof pour === 'object' && pour !== null && 'page' in pour
      ? ONGLETS.findIndex((o) => o === pour['page'])
      : -1;
  });
  /** Dans l'ordre d'ONGLETS ; « Plugins » (S223) et « iPad » ont leurs noms à eux. */
  const NOMS = [...T.onglets.slice(0, 2), SIMPLE_PLUGINS.page.onglet, AQUARIUM.onglet, ...T.onglets.slice(2)];
  let choisie = $derived(demandee >= 0 ? demandee : derniere);
  /** La fenêtre du Mac a sa page MIDI, qui ne nomme aucune machine : celle des claviers n'y est pas. */
  const montres = $derived.by(() => {
    const pour = lieux.feuille?.pour;
    const sans = typeof pour === 'object' && pour !== null && 'sansClaviers' in pour;
    return ONGLETS.map((_, rang) => rang).filter((rang) => !sans || ONGLETS[rang] !== 'claviers');
  });
  const page = $derived(ONGLETS[choisie] ?? 'son');
  $effect(() => void (derniere = choisie));

  const raccourcis = (Object.keys(COMMANDES) as CommandeMenu[]).flatMap((c) => {
    const { nom, raccourci } = COMMANDES[c];
    return raccourci === null ? [] : [{ nom, touches: enSymboles(raccourci) }];
  });
  const touches = [...T.raccourcis.touches, ...REGLAGES_GRILLE.touches];
  const embarques = lireTiers(tiers);
  const version = $derived(paquet.version === '0.0.0' ? T.apropos.travail : T.apropos.version(paquet.version));
  const moteur = $derived(
    magasin.moteur.etat === 'pret' ? T.apropos.moteur(magasin.moteur.version) : T.apropos.sansMoteur,
  );
</script>

<Feuille etiquette={T.titre} largeur={820} hauteur={640} marge="18px 20px 20px" ecart={14}>
  <header>
    <h2>{T.titre}</h2>
    <Segments
      neutre
      hauteur={34}
      corps={13}
      etiquette={T.titre}
      noms={montres.map((rang) => NOMS[rang] ?? '')}
      choisi={montres.indexOf(choisie)}
      choisir={(rang) => (choisie = montres[rang] ?? 0)}
    />
    <span class="souple"></span>
    <BoutonNu icone="croix" etiquette={T.fermer} cote={30} ton="second" onclick={() => lieux.fermer()} />
  </header>

  <div class="corps" data-page={page}>
    {#if page === 'son'}
      <Son />
    {:else if page === 'claviers'}
      <Claviers />
    {:else if page === 'plugins'}
      <Plugins />
    {:else if page === 'ipad'}
      <Ipad />
    {:else if page === 'raccourcis'}
      <div class="colonnes">
        <section>
          <Cap>{T.raccourcis.commandes}</Cap>
          <dl>
            {#each raccourcis as r (r.nom)}
              <dt><Touche>{r.touches}</Touche></dt>
              <dd>{r.nom}</dd>
            {/each}
          </dl>
        </section>
        <section>
          <Cap>{T.raccourcis.jouer}</Cap>
          <dl class="larges">
            {#each touches as [touche, quoi] (touche)}
              <dt>{touche}</dt>
              <dd>{quoi}</dd>
            {/each}
          </dl>
        </section>
      </div>
    {:else}
      <section class="app">
        <Logo />
        <div>
          <h3>{T.apropos.app}</h3>
          <p>{version} · {moteur}</p>
        </div>
      </section>
      <section>
        <Cap>{T.apropos.licences}</Cap>
        <ul>
          {#each embarques as t (t.quoi)}
            <li><span>{t.quoi}</span><span>{t.version}</span><span>{t.licence}</span></li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
</Feuille>

<style>
  header {
    display: flex;
    flex: none;
    align-items: center;
    gap: 18px;
  }
  h2,
  h3,
  p {
    margin: 0;
  }
  h2 {
    font-size: 20px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .souple {
    flex: 1;
  }
  .corps {
    display: flex;
    flex: 1;
    min-height: 0;
    flex-direction: column;
    gap: 10px;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--eteint) transparent;
  }
  .colonnes {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  section {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .colonnes section {
    flex: 1 1 0;
    min-width: 0;
  }
  dl {
    display: grid;
    grid-template-columns: 62px 1fr;
    align-items: center;
    gap: 6px 10px;
    margin: 0;
    font-size: 13px;
  }
  dl.larges {
    grid-template-columns: 1fr;
    gap: 1px;
  }
  dt {
    font-weight: 620;
    color: var(--texte);
  }
  dd {
    margin: 0;
    color: var(--legende);
  }
  .larges dd {
    margin-bottom: 9px;
  }
  .app {
    flex-direction: row;
    align-items: center;
    gap: 14px;
  }
  h3 {
    font-size: 17px;
    font-weight: 700;
    color: var(--blanc);
  }
  p {
    font-size: 13px;
    color: var(--legende);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
  }
  li {
    display: grid;
    grid-template-columns: 1fr 80px 300px;
    gap: 12px;
    padding: 7px 0;
    color: var(--texte);
  }
  li + li {
    border-top: 1px solid var(--filet);
  }
  li span + span {
    color: var(--legende);
  }
</style>
