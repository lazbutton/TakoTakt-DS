// UNE PRISE GARDE SON NIVEAU jusque sur un bras. FILES met tout fichier à hauteur des sons de l'app ; une prise qu'on vient de
// ranger, elle, s'y donne telle qu'elle est entrée. Tant que l'app reste ouverte : reprise plus tard dans la liste, c'est un
// fichier comme un autre.
import type { SonAMoi } from '../../../pont/api';

const telles = new Set<string>();
const cle = ({ chemin, modifie }: SonAMoi): string => `${chemin} ${modifie}`;
export const garderTelle = (x: SonAMoi): void => void telles.add(cle(x));
export const estTelle = (x: SonAMoi): boolean => telles.has(cle(x));
