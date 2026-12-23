<script lang="ts">
  // L'horloge du morceau (la sienne ou celle qu'on reçoit, et si elle part), les claviers MIDI, les boutons qui mènent
  // les macros. Ce qu'on choisit est à l'app (atelier.claviers), sauf l'horloge, qui est au morceau et s'annule. Ce que
  // la page décide sans écran est celui de l'ancienne : ecrans/reglages/claviers.ts.
  import type { EntreeMidi } from '../../../gen/protocole';
  import { NOMBRES } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import { Bouton, BoutonNu, Cap, Icone, Menu, nouveauGeste, Segments } from '../../composants/grille';
  import { DESTINATIONS, destination, distincts, manque } from '../../ecrans/reglages/claviers';
  import { atelier } from '../../etat/atelier.svelte';
  import { CLAVIERS } from '../../textes/claviers';
  import { REGLAGES_GRILLE } from '../../textes/reglages-grille';
  import Bascule from '../manettes/Bascule.svelte';
  import Liste from './Liste.svelte';

  const T = CLAVIERS.page;
  const H = REGLAGES_GRILLE.horloge;
  const c = atelier.claviers;

  // L'horloge
  const HORLOGE = auMorceau('morceau.horloge');
  const ENVOI = auMorceau('morceau.envoi_horloge');
  const externe = $derived(atelier.valeur(HORLOGE) !== 0);
  const envoie = $derived(atelier.valeur(ENVOI) !== 0);
  const dit = $derived.by(() => {
    if (!externe) return H.interne;
    const etat = c.horloge?.etat ?? 0;
    const tempo = c.horloge?.tempo ?? 0;
    return etat === 0 ? H.aucune : etat === 1 ? H.recue(tempo) : H.suivie(tempo);
  });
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
    const port = sorties[rang - 1];
    if (rang === 0) c.choisirSortie('');
    else if (port !== undefined) c.choisirSortie(port.id);
  }

  // Les claviers
  const entrees = $derived.by(() => {
    const l = c.ports?.entrees ?? [];
    const noms = distincts(l.map((e) => e.nom));
    return l.map((e, i) => ({ e, nom: noms[i] ?? e.nom }));
  });
  let menu = $state.raw<{ e: EntreeMidi; nom: string; ancre: HTMLElement } | null>(null);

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

<section data-horloge>
  <Cap>{H.titre}</Cap>
  <div class="rangee">
    <span class="nom">{H.qui}</span>
    <span class="dit" role="status">{dit}</span>
    <Segments
      neutre
      etiquette={H.qui}
      noms={H.noms}
      choisi={externe ? 1 : 0}
      choisir={(v) => atelier.regler(HORLOGE, v, nouveauGeste())}
    />
  </div>
  <div class="rangee">
    <span class="nom">{T.envoiDuMorceau}</span>
    <span class="dit" role="status">{manque(envoie, c.sortie)}</span>
    <Segments
      neutre
      etiquette={T.envoiDuMorceau}
      noms={T.nonOui}
      choisi={envoie ? 1 : 0}
      choisir={(v) => atelier.regler(ENVOI, v, nouveauGeste())}
    />
  </div>
  {#if c.ports !== null}
    <span class="sous">{T.versOu}</span>
    <Liste etiquette={T.versOu} {lignes} {choisie} choisir={choisirPort} />
  {/if}
</section>

<section>
  <Cap>{T.titre}</Cap>
  {#if c.ports === null}
    <p>{T.sansMoteur}</p>
  {:else if entrees.length === 0}
    <p>{T.aucun}</p>
  {:else}
    <ul aria-label={T.titre}>
      {#each entrees as { e, nom } (e.id)}
        <li class={{ muet: e.active === 0 }}>
          <span class="nom clavier">
            {nom}{#if e.reseau !== 0}<span class="reseau">{T.reseau}</span>{/if}
          </span>
          <Bouton
            hauteur={28}
            corps={12}
            etiquette={T.joue(nom)}
            aria-haspopup="listbox"
            disabled={e.active === 0}
            onclick={(x) => (menu = { e, nom, ancre: x.currentTarget })}
          >
            {DESTINATIONS[destination(e.vers)]?.nom}<Icone nom="bas" taille={13} />
          </Bouton>
          <Bouton
            hauteur={28}
            corps={12}
            etiquette={T.mener(nom)}
            enfonce={e.active !== 0 && e.horloge !== 0}
            disabled={e.active === 0}
            onclick={() => c.regler(e, { horloge: e.horloge === 0 })}
          >
            {T.mene}
          </Bouton>
          <Bascule etiquette={T.ecouter(nom)} mis={e.active !== 0} basculer={(active) => c.regler(e, { active })} />
        </li>
      {/each}
    </ul>
    <p>{H.peutMener}</p>
  {/if}
</section>

<section>
  <Cap>{T.macros}</Cap>
  <div class="macros" role="group" aria-label={T.macros}>
    {#each macros as m (m.rang)}
      <div class={['macro', { attend: m.attend }]}>
        <span class="numero">{m.rang + 1}</span>
        <span class="appris">{m.attend ? T.tourne : (m.dit ?? T.rien)}</span>
        {#if m.dit !== null && !m.attend}
          <BoutonNu
            icone="croix"
            cote={24}
            taille={12}
            etiquette={T.oublier(m.rang + 1)}
            onclick={() => c.delier(m.rang)}
          />
        {/if}
        <Bouton
          hauteur={26}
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
    flex: none;
    flex-direction: column;
    gap: 8px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .rangee {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .nom {
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
  }
  .dit {
    flex: 1;
    min-width: 0;
    text-align: right;
  }
  .dit,
  .sous,
  p {
    margin: 0;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }
  li + li {
    border-top: 1px solid var(--filet);
  }
  .clavier {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .muet .clavier {
    color: var(--discret);
  }
  .reseau {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .macros {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 24px;
  }
  .macro {
    display: flex;
    min-width: 0;
    height: 30px;
    align-items: center;
    gap: 8px;
  }
  .numero {
    width: 12px;
    font-size: 13px;
    font-weight: 650;
    color: var(--citron);
  }
  .appris {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12.5px;
    color: var(--legende);
  }
  .attend .appris {
    color: var(--citron);
  }
</style>
