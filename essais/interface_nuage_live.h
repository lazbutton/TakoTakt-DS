// Essai d'interface, fiche E12 de PLAN-SAMPLER.md (source/ds/ui_nuage_live.h) :
// Live › Gestes : le nuage au doigt, le gel, le bégaiement.
//
// Un fragment d'interface.c, qui l'inclut juste avant main : tout ce qu'il
// définit plus haut se voit d'ici (VERIFIER, titre, demarrer, image, attendre,
// touche, stylet, toucher, toucher_en_tenant, present, regler, capture,
// verifier_ecrans, verifier_projet, cibles_compo, ouvrir_projet, sons_du_lab,
// poser_sample…). verifier_ecrans() compare les deux écrans à un dessin
// complet : appelle-le après chaque geste, puis capture("…") (les captures
// vont dans essais/captures/ : regarde-les). Le miroir : mène par la box et
// garde tes pages (garder_page), puis rejoins un faux chef qui les montre
// (faux_chef_miroir) et compare l'écran du bas, comme essai_miroir.

// Tes parcours. main l'appelle avant essai_cibles et les gestes au hasard :
// commence par titre("…") et demarrer(), comme les autres essais.
static void essai_nuage(void)
{
}

// Tes pages de Compo, une par une : cibles_compo("…") vérifie qu'aucune cible
// n'y est sous 24 × 22. essai_cibles l'appelle à sa fin, en Compo, et attend
// que tu rendes l'écran en Compo.
static void cibles_nuage(void)
{
}
