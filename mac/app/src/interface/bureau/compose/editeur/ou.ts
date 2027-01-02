// Où l'on écrit : dans COMPOSE, la section choisie, et de même dans SOUND et MIX quand on y va de lui (un pad y écrit encore) ;
// ailleurs, la lettre qui joue (null).
import { atelier } from '../../../etat/atelier.svelte';
import { bureau } from '../../etat.svelte';
import { compose } from '../etat.svelte';

export function sectionEcrite(): number | null {
  const { lieu } = bureau;
  const deLui = lieu !== 'compo' && lieu !== 'live' && atelier.meneLeMorceau;
  return lieu === 'compose' || deLui ? compose.section : null;
}
