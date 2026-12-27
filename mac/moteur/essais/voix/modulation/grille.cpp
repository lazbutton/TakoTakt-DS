// TakoTakt Atelier : la grille des modulations, et les sources qui n'ont pas leur fichier. Un LFO lent ne
// laisse aucun cran (la promesse de S12) ; ce que fait chaque réglage d'un fil ; rien ne claque quand on
// tourne un fil en jouant ; le suiveur ; la molette d'un clavier.
#include "voix/modulation/fil.h"
#include "voix/modulation/mener.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Des fils menés sans moteur, sur un réglage ou plusieurs.
struct Grille {
    FilPose poses[FILS];
    ReglagesFil fils[FILS];
    std::unique_ptr<PlanGrille> plan;
    Reglages reglages;
    modulation::EtatsFils etats;
    double sources[SOURCES][LOT_MAX] = {};
    const double* vues[SOURCES];
    std::vector<double> menes = std::vector<double>(static_cast<std::size_t>(PlanGrille::CIBLES_MAX) * LOT_MAX);
    Contexte ctx;

    Grille() {
        ctx.regler(48000);
        for (int k = 0; k < SOURCES; k++) vues[k] = sources[k];
    }
    ReglagesFil& fil(int place, std::uint8_t source, std::uint16_t cible, double quantite) {
        poses[place] = {source, 0, cible};
        fils[place].quantite = quantite;
        const std::uint8_t sortes[EMPLACEMENTS] = {};
        plan.reset(compiler_grille(poses, 0, sortes));
        return fils[place];
    }
    void source(std::uint8_t k, double v) { std::fill_n(sources[k], LOT_MAX, v); }
    void note(bool reprise = false) {
        DebutNote n;
        n.reprise = reprise;
        etats.attaquer(n);
    }
    // Un lot, et la valeur du réglage à sa dernière trame.
    double lot(std::uint16_t cible, int n = LOT_MAX) {
        Lot l;
        l.ctx = &ctx;
        l.n = n;
        l.r = reglages.vue();
        modulation::mener_voix(*plan, fils, vues, l, etats, menes.data());
        for (int k = 0; k < plan->nb_voix; k++)
            if (plan->voix[k].port == ports::piste(cible)) return menes[static_cast<std::size_t>(k * LOT_MAX + n - 1)];
        essais::echec(__FILE__, __LINE__, "la grille ne mène pas ce réglage");
        return 0;
    }
    // Une note neuve, et la valeur du réglage pour ces fils.
    double valeur(std::uint16_t cible) {
        note();
        return lot(cible);
    }
};

}  // namespace

ESSAI(modulation_un_lfo_lent_ne_laisse_aucun_cran) {
    // Le réglage mené, tel que le lisent les modules : rien que le LFO, à −100 dB de sa course.
    {
        SourceSeule s(reg::source::lfo1);
        s.regler("lfo1.vitesse", 2);
        s.attaquer();
        const Signal v = s.rendre(12);
        double ou = 0;
        const Spectre sp = spectre(v, 48000);
        const double pire = sp.pic(4, 24000, &ou) - sp.pic(1, 3);
        std::printf("    le LFO seul (2 Hz) : rien au-dessus de %.0f dB\n", pire);
        VERIFIER(pire < -160);
        // La mesure voit bien les crans : le même LFO tenu sur chaque lot de seize trames en laisse.
        Signal crans = v;
        for (std::size_t i = 0; i < crans.size(); i++) crans[i] = v[i - i % LOT_MAX];
        const Spectre sc = spectre(crans, 48000);
        const double temoin = sc.pic(4, 24000) - sc.pic(1, 3);
        std::printf("    le même, tenu par lots de seize trames (le témoin) : %.0f dB\n", temoin);
        VERIFIER(temoin > -90);
    }
    // Dans le son : un sinus à 1 046,5 Hz, un LFO à 0,5 Hz sur le volume, la hauteur, la coupure. Il s'élargit
    // de quelques hertz ; plus loin, un cran ferait une raie.
    struct Cas {
        const char* cible;
        double quantite, bande;
    };
    for (const Cas& c : {Cas{"ampli.volume", 40, 20}, {"osc1.fin", 1, 80}, {"filtre1.coupure", 15, 20}, {"ampli.pano", 50, 20}}) {
        Etabli e;
        voix_nue(e, 0);
        if (std::string(c.cible) == "filtre1.coupure") {
            e.regler(0, "filtre1.actif", 1);
            e.regler(0, "filtre1.type", 0);
            e.regler(0, "filtre1.coupure", 1200);
        }
        if (std::string(c.cible) == "ampli.volume") e.regler(0, "ampli.volume", 50);
        e.regler(0, "lfo1.vitesse", 0.5);
        e.fil(0, 0, reg::source::lfo1, c.cible, c.quantite);
        e.moteur().regler(0, 0, reg::id::fil_sens, 1);
        e.note(0, 84, 127);
        const Signal s = e.rendre(9).depuis(0.5).g;
        double ou = 0;
        const double pire = raie_etrangere_db(s, 48000, 1046.5, c.bande, &ou);
        const Signal v = enveloppe(s, 48000, 20);
        std::printf("    un LFO à 0,5 Hz sur %-16s : la plus forte raie étrangère à %.1f dB\n", c.cible, pire);
        VERIFIER(pire < -100);
        // Et le réglage bouge vraiment (la hauteur ne se lit pas au volume).
        if (std::string(c.cible) != "osc1.fin") VERIFIER(*std::max_element(v.begin(), v.end()) > 1.3 * *std::min_element(v.begin(), v.end()));
    }
}

ESSAI(modulation_un_fil_simple_fait_ce_que_fait_l_ossature) {
    // Quantité et sens seuls : au bit près ou presque, ce que rend noyau/grille.cpp.
    Grille g;
    g.fil(0, reg::source::lfo1, reg::id::filtre1_coupure, 30).sens = 1;
    g.fil(1, reg::source::macro2, reg::id::filtre1_coupure, -20);
    g.fil(2, reg::source::env_mod, reg::id::osc1_fin, 12);
    g.fil(3, reg::source::velocite, reg::id::ampli_volume, -60);
    for (int i = 0; i < LOT_MAX; i++) {
        g.sources[reg::source::lfo1][i] = std::sin(i * 0.4);
        g.sources[reg::source::macro2][i] = i / 16.0;
        g.sources[reg::source::env_mod][i] = 1 - i / 20.0;
        g.sources[reg::source::velocite][i] = 0.7;
    }
    g.reglages.regler("filtre1.coupure", 900);
    g.note();
    g.lot(reg::id::filtre1_coupure);
    VERIFIER(g.plan->nb_voix == 3);
    for (int k = 0; k < g.plan->nb_voix; k++) {
        double attendu[LOT_MAX];
        atelier::mener(*g.plan, g.plan->voix[k], g.fils, g.vues, g.reglages.vue()[g.plan->voix[k].port], LOT_MAX, attendu);
        for (int i = 0; i < LOT_MAX; i++) VERIFIER_PROCHE(g.menes[static_cast<std::size_t>(k * LOT_MAX + i)] / attendu[i], 1, 1e-12);
    }
}

ESSAI(modulation_ce_que_regle_un_fil) {
    constexpr std::uint16_t VOLUME = reg::id::ampli_volume, COUPURE = reg::id::filtre1_coupure, FIN = reg::id::osc1_fin;
    Grille g;
    g.reglages.regler("ampli.volume", 20);
    ReglagesFil& f = g.fil(0, reg::source::env_mod, VOLUME, 50);
    g.source(reg::source::env_mod, 0.5);
    VERIFIER_PROCHE(g.valeur(VOLUME), 45, 1e-9);
    // La courbe : le cube, ou son miroir.
    f.courbe = 1;
    VERIFIER_PROCHE(g.valeur(VOLUME), 20 + 50 * 0.125, 1e-9);
    f.courbe = 2;
    VERIFIER_PROCHE(g.valeur(VOLUME), 20 + 50 * 0.875, 1e-9);
    // Autour : elle part du milieu, des deux côtés pareil.
    f.sens = 1;
    g.reglages.regler("ampli.volume", 50);
    for (int courbe : {0, 1, 2}) {
        f.courbe = courbe;
        g.source(reg::source::env_mod, 0.5);
        VERIFIER_PROCHE(g.valeur(VOLUME), 50, 1e-9);
        g.source(reg::source::env_mod, 0.6);
        const double haut = g.valeur(VOLUME) - 50;
        g.source(reg::source::env_mod, 0.4);
        VERIFIER_PROCHE(g.valeur(VOLUME) - 50, -haut, 1e-9);
        VERIFIER_PROCHE(haut, 50 * (courbe == 0 ? 0.2 : (courbe == 1 ? 0.008 : 1 - 0.512)), 1e-9);
    }
    f = ReglagesFil();
    f.quantite = 50;
    // Le décalage : −100 %, et la source ne fait plus que retirer. (Le trémolo de la DS.)
    g.reglages.regler("ampli.volume", 80);
    f.decalage = -100;
    g.source(reg::source::env_mod, 1);
    VERIFIER_PROCHE(g.valeur(VOLUME), 80, 1e-9);
    g.source(reg::source::env_mod, 0);
    VERIFIER_PROCHE(g.valeur(VOLUME), 30, 1e-9);
    f.decalage = 0;
    // Le « via » : chaque source qu'il nomme multiplie la quantité.
    g.reglages.regler("ampli.volume", 20);
    g.source(reg::source::env_mod, 1);
    for (int via = 1; via <= 11; via++) {
        f.via = via;
        for (std::uint8_t k : {modulation::source_via(via)}) {
            VERIFIER(k != reg::source::aucune && !bipolaire(k));
            g.source(k, 0);
            VERIFIER_PROCHE(g.valeur(VOLUME), 20, 1e-9);
            g.source(k, 0.6);
            VERIFIER_PROCHE(g.valeur(VOLUME), 50, 1e-9);
        }
    }
    f.via = 0;
    // Les bornes, sur la course du réglage : 98 et 810 Hz, comme sur la maquette. La coupure part de 98.
    const reg::Reglage& coupure = *reg::trouver(COUPURE);
    ReglagesFil& c = g.fil(1, reg::source::lfo2, COUPURE, 100);
    c.minimum = 100 * reg::vers_norme(coupure, 98);
    c.maximum = 100 * reg::vers_norme(coupure, 810);
    g.reglages.regler("filtre1.coupure", 98);
    for (const auto& [source, hz] : {std::pair{-1.0, 98.0}, {-0.8, 98 * std::pow(1000, 0.1)}, {0.0, 810.0}, {1.0, 810.0}}) {
        g.source(reg::source::lfo2, source);
        VERIFIER_PROCHE(g.valeur(COUPURE), hz, 1e-6);
    }
    c.sens = 1;
    g.source(reg::source::lfo2, -1);
    VERIFIER_PROCHE(g.valeur(COUPURE), 98, 1e-6);
    // Un réglage déjà hors des bornes n'y est pas ramené de force ; le fil ne l'éloigne pas non plus.
    g.reglages.regler("filtre1.coupure", 2000);
    g.source(reg::source::lfo2, 0.5);
    VERIFIER_PROCHE(g.valeur(COUPURE), 2000, 1e-6);
    g.source(reg::source::lfo2, -0.1);
    VERIFIER_PROCHE(g.valeur(COUPURE), 2000 * std::pow(1000, -0.1), 1e-6);
    // Une hauteur : sa course est la sienne et son étendue, de −4 900 à 4 900 cents. 0 et 100 % ne la gênent pas.
    ReglagesFil& h = g.fil(2, reg::source::macro1, FIN, 100);
    g.source(reg::source::macro1, 1);
    VERIFIER_PROCHE(g.valeur(FIN), 4800, 1e-9);
    h.maximum = 100 * (1200 + 4900) / 9800.0;
    VERIFIER_PROCHE(g.valeur(FIN), 1200, 1e-9);
}

ESSAI(modulation_la_grille_entiere) {
    // Chaque case de l'écran Modulation : onze sources, seize réglages. Chaque source mène chaque réglage.
    const char* lignes[] = {"env_filtre", "env_mod", "lfo1", "lfo2", "lfo3", "suiveur", "velocite", "note", "molette", "toucher", "hasard"};
    const std::uint8_t numeros[] = {reg::source::env_filtre, reg::source::env_mod, reg::source::lfo1,    reg::source::lfo2,    reg::source::lfo3, reg::source::suiveur,
                                    reg::source::velocite,   reg::source::note,    reg::source::molette, reg::source::toucher, reg::source::hasard};
    const char* colonnes[] = {"osc1.fin", "osc1.quantite", "melange.osc1", "osc2.fin", "osc2.quantite", "melange.osc2", "osc3.fin", "osc3.position",
                              "melange.osc3", "filtre1.coupure", "filtre1.reso", "filtre1.saturation", "filtre2.coupure", "filtre2.melange", "ampli.volume", "ampli.pano"};
    Etabli e;
    voix_nue(e, 0);
    int place = 0;
    for (std::uint8_t s : numeros)
        for (const char* c : colonnes) e.fil(0, place++, s, c, 2);
    e.moteur().molette(0, reg::molette::modulation, 0.5);
    e.moteur().molette(0, reg::molette::toucher, 0.5);
    for (int k = 0; k < 4; k++) e.note(0, 50 + 5 * k, 100);
    const Son s = e.rendre(1);
    VERIFIER(place == 176 && std::size(lignes) == 11);
    for (double v : s.g) VERIFIER(std::isfinite(v) && std::fabs(v) < 8);
    VERIFIER(niveaux(s.g).crete_db > -20);
    // Case par case, sans le son.
    for (std::uint8_t k : numeros)
        for (const char* c : colonnes) {
            Grille g;
            const std::uint16_t id = reg::trouver(std::string_view(c))->code;
            const double milieu = reg::de_norme(*reg::trouver(id), 0.5);
            g.reglages.regler(c, milieu);
            g.fil(0, k, id, 20);
            g.source(k, 1);
            VERIFIER(g.valeur(id) > milieu);
        }
}

ESSAI(modulation_tourner_un_fil_en_jouant_ne_claque_pas) {
    // Une source tenue à 1 mène le volume. On tourne la quantité d'un coup, on borne, on décale : le réglage y
    // va en quelques millisecondes.
    Grille g;
    g.reglages.regler("ampli.volume", 0);
    ReglagesFil& f = g.fil(0, reg::source::macro1, reg::id::ampli_volume, 0);
    g.source(reg::source::macro1, 1);
    g.valeur(reg::id::ampli_volume);
    double avant = 0;
    // Le plus grand pas d'une trame à l'autre, et la valeur à la fin.
    auto suivre = [&](double fin) {
        double pire = 0;
        for (int l = 0; l < 200; l++) {
            g.lot(reg::id::ampli_volume);
            for (int i = 0; i < LOT_MAX; i++) {
                pire = std::max(pire, std::fabs(g.menes[static_cast<std::size_t>(i)] - avant));
                avant = g.menes[static_cast<std::size_t>(i)];
            }
        }
        VERIFIER_PROCHE(avant, fin, 1e-4);
        return pire;
    };
    f.quantite = 100;
    VERIFIER(suivre(100) < 0.75);
    f.maximum = 60;
    VERIFIER(suivre(60) < 0.75);
    f.maximum = 100;
    f.decalage = -40;
    VERIFIER(suivre(60) < 0.75);
    // Le lissage d'un fil : la source saute de 1 à 0, le réglage met la durée réglée.
    f.decalage = 0;
    suivre(100);
    f.lissage = 100;
    suivre(100);
    g.source(reg::source::macro1, 0);
    double t = 0;
    while (g.lot(reg::id::ampli_volume) > 1 && t < 1000) t += LOT_MAX / 48.0;
    VERIFIER_PROCHE(t, 100, 1);
    // Une voix reprise (Mono), sa vélocité change : 5 ms pour y aller. Une note neuve : tout de suite.
    f.lissage = 0;
    g.source(reg::source::macro1, 1);
    avant = g.valeur(reg::id::ampli_volume);
    VERIFIER_PROCHE(avant, 100, 1e-9);
    g.source(reg::source::macro1, 0.3);
    g.note(true);
    VERIFIER(suivre(30) < 0.5);
    g.source(reg::source::macro1, 0.8);
    VERIFIER_PROCHE(g.valeur(reg::id::ampli_volume), 80, 1e-9);
    avant = 80;
    // Un fil posé pendant la note monte de zéro.
    g.fil(1, reg::source::macro1, reg::id::ampli_volume, -50);
    VERIFIER(suivre(40) < 0.5);

    // Dans le son : la quantité d'un fil tournée en grand, une voix Mono reprise à une autre vélocité.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "melange.jeu", 1);
    e.regler(0, "ampli.velocite", 0);
    e.regler(0, "ampli.volume", 20);
    e.regler(0, "macro.valeur", 100, 0);
    e.fil(0, 0, reg::source::macro1, "ampli.volume", 0);
    e.fil(0, 1, reg::source::velocite, "ampli.volume", 40);
    e.note(0, 45, 127);
    e.rendre(0.2);
    const double tenu = cassure_db(e.rendre(0.3).g);
    e.moteur().regler(0, 0, reg::id::fil_quantite, 40);
    const double tourne = cassure_db(e.rendre(0.2).g);
    e.note(0, 45, 20);
    const double reprise = cassure_db(e.rendre(0.2).g);
    std::printf("    la plus forte cassure du son : tenu %.0f dB, un fil tourné %.0f dB, une voix reprise %.0f dB\n", tenu, tourne, reprise);
    VERIFIER(tourne < -65 && reprise < -65);
}

ESSAI(modulation_une_vitesse_de_lfo_menee_par_un_autre) {
    // Une macro mène la vitesse du LFO 1 (de 2 à 20 Hz), qui mène le volume. La source se sert d'un réglage
    // que mène la grille : elle le lit un lot plus tard, jamais celui d'une autre note.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "ampli.volume", 50);
    e.regler(0, "lfo1.vitesse", 2);
    e.regler(0, "lfo1.depart", 1);
    e.fil(0, 0, reg::source::lfo1, "ampli.volume", 40);
    e.fil(0, 1, reg::source::macro3, "lfo1.vitesse", 100);
    e.moteur().regler(0, 0, reg::id::fil_sens, 1);
    e.note(0, 96, 127);
    auto battements = [&] {
        const Signal v = enveloppe(e.rendre(2).g, 48000, 5);
        int n = 0;
        for (std::size_t i = 1; i < v.size(); i++) n += v[i - 1] < 0.5 && v[i] >= 0.5 ? 1 : 0;
        return n;
    };
    const int lent = battements();
    e.regler(0, "macro.valeur", 100, 2);
    const int vite = battements();
    VERIFIER(lent >= 3 && lent <= 5);
    VERIFIER(vite >= 38 && vite <= 41);
}

ESSAI(modulation_le_suiveur) {
    // Un kick : 5 ms de son à −6 dB, au-dessus du seuil (−18). Il monte en 2 ms, tient 40 ms, redescend en 160.
    SourceSeule s(reg::source::suiveur);
    auto tour = [&](double niveau) {
        for (int i = 0; i < TOUR; i++) s.ecoutes.futs[0][i] = niveau * ((i / 8) % 2 == 0 ? 1 : -1);
        return s.trames(TOUR);
    };
    Signal v;
    for (int t = 0; t < 400; t++)
        for (double x : tour(t < 4 ? 0.5 : 0)) v.push_back(x);
    VERIFIER_PROCHE(passage(v, 0.999999, 0) / 48, 2, 0.05);
    const double fin_du_son = 4 * TOUR / 48.0;
    VERIFIER_PROCHE(passage(Signal(v.begin() + 200, v.end()), 0.9999, 1) / 48 + 200 / 48.0, fin_du_son + 40, 0.5);
    VERIFIER_PROCHE(passage(Signal(v.begin() + 200, v.end()), 0.01, 1) / 48 + 200 / 48.0, fin_du_son + 40 + 160, 2);
    VERIFIER(plus_grand_pas(v, 0) < 1 / 90.0 && v.back() < 1e-6);
    // Sous le seuil : d'autant moins haut. Un son plus fort que le seuil ne pousse pas plus.
    for (double db : {-24.0, -18.0, -3.0}) {
        for (int t = 0; t < 400; t++) tour(0);
        v = tour(std::pow(10.0, db / 20));
        for (int t = 0; t < 4; t++) v = tour(std::pow(10.0, db / 20));
        VERIFIER_PROCHE(v.back(), std::min(1.0, std::pow(10.0, (db + 18) / 20)), 0.001);
    }
    // Une piste : ses deux côtés. Une autre source que celle qui joue : rien.
    s.regler("suiveur.source", 1);
    for (int t = 0; t < 600; t++) v = tour(0.9);
    VERIFIER(v.back() < 1e-6);
    std::fill_n(s.ecoutes.pistes[1][1], TOUR, -0.9);
    for (int t = 0; t < 4; t++) v = s.trames(TOUR);
    VERIFIER_PROCHE(v.back(), 1, 1e-9);

    // Dans le moteur : la basse s'efface sous le kick, et revient.
    Etabli e;
    voix_nue(e, 1);
    e.fil(1, 0, reg::source::suiveur, "ampli.volume", -100);
    e.regler(1, "suiveur.seuil", -30);
    e.regler(PISTE_BATTERIE, "tranche.volume", -90);        // on n'entend que la basse ; le suiveur écoute avant ce volume
    e.note(1, 72, 127);
    const double avant = niveaux(e.rendre(0.3).depuis(0.1).g).crete_db;
    e.frapper(0, 127);
    const Son pompe = e.rendre(6);      // le kick d'exemple sonne longtemps au-dessus de −30 dB
    const double creux = niveaux(pompe.depuis(0.015, 0.02).g).crete_db;
    std::printf("    la pompe : la basse passe de %.1f à %.1f dB sous le kick, et revient à %.1f\n", avant, creux, niveaux(pompe.depuis(5.8).g).crete_db);
    VERIFIER(creux < avant - 30);
    VERIFIER_PROCHE(niveaux(pompe.depuis(5.8).g).crete_db, avant, 0.1);
    VERIFIER(cassure_db(pompe.g) < cassure_db(e.rendre(0.3).g) + 12);
}

ESSAI(modulation_la_molette_d_un_clavier_ne_fait_pas_de_marches) {
    // Un clavier envoie sa molette en 128 marches, une toutes les 8 ms. Adoucie, elle laisse 40 dB de moins
    // qu'à l'état brut dans un volume qu'elle mène, et arrive juste.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "ampli.volume", 0);
    e.fil(0, 0, reg::source::molette, "ampli.volume", 100);
    e.note(0, 84, 127);
    e.rendre(0.2);
    Signal s;
    for (int marche = 0; marche <= 127; marche++) {
        e.moteur().molette(0, reg::molette::modulation, marche / 127.0);
        const Son k = e.rendre(0.008);
        s.insert(s.end(), k.g.begin(), k.g.end());
    }
    const double pire = spectre(s, 48000).pic(4000, 20000) - spectre(s, 48000).pic(1000, 1100);
    std::printf("    la molette, marche par marche : %.0f dB dans les aigus\n", pire);
    VERIFIER(pire < -90);
    VERIFIER_PROCHE(niveaux(e.rendre(0.2).depuis(0.1).g).crete_db, 0, 0.01);
}

ESSAI(modulation_la_note_suit_le_glisse) {
    // La source Note suit la voix : elle glisse avec elle, et une note liée la change aussi.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "melange.jeu", 2);
    e.regler(0, "melange.glisse", 200);
    e.regler(0, "ampli.volume", 0);
    e.fil(0, 0, reg::source::note, "ampli.volume", 100);
    e.note(0, 60, 127);
    VERIFIER_PROCHE(niveaux(e.rendre(0.3).depuis(0.1).g).crete_db, en_db(0.5), 0.02);
    e.note(0, 84, 127);
    const Son s = e.rendre(0.5);
    VERIFIER_PROCHE(enveloppe(s.g, 48000, 5)[20], 0.6, 0.01);         // à mi-chemin : la note 72
    VERIFIER_PROCHE(niveaux(s.depuis(0.3).g).crete_db, en_db(0.7), 0.02);
}
