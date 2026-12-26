// Les manettes et leurs rôles : tout s'importe d'ici. Le mode d'emploi : LISEZMOI.md.
export * from './types';
export { ETAT_NEUF } from './etat';
export { ecartDesLumieres, lumieres, placeNeuve } from './lumieres';
export { ADIEU, brancher, commandeDe, debrancher, recevoir } from './roles';
export { TEINTES, TEINTES_DES_FUTS } from './teintes';
export {
  cadreDesPads,
  clavier,
  DROITE,
  faderDe,
  futDeRangee,
  HUIT_DU_FUT,
  kitEnMain,
  moletteDe,
  roleDuBas,
  sortesPermises,
  surfaceDuMinilab,
  vueDesPads,
  type VueDesPads,
} from './vues';
// Ce qui ne dépend pas des rôles : reconnaître un appareil, lire ses octets.
export { IMPRIME } from '../apc';
export { depuisOctets, reconnaitre, SURFACE, type PortReconnu } from '../profils';
export {
  APPAREILS,
  EFFETS_DOSES,
  EFFETS_TENUS,
  type Appris,
  type Banque,
  type Commande,
  type EffetDose,
  type EffetTenu,
  type Evenement,
  type Exclusif,
  type Fader,
  type Lumiere,
  type Lumieres,
  type Message,
  type NomAppareil,
  type NoteDeGrille,
  type Octets,
  type Touche,
} from '../types';
