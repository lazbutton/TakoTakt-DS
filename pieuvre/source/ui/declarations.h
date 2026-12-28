// TakoTakt avec la pieuvre : ce qu'un fichier de l'interface demande à un autre qui vient après lui (l'ordre est
// celui de ui.c). Une fonction qu'on se met à appeler de plus haut s'y ajoute, sous le nom de son fichier.

// sons.h
static const char *nom_son_de(int t);
static const sample_vu_t *sample_vu(void);

// live.h
static void geste(int g, bool tenu);

// page_son.h
static bool sans_effet(int id);
static const char *nom_reglage(int id);
static bool sans_son(int id);                   // lot_futs.h : ce que règle cette case n'a rien à quoi s'appliquer
static void haut_son_avant(void);
static void bande_resume(void);

// page_son_env.h
static bool haut_phare(void);

// page_sons.h
static int base_clavier(void);
static int note_piano(int px, int py);
static void page_piano(void);
static void ligne_des_sons(void);
static void vue_sons(int p, couleur_t c);

// page_futs.h
static void page_son_batterie(void);

// lot_futs.h
static int futs_etat(int fut);

// page_sample.h
static void haut_son_sample(const uint8_t *p, couleur_t c, bool eclaire);

// page_midi.h
static couleur_t couleur_session(const rtp_t *r);
static couleur_t couleur_wifi(int e);
static void texte_ip(uint32_t ip, char *b, int n);

// page_groupe.h
static couleur_t couleur_ensemble(int e);

// L'écran du haut de chaque page (ui.c les appelle)
static void haut_live(void);

// Et ceux de la page Son, onglet par onglet, vue par vue (HAUTS_SON, page_son.h) : l'écran, puis sa bande seule
static void haut_env(void), bande_env(void), haut_lfo(void), bande_lfo(void);           // page_son_env.h
static void haut_sons(void), bande_sons(void), haut_piano(void), bande_piano(void);     // page_sons.h
static void haut_fut(void), bande_fut(void);                                            // page_futs.h
static void haut_sample(void), bande_sample(void);                                      // page_sample.h
static void haut_grain(void), bande_grain(void);                                        // lot_grain.h

// page_jouer.h
static void pad(int k);

// lot_nuage.h (page_tenir.h les appelle)
static uint32_t nuage_au_doigt(uint32_t s);     // où est le stylet sur son carré, dans la signature s
static bool nuage_haut(void);                   // vrai : le dessin du haut est le sien

// gestes.h
static void changer_page(int page);
static void sauver_config(void);
static void lecture(void);
static void appuyer(int id);
static void apprendre(void);

// miroir.h
static void texte_recu(char *d, const uint8_t *s, int n);

// ui.c
static void entre_deux(void);
static void son_ailleurs(void);

// passages.h
static void passer(int quel, const char *mot, const char *quoi, int valeur);
static void passer_etire(int piste, int mesures);
