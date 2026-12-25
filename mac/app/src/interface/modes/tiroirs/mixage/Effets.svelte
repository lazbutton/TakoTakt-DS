<script lang="ts">
  // La chaîne d'effets d'une tranche (effet2() d'outils/maquettes_compo.py) : ses effets en pastilles, et de quoi en
  // poser un autre. Les gestes sont ceux de la chaîne de Mixer (modes/tiroirs/mixage/pieces/Chaine.svelte), sur les mêmes fonctions
  // (chaine.ts) : un clic ouvre couper, monter, descendre, retirer ; au clavier, Suppr retire, Option ↑ ↓ déplace.
  // « Ouvrir dans Sculpter » mène ici au son en grand. En tête de ce qu'on peut poser, « Your plugins… » (S223) mène à ceux
  // du Mac (ListeDePlugins.svelte) ; un plugin posé est un effet comme un autre, avec « Open » pour sa fenêtre.
  import type { Effet } from '../../../../modele';
  import { Icone, Menu, Voyant } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { echoDs, nomDuRetour } from '../../../etat/vues';
  import ListeDePlugins from './ListeDePlugins.svelte';
  import { bibliotheque, busDe, mouille, nomDEffet, placeLibre, posees, voisin } from './pieces/chaine';
  import { sculpter } from '../son/sculpter/etat.svelte';
  import { COMPO_MIXAGE } from '../../../textes/compo-mixage';
  import { MIXER } from '../../../textes/mixer';
  import { SIMPLE_PLUGINS } from '../../../textes/simple-plugins';
  import { pose } from '../../zones/grille/pose.svelte';

  interface Props {
    tranche: number;
    nom: string;
    /** La teinte des voyants ; éteinte : la tranche ne s'entend pas. */
    eteinte?: boolean;
    /** Un retour ou le général : des pastilles resserrées, et le « + » au survol quand la chaîne n'est pas vide. */
    bus?: boolean;
    /** Les lignes que la chaîne peut prendre ; au-delà, ses derniers effets se rangent derrière « +2 ». */
    lignes?: number | undefined;
    /** La hauteur qu'elle garde, même plus courte : les tranches d'à côté restent alignées. */
    reserve?: number | undefined;
  }
  let { tranche, nom, eteinte = false, bus = false, lignes, reserve }: Props = $props();

  const T = MIXER.chaine;
  const R = MIXER.ronds;
  const GENERAL = 7;
  /** Les deux retours : ce que leur effet principal dit de lui (un temps, un lieu) est plus utile que son nom. */
  const RETOURS: Readonly<Record<number, { sorte: string; rang: 0 | 1 }>> = {
    5: { sorte: 'echo', rang: 0 },
    6: { sorte: 'reverbe', rang: 1 },
  };
  const LIB = bibliotheque();
  /** « Your plugins… », puis les effets de l'app, famille par famille. */
  const A_POSER = { noms: [SIMPLE_PLUGINS.lesTiens, ...LIB.noms], traits: [1, ...LIB.traits.map((i) => i + 1)] };
  // La chaîne n'est redite que si elle change : une note posée ne la relit pas (pose).
  const AUCUN: readonly (Effet | null)[] = [];
  const chaine = pose(() => busDe(atelier.projet, tranche)?.effets ?? AUCUN);
  const effets = $derived(chaine.v);
  const liste = $derived(posees(effets));
  const libre = $derived(placeLibre(effets));
  /** Rien ne défile ni ne se cache à moitié : ce qui ne tient pas est dans le menu de « +2 ». */
  const enTete = $derived(tranche === GENERAL ? 1 : 0);
  /** Sur un retour ou le général, le « + » (et « +2 ») se pose dans le coin de la tranche : il ne prend pas de ligne. */
  const coin = $derived(bus && (liste.length > 0 || tranche === GENERAL));
  const ligneDuPlus = $derived(coin || libre === null ? 0 : 1);
  const deborde = $derived(enTete + liste.length + ligneDuPlus > (lignes ?? Infinity));
  const montres = $derived(deborde ? liste.slice(0, Math.max((lignes ?? 0) - enTete - (coin ? 0 : 1), 0)) : liste);
  const caches = $derived(liste.slice(montres.length));
  const estAllume = (rang: number): boolean => atelier.valeur({ tranche, rang, id: 'emplacement.actif' }) !== 0;
  /** Les emplacements allumés, d'un seul texte (« 1011 »), redit seulement s'il change. */
  const allumes = pose(() => effets.map((_, rang) => (estAllume(rang) ? '1' : '0')).join(''));
  const allume = (rang: number): boolean => allumes.v[rang] === '1';
  const leLimiteur = pose(
    () => tranche === GENERAL && atelier.valeur({ tranche, rang: 0, id: 'general.limiteur' }) !== 0,
  );
  const limiteur = $derived(leLimiteur.v);

  const nomDe = (rang: number, e: Effet): string => atelier.plugins.nomDe(tranche, rang, e) ?? nomDEffet(e.sorte);
  function dit(rang: number, e: Effet): string {
    const retour = RETOURS[tranche];
    return retour?.sorte === e.sorte ? nomDuRetour(atelier.projet, retour.rang) : nomDe(rang, e);
  }
  /** Où en est le plugin de cette pastille ; undefined : un effet de l'app. */
  const etatDe = (rang: number, e: Effet) => e.plugin && atelier.plugins.etat(tranche, rang, e.plugin.id);

  type Ouvert =
    { quoi: 'effet'; rang: number; ancre: HTMLElement } | { quoi: 'ajouter' | 'suite' | 'plugins'; ancre: HTMLElement };
  let ouvert = $state.raw<Ouvert | null>(null);

  const basculer = (rang: number): void =>
    atelier.regler({ tranche, rang, id: 'emplacement.actif' }, allume(rang) ? 0 : 1);
  const deplacer = (de: number, vers: number): void => atelier.faire({ op: 'deplacer_effet', tranche, de, vers });
  const retirer = (rang: number): void => atelier.faire({ op: 'poser_effet', tranche, emplacement: rang, effet: null });

  function ajouter(sorte: string): void {
    if (libre === null) return;
    const reglages: Record<string, number> = {};
    // Un projet venu de la DS garde le temps de son écho, comme à Mixer.
    const tempsDs = tranche === 5 && sorte === 'echo' ? echoDs(atelier.projet) : null;
    if (tempsDs !== null) reglages['echo.temps_pas'] = tempsDs.temps;
    Object.assign(reglages, mouille(tranche, sorte));
    atelier.faire({ op: 'poser_effet', tranche, emplacement: libre, effet: { sorte, reglages } });
  }
  /** Une ligne d'A_POSER. */
  function choisirAPoser(i: number, ancre: HTMLElement): void {
    // Le menu se ferme après avoir choisi : la liste s'ouvre derrière lui.
    if (i === 0) queueMicrotask(() => (ouvert = { quoi: 'plugins', ancre }));
    else ajouter(LIB.sortes[i - 1] ?? '');
  }

  /** Les effets d'une piste se règlent au son en grand ; les retours et le général n'y sont pas. */
  function ouvrirDansSculpter(): void {
    lieux.choisirPiste(tranche);
    modes.ouvrirTiroir('son');
    sculpter.aller('effets');
  }

  function actions(rang: number): { nom: string; faire: () => void }[] {
    const haut = voisin(effets, rang, -1);
    const bas = voisin(effets, rang, 1);
    const e = effets[rang] ?? null;
    const l: { nom: string; faire: () => void }[] = [
      ...(e !== null && etatDe(rang, e) === 'la'
        ? [{ nom: SIMPLE_PLUGINS.ouvrir, faire: () => atelier.plugins.ouvrir(tranche, rang) }]
        : []),
      { nom: allume(rang) ? T.couper : T.allumer, faire: () => basculer(rang) },
    ];
    if (haut !== null) l.push({ nom: T.monter, faire: () => deplacer(rang, haut) });
    if (bas !== null) l.push({ nom: T.descendre, faire: () => deplacer(rang, bas) });
    l.push({ nom: T.retirer, faire: () => retirer(rang) });
    if (!bus) l.push({ nom: T.ouvrir, faire: ouvrirDansSculpter });
    return l;
  }

  /** Derrière « +2 » : les effets qui n'ont pas tenu, et de quoi en poser un de plus. */
  const suite = $derived([...caches.map((x) => dit(x.rang, x.effet)), ...(libre === null ? [] : [T.ajouter(nom)])]);
  function ouvrirDeLaSuite(i: number, ancre: HTMLElement): void {
    const x = caches[i];
    // Le menu se ferme après avoir choisi : le suivant s'ouvre derrière lui.
    queueMicrotask(
      () => (ouvert = x === undefined ? { quoi: 'ajouter', ancre } : { quoi: 'effet', rang: x.rang, ancre }),
    );
  }

  function touche(e: KeyboardEvent, rang: number): void {
    if (e.metaKey || e.ctrlKey) return;
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const v = voisin(effets, rang, e.key === 'ArrowUp' ? -1 : 1);
      if (v !== null) deplacer(rang, v);
    } else if (!e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      retirer(rang);
    }
  }

  function fermer(rendre: boolean): void {
    const ancre = ouvert?.ancre;
    ouvert = null;
    if (rendre) ancre?.focus();
  }
</script>

<div
  class={['chaine', { bus, bornee: lignes !== undefined }]}
  style:height={reserve === undefined ? undefined : `${reserve}px`}
  role="group"
  aria-label={T.liste(nom)}
>
  <div class="liste">
    {#if tranche === GENERAL}
      <button
        type="button"
        class={['effet', { eteint: !limiteur }]}
        aria-label={R.avecNom(R.limiteur, nom)}
        aria-pressed={limiteur}
        title={R.limiteurDit}
        onclick={() => atelier.basculer(GENERAL, 'general.limiteur')}
      >
        <Voyant allume={limiteur} taille={6} teinte="ivoire" /><span>{R.limiteur}</span>
      </button>
    {/if}
    {#each montres as x (x.effet)}
      {const etat = $derived(etatDe(x.rang, x.effet))}
      {const actif = $derived(allume(x.rang) && (etat === undefined || etat === 'la'))}
      <button
        type="button"
        class={['effet', { eteint: !actif }]}
        aria-label={T.nom(nomDe(x.rang, x.effet), nom)}
        aria-haspopup="listbox"
        data-rang={x.rang}
        data-plugin={etat}
        onclick={(e) => (ouvert = { quoi: 'effet', rang: x.rang, ancre: e.currentTarget })}
        onkeydown={(e) => touche(e, x.rang)}
      >
        <Voyant allume={actif} taille={6} teinte={eteinte ? 'eteint' : undefined} /><span>{dit(x.rang, x.effet)}</span>
      </button>
    {/each}
    {#if deborde}
      <button
        type="button"
        class={['ajouter', { coin }]}
        aria-label={COMPO_MIXAGE.suite(caches.length, nom)}
        aria-haspopup="listbox"
        onclick={(e) => (ouvert = { quoi: 'suite', ancre: e.currentTarget })}
      >
        +{caches.length}
      </button>
    {:else if libre !== null}
      <button
        type="button"
        class={['ajouter', { coin, discret: coin }]}
        aria-label={T.ajouter(nom)}
        aria-haspopup="listbox"
        onclick={(e) => (ouvert = { quoi: 'ajouter', ancre: e.currentTarget })}
      >
        <Icone nom="plus" taille={12} />
      </button>
    {/if}
  </div>
</div>

{#if ouvert?.quoi === 'effet'}
  {const rang = $derived(ouvert.rang)}
  {const ancre = $derived(ouvert.ancre)}
  {const l = $derived(actions(rang))}
  {const e = $derived(effets[rang] ?? null)}
  <Menu
    etiquette={T.menu(e === null ? '' : nomDe(rang, e))}
    options={l.map((a) => a.nom)}
    choisi={-1}
    {ancre}
    choisir={(i) => l[i]?.faire()}
    {fermer}
  />
{:else if ouvert?.quoi === 'suite'}
  {const ancre = $derived(ouvert.ancre)}
  <Menu
    etiquette={COMPO_MIXAGE.suite(caches.length, nom)}
    options={suite}
    choisi={-1}
    {ancre}
    choisir={(i) => ouvrirDeLaSuite(i, ancre)}
    {fermer}
  />
{:else if ouvert?.quoi === 'ajouter'}
  {const ancre = $derived(ouvert.ancre)}
  <Menu
    etiquette={T.bibliotheque}
    options={A_POSER.noms}
    choisi={-1}
    traits={A_POSER.traits}
    {ancre}
    choisir={(i) => choisirAPoser(i, ancre)}
    {fermer}
  />
{:else if ouvert?.quoi === 'plugins'}
  {const ancre = $derived(ouvert.ancre)}
  <ListeDePlugins
    {nom}
    {ancre}
    choisir={(t) => {
      if (libre !== null) atelier.plugins.poser(tranche, libre, t);
    }}
    {fermer}
  />
{/if}

<style>
  /* Elle seule se tasse quand la tranche est basse : elle défile alors. */
  .chaine {
    position: relative;
    flex: 0 1 auto;
    min-height: 24px;
    overflow: hidden auto;
    scrollbar-width: none;
    container-type: inline-size;
  }
  /* Bornée, elle prend sa hauteur : ce qui ne tient pas est déjà rangé. */
  .bornee {
    flex: none;
  }
  .liste {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  button {
    box-sizing: border-box;
    height: 24px;
    flex: none;
    display: flex;
    align-items: center;
    border-radius: 7px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: auto;
  }
  .effet {
    gap: 6px;
    padding: 0 8px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--second);
  }
  .effet:hover {
    background: color-mix(in srgb, var(--releve) 55%, var(--ecran));
  }
  .effet span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .eteint {
    color: var(--discret);
  }
  .ajouter {
    justify-content: center;
    border: 1.5px dashed var(--creux);
    color: var(--discret);
  }
  .ajouter:hover {
    border-color: var(--eteint);
    color: var(--texte);
  }
  /* Un retour ou le général : le « + » dans le coin, au survol seulement quand la chaîne n'est pas vide, comme la
     planche, qui n'en montre pas. */
  .chaine.bus {
    position: static;
    overflow: visible;
    container-type: normal;
  }
  /* Resserrées : « Limiteur » se lit en entier dans le général de la plus petite fenêtre. */
  .bus .effet {
    gap: 4px;
    padding: 0 5px;
    font-size: 10.5px;
  }
  .coin {
    position: absolute;
    top: 8px;
    right: 3px;
    width: 19px;
    height: 19px;
    justify-content: center;
    font-size: 10px;
  }
  .ajouter.discret:not(:hover):not(:focus-visible) {
    opacity: 0;
  }
  :global(.tranche-de-bus:hover) .ajouter.discret,
  :global(.tranche-de-bus:focus-within) .ajouter.discret {
    opacity: 1;
  }
  /* Des tranches étroites : « Compresseur » s'y lit encore en entier. */
  @container (max-width: 104px) {
    .effet {
      gap: 5px;
      padding: 0 6px;
    }
  }
  @container (max-width: 92px) {
    .effet {
      gap: 4px;
      padding: 0 5px;
      font-size: 10.5px;
    }
  }
</style>
