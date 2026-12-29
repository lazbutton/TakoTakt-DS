// Où l'on est dans la feuille du général : laquelle des trois sorties, la place de sa chaîne, et si l'on regarde ses niveaux
// ou sa chaîne. Rien du morceau, rien qui se garde.
import { atelier } from '../../etat/atelier.svelte';
import { rangDuRetour } from '../../etabli/sections/mix/retours';
import { bras } from '../etat.svelte';
import { libreDe, PLACES, placesDe } from '../sound/chaine';

/** Leurs tranches : 5 et 6 les retours, 7 le général. */
export const SORTIES = { general: 7, echo: 5, reverbe: 6 } as const;
export type Sortie = keyof typeof SORTIES;
export const LES_SORTIES = Object.keys(SORTIES) as readonly Sortie[];

/** La place d'où l'on part : l'effet qui fait le retour ; sinon le premier de la chaîne, ou la première place libre. */
function premiere(s: Sortie): number {
  const p = atelier.projet;
  const places = placesDe(p, SORTIES[s]);
  const sien = s === 'general' ? null : rangDuRetour(p, s);
  if (sien !== null) return sien;
  return s === 'general' ? Math.max(places.findIndex((q) => q.sorte !== null), 0) : Math.max(libreDe(places), 0); // prettier-ignore
}

class General {
  private ici = $state<Sortie>('general');
  private places = $state.raw<Readonly<Partial<Record<Sortie, number>>>>({});
  /** Le dessin du haut montre la chaîne ; sinon, les niveaux. */
  chaine = $state(false);
  /** La liste des effets est ouverte. */
  liste = $state(false);

  get sortie(): Sortie {
    return this.ici;
  }
  get tranche(): number {
    return SORTIES[this.ici];
  }
  get place(): number {
    return this.places[this.ici] ?? premiere(this.ici);
  }
  choisir(place: number): void {
    this.places = { ...this.places, [this.ici]: Math.min(Math.max(place, 0), PLACES - 1) };
    this.chaine = true;
  }
  /** Le général s'ouvre sur ce qui sort ; un retour, sur l'effet qui le fait. */
  aller(s: Sortie): void {
    this.ici = s;
    this.chaine = s !== 'general';
    this.liste = false;
    bras.croix = null;
  }
  ouvrir(): void {
    this.places = {};
    this.aller('general');
    bras.ouvrir('general');
  }
}
export const general = new General();
