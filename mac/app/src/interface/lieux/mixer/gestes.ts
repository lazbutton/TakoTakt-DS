// Couper et écouter seule une tranche de Mixer. Une piste passe par les gestes de Jouer (lieux/jouer/gestes.ts), qui savent
// que la batterie est « seule » aussi par un de ses fûts ; un retour et le général, par leur réglage. La règle est celle du
// moteur (noyau/atelier.cpp, « De même entre les deux retours ») : un retour écouté seul fait taire l'autre et le son des
// pistes, qui l'alimentent toujours ; une piste écoutée seule en même temps garde le sien.
import { NOMBRES, type IdReglage } from '../../../gen/registre';
import { COLONNES } from '../jouer/colonnes';
import {
  couper as couperLaColonne,
  estEntendue as sEntendLaColonne,
  estIsolee,
  isoler as isolerLaColonne,
} from '../jouer/gestes';
import { atelier } from '../../etat/atelier.svelte';

const RETOURS = [5, 6] as const;
const GENERAL = 7;

const piste = (t: number) => (t < NOMBRES.pistes ? COLONNES[t] : undefined);
const coche = (t: number, id: IdReglage): boolean => atelier.valeur({ tranche: t, rang: 0, id }) !== 0;
const unRetourSeul = (): boolean => RETOURS.some((r) => coche(r, 'tranche.solo'));
const unePisteSeule = (): boolean => COLONNES.slice(0, NOMBRES.pistes).some(estIsolee);

export const estCoupee = (t: number): boolean => coche(t, 'tranche.muet');
/** Le général ne l'est jamais : tout y passe déjà. */
export function estSeule(t: number): boolean {
  const c = piste(t);
  return c !== undefined ? estIsolee(c) : t !== GENERAL && coche(t, 'tranche.solo');
}

/** Son propre son s'entend-il ? Une piste d'après le moteur et la scène (comme à Jouer). */
export function estEntendue(t: number): boolean {
  const c = piste(t);
  if (c !== undefined) return sEntendLaColonne(c) && (!unRetourSeul() || unePisteSeule());
  return t !== GENERAL && unRetourSeul() ? estSeule(t) : !estCoupee(t);
}

export function couper(t: number): void {
  const c = piste(t);
  if (c !== undefined) couperLaColonne(c);
  else atelier.basculer(t, 'tranche.muet');
}
export function isoler(t: number): void {
  const c = piste(t);
  if (c !== undefined) isolerLaColonne(c);
  else if (t !== GENERAL) atelier.basculer(t, 'tranche.solo');
}
