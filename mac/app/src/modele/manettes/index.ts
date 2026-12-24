// Ce que les deux jeux d'appareils disent sans les rôles : ce qu'on reçoit, reconnaître un port, lire ses octets. Les
// rôles (ce que fait chaque bouton, les lumières) sont à compo/index.ts. Le mode d'emploi : LISEZMOI.md.
export * from './types';
export { depuisOctets, reconnaitre, SURFACE, type PortReconnu } from './profils';
export { ADIEU, commandeDe } from './compo/roles';
export { IMPRIME } from './apc';
export { TEINTES_TENUS } from './teintes';
