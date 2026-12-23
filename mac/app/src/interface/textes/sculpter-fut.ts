// TakoTakt Atelier : les textes de la page « fût » de Sculpter (S79). Le nom d'un fût, d'un modèle, d'un réglage et de
// ses choix sont dans le registre (mac/contrats/) : on ne redit ici que ce qui s'écrit autrement. Pourquoi une cellule
// de la couleur est grise est dit par textes/batterie.ts, que l'ancien écran garde jusqu'à la bascule.
import { FINE } from '../../gen/registre';

/** « 300 ms », « 1,5 s ». */
const temps = (ms: number): string =>
  ms < 1000 ? `${ms}${FINE}ms` : `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}${FINE}s`;

export const SCULPTER_FUT = {
  nom: 'Le fût',
  /** Dans l'ordre des fûts : le titre de la frappe. */
  titres: ['Le Kick', 'La Caisse', 'Le Charley', 'L’Ouvert', 'Le Clap', 'Le Tom', 'La Perc', 'La Ride'],
  frappe: {
    nom: (fut: string) => `Une frappe de ${fut}`,
    duree: (ms: number) => `une frappe, de 0 à ${temps(ms)}`,
    telQuel: 'tel quel : le gris ne s’entend pas',
    graduation: (ms: number) => (ms === 0 ? '0' : temps(ms)),
    legendes: 'Ce que montre le dessin',
    corps: 'Corps',
    claque: 'Claque',
    bruit: 'Bruit',
    hauteur: 'Sa note qui chute',
    chute: 'Chute de la note',
    vitesse: 'Vitesse de la chute',
  },
  modeles: (fut: string) => `Modèle du fût ${fut}`,
  sortes: { nom: 'Comment ce son est rejoué', noms: ['Tel quel', 'Couches'] },
  faces: {
    plus: 'En plus',
    dit: 'Les réglages en plus du fût',
  },
  rangees: {
    corps: { nom: 'Corps', note: 'sa note, et sa chute', enPlus: 'son second son', ds: 'son de la DS, tel quel' },
    claque: { nom: 'Claque', note: 'le coup de baguette', enPlus: 'sa matière' },
    bruit: { nom: 'Bruit', note: 'le souffle, la peau', enPlus: 'son grain' },
    couleur: { nom: 'Couleur', note: 'la saturation, sa tranche', enPlus: 'sa saturation, son jeu' },
  },
  /** Les noms des choix en entier. */
  ondes: ['Sinus', 'Triangle', 'Carré'],
  noms: { muet: 'Couper', solo: 'Isoler', coupeBas: 'Coupe-b.' },
  couches: 'Tel quel, la DS ne joue pas les couches : le régler y passe',
  couche: 'Couches',
  scenes: {
    titre: 'Scènes',
    scene: (n: number) => `Scène ${n}`,
    joueDans: (fut: string, scene: string) => `${fut} joue dans ${scene}`,
  },
} as const;
