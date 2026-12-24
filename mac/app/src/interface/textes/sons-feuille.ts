// TakoTakt Atelier : les textes de la feuille des sons (S67). Les noms des familles et des caractères sont ceux de
// la Sonothèque (textes/sonotheque.ts) : on les lit là-bas.
import { TRANCHES } from '../../gen/registre';

/** « Un son pour la Basse » ; un kit prend un kit. Dans l'ordre des cinq premières tranches. */
const TITRES = [
  'Un son pour les Accords',
  'Un son pour la Basse',
  'Un son pour l’Arpège',
  'Un son pour la Mélodie',
  'Un kit pour la Batterie',
] as const;

export const SONS_FEUILLE = {
  nom: 'Choisir un son',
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
    return batterie ? `Un kit pour « ${nom} »` : `Un son pour « ${nom} »`;
  },
  aLaPlace: (nom: string) => `à la place de ${nom}`,
  fleches: { haut: '↑', bas: '↓', entree: '↵' },
  ecouter: 'écouter',
  choisirDit: 'choisir',
  fermer: 'Fermer',
  familles: 'Les familles',
  tous: 'Tous les sons',
  miens: 'Mes sons',
  kitsSeuls: 'Un kit ne va qu’à une batterie',
  instrumentsAilleurs: 'Un instrument ne va pas à une batterie',
  recherche: 'Chercher un son',
  exemple: 'Chercher un son, un caractère…',
  caracteres: 'Les caractères',
  liste: 'Les sons',
  ds: 'DS',
  pousse: 'Poussé',
  ecoute: 'écoute',
  rien: 'Aucun son ne répond',
  rienAMoi: 'Rien encore dans Mes sons',
  version: 'Version',
  versions: 'La version du son',
  macros: 'Ses huit macros',
  macro: (n: number) => `Macro ${n}`,
  varier: 'Varier',
  encore: 'Encore',
  variations: 'Huit variations du son',
  variation: (n: number) => `Variation ${n}`,
  dansLaBoucle: 'Tu l’entends dans la boucle, sans le charger',
  annuler: 'Annuler',
  choisir: 'Choisir',
} as const;
