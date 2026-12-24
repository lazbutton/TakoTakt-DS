// TakoTakt Atelier : ce que Réglages dit de plus dans la nouvelle fenêtre (S82). Le reste : reglages.ts et claviers.ts,
// communs aux deux interfaces.
import { FINE } from '../../gen/registre';

const s = (n: number): string => (n > 1 ? 's' : '');
const bpm = (tempo: number): string => `${tempo.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${FINE}BPM`;

export const REGLAGES_GRILLE = {
  /** Ce que l'ancienne barre montrait toujours. */
  enCeMoment: 'En ce moment',
  calcul: (pour100: number, voix: number) => `calcul du son ${pour100}${FINE}% · ${voix} voix`,
  decrochages: (n: number) => `${n} décrochage${s(n)}`,
  horloge: {
    titre: 'L’horloge',
    qui: 'Qui mène le tempo',
    noms: ['INT', 'EXT'],
    interne: 'Le morceau, à son tempo',
    aucune: 'Rien n’arrive : le morceau attend une horloge MIDI',
    recue: (tempo: number) => `${bpm(tempo)} reçus, elle attend son départ`,
    suivie: (tempo: number) => `${bpm(tempo)} reçus, le morceau suit`,
    peutMener: 'L’horloge d’un clavier ne mène le morceau qu’en EXT.',
  },
  /** Ce qui s'ajoute aux touches de textes/reglages.ts. */
  touches: [
    ['Tab', 'De Compo à Live, et retour'],
    ['⌃Tab, ⌃⇧Tab', 'Aller d’une partie de la fenêtre à l’autre'],
    ['⌥Tab, ⇧Tab', 'Aller d’un réglage à l’autre'],
    ['Échap', 'Fermer une feuille, un tiroir, renoncer'],
    ['Flèches, Entrée, Suppr', 'Aller dans une grille, poser, retirer'],
    ['⌘A, ⌘C, ⌘X, ⌘V', 'Choisir tous les pas ; copier, couper, coller les choisis'],
    ['Maj en réglant', 'Dix fois plus fin'],
    ['Option-clic sur un réglage', 'Sa valeur de départ'],
  ],
} as const;
