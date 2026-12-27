// TakoTakt Atelier : les textes de la feuille des sons (S67). Les noms des familles et des caractères sont ceux de
// la Sonothèque (textes/sonotheque.ts) : on les lit là-bas.
import { TRANCHES } from '../../gen/registre';

/** « A sound for Bass » ; un kit prend un kit. Dans l'ordre des cinq premières tranches. */
const TITRES = [
  'A sound for Chords',
  'A sound for Bass',
  'A sound for Arp',
  'A sound for Melody',
  'A kit for Drums',
] as const;

export const SONS_FEUILLE = {
  nom: 'Choose a sound',
  /** Une piste de plus, ou qu'on a nommée autrement que sa tranche, se dit par son nom. */
  titre: (
    tranche: number,
    nom: string = TRANCHES[tranche]?.nom ?? '',
    batterie = TRANCHES[tranche]?.id === 'batterie',
  ) => {
    const dit = TITRES[tranche];
    // Un kit à la tranche d'un instrument ne prend pas le titre de celui-ci, même nommé comme lui.
    const aSaTranche = batterie === (TRANCHES[tranche]?.id === 'batterie');
    if (dit !== undefined && aSaTranche && nom === TRANCHES[tranche]?.nom) return dit;
    return batterie ? `A kit for “${nom}”` : `A sound for “${nom}”`;
  },
  aLaPlace: (nom: string) => `instead of ${nom}`,
  fleches: { haut: '↑', bas: '↓', entree: '↵' },
  ecouter: 'listen',
  choisirDit: 'choose',
  fermer: 'Close',
  familles: 'Families',
  tous: 'All sounds',
  miens: 'My sounds',
  kitsSeuls: 'A kit only goes on drums',
  instrumentsAilleurs: 'An instrument doesn’t go on drums',
  recherche: 'Search a sound',
  exemple: 'Search a sound, a character…',
  caracteres: 'Characters',
  liste: 'Sounds',
  ds: 'DS',
  pousse: 'Pushed',
  ecoute: 'listening',
  rien: 'No sound matches',
  rienAMoi: 'Nothing in My sounds yet',
  version: 'Version',
  versions: 'Sound version',
  macros: 'Its eight macros',
  macro: (n: number) => `Macro ${n}`,
  varier: 'Vary',
  encore: 'Again',
  variations: 'Eight variations of the sound',
  variation: (n: number) => `Variation ${n}`,
  dansLaBoucle: 'You hear it in the loop, without loading it',
  annuler: 'Cancel',
  choisir: 'Choose',
} as const;
