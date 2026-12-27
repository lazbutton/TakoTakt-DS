// TakoTakt Atelier : les textes de la feuille des sons en grand (S81). Les noms des familles et des caractères sont
// ceux de la Sonothèque (textes/sonotheque.ts) : on les lit là-bas.

import { TRANCHES } from '../../gen/registre';

/** « for Bass » ; la batterie prend un kit. Dans l'ordre des cinq premières tranches. */
const POUR = ['for Chords', 'for Bass', 'for Arp', 'for Melody', 'for Drums'] as const;

export const SONS_COMPLET = {
  nom: 'Sounds',
  titre: 'Sounds',
  /** Une piste de plus, ou qu'on a nommée autrement que sa tranche, se dit par son nom. */
  pour: (tranche: number, remplace: string, nom: string = TRANCHES[tranche]?.nom ?? '') => {
    const dit = nom === TRANCHES[tranche]?.nom ? POUR[tranche] : undefined;
    return `${dit ?? `for “${nom}”`}, instead of ${remplace}`;
  },
  fleches: { haut: '↑', bas: '↓', entree: '↵' },
  ecouter: 'listen',
  choisirDit: 'choose',
  fermer: 'Close',
  recherche: 'Search a sound',
  exemple: 'Search a sound, a character…',
  sonCaractere: 'Its character',
  caracteres: 'Characters',
  dansLaBoucle: 'you hear it in the loop',
  garder: 'Keep in My sounds',
  garderCourt: 'Keep',
  choisir: 'Choose',
  versions: 'Sound version',
  ds: 'DS',
  pousse: 'Pushed',
  carte: 'Map',
  carteEtiquette: 'The sound map: neighbors sound alike',
  voisins: (n: number) => `${n} sound${n > 1 ? 's' : ''}: neighbors sound alike`,
  autour: 'around it',
  rayon: 'Radius around the sound',
  bref: 'short',
  tenu: 'held',
  sombre: 'dark',
  brillant: 'bright',
  varier: 'Vary',
  huit: 'eight around it',
  encore: 'Again',
  variations: 'Eight variations of the sound',
  variation: (n: number) => `Variation ${n}`,
  ecart: 'Amount',
  pourcent: (n: number) => `${n}%`,
  croiser: 'Cross',
  quatre: 'four sounds, one point',
  point: (x: number, y: number) => `The point between the four sounds: ${x}% to the right, ${y}% down`,
  coin: (nom: string, part: number) => `${nom}, ${part}%: put the sound you hear here`,
} as const;
