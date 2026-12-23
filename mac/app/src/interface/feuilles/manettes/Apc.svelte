<script lang="ts">
  // L'APC mini (grille/Apc) : ce que devient chaque bouton avec Shift, et les trois vues de ses pads. Le grand dessin
  // montre Shift tenu ; les trois petits, ce que les pads montreraient dans chaque vue, sur le morceau ouvert.
  import { Cap } from '../../composants/grille';
  import { BATTERIE } from '../../../modele';
  import { IMPRIME } from '../../../modele/manettes/apc';
  import { lumieres, type Etat, type Image } from '../../../modele/manettes';
  import { TRANCHES } from '../../../gen/registre';
  import { manettes } from '../../etat/manettes.svelte';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import Dernier from './Dernier.svelte';
  import DessinApc from './DessinApc.svelte';
  import { lireApc, type VoyantsApc } from './lampes';
  import Legende from './Legende.svelte';
  import { mesuresApc } from './mesures';
  import Titre from './Titre.svelte';
  import { ETAT_DES_DEUX, fadersApc, imageDeLApp, lumieresDe, padsTenus } from './vivant';

  const T = MANETTES_PAGES.apc;
  const A = mesuresApc(46);
  const petit = mesuresApc(20);
  const z = A.zones;

  const image = $derived(imageDeLApp());
  const apc = $derived(lireApc(lumieresDe('apc', image), manettes.reglages.lumiere));
  const teinte = $derived(TRANCHES[image.colonne < 5 ? image.colonne : BATTERIE]?.teinte ?? 'rose');
  const faders = $derived(fadersApc(image));

  /** Ce que montreraient les pads dans chacune des trois vues, sur ce morceau. */
  function vue(quoi: 'scenes' | 'pas' | 'notes'): VoyantsApc {
    const etat: Etat =
      quoi === 'notes' ? { ...ETAT_DES_DEUX, apc: { ...ETAT_DES_DEUX.apc, notes: true } } : ETAT_DES_DEUX;
    const autre: Image =
      quoi === 'scenes'
        ? { ...image, lieu: 'jouer' }
        : quoi === 'pas'
          ? { ...image, lieu: 'composer', colonne: BATTERIE, page: 0 }
          : { ...image, lieu: 'composer', colonne: image.colonne === BATTERIE ? 3 : image.colonne };
    return lireApc(lumieres(etat, autre, manettes.reglages).apc, manettes.reglages.lumiere);
  }
  const vues = $derived([vue('scenes'), vue('pas'), vue('notes')]);
  const astuces = T.astuces.map(([titre, texte], k) => ({
    n: k + 1,
    teinte: ['violet', 'citron', 'vert'][k] ?? 'blanc',
    titre,
    texte,
  }));
</script>

<div class="page" style:--piste="var(--{teinte})">
  <Titre titre={T.titre} sous={T.sous} />

  <div class="rangee">
    <div class="gauche">
      <div class="cap">
        <Cap>{T.shift}</Cap>
        <span>{T.shiftDit}</span>
      </div>
      <div class="grand" style:width="{A.w + 110}px" style:height="{A.h + 44}px">
        <DessinApc
          mesures={A}
          voyants={apc}
          {faders}
          shift
          tenus={padsTenus()}
          etiquette={MANETTES_PAGES.dessins.apc}
        />
        {#each T.droite as action, k (k)}
          <span
            class="droite"
            style:left="{A.w + 12}px"
            style:top="{z.droite.y + k * (A.ph + A.g)}px"
            style:height="{A.ph}px"
          >
            <span class={['action', { libre: action === T.droite[4] }]}>{action}</span>
            <span class="imprime">{IMPRIME.droite[k]}</span>
          </span>
        {/each}
        {#each T.bas as action, k (k)}
          <span
            class="bas"
            style:left="{z.bas.x + k * (A.u + A.g) - 6}px"
            style:top="{A.h + 10}px"
            style:width="{A.u + 12}px"
          >
            <span class="action">{action}</span>
            <span class="imprime">{IMPRIME.bas[k]}</span>
          </span>
        {/each}
      </div>
      <Dernier appareil="apc" />
    </div>

    <div class="colonne">
      <div class="cap">
        <Cap>{T.vuesTitre}</Cap>
        <span>{T.vuesDit}</span>
      </div>
      <div class="vues">
        {#each T.vues as [titre, texte], i (titre)}
          {const voyants = $derived(vues[i])}
          <div class="vue" style:width="{petit.w}px" data-vue={i}>
            {#if voyants}
              <DessinApc mesures={petit} {voyants} {faders} etiquette={titre} />
            {/if}
            <strong>{titre}</strong>
            <span>{texte}</span>
          </div>
        {/each}
      </div>
      <div class="seule"><Cap>{T.seule}</Cap></div>
      <div class="astuces"><Legende points={astuces} ecart={10} /></div>
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .rangee {
    display: flex;
    align-items: flex-start;
    gap: 44px;
  }
  .gauche {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 16px;
  }
  .cap {
    display: flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }
  .cap span {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .grand {
    position: relative;
    display: flex;
    align-items: flex-start;
  }
  .droite,
  .bas {
    position: absolute;
    display: flex;
    flex-direction: column;
    white-space: nowrap;
  }
  .droite {
    justify-content: center;
  }
  .bas {
    align-items: center;
  }
  .action {
    font-size: 13px;
    font-weight: 680;
    line-height: 15px;
    color: var(--blanc);
  }
  .bas .action {
    font-size: 11.5px;
  }
  .action.libre {
    color: var(--discret);
  }
  .imprime {
    font-size: 9.5px;
    font-weight: 650;
    letter-spacing: 0.05em;
    line-height: 12px;
    color: var(--legende);
  }
  .colonne {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
  }
  .vues {
    display: flex;
    align-items: flex-start;
    gap: 22px;
    margin-top: 16px;
  }
  .vue {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .vue strong {
    font-size: 15px;
    font-weight: 720;
    color: var(--blanc);
  }
  .vue > span {
    margin-top: -7px;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
  .seule {
    margin-top: 20px;
  }
  .astuces {
    width: 620px;
    max-width: 100%;
    margin-top: 10px;
  }
</style>
