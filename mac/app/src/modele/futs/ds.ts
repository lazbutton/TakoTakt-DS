// Quels modèles d'un fût sont ceux de la DS. Les quatre premiers, et ceux qu'elle a gagnés depuis
// (une cinquantaine par fût) : au bout de la liste, après les quatre de l'Atelier, pour qu'un rang déjà écrit dans un
// morceau garde son sens. Le moteur dit la même chose dans batterie/son_ds.h (modele_de, est_de_la_ds).
const PREMIERS = 4;
const DE_L_ATELIER = 4;

/** Ce modèle (`fut.modele`) est-il un son de la DS ? */
export const estDeLaDs = (modele: number): boolean => modele < PREMIERS || modele >= PREMIERS + DE_L_ATELIER;

/** Le modèle qui est le son `son` de la batterie de la DS (son rang chez elle, depuis 0). */
export const modeleDuSonDs = (son: number): number => (son < PREMIERS ? son : son + DE_L_ATELIER);
