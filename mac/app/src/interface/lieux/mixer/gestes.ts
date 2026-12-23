// Ce que Mixer fait d'une piste : les gestes de Jouer (lieux/jouer/gestes.ts), qui savent que la batterie n'est « seule »
// que pour un de ses fûts. Les retours et le général n'en ont pas : le moteur ne les coupe pas encore (noyau/atelier.cpp
// les rend toujours entendus), leurs deux boutons sont donc grisés.
import { NOMBRES } from '../../../gen/registre';
import { COLONNES } from '../jouer/colonnes';
import {
  couper as couperLaColonne,
  estEntendue as sEntendLaColonne,
  estIsolee,
  isoler as isolerLaColonne,
} from '../jouer/gestes';
import { atelier } from '../../etat/atelier.svelte';

const piste = (t: number) => (t < NOMBRES.pistes ? COLONNES[t] : undefined);

export const estCoupee = (t: number): boolean =>
  t < NOMBRES.pistes && atelier.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0;
export function estSeule(t: number): boolean {
  const c = piste(t);
  return c !== undefined && estIsolee(c);
}

/** S'entend-elle ? Une piste d'après le moteur et la scène (comme à Jouer) ; un retour et le général, toujours. */
export function estEntendue(t: number): boolean {
  const c = piste(t);
  return c === undefined || sEntendLaColonne(c);
}

export function couper(t: number): void {
  const c = piste(t);
  if (c !== undefined) couperLaColonne(c);
}
export function isoler(t: number): void {
  const c = piste(t);
  if (c !== undefined) isolerLaColonne(c);
}
