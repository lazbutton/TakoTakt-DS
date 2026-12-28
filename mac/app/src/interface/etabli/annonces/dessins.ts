// Les quinze dessins qu'elle annonce (`ANNONCES` d'outils/maquettes_etabli/page.js).
export const ANNONCES = [
  'pieuvre-chut',
  'pieuvre-seule',
  'annonce-pousse',
  'annonce-plateau',
  'annonce-oeuf',
  'bouteille',
  'pieuvre-attend',
  'annonce-bravo',
  'pieuvre-tape',
  'annonce-cymbales',
  'annonce-cerceau',
  'annonce-balai',
  'pieuvre-enregistre',
  'pieuvre-noeud',
  'allume-reveil',
] as const;
export type Annonce = (typeof ANNONCES)[number];
