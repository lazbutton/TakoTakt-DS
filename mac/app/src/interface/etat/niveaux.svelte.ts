// Les niveaux tels qu'on les montre : ils montent d'un coup et redescendent doucement. Le moteur en dit
// de nouveaux trente fois par seconde, et se tait au repos : c'est la boucle d'image qui les descend.
import { suivre } from '../composants/boucle';
import type { Niveau } from '../../gen/protocole';
import { BATTERIE } from '../../modele';
import type { MessageDuMoteur } from '../../pont/api';

/** Le bas de la rangée de diodes, en dB. */
const BAS = -48;
/** La descente, en dB par seconde. */
const CHUTE = 40;
/** Sous cela, rien ne sonne. */
export const SILENCE = -200;

/** La place d'un niveau sur sa rangée de diodes, de 0 à 1. */
export const placeDuNiveau = (db: number): number => Math.min(Math.max((db - BAS) / -BAS, 0), 1);

type Voies = readonly (readonly [number, number])[];
const voiesDe = (tranches: readonly Niveau[]): Voies => tranches.map((t) => [t.crete_g, t.crete_d]);
type Futs = Readonly<Record<number, readonly number[]>>;
const MUETTE = [SILENCE, SILENCE] as const;

export class Niveaux {
  /** Les deux voies de chaque tranche, en dB. */
  tranches = $state.raw<Voies>([]);
  /** La plus haute crête du général depuis le début de la lecture, en dB. */
  crete = $state(SILENCE);

  /** La crête de chaque fût d'un kit, par la tranche de sa piste, en dB. */
  futs = $state.raw<Futs>({});

  private vus: Voies = [];
  private futsVus: Futs = {};
  /** Les huit premières tranches, et celles d'après (les pistes de plus), que dit un autre message. */
  private premieres: Voies = [];
  private suite: Voies = [];
  private arret: (() => void) | null = null;
  private avant: number | null = null;

  /** Un message du moteur : seuls les niveaux comptent. */
  readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'niveaux') {
      this.premieres = voiesDe(m.tranches);
      this.futsVus = { ...this.futsVus, [BATTERIE]: m.futs };
      this.crete = Math.max(this.crete, ...(this.premieres.at(7) ?? []));
    } else if (m.type === 'niveaux_suite') {
      const avant = Array.from({ length: m.premiere }, () => MUETTE);
      this.suite = [...avant, ...voiesDe(m.tranches)];
    } else if (m.type === 'niveaux_futs') {
      this.futsVus = { ...this.futsVus, [m.tranche]: m.futs };
    } else return;
    this.vus = [...this.premieres, ...this.suite.slice(this.premieres.length)];
    this.arret ??= suivre(this.descendre);
  };

  /** La lecture repart : la crête aussi. */
  recommencer(): void {
    this.crete = SILENCE;
  }

  /** Le moteur est tombé : plus rien ne sonne. */
  eteindre(): void {
    this.vus = this.premieres = this.suite = [];
    this.futsVus = {};
    this.crete = SILENCE;
  }

  /** À chaque image. */
  readonly descendre = (instant: number): void => {
    const pas = this.avant === null ? 0 : ((instant - this.avant) / 1000) * CHUTE;
    this.avant = instant;
    let bouge = false;
    const n = Math.max(this.vus.length, this.tranches.length);
    /** Vers ce que dit le moteur : d'un coup s'il faut monter, doucement s'il faut descendre. */
    const vers = (cible: number, montre: number): number => {
      const v = Math.max(cible, montre - pas);
      if (v > cible && v > BAS) bouge = true;
      return v > BAS ? v : SILENCE;
    };
    this.tranches = Array.from({ length: n }, (_, t) => {
      const un = (voie: 0 | 1): number => vers(this.vus[t]?.[voie] ?? SILENCE, this.tranches[t]?.[voie] ?? SILENCE);
      return [un(0), un(1)] as const;
    });
    this.futs = Object.fromEntries(
      Object.keys(this.futsVus).map((t) => {
        const [vus, montres] = [this.futsVus[Number(t)] ?? [], this.futs[Number(t)] ?? []];
        return [t, vus.map((v, f) => vers(v, montres[f] ?? SILENCE))];
      }),
    );
    // Au repos, la boucle s'arrête : rien ne tourne quand rien ne bouge.
    if (bouge || pas === 0) return;
    this.arret?.();
    this.arret = null;
    this.avant = null;
  };
}
