// Les quatre molettes du temps (le métronome) : le tempo, le swing, la tonique, le mode. Celles de SONG, et celles de
// l'étagère d'un grand moniteur.
import type { IdReglage } from '../../../../gen/registre';
import { auMorceau } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import type { Molette, MoletteLibre } from '../../brique';

/** Le tempo et le swing tournent d'une unité par cran : ce que l'écran écrit. */
const parUn = (id: IdReglage, defaut: number): MoletteLibre => ({
  tourner: (n, g) => atelier.regler(auMorceau(id), Math.round(atelier.valeur(auMorceau(id))) + n, g),
  toucher: (deux, g) => {
    if (deux) atelier.regler(auMorceau(id), defaut, g);
  },
});

export const TEMPS: readonly Molette[] = [
  parUn('morceau.tempo', 120),
  parUn('morceau.swing', 50),
  auMorceau('morceau.tonique'),
  auMorceau('morceau.mode'),
];
