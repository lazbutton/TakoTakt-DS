// TakoTakt Lab sur l'iPhone : sa console.
//
// La bibliothèque du Lab (la cible TakoTaktLab du projet Xcode) compile le
// Lab comme sa ROM : labo/source/ (moins ds/ et main.c), le cœur de TakoTakt
// DS et images.c, avec LABO, SAMPLES et NB_VOIX_MAX=32. Le matériel
// est celui de l'app : console.c, son.c et liste.c de TakoTakt DS, compilés
// ici une seconde fois pour le Lab (sa boucle, son anneau du son, sa liste de
// dessin, qui contient dessin.c), et micro.c.
//
// Les deux jeux compilent le même cœur avec des options différentes, et
// chacun a son état : la bibliothèque cache tous ses symboles (compilée avec
// les symboles privés, fondue en un seul objet), sauf ce que la coque
// appelle : lab_… de Pont.h.

#include "../TakoTaktDS/console.c"
