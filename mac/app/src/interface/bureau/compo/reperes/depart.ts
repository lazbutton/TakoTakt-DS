// D'où se comptent les pas d'un motif pendant la lecture : du début du morceau, ou de celui de la section quand elles repartent
// (morceau.repart). Une seule fonction pour tout ce qui suit la lecture dans une phrase : la tête, le tour, le fil du son.
import { ouSuiteA } from '../../../etat/suite.svelte';

/** « pas » : la place dans le morceau, en doubles croches. En impulsions. C'est la section qui joue à ce pas-là : entre deux
 * messages du moteur, la tête passe la barre un peu avant qu'il dise la suivante. */
export const departDesMotifs = (pas: number): number => ouSuiteA(pas).motifs;
