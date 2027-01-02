<!--
  NOTES pour un instrument, PATTERN pour un kit : une seule grille, celle de la piste choisie. Elle prend la taille qu'on
  lui donne ; ses lignes sont l'écriture de la maquette (ecrans/grille.ts), ses gestes ceux de gestes.svelte.ts.

    <Grille largeur={pose.largeur} hauteur={pose.hauteur} choisir={() => …} />

  Une autre section peut la poser (SOUND › FEEL, à côté du parapluie).
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';

  import { aUnKit } from '../../../../../modele';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { ETABLI_NOTES as T } from '../../../../textes/etabli-notes';
  import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
  import { annoncer } from '../../../annonces/annoncer';
  import { prise, SILENCE } from '../../../bande/prise.svelte';
  import { battement } from '../../../battement.svelte';
  import BriqueLibre from '../../../BriqueLibre.svelte';
  import type { Geste } from '../../../ecrans/doigt';
  import { dessiner as dessinerLaGrille, mesures, type Mesures, type Zone } from '../../../ecrans/grille';
  import { enAttente } from '../attente.svelte';
  import { laGrille } from './gestes.svelte';
  import { ouSuite } from '../../../../etat/suite.svelte';
  import { FINIE, operationDeLaPhrase } from './phrase';
  import { MARGES } from './vignette';

  interface Props {
    largeur: number;
    hauteur: number;
    /** On vient de choisir une note en la tenant. */
    choisir?: () => void;
    /** La note que règle un autre écran, à montrer dans la grille : elle s'épaissit, comme celle qu'on tient. */
    montrer?: number | null;
  }
  const { largeur, hauteur, choisir, montrer = null }: Props = $props();

  /** Un écran de deux sur un a 172 unités de large ; debout, la grille est un peu plus haute que lui. */
  const echelle = $derived(Math.min(largeur, 2 * hauteur) / 172);

  const kit = $derived(aUnKit(atelier.projet, atelier.piste));
  const g = $derived(laGrille.grille);
  const vue = $derived(laGrille.vue);
  const page = $derived(laGrille.page);
  const choisie = $derived(laGrille.tenue ?? montrer);
  const notes = $derived([
    ...vue.notes.map((n) => ({ ...n, la: n.k === choisie, neuf: laGrille.estNeuf(n.k) })),
    ...laGrille.voirLesPointilles(),
  ]);
  const coups = $derived(vue.coups.map((c) => ({ ...c, neuf: laGrille.estNeuf(g.rang(c.k, c.fut)) })));
  const mots = $derived(
    enAttente.la
      ? [
          { s: T.revenir, n: 8 },
          { s: T.garder, n: 15 },
        ]
      : laGrille.suggestion === null
        ? []
        : [{ s: laGrille.suggestion.mot, tirets: true }],
  );

  let m: Mesures | null = null;
  let zones: readonly Zone[] = [];

  // La tête de lecture : à chaque image du battement, seulement quand le morceau joue.
  let ou = $state(-1);
  onMount(() => {
    const fin = battement.inscrire({
      sale: true,
      dessiner() {
        const la = laGrille.pasLu;
        if (la < 0 || battement.direct === null) {
          ou = -1;
          return;
        }
        const pas = Math.max(battement.direct.pas * 6 - ouSuite().motifs, 0) / g.partition.d;
        ou = pas % g.bout;
      },
    });
    return () => {
      fin();
      laGrille.lacher();
    };
  });
  $effect(() => {
    laGrille.large = largeur >= 700;
  });
  $effect(() => {
    void laGrille.pasLu;
    untrack(() => laGrille.suivre());
    battement.reveiller();
  });
  // On change de piste : rien ne reste sous le doigt.
  $effect(() => {
    void atelier.piste;
    untrack(() => laGrille.lacher());
  });

  function dessiner(toile: Fine, L: number, H: number): void {
    m = mesures(L, H, vue.lignes.length, page.pas, MARGES[g.genre]);
    const la = ou < 0 ? -1 : ou - page.premier;
    zones = dessinerLaGrille(toile, {
      g: m,
      lignes: vue.lignes,
      premier: page.premier,
      notes,
      coups,
      ou: la > page.pas ? -1 : la,
      mots,
      vif: laGrille.vif,
      pages: page.pages,
      page: page.page,
      parTemps: g.parTemps,
    });
  }

  // --- Le doigt -----------------------------------------------------------------------------------------------------

  /**
   * Un mot fait dix unités de haut, une vingtaine de points sur un iPhone : tout le bandeau du haut est à eux. BACK et
   * KEEP prennent en plus la ligne d'en dessous, le temps qu'on décide ; le numéro de la page, la place des noms.
   */
  const [MARGE, BANDEAU, DOIGT] = [4, 12.5, 24];
  function motSous(x: number, y: number): Zone | undefined {
    return zones.find((z) => {
      const page = z.mot === 'PAGE';
      const bas = page ? x < (m?.x0 ?? 0) : z.mot === T.garder || z.mot === T.revenir;
      const marge = page ? DOIGT - z.l : MARGE;
      return y <= (bas ? DOIGT : BANDEAU) && x >= z.x - Math.min(marge, MARGE) && x <= z.x + z.l + marge;
    });
  }
  function appui(x: number, y: number): Geste | null {
    const mot = motSous(x, y)?.mot;
    if (mot !== undefined) return { tape: () => faire(mot) };
    return m === null ? null : laGrille.appuyer(m, x, y, () => choisir?.());
  }
  function faire(mot: string): void {
    if (mot === 'PAGE') laGrille.tourner();
    else if (mot === T.garder) laGrille.garder();
    else if (mot === T.revenir) laGrille.revenir();
    else laGrille.prendre();
  }

  // --- Ce qu'on vient de jouer sur les touches -------------------------------------------------------------------------

  // Une seconde après la dernière note, la grille le propose en pointillé.
  $effect(() => {
    const { notes: jouees } = prise;
    if (kit || jouees.length === 0 || jouees.some((n) => n.fin === null)) return;
    // Ce qu'on avait joué ailleurs, il y a longtemps, ne revient pas en ouvrant la grille.
    if (performance.now() - Math.max(...jouees.map((n) => n.fin ?? 0)) > SILENCE) return;
    const attente = setTimeout(() => {
      const tranche = jouees[0]?.tranche;
      prise.vider();
      const operation = tranche === atelier.piste ? operationDeLaPhrase(laGrille.phraseEcrite, jouees) : null;
      if (operation === null || tranche === undefined) return;
      laGrille.proposer({ tranche, operation });
      void annoncer('pieuvre-enregistre', { mesures: 1, piste: atelier.placeDe(tranche) }, 1.4);
    }, FINIE);
    return () => clearTimeout(attente);
  });
</script>

<!-- Ce que dit l'attribut sert aux essais : où tombe chaque case (mesures, d'ecrans/grille.ts). -->
<div
  class="grille"
  data-grille={g.genre}
  data-lignes={vue.lignes.length}
  data-pas={page.pas}
  data-page="{page.page}/{page.pages}"
  data-mots={mots.map((x) => x.s).join(' ')}
>
  <BriqueLibre {largeur} {hauteur} {echelle} {dessiner} {appui} etiquette={kit ? T.rythme : T.notes} />
</div>

<style>
  .grille {
    display: grid;
  }
</style>
