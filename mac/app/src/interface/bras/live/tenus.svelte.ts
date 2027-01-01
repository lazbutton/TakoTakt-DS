// Ce qu'un doigt tient en LIVE, et ce qui le lâche. Rien n'en va au morceau.
//
//   surface.poser(place, numero)     le doigt sur TOUCH : l'effet choisi, sur les bras qu'on vise
//   prendre('break')                 un des quatre gestes du bas ; rend de quoi le lâcher
//   toutRendre()                     tout, quoi qu'en disent les doigts encore posés
//
// Un doigt levé, repris par le système, l'app passée derrière, le téléphone tourné : les doigts se lèvent tous
// (doigts.ts, « toutLever »), et chacun rend ce qu'il tenait. Changer de page, de mode ou ouvrir une feuille rend tout
// aussi, le doigt encore posé : il ne tiendra plus rien avant de s'être levé.
//
// Ce qui est tenu se lit dans « live », jamais ici : un moteur neuf a tout au repos, et l'écran le montre.
import { untrack } from 'svelte';

import { aUnePiste, BATTERIE, valeurDe } from '../../../modele';
import type { EffetTenu } from '../../../modele/manettes/types';
import { atelier } from '../../etat/atelier.svelte';
import { DOSE_TENUE, live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { vibration } from '../../etabli/bande/vibration.svelte';
import { bras } from '../etat.svelte';
import { knobs } from './knobs.svelte';
import { volumes } from './volumes.svelte';
import { demander, EFFET, type GesteDuDoigt, type Place } from './loi';

// --- Les quatre du bas -----------------------------------------------------------------------------------------

export const TENUS = ['break', 'roll', 'stutter', 'wash'] as const;
export type Tenu = (typeof TENUS)[number];
/** STUTTER : la double croche d'avant le geste, qui tourne. WASH : ce qui passe entre dans un écho qui ne s'éteint pas. */
const DU_BAS: Readonly<Record<Tenu, EffetTenu>> = {
  break: 'break',
  roll: 'roulement',
  stutter: 'gel',
  wash: 'infini',
};
export const estTenu = (q: Tenu): boolean => live.doses[DU_BAS[q]] > 0;
/** ROLL fait rouler la caisse de la batterie : sans elle, il n'y a rien à tenir. */
export const sePrend = (q: Tenu): boolean => q !== 'roll' || aUnePiste(atelier.projet, BATTERIE);

/** Combien de doigts tiennent chacun, et le tour : tout rendu, les doigts d'avant ne comptent plus. */
const combien: Record<Tenu, number> = { break: 0, roll: 0, stutter: 0, wash: 0 };
let tour = 0;
/** Un geste joué à la main n'attend pas son lot. */
function doser(effet: EffetTenu, dose: number): void {
  live.doser(effet, dose);
  magasin.presser();
}
export function prendre(q: Tenu): () => void {
  const sien = tour;
  if (combien[q]++ === 0) doser(DU_BAS[q], DOSE_TENUE);
  let fini = false;
  return () => {
    if (fini || sien !== tour) return;
    fini = true;
    if (--combien[q] === 0) doser(DU_BAS[q], 0);
  };
}

// --- Le doigt sur le son ---------------------------------------------------------------------------------------

/** Une piste du côté DS sonne dans la console, mêlée aux autres : elle ne se vise pas. */
export const seVise = (tranche: number): boolean =>
  valeurDe(atelier.projet, { tranche, rang: 0, id: 'piste.cote' }) === 1;

class Surface {
  /** L'effet choisi. */
  geste = $state.raw<GesteDuDoigt>('filter');
  /** Où est le doigt ; null : il n'y en a pas. */
  place = $state.raw<Place | null>(null);
  /** Les tranches qu'on a choisies, telles quelles : un bras a pu s'en aller depuis. */
  private choisies = $state.raw<readonly number[]>([]);
  /** Le geste (doigts.ts) du doigt qui mène : un second posé sur la surface attend qu'il soit parti. */
  private mene: number | null = null;

  /** Les bras qu'on vise ; aucun : tout ce qui sort. */
  readonly vises = $derived(this.choisies.filter((t) => atelier.places.includes(t) && seVise(t)));
  /** Ceux qu'on touche, un à un : les visés, sinon tous ceux qui se visent. */
  readonly touches = $derived(this.vises.length > 0 ? this.vises : atelier.places.filter(seVise));
  /** Vise ce bras, ou y renonce. Un doigt posé passe des uns aux autres. */
  viser(tranche: number): void {
    const la = this.vises.includes(tranche);
    this.choisies = la ? this.vises.filter((t) => t !== tranche) : [...this.vises, tranche];
    if (this.place !== null) this.dire(this.place);
  }
  choisir(geste: GesteDuDoigt): void {
    knobs.fermer();
    if (geste === this.geste) return;
    const { place } = this;
    this.taire();
    this.geste = geste;
    // Le doigt encore posé passe d'un effet à l'autre.
    if (place !== null) this.dire(place);
    this.place = place;
  }

  /** Le doigt se pose, ou bouge. */
  poser(place: Place, numero: number, debut: boolean): void {
    if (debut && this.mene === null) this.mene = numero;
    if (this.mene !== numero) return;
    this.place = place;
    this.dire(place);
  }
  /** Un doigt s'en va ; « reste » : celui qui menait est-il encore là ? */
  lever(reste: (numero: number) => boolean): void {
    if (this.mene !== null && !reste(this.mene)) this.lacher();
  }
  /** Le lâche ; un doigt encore posé ne mène plus. */
  lacher(): void {
    this.mene = null;
    if (this.place === null) return;
    this.taire();
    this.place = null;
  }
  private dire(place: Place): void {
    const effet = EFFET[this.geste];
    const { dose, x, y } = demander(this.geste, place);
    live.viser(effet, this.vises.length === 0 ? null : this.vises);
    live.incliner(effet, 'x', x);
    live.incliner(effet, 'y', y);
    live.doser(effet, dose);
    magasin.presser();
  }
  /** La dose suffit : l'écho et la réverbe finissent seuls, là où le doigt les a laissés. */
  private taire(): void {
    live.doser(EFFET[this.geste], 0);
    magasin.presser();
  }

  /** La page s'ouvre : le moteur construit de quoi viser maintenant, pas sous le doigt (9 ms, 30 Mo). Il lui faut une
   * piste ; un effet que personne ne tient ici la prend, à dose nulle. */
  chauffer(): void {
    const premiere = atelier.places.find(seVise);
    if (premiere !== undefined) live.viser('flanger', [premiere]);
  }
  /** La page se quitte : les pistes et le doigt sont rendus. */
  ranger(): void {
    this.lacher();
    live.viser('flanger', null);
    for (const effet of Object.values(EFFET)) {
      live.viser(effet, null);
      live.incliner(effet, 'x', 0);
      live.incliner(effet, 'y', 0);
    }
  }
}
export const surface = new Surface();

/** Tant que la page des KNOBS est là : BACK rend ce qu'on avait en y arrivant, et un autre morceau repart du sien. */
export function suivreKnobs(): () => void {
  knobs.repartir();
  return magasin.suivreEnvois((m) => {
    if (m.type === 'projet_debut') queueMicrotask(() => knobs.repartir());
  });
}

// --- Tout rendre -----------------------------------------------------------------------------------------------

export function toutRendre(): void {
  tour++;
  for (const q of TENUS) {
    if (combien[q] > 0) doser(DU_BAS[q], 0);
    combien[q] = 0;
  }
  surface.lacher();
  knobs.finir();
  volumes.finir();
}

/** Suit l'écran tant que les bras sont là (poser.ts) ; rend de quoi arrêter, tout rendu. */
export const suivreLeLive = (): (() => void) =>
  $effect.root(() => {
    // La scène qu'on a demandée part, à sa mesure : le doigt l'apprend. Celle qui vient d'elle-même ne dit rien.
    let attendue: number | null = null;
    $effect(() => {
      const { demandee, joue } = atelier;
      if (attendue !== null && demandee === null && joue && live.moment.scene === attendue) vibration.coup();
      attendue = demandee;
    });
    $effect(() => {
      void [bras.mode, bras.onglet, bras.feuille];
      return () => untrack(toutRendre);
    });
    $effect(() => {
      if (bras.onglet !== 'touch') return;
      // Un moteur neuf a oublié : on recommence.
      void magasin.moteur;
      untrack(() => surface.chauffer());
      return () => untrack(() => surface.ranger());
    });
    $effect(() => {
      // KNOBS resté choisi : revenir à la page, ou ouvrir un autre morceau, c'est l'ouvrir de nouveau.
      if (bras.onglet !== 'touch') return;
      return untrack(suivreKnobs);
    });
  });
