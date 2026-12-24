// TakoTakt Atelier : ce qu'on tient en jouant. Trois choses que l'écran, les contrôleurs et le moteur partagent, et
// qui ne sont pas au projet : rien ici ne s'annule, ne s'enregistre ni ne s'exporte (la banque des faders exceptée,
// gardée avec l'état de l'écran).
//
//   live.doser('echo', 0.38)       un effet dosé (les faders) : de 0 à 1, il reste où on le laisse
//   live.tenir('hachoir')          un effet tenu (les pads) : 0,5 à la souris, plus fort si l'on appuie ; 0 : lâché
//   live.lacher('hachoir')         live.toutLacher()     les huit pads      live.remettre()     tout au repos
//   live.banque                    ce que règlent les huit faders de Jouer : 'volumes', 'panos', 'echo'…
//   live.moment                    où en est ce qui joue : la scène, sa mesure, celle qui suit, ce qui reste
//   live.commun                    la largeur de ce qui sort : ce que ses deux voies ont de commun, de −1 à 1
//
// Chaque dose qui change part au moteur (live_dose, S63), qui en fait douze gestes sur tout ce qui sort. Un moteur neuf les
// a toutes à zéro : quand le nôtre tombe, tout revient au repos ici aussi.
import type { MsgDeroule, MsgPosition } from '../../gen/protocole';
import { GESTES } from '../../gen/registre';
import { aUnePiste, auMorceau, BATTERIE, valeurDe, type Json, type Projet } from '../../modele';
import { EFFETS_DOSES, EFFETS_TENUS, type Banque, type EffetDose, type EffetTenu } from '../../modele/manettes/types';
import { COMPO_KITS } from '../textes/compo-kits';
import { atelier } from './atelier.svelte';
import { Garde } from './garder';
import type { Magasin } from './magasin.svelte';

export type Effet = EffetDose | EffetTenu;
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
export function numeroDe(effet: Effet): number {
  const n = NUMEROS.get(effet);
  if (n === undefined) throw new Error(`le geste « ${effet} » n'est pas au contrat`);
  return n;
}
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
  /** Appelé à chaque dose qui change, avec la nouvelle. */
  auMoteur: ((effet: Effet, dose: number) => void) | null = null;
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

  /** Relie les doses au moteur de ce magasin ; rend de quoi les délier. */
  brancher(magasin: Magasin): () => void {
    this.auMoteur = (effet, dose) => {
      magasin.envoyer({ type: 'live_dose', geste: numeroDe(effet), dose });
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
    };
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
  /** Les huit pads : la fenêtre n'a plus la main, un contrôleur se débranche. */
  toutLacher(): void {
    for (const e of this.tenus) this.lacher(e);
  }
  /** Les douze au repos. */
  remettre(): void {
    this.toutLacher();
    for (const e of EFFETS_DOSES) this.doser(e, 0);
  }
}

export const live = new Live();
live.brancher(atelier.magasin);
