<!--
  CHORDS : un arc. Plus l'accord est loin de la tonique, plus la corde est tirée ; la tirer change l'accord. En bas, les
  accords du morceau, quatre à la fois : on en touche un, ou l'on glisse de l'un à l'autre. En pointillé, celui que l'app
  essaierait à cette place. Le dessin : ecrans/arc.ts ; ce qu'on y fait : accords.ts, avec CHORD, qui règle le même.
-->
<script lang="ts">
  import { atelier } from '../../../../etat/atelier.svelte';
  import { lecture } from '../../../../ecrans/morceau/lecture.svelte';
  import { oreille } from '../../../../../modele';
  import { nouveauGeste } from '../../../../composants/gestes';
  import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
  import { ETABLI_ACCORDS as T } from '../../../../textes/etabli-chords';
  import BriqueLibre from '../../../BriqueLibre.svelte';
  import { margeDe } from '../../../brique';
  import { dessiner as dessinerLArc, type Zone } from '../../../ecrans/arc';
  import type { Geste } from '../../../ecrans/doigt';
  import type { Pose } from '../../../places';
  import { choisir, nombreDAccords, PAR_PAGE, prendre, rangAuPas, rangChoisi, tendre } from './accords';

  const { pose }: { pose: Pose } = $props();

  const p = $derived(atelier.projet);
  const marge = $derived(margeDe(pose.largeur));
  const large = $derived(pose.largeur - 2 * marge);
  const accords = $derived(oreille.lesAccords(p));
  const choisi = $derived(rangChoisi());
  const premier = $derived(Math.floor(choisi / PAR_PAGE) * PAR_PAGE);
  const vus = $derived(accords.slice(premier, premier + PAR_PAGE));
  const mieux = $derived(vus.map((_, i) => oreille.accordQuiIraitMieux(p, premier + i)));
  const pages = $derived(Math.ceil(nombreDAccords(p) / PAR_PAGE));
  /** Celui qu'on entend ; −1 : à l'arrêt. */
  const joue = $derived(
    lecture.joue && atelier.ecoute === null ? rangAuPas(p, lecture.position?.pas_morceau ?? 0) : -1,
  );

  /** La tension, pendant qu'on tire la corde. */
  let tire = $state<number | undefined>(undefined);
  let zone: Zone | null = null;

  function dessiner(toile: Fine): void {
    const x = mieux[choisi - premier] ?? null;
    const vu = joue - premier;
    zone = dessinerLArc(toile, {
      accords: vus.map((a) => a.nom),
      tensions: vus.map((a) => a.tension),
      choisi: choisi - premier,
      // Un accord qui joue et qu'on ne voit pas : aucun de ceux-ci ne s'allume.
      joue: joue < 0 ? -1 : vu >= 0 && vu < PAR_PAGE ? vu : PAR_PAGE,
      propose: x === null ? null : [x.accord.nom, x.accord.tension],
      tire,
      aide: mieux.flatMap((m, i) => (m === null ? [] : [i])),
      ...(pages > 1 ? { page: `${premier / PAR_PAGE + 1}/${pages}` } : {}),
    });
  }

  /** La corde va de la maison au plus loin sur cette part de l'écran. */
  const COURSE = 0.234;
  /** Sous cette hauteur, la ligne des accords ; et la largeur de l'un d'eux. */
  const [LIGNE, COLONNE] = [43, 32];
  function appui(x: number, y: number): Geste | null {
    if (zone !== null && x > zone.x && x < zone.x + zone.l && y > zone.y && y < zone.y + zone.h)
      return { tape: prendre };
    if (y > LIGNE) {
      const i = premier + Math.min(Math.max(Math.floor(x / COLONNE), 0), PAR_PAGE - 1);
      return {
        // Glisser le long de la ligne mène d'un accord au suivant, d'une page à l'autre.
        bouge: (_x, _y, _dx, _dy, tx) => {
          const vers = Math.min(Math.max(i + Math.round((tx / large) * PAR_PAGE), 0), accords.length - 1);
          if (vers !== rangChoisi()) choisir(vers);
        },
        tape: () => {
          if (i < accords.length) choisir(i);
        },
      };
    }
    const depart = accords[choisi]?.tension ?? 0;
    const geste = nouveauGeste();
    return {
      bouge: (_x, _y, _dx, _dy, tx) => {
        tire = Math.min(Math.max(depart - tx / (large * COURSE), 0), 1);
        tendre(tire, geste);
      },
      fin: () => (tire = undefined),
    };
  }
</script>

<div
  class="arc"
  data-accords={accords.map((a) => a.nom).join(' ')}
  data-choisi={choisi}
  data-mieux={mieux[choisi - premier]?.mot ?? ''}
  style:padding="{marge / 2}px {marge}px"
>
  <BriqueLibre
    largeur={large}
    hauteur={pose.hauteur - marge}
    echelle={large / 128}
    {dessiner}
    {appui}
    etiquette={T.accords}
  />
</div>

<style>
  .arc {
    display: grid;
    box-sizing: border-box;
  }
</style>
