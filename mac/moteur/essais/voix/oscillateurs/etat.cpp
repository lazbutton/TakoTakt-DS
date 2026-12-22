// TakoTakt Atelier : ce que les oscillateurs gardent et rendent d'une note à l'autre. L'unisson, la
// phase libre ou recalée, le même fichier pour le même projet, des lots de toute taille, et la
// robustesse : n'importe quels réglages, sans jamais un nombre qui n'en est pas un.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>

#include "essai.h"
#include "noyau/outils.h"
#include "voix/oscillateurs/outils_osc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

ESSAI(osc_l_unisson_ecarte_et_etale_ses_unites) {
    // Trois sinus, à −20, 0 et +20 centièmes, chacun au gain de la DS pour trois voix (80 / 128).
    const double f = hz_de(81);
    Seul s;
    s.regler("osc1.onde", SINUS);
    s.regler("osc1.unisson", 3);
    s.regler("osc1.ecart", 20);
    s.regler("osc1.stereo", 100);
    s.note(81);
    const Son son = tenu(s, 4);
    const double bas = f * std::exp2(-20.0 / 1200), haut = f * std::exp2(20.0 / 1200);
    // À gauche : l'unité du bas et celle du centre ; à droite : celle du centre et celle du haut.
    VERIFIER_PROCHE(raie_db(son.g, 48000, bas), en_db(0.625), 0.05);
    VERIFIER_PROCHE(raie_db(son.g, 48000, f), en_db(0.625), 0.05);
    VERIFIER(raie_db(son.g, 48000, haut) < -80);
    VERIFIER_PROCHE(raie_db(son.d, 48000, haut), en_db(0.625), 0.05);
    VERIFIER(raie_db(son.d, 48000, bas) < -80);
    // Sans largeur, tout est au centre : les deux côtés sont les mêmes, au bit près.
    s.regler("osc1.stereo", 0);
    s.note(81);
    const Son centre = tenu(s, 1);
    VERIFIER(nul_db(centre.g, centre.d) == SILENCE_DB);
    // À moitié : l'autre côté à la moitié.
    s.regler("osc1.stereo", 50);
    s.note(81);
    VERIFIER_PROCHE(raie_db(tenu(s, 4).g, 48000, haut), en_db(0.625 * 0.5), 0.05);
    // Les gains de la DS pour 1 à 4 voix, et sept unités aux bonnes hauteurs.
    const double gains[5] = {0, 1, 0.75, 0.625, 0.546875};
    for (int n = 1; n <= 4; n++) {
        Seul t;
        t.regler("osc1.onde", SINUS);
        t.regler("osc1.unisson", n);
        t.regler("osc1.ecart", 30);
        t.note(81);
        const double plus_basse = n > 1 ? f * std::exp2(-30.0 / 1200) : f;
        VERIFIER_PROCHE(raie_db(tenu(t, 4).g, 48000, plus_basse), en_db(gains[n]), 0.05);
    }
    Seul sept;
    sept.regler("osc1.onde", SINUS);
    sept.regler("osc1.unisson", 7);
    sept.regler("osc1.ecart", 48);
    sept.note(93);
    const Signal g = tenu(sept, 4).g;
    for (int u = 0; u < 7; u++) VERIFIER(raie_db(g, 48000, hz_de(93) * std::exp2((16.0 * u - 48) / 1200)) > -9);
}

ESSAI(osc_la_phase_est_libre_ou_recalee) {
    auto rendu = [](int phase, std::uint64_t graine) {
        Seul s;
        s.regler("osc1.phase", phase);
        s.regler("osc1.unisson", 3);
        s.regler("osc1.ecart", 12);
        s.note(60, graine);
        return s.rendre(0.2);
    };
    // Recalée : toute note commence pareil. Libre : chaque note à sa phase, mais la même pour la même graine.
    VERIFIER(empreinte(rendu(1, 1)) == empreinte(rendu(1, 2)));
    VERIFIER(empreinte(rendu(0, 1)) != empreinte(rendu(0, 2)));
    VERIFIER(empreinte(rendu(0, 7)) == empreinte(rendu(0, 7)));
    // Recalée, la première unité part de zéro : un sinus commence par monter depuis zéro.
    Seul s;
    s.garder_haut(true);
    s.regler("osc1.onde", SINUS);
    s.regler("osc1.phase", 1);
    s.note(60);
    s.rendre(0.01);
    VERIFIER(std::fabs(s.haut()[2]) < 0.01 && s.haut()[40] > s.haut()[2]);
}

ESSAI(osc_une_note_liee_ou_reprise_continue_son_onde) {
    // Une note liée (Legato) ou reprise (Mono) ne fait rien repartir : le même son que si la hauteur
    // avait seulement changé.
    for (int cas = 0; cas < 2; cas++) {
        Seul a, b;
        for (Seul* s : {&a, &b}) {
            s->regler("osc1.unisson", 2);
            s->regler("osc1.ecart", 9);
            s->regler("melange.sub", 40);
            s->note(60, 3);
            s->rendre(0.1);
        }
        a.note(67, 99, cas == 0, cas == 1);
        b.hauteur(67);
        VERIFIER(empreinte(a.rendre(0.1)) == empreinte(b.rendre(0.1)));
    }
}

ESSAI(osc_le_meme_son_quelle_que_soit_la_taille_des_lots) {
    // Tout bouge (la hauteur, les niveaux, la torsion, l'écart), dans chaque mode : des lots de 16 trames
    // ou de 5 rendent le même son. C'est ce qui permet à une note de tomber n'importe où. Le même à
    // l'arrondi près (−350 dB), pas au bit près : une correction qui déborde sur le lot suivant y est
    // ajoutée avant les ondes des autres unités, et l'ordre d'une somme change son dernier chiffre.
    for (int mode : {MIX, SYNC, FM, ANNEAU}) {
        Son sons[2];
        int k = 0;
        for (int lot : {16, 5}) {
            Seul s(48000, lot);
            s.regler("melange.mode", mode);
            s.regler("osc2.onde", CARRE);
            s.regler("osc1.torsion", mode == FM ? PLI : LARGEUR);
            s.regler("osc2.torsion", SYNCHRO);
            s.regler("osc1.unisson", 3);
            s.regler("osc2.unisson", 2);
            s.regler("melange.sub", 30);
            s.regler("melange.sub_onde", 1);
            s.regler("melange.bruit", 20);
            s.regler("melange.bruit_sorte", 2);
            s.note(64, 5);
            sons[k++] = s.rendre(0.3, [&](double t) {
                s.hauteur(64 + 30 * t);
                s.regler("melange.osc2", 100 * t);
                s.regler("melange.fm", 150 * t);
                s.regler("osc1.quantite", 300 * t);
                s.regler("osc2.quantite", 100 - 200 * t);
                s.regler("osc1.ecart", 100 * t);
                s.regler("osc1.stereo", 300 * t);
                s.regler("melange.bruit_frequence", 200 + 20000 * t);
            });
        }
        VERIFIER(nul_db(sons[0].g, sons[1].g) < -300 && nul_db(sons[0].d, sons[1].d) < -300);
    }
}

ESSAI(osc_tout_reglage_donne_un_son_fini) {
    // Des réglages tirés au hasard, changés toutes les 10 ms sans aucun lissage, y compris hors de leurs
    // bornes ; des notes de tout registre, liées ou non. Rien ne déborde, rien n'est « pas un nombre ».
    const char* continus[] = {"osc1.fin", "osc1.quantite", "osc1.position", "osc1.ecart", "osc1.stereo", "osc2.fin", "osc2.quantite", "osc2.position",
                              "osc2.ecart", "osc2.stereo", "osc3.fin", "osc3.quantite", "osc3.position", "osc3.ecart", "osc3.stereo", "melange.osc1",
                              "melange.osc2", "melange.osc3", "melange.sub", "melange.bruit", "melange.fm", "melange.bruit_frequence"};
    struct Choix {
        const char* id;
        int nombre;
    };
    const Choix choix[] = {{"osc1.onde", 6},    {"osc2.onde", 6},    {"osc3.onde", 6},  {"osc1.torsion", 6},      {"osc2.torsion", 6},       {"osc3.torsion", 6},
                           {"osc1.table", 8},   {"osc2.table", 8},   {"osc3.table", 8}, {"osc1.unisson", 8},      {"osc2.unisson", 8},       {"osc3.unisson", 8},
                           {"osc1.actif", 2},   {"osc2.actif", 2},   {"osc3.actif", 2}, {"osc1.phase", 2},        {"melange.mode", 4},       {"melange.bruit_sorte", 3},
                           {"melange.sub_octave", 2}, {"melange.sub_onde", 3}, {"osc1.demi_tons", 49}, {"osc2.demi_tons", 49}};
    for (double frequence : {48000.0, 44100.0, 96000.0, 192000.0}) {
        Seul s(frequence, 7);
        Hasard h(static_cast<std::uint64_t>(frequence));
        double crete = 0;
        bool fini = true;
        for (int tour = 0; tour < 250; tour++) {
            for (const char* id : continus) {
                const reg::Reglage* r = reg::trouver(id);
                // Au-delà des bornes, comme la grille peut y mener.
                if (h.unite() < 0.4) s.regler(id, r->min + (r->max - r->min) * (1.6 * h.unite() - 0.3));
            }
            for (const Choix& c : choix)
                if (h.unite() < 0.25) s.regler(c.id, std::string(c.id).find("demi_tons") != std::string::npos ? std::floor(h.unite() * c.nombre) - 24 : std::floor(h.unite() * c.nombre));
            if (h.unite() < 0.3) s.note(std::floor(-20 + 170 * h.unite()), h.suivant(), h.unite() < 0.2, h.unite() < 0.2);
            else if (h.unite() < 0.3) s.hauteur(-20 + 170 * h.unite());
            const Son son = s.rendre(0.01);
            for (double v : son.g) {
                fini = fini && std::isfinite(v);
                crete = std::max(crete, std::fabs(v));
            }
            for (double v : son.d) fini = fini && std::isfinite(v);
        }
        VERIFIER(fini);
        // Trois oscillateurs, un sous-oscillateur et du bruit à fond : une dizaine au plus.
        VERIFIER(crete < 30);
    }
}

ESSAI(osc_un_oscillateur_eteint_ou_muet_ne_s_entend_pas) {
    Seul s;
    s.regler("osc1.actif", 0);
    s.note(60);
    VERIFIER(niveaux(tenu(s, 0.5).g).crete_db == SILENCE_DB);
    // Éteint, il ne lie plus rien : le mode Sync redevient un mélange, l'oscillateur 2 joue sa note.
    s.regler("melange.mode", SYNC);
    s.regler("melange.osc2", 100);
    s.regler("osc2.onde", SINUS);
    s.regler("osc2.demi_tons", 7);
    s.note(60);
    const Signal g = tenu(s, 2).g;
    VERIFIER_PROCHE(raie_db(g, 48000, hz_de(67)), 0, 0.01);
    VERIFIER(raie_db(g, 48000, hz_de(60)) < -120);
    // Un niveau qui revient de zéro ne clique pas : il monte avec son réglage.
    Seul t;
    t.regler("osc1.onde", SINUS);
    t.regler("melange.osc1", 0);
    t.note(48);
    t.rendre(0.2);
    const Son retour = t.rendre(0.2, [&](double temps) { t.regler("melange.osc1", std::min(100.0, 10000 * temps)); });
    VERIFIER(saut_db(retour.g) < en_db(pas_d_un_sinus(hz_de(48), 48000)) + 3);
}
