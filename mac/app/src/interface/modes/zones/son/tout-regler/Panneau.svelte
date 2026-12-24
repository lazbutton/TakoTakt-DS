<script lang="ts">
  // À droite du rouleau : le pas choisi (ou les pas : ils bougent tous d'autant), ce qu'il verrouille, le motif. Chaque
  // part montre autant de rangées que la fenêtre en laisse ; la flèche de son titre tourne la page. Sur la planche,
  // rien n'est caché : la première page est la sienne.
  import { ecrireEnLigne, reglage, type IdReglage } from '../../../../../gen/registre';
  import { auMorceau } from '../../../../../modele';
  import { Bouton, BoutonNu, Cap, enTeinte, Glissiere, Segments } from '../../../../composants/grille';
  import { SENS } from '../../../../ecrans/pas/partition';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { ROULEAU } from '../../../../textes/composer-complet';
  import type { CourtCommun } from './editeur';
  import MenuVerrous from './MenuVerrous.svelte';
  import { rouleau } from './rouleau.svelte';

  let { hauteur }: { hauteur: number } = $props();

  const T = ROULEAU;
  /** Ce que prennent les titres, les filets et les verrous ; une rangée ; à 1440 × 900 : six et quatre. */
  const AUTOUR = 144;
  const RANGEE = 25.4;
  const LARGE = 190;
  const ETROIT = 138;

  const e = $derived(rouleau.e);
  const q = $derived(rouleau.pas.partition);
  const tranche = $derived(atelier.piste);

  // Les rangées de chaque part, dans l'ordre où elles servent
  type Rangee =
    | 'force'
    | 'duree'
    | 'chance'
    | 'repeter'
    | 'elan'
    | 'decalage'
    | 'hauteur'
    | 'glisse'
    | 'longueur'
    | 'unPas'
    | 'swing'
    | 'humain'
    | 'joue'
    | 'sens'
    | 'etendue'
    | 'suit'
    | 'transposer'
    | 'auPas';
  const duPas = $derived<Rangee[]>(
    e.futs
      ? ['force', 'chance', 'repeter', 'elan', 'decalage']
      : [
          'force',
          'duree',
          'chance',
          'repeter',
          'elan',
          'decalage',
          ...(q.hauteur === 'accord' ? [] : (['hauteur'] as const)),
          'glisse',
        ],
  );
  const duMotif = $derived.by((): Rangee[] => {
    if (e.futs) return ['longueur', 'unPas', 'swing', 'humain', 'auPas'];
    const fin: Rangee[] = ['joue', 'suit', 'transposer', 'auPas'];
    if (q.sens < SENS.accord) return ['sens', 'etendue', 'longueur', 'unPas', 'swing', 'humain', ...fin];
    if (q.sens === SENS.accord) return ['etendue', 'longueur', 'unPas', 'swing', 'humain', ...fin];
    return ['longueur', 'unPas', 'swing', 'humain', 'etendue', ...fin];
  });

  const place = $derived(Math.max(Math.floor((hauteur - AUTOUR) / RANGEE), 4));
  const placeDuPas = $derived(Math.min(place - Math.max(Math.floor(place * 0.4), 2), duPas.length));
  const placeDuMotif = $derived(place - placeDuPas);
  let pages = $state({ pas: 0, motif: 0 });
  /** La page montrée : la dernière est pleine, elle reprend des rangées de celle d'avant s'il le faut. */
  function page(l: readonly Rangee[], n: number, laquelle: number): Rangee[] {
    const debut = (laquelle % Math.max(Math.ceil(l.length / n), 1)) * n;
    const de = Math.max(Math.min(debut, l.length - n), 0);
    return l.slice(de, de + n);
  }
  const rangeesDuPas = $derived(page(duPas, placeDuPas, pages.pas));
  const rangeesDuMotif = $derived(page(duMotif, placeDuMotif, pages.motif));

  // Le pas
  const v = (id: IdReglage): number => e.valeur(id);
  const ecrit = (id: IdReglage, valeur = v(id)): string => ecrireEnLigne(reglage(id), valeur);
  /** Au-delà, le titre n'a plus la place de les nommer. */
  const NOMMEES = 12;
  const quoi = $derived.by(() => {
    const noms = e.choisis
      .slice(0, NOMMEES)
      .map((id) => e.nom(id))
      .filter((n) => n !== '');
    return noms.length === 0 ? T.pas.vide : [...new Set(noms)].join(', ');
  });
  const liee = $derived(
    !e.futs && v('pas.glisse') !== 0 && atelier.valeur({ tranche, rang: 0, id: 'melange.glisse' }) === 0,
  );

  /** Des valeurs rondes ; celle qu'on a, si elle n'y est pas, prend la place de la plus proche au-dessus. */
  function rondes(l: readonly number[], valeur: number): number[] {
    if (l.includes(valeur)) return [...l];
    const i = l.findIndex((x) => x > valeur);
    return l.map((x, k) => (k === (i < 0 ? l.length - 1 : i) ? valeur : x));
  }
  const durees = $derived(rondes([1, 2, 3, 4, 6, 8], e.futs ? 1 : v('pas.duree')));

  // Le motif
  /** Ce que joue la piste : l'accord note à note, l'accord entier, des notes. */
  const FACONS = [SENS.monte, SENS.accord, SENS.joue] as const;
  const m = (id: IdReglage): number => atelier.valeur({ tranche, rang: 0, id });
  const reglerMotif = (id: IdReglage, valeur: number, geste?: number): void =>
    atelier.regler({ tranche, rang: 0, id }, valeur, geste);
  const longueurs = $derived(rondes([16, 32, 64], m('motif.longueur')));
  const DIVISION = reglage('motif.division');
  const divisions = $derived(rondes([1, 2, 3, 4], m('motif.division')));
  /** Au minimum, le motif suit le swing du morceau : c'est lui qu'on montre. */
  const suitLeMorceau = $derived(m('motif.swing') <= reglage('motif.swing').min);
  const swing = $derived(suitLeMorceau ? atelier.valeur(auMorceau('morceau.swing')) : m('motif.swing'));

  // Les verrous
  let menu = $state<HTMLElement | null>(null);
  /** Sur la réglette d'un verrou, Suppr et Option-clic le libèrent : il n'y a pas de valeur par défaut à rendre. */
  function liberer(ev: KeyboardEvent | PointerEvent, voie: number): void {
    const c = e.cibles[voie];
    if (c === null || c === undefined || ev.target instanceof HTMLInputElement) return;
    if (ev instanceof KeyboardEvent ? !['Delete', 'Backspace'].includes(ev.key) || ev.metaKey : !ev.altKey) return;
    ev.preventDefault();
    ev.stopPropagation();
    e.liberer([c]);
  }
</script>

{#snippet ligne(nom: string, valeur: string, titre: string | undefined, quoi: import('svelte').Snippet)}
  <div class="ligne" title={titre}>
    <span class="nom">{nom}</span>
    {@render quoi()}
    <span class="ressort"></span>
    {#if valeur !== ''}<span class="valeur">{valeur}</span>{/if}
  </div>
{/snippet}

{#snippet reglette(nom: string, court: CourtCommun, centre = false)}
  {const id = $derived(e.id(court))}
  {#snippet dedans()}
    <Glissiere {id} valeur={v(id)} changer={(x, g) => e.regler(id, x, g)} largeur={ETROIT} {centre} />
  {/snippet}
  {@render ligne(nom, ecrit(id), undefined, dedans)}
{/snippet}

{#snippet choix(nom: string, noms: readonly string[], choisi: number, choisir: (i: number) => void, corps = 12)}
  {#snippet dedans()}
    <Segments etiquette={nom} {noms} {choisi} {choisir} {corps} hauteur={26} largeur={LARGE} />
  {/snippet}
  {@render ligne(nom, '', undefined, dedans)}
{/snippet}

{#snippet reglageDuMotif(nom: string, id: IdReglage, valeur: number, titre?: string)}
  {#snippet dedans()}
    <Glissiere
      {id}
      {valeur}
      changer={(x, g) => reglerMotif(id, x, g)}
      largeur={ETROIT}
      centre={reglage(id).centre !== null}
    />
  {/snippet}
  {@render ligne(nom, ecrit(id, valeur), titre, dedans)}
{/snippet}

{#snippet rangee(r: Rangee)}
  {#if r === 'force'}
    {@render reglette(T.pas.force, 'velocite')}
  {:else if r === 'duree'}
    {@render choix(T.pas.duree, durees.map(String), durees.indexOf(v('pas.duree')), (i) =>
      e.regler('pas.duree', durees[i] ?? 1),
    )}
  {:else if r === 'chance'}
    {@render reglette(T.pas.chance, 'chance')}
  {:else if r === 'repeter'}
    {const id = $derived(e.id('roulement'))}
    {@render choix(
      T.pas.repeter,
      [1, 2, 3, 4].map((n) => ecrit(id, n)),
      v(id) - 1,
      (i) => e.regler(id, i + 1),
    )}
  {:else if r === 'elan'}
    {@render reglette(T.pas.elan, 'elan', true)}
  {:else if r === 'decalage'}
    {@render reglette(T.pas.decalage, 'decalage', true)}
  {:else if r === 'hauteur'}
    {#if q.hauteur === 'degre'}
      {@render choix(T.pas.degre, reglage('pas.degre').choix, v('pas.degre'), (i) => e.regler('pas.degre', i))}
    {:else}
      {#snippet note()}
        <Glissiere
          id="pas.note"
          valeur={v('pas.note')}
          changer={(x, g) => e.regler('pas.note', x, g)}
          largeur={ETROIT}
        />
      {/snippet}
      {@render ligne(T.pas.note, ecrit('pas.note'), undefined, note)}
    {/if}
  {:else if r === 'glisse'}
    {#snippet glisse()}
      <Segments
        etiquette={T.pas.glisse}
        noms={[T.pas.non, T.pas.oui]}
        choisi={v('pas.glisse')}
        choisir={(i) => e.regler('pas.glisse', i)}
        hauteur={26}
        largeur={ETROIT}
      />
    {/snippet}
    {@render ligne(T.pas.glisse, '', liee ? T.pas.liee : undefined, glisse)}
  {:else if r === 'longueur'}
    {#snippet longueur()}
      <Segments
        etiquette={T.motif.longueur}
        noms={longueurs.map(String)}
        choisi={longueurs.indexOf(m('motif.longueur'))}
        choisir={(i) => reglerMotif('motif.longueur', longueurs[i] ?? 16)}
        hauteur={26}
        largeur={ETROIT}
      />
    {/snippet}
    {@render ligne(T.motif.longueur, T.motif.pas, undefined, longueur)}
  {:else if r === 'unPas'}
    {@render choix(
      T.motif.unPas,
      divisions.map((d) => DIVISION.choix[d] ?? ''),
      divisions.indexOf(m('motif.division')),
      (i) => reglerMotif('motif.division', divisions[i] ?? 3),
      11,
    )}
  {:else if r === 'swing'}
    {@render reglageDuMotif(T.motif.swing, 'motif.swing', swing, suitLeMorceau ? T.motif.swingDuMorceau : undefined)}
  {:else if r === 'humain'}
    {@render reglageDuMotif(T.motif.humain, 'motif.humain', m('motif.humain'))}
  {:else if r === 'sens'}
    {@render choix(T.motif.sens, T.motif.lesSens, m('motif.sens'), (i) => reglerMotif('motif.sens', i), 11)}
  {:else if r === 'joue'}
    <!-- Au registre, c'est le même réglage que le sens : ses deux derniers choix ne sont pas des arpèges. -->
    {@render choix(
      T.motif.joue,
      T.motif.facons,
      FACONS.findLastIndex((s) => q.sens >= s),
      (i) => reglerMotif('motif.sens', FACONS[i] ?? SENS.monte),
    )}
  {:else if r === 'etendue'}
    {#if q.sens < SENS.accord}
      {@render choix(T.motif.octaves, ['1', '2', '3', '4'], m('motif.octaves') - 1, (i) =>
        reglerMotif('motif.octaves', i + 1),
      )}
    {:else if q.sens === SENS.accord}
      {@render reglageDuMotif(T.motif.egrener, 'motif.egrenage', m('motif.egrenage'))}
    {:else}
      {@render reglageDuMotif(T.motif.octave, 'motif.octave', m('motif.octave'))}
    {/if}
  {:else if r === 'suit'}
    {@render choix(T.motif.suit, T.motif.lesSuit, m('motif.suit'), (i) => reglerMotif('motif.suit', i))}
  {:else if r === 'transposer'}
    {@render reglageDuMotif(T.motif.transposer, 'motif.transposition', m('motif.transposition'))}
  {:else}
    {@render reglageDuMotif(T.motif.auPas, 'motif.longueur', m('motif.longueur'))}
  {/if}
{/snippet}

<div class="panneau" style:height="{hauteur}px">
  <div class="titre">
    <Cap>{T.pas.combien(e.choisis.length)}</Cap>
    {#if duPas.length > placeDuPas}
      <span class="suite">
        <BoutonNu icone="droite" cote={18} taille={11} etiquette={T.pas.suite} onclick={() => pages.pas++} />
      </span>
    {/if}
    <span class="ressort"></span>
    <span class="quoi">{quoi}</span>
    {#if e.choisis.length === 1}<span class="ou">{e.place(e.ici)}</span>{/if}
  </div>
  <div class="ecart trois"></div>
  {#each rangeesDuPas as r (r)}{@render rangee(r)}{/each}
  <div class="filet"></div>

  <div class="titre" title={e.coteDs ? T.verrous.coteDs : undefined}>
    <Cap ton="citron">{T.verrous.titre(e.choisis.length)}</Cap>
    <span class="ressort"></span>
    <Bouton
      icone="cadenas"
      hauteur={22}
      corps={11}
      aria-haspopup="listbox"
      onclick={(ev: MouseEvent & { currentTarget: HTMLElement }) => (menu = ev.currentTarget)}
    >
      {T.verrous.verrouiller}
    </Bouton>
  </div>
  <div class="ecart"></div>
  {#each e.cibles as c, i (i)}
    {#if c}
      {const etat = $derived(e.valeurDe(c))}
      <div
        class={['ligne', 'verrou', { libre: !etat.verrouille }]}
        role="presentation"
        title={etat.verrouille ? T.verrous.tenu : T.verrous.libre}
        style={enTeinte('citron')}
        onkeydowncapture={(ev) => liberer(ev, i)}
        onpointerdowncapture={(ev) => liberer(ev, i)}
      >
        <button
          type="button"
          class={['nom', { ici: i === e.tenue }]}
          aria-label={T.verrous.montrer(c.nom)}
          aria-pressed={i === e.tenue}
          onclick={() => e.tenir(i)}
        >
          {c.nom}
        </button>
        <Glissiere
          id={c.r.id as IdReglage}
          valeur={etat.valeur}
          changer={(x, g) => e.verrouillerA(c, x, g)}
          prendre={() => e.tenir(i)}
          largeur={ETROIT}
          centre={c.r.centre !== null}
        />
        <span class="ressort"></span>
        <span class="valeur">{ecrireEnLigne(c.r, etat.valeur)}</span>
      </div>
    {/if}
  {/each}
  <div class="filet"></div>

  <div class="titre">
    <Cap>{T.motif.titre}</Cap>
    {#if duMotif.length > placeDuMotif}
      <span class="suite">
        <BoutonNu icone="droite" cote={18} taille={11} etiquette={T.motif.suite} onclick={() => pages.motif++} />
      </span>
    {/if}
  </div>
  <div class="ecart"></div>
  {#each rangeesDuMotif as r (r)}{@render rangee(r)}{/each}
</div>

{#if menu}
  {const ancre = $derived(menu)}
  <MenuVerrous
    {e}
    etiquette={T.verrous.verrouiller}
    {ancre}
    choisie={e.cibles[e.tenue]?.texte ?? ''}
    choisir={(c) => e.verrouiller(c)}
    libere
    fermer={(rendre) => {
      const appelant = ancre;
      menu = null;
      if (rendre) appelant.focus();
    }}
  />
{/if}

<style>
  .panneau {
    width: 288px;
    flex: none;
    box-sizing: border-box;
    padding: 10px 14px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    background: var(--panneau);
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  /* La flèche ne pèse pas sur la hauteur du titre. */
  .suite {
    height: 14px;
    margin: 0 -4px;
    display: flex;
    align-items: center;
  }
  .quoi {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
    color: var(--blanc);
  }
  .ou {
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
  }
  .ecart {
    height: 2px;
  }
  .trois {
    height: 3px;
  }
  .filet {
    height: 1px;
    margin: 6px 0 5px;
    background: var(--filet);
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 26px;
  }
  .nom {
    width: 64px;
    flex: none;
    overflow: hidden;
    text-align: left;
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
  button.nom {
    height: 22px;
    border-radius: 5px;
  }
  button.nom:hover {
    color: var(--texte);
  }
  .valeur {
    font-size: 12px;
    font-weight: 620;
    white-space: nowrap;
    color: var(--texte);
  }
  .libre :global(.glissiere),
  .libre .valeur {
    opacity: 0.45;
  }
</style>
