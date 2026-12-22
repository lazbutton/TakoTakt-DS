<script lang="ts">
  // Le pas choisi : ses frappes de près, ses réglages, ce qu'il verrouille (ecran_un_pas des maquettes).
  import { FINE, reglage, versNorme } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import { Bouton, Cellule, Module, nomDeNote, Plaque, Poignee, Rang, Toile } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { PAS } from '../../textes/pas';
  import { dessinerUnPas, hautUnPas, UN_PAS } from './dessins';
  import { edition } from './edition.svelte';
  import MenuCibles from './MenuCibles.svelte';
  import { NOIRE, valeurDuPas } from './partition';

  let { hauteur }: { hauteur: number } = $props();

  const NOTE = reglage('pas.note');
  const vue = $derived(edition.vue);
  const q = $derived(edition.partition);
  const v = (id: Parameters<typeof reglage>[0]): number => valeurDuPas(edition.pas, id);
  const titre = $derived(PAS.pas(q.nom(vue.ici), edition.rangs.length - 1));
  const actif = $derived(edition.actif);

  // Ce que joue le pas quand on ne l'écrit pas : la note que l'accord lui donne
  const donnees = $derived(q.notes(vue.ici));
  const jouee = $derived(donnees.notes.length === 1 && !donnees.uneSeule ? (donnees.notes[0] ?? null) : null);
  const texteNote = $derived(
    donnees.uneSeule
      ? PAS.auHasard
      : jouee === null
        ? `${nomDeNote(donnees.notes[0] ?? 0)} +${donnees.notes.length - 1}`
        : nomDeNote(jouee),
  );

  const liee = $derived(
    v('pas.glisse') !== 0 && atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'melange.glisse' }) === 0,
  );

  // Les frappes : l'élan mène à la dernière, ou descend depuis la première (sequence/LISEZMOI.md)
  const velocite = $derived(v('pas.velocite'));
  const roulement = $derived(v('pas.roulement'));
  const elan = $derived(v('pas.elan') / 100);
  const force = (h: number): number => Math.max(0, elan >= 0 ? 1 - elan * (roulement - 1 - h) : 1 + elan * h);
  /** Jusqu'à 100, la vélocité a toute la hauteur ; au-delà, un peu de la marge. */
  const PLEINE = 100;
  const DEBORD = 0.12;
  const enHauteur = (x: number): number => (x <= PLEINE ? x / PLEINE : 1 + ((x - PLEINE) / (127 - PLEINE)) * DEBORD);
  const deHauteur = (y: number): number => (y <= 1 ? y * PLEINE : PLEINE + ((y - 1) / DEBORD) * (127 - PLEINE));
  const frappes = $derived(
    actif ? Array.from({ length: roulement }, (_, h) => enHauteur(Math.max(1, velocite * force(h)))) : [],
  );
  const dessin = $derived({ frappes });
  /** Ce que dure le pas, tout droit : le swing et le décalage n'y sont pas. */
  const ms = $derived(Math.round((60000 / atelier.valeur(auMorceau('morceau.tempo'))) * (q.d / NOIRE)));

  // Deux points à attraper : la frappe entière règle la vélocité ; celle de l'autre bout, l'élan
  let cadre: DOMRect | undefined = $state();
  const l = $derived(cadre?.width ?? 0);
  const haut = $derived(hautUnPas(hauteur));
  const bas = $derived(hauteur - UN_PAS.bas);
  const xDe = (h: number): number => UN_PAS.cote + ((l - 2 * UN_PAS.cote) / roulement) * (h + 0.1);
  const yDe = (h: number): number => bas - (bas - haut) * (frappes[h] ?? 0);
  const part = (y: number): number => (bas - y) / (bas - haut);
  const entiere = $derived(elan >= 0 ? roulement - 1 : 0);
  const autre = $derived(roulement - 1 - entiere);
  const aLElan = (y: number): number => {
    const x = Math.min(deHauteur(Math.max(part(y), 0)) / velocite, 1);
    return Math.round(((1 - x) / (roulement - 1)) * 100) * (elan >= 0 ? 1 : -1) || 0;
  };

  let dedans = $state(false);
  let menu = $state<HTMLElement | null>(null);
  const verrouilles = $derived(
    edition.cibles.flatMap((c) => (c !== null && edition.valeurDe(c).verrouille ? [c] : [])),
  );
  const tousLesVerrous = $derived(edition.verrousDuPas);

  /** Sur la cellule d'un verrou, Suppr et Option-clic le libèrent : il n'y a pas de valeur par défaut à rendre. */
  function liberer(e: KeyboardEvent | PointerEvent, cible: string): void {
    if (e.target instanceof HTMLInputElement) return;
    if (e instanceof KeyboardEvent ? !['Delete', 'Backspace'].includes(e.key) || e.metaKey : !e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    edition.liberer([cible]);
  }
</script>

{#snippet ecran()}
  <div class="plein" bind:contentRect={cadre}>
    <Toile dessin={dessinerUnPas} donnees={dessin} />
    <span class="gauche">0</span><span class="droite">{ms}{FINE}{PAS.ms}</span>
    {#if actif && l > 0}
      <Poignee
        x={xDe(entiere)}
        y={yDe(entiere)}
        nom={PAS.velocite}
        vertical={{
          id: 'pas.velocite',
          valeur: velocite,
          changer: (x, g) => edition.regler('pas.velocite', x, g),
          aLaPlace: (y) => deHauteur(part(y)),
        }}
      />
      {#if roulement > 1}
        <Poignee
          x={xDe(autre)}
          y={yDe(autre)}
          nom={PAS.elan}
          vertical={{
            id: 'pas.elan',
            valeur: v('pas.elan'),
            changer: (x, g) => edition.regler('pas.elan', x, g),
            aLaPlace: aLElan,
          }}
        />
      {/if}
    {/if}
  </div>
{/snippet}

{#snippet reglageDuPas(id: Parameters<typeof reglage>[0], premiere = false)}
  <Cellule
    {id}
    valeur={v(id)}
    changer={(x, g) => edition.regler(id, x, g)}
    legende={id === 'pas.glisse' && liee ? PAS.liee : undefined}
    sansEffet={!actif}
    {premiere}
  />
{/snippet}

<div
  class="module"
  onfocusin={() => (dedans = true)}
  onfocusout={(e) => (dedans = e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))}
>
  <Module {titre} {ecran} {hauteur} allume={actif} basculer={() => edition.basculer()} tenu={dedans}>
    <Rang>
      {#if q.hauteur === 'note'}
        {@render reglageDuPas('pas.note', true)}
      {:else if q.hauteur === 'degre'}
        {@render reglageDuPas('pas.degre', true)}
      {:else}
        <Plaque
          legende={jouee === null ? PAS.notes : PAS.note}
          texte={texteNote}
          place={jouee === null ? undefined : versNorme(NOTE, jouee)}
          sansEffet={!actif}
          premiere
        />
      {/if}
      {@render reglageDuPas('pas.velocite')}
      {@render reglageDuPas('pas.duree')}
      {@render reglageDuPas('pas.chance')}
    </Rang>
    <Rang>
      {@render reglageDuPas('pas.roulement', true)}
      {@render reglageDuPas('pas.elan')}
      {@render reglageDuPas('pas.decalage')}
      {@render reglageDuPas('pas.glisse')}
    </Rang>
    <div class="verrous" role="group" aria-label={PAS.verrou} title={edition.coteDs ? PAS.coteDs : undefined}>
      {#each edition.cibles as c, i (i)}
        {#if c}
          {const etat = $derived(edition.valeurDe(c))}
          <div
            class="verrou"
            role="presentation"
            onkeydowncapture={(e) => liberer(e, c.texte)}
            onpointerdowncapture={(e) => liberer(e, c.texte)}
          >
            <Cellule
              id={c.r.id}
              legende={c.nom}
              valeur={etat.valeur}
              changer={(x, g) => edition.verrouillerA(c, x, g)}
              prendre={() => (vue.tenue = i)}
              sansEffet={!etat.verrouille}
              premiere={i === 0}
              teinte="citron"
            />
          </div>
        {/if}
      {/each}
      <span class="bouton">
        <Bouton
          icone="cadenas"
          hauteur={32}
          corps={12}
          aria-haspopup="listbox"
          onclick={(e) => (menu = e.currentTarget)}
        >
          {PAS.verrouiller}
        </Bouton>
      </span>
    </div>
  </Module>
</div>

{#if menu}
  {const ancre = $derived(menu)}
  <MenuCibles
    etiquette={PAS.verrouiller}
    {ancre}
    choisie={verrouilles.find((c) => c.texte === vue.voies[vue.tenue])?.texte ?? ''}
    choisir={(c) => edition.verrouiller(c)}
    aLiberer={tousLesVerrous}
    liberer={(l) => edition.liberer(l.map((c) => c.texte))}
    fermer={(rendre) => {
      const appelant = ancre;
      menu = null;
      if (rendre) appelant.focus();
    }}
  />
{/if}

<style>
  .module {
    display: flex;
    flex: none;
  }
  .plein {
    position: absolute;
    inset: 0;
  }
  .gauche,
  .droite {
    position: absolute;
    bottom: 3px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    color: var(--legende);
  }
  .gauche {
    left: 14px;
  }
  .droite {
    right: 14px;
  }
  .verrous {
    display: flex;
    align-items: center;
  }
  /* Chaque part garde ses marges (18), comme dans une rangée de cellules. */
  .verrou {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
  }
  .bouton {
    flex: 2 1 18px;
    box-sizing: border-box;
    padding: 0 9px;
    display: flex;
  }
  .bouton :global(button) {
    flex: 1;
    justify-content: center;
  }
</style>
