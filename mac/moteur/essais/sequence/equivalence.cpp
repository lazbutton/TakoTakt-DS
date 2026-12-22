// TakoTakt Atelier : pour un projet de la DS, le séquenceur Atelier joue ce que joue
// source/coeur/sequenceur.c. La référence est le cœur de la DS lui-même, qui joue le même projet.
#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr int PROJETS = 200;
constexpr double MESURES = 16;

// Le séquenceur de la DS date une note à la trame ; le synthé la prend au début de son bloc de 32.
// On demande la trame, à l'arrondi près.
constexpr double TRAMES = 2;

// Les pas qui dépendent du hasard, tranchés : tous sortent, ou aucun.
projet_t trancher(projet_t p, bool sortent) {
    auto pas = [sortent](pas_t& s) {
        if (s.prob < 100) s.prob = sortent && s.prob > 0 ? 100 : 0;
    };
    for (piste_t& t : p.pistes)
        for (pas_t& s : t.pas) pas(s);
    for (auto& f : p.batterie.pas)
        for (pas_t& s : f) pas(s);
    return p;
}

// Une partie au hasard : des scènes, des coupures (tout de suite, à la mesure), l'écoute seule.
Partie partie_au_hasard(const projet_t& p, std::uint32_t graine) {
    Suite s(graine);
    Partie partie;
    partie.blocs = blocs_des_mesures(p, MESURES);
    long b = 0;
    for (int n = s.entre(0, 12); n > 0; n--) {
        b = bloc_calme(p, b + s.entre(1, static_cast<int>(partie.blocs / 6)));
        if (b >= partie.blocs) break;
        Ordre o;
        o.bloc = b;
        const int quoi = s.entre(0, 9);
        o.quoi = quoi < 5 ? Ordre::scene : (quoi < 7 ? Ordre::couper : (quoi < 9 ? Ordre::basculer : Ordre::seule));
        o.cible = o.quoi == Ordre::scene ? s.entre(0, p.nb_scenes - 1) : s.entre(o.quoi == Ordre::seule ? -1 : 0, NB_COUPURES - 1);
        partie.ordres.push_back(o);
    }
    return partie;
}

// Les notes d'un arpège au hasard ne se comparent pas : ses départs et ses vélocités, si.
std::vector<Joue> sans_hasard(const projet_t& p, const std::vector<Joue>& v) {
    if (p.pistes[PISTE_ARPEGE].mode != ARP_HASARD) return v;
    std::vector<Joue> w;
    for (Joue j : v) {
        if (j.piste == PISTE_ARPEGE && !j.debut) continue;
        if (j.piste == PISTE_ARPEGE) j.note = 0;
        w.push_back(j);
    }
    return w;
}

// Chaque note de « part » est dans « tout », de « avant » trames plus tôt à « apres » plus tard. La
// hauteur d'un arpège dépend des chances sorties avant lui : elle n'est pas regardée.
bool contient(std::vector<Joue> tout, const std::vector<Joue>& part, double avant, double apres) {
    std::stable_sort(tout.begin(), tout.end(), [](const Joue& a, const Joue& b) { return a.t < b.t; });
    for (const Joue& j : part) {
        if (!j.debut) continue;
        bool la = false;
        for (auto i = std::lower_bound(tout.begin(), tout.end(), j.t - avant, [](const Joue& a, double t) { return a.t < t; });
             !la && i != tout.end() && i->t <= j.t + apres; ++i)
            la = i->debut && i->piste == j.piste && i->velocite == j.velocite && (j.piste == PISTE_ARPEGE || i->note == j.note);
        if (!la) return false;
    }
    return true;
}

}  // namespace

ESSAI(sequence_la_demo_est_celle_de_la_ds) {
    projet_t p;
    projet_defaut(&p);
    Partie partie;
    partie.blocs = blocs_des_mesures(p, MESURES);
    for (bool sortent : {false, true}) {
        const projet_t q = trancher(p, sortent);
        std::vector<Joue> au_synthe;
        const std::vector<Joue> ds = jouer_ds(q, partie, &au_synthe);
        const std::vector<Joue> at = jouer_atelier(q, partie, ds::FREQUENCE_DS, BLOC);
        Ecart e, bloc;
        VERIFIER(ds.size() > 500);
        VERIFIER_TEXTE(comparer(ds, at, TRAMES, TRAMES, e), "");
        // Et ce que le synthé de la DS reçoit vraiment : la même chose, au bloc près.
        VERIFIER(au_synthe.size() == ds.size());
        VERIFIER_TEXTE(comparer(au_synthe, at, TRAMES, BLOC + TRAMES, bloc), "");
    }
}

// La promesse de la fiche : 200 projets, seize mesures, scènes et coupures comprises.
ESSAI(sequence_deux_cents_projets_comme_la_ds) {
    Ecart ecart;
    std::size_t scenes = 0, avec_accident = 0;
    int rates = 0;
    auto rater = [&rates](std::uint32_t g, const std::string& quoi) {
        if (++rates <= 5) echec(__FILE__, __LINE__, "projet " + std::to_string(g) + ", " + quoi);
    };
    for (std::uint32_t g = 1; g <= PROJETS; g++) {
        const projet_t p = projet_au_hasard(g);
        VERIFIER(p.tempo != 0);
        const Partie partie = partie_au_hasard(p, g + 1000);
        for (const Ordre& o : partie.ordres) scenes += o.quoi == Ordre::scene ? 1 : 0;
        const double impulsion = p.pistes[PISTE_ACCORDS].mode > 0 ? trames_par_impulsion(p) : 0;
        const std::size_t accidents = ecart.accidents;
        std::vector<Joue> ds[2];
        for (bool sortent : {false, true}) {
            const projet_t q = trancher(p, sortent);
            ds[sortent] = jouer_ds(q, partie);
            // À la fréquence de la DS et dans ses blocs, ou comme sur une carte : le même jeu.
            const bool carte = g % 2 == 0;
            bool en_ordre = false;
            const std::vector<Joue> at = jouer_atelier(q, partie, carte ? 48000 : ds::FREQUENCE_DS, carte ? 512 : BLOC, &en_ordre);
            VERIFIER(en_ordre);
            const std::string d = comparer(sans_hasard(q, ds[sortent]), sans_hasard(q, at), TRAMES, TRAMES, ecart, impulsion);
            if (!d.empty()) rater(g, (sortent ? "chances à 100 : " : "chances à 0 : ") + d);
        }
        avec_accident += ecart.accidents > accidents ? 1 : 0;
        // Avec ses chances, il joue tout ce qui est sûr, et rien que la DS ne puisse jouer.
        const std::vector<Joue> at = jouer_atelier(p, partie, ds::FREQUENCE_DS, BLOC);
        if (!contient(at, ds[0], impulsion + TRAMES, TRAMES)) rater(g, "avec ses chances : une note sûre manque");
        if (!contient(ds[1], at, TRAMES, impulsion + TRAMES)) rater(g, "avec ses chances : une note de trop");
    }
    if (au_banc)
        std::printf("    %d projets, %zu départs et fins : de %.2f à %.2f trame de la DS ; %zu scènes demandées ; %zu accidents de la DS (accords égrenés) dans %zu projets\n",
                    PROJETS, ecart.notes, -ecart.avant, ecart.apres, scenes, ecart.accidents, avec_accident);
    VERIFIER(rates == 0);
    VERIFIER(ecart.notes > 400000 && scenes > 500);
    // Moins d'une note sur deux cents, et jamais ailleurs que dans des accords égrenés.
    VERIFIER(ecart.accidents * 200 < ecart.notes);
}
SEQUENCE_AU_BANC(sequence_deux_cents_projets_comme_la_ds)
