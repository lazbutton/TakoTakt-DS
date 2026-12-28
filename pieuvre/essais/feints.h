// La fausse DS (../../essais/faux_ds.c) ne sait pas tout feindre du réseau : ni un Wi-Fi qui échoue, ni un chef perdu, ni un chef muet. Pour
// `commun`, elle est compilée avec ces noms-là, et commun_midi.h met les vrais devant : d'ordinaire ils rendent ce qu'elle dit, sinon l'état
// qu'on veut regarder.
#ifndef FEINTS_H
#define FEINTS_H
#define reseau_etat faux_reseau_etat
#define reseau_texte faux_reseau_texte
#define reseau_ip faux_reseau_ip
#define reseau_liste faux_reseau_liste
#define reseau_paquets faux_reseau_paquets
#define reseau_tache faux_reseau_tache
#define ensemble_etat faux_ensemble_etat
#define ensemble_texte faux_ensemble_texte
#endif
