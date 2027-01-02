// Où l'on écrit : dans COMPOSE, la section choisie ; ailleurs, la lettre qui joue (null).
import { bureau } from '../../etat.svelte';
import { compose } from '../etat.svelte';

export const sectionEcrite = (): number | null => (bureau.lieu === 'compose' ? compose.section : null);
