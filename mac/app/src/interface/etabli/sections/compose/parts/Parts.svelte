<!--
  PARTS : le morceau de gauche à droite, un gué. Une pierre par scène ; elle est sur celle qu'on entend, rebondit à chaque
  temps et saute sur la suivante quand la partie finit. Toucher une pierre y va, toucher la sienne lit ou arrête, tirer
  une pile ajoute ou retire une piste, toucher le nombre change la longueur ; la pierre en pointillé est celle que l'app
  propose. Le dessin : ecrans/gue.ts ; les gestes : gestes.ts.
-->
<script lang="ts">
  import { untrack } from 'svelte';

  import { reglage } from '../../../../../gen/registre';
  import { auMorceau } from '../../../../../modele';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { live } from '../../../../etat/live.svelte';
  import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
  import { ETABLI_PARTS as T } from '../../../../textes/etabli-parts';
  import { battement } from '../../../battement.svelte';
  import { partieQuiTourne } from '../../../boucle.svelte';
  import BriqueLibre from '../../../BriqueLibre.svelte';
  import { margeDe } from '../../../brique';
  import type { Geste } from '../../../ecrans/doigt';
  import { dessiner as dessinerLeGue, EAU, ECART, type Pierre } from '../../../ecrans/gue';
  import { Images } from '../../../images.svelte';
  import type { Pose } from '../../../places';
  import { allonger, empiler, ici, laProposee, lesParties, poser, toucher } from './gestes';

  /** « mene » : faux sur l'étagère d'un grand moniteur, qui les montre à côté d'autre chose. */
  const { pose, mene = true }: { pose: Pose; mene?: boolean } = $props();

  // Tant qu'on est aux parties, lire lit le morceau, partie après partie, et non la boucle.
  $effect(() => (mene ? atelier.menerLeMorceau() : undefined));

  /** Un bond d'une pierre à l'autre, en secondes ; puis l'eau se referme. */
  const BOND = 0.34;
  const APRES = 1.8;
  let bond = $state.raw<{ readonly de: number; readonly t0: number } | null>(null);
  const seconde = (): number => performance.now() / 1000;
  const enBond = (): boolean => bond !== null && seconde() - bond.t0 < BOND * APRES;
  const images = new Images(enBond);

  const marge = $derived(margeDe(pose.largeur));
  const p = $derived(atelier.projet);
  const parties = $derived(lesParties(p));
  const propose = $derived(laProposee(p));
  const la = $derived(Math.min(ici(), parties.length - 1));
  const ton = $derived(
    (['morceau.tonique', 'morceau.mode'] as const)
      .map((id) => reglage(id).choix[atelier.valeur(auMorceau(id))] ?? '')
      .join(' ')
      .toUpperCase(),
  );
  /** Celle qu'on tire ; null : aucune. */
  let vif = $state<number | null>(null);

  // Elle change de pierre autrement qu'au bout de sa partie (on l'a touchée, on en a retiré une) : un bond.
  let avant = untrack(() => la);
  $effect(() => {
    const vers = la;
    if (vers === avant) return;
    const auBout = untrack(() => atelier.joue && vers === avant + 1 && finit);
    if (!auBout && avant < parties.length) {
      bond = { de: avant, t0: seconde() };
      battement.reveiller();
    }
    avant = vers;
  });
  // La partie où l'on était n'est plus là (une annulation) : la dernière.
  $effect(() => {
    if (!atelier.joue && (atelier.deroule?.scene ?? 0) >= parties.length) atelier.partirDe(parties.length - 1);
  });

  let pierres: readonly Pierre[] = [];
  /** Sa partie finissait à la dernière image : elle était déjà en l'air vers la suivante. */
  let finit = false;

  /** Où en est la partie, en doubles croches : la position du battement, qui avance à chaque image, ramenée au début de la
   * scène. Le moteur dit les deux ensemble, à une mesure ronde près. */
  function pasDeLaPartie(): number {
    const { position } = atelier.magasin;
    const m = live.moment;
    if (!atelier.joue || position === null) return 0;
    const depuis = 16 * Math.round((m.avance * m.mesures * 16 - position.pas_morceau) / 16);
    return Math.min(Math.max((battement.direct?.pas ?? 0) + depuis, 0), m.mesures * 16 - 0.01);
  }

  function dessiner(toile: Fine): void {
    void images.n;
    const m = live.moment;
    const pas = pasDeLaPartie();
    const v = bond === null ? null : { de: Math.min(bond.de, parties.length - 1), v: (seconde() - bond.t0) / BOND };
    // Au bout de sa partie, elle saute sur la suivante ; pas si l'on reste, ni si l'on en a lancé une autre.
    const reste = partieQuiTourne.tourne || (m.suivante !== null && m.suivante !== la + 1);
    finit = !reste && m.mesures * 16 - pas <= 4;
    pierres = dessinerLeGue(toile, {
      ton,
      parties,
      ici: la,
      propose,
      joue: atelier.joue,
      pas,
      boucle: reste,
      bond: v !== null && v.v < APRES ? v : null,
      vif,
      suite: atelier.demandee === la ? null : atelier.demandee,
    });
  }

  function appui(x: number, y: number): Geste | null {
    const w = pierres.find((q) => Math.abs(x - q.x) <= ECART / 2);
    if (w === undefined || y < 12) return null;
    if (w.neuf === true) return { tape: poser };
    // Sous l'eau : son nom et son nombre de mesures.
    if (y > EAU + 2) return { tape: () => allonger(w.i) };
    let tirer: ((ty: number) => void) | null = null;
    return {
      bouge: (_x, _y, _dx, _dy, _tx, ty) => {
        tirer ??= empiler(w.i);
        vif = w.i;
        tirer(ty);
      },
      fin: () => (vif = null),
      tape: () => toucher(w.i),
    };
  }
</script>

<div
  class="parts"
  data-parties={parties.length}
  data-ici={la}
  data-propose={propose?.nom ?? ''}
  style:padding="{marge / 2}px {marge}px"
>
  <BriqueLibre
    largeur={pose.largeur - 2 * marge}
    hauteur={pose.hauteur - marge}
    echelle={(pose.largeur - 2 * marge) / 128}
    {dessiner}
    {appui}
    etiquette={T.nom}
  />
</div>

<style>
  .parts {
    display: grid;
    box-sizing: border-box;
  }
</style>
