<script lang="ts">
  // La chaîne d'effets d'une tranche : ses effets, à couper, déplacer ou retirer, et de quoi en poser un autre. La
  // logique est celle d'ecrans/mixage/chaine.ts, ses gestes recopiés de Chaine.svelte avec les mesures de la planche.
  // Au clavier : Suppr retire, Option ↑ ↓ déplace.
  import { Icone, Menu, Voyant } from '../../composants/grille';
  import { bibliotheque, busDe, nomDEffet, placeLibre, posees, voisin } from '../../ecrans/mixage/chaine';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { MIXER } from '../../textes/mixer';
  import { sculpter } from '../sculpter/etat.svelte';

  interface Props {
    tranche: number;
    nom: string;
    hauteur: number;
  }
  let { tranche, nom, hauteur }: Props = $props();

  const T = MIXER.chaine;
  const LIB = bibliotheque();
  const effets = $derived(busDe(atelier.projet, tranche)?.effets ?? []);
  const liste = $derived(posees(effets));
  const libre = $derived(placeLibre(effets));
  const allume = (rang: number): boolean => atelier.valeur({ tranche, rang, id: 'emplacement.actif' }) !== 0;

  type Ouvert = { quoi: 'effet'; rang: number; ancre: HTMLElement } | { quoi: 'ajouter'; ancre: HTMLElement };
  let ouvert = $state.raw<Ouvert | null>(null);

  const basculer = (rang: number): void =>
    atelier.regler({ tranche, rang, id: 'emplacement.actif' }, allume(rang) ? 0 : 1);
  const deplacer = (de: number, vers: number): void => atelier.faire({ op: 'deplacer_effet', tranche, de, vers });
  const retirer = (rang: number): void => atelier.faire({ op: 'poser_effet', tranche, emplacement: rang, effet: null });

  function ajouter(sorte: string): void {
    if (libre === null) return;
    atelier.faire({ op: 'poser_effet', tranche, emplacement: libre, effet: { sorte, reglages: {} } });
  }

  /** Les effets d'une piste se règlent à Sculpter ; les retours et le général n'y sont pas. */
  function ouvrirDansSculpter(): void {
    lieux.choisirPiste(tranche);
    lieux.aller('sculpter');
    sculpter.aller('effets');
  }

  function actions(rang: number): { nom: string; faire: () => void }[] {
    const haut = voisin(effets, rang, -1);
    const bas = voisin(effets, rang, 1);
    const l: { nom: string; faire: () => void }[] = [
      { nom: allume(rang) ? T.couper : T.allumer, faire: () => basculer(rang) },
    ];
    if (haut !== null) l.push({ nom: T.monter, faire: () => deplacer(rang, haut) });
    if (bas !== null) l.push({ nom: T.descendre, faire: () => deplacer(rang, bas) });
    l.push({ nom: T.retirer, faire: () => retirer(rang) });
    if (tranche < 5) l.push({ nom: T.ouvrir, faire: ouvrirDansSculpter });
    return l;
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

<div class="chaine" style:height="{hauteur}px" role="group" aria-label={T.liste(nom)}>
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
      <Voyant allume={actif} taille={7} /><span>{nomDEffet(x.effet.sorte)}</span>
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
      <Icone nom="plus" taille={12} /><span>{T.effet}</span>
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
  /* Elle seule se tasse quand la fenêtre est basse ; elle défile s'il le faut. */
  .chaine {
    flex: none;
    box-sizing: border-box;
    overflow: hidden auto;
    scrollbar-width: none;
    display: flex;
    flex-direction: column;
    padding: 4px 8px;
    border-radius: 9px;
    background: var(--facade);
  }
  button {
    height: 23px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
    text-align: left;
    border-radius: 5px;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 560;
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
    font-weight: 520;
    color: var(--legende);
  }
  /* Des tranches étroites : « Compresseur » s'y lit encore en entier. */
  @media (max-width: 1360px) {
    .chaine {
      padding-inline: 3px;
    }
    button {
      gap: 4px;
      font-size: 11px;
    }
  }
</style>
