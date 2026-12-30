// Un LFO, tel que le bateau le montre et tel qu'on le règle : sa forme, sa vitesse (calée sur le tempo, ou libre), et où
// il en est d'après le moteur. Sans écran ; essayé dans essais/unitaires/etabli-motion.test.ts.
import { ecrire, reglage, type IdReglage } from '../../../../../../gen/registre';
import { auMorceau, dessinDe, valeurDe, type Operation, type Projet } from '../../../../../../modele';
import {
  CYCLES,
  FORME,
  hertzLibres,
  ordreDesFormes,
  periodeMs,
  type Allure,
  type TempsLfo,
} from '../../../../../ecrans/modulation/lois';
import { plusLoin, type Lfo } from './liens';

const lire = (p: Projet, tranche: number, id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
const regler = (tranche: number, id: IdReglage, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id },
  valeur,
});

// --- Sa vitesse -------------------------------------------------------------------------------------

/** Le bateau sait neuf divisions, chacune la moitié de l'autre : de huit mesures à la triple croche. Les triolets et les
 * pointées du Mac se dessinent comme la plus proche, et se lisent sous leur nom. */
export const DIVISIONS = 9;
/** La division du bateau la plus proche d'un cycle de tant de noires. */
const procheDe = (noires: number): number => Math.min(Math.max(Math.round(Math.log2(32 / noires)), 0), DIVISIONS - 1);

export function tempsDe(p: Projet, tranche: number, lfo: Lfo): TempsLfo {
  return {
    synchro: lire(p, tranche, `${lfo}.synchro`) === 1,
    division: lire(p, tranche, `${lfo}.division`),
    vitesse: lire(p, tranche, `${lfo}.vitesse`),
    rapide: lire(p, tranche, `${lfo}.rapide`) === 1,
    depart: lire(p, tranche, `${lfo}.depart`),
    phase: lire(p, tranche, `${lfo}.phase`),
    tempo: valeurDe(p, auMorceau('morceau.tempo')),
  };
}
/** Combien de tours il fait par seconde. */
export const hertz = (t: TempsLfo): number => 1000 / periodeMs(t);
/** Le rang de sa vitesse chez le bateau. */
export const rangDeLaVitesse = (t: TempsLfo): number =>
  t.synchro && t.division < DIVISIONS ? t.division : procheDe((periodeMs(t) * t.tempo) / 60_000);
/** Comment elle se lit quand le bateau n'a pas le mot : « 5.2 » (libre, en hertz), « 1/8 T » ; undefined : il l'a. */
export function motDeLaVitesse(t: TempsLfo): { readonly hertz: string } | { readonly division: string } | undefined {
  if (!t.synchro) return { hertz: ecrire(reglage('lfo1.vitesse'), hertzLibres(t)).texte };
  return t.division < DIVISIONS ? undefined : { division: reglage('lfo1.division').choix[t.division] ?? '' };
}

/** RATE tournée, calée : une division plus loin (plus : plus vite), sans faire le tour. */
export function changerDeDivision(p: Projet, tranche: number, lfo: Lfo, crans: number): Operation | null {
  const t = tempsDe(p, tranche, lfo);
  const vers = Math.min(Math.max(rangDeLaVitesse(t) + crans, 0), DIVISIONS - 1);
  return vers === t.division ? null : regler(tranche, `${lfo}.division`, vers);
}
/** Ce qui le mène à cette allure, d'où qu'il parte : calé, sur la division la plus proche ; libéré, à la même vitesse ;
 * rapide, seize fois ce qu'il faisait. « depuis » : le projet d'où l'on part, quand le geste en a déjà fait un autre. */
export function allerA(p: Projet, tranche: number, lfo: Lfo, allure: Allure, depuis = p): readonly Operation[] {
  const t = tempsDe(depuis, tranche, lfo);
  const { min, max } = reglage('lfo1.vitesse');
  const calee = allure === 'calee';
  const vers = {
    vitesse: t.synchro && !calee ? Math.min(Math.max(hertz(t), min), max) : t.vitesse,
    division: calee && !t.synchro ? rangDeLaVitesse({ ...t, rapide: false }) : t.division,
    synchro: calee ? 1 : 0,
    rapide: allure === 'rapide' ? 1 : 0,
  } as const;
  return (['vitesse', 'division', 'synchro', 'rapide'] as const).flatMap((nom) => {
    const id = `${lfo}.${nom}` as const;
    return lire(p, tranche, id) === vers[nom] ? [] : [regler(tranche, id, vers[nom])];
  });
}
/** RATE touchée : libre, elle se cale ; calée, elle se libère. */
export const caler = (p: Projet, tranche: number, lfo: Lfo): readonly Operation[] =>
  allerA(p, tranche, lfo, tempsDe(p, tranche, lfo).synchro ? 'libre' : 'calee');

// --- Sa forme ---------------------------------------------------------------------------------------

/** SHAPE : la forme d'après. Celle qu'on dessine à la main ne se choisit que si le son en a une. */
export function changerDeForme(p: Projet, tranche: number, lfo: Lfo, crans: number): Operation | null {
  const son = p.pistes[tranche]?.son;
  const id = `${lfo}.forme` as const;
  const dessinee = son !== undefined && dessinDe(son, lfo).length > 0;
  const formes = ordreDesFormes(reglage(id).choix.length).filter((f) => dessinee || f !== FORME.dessin);
  const [ici, vers] = [lire(p, tranche, id), plusLoin(formes, lire(p, tranche, id), crans)];
  return vers === null || vers === ici ? null : regler(tranche, id, vers);
}
export const estDessine = (p: Projet, tranche: number, lfo: Lfo): boolean =>
  lire(p, tranche, `${lfo}.forme`) === FORME.dessin;

// --- Où il en est -----------------------------------------------------------------------------------

/** Le moteur ne dit plus rien depuis ce temps, en secondes : il ne tourne plus. */
const MUET = 0.4;
/** Un écart plus grand, en tours : il est reparti (une note, une mesure), on y saute. */
const REPARTI = 0.2;
/** La part de l'écart qu'on rattrape à chaque fois que le moteur parle. */
const RATTRAPE = 0.3;

/**
 * Où en est un LFO, d'une image à l'autre : le moteur le dit une vingtaine de fois par seconde, de 0 à 1 ; entre deux,
 * il avance à sa vitesse. Le compte ne revient pas à zéro à chaque tour : la forme au hasard en tire un autre à chacun.
 */
export class Suite {
  #tours = 0;
  #dite: number | null = null;
  #vue = 0;
  #ditA = 0;

  /** « dite » : sa phase selon le moteur, null s'il ne tourne pas ; « hz » : ses tours par seconde ; « n » : la montre. */
  avancer(dite: number | null, hz: number, n: number): number | null {
    const dt = Math.min(Math.max(n - this.#vue, 0), 0.25);
    this.#vue = n;
    if (dite === null) {
      this.#dite = null;
      return null;
    }
    if (this.#dite === null) {
      this.#tours = Math.floor(this.#tours) + dite;
      this.#ditA = n;
    } else {
      if (n - this.#ditA < MUET) this.#tours += hz * dt;
      if (dite !== this.#dite) {
        this.#ditA = n;
        const e = dite - this.#tours;
        const ecart = e - Math.round(e);
        this.#tours += Math.abs(ecart) > REPARTI ? ecart : ecart * RATTRAPE;
      }
    }
    this.#dite = dite;
    return this.#tours;
  }
}

/** Le pas que le bateau doit lire pour être là : à ce rang de vitesse, un tour dure 128 doubles croches, 64, 32… */
export const pasDuBateau = (tours: number, rang: number): number => (tours * 4 * (CYCLES[rang] ?? 4)) % (4 * 32 * 64);
/** Le pas que la marionnette doit lire pour que son premier LFO vaille cela, de −1 à 1. */
export const pasDeLaMarionnette = (valeur: number): number =>
  (8 * (Math.asin(Math.min(Math.max(valeur, -1), 1)) + 0.6)) / (2 * Math.PI);
