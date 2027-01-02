// TakoTakt Atelier : ce qu'on tient en jouant. Trois choses que l'écran, les contrôleurs et le moteur partagent, et
// qui ne sont pas au projet : rien ici ne s'annule, ne s'enregistre ni ne s'exporte (la banque des faders exceptée,
// gardée avec l'état de l'écran).
//
//   live.doser('echo', 0.38)       un effet dosé (les faders) : de 0 à 1, il reste où on le laisse
//   live.tenir('hachoir')          un effet tenu (les pads) : 0,5 à la souris, plus fort si l'on appuie ; 0 : lâché
//   live.lacher('hachoir')         live.toutLacher()     les huit pads      live.remettre()     tout au repos
//   live.energie = 0.5             la main sur l'énergie de la batterie : de −1 à 1, 0 au repos ; elle reste où on la laisse
//   live.relancer(true)            « Fill » tenu : à chaque prise, le fill suivant des quatre ; relancer(false) : lâché
//   live.rouler(4, 1, 3)           la caisse de la batterie roule à 1/32 (1 : 1/16, 2 : 1/24, 3 : 1/32, 4 : 1/64) ; 0 : lâchée
//   live.viser('filtre', [1, 4])   ce geste ne prend que ces pistes (leurs tranches) ; null : tout, comme au départ
//   live.incliner('echo', 'y', 0.5)    ce que fait le doigt, en travers (x) ou en hauteur (y), de −1 à 1 ; 0 : au repos
//   live.banque                    ce que règlent les huit faders de Jouer : 'volumes', 'panos', 'echo'…
//   live.moment                    où en est ce qui joue : la scène, sa mesure, celle qui suit, ce qui reste
//   live.commun                    la largeur de ce qui sort : ce que ses deux voies ont de commun, de −1 à 1
//
// Chaque dose qui change part au moteur (live_dose, S63), qui en fait douze gestes sur tout ce qui sort, et deux sur ce que
// joue la batterie (relance, energie : S301). Un moteur neuf les a toutes à zéro : quand le nôtre tombe, tout revient au
// repos ici aussi.
import type { MsgDeroule, MsgPosition } from '../../gen/protocole';
import { GESTES } from '../../gen/registre';
import {
  aUnePiste,
  aUnKit,
  auMorceau,
  BATTERIE,
  ENERGIE_MAX,
  NB_FILLS,
  TRANCHES_DE_PISTE,
  valeurDe,
  type Json,
  type Projet,
} from '../../modele';
import { EFFETS_DOSES, EFFETS_TENUS, type Banque, type EffetDose, type EffetTenu } from '../../modele/manettes/types';
import { COMPO_KITS } from '../textes/compo-kits';
import { atelier } from './atelier.svelte';
import { Garde } from './garder';
import type { Magasin } from './magasin.svelte';

export type Effet = EffetDose | EffetTenu;
/** Un geste du live, tel que le contrat le nomme : un effet, ou ce que la main change à ce que joue la batterie. */
export type Geste = Effet | 'relance' | 'energie';
/** Un fût qui roule, et tous les combien : 1 (1/16), 2 (1/24), 3 (1/32), 4 (1/64). */
export interface Rouleau {
  readonly tranche: number;
  readonly fut: number;
  readonly pas: number;
}
export const PAS_DE_ROULEAU = ['1/16', '1/24', '1/32', '1/64'] as const;
/** La dose d'un pad tenu sans qu'on sache combien l'on appuie : à la souris, au clavier. */
export const DOSE_TENUE = 0.5;

/** Ce que règlent les huit faders, dans l'ordre de l'écran. */
export const BANQUES = ['volumes', 'panos', 'echo', 'reverbe', 'macros'] as const satisfies readonly Banque[];
const uneBanque = (v: Json): v is Banque => BANQUES.some((b) => b === v);

const AU_REPOS = Object.fromEntries([...EFFETS_DOSES, ...EFFETS_TENUS].map((e) => [e, 0])) as Readonly<
  Record<Effet, number>
>;
/** Le numéro de chaque geste dans le protocole : celui du contrat, jamais recopié. */
const NUMEROS = new Map<string, number>(GESTES.map((g) => [g.id, g.n]));
export function numeroDe(effet: Geste): number {
  const n = NUMEROS.get(effet);
  if (n === undefined) throw new Error(`le geste « ${effet} » n'est pas au contrat`);
  return n;
}
/** Les gestes qui suivent un doigt en plus de leur dose (S513, moteur/src/live/LISEZMOI.md) : en travers, le côté du
 * filtre, le temps de l'écho, la fréquence, la durée ; en hauteur, la résonance, les répétitions, la finesse, la quantité. */
export const EFFETS_INCLINES = ['filtre', 'echo', 'bits', 'reverbe'] as const satisfies readonly Effet[];
export type EffetIncline = (typeof EFFETS_INCLINES)[number];
export type Axe = 'x' | 'y';
export type Doigt = Readonly<Record<Axe, number>>;
const DOIGT_AU_REPOS: Doigt = { x: 0, y: 0 };
/** Tout ce qui sort, la console de la DS comprise. */
const TOUT = 255;
/** Le masque du protocole : un bit par piste, dans l'ordre des tranches. Les huit nommées une à une font tout. */
const masqueDe = (tranches: readonly number[] | null): number =>
  tranches === null ? TOUT : TRANCHES_DE_PISTE.reduce((m, t, i) => (tranches.includes(t) ? m | (1 << i) : m), 0);
const estTenu = (e: Effet): e is EffetTenu => EFFETS_TENUS.some((t) => t === e);

/** La fin du morceau, ou aucune scène : le rang que dit alors le moteur. */
const AUCUNE = 255;

/** Où l'on en est. Les mesures se comptent dans la scène. */
export interface Moment {
  /** Le morceau, scène après scène ; la boucle (lue à Composer), qui reste sur sa scène ; ou l'arrêt. */
  readonly quoi: 'morceau' | 'boucle' | 'arret';
  /** La scène qui joue ; à l'arrêt, celle d'où l'on repartira. */
  readonly scene: number;
  /** Sa mesure, à partir de 1, et combien elle en a. */
  readonly mesure: number;
  readonly mesures: number;
  /** De 0 à 1 dans la scène. */
  readonly avance: number;
  /** Celle qui suit ; null : la fin du morceau, ou rien (la boucle). */
  readonly suivante: number | null;
  /** « suivante » a été lancée à la main : la relancer l'annule. */
  readonly demandee: boolean;
  /** Les mesures avant elle, celle-ci comprise. */
  readonly reste: number;
}

const borner = (v: number, bas: number, haut: number): number => Math.min(Math.max(v, bas), haut);
const nbScenes = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));
export const mesuresDe = (p: Projet, scene: number): number => valeurDe(p, auMorceau('scene.cycle', scene));

/** Le moment, d'après ce que dit le moteur. « deroule » : null si ce n'est pas le morceau qui joue. */
export function momentDe(
  p: Projet,
  deroule: MsgDeroule | null,
  position: MsgPosition | null,
  reprise: { readonly scene: number; readonly mesure: number },
): Moment {
  if (deroule !== null) {
    const mesures = Math.max(deroule.mesures, 1);
    return {
      quoi: 'morceau',
      scene: deroule.scene,
      mesure: Math.min(deroule.mesure + 1, mesures),
      mesures,
      avance: borner(deroule.pas_scene / (16 * mesures), 0, 1),
      suivante: deroule.suivante === AUCUNE ? null : deroule.suivante,
      demandee: deroule.demandee === 1,
      reste: deroule.reste,
    };
  }
  const n = nbScenes(p);
  if (position?.lecture === 1) {
    const scene = Math.min(position.scene, n - 1);
    const mesures = mesuresDe(p, scene);
    const mesure = position.mesure_scene % mesures;
    const demandee = position.scene_suivante !== AUCUNE;
    return {
      quoi: 'boucle',
      scene,
      mesure: mesure + 1,
      mesures,
      avance: borner((mesure + (Math.max(position.pas_morceau, 0) % 16) / 16) / mesures, 0, 1),
      suivante: demandee ? position.scene_suivante : null,
      demandee,
      reste: mesures - mesure,
    };
  }
  const scene = Math.min(reprise.scene, n - 1);
  const mesures = mesuresDe(p, scene);
  const mesure = Math.min(reprise.mesure, mesures - 1);
  return {
    quoi: 'arret',
    scene,
    mesure: mesure + 1,
    mesures,
    avance: mesure / mesures,
    suivante: scene + 1 < n ? scene + 1 : null,
    demandee: false,
    reste: mesures - mesure,
  };
}

/** Ce que dure le morceau, en mesures : ses scènes à la suite. */
export const mesuresDuMorceau = (p: Projet): number =>
  Array.from({ length: nbScenes(p) }, (_, s) => mesuresDe(p, s)).reduce((a, b) => a + b, 0);
/** Et en secondes : quatre temps par mesure. */
export const dureeDuMorceau = (p: Projet): number =>
  (mesuresDuMorceau(p) * 240) / valeurDe(p, auMorceau('morceau.tempo'));

export class Live {
  /** La dose de chacun des douze effets, de 0 (au repos) à 1. */
  doses = $state.raw<Readonly<Record<Effet, number>>>(AU_REPOS);
  /** Les effets tenus en ce moment, le dernier pris à la fin. */
  tenus = $state.raw<readonly EffetTenu[]>([]);
  /** Le fill qu'on tient, de 0 à 3 ; null : aucun. */
  fill = $state.raw<number | null>(null);
  /** Les fûts qui roulent sous un doigt. */
  rouleaux = $state.raw<readonly Rouleau[]>([]);
  /** Appelé à chaque dose qui change, avec la nouvelle. */
  auMoteur: ((geste: Geste, dose: number) => void) | null = null;
  /** Appelé quand un geste vise d'autres pistes (un bit par piste, 255 : tout), ou que son doigt bouge (axe : 0, 1). */
  auVise: ((effet: Effet, pistes: number) => void) | null = null;
  auDoigt: ((effet: Effet, axe: number, valeur: number) => void) | null = null;
  /** Appelé à chaque fût qui se met à rouler, change de pas ou se lâche (pas : 0). */
  auFut: ((r: Rouleau, velocite: number) => void) | null = null;

  private main = $state.raw(0);
  /** Celui que prendra le prochain « Fill ». */
  private fillSuivant = 0;
  /** Ce que les deux voies de la sortie ont de commun : 1, les mêmes (mono, ou le silence) ; 0, rien ; en dessous, elles
   * s'effacent l'une l'autre en mono. null : le moteur n'en a encore rien dit, le son est resté mono. */
  commun = $state.raw<number | null>(null);

  private readonly gardeBanque = new Garde<Banque>('jouer.banque', 'volumes', uneBanque);

  /** Ce que règlent les huit faders de Jouer. L'APC la lit et la change. */
  get banque(): Banque {
    return this.gardeBanque.v;
  }
  set banque(b: Banque) {
    this.gardeBanque.v = b;
  }

  /** Où en est ce qui joue. */
  readonly moment = $derived.by((): Moment =>
    momentDe(
      atelier.projet,
      atelier.joueLeMorceau ? atelier.deroule : null,
      atelier.ecoute === null ? atelier.magasin.position : null,
      atelier.reprise,
    ),
  );
  /** Sa scène, retenue à part : le moment change à chaque message du moteur, elle seulement avec la scène. Les cases de
   * LIVE la lisent, et ne se redessinent pas à chaque message. */
  readonly scene = $derived(this.moment.scene);

  /** Relie les doses au moteur de ce magasin ; rend de quoi les délier. */
  brancher(magasin: Magasin): () => void {
    this.auMoteur = (effet, dose) => {
      magasin.envoyer({ type: 'live_dose', geste: numeroDe(effet), dose });
    };
    this.auVise = (effet, pistes) => {
      magasin.envoyer({ type: 'live_viser', geste: numeroDe(effet), pistes });
    };
    this.auDoigt = (effet, axe, valeur) => {
      magasin.envoyer({ type: 'live_axe', geste: numeroDe(effet), axe, valeur });
    };
    this.auFut = (r, velocite) => {
      magasin.envoyer({ type: 'fut_rouler', ...r, velocite });
    };
    const finChangement = magasin.auChangement(() => {
      this.commun = null;
      this.remettre();
    });
    const finEcoute = magasin.entendre((m) => {
      if (m.type === 'largeur') this.commun = m.commun;
    });
    return () => {
      finChangement();
      finEcoute();
      this.auMoteur = null;
      this.auVise = null;
      this.auDoigt = null;
      this.auFut = null;
    };
  }

  /** Ce que la main ajoute à l'énergie de la batterie, de −1 (elle s'allège) à 1 ; 0 : rien. Au point près de l'énergie,
   * comme le moteur la compte. */
  get energie(): number {
    return this.main;
  }
  set energie(v: number) {
    const d = Number.isFinite(v) ? Math.round(borner(v, -1, 1) * ENERGIE_MAX) / ENERGIE_MAX : 0;
    if (d === this.main) return;
    this.main = d;
    this.auMoteur?.('energie', d);
  }

  /** Le fill qu'on tient, ou celui que prendra la prochaine prise ; de 0 à 3. */
  get fillVenu(): number {
    return this.fill ?? this.fillSuivant;
  }
  /** « Fill », tenu ou lâché. Chaque prise joue le suivant des quatre fills ; la dose dit lequel. */
  relancer(oui: boolean): void {
    if (oui === (this.fill !== null) || (oui && !aUnePiste(atelier.entendu, BATTERIE))) return;
    if (oui) {
      this.fill = this.fillSuivant;
      this.fillSuivant = (this.fillSuivant + 1) % NB_FILLS;
    } else {
      this.fill = null;
    }
    this.auMoteur?.('relance', this.fill === null ? 0 : (this.fill + 1) / NB_FILLS);
  }

  /** Les pistes que prend chaque geste, un bit chacune ; un geste qui n'y est pas prend tout. */
  private vises = $state.raw<Readonly<Partial<Record<Effet, number>>>>({});
  /** Ce que fait le doigt de chaque geste ; un geste qui n'y est pas : au repos. */
  private doigts = $state.raw<Readonly<Partial<Record<Effet, Doigt>>>>({});

  /** Ce geste ne prend plus que ces pistes (leurs tranches) : les autres ne bougent pas. null : tout ce qui sort. Tenu, il
   * passe des unes aux autres sans claquer. Rendu ou non, il garde ce qu'on lui a dit, jusqu'à remettre(). */
  viser(effet: Effet, tranches: readonly number[] | null): void {
    const pistes = masqueDe(tranches);
    if (pistes === (this.vises[effet] ?? TOUT)) return;
    this.vises = { ...this.vises, [effet]: pistes };
    this.auVise?.(effet, pistes);
  }
  /** Les tranches que prend ce geste ; null : tout ce qui sort. */
  vise(effet: Effet): readonly number[] | null {
    const pistes = this.vises[effet] ?? TOUT;
    return pistes === TOUT ? null : TRANCHES_DE_PISTE.filter((_, i) => ((pistes >> i) & 1) === 1);
  }

  /** Le doigt d'un geste, de −1 à 1 ; 0 : au repos. Seuls Filtre, Écho, Bits et Réverbe en font quelque chose. */
  incliner(effet: EffetIncline, axe: Axe, valeur: number): void {
    const v = Number.isFinite(valeur) ? borner(valeur, -1, 1) : 0;
    const avant = this.doigts[effet] ?? DOIGT_AU_REPOS;
    if (avant[axe] === v) return;
    this.doigts = { ...this.doigts, [effet]: { ...avant, [axe]: v } };
    this.auDoigt?.(effet, axe === 'x' ? 0 : 1, v);
  }
  doigt(effet: EffetIncline): Doigt {
    return this.doigts[effet] ?? DOIGT_AU_REPOS;
  }

  /** Un fût d'un kit roule à ce pas (1 à 4), ou se lâche (0). Redit, il change de pas sans repartir. */
  rouler(tranche: number, fut: number, pas: number, velocite = 100): void {
    const avant = this.rouleaux.find((r) => r.tranche === tranche && r.fut === fut);
    if ((avant?.pas ?? 0) === pas || (pas > 0 && !aUnKit(atelier.entendu, tranche))) return;
    const r = { tranche, fut, pas };
    const autres = this.rouleaux.filter((x) => x !== avant);
    this.rouleaux = pas === 0 ? autres : [...autres, r];
    this.auFut?.(r, velocite);
  }
  /** À quel pas roule ce fût ; 0 : il ne roule pas. */
  rouleDe(tranche: number, fut: number): number {
    return this.rouleaux.find((r) => r.tranche === tranche && r.fut === fut)?.pas ?? 0;
  }
  /** « Fill » et les roulements : ce qu'un doigt tient sur les fûts. L'énergie, elle, reste où on l'a mise. */
  lacherLesFuts(): void {
    this.relancer(false);
    for (const r of this.rouleaux) this.rouler(r.tranche, r.fut, 0);
  }

  /** On a dit pourquoi le Roulement qu'on tient ne fait rien : une pression de plus ne le redit pas. */
  private refuse = false;

  /** Règle un effet, dosé ou tenu. */
  doser(effet: Effet, dose: number): void {
    const d = Number.isFinite(dose) ? borner(dose, 0, 1) : 0;
    if (effet === 'roulement' && this.sansBatterie(d)) return;
    if (d === this.doses[effet]) return;
    this.doses = { ...this.doses, [effet]: d };
    if (estTenu(effet)) {
      const autres = this.tenus.filter((t) => t !== effet);
      // Appuyer plus fort ne change pas l'ordre : c'est le dernier pris qui se nomme.
      if (d === 0) this.tenus = autres;
      else if (autres.length === this.tenus.length) this.tenus = [...autres, effet];
    }
    this.auMoteur?.(effet, d);
  }
  /** Le Roulement est à la batterie de la tranche 4, jamais à un autre kit (contrats/PROJET.md). Sans elle, le moteur
   * ferait sonner une caisse que le morceau n'a pas : on ne le prend pas, et on le dit. Le lâcher passe toujours. */
  private sansBatterie(dose: number): boolean {
    const sans = dose > 0 && !aUnePiste(atelier.entendu, BATTERIE);
    if (sans && !this.refuse) atelier.annoncer(COMPO_KITS.sansBatterie);
    this.refuse = sans;
    return sans;
  }
  tenir(effet: EffetTenu, dose = DOSE_TENUE): void {
    this.doser(effet, dose);
  }
  lacher(effet: EffetTenu): void {
    this.doser(effet, 0);
  }
  /** Les huit pads, « Fill » et les fûts qui roulent : la fenêtre n'a plus la main, un contrôleur se débranche. */
  toutLacher(): void {
    for (const e of this.tenus) this.lacher(e);
    this.lacherLesFuts();
  }
  /** Tous au repos ; les fills reprennent au premier. */
  remettre(): void {
    this.toutLacher();
    for (const e of EFFETS_DOSES) this.doser(e, 0);
    for (const e of [...EFFETS_DOSES, ...EFFETS_TENUS]) this.viser(e, null);
    for (const e of EFFETS_INCLINES) for (const axe of ['x', 'y'] as const) this.incliner(e, axe, 0);
    this.energie = 0;
    this.fillSuivant = 0;
  }
}

export const live = new Live();
live.brancher(atelier.magasin);
