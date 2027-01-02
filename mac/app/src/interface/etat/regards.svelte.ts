// Ce qu'un écran regarde du moteur : l'onde à chaque étage d'une piste, ses modulations, les spectres. Le moteur ne
// les calcule que sur demande (« ecoute »), et une seule demande vaut pour toute l'app : un écran dit ici ce qu'il
// regarde en arrivant, et le retire en partant (regarder.svelte.ts).
import type { MsgEnveloppes, Niveau } from '../../gen/protocole';
import type { MessageDeLInterface } from '../../pont/api';
import type { Magasin } from './magasin.svelte';

export interface Regard {
  /** La piste dont on veut les sondes et les modulations. */
  sondes?: number | undefined;
  spectres?: boolean | undefined;
  /** La tranche dont on veut le spectre avant et après ses effets. */
  effets?: number | undefined;
  /** La tranche dont on veut le niveau à chaque étage de la voix et de la chaîne, et où en sont les enveloppes. */
  mesures?: number | undefined;
  /** Ce que chaque tranche prend de calcul. */
  charge?: boolean | undefined;
}

/** Aucune tranche (ecoute.sondes). */
const AUCUNE = 255;

/** Ce que font les modulations d'une piste, en ce moment. */
export interface Modulations {
  /** Où en est chaque LFO dans son cycle, de 0 à 1 ; null : il ne tourne pas. */
  phases: readonly (number | null)[];
  /** Ce que vaut chacun, de −1 à 1. */
  valeurs: readonly number[];
  /** Le niveau du suiveur, de 0 à 1. */
  suiveur: number;
}

/** Le niveau le long d'une tranche, avant son fader. */
export interface NiveauxDesEtages {
  /** Par étage, dans l'ordre des sondes, jusqu'à ce qui entre dans les effets (3) ; l'étage 0 ne se mesure pas. */
  etapes: readonly Niveau[];
  /** Après chaque emplacement de la chaîne. */
  effets: readonly Niveau[];
}

export class Regards {
  private readonly liste: Regard[] = [];
  private sondes = AUCUNE;
  private spectres = 0;
  private effets = AUCUNE;
  private mesures = AUCUNE;
  private charge = 0;

  constructor(private readonly m: Magasin) {}

  /** Regarde ; rend de quoi arrêter. De deux regards sur les sondes, le dernier l'emporte. */
  ajouter(r: Regard): () => void {
    this.liste.push(r);
    this.dire();
    return () => {
      const i = this.liste.indexOf(r);
      if (i >= 0) this.liste.splice(i, 1);
      this.dire();
    };
  }

  /** Ce qu'il faut redire à un moteur neuf, après le projet ; rien, quand personne ne regarde. */
  messages(): MessageDeLInterface[] {
    this.sondes = AUCUNE;
    this.spectres = 0;
    this.effets = AUCUNE;
    this.mesures = AUCUNE;
    this.charge = 0;
    return this.changements();
  }

  /** L'onde à cet étage du fil de la piste ; null : on ne l'a pas, ou rien n'y sonne. */
  onde(tranche: number, etage: number): readonly number[] | null {
    const s = this.m.sondes;
    const points = s?.tranche === tranche ? s.etages[etage]?.points : undefined;
    return points === undefined || points.length < 2 ? null : points;
  }

  /** Les modulations de la piste ; null : le moteur n'en a rien dit. */
  modulations(tranche: number): Modulations | null {
    const m = this.m.modulations;
    if (m?.tranche !== tranche) return null;
    return { phases: m.phases.map((p) => (p < 0 ? null : p)), valeurs: m.valeurs, suiveur: m.suiveur };
  }

  /** Le spectre d'une tranche, en dB par bande ; null : on ne l'a pas. */
  spectre(tranche: number): readonly number[] | null {
    // Les tranches d'après le général arrivent à part (spectres_suite).
    const suite = this.m.spectresSuite;
    const courbe =
      suite !== null && tranche >= suite.premiere
        ? suite.tranches[tranche - suite.premiere]
        : this.m.spectres?.tranches[tranche];
    const points = courbe?.points;
    // Un dernier était en route quand on a cessé de regarder : arrivé après coup, il resterait. Cela se demande en dernier :
    // un écran qui lit ceci avant d'avoir dit qu'il regarde doit avoir lu le magasin, sinon rien ne le redessine.
    if (this.spectres === 0) return null;
    return points === undefined || points.length === 0 ? null : points;
  }

  /** Le spectre de cette tranche avant ses effets et après eux, en dB par bande ; null : on ne l'a pas. */
  spectreDesEffets(tranche: number): { readonly avant: readonly number[]; readonly apres: readonly number[] } | null {
    const s = this.m.spectreEffets;
    return s?.tranche !== tranche || s.avant.length === 0 ? null : s;
  }

  /** Le niveau après chaque étage et chaque effet de cette tranche, en dB (−200 : rien) ; null : on ne l'a pas. */
  niveaux(tranche: number): NiveauxDesEtages | null {
    const n = this.m.niveauxEtages;
    return n?.tranche === tranche ? n : null;
  }

  /** Où en est chaque enveloppe de la dernière note de cette tranche (volume, filtre, mod) ; null : on ne l'a pas. */
  enveloppes(tranche: number): Pick<MsgEnveloppes, 'segments' | 'places' | 'niveaux'> | null {
    const e = this.m.enveloppes;
    return e?.tranche === tranche ? e : null;
  }

  /** La part du temps disponible que prend chaque tranche, de 0 à 1 ; null : on ne l'a pas. */
  get chargeDesTranches(): readonly number[] | null {
    return this.m.chargeBras;
  }

  private dire(): void {
    for (const m of this.changements()) this.m.envoyer(m);
  }
  private changements(): MessageDeLInterface[] {
    return [...this.changementsDuSon(), ...this.changementDesMesures()];
  }
  /** Ce qu'« ecoute_mesures » demande. Un moteur qui ne la connaît pas l'ignore, et rien n'en vient. */
  private changementDesMesures(): MessageDeLInterface[] {
    const mesures = this.liste.findLast((r) => r.mesures !== undefined)?.mesures ?? AUCUNE;
    const charge = this.liste.some((r) => r.charge === true) ? 1 : 0;
    if (mesures === this.mesures && charge === this.charge) return [];
    if (mesures !== this.mesures) this.m.niveauxEtages = this.m.enveloppes = null;
    if (charge !== this.charge) this.m.chargeBras = null;
    this.mesures = mesures;
    this.charge = charge;
    return [{ type: 'ecoute_mesures', tranche: mesures, charge }];
  }
  private changementsDuSon(): MessageDeLInterface[] {
    const m = this.changement();
    const effets = this.liste.findLast((r) => r.effets !== undefined)?.effets ?? AUCUNE;
    if (effets === this.effets) return m === null ? [] : [m];
    this.effets = effets;
    this.m.spectreEffets = null;
    const e: MessageDeLInterface = { type: 'ecoute_effets', tranche: effets };
    return m === null ? [e] : [m, e];
  }

  /** Ce qui change de la demande ; ce qu'on ne regarde plus s'oublie : gardé, il mentirait au retour. */
  private changement(): MessageDeLInterface | null {
    const sondes = this.liste.findLast((r) => r.sondes !== undefined)?.sondes ?? AUCUNE;
    const spectres = this.liste.some((r) => r.spectres === true) ? 1 : 0;
    if (sondes === this.sondes && spectres === this.spectres) return null;
    if (sondes !== this.sondes) {
      this.m.sondes = null;
      this.m.modulations = null;
    }
    if (spectres !== this.spectres) this.m.spectres = this.m.spectresSuite = null;
    this.sondes = sondes;
    this.spectres = spectres;
    return { type: 'ecoute', sondes, spectres };
  }
}

/** Les bandes d'un spectre vont de 20 Hz à 20 kHz, à parts égales en octaves (mac/moteur/src/mixage/spectre.h). */
export const SPECTRE = { de: 20, a: 20_000 } as const;
