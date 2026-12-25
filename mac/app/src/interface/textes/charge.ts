// TakoTakt Atelier : ce qu'on dit d'un son qui peut décrocher (S47 ; le message fils_du_son de S41).

const PHRASE = 'Some audio threads are not real-time: the sound may drop out';

export const CHARGE = {
  /** Dans la bulle de la charge, en haut. */
  fils: PHRASE,
  /** Dans Réglages › Son, sous la taille du bloc : combien, et ce qui aide. */
  filsEtQuoiFaire: (hors: number, fils: number) => `${PHRASE} (${hors} of ${fils}). A bigger buffer often avoids it.`,
} as const;
