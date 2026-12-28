// TakoTakt Atelier : le banc de mesure (voir banc.h).
#include "mesures/banc.h"

#include <algorithm>
#include <cfenv>
#include <cfloat>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdio>
#include <ctime>
#include <limits>
#include <numbers>
#include <string_view>

#include <sys/stat.h>

#include "essai.h"
#include "outils/wav.h"

namespace atelier::banc {

namespace {

constexpr double PI = std::numbers::pi;
using Complexe = std::complex<double>;

// La fenêtre de Blackman-Harris à 7 termes, sur n points : ses lobes de côté sont sous −180 dB.
double fenetre(std::size_t i, std::size_t n) {
    static constexpr double A[7] = {0.27105140069342, 0.43329793923448, 0.21812299954311, 0.06592544638803,
                                    0.01081174209837, 0.00077658482522, 0.00001388721735};
    const double x = 2 * PI * static_cast<double>(i) / static_cast<double>(n);
    double w = 0;
    for (int k = 0; k < 7; k++) w += (k % 2 == 0 ? 1 : -1) * A[k] * std::cos(k * x);
    return w;
}
// Le spectre est calculé quatre fois plus fin que le signal ne le demande (des zéros à sa suite) : une
// raie qui tombe entre deux cases y perd moins de 0,02 dB.
constexpr std::size_t FINESSE = 4;
// La demi-largeur du lobe principal de la fenêtre, en cases du spectre.
constexpr int LOBE = 8 * FINESSE;

// La transformée de Fourier rapide, sur place ; la taille est une puissance de 2.
void fourier(std::vector<Complexe>& x) {
    const std::size_t n = x.size();
    for (std::size_t i = 1, j = 0; i < n; i++) {
        std::size_t bit = n >> 1;
        for (; (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(x[i], x[j]);
    }
    for (std::size_t pas = 2; pas <= n; pas <<= 1) {
        const Complexe w = std::polar(1.0, -2 * PI / static_cast<double>(pas));
        for (std::size_t i = 0; i < n; i += pas) {
            Complexe wk = 1;
            for (std::size_t k = 0; k < pas / 2; k++) {
                const Complexe a = x[i + k], b = x[i + k + pas / 2] * wk;
                x[i + k] = a + b;
                x[i + k + pas / 2] = a - b;
                wk *= w;
            }
        }
    }
}

// L'amplitude du sinus de cette fréquence dans le signal, par corrélation sous la fenêtre.
double amplitude_a(const Signal& s, double frequence, double hz) {
    const std::size_t n = s.size();
    if (n == 0) return 0;
    const Complexe pas = std::polar(1.0, -2 * PI * hz / frequence);
    Complexe tourne = 1, somme = 0;
    double poids = 0;
    for (std::size_t i = 0; i < n; i++) {
        const double w = fenetre(i, n);
        somme += w * s[i] * tourne;
        poids += w;
        tourne *= pas;
        // Le produit répété finit par dériver : il est remis sur le cercle de temps en temps.
        if ((i & 1023) == 1023) tourne /= std::abs(tourne);
    }
    return 2 * std::abs(somme) / poids;
}

std::size_t puissance_de_2(std::size_t n) {
    std::size_t p = 1;
    while (p * 2 <= n) p *= 2;
    return p;
}

double temps_cpu(bool tout) { return static_cast<double>(clock_gettime_nsec_np(tout ? CLOCK_PROCESS_CPUTIME_ID : CLOCK_THREAD_CPUTIME_ID)) * 1e-9; }

// Le code du module de ce nom (« saturation »), ou 0.
std::uint8_t module_de(const std::string& nom) {
    const std::string debut = nom + ".";
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++)
        if (std::string_view(reg::REGLAGES[i].id).starts_with(debut)) return static_cast<std::uint8_t>(reg::REGLAGES[i].code >> 8);
    return 0;
}

}  // namespace

Son Son::depuis(double debut_s, double duree_s) const {
    Son s;
    s.frequence = frequence;
    const std::size_t a = std::min(g.size(), static_cast<std::size_t>(debut_s * frequence));
    const std::size_t b = duree_s >= 1e8 ? g.size() : std::min(g.size(), a + static_cast<std::size_t>(duree_s * frequence));
    s.g.assign(g.begin() + static_cast<std::ptrdiff_t>(a), g.begin() + static_cast<std::ptrdiff_t>(b));
    s.d.assign(d.begin() + static_cast<std::ptrdiff_t>(a), d.begin() + static_cast<std::ptrdiff_t>(b));
    return s;
}

Signal Son::mono() const {
    Signal m(g.size());
    for (std::size_t i = 0; i < m.size(); i++) m[i] = 0.5 * (g[i] + d[i]);
    return m;
}

double en_db(double amplitude) { return amplitude > 0 ? std::max(SILENCE_DB, 20 * std::log10(amplitude)) : SILENCE_DB; }

Signal sinus(double hz, double amplitude, double frequence, std::size_t n, double phase) {
    Signal s(n);
    for (std::size_t i = 0; i < n; i++) s[i] = amplitude * std::sin(2 * PI * hz * static_cast<double>(i) / frequence + phase);
    return s;
}

Signal silence(std::size_t n) { return Signal(n, 0.0); }

Signal bruit(double amplitude, std::size_t n, std::uint64_t graine) {
    Hasard h(graine);
    Signal s(n);
    for (double& v : s) v = amplitude * h.signe();
    return s;
}

Signal somme(const Signal& a, const Signal& b) {
    Signal s(std::max(a.size(), b.size()), 0.0);
    for (std::size_t i = 0; i < a.size(); i++) s[i] += a[i];
    for (std::size_t i = 0; i < b.size(); i++) s[i] += b[i];
    return s;
}

Niveaux niveaux(const Signal& s) {
    double crete = 0, energie = 0;
    for (double v : s) {
        crete = std::max(crete, std::fabs(v));
        energie += v * v;
    }
    return {en_db(crete), s.empty() ? SILENCE_DB : en_db(std::sqrt(energie / static_cast<double>(s.size())))};
}

Spectre spectre(const Signal& s, double frequence) {
    Spectre sp;
    const std::size_t n = puissance_de_2(s.size());
    if (n < 2) return sp;
    std::vector<Complexe> x(n * FINESSE);
    double poids = 0;
    for (std::size_t i = 0; i < n; i++) {
        const double w = fenetre(i, n);
        x[i] = w * s[i];
        poids += w;
    }
    fourier(x);
    sp.pas = frequence / static_cast<double>(n * FINESSE);
    sp.db.resize(n * FINESSE / 2 + 1);
    for (std::size_t k = 0; k < sp.db.size(); k++) sp.db[k] = en_db(2 * std::abs(x[k]) / poids);
    return sp;
}

double Spectre::pic(double de_hz, double a_hz, double* ou_hz) const {
    double pire = SILENCE_DB;
    if (db.empty()) return pire;
    const auto a = static_cast<std::size_t>(std::max(0.0, std::ceil(de_hz / pas)));
    const auto b = std::min(db.size() - 1, static_cast<std::size_t>(std::max(0.0, std::floor(a_hz / pas))));
    for (std::size_t k = a; k <= b; k++)
        if (db[k] > pire) {
            pire = db[k];
            if (ou_hz != nullptr) *ou_hz = static_cast<double>(k) * pas;
        }
    return pire;
}

double raie_db(const Signal& s, double frequence, double hz) { return en_db(amplitude_a(s, frequence, hz)); }

double hauteur_hz(const Signal& s, double frequence, double vers_hz) {
    // À gros grain par le spectre (la plus forte case à un demi-ton près), puis au plus juste : le
    // sommet de la raie, cherché entre les deux cases voisines.
    const Spectre sp = spectre(s, frequence);
    if (sp.db.empty()) return 0;
    double centre = vers_hz;
    sp.pic(vers_hz / std::exp2(1.0 / 12), vers_hz * std::exp2(1.0 / 12), &centre);
    double bas = centre - 2 * sp.pas, haut = centre + 2 * sp.pas;
    for (int tour = 0; tour < 60; tour++) {
        const double a = bas + (haut - bas) / 3, b = haut - (haut - bas) / 3;
        if (amplitude_a(s, frequence, a) < amplitude_a(s, frequence, b)) bas = a;
        else haut = b;
    }
    return 0.5 * (bas + haut);
}

double cents(double hz, double reference_hz) { return 1200 * std::log2(hz / reference_hz); }

Repliement repliement(const Signal& s, double frequence, double f0, double jusqu_a_hz) {
    Repliement r;
    const Spectre sp = spectre(s, frequence);
    if (sp.db.empty() || f0 <= 0) return r;
    // La fondamentale au plus juste : à la centième harmonique, un écart d'un dixième de case compte.
    f0 = hauteur_hz(s, frequence, f0);
    const std::size_t fin = std::min(sp.db.size() - 1, static_cast<std::size_t>(jusqu_a_hz / sp.pas));
    std::vector<bool> harmonique(fin + 1, false);
    for (int k = 0; k * f0 <= jusqu_a_hz + LOBE * sp.pas; k++) {
        // Le zéro aussi : une composante continue n'est pas du repliement.
        const long centre = std::lround(k * f0 / sp.pas);
        for (long c = centre - LOBE; c <= centre + LOBE; c++)
            if (c >= 0 && c <= static_cast<long>(fin)) harmonique[static_cast<std::size_t>(c)] = true;
    }
    double plus_forte = SILENCE_DB, energie_h = 0, energie_e = 0;
    for (std::size_t c = 0; c <= fin; c++) {
        const double p = std::pow(10.0, sp.db[c] / 10);
        if (harmonique[c]) {
            plus_forte = std::max(plus_forte, sp.db[c]);
            energie_h += p;
        } else {
            energie_e += p;
            if (sp.db[c] > r.pire_db) {
                r.pire_db = sp.db[c];
                r.pire_hz = static_cast<double>(c) * sp.pas;
            }
        }
    }
    r.pire_db = std::max(SILENCE_DB, r.pire_db - plus_forte);
    r.total_db = energie_e > 0 && energie_h > 0 ? std::max(SILENCE_DB, 10 * std::log10(energie_e / energie_h)) : SILENCE_DB;
    return r;
}

double distorsion_db(const Signal& s, double frequence, double f0, int harmoniques) {
    const double fondamentale = amplitude_a(s, frequence, f0);
    double energie = 0;
    for (int k = 2; k <= harmoniques && k * f0 < frequence / 2; k++) {
        const double a = amplitude_a(s, frequence, k * f0);
        energie += a * a;
    }
    return fondamentale > 0 ? en_db(std::sqrt(energie) / fondamentale) : SILENCE_DB;
}

double gain_db(const Traitement& traiter, double frequence, double hz, std::size_t n, double amplitude) {
    const Signal sortie = traiter(sinus(hz, amplitude, frequence, n));
    const std::size_t moitie = sortie.size() / 2;
    const Signal fin(sortie.begin() + static_cast<std::ptrdiff_t>(moitie), sortie.end());
    return raie_db(fin, frequence, hz) - en_db(amplitude);
}

std::vector<std::pair<double, double>> reponse(const Traitement& traiter, double frequence, const std::vector<double>& hz) {
    std::vector<std::pair<double, double>> r;
    for (double f : hz) r.emplace_back(f, gain_db(traiter, frequence, f));
    return r;
}

std::vector<double> frequences_log(double de_hz, double a_hz, int nombre) {
    std::vector<double> f;
    for (int i = 0; i < nombre; i++) f.push_back(de_hz * std::pow(a_hz / de_hz, nombre > 1 ? static_cast<double>(i) / (nombre - 1) : 0));
    return f;
}

Signal enveloppe(const Signal& s, double frequence, double pas_ms) {
    const std::size_t pas = std::max<std::size_t>(1, static_cast<std::size_t>(pas_ms * 0.001 * frequence));
    Signal e;
    for (std::size_t i = 0; i < s.size(); i += pas) {
        double crete = 0;
        for (std::size_t k = i; k < std::min(s.size(), i + pas); k++) crete = std::max(crete, std::fabs(s[k]));
        e.push_back(crete);
    }
    return e;
}

double instant_ms(const Signal& s, double frequence, double part, bool descend) {
    double crete = 0;
    for (double v : s) crete = std::max(crete, std::fabs(v));
    if (crete <= 0) return -1;
    long ou = -1;
    for (std::size_t i = 0; i < s.size(); i++)
        if (std::fabs(s[i]) >= part * crete) {
            ou = static_cast<long>(i);
            if (!descend) break;
        }
    return ou < 0 ? -1 : 1000.0 * static_cast<double>(ou) / frequence;
}

double saut_db(const Signal& s) {
    double pire = 0;
    for (std::size_t i = 1; i < s.size(); i++) pire = std::max(pire, std::fabs(s[i] - s[i - 1]));
    return en_db(pire);
}

double cassure_db(const Signal& s) {
    double pire = 0;
    for (std::size_t i = 2; i < s.size(); i++) pire = std::max(pire, std::fabs(s[i] - 2 * s[i - 1] + s[i - 2]));
    return en_db(pire);
}

double nul_db(const Signal& a, const Signal& b, int retard) {
    double reste = 0, energie = 0;
    std::size_t n = 0;
    for (std::size_t i = 0; i < a.size(); i++) {
        const long j = static_cast<long>(i) + retard;
        if (j < 0 || j >= static_cast<long>(b.size())) continue;
        const double e = a[i] - b[static_cast<std::size_t>(j)];
        reste += e * e;
        energie += a[i] * a[i];
        n++;
    }
    if (n == 0 || energie <= 0) return reste > 0 ? 0 : SILENCE_DB;
    return reste > 0 ? std::max(SILENCE_DB, 10 * std::log10(reste / energie)) : SILENCE_DB;
}

int retard_de(const Signal& a, const Signal& b, int au_plus) {
    int meilleur = 0;
    double moindre = std::numeric_limits<double>::max();
    const std::size_t n = a.size() > static_cast<std::size_t>(au_plus) ? std::min<std::size_t>(a.size() - static_cast<std::size_t>(au_plus), 16384) : 0;
    for (int r = 0; r <= au_plus; r++) {
        double reste = 0;
        for (std::size_t i = 0; i < n && i + static_cast<std::size_t>(r) < b.size(); i++) {
            const double e = a[i] - b[i + static_cast<std::size_t>(r)];
            reste += e * e;
        }
        if (reste < moindre) {
            moindre = reste;
            meilleur = r;
        }
    }
    return meilleur;
}

std::size_t denormaux(const Signal& s) {
    std::size_t n = 0;
    for (double v : s) n += v != 0 && std::fabs(v) < std::numeric_limits<double>::min() ? 1 : 0;
    return n;
}

void avec_denormaux(const std::function<void()>& f) {
    std::fenv_t avant;
    std::fegetenv(&avant);
    std::fesetenv(FE_DFL_ENV);
    f();
    std::fesetenv(&avant);
}

std::uint64_t empreinte(const Son& s) {
    Empreinte e;
    e.ajouter(s.g.data(), s.g.size());
    e.ajouter(s.d.data(), s.d.size());
    return e.valeur();
}

double calcul_s(const std::function<void()>& f, bool tout) {
    const double debut = temps_cpu(tout);
    f();
    return temps_cpu(tout) - debut;
}

bool sous_sanitaire() {
#if __has_feature(address_sanitizer) || __has_feature(realtime_sanitizer)
    return true;
#else
    return false;
#endif
}

void dire_cout(const std::string& quoi, double calcul, double son) {
    std::printf("    %-58s %7.3f %% d'un cœur\n", quoi.c_str(), 100 * calcul / son);
}

// ---- L'établi.

Etabli::Etabli(const OptionsEtabli& o) : options_(o) { neuf(); }

Etabli::~Etabli() {
    fabrique::exemples_seulement(false);
    // Le garde-fou (noyau/garde.h) cache ce qu'un module rend de travers : ici, il le dit.
    if (moteur_ != nullptr && moteur_->ecartes() > 0) essais::echec(__FILE__, __LINE__, std::to_string(moteur_->ecartes()) + " lots n'étaient pas du son");
}

void Etabli::neuf() {
    // Les exemples se choisissent à la fabrication : celle des voix, avec le moteur, puis celle des tranches (la
    // batterie, les sources d'une piste), avec le projet.
    fabrique::exemples_seulement(options_.exemples);
    OptionsAtelier o;
    o.frequence = options_.frequence;
    o.fils = options_.fils;
    o.graine = options_.graine;
    o.facteur = options_.facteur;
    moteur_ = std::make_unique<Atelier>(o);
    moteur_->projet_debut();
    fabrique::exemples_seulement(false);
    projet_ouvert_ = true;
}

void Etabli::regler(int tranche, const std::string& id, double valeur, int rang) {
    const reg::Reglage* r = reg::trouver(std::string_view(id));
    if (r == nullptr) {
        essais::echec(__FILE__, __LINE__, "Etabli::regler : pas de réglage « " + id + " »");
        return;
    }
    const Atelier::Suite s = moteur_->regler(static_cast<std::uint8_t>(tranche), static_cast<std::uint16_t>(rang), r->code, valeur);
    if (s != Atelier::Suite::fait) essais::echec(__FILE__, __LINE__, "Etabli::regler : « " + id + " » n'est pas pris (hors de sa portée, ou son effet n'est pas posé)");
}

bool Etabli::effet(int tranche, int emplacement, const std::string& module) {
    const std::uint8_t sorte = module.empty() ? 0 : module_de(module);
    if (!module.empty() && sorte == 0) return false;
    return moteur_->poser_effet(static_cast<std::uint8_t>(tranche), static_cast<std::uint8_t>(emplacement), sorte) == Atelier::Suite::fait;
}

void Etabli::fil(int piste, int place, int source, const std::string& cible, double quantite, int cible_rang) {
    const reg::Reglage* r = reg::trouver(std::string_view(cible));
    if (r == nullptr) {
        essais::echec(__FILE__, __LINE__, "Etabli::fil : pas de réglage « " + cible + " »");
        return;
    }
    moteur_->poser_fil(static_cast<std::uint8_t>(piste), static_cast<std::uint16_t>(place), static_cast<std::uint8_t>(source),
                       static_cast<std::uint16_t>(cible_rang), r->code);
    moteur_->regler(static_cast<std::uint8_t>(piste), static_cast<std::uint16_t>(place), reg::id::fil_quantite, quantite);
}

Son Etabli::rendre(double secondes) {
    Son s;
    s.frequence = options_.frequence;
    if (projet_ouvert_) {
        // Le projet construit à côté prend la place : le temps de son fondu (quelques millisecondes) est jeté.
        moteur_->projet_fin();
        projet_ouvert_ = false;
        Signal g(TOUR * 16), d(TOUR * 16);
        moteur_->rendre(g.data(), d.data(), g.size());
    }
    const auto n = static_cast<std::size_t>(std::llround(secondes * options_.frequence));
    s.g.assign(n, 0.0);
    s.d.assign(n, 0.0);
    moteur_->rendre(s.g.data(), s.d.data(), n);
    moteur_->ramasser();
    return s;
}

void Etabli::note(int piste, int note, int velocite) {
    if (projet_ouvert_) rendre(0);
    Evenement e;
    e.sorte = Sorte::NoteJouee;
    e.tranche = static_cast<std::uint8_t>(piste);
    e.note = static_cast<std::uint8_t>(note);
    e.valeur = velocite;
    moteur_->jouer(e);
}

void Etabli::relacher(int piste, int note) {
    Evenement e;
    e.sorte = Sorte::NoteRelachee;
    e.tranche = static_cast<std::uint8_t>(piste);
    e.note = static_cast<std::uint8_t>(note);
    moteur_->jouer(e);
}

void Etabli::frapper(int fut, int velocite) {
    if (projet_ouvert_) rendre(0);
    Evenement e;
    e.sorte = Sorte::Frappe;
    e.tranche = PISTE_BATTERIE;
    e.rang = static_cast<std::uint16_t>(fut);
    e.valeur = velocite;
    moteur_->jouer(e);
}

// ---- Un effet seul.

namespace {

// Un moteur dont le général porte l'effet seul : ce qui entre par ajouter() le traverse et ressort.
struct Passage {
    Atelier moteur;
    std::uint8_t sorte;

    Passage(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages, bool actif = true)
        : moteur(OptionsAtelier{48000, 0, 1}), sorte(module_de(module)) {
        moteur.projet_debut();
        moteur.poser_effet(GENERAL, 0, sorte);
        for (const auto& [id, valeur] : reglages) regler(id, valeur);
        if (!actif) moteur.regler(GENERAL, 0, reg::id::emplacement_actif, 0);
        moteur.projet_fin();
        Signal rien(2 * TOUR * 16, 0.0);
        moteur.ajouter(rien.data(), TOUR * 16);
    }
    void regler(const std::string& id, double valeur) {
        if (const reg::Reglage* r = reg::trouver(std::string_view(id))) moteur.regler(GENERAL, 0, r->code, valeur);
    }
    // Passe un signal mono (le même des deux côtés), par blocs d'un tour ; rend le côté gauche.
    Signal passer(const Signal& entree, Signal* droite = nullptr) {
        const std::size_t n = entree.size() / TOUR * TOUR;
        Signal tampon(2 * n);
        for (std::size_t i = 0; i < n; i++) tampon[2 * i] = tampon[2 * i + 1] = entree[i];
        moteur.ajouter(tampon.data(), n);
        moteur.ramasser();
        Signal g(n);
        if (droite != nullptr) droite->resize(n);
        for (std::size_t i = 0; i < n; i++) {
            g[i] = tampon[2 * i];
            if (droite != nullptr) (*droite)[i] = tampon[2 * i + 1];
        }
        return g;
    }
};

}  // namespace

MesuresEffet mesurer_effet(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages) {
    MesuresEffet m;
    const double f = 48000;
    const Signal du_bruit = bruit(0.25, static_cast<std::size_t>(f), 7);
    const bool a_melange = reg::trouver(std::string_view(module + ".melange")) != nullptr;
    {
        // À 0 % de mélange : l'entrée, retardée de ce que l'effet annonce.
        std::vector<std::pair<std::string, double>> r = reglages;
        if (a_melange) r.emplace_back(module + ".melange", 0);
        Passage p(module, r);
        const Signal entree = du_bruit;
        const Signal sortie = p.passer(entree);
        // Le retard annoncé : celui du son d'entrée à 0 % (c'est l'emplacement qui l'applique).
        m.retard_annonce = retard_de(entree, sortie, 4096);
        m.nul_a_zero_db = a_melange ? nul_db(entree, sortie, m.retard_annonce) : 0;
    }
    {
        Passage p(module, reglages, false);
        const Signal sortie = p.passer(du_bruit);
        m.coupe_db = nul_db(du_bruit, sortie, m.retard_annonce);
    }
    {
        // À 100 % : le retard du son traité, s'il se reconnaît.
        std::vector<std::pair<std::string, double>> r = reglages;
        if (a_melange) r.emplace_back(module + ".melange", 100);
        Passage p(module, r);
        const Signal sortie = p.passer(du_bruit);
        const int retard = retard_de(du_bruit, sortie, 4096);
        m.retard_mesure = nul_db(du_bruit, sortie, retard) < -6 ? retard : -1;
    }
    {
        // Un sinus grave et lisse, qui ne s'arrête pas d'un passage au suivant : un effet retarde, et un sinus
        // qui recommencerait à chaque morceau poserait dans sa sortie un raccord qui n'est pas de lui. Un
        // morceau fait un nombre entier de tours, mais pas de périodes (22,15) : les réglages changent ainsi à
        // trois endroits de l'onde, loin de son passage par zéro, où un saut de volume ne se verrait pas.
        const std::size_t morceau = 151 * static_cast<std::size_t>(TOUR);
        const Signal tout = sinus(110, 0.25, f, 5 * morceau);
        auto part = [&](std::size_t k) {
            const auto debut = tout.begin() + static_cast<std::ptrdiff_t>(k * morceau);
            return Signal(debut, debut + static_cast<std::ptrdiff_t>(morceau));
        };
        // Par rapport à la crête du son, la sienne ou celle du morceau d'avant : un réglage qui monte ou
        // baisse le volume ne fait pas un clic pour autant.
        auto cassure = [](const Signal& s, const Signal& avant) { return cassure_db(s) - std::max(niveaux(s).crete_db, niveaux(avant).crete_db); };
        // Le premier morceau, où le son entre, n'est pas mesuré : ni ici, ni plus bas.
        Passage reference(module, reglages);
        reference.passer(part(0));
        Signal avant = reference.passer(part(1));
        m.clic_reference_db = cassure(avant, avant);
        for (std::size_t k = 2; k < 5; k++) {
            const Signal s = reference.passer(part(k));
            m.clic_reference_db = std::max(m.clic_reference_db, cassure(s, avant));
            avant = s;
        }
        // Chaque réglage continu va à un bout de sa course, à l'autre, puis revient.
        const std::uint8_t sorte = module_de(module);
        for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
            const reg::Reglage& r = reg::REGLAGES[i];
            if ((r.code >> 8) != sorte || r.genre != reg::Genre::continu || r.retire) continue;
            Passage p(module, reglages);
            p.passer(part(0));
            avant = p.passer(part(1));
            std::size_t k = 2;
            for (double v : {r.min, r.max, r.defaut}) {
                p.moteur.regler(GENERAL, 0, r.code, v);
                const Signal s = p.passer(part(k++));
                m.clic_db = std::max(m.clic_db, cassure(s, avant));
                avant = s;
            }
        }
    }
    {
        // Une impulsion, puis dix secondes de silence, sans la coupure des dénormaux.
        Passage p(module, reglages);
        p.moteur.garder_les_denormaux(true);
        Signal impulsion(static_cast<std::size_t>(10 * f), 0.0);
        impulsion[0] = 1;
        avec_denormaux([&] {
            Signal droite;
            const Signal sortie = p.passer(impulsion, &droite);
            m.denormaux = denormaux(sortie) + denormaux(droite);
        });
    }
    {
        // Son coût : dix secondes de bruit, avec et sans lui.
        const Signal long_bruit = bruit(0.25, static_cast<std::size_t>(10 * f), 3);
        Passage avec(module, reglages), sans("", {});
        const double a = calcul_s([&] { avec.passer(long_bruit); }), b = calcul_s([&] { sans.passer(long_bruit); });
        m.cout = std::max(0.0, a - b) / 10;
    }
    return m;
}

Son passer_effet(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages, const Son& entree) {
    Atelier moteur(OptionsAtelier{entree.frequence, 0, 1});
    moteur.projet_debut();
    moteur.poser_effet(GENERAL, 0, module_de(module));
    for (const auto& [id, valeur] : reglages)
        if (const reg::Reglage* r = reg::trouver(std::string_view(id))) moteur.regler(GENERAL, 0, r->code, valeur);
    moteur.projet_fin();
    Signal rien(2 * TOUR * 16, 0.0);
    moteur.ajouter(rien.data(), TOUR * 16);
    const std::size_t n = entree.g.size() / TOUR * TOUR;
    Signal tampon(2 * n);
    for (std::size_t i = 0; i < n; i++) {
        tampon[2 * i] = entree.g[i];
        tampon[2 * i + 1] = entree.d[i];
    }
    moteur.ajouter(tampon.data(), n);
    Son s;
    s.frequence = entree.frequence;
    s.g.resize(n);
    s.d.resize(n);
    for (std::size_t i = 0; i < n; i++) {
        s.g[i] = tampon[2 * i];
        s.d[i] = tampon[2 * i + 1];
    }
    return s;
}

bool ecouter(const std::string& dossier, const std::string& nom, const Son& s) {
    const std::string racine = essais::dossier_ecoute();
    if (racine.empty()) return false;
    const std::string ou = racine + "/" + dossier;
    mkdir(racine.c_str(), 0777);
    mkdir(ou.c_str(), 0777);
    outils::EcritureWav wav;
    std::string pourquoi;
    if (!wav.ouvrir(ou + "/" + nom + ".wav", static_cast<std::uint32_t>(s.frequence), outils::FormatWav::entier24, pourquoi)) return false;
    return wav.ecrire(s.g.data(), s.d.data(), s.g.size()) && wav.terminer(pourquoi);
}

}  // namespace atelier::banc
