// Pour le duel, la fausse DS (../../essais/faux_ds.c) cède son ensemble : duel_radio.c en a un vrai, relié à une autre console. Le reste (la
// carte, l'horloge, le Wi-Fi, le Mac) est le sien.
#ifndef DUEL_FEINTS_H
#define DUEL_FEINTS_H
#define reseau_tache faux_reseau_tache
#define ensemble_init faux_ensemble_init
#define ensemble_mener faux_ensemble_mener
#define ensemble_chercher faux_ensemble_chercher
#define ensemble_liste faux_ensemble_liste
#define ensemble_rejoindre faux_ensemble_rejoindre
#define ensemble_rejoindre_adresse faux_ensemble_rejoindre_adresse
#define ensemble_quitter faux_ensemble_quitter
#define ensemble_etat faux_ensemble_etat
#define ensemble_texte faux_ensemble_texte
#define ensemble_par_box faux_ensemble_par_box
#define ensemble_envoyer faux_ensemble_envoyer
#define ensemble_envoi faux_ensemble_envoi
#define ensemble faux_ensemble
#endif
