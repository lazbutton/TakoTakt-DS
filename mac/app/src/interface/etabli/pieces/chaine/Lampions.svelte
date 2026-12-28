<!--
  La chaîne d'une tranche : la guirlande de lampions, une place par effet. On touche un lampion, c'est lui qu'on règle ;
  on le tire le long du fil, il change de place et le son avec lui, d'un seul geste. SLOT, EFFECT, AMOUNT et MIX, ses
  quatre molettes, sont à gestes.ts. La même pour une piste, un retour, le général.
-->
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { CHAINE as T } from '../../../textes/etabli-effects';
  import { nouveauGeste } from '../../../composants/gestes';
  import { margeDe, surLaDalle } from '../../brique';
  import Brique from '../../Brique.svelte';
  import type { Pose } from '../../places';
  import { choisir, emmener, molettesDeLaChaine, placeDe, type Chaine } from './gestes';
  import { effetDe, estUnPlugin, lampionPres, lampionSous } from './loi';
  import { pageDesLampions } from './pages';

  interface Props {
    chaine: Chaine;
    pose: Pose;
  }
  const { chaine, pose }: Props = $props();

  /** Avant, un appui n'est pas encore un glissé ; en points de la page. */
  const LOIN = 6;
  const place = $derived(placeDe(chaine));

  /** Le lampion qu'on tient ; « seul » : il ne se déplace pas (une place vide, un plugin). */
  let tenu: { doigt: number; x0: number; ici: number; geste: number; seul: boolean; loin: boolean } | null = null;

  const point = (e: PointerEvent): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return surLaDalle(e.clientX - r.left, e.clientY - r.top, r.width, r.height, margeDe(pose.largeur));
  };
  /** Avant la brique : sur le fil, c'est un lampion qu'on prend ; ailleurs, une molette. */
  function appui(e: PointerEvent): void {
    if (e.button !== 0 || tenu !== null) return;
    const sous = lampionSous(...point(e), place);
    if (sous === null) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const effet = effetDe(atelier.projet, chaine.tranche, sous);
    const seul = effet === null || estUnPlugin(effet);
    tenu = { doigt: e.pointerId, x0: e.clientX, ici: sous, geste: nouveauGeste(), seul, loin: false };
    choisir(chaine, sous);
  }
  function bouge(e: PointerEvent): void {
    if (tenu?.doigt !== e.pointerId) return;
    if (!tenu.loin && Math.abs(e.clientX - tenu.x0) < LOIN) return;
    tenu.loin = true;
    if (tenu.seul) return;
    const vers = lampionPres(point(e)[0], tenu.ici);
    if (vers === tenu.ici) return;
    emmener(chaine, tenu.ici, vers, tenu.geste);
    tenu.ici = vers;
  }
  function leve(e: PointerEvent): void {
    if (tenu?.doigt === e.pointerId) tenu = null;
  }
</script>

<div
  class="lampions"
  role="group"
  aria-label={T.chaine}
  data-place-choisie={place}
  onpointerdowncapture={appui}
  onpointermove={bouge}
  onpointerup={leve}
  onpointercancel={leve}
>
  <Brique
    id={chaine.id}
    page={pageDesLampions(chaine.tranche, place)}
    molettes={molettesDeLaChaine(chaine)}
    largeur={pose.largeur}
    ou={pose.ou}
    dire={T.chaine}
  />
</div>

<style>
  .lampions {
    display: grid;
    touch-action: none;
  }
</style>
