// TakoTakt Atelier : les textes de la feuille des sons (S67). Les noms des familles et des caractères sont ceux de
// la Sonothèque (textes/sonotheque.ts) : on les lit là-bas.

/** « Un son pour la Basse » ; la batterie prend un kit. Dans l'ordre des pistes. */
const TITRES = [
  'Un son pour les Accords',
  'Un son pour la Basse',
  'Un son pour l’Arpège',
  'Un son pour la Mélodie',
  'Un kit pour la Batterie',
] as const;

export const SONS_FEUILLE = {
  nom: 'Choisir un son',
  titre: (tranche: number) => TITRES[tranche] ?? TITRES[0],
  aLaPlace: (nom: string) => `à la place de ${nom}`,
  fleches: { haut: '↑', bas: '↓', entree: '↵' },
  ecouter: 'écouter',
  choisirDit: 'choisir',
  fermer: 'Fermer',
  familles: 'Les familles',
  tous: 'Tous les sons',
  miens: 'Mes sons',
  kitsSeuls: 'Un kit ne va qu’à la batterie',
  instrumentsAilleurs: 'Un instrument ne va pas à la batterie',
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
