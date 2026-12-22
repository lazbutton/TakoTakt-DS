<script lang="ts">
  // La chaîne d'effets d'une tranche : ses effets dans leurs emplacements, à couper, déplacer ou retirer, et de
  // quoi en poser un autre. Un clic sur un effet ouvre ce qu'on peut en faire ; au clavier, Suppr le retire et
  // Option ↑ ↓ le déplace.
  import { Icone, Menu, Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { MIXAGE } from '../../textes/mixage';
  import { bibliotheque, busDe, nomDEffet, placeLibre, posees, voisin } from './chaine';

  interface Props {
    tranche: number;
    /** Le nom de la tranche. */
    nom: string;
  }
  let { tranche, nom }: Props = $props();

  const T = MIXAGE.chaine;
  const LIB = bibliotheque();
  const effets = $derived(busDe(atelier.projet, tranche)?.effets ?? []);
  const liste = $derived(posees(effets));
  const libre = $derived(placeLibre(effets));
  const allume = (rang: number): boolean => atelier.valeur({ tranche, rang, id: 'emplacement.actif' }) !== 0;

  type Ouvert = { quoi: 'effet'; rang: number; ancre: HTMLElement } | { quoi: 'ajouter'; ancre: HTMLElement };
  let ouvert = $state.raw<Ouvert | null>(null);

  interface Action {
    nom: string;
    faire: () => void;
  }
  const actions = (rang: number): Action[] => {
    const haut = voisin(effets, rang, -1);
    const bas = voisin(effets, rang, 1);
    const l: Action[] = [{ nom: allume(rang) ? T.couper : T.allumer, faire: () => basculer(rang) }];
    if (haut !== null) l.push({ nom: T.monter, faire: () => deplacer(rang, haut) });
    if (bas !== null) l.push({ nom: T.descendre, faire: () => deplacer(rang, bas) });
    l.push({ nom: T.retirer, faire: () => retirer(rang) });
    // Les retours et le général n'ont pas d'écran Effets.
    if (tranche < 5) l.push({ nom: T.ouvrir, faire: ouvrirEffets });
    return l;
  };

  function basculer(rang: number): void {
    atelier.regler({ tranche, rang, id: 'emplacement.actif' }, allume(rang) ? 0 : 1);
  }
  function deplacer(de: number, vers: number): void {
    atelier.faire({ op: 'deplacer_effet', tranche, de, vers });
  }
  function retirer(rang: number): void {
    atelier.faire({ op: 'poser_effet', tranche, emplacement: rang, effet: null });
  }
  function ajouter(sorte: string): void {
    if (libre === null) return;
    atelier.faire({ op: 'poser_effet', tranche, emplacement: libre, effet: { sorte, reglages: {} } });
  }
  function ouvrirEffets(): void {
    atelier.choisirPiste(tranche);
    atelier.onglet = 'effets';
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

<div class="chaine">
  {#each liste as x (x.effet)}
    {const actif = $derived(allume(x.rang))}
    <button
      type="button"
      class={['effet', { eteint: !actif }]}
      aria-label={T.nom(nomDEffet(x.effet.sorte), nom)}
      aria-haspopup="listbox"
      data-rang={x.rang}
      onclick={(e) => (ouvert = { quoi: 'effet', rang: x.rang, ancre: e.currentTarget })}
      onkeydown={(e) => touche(e, x.rang)}
    >
      <Voyant allume={actif} taille={6} /><span>{nomDEffet(x.effet.sorte)}</span>
    </button>
  {/each}
  {#if libre !== null}
    <button
      type="button"
      class="ajouter"
      aria-label={T.ajouter(nom)}
      aria-haspopup="listbox"
      onclick={(e) => (ouvert = { quoi: 'ajouter', ancre: e.currentTarget })}
    >
      <Icone nom="plus" taille={11} /><span>{T.effet}</span>
    </button>
  {/if}
</div>

{#if ouvert?.quoi === 'effet'}
  {const rang = $derived(ouvert.rang)}
  {const ancre = $derived(ouvert.ancre)}
  {const l = $derived(actions(rang))}
  <Menu
    etiquette={T.menu(nomDEffet(effets[rang]?.sorte ?? ''))}
    options={l.map((a) => a.nom)}
    choisi={-1}
    {ancre}
    choisir={(i) => l[i]?.faire()}
    {fermer}
  />
{:else if ouvert?.quoi === 'ajouter'}
  {const ancre = $derived(ouvert.ancre)}
  <Menu
    etiquette={T.bibliotheque}
    options={LIB.noms}
    choisi={-1}
    traits={LIB.traits}
    {ancre}
    choisir={(i) => ajouter(LIB.sortes[i] ?? '')}
    {fermer}
  />
{/if}

<style>
  /* Sa hauteur à 1440 × 900 (Ecran.svelte l'agrandit) ; elle seule se tasse quand la fenêtre est basse, et
     défile s'il le faut. */
  .chaine {
    flex: 0 1 var(--chaine, 162px);
    min-height: 0;
    overflow: hidden auto;
    scrollbar-width: none;
    display: flex;
    flex-direction: column;
    padding: 5px 0;
    box-sizing: border-box;
  }
  button {
    position: relative;
    height: 19px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 9px;
    text-align: left;
    border-radius: 5px;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 550;
    color: var(--texte);
  }
  button span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  button:hover {
    background: color-mix(in srgb, var(--releve) 50%, transparent);
  }
  button:focus-visible {
    outline-offset: -2px;
  }
  .eteint {
    color: var(--discret);
  }
  .ajouter {
    gap: 5px;
    padding-left: 7px;
    font-weight: 500;
    color: var(--legende);
  }
  /* La plus petite fenêtre : des lignes plus serrées, pour que sept effets et « + Effet » y tiennent. */
  @media (max-height: 820px) {
    .chaine {
      padding: 2px 0;
    }
    button {
      height: 16px;
      font-size: 11px;
    }
  }
  @media (max-width: 1320px) {
    button {
      gap: 5px;
      padding: 0 5px;
    }
    .ajouter {
      gap: 3px;
      padding-left: 3px;
    }
  }
</style>
