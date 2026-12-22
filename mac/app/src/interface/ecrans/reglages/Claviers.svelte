<script lang="ts">
  // La page Claviers des réglages : ce que joue chaque clavier branché, où part l'horloge du morceau, et les
  // boutons qui mènent les macros. Ce qu'on choisit est à l'app (atelier.claviers), sauf l'envoi, qui est au morceau.
  import { NOMBRES } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import type { EntreeMidi } from '../../../gen/protocole';
  import { Bouton, BoutonNu, Choix, Icone, Liste, Menu, nouveauGeste, Titre } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { CLAVIERS } from '../../textes/claviers';
  import { DESTINATIONS, destination, distincts, manque } from './claviers';

  const T = CLAVIERS.page;
  const c = atelier.claviers;
  const entrees = $derived.by(() => {
    const l = c.ports?.entrees ?? [];
    const noms = distincts(l.map((e) => e.nom));
    return l.map((e, i) => ({ e, nom: noms[i] ?? e.nom }));
  });
  let menu = $state.raw<{ e: EntreeMidi; nom: string; ancre: HTMLElement } | null>(null);

  // L'horloge du morceau
  const ENVOI = auMorceau('morceau.envoi_horloge');
  const envoie = $derived(atelier.valeur(ENVOI) !== 0);
  const sorties = $derived(c.ports?.sorties ?? []);
  const absent = $derived(c.sortie !== '' && !sorties.some((x) => x.id === c.sortie));
  const lignes = $derived([
    { nom: T.nullePart },
    ...distincts(sorties.map((x) => x.nom)).map((nom) => ({ nom })),
    ...(absent ? [{ nom: T.debranche }] : []),
  ]);
  const choisie = $derived(
    c.sortie === '' ? 0 : absent ? lignes.length - 1 : 1 + sorties.findIndex((x) => x.id === c.sortie),
  );
  function choisirPort(rang: number): void {
    if (rang === 0) c.choisirSortie('');
    else if (sorties[rang - 1] !== undefined) c.choisirSortie(sorties[rang - 1]?.id ?? '');
  }

  // Les boutons
  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => {
      const lien = c.lienDe(rang);
      const nom = entrees.find((x) => x.e.id === lien?.entree)?.nom ?? T.inconnu;
      return { rang, dit: lien === undefined ? null : T.bouton(lien.numero, nom), attend: c.apprend === rang };
    }),
  );
  // Fermer la page, c'est renoncer à apprendre.
  $effect(() => () => c.apprendre(null));
</script>

<section>
  <Titre>{T.titre}</Titre>
  {#if c.ports === null}
    <p class="discret">{T.sansMoteur}</p>
  {:else if entrees.length === 0}
    <p class="discret">{T.aucun}</p>
  {:else}
    <ul aria-label={T.titre}>
      {#each entrees as { e, nom } (e.id)}
        <li class={{ muet: e.active === 0 }}>
          <span class="nom">
            {nom}{#if e.reseau !== 0}<span class="reseau">{T.reseau}</span>{/if}
          </span>
          <Bouton
            etiquette={T.joue(nom)}
            aria-haspopup="listbox"
            disabled={e.active === 0}
            onclick={(x) => (menu = { e, nom, ancre: x.currentTarget })}
          >
            {DESTINATIONS[destination(e.vers)]?.nom}<Icone nom="bas" taille={13} />
          </Bouton>
          <Bouton
            etiquette={T.mener(nom)}
            enfonce={e.horloge !== 0}
            disabled={e.active === 0}
            onclick={() => c.regler(e, { horloge: e.horloge === 0 })}
          >
            {T.mene}
          </Bouton>
          <Bouton
            etiquette={T.ecouter(nom)}
            enfonce={e.active !== 0}
            onclick={() => c.regler(e, { active: e.active === 0 })}
          >
            {T.ecoute}
          </Bouton>
        </li>
      {/each}
    </ul>
    <p class="discret">{T.suivre}</p>
  {/if}
</section>

<section>
  <Titre>{T.envoi}</Titre>
  <div class="envoi">
    <span>{T.envoiDuMorceau}</span>
    <Choix
      etiquette={T.envoiDuMorceau}
      noms={T.nonOui}
      choisi={envoie ? 1 : 0}
      choisir={(v) => atelier.regler(ENVOI, v, nouveauGeste())}
    />
  </div>
  {#if c.ports !== null}
    <Liste etiquette={T.versOu} {lignes} {choisie} choisir={choisirPort} />
  {/if}
  <p class="discret" role="status">{manque(envoie, c.sortie)}</p>
</section>

<section>
  <Titre>{T.macros}</Titre>
  <div class="macros" role="group" aria-label={T.macros}>
    {#each macros as m (m.rang)}
      <div class={['macro', { attend: m.attend }]}>
        <span class="numero">{m.rang + 1}</span>
        <span class="dit">{m.attend ? T.tourne : (m.dit ?? T.rien)}</span>
        {#if m.dit !== null && !m.attend}
          <BoutonNu icone="croix" taille={13} etiquette={T.oublier(m.rang + 1)} onclick={() => c.delier(m.rang)} />
        {/if}
        <Bouton
          hauteur={24}
          corps={12}
          etiquette={T.apprendreLa(m.rang + 1)}
          enfonce={m.attend}
          disabled={entrees.length === 0}
          onclick={() => c.apprendre(m.attend ? null : m.rang)}
        >
          {T.apprendre}
        </Bouton>
      </div>
    {/each}
  </div>
</section>

{#if menu}
  {const m = $derived(menu)}
  <Menu
    etiquette={T.joue(m.nom)}
    options={DESTINATIONS.map((d) => d.nom)}
    choisi={destination(m.e.vers)}
    traits={[2]}
    ancre={m.ancre}
    choisir={(i) => c.regler(m.e, { vers: DESTINATIONS[i]?.vers ?? m.e.vers })}
    fermer={(rendre) => {
      const { ancre } = m;
      menu = null;
      if (rendre) ancre.focus();
    }}
  />
{/if}

<style>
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
  }
  .discret {
    min-height: 15px;
    color: var(--legende);
    font-size: 12px;
  }
  ul {
    align-self: stretch;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid var(--filet);
  }
  .nom {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 600;
  }
  .muet .nom {
    color: var(--legende);
  }
  .reseau {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .envoi {
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
  }
  .macros {
    align-self: stretch;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 20px;
  }
  .macro {
    min-width: 0;
    height: 30px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }
  .numero {
    width: 12px;
    font-weight: 650;
    color: var(--citron);
  }
  .dit {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--legende);
  }
  .attend .dit {
    color: var(--citron);
  }
</style>
