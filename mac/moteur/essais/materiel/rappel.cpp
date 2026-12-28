// TakoTakt Atelier : l'anneau et le rappel de la carte, sans carte. RealtimeSanitizer (make -C mac
// essais) vérifie ici que rien n'y attend.
#include <algorithm>
#include <cmath>
#include <thread>
#include <vector>

#include "essai.h"
#include "materiel/session.h"
#include "materiel/sortie_muette.h"
#include "materiel/tampons.h"

using namespace atelier;
using namespace atelier::materiel;

namespace {

// Pose n trames d'un son qui se reconnaît : la trame t vaut t / 2^20 à gauche, l'opposé à droite.
double valeur(std::uint64_t t) { return static_cast<double>(t % 1048576) / 1048576.0; }
std::uint64_t poser(Anneau& a, std::uint64_t t, std::size_t n) {
    std::vector<double> g(n), d(n);
    for (std::size_t i = 0; i < n; i++) {
        g[i] = valeur(t + i);
        d[i] = -g[i];
    }
    return t + a.ecrire(g.data(), d.data(), n);
}

struct Tampon {
    std::vector<float> son;
    explicit Tampon(std::size_t n) : son(2 * n, 9.f) {}
    Voie g() { return {son.data(), 2}; }
    Voie d() { return {son.data() + 1, 2}; }
};

// Une AudioBufferList fabriquée : autant de tampons que de nombres de canaux.
struct Tampons {
    std::vector<std::vector<float>> sons;
    std::vector<std::uint64_t> brut;
    AudioBufferList* liste;
    Tampons(std::vector<std::uint32_t> canaux, std::uint32_t trames)
        : brut((sizeof(AudioBufferList) + canaux.size() * sizeof(AudioBuffer)) / 8 + 1),
          liste(reinterpret_cast<AudioBufferList*>(brut.data())) {
        liste->mNumberBuffers = static_cast<UInt32>(canaux.size());
        for (std::size_t i = 0; i < canaux.size(); i++) {
            sons.emplace_back(static_cast<std::size_t>(canaux[i]) * trames, 9.f);
            liste->mBuffers[i] = {canaux[i], canaux[i] * trames * 4, sons.back().data()};
        }
    }
};

}  // namespace

ESSAI(anneau_ne_perd_ni_ne_double_rien) {
    Anneau a(1024);
    std::vector<double> lu(2 * 1024);
    std::uint64_t ecrites = 0, lues = 0;
    for (std::size_t tour = 0; tour < 5000; tour++) {
        ecrites = poser(a, ecrites, (tour * 37) % 301);
        VERIFIER(a.attente() == ecrites - lues && a.attente() <= a.place());
        std::size_t n = a.lire(lu.data(), (tour * 53) % 311);
        for (std::size_t i = 0; i < n; i++)
            if (lu[2 * i] != valeur(lues + i) || lu[2 * i + 1] != -valeur(lues + i)) VERIFIER(false);
        lues += n;
    }
    VERIFIER(lues > 100000);
    // Plein, il ne prend que ce qui tient.
    while (a.attente() < a.place()) ecrites = poser(a, ecrites, 100);
    VERIFIER(poser(a, ecrites, 10) == ecrites);
}

ESSAI(anneau_entre_deux_fils) {
    // Un fil écrit, l'autre lit, chacun à son pas : tout arrive, dans l'ordre.
    Anneau a(256);
    constexpr std::uint64_t N = 2000000;
    std::thread ecrit([&a] {
        std::uint64_t t = 0;
        std::size_t k = 1;
        while (t < N) {
            std::uint64_t avant = t;
            t = poser(a, t, std::min<std::uint64_t>(k = k % 97 + 1, N - t));
            if (t == avant) std::this_thread::yield();
        }
    });
    std::vector<double> lu(2 * 256);
    std::uint64_t lues = 0, faux = 0;
    std::size_t k = 1;
    while (lues < N) {
        std::size_t n = a.lire(lu.data(), k = k % 89 + 1);
        for (std::size_t i = 0; i < n; i++) faux += lu[2 * i] != valeur(lues + i);
        lues += n;
        if (n == 0) std::this_thread::yield();
    }
    ecrit.join();
    VERIFIER(faux == 0 && a.attente() == 0);
}

ESSAI(rappel_donne_l_anneau_tel_quel) {
    Anneau a(8192);
    Rappel r(a);
    std::uint64_t t = poser(a, 1, 5000);
    std::uint64_t attendue = 1;
    for (std::size_t n : {1u, 64u, 512u, 1000u, 3000u}) {
        Tampon s(n);
        r.remplir(s.g(), s.d(), n);
        for (std::size_t i = 0; i < n; i++, attendue++)
            if (s.son[2 * i] != static_cast<float>(valeur(attendue)) || s.son[2 * i + 1] != -s.son[2 * i]) VERIFIER(false);
    }
    VERIFIER(attendue <= t && r.decrochages() == 0 && r.appels() == 5);
}

ESSAI(rappel_l_anneau_vide_s_eteint_sans_claquer) {
    Anneau a(8192);
    Rappel r(a);
    // Avant que rien ne soit arrivé : du silence, et ce n'est pas un décrochage.
    Tampon debut(512);
    r.remplir(debut.g(), debut.d(), 512);
    VERIFIER(r.decrochages() == 0);
    for (float x : debut.son) VERIFIER(x == 0);
    std::vector<double> fort(1000, 0.8);
    a.ecrire(fort.data(), fort.data(), 700);
    r.repartir();
    // 700 trames pour 2 048 demandées en quatre appels : un seul manque, le son descend en douceur.
    std::vector<float> tout;
    for (int i = 0; i < 4; i++) {
        Tampon s(512);
        r.remplir(s.g(), s.d(), 512);
        for (std::size_t k = 0; k < 512; k++) tout.push_back(s.son[2 * k]);
    }
    VERIFIER(r.decrochages() == 1);
    VERIFIER(tout[699] == 0.8f && tout[2047] == 0);
    a.ecrire(fort.data(), fort.data(), 1000);
    Tampon s(1000);
    r.remplir(s.g(), s.d(), 1000);
    for (std::size_t k = 0; k < 1000; k++) tout.push_back(s.son[2 * k]);
    VERIFIER(tout.back() == 0.8f && r.decrochages() == 1);
    float saut = 0;
    for (std::size_t i = 1; i < tout.size(); i++) saut = std::max(saut, std::fabs(tout[i] - tout[i - 1]));
    VERIFIER(saut < 0.8 / 90);
    // Un second manque, plus tard, en est un autre.
    r.remplir(s.g(), s.d(), 100);
    VERIFIER(r.decrochages() == 2);
}

ESSAI(rappel_coupe_avant_de_fermer) {
    Anneau a(8192);
    Rappel r(a);
    std::vector<double> fort(4000, 0.5);
    a.ecrire(fort.data(), fort.data(), 4000);
    Tampon s(256);
    r.remplir(s.g(), s.d(), 256);
    VERIFIER(!r.eteint());
    r.couper(true);
    r.remplir(s.g(), s.d(), 256);
    VERIFIER(r.eteint() && s.son[0] > 0.49f && s.son[511] == 0);
    // Coupé, il vide l'anneau en silence, et le vide n'est plus un décrochage.
    for (int i = 0; i < 40; i++) r.remplir(s.g(), s.d(), 256);
    VERIFIER(a.attente() == 0 && r.decrochages() == 0);
    r.repartir();
    VERIFIER(!r.eteint());
}

ESSAI(rappel_a_zero_calcule_tout_et_ne_rend_rien) {
    // Le drapeau des essais du simulateur : l'anneau se vide, l'apport est appelé, et il ne sort que des zéros.
    struct Compte final : Apport {
        void ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] override {
            for (std::size_t i = 0; i < 2 * n; i++) entrelace[i] += 0.5;
            trames += n;
        }
        std::size_t trames = 0;
    } apport;
    Anneau a(1024);
    Rappel r(a);
    r.apport(&apport);
    r.a_zero(true);
    std::vector<double> fort(1000, 0.25);
    a.ecrire(fort.data(), fort.data(), 1000);
    Tampon s(300);
    r.remplir(s.g(), s.d(), 300);
    VERIFIER(std::all_of(s.son.begin(), s.son.end(), [](float x) { return x == 0; }));
    VERIFIER(a.attente() == 700 && apport.trames == 300 && r.appels() == 1);
    r.a_zero(false);
    r.remplir(s.g(), s.d(), 300);
    VERIFIER(s.son.front() == 0.75f && s.son.back() == 0.75f);
}

ESSAI(rappel_les_trames_sautees_se_comptent) {
    // Un iPhone ne dit rien d'un tour manqué : l'heure de l'appel suivant saute. Des blocs qui changent de taille, eux, se suivent.
    SuiteDesAppels s;
    double ou = 1e6;
    for (const std::uint32_t n : {256u, 256u, 235u, 236u, 4096u, 256u}) {
        VERIFIER(!s.saute(ou, n));
        ou += n;
    }
    VERIFIER(s.saute(ou + 256, 256) && !s.saute(ou + 512, 256));
    s.repartir();
    VERIFIER(!s.saute(ou + 99999, 256));
}

ESSAI(coreaudio_les_tampons_de_toutes_les_cartes) {
    // Les tampons d'une carte, fabriqués : le stéréo va dans ses deux canaux, le silence ailleurs.
    struct Cas {
        std::vector<std::uint32_t> canaux;
        Canaux ou;
    };
    const Cas CAS[] = {{{2}, {1, 2}}, {{1, 1}, {1, 2}}, {{8}, {3, 4}}, {{2, 2, 2}, {5, 6}}, {{2, 4}, {2, 3}}, {{1}, {1, 1}}, {{4}, {9, 10}}};      // le deuxième : un iPhone
    for (const Cas& cas : CAS) {
        Anneau a(1024);
        Rappel r(a);
        std::vector<double> g(300, 0.25), d(300, -0.75);
        a.ecrire(g.data(), d.data(), 300);
        Tampons t(cas.canaux, 300);
        remplir_tampons(t.liste, cas.ou, r);
        std::uint32_t canal = 1;
        for (std::size_t b = 0; b < cas.canaux.size(); b++)
            for (std::uint32_t c = 0; c < cas.canaux[b]; c++, canal++) {
                float attendu = 0;
                if (cas.ou.gauche == cas.ou.droite) attendu = -0.25f;       // mono : la moyenne
                else if (canal == cas.ou.gauche) attendu = 0.25f;
                else if (canal == cas.ou.droite) attendu = -0.75f;
                for (std::size_t i = 0; i < 300; i++)
                    if (t.sons[b][i * cas.canaux[b] + c] != attendu) VERIFIER(false);
            }
        // Même là où ses canaux n'existent pas, l'anneau se vide : rien ne s'y accumule.
        VERIFIER(a.attente() == 0);
    }
    // Une liste sans tampon, ou un tampon sans mémoire : rien ne casse.
    Anneau a(64);
    Rappel r(a);
    Tampons vide({}, 0);
    remplir_tampons(vide.liste, {1, 2}, r);
    Tampons creux({2}, 32);
    creux.liste->mBuffers[0].mData = nullptr;
    remplir_tampons(creux.liste, {1, 2}, r);
}

ESSAI(sortie_la_frequence_retenue) {
    const std::vector<Plage> fixes = {{44100, 44100}, {48000, 48000}, {96000, 96000}}, large = {{8000, 192000}};
    VERIFIER(frequence_retenue(48000, fixes) == 48000);
    VERIFIER(frequence_retenue(88200, fixes) == 96000);
    VERIFIER(frequence_retenue(1, fixes) == 44100);
    VERIFIER(frequence_retenue(50000, large) == 50000);
    VERIFIER(frequence_retenue(1e9, large) == 192000);
    VERIFIER(frequence_retenue(48000, {}) == 0);
    VERIFIER(frequences_usuelles(fixes) == (std::vector<double>{44100, 48000, 96000}));
    VERIFIER(frequences_usuelles(large).size() == 11);
    VERIFIER(frequences_usuelles({}).empty());
}

ESSAI(sortie_muette_tourne_et_s_arrete) {
    Anneau a(4096);
    Rappel r(a);
    SortieMuette s;
    Ouverte o;
    std::string pourquoi;
    VERIFIER(!s.ouvrir({"une autre", 0, 0}, o, pourquoi) && !pourquoi.empty());
    VERIFIER(s.ouvrir({"", 47000, 100000}, o, pourquoi) && o.frequence == 48000 && o.bloc == 4096);
    VERIFIER(s.ouvrir({"", 0, 32}, o, pourquoi) && o.frequence == 48000 && o.bloc == 32);
    VERIFIER(s.demarrer(r, pourquoi));
    // Un garde-fou, pas une mesure : le rappel finit par être appelé.
    for (int i = 0; i < 4000 && r.appels() < 5; i++) std::this_thread::sleep_for(std::chrono::milliseconds(5));
    VERIFIER(r.appels() >= 5);
    s.fermer();
    std::uint64_t n = r.appels();
    std::this_thread::sleep_for(std::chrono::milliseconds(10));
    VERIFIER(r.appels() == n);
}

// La session audio d'un iPhone est au programme. Le banc fait une sortie neuve à chaque mesure : la première, fermée, rendait la
// session une demi-seconde plus tard, sous la seconde, et lui coupait le son (28 décembre 2026, sur un iPhone 14 Pro).
ESSAI(session_une_sortie_fermee_ne_rend_pas_celle_d_une_autre) {
    SessionPartagee s;
    int rendues = 0;
    const auto rendre = [&](std::uint64_t tour) { return s.rendre(tour, [&] { rendues++; }); };
    // Une sortie seule : fermée, elle rend la session.
    s.annoncer();
    s.ouverte();
    const std::uint64_t a = s.fermee();
    VERIFIER(rendre(a) && rendues == 1);
    // Fermée puis une autre ouverte avant le délai : rien ne se rend, la seconde joue.
    s.annoncer();
    s.ouverte();
    const std::uint64_t b = s.fermee();
    s.annoncer();
    s.ouverte();
    VERIFIER(!rendre(b) && rendues == 1 && s.ouvertes() == 1);
    // La seconde fermée à son tour : c'est elle qui rend, et l'ancien tour ne vaut plus.
    const std::uint64_t c = s.fermee();
    VERIFIER(!rendre(b) && rendues == 1);
    VERIFIER(rendre(c) && rendues == 2);
    // Deux ouvertes ensemble : la première fermée ne rend rien tant que l'autre joue.
    s.annoncer();
    s.ouverte();
    s.annoncer();
    s.ouverte();
    const std::uint64_t d = s.fermee();
    VERIFIER(!rendre(d) && rendues == 2 && s.ouvertes() == 1);
    // Une sortie qui s'annonce et n'arrive pas à s'ouvrir a peut-être pris la session : ce qui attendait ne la rend plus.
    const std::uint64_t e = s.fermee();
    s.annoncer();
    VERIFIER(!rendre(e) && rendues == 2 && s.ouvertes() == 0);
    // Fermer sans avoir ouvert ne compte pas à l'envers.
    s.fermee();
    VERIFIER(s.ouvertes() == 0);
}
