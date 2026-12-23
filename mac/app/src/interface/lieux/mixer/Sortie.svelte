<script lang="ts">
  // La carte « La sortie » (mixer() des maquettes) : l'intensité au fil du morceau, la crête, ce que retient le
  // limiteur, la largeur, et exporter. La courbe reste après l'arrêt (trace.svelte.ts).
  import { Bouton, Cap, Carte, Segments } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { live } from '../../etat/live.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { SILENCE } from '../../etat/niveaux.svelte';
  import { fichier, formatsPour } from '../../feuilles/exporter/format.svelte';
  import { exporter } from '../../fenetre/actions';
  import { feuilleNommee } from '../../fenetre/trouver';
  import { MIXER } from '../../textes/mixer';
  import { chemins, hauteurDe, points, REFERENCE } from './courbe';
  import { largeurDe } from './largeur';
  import { trace } from './trace.svelte';

  const T = MIXER.sortie;
  const DIXIEME = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const ecrit = (v: number): string => DIXIEME.format(Math.round(v * 10) / 10 || 0).replace('-', '−');

  let l = $state(228);
  let h = $state(150);
  const trait = $derived(chemins(points(trace.mesures, l, h), h));
  const reference = $derived(hauteurDe(REFERENCE, h));

  const niveaux = $derived(magasin.niveaux);
  const mesuree = (v: number | undefined): string => (v === undefined || v <= SILENCE ? T.rien : ecrit(v));
  const retient = $derived(magasin.baisses?.limiteur ?? 0);
  const limiteur = $derived(atelier.valeur({ tranche: 7, rang: 0, id: 'general.limiteur' }) !== 0);
  /** Le trait du limiteur est plein à 10 dB. */
  const PLEIN_A = 10;
  const largeur = $derived(largeurDe(live.commun));

  const formats = $derived(formatsPour('morceau', fichier.format));
  const empeche = $derived(atelier.exporte || !magasin.pret);
  function pistes(): void {
    if (feuilleNommee('exporter') !== undefined) lieux.ouvrir('exporter', { quoi: 'pistes' });
    else void atelier.exporter('pistes', { format: fichier.format });
  }
</script>

<Carte souple marge="14px 16px">
  <div class="sortie" data-sortie>
    <div class="ligne tete"><Cap>{T.titre}</Cap><span class="mot">{T.fil}</span></div>
    <div class="courbe" bind:clientWidth={l} bind:clientHeight={h} role="img" aria-label={T.courbe}>
      <svg width={l} height={h} aria-hidden="true">
        <path class="aire" d={trait.aire} />
        <path class="trait" d={trait.trait} />
        <line class="reference" x1="0" y1={reference} x2={l} y2={reference} />
        <text x={l - 2} y={reference - 5}>{T.reference}</text>
        {#if trace.place !== null}<line
            class="tete-de-lecture"
            x1={l * trace.place}
            y1="0"
            x2={l * trace.place}
            y2={h}
          />{/if}
      </svg>
    </div>
    <div class="ligne mesures" title={T.intensiteDit}>
      <span class="intensite" data-intensite>{mesuree(niveaux?.intensite_morceau)}</span>
      <span class="unite">{T.lufs}</span>
      <span class="ressort"></span>
      <span class="mot" data-crete>{T.crete(mesuree(niveaux?.vraie_crete))}</span>
    </div>
    <div class="rang">
      <span class="nom">{T.limiteur}</span>
      <Segments
        neutre
        etiquette={T.limiteurFinal}
        noms={T.nonOui}
        choisi={limiteur ? 1 : 0}
        hauteur={26}
        choisir={(rang) => atelier.regler({ tranche: 7, rang: 0, id: 'general.limiteur' }, rang)}
      />
      <span
        class="rail"
        role="meter"
        aria-label={T.retient}
        aria-valuemin={0}
        aria-valuemax={PLEIN_A}
        aria-valuenow={retient}
      >
        <span class="plein limite" style:width="{Math.min(retient / PLEIN_A, 1) * 100}%"></span>
      </span>
      <span class="retient" data-retient>{retient > 0.05 ? ecrit(-retient) : T.rien}</span>
    </div>
    <div class="rang" data-largeur title={T.largeurDit}>
      <span class="nom">{T.largeur}</span>
      <span
        class="rail"
        role="meter"
        aria-label={T.largeur}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(largeur.part * 100)}
        aria-valuetext={T.phases[largeur.phase]}
      >
        <span
          class={['plein ouverte', largeur.phase]}
          style:left="{(1 - largeur.part) * 50}%"
          style:width="{largeur.part * 100}%"
        ></span>
      </span>
      <span class="mot">{T.phases[largeur.phase]}</span>
    </div>
    <span class="ressort haut"></span>
    <!-- Le même que celui de la feuille Exporter, que les deux boutons ouvrent. -->
    <Segments
      neutre
      etiquette={T.format}
      noms={formats.map((x) => x.nom)}
      choisi={formats.findIndex((x) => x.code === fichier.format)}
      largeur={228}
      hauteur={28}
      corps={11}
      choisir={(rang) => (fichier.format = formats[rang]?.code ?? fichier.format)}
    />
    <div class="large">
      <Bouton icone="sortir" plein hauteur={38} disabled={empeche} onclick={() => exporter()}>{T.morceau}</Bouton>
    </div>
    <div class="large" title={T.pistesDit}>
      <Bouton icone="sortir" disabled={empeche} onclick={pistes}>{T.pistes}</Bouton>
    </div>
  </div>
</Carte>

<style>
  .sortie {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .ligne {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    white-space: nowrap;
  }
  .mot {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .courbe {
    flex: 0 1 150px;
    min-height: 56px;
    overflow: hidden;
    border-radius: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  svg {
    display: block;
  }
  .aire {
    fill: var(--rose);
    opacity: 0.18;
  }
  .trait {
    fill: none;
    stroke: var(--rose);
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .reference {
    stroke: var(--vert);
    stroke-width: 1;
    stroke-dasharray: 3 4;
  }
  text {
    fill: var(--vert);
    font-size: 9.5px;
    font-weight: 600;
    text-anchor: end;
  }
  .tete-de-lecture {
    stroke: var(--blanc);
    stroke-width: 1.2;
    opacity: 0.7;
  }
  .mesures {
    align-items: baseline;
    justify-content: flex-start;
    gap: 7px;
  }
  .intensite {
    font-size: 24px;
    font-weight: 720;
    color: var(--blanc);
  }
  .unite {
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  .mesures .mot {
    font-size: 12px;
  }
  .ressort {
    flex: 1;
  }
  .ressort.haut {
    min-height: 0;
  }
  .rang {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 26px;
    flex: none;
    white-space: nowrap;
  }
  .nom {
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .rail {
    position: relative;
    flex: 1;
    height: 5px;
    border-radius: 3px;
    background: var(--creux);
  }
  .limite {
    position: absolute;
    right: 0;
    top: 0;
    height: 5px;
    border-radius: 3px;
    background: var(--citron);
  }
  .ouverte {
    position: absolute;
    top: 0;
    height: 5px;
    border-radius: 3px;
    background: var(--vert);
  }
  .ouverte.horsPhase {
    background: var(--citron);
  }
  .retient {
    min-width: 30px;
    text-align: right;
    font-size: 11.5px;
    font-weight: 650;
    color: var(--citron);
  }
  .large {
    display: flex;
    flex-direction: column;
    flex: none;
  }
</style>
