<script lang="ts" module>
  /** Elle prend toute la fenêtre, sous une barre réduite. */
  export const pleine = true;
</script>

<script lang="ts">
  // Le départ (depart() de outils/maquettes_grille.py, grille/Depart) : « New song » en cinq cartes, quatre styles et
  // « Empty » (S210) ; reprendre un morceau de la DS, ouvrir un fichier ; les six derniers morceaux ; en bas, les
  // contrôleurs. Quand il s'ouvre : ouvrir.ts.
  //
  // Un projet qui arrive (⌘N, ⌘O, un clic ici, un import) ferme le départ. Échap le ferme aussi : on revient au
  // projet ouvert. Écouter un des derniers l'ouvre et lance la lecture : on ne sait pas faire entendre un .atelier
  // sans l'ouvrir (atelier.essayer n'essaie qu'une opération sur le projet ouvert).
  import { onMount } from 'svelte';

  import { Cap, enTeinte, Icone, Puce, Touche } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { imports } from '../../etat/import.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { EMPTY, STYLES, type Style } from '../../../modele';
  import { DEPART as T } from '../../textes/depart';
  import { SIMPLE_DEPART as S } from '../../textes/simple-depart';
  import Carte from './Carte.svelte';
  import Choix from './Choix.svelte';
  import { lireLesRecents, type Morceau } from './recents';
  import { projetDuStyle } from './styles';
  import Vignette from './Vignette.svelte';

  const TEINTES: Readonly<Record<Style['id'], string>> = {
    tekno: 'rose',
    techno: 'violet',
    house: 'ambre',
    ambient: 'cyan',
  };

  let morceaux = $state.raw<readonly Morceau[] | null>(null);
  let choisi = $state(0);
  let racine: HTMLElement | undefined = $state();

  // La carte : le compte de ses projets. La première fois, macOS peut demander l'accès au volume.
  $effect(() => void imports.regarderLesCartes());
  const projetsDeLaCarte = $derived(imports.cartes?.[0]?.fichiers.length ?? null);
  const carteDit = $derived(
    imports.cartes === null
      ? T.reprendre.attente
      : projetsDeLaCarte === null
        ? T.reprendre.sansCarte
        : T.reprendre.carte(projetsDeLaCarte),
  );

  const manettes = $derived.by(() => {
    const { apc, minilab } = lieux.manettes;
    return T.manettes[apc && minilab ? 'deux' : apc ? 'apc' : minilab ? 'minilab' : 'aucune'];
  });
  const branchees = $derived(lieux.manettes.apc || lieux.manettes.minilab);

  const aLArrivee = atelier.projet;
  $effect(() => {
    if (atelier.projet !== aLArrivee && lieux.feuille?.nom === 'depart') lieux.fermer();
  });

  onMount(() => {
    lireLesRecents(window.atelier.fichiers, atelier.fichier?.chemin ?? null, (m) => (morceaux = m)).catch(
      (e: unknown) => console.warn(String(e)),
    );
  });

  // Un style joue aussitôt ; « Empty » n'a rien à jouer. Un second clic pendant que ses sons se lisent ne fait rien.
  let enRoute = false;
  async function creer(style: Style | null): Promise<void> {
    if (enRoute) return;
    enRoute = true;
    try {
      await (style === null ? atelier.nouveau() : atelier.nouveau(() => projetDuStyle(style), true));
    } finally {
      enRoute = false;
    }
  }

  async function ouvrir(rang: number): Promise<boolean> {
    const m = morceaux?.[rang];
    if (m === undefined) return false;
    const avant = atelier.projet;
    await atelier.rouvrir(m.chemin);
    return atelier.projet !== avant;
  }
  async function ecouter(rang: number): Promise<void> {
    if (await ouvrir(rang)) atelier.lire();
  }

  // Avant la fenêtre (en capture) : ici les flèches, Entrée et Espace sont à la liste. Un clic ôte le focus aux
  // boutons (la fenêtre s'en charge) : le clavier vient alors de la page. La barre et ses menus gardent les leurs.
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const d = e.target;
    if (d !== document.body && !(d instanceof Node && racine?.parentElement?.contains(d))) return;
    const n = morceaux?.length ?? 0;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (n > 0) choisi = Math.min(Math.max(choisi + (e.key === 'ArrowDown' ? 1 : -1), 0), n - 1);
      return;
    }
    // Un bouton où l'on est venu au clavier garde Entrée et Espace.
    if (e.target instanceof HTMLElement && e.target.closest('button') !== null) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) void (e.key === ' ' ? ecouter(choisi) : ouvrir(choisi));
    }
  }
</script>

<svelte:window onkeydowncapture={touche} />

<div class="depart" role="dialog" aria-label={T.etiquette} style={enTeinte('rose')} bind:this={racine}>
  <div class="corps">
    <div class="gauche">
      <h1>{T.titre}</h1>
      <p>{T.sous}</p>
      <span class="air"></span>
      <div class="tete">
        <Cap>{T.nouveau.titre}</Cap>
        <span class="derniers">{S.sous}</span>
      </div>
      <div class="cartes" role="group" aria-label={T.nouveau.titre}>
        {#each STYLES as style (style.id)}
          <Carte
            id={style.id}
            nom={style.nom}
            quoi={S.styles[style.id]}
            tempo={S.bpm(style.tempo)}
            teinte={TEINTES[style.id]}
            onclick={() => void creer(style)}
          />
        {/each}
        <Carte
          id="empty"
          {...S.empty}
          tempo={S.bpm(EMPTY.tempo)}
          teinte="rose"
          large
          onclick={() => void creer(null)}
        />
      </div>
      <Choix
        icone="console"
        titre={T.reprendre.titre}
        quoi={carteDit}
        teinte="cyan"
        onclick={() => lieux.ouvrir('importer', 'depart')}
      >
        {#snippet droite()}
          {#if projetsDeLaCarte !== null}<Puce teinte="cyan" hauteur={24} corps={12}>{projetsDeLaCarte}</Puce>{/if}
        {/snippet}
      </Choix>
      <Choix icone="dossier" titre={T.ouvrir.titre} quoi={T.ouvrir.quoi} onclick={() => void atelier.ouvrir()}>
        {#snippet droite()}<Touche>{T.ouvrir.touche}</Touche>{/snippet}
      </Choix>
    </div>

    <section class="droite" aria-label={T.morceaux}>
      <div class="tete">
        <Cap>{T.morceaux}</Cap>
        <span class="derniers">{T.derniers}</span>
      </div>
      <span class="air"></span>
      {#if morceaux !== null && morceaux.length === 0}
        <p class="aucun">{T.aucun}</p>
      {:else}
        <ul aria-label={T.liste}>
          {#each morceaux ?? [] as m, i (m.chemin)}
            <li class={{ choisi: i === choisi }} onpointerenter={() => (choisi = i)}>
              <button
                type="button"
                class="morceau"
                aria-label={T.ouvrirLe(m.nom)}
                aria-current={i === choisi ? 'true' : undefined}
                onfocus={() => (choisi = i)}
                onclick={() => void ouvrir(i)}
              >
                <Vignette pads={m.vignette} />
                <span class="textes"><span class="nom">{m.nom}</span><span class="detail">{m.detail}</span></span>
                <span class="quand">{m.quand}</span>
              </button>
              <button
                type="button"
                class="ecouter"
                aria-label={T.ecouterLe(m.nom)}
                onfocus={() => (choisi = i)}
                onclick={() => void ecouter(i)}
              >
                <Icone nom="lecture" taille={14} />
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  </div>

  <footer>
    <span class={['usb', { branchees }]}><Icone nom="usb" taille={15} /></span>
    <span class="qui">{manettes.qui}</span>
    <span class="role">{manettes.role}</span>
    {#if (morceaux?.length ?? 0) > 0}<span class="espace">{T.espace}</span>{/if}
  </footer>
</div>

<style>
  .depart {
    flex: 1;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 24px 96px 12px;
    background: var(--ecran);
    white-space: nowrap;
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    gap: 72px;
  }
  .gauche {
    width: 560px;
    flex: 0 1 560px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h1 {
    margin: 0;
    font-size: 40px;
    line-height: 46px;
    font-weight: 760;
    letter-spacing: -0.03em;
    color: var(--blanc);
  }
  p {
    margin: 0;
    font-size: 16px;
    font-weight: 500;
    color: var(--legende);
  }
  .air {
    height: 12px;
    flex: none;
  }
  .cartes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .droite {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    padding: 18px 14px 12px;
    border-radius: 18px;
    background: var(--facade);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .droite .air {
    height: 2px;
  }
  .tete {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .derniers {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .aucun {
    padding: 24px 10px;
    font-size: 13px;
    white-space: normal;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  li {
    height: 64px;
    box-sizing: border-box;
    border-radius: 13px;
    display: flex;
    align-items: center;
    padding: 0 14px 0 10px;
    gap: 14px;
  }
  li.choisi {
    background: var(--panneau);
  }
  .morceau {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 14px;
    text-align: left;
    color: inherit;
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow: hidden;
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 15px;
    font-weight: 680;
    color: var(--blanc);
  }
  .detail,
  .quand {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ecouter {
    flex: none;
    display: flex;
    color: var(--eteint);
  }
  .choisi .ecouter {
    color: var(--vert);
  }
  footer {
    height: 44px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    overflow: hidden;
  }
  .usb {
    display: flex;
    color: var(--legende);
  }
  .usb.branchees {
    color: var(--vert);
  }
  .qui {
    font-size: 13px;
    font-weight: 560;
    color: var(--second);
  }
  .role {
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .espace {
    margin-left: auto;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  @media (max-width: 1300px) {
    .depart {
      padding: 16px 32px 8px;
    }
    .corps {
      gap: 32px;
    }
  }
</style>
