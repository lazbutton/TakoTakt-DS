// TakoTakt Atelier : ce qu'on dit d'un son qui peut décrocher (S47 ; le message fils_du_son de S41).

const PHRASE = 'Des fils de calcul ne sont pas prioritaires : le son peut décrocher';

export const CHARGE = {
  /** Dans la bulle de la charge, en haut. */
  fils: PHRASE,
  /** Dans Réglages › Son, sous la taille du bloc : combien, et ce qui aide. */
  filsEtQuoiFaire: (hors: number, fils: number) =>
    `${PHRASE} (${hors} sur ${fils}). Un bloc plus grand l’évite souvent.`,
} as const;
