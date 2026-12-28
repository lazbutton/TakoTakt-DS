// Ce que LIVE règle et qui n'est pas une adresse du morceau : les quatre effets dosés, la scène qu'on lance, l'écoute
// seule, combien de pistes jouent. Les effets passent par « live » (etat/live.svelte.ts) : rien n'en va au morceau.
import type { Adresse, Operation } from '../../../../modele';
import type { EffetDose, EffetTenu } from '../../../../modele/manettes/types';
import { atelier } from '../../../etat/atelier.svelte';
import { DOSE_TENUE, live } from '../../../etat/live.svelte';
import { estCoupee, estSeule } from '../../../modes/zones/pistes/gestes';
import { nomsDesScenes } from '../../../pupitre/morceau';
import type { MoletteLibre } from '../../brique';
import { isoler } from '../../pieces/pistes';

/** Les deux rubans, dans l'ordre de leurs molettes (DU_LIVE de pupitre/pages.ts). */
export const RUBANS = {
  ruban: ['roulement', 'gel', 'hachoir', 'infini'],
  ruban2: ['break', 'bits', 'flanger', 'grains'],
} as const satisfies Readonly<Record<string, readonly EffetTenu[]>>;

/** Un effet dosé : il reste où on le laisse ; deux touchers le rendent au repos. */
export const doser = (effet: EffetDose): MoletteLibre => ({
  tourner: (crans) => live.doser(effet, live.doses[effet] + crans / 100),
  toucher: (deux) => {
    if (deux) live.doser(effet, 0);
  },
});

/** Ce qu'il faut glisser pour aller d'un bout à l'autre d'un effet tenu, en points. */
const COURSE = 160;
/** Un effet tenu l'est toujours un peu : c'est le doigt levé qui le rend à zéro, jamais un glissé. */
const AU_MOINS = 0.05;
/** La dose d'un effet tenu, d'après ce que le doigt a glissé depuis la prise. */
export const doseTenue = (points: number): number => Math.min(Math.max(DOSE_TENUE + points / COURSE, AU_MOINS), 1);

/** SOLO : la piste choisie seule, ou toutes. */
export const ecouterSeule: MoletteLibre = {
  choix: true,
  tourner(crans) {
    if (crans > 0 !== estSeule(atelier.piste)) isoler(atelier.piste);
  },
  toucher: () => isoler(atelier.piste),
};

// --- ARMS : les pistes entrent l'une après l'autre -------------------------------------------------

/** Jusqu'à quelle place les pistes jouent : le rang de la dernière qui n'est pas coupée ; 0 : aucune. */
export const brasTendus = (): number => atelier.places.findLastIndex((t) => !estCoupee(t)) + 1;
/** N'en laisse jouer que les « n » premières. Seules celles qu'on franchit changent : une piste coupée à la main, plus
 * bas, le reste. */
function tendre(n: number, geste: number): void {
  const [avant, l] = [brasTendus(), atelier.places];
  const apres = Math.min(Math.max(n, 1), l.length);
  if (apres === avant) return;
  const adresse = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.muet' });
  const operations = l
    .slice(Math.min(avant, apres), Math.max(avant, apres))
    .map((t): Operation => ({ op: 'regler', adresse: adresse(t), valeur: apres > avant ? 0 : 1 }));
  atelier.faire({ op: 'ensemble', nom: 'bras', operations }, geste);
}
export const bras: MoletteLibre = {
  choix: true,
  tourner: (crans, geste) => tendre(brasTendus() + crans, geste),
  toucher: (deux, geste) => {
    if (deux) tendre(atelier.places.length, geste);
  },
};

// --- La scène d'après --------------------------------------------------------------------------------

/**
 * NEXT : tournée pendant que ça joue, elle demande la scène au moteur, qui la fait partir à sa mesure ; à l'arrêt, elle la
 * choisit seulement. Touchée, elle la lance (à l'arrêt, le morceau part d'elle), ou annule celle qui attendait.
 */
export class Suivante implements MoletteLibre {
  readonly choix = true;
  /** Ce qu'on vient de choisir et que le moteur n'a pas encore dit ; null : on montre ce qu'il dit. */
  private choisie = $state<number | null>(null);

  /** La scène que montre la roue. */
  get visee(): number {
    const { suivante, scene } = live.moment;
    return this.choisie ?? suivante ?? scene;
  }
  readonly tourner = (crans: number): void => {
    const n = nomsDesScenes(atelier.projet).length;
    const k = Math.min(Math.max(this.visee + crans, 0), n - 1);
    if (k === this.visee) return;
    this.choisie = k;
    if (atelier.joue) atelier.lancerScene(k);
  };
  readonly toucher = (): void => {
    atelier.lancerScene(this.visee);
    this.choisie = null;
  };
  /** Le moteur a dit la suite, ou la lecture vient de changer : c'est lui qu'on montre. */
  oublier(): void {
    this.choisie = null;
  }
}
