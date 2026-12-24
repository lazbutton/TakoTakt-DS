// TakoTakt Atelier : les textes de la feuille des sons en grand (S81). Les noms des familles et des caractères sont
// ceux de la Sonothèque (textes/sonotheque.ts) : on les lit là-bas.

import { TRANCHES } from '../../gen/registre';

/** « pour la Basse » ; la batterie prend un kit. Dans l'ordre des cinq premières tranches. */
const POUR = ['pour les Accords', 'pour la Basse', 'pour l’Arpège', 'pour la Mélodie', 'pour la Batterie'] as const;

export const SONS_COMPLET = {
  nom: 'Les sons',
  titre: 'Les sons',
  /** Une piste de plus, ou qu'on a nommée autrement que sa tranche, se dit par son nom. */
  pour: (tranche: number, remplace: string, nom: string = TRANCHES[tranche]?.nom ?? '') => {
    const dit = nom === TRANCHES[tranche]?.nom ? POUR[tranche] : undefined;
    return `${dit ?? `pour « ${nom} »`}, à la place de ${remplace}`;
  },
  fleches: { haut: '↑', bas: '↓', entree: '↵' },
  ecouter: 'écouter',
  choisirDit: 'choisir',
  fermer: 'Fermer',
  recherche: 'Chercher un son',
  exemple: 'Chercher un son, un caractère…',
  sonCaractere: 'Son caractère',
  caracteres: 'Les caractères',
  dansLaBoucle: 'tu l’entends dans la boucle',
  garder: 'Garder dans mes sons',
  garderCourt: 'Garder',
  choisir: 'Choisir',
  versions: 'La version du son',
  ds: 'DS',
  pousse: 'Poussé',
  carte: 'La carte',
  carteEtiquette: 'La carte des sons : ceux qui sont proches se ressemblent',
  voisins: (n: number) => `${n} son${n > 1 ? 's' : ''} : les voisins se ressemblent`,
  autour: 'autour de lui',
  rayon: 'Le rayon autour du son',
  bref: 'bref',
  tenu: 'tenu',
  sombre: 'sombre',
  brillant: 'brillant',
  varier: 'Varier',
  huit: 'huit autour de lui',
  encore: 'Encore',
  variations: 'Huit variations du son',
  variation: (n: number) => `Variation ${n}`,
  ecart: 'Écart',
  pourcent: (n: number) => `${n} %`,
  croiser: 'Croiser',
  quatre: 'quatre sons, un point',
  point: (x: number, y: number) => `Le point entre les quatre sons : ${x} % vers la droite, ${y} % vers le bas`,
  coin: (nom: string, part: number) => `${nom}, ${part} % : y mettre le son écouté`,
} as const;
