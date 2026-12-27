// La fenêtre au morceau des planches, sans planche à comparer : les essais dans la galerie y partent (outils/galerie.ts
// ne les compte pas parmi les vues : essais/app/grille-vues.test.ts ne les compare à rien).
import type { VueGrille } from './types';

export const VUES: readonly VueGrille[] = [
  { nom: 'Socle', planche: 'grille/Main', zones: {} },
  { nom: 'Mixer', planche: 'grille/Main', etat: { tiroir: 'mixage' }, zones: {} },
  { nom: 'SocleMelodie', planche: 'grille/Main', etat: { piste: 3 }, zones: {} },
];
