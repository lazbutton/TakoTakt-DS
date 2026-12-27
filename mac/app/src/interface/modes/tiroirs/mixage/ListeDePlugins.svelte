<script lang="ts">
  // « Your plugins » (S223) : les plugins d'effet de ce Mac, par éditeur, et de quoi les chercher. Elle s'ouvre sur ce qui
  // l'appelle, comme un menu (composants/Menu.svelte) ; le curseur reste dans la recherche, les flèches vont d'un plugin à
  // l'autre. L'ouvrir demande la liste au moteur : la première fois, il fait se présenter chaque plugin, et cela se voit.
  import { untrack } from 'svelte';

  import { ligneParTouche } from '../../../composants/gestes';
  import { atelier } from '../../../etat/atelier.svelte';
  import { magasin } from '../../../etat/magasin.svelte';
  import { parEditeur, type Trouve } from '../../../etat/plugins';
  import { SIMPLE_PLUGINS } from '../../../textes/simple-plugins';

  interface Props {
    /** Le nom de la tranche qui le recevra. */
    nom: string;
    ancre: HTMLElement;
    choisir: (t: Trouve) => void;
    fermer: (rendre: boolean) => void;
  }
  let { nom, ancre, choisir, fermer }: Props = $props();

  const T = SIMPLE_PLUGINS.liste;
  const [LARGEUR, HAUTEUR, MARGE] = [300, 420, 8];
  const uid = $props.id();

  // Demandée à chaque fois qu'on l'ouvre : un plugin installé depuis y est.
  $effect(() => {
    if (magasin.pret) untrack(() => atelier.plugins.chercher());
  });
  const liste = $derived(atelier.plugins.liste);

  let cherche = $state('');
  const editeurs = $derived(parEditeur(liste?.trouves ?? [], cherche, SIMPLE_PLUGINS.autres));
  const tous = $derived(editeurs.flatMap((e) => e.plugins));
  /** Celui que prendrait Entrée. Il suit son plugin quand la recherche en trouve d'autres. */
  let vise = $state('');
  const ici = $derived(
    Math.max(
      0,
      tous.findIndex((t) => t.id === vise),
    ),
  );
  const dit = $derived.by(() => {
    if (!magasin.pret) return SIMPLE_PLUGINS.page.sansMoteur;
    if (liste === null) return T.demande;
    if (liste.cherche === 1) return T.cherche(liste.faits, liste.total);
    return liste.trouves.length === 0 ? T.aucun : tous.length === 0 ? T.rien : T.combien(tous.length);
  });

  let fini = false;
  function finir(rendre: boolean): void {
    if (fini) return;
    fini = true;
    fermer(rendre);
  }
  function prendre(t: Trouve | undefined): void {
    if (t === undefined) return;
    choisir(t);
    finir(true);
  }

  /** Sous ce qui l'appelle, ou au-dessus s'il y a plus de place ; jamais hors de la fenêtre. Sa hauteur ne dépend pas de ce
   * qu'on y trouve : elle ne saute pas pendant qu'on cherche. */
  function ouvrir(el: HTMLElement): void {
    el.showPopover();
    const a = ancre.getBoundingClientRect();
    const [dessous, dessus] = [innerHeight - a.bottom - 12, a.top - 12];
    const enBas = dessous >= HAUTEUR || dessous >= dessus;
    const haut = Math.min(HAUTEUR, enBas ? dessous : dessus);
    el.style.height = `${haut}px`;
    el.style.left = `${Math.max(MARGE, Math.min(a.left, innerWidth - LARGEUR - MARGE))}px`;
    el.style.top = `${enBas ? a.bottom + 4 : a.top - 4 - haut}px`;
    el.querySelector('input')?.focus();
  }

  function touche(e: KeyboardEvent): void {
    // Une lettre tapée ici n'est ni une note, ni un raccourci de la fenêtre.
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      prendre(tous[ici]);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      finir(true);
    } else if (e.key !== 'Home' && e.key !== 'End') {
      const vers = ligneParTouche(ici, tous.length, e.key);
      if (vers === null) return;
      e.preventDefault();
      vise = tous[vers]?.id ?? '';
      document.getElementById(`${uid}-${vise}`)?.scrollIntoView({ block: 'nearest' });
    }
  }
</script>

<div
  class="plugins"
  popover="auto"
  role="dialog"
  aria-label={T.titre(nom)}
  data-liste-de-plugins
  style:width="{LARGEUR}px"
  ontoggle={(e) => {
    if (e.newState === 'closed') finir(false);
  }}
  {@attach ouvrir}
>
  <input
    type="text"
    role="combobox"
    aria-label={T.chercher}
    placeholder={T.chercher}
    aria-expanded="true"
    aria-controls="{uid}-liste"
    aria-activedescendant={tous[ici] === undefined ? undefined : `${uid}-${tous[ici].id}`}
    autocomplete="off"
    data-aide="plugins-liste"
    spellcheck="false"
    bind:value={cherche}
    onkeydown={touche}
  />
  <div class="liste" id="{uid}-liste" role="listbox" aria-label={T.titre(nom)}>
    {#each editeurs as e (e.nom)}
      <div role="group" aria-label={e.nom}>
        <div class="editeur" aria-hidden="true">{e.nom}</div>
        {#each e.plugins as t (t.id)}
          <button
            type="button"
            role="option"
            id="{uid}-{t.id}"
            tabindex="-1"
            aria-selected={tous[ici]?.id === t.id}
            onclick={() => prendre(t)}
          >
            {t.nom}
          </button>
        {/each}
      </div>
    {/each}
  </div>
  <div class="dit" role="status">{dit}</div>
</div>

<style>
  .plugins {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 8px;
    box-sizing: border-box;
    flex-direction: column;
    gap: 6px;
    border: 0;
    border-radius: 12px;
    background: var(--releve);
    color: var(--texte);
    box-shadow:
      inset 0 0 0 1px var(--creux),
      0 12px 32px var(--nuit);
  }
  .plugins:popover-open {
    display: flex;
  }
  input {
    flex: none;
    box-sizing: border-box;
    width: 100%;
    height: 30px;
    padding: 0 10px;
    border: 0;
    border-radius: 8px;
    background: var(--ecran);
    font: inherit;
    font-size: 13px;
    font-weight: 550;
    color: var(--blanc);
  }
  input::placeholder {
    color: var(--legende);
  }
  .liste {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--eteint) transparent;
  }
  .editeur {
    padding: 8px 8px 3px;
    font-size: 11px;
    font-weight: 650;
    color: var(--legende);
  }
  button {
    display: block;
    width: 100%;
    height: 26px;
    padding: 0 8px;
    border-radius: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
    font-size: 13px;
    font-weight: 550;
  }
  button:hover {
    background: var(--survol);
  }
  button[aria-selected='true'] {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    color: var(--blanc);
  }
  .dit {
    flex: none;
    padding: 0 8px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
</style>
