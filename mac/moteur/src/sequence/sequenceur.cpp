// TakoTakt Atelier : le séquenceur (voir sequenceur.h).
//
// avancer() fait une chose à la fois, la plus proche dans le temps. Au même échantillon, dans cet
// ordre, celui de la DS : les fins de notes, la fin des verrous, le premier temps de la mesure (les
// coupures, puis la scène), les verrous d'un pas, ses notes, et la décision d'un pas. Décider un pas
// ne dit rien encore : ce qu'il jouera attend son instant.
#include "sequence/sequenceur.h"

#include <algorithm>
#include <cmath>
#include <limits>
#include <utility>

#include "noyau/bloc.h"

// Entre chevrons : celui de la DS (source/coeur), et non celui de ce dossier.
extern "C" {
#include <sequenceur.h>
}

namespace atelier::sequence {

namespace {

namespace id = reg::id;

constexpr std::int64_t JAMAIS = std::numeric_limits<std::int64_t>::max();
constexpr int NOTES_MAX = NOTES_ACCORD_MAX;
constexpr int OCTAVES_MAX = 4;
constexpr int OCTAVE_DS = 3;        // l'octave 0 de l'Atelier (C3 = 60)
constexpr double RIEN = 1e-9;       // le bruit d'un calcul en 64 bits, en impulsions
constexpr int CROCHE_IMPRIMEE = 6;  // à chaque double croche, une piste imprimée apprend où en est le morceau
constexpr std::uint16_t IMPRIMEE_MUETTE = 255;
constexpr int TEMPS_COMPTES = 4;        // le décompte : une mesure
constexpr double CRETE_FAIBLE = 0.7;     // un clic qui n'est pas un premier temps

static_assert(NB_CHOIX_BASSE == 6 && BASSE_QUINTE_GRAVE == 5);      // pas.degre : R, 3, 5, 7, 8, 5b

constexpr std::size_t z(int i) noexcept [[clang::nonblocking]] { return static_cast<std::size_t>(i); }

constexpr std::uint16_t bit(int cible) noexcept [[clang::nonblocking]] { return static_cast<std::uint16_t>(1u << cible); }

std::uint8_t note_juste(int n) noexcept [[clang::nonblocking]] { return static_cast<std::uint8_t>(std::clamp(n, 0, 127)); }

// Les accords sont ceux de la DS : accords.c et la note de basse de sequenceur.c, tels quels. Des
// calculs sur leurs seuls arguments, sans rien qui attende ; le C ne sait pas le promettre au
// compilateur, RealtimeSanitizer le vérifie en tournant.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"
int notes_de_la_ds(const accord_t& a, std::uint8_t notes[NOTES_MAX]) noexcept [[clang::nonblocking]] {
    return ::accord_notes(&a, notes);
}
int basse_de_la_ds(const accord_t& a, int degre, int octave) noexcept [[clang::nonblocking]] {
    return ::seq_note_basse(&a, degre, octave);
}
#pragma clang diagnostic pop

accord_t accord_de_la_ds(const Accord& a) noexcept [[clang::nonblocking]] {
    accord_t d{};
    d.fond = a.fondamentale;
    d.qualite = a.qualite;
    d.renv = a.renversement;
    d.voicing = a.voicing;
    d.octave = static_cast<std::int8_t>(a.octave + OCTAVE_DS);
    d.duree = a.duree;
    return d;
}

// Le finaliseur de splitmix64 : chaque bit de l'entrée change la moitié de ceux de la sortie.
constexpr std::uint64_t meler(std::uint64_t x) noexcept [[clang::nonblocking]] {
    x = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9u;
    x = (x ^ (x >> 27)) * 0x94D049BB133111EBu;
    return x ^ (x >> 31);
}

// Retire une ligne d'une table sans changer l'ordre des autres : à un même instant, ce qui est parti
// d'abord finit d'abord.
template <typename T, std::size_t N>
void retirer(std::array<T, N>& table, int& nombre, int i) noexcept [[clang::nonblocking]] {
    for (nombre--; i < nombre; i++) table[z(i)] = table[z(i + 1)];
}

// Ce qui commence avec une mesure, quand ce n'est pas une scène : rien, ou la fin du morceau.
constexpr int RIEN_NE_COMMENCE = -1, FIN_DU_MORCEAU = -2;

// Le pas d'un verrou que pose un fill : celui d'aucun motif, personne ne le relâche avant lui.
constexpr std::uint16_t PAS_DU_FILL = 0xFFFF;

// Ce que tire un pas.
enum Tirage { T_CHANCE, T_ARPEGE, T_INSTANT, T_VELOCITE };

}  // namespace

// --- Le temps ------------------------------------------------------------------------------------

// Le premier échantillon à partir de l'instant, comme une impulsion de la DS dans son bloc.
Sequenceur::Instant Sequenceur::instant(double place_, double ecart) const noexcept [[clang::nonblocking]] {
    return {place_, ecart, static_cast<std::int64_t>(std::ceil(temps(place_) + ecart - 1e-6))};
}

// Ce que dure une impulsion : l'horloge reçue l'emporte, puis la scène, puis le morceau.
double Sequenceur::impulsion_voulue() const noexcept [[clang::nonblocking]] {
    return dehors_ > 0 ? dehors_ : frequence_ * 60 / (m_->tempo_de(entendue_) * IMPULSIONS_NOIRE);
}

// La place ne saute pas : le nouveau tempo vaut à partir du bloc qui vient, et tout ce qui attend suit.
void Sequenceur::changer_tempo() noexcept [[clang::nonblocking]] {
    if (m_ == nullptr) return;
    const double neuf = impulsion_voulue();
    if (neuf == par_impulsion_) return;
    const auto maintenant = static_cast<double>(debut_);
    ancre_place_ = place_a(maintenant);
    ancre_t_ = maintenant;
    par_impulsion_ = par_avant_ = neuf;
    revoir_les_instants();
}

// Le son et le tempo sont désormais ceux de la scène en cours.
void Sequenceur::prendre_la_scene() noexcept [[clang::nonblocking]] {
    entendue_ = scene_;
    accorde_ = false;
    changer_tempo();
    par_avant_ = par_impulsion_;
}

// Le tempo ou la fréquence a changé : ce qui attend garde sa place, pas son échantillon.
void Sequenceur::revoir_les_instants() noexcept [[clang::nonblocking]] {
    auto revoir = [this](Instant& i) noexcept [[clang::nonblocking]] { i = instant(i.place, i.ecart); };
    for (int i = 0; i < nb_attente_; i++) {
        revoir(attente_[z(i)].quand);
        revoir(attente_[z(i)].fin);
    }
    for (int i = 0; i < nb_tenues_; i++)
        if (!tenues_[z(i)].liee) revoir(tenues_[z(i)].fin);
    for (int i = 0; i < nb_actifs_; i++)
        if (actifs_[z(i)].finit) revoir(actifs_[z(i)].fin);
    ech_mesure_ = instant(static_cast<double>(mesure_ * IMPULSIONS_MESURE), 0).ech;
    a_prevoir_ = true;
}

void Sequenceur::preparer(double frequence) noexcept [[clang::nonblocking]] {
    if (frequence == frequence_ || !(frequence > 0)) return;
    // Les échantillons se comptent désormais depuis ici. Les écarts, en échantillons, changent d'unité.
    ancre_place_ = place_a(static_cast<double>(debut_));
    ancre_t_ = 0;
    debut_ = curseur_ = 0;
    const double rapport = frequence / frequence_;
    frequence_ = frequence;
    par_impulsion_ *= rapport;
    par_avant_ *= rapport;
    dehors_ *= rapport;
    for (int i = 0; i < nb_attente_; i++) {
        attente_[z(i)].quand.ecart *= rapport;
        attente_[z(i)].fin.ecart *= rapport;
    }
    for (int i = 0; i < nb_tenues_; i++) tenues_[z(i)].fin.ecart *= rapport;
    for (int i = 0; i < nb_actifs_; i++) actifs_[z(i)].fin.ecart *= rapport;
    revoir_les_instants();
}

// L'instant exact de ce qui se fait. En retard sur lui (une file pleine, un pas posé trop tard), il se
// fait maintenant.
void Sequenceur::dater(const Instant& i) noexcept [[clang::nonblocking]] {
    const double f = static_cast<double>(curseur_) - (temps(i.place) + i.ecart);
    const bool juste = f > 0 && f < 1;
    fraction_ = juste ? f : 0;
    const double depuis = i.place - std::floor(i.place + RIEN);
    impulsion_ = i.ecart == 0 && depuis > RIEN ? depuis * par_impulsion_ : 0;
}

// Où tombe une place une fois le swing passé. Le pas impair d'une paire tombe à « swing » % de la
// paire ; ce qui est entre deux pas suit. Le swing du morceau vaut pour les doubles croches de toutes
// les pistes, quel que soit leur pas : elles restent ensemble. Celui d'un motif le remplace, et vaut
// pour les paires de ses propres pas. Les triolets restent droits.
double Sequenceur::swinguer(const Motif& m, double place_) const noexcept [[clang::nonblocking]] {
    const bool propre = m.swing > 50;
    const double s = propre ? m.swing : m_->swing;
    if (s <= 50 || m.division == TRIOLET) return place_;
    const double paire = propre ? 2 * DIVISIONS[m.division] : IMPULSIONS_NOIRE / 2;
    const double base = std::floor(place_ / paire) * paire, x = place_ - base;
    const double moitie = paire / 2, impair = paire * s / 100;
    return base + (x < moitie ? x * impair / moitie : impair + (x - moitie) * (paire - impair) / moitie);
}

// --- Le hasard -----------------------------------------------------------------------------------

// De 0 à 1 (exclu), d'après la graine, la voie et le pas seulement : ni l'ordre des pistes, ni une
// coupure, ni l'endroit d'où part la lecture n'y changent rien.
double Sequenceur::tirage(int quoi, int voie, std::int64_t pas) const noexcept [[clang::nonblocking]] {
    // Soixante-quatre voies de soixante-quatre tirages tiennent dans un pas. Celles d'au-delà prennent, chez les premières,
    // des tirages que personne ne fait (il y en a moins de huit) : deux voies n'ont jamais le même.
    const std::uint64_t ou = static_cast<std::uint64_t>(pas) * 4096 + static_cast<std::uint64_t>(voie % 64 * 64 + voie / 64 * 8 + quoi);
    const std::uint64_t x = meler(meler(graine_ + 0x9E3779B97F4A7C15u) ^ (ou + 1) * 0x9E3779B97F4A7C15u);
    return static_cast<double>(x >> 11) * 0x1p-53;
}

// --- Ce que joue un pas --------------------------------------------------------------------------

Sequenceur::Section Sequenceur::section_a(double place_) const noexcept [[clang::nonblocking]] {
    if (place_ < static_cast<double>(scene_debut_ * IMPULSIONS_MESURE)) return {avant_scene_, avant_scene_debut_};
    Section s{scene_, scene_debut_};
    const auto mesure = static_cast<std::int64_t>(std::floor(place_ / IMPULSIONS_MESURE));
    // Celles qui viennent, une à une : celle qu'on a demandée, puis, dans le déroulé, celle qui suit. À la barre qui vient, c'est
    // ce que dit ce_qui_commence ; le pas où finit une longue note peut en être plus loin.
    for (int demandee = scene_attend_; mesure >= mesure_; demandee = -1) {
        const std::int64_t fin = deroule_ ? std::max(s.debut + cycle_de(s.scene), mesure_) : JAMAIS;
        const std::int64_t depart = demandee >= 0 ? std::min(std::max(scene_mesure_, mesure_), fin) : fin;
        const int qui = demandee >= 0 ? demandee : apres(s.scene);
        if (mesure < depart || qui < 0) break;
        s = {qui, depart};
    }
    return s;
}

// Cette place est-elle à une section qui part après la barre qui vient, et laquelle ? Seulement quand les sections repartent : le
// pas lointain y serait un autre pas. Sinon il se lit comme il s'est toujours lu, de la section qui joue.
bool Sequenceur::plus_loin(double place_, Section& s) const noexcept [[clang::nonblocking]] {
    if (!m_->repart || place_ < static_cast<double>((mesure_ + 1) * IMPULSIONS_MESURE)) return false;
    s = section_a(place_);
    return s.debut > mesure_;
}

// L'accord qui joue à cette place, son rang entier, et la place où il a commencé dans ce tour de sa suite : celle de la scène
// qui joue là. La suite A se compte depuis le début du morceau, à moins que les sections repartent ; les autres sont à leurs
// scènes, et commencent avec elles.
int Sequenceur::accord_a(double place_, double& debut) const noexcept [[clang::nonblocking]] {
    const Section ici = section_a(place_);
    const int suite = m_->scenes[z(ici.scene)].suite, premier = rang_d_accord(suite, 0), nombre = m_->nb_accords[z(suite)];
    std::int64_t total = 0;
    debut = 0;
    for (int i = 0; i < nombre; i++) total += m_->accords[z(premier + i)].duree * IMPULSIONS_NOIRE;
    if (total == 0) return premier;
    const auto t = static_cast<std::int64_t>(std::floor(place_ + 1e-6));
    const std::int64_t origine = suite != 0 || m_->repart ? ici.debut * IMPULSIONS_MESURE : 0;
    std::int64_t reste = std::max<std::int64_t>(t - origine, 0) % total;
    for (int i = 0; i < nombre; i++) {
        const std::int64_t d = m_->accords[z(premier + i)].duree * IMPULSIONS_NOIRE;
        if (reste < d) {
            debut = static_cast<double>(t - reste);
            return premier + i;
        }
        reste -= d;
    }
    return premier;
}

// Ce que joue une scène qui part, et ce que des cases y ont changé. Dans le déroulé, elles se suivent seules : ce qui est
// coupé le reste d'une scène à l'autre, sinon la suivante le rétablirait sans que personne ne l'ait demandé.
std::uint16_t Sequenceur::jouent_de(int scene, const Cases& c) const noexcept [[clang::nonblocking]] {
    const std::uint16_t jouent = dit(scene, c);
    return deroule_ ? static_cast<std::uint16_t>(jouent & ~m_->muets) : jouent;
}

// Ce que dure une scène, en mesures.
int Sequenceur::cycle_de(int scene) const noexcept [[clang::nonblocking]] { return std::max<int>(m_->scenes[z(scene)].cycle, 1); }

// La mesure où finit la scène qui joue.
std::int64_t Sequenceur::fin_de_la_scene() const noexcept [[clang::nonblocking]] { return scene_debut_ + cycle_de(scene_); }

// La scène qui part avec la mesure à venir : celle qu'on a demandée ; ou, dans le déroulé, la suivante quand
// celle-ci finit. Un cycle, un nombre de scènes changés en jouant valent donc tout de suite.
int Sequenceur::ce_qui_commence() const noexcept [[clang::nonblocking]] {
    const bool finit = deroule_ && mesure_ >= fin_de_la_scene();
    if (scene_attend_ >= 0 && (finit || scene_mesure_ <= mesure_)) return scene_attend_;
    if (!finit) return RIEN_NE_COMMENCE;
    const int suite = apres_la_scene();
    return suite >= 0 ? suite : FIN_DU_MORCEAU;
}

// Celle qui suit d'elle-même celle-ci, dans le déroulé : la suivante, ou elle encore si on la tient ; −1 : la fin.
int Sequenceur::apres(int scene) const noexcept [[clang::nonblocking]] {
    const bool derniere = scene + 1 >= m_->nb_scenes;
    if (tenue_ == 1 || (tenue_ == 2 && derniere)) return scene;
    return derniere ? -1 : scene + 1;
}

void Sequenceur::tenir(int laquelle) noexcept [[clang::nonblocking]] {
    if (laquelle == tenue_) return;
    tenue_ = laquelle;
    // Ce qui vient après la scène a changé : son énergie, ses variations, et les pas déjà prévus de sa première mesure.
    a_prevoir_ = true;
}

// Un pas de la mesure d'après la fin, tiré en arrière, tomberait avant elle : il n'est pas du morceau.
bool Sequenceur::apres_la_fin(double place_) const noexcept [[clang::nonblocking]] {
    return deroule_ && place_ >= static_cast<double>(mesure_ * IMPULSIONS_MESURE) && ce_qui_commence() == FIN_DU_MORCEAU;
}

double Sequenceur::fin() const noexcept [[clang::nonblocking]] {
    if (!deroule_ || scene_attend_ >= 0 || apres_la_scene() >= 0) return std::numeric_limits<double>::infinity();
    return static_cast<double>(std::max(fin_de_la_scene(), mesure_) * IMPULSIONS_MESURE);
}

// Ce que laissent jouer les coupures et la scène à cette place : un pas décidé un peu avant la mesure
// joue déjà selon ce qui part avec elle.
std::uint16_t Sequenceur::jouent_a(double place_) const noexcept [[clang::nonblocking]] {
    if (place_ < static_cast<double>(mesure_ * IMPULSIONS_MESURE)) return jouent_;
    Section s;
    const bool loin = plus_loin(place_, s);
    const int scene = loin ? s.scene : ce_qui_commence();
    std::uint16_t jouent = scene >= 0 ? jouent_de(scene, {}) : static_cast<std::uint16_t>(jouent_ ^ bascules_);
    if (attendent_ == 0) return jouent;
    for (const std::uint8_t t : LES_PISTES)
        if (loin ? depart_de(t) == s.debut : part(t)) jouent = avec_la_case(jouent, t, demandees_[t].presence, scene >= 0 ? scene : scene_);
    return jouent;
}

bool Sequenceur::voie_joue(int voie, double place_) const noexcept [[clang::nonblocking]] {
    // Break, Roulement : le geste l'emporte sur tout.
    return !live_.tait(voie) && m_->s_entend(voie, jouent_a(place_), seules_);
}

// --- Les variations (S510) ------------------------------------------------------------------------

int Sequenceur::variation_qui_joue(int tranche) const noexcept [[clang::nonblocking]] {
    const int lancee = lancees_[z(tranche)];
    return lancee >= 0 ? lancee : m_->variation_de(tranche, scene_);
}

// Ce qu'on a demandé pour cette piste part-il avec la mesure à venir ?
bool Sequenceur::part(int tranche) const noexcept [[clang::nonblocking]] {
    return demandees_[z(tranche)] != Demande{} && (demandees_mesure_[z(tranche)] <= mesure_ || (deroule_ && mesure_ >= fin_de_la_scene()));
}

// La mesure où partira ce qu'on a demandé pour cette piste.
std::int64_t Sequenceur::depart_de(int tranche) const noexcept [[clang::nonblocking]] {
    const std::int64_t m = demandees_mesure_[z(tranche)];
    return std::max(deroule_ ? std::min(m, fin_de_la_scene()) : m, mesure_);
}

// La variation que joue cette piste à cette place : un pas décidé un peu avant la mesure lit déjà ce qui part avec elle, et
// un pas de la mesure d'avant, retenu jusqu'après, lit encore la sienne.
int Sequenceur::variation_a(int tranche, double place_) const noexcept [[clang::nonblocking]] {
    if (place_ < static_cast<double>(avant_mesure_ * IMPULSIONS_MESURE)) return avant_[z(tranche)];
    if (place_ < static_cast<double>(mesure_ * IMPULSIONS_MESURE)) return variation_qui_joue(tranche);
    const int demandee = demandees_[z(tranche)].variation;
    if (Section s; plus_loin(place_, s)) return demandee >= 0 && depart_de(tranche) == s.debut ? demandee : m_->variation_de(tranche, s.scene);
    const int lancee = demandee != AUCUNE && part(tranche) ? demandee : (ce_qui_commence() >= 0 ? DE_LA_SCENE : lancees_[z(tranche)]);
    return lancee >= 0 ? lancee : m_->variation_de(tranche, scene_a(place_));
}

// --- Les cases (une scène, pour une seule piste) ---------------------------------------------------

namespace {
constexpr std::uint16_t LES_FUTS_DE_LA_BATTERIE = static_cast<std::uint16_t>(futs::TOUS_LES_FUTS << CIBLE_FUT);
// Ce qu'une scène dit d'une piste : si elle joue ; et de la batterie, lesquels de ses fûts.
constexpr std::uint16_t cibles_de(int tranche) noexcept [[clang::nonblocking]] {
    return static_cast<std::uint16_t>(bit(cible_de_piste(tranche)) | (tranche == BATTERIE ? LES_FUTS_DE_LA_BATTERIE : 0));
}
}  // namespace

void Sequenceur::mettre(Cases& c, int tranche, Presence p, int scene) const noexcept [[clang::nonblocking]] {
    if (p == Presence::inchangee) return;
    const auto sienne = static_cast<std::uint16_t>(bit(cible_de_piste(tranche)));
    c.jouent = static_cast<std::uint16_t>(c.jouent & ~cibles_de(tranche));
    c.se_taisent = static_cast<std::uint16_t>(c.se_taisent & ~sienne);
    if (p == Presence::se_tait) c.se_taisent = static_cast<std::uint16_t>(c.se_taisent | sienne);
    if (p != Presence::joue) return;
    const bool sans_un_fut = tranche == BATTERIE && (m_->scenes[z(scene)].jouent & LES_FUTS_DE_LA_BATTERIE) == 0;
    c.jouent = static_cast<std::uint16_t>(c.jouent | sienne | (sans_un_fut ? LES_FUTS_DE_LA_BATTERIE : 0));
}

// Ce qui joue, une fois cette case partie pour cette piste. Elle s'en va : ses fûts restent comme ils étaient, rien n'en sonne.
std::uint16_t Sequenceur::avec_la_case(std::uint16_t jouent, int tranche, Presence p, int scene) const noexcept [[clang::nonblocking]] {
    if (p == Presence::inchangee) return jouent;
    if (p == Presence::se_tait) return static_cast<std::uint16_t>(jouent & ~bit(cible_de_piste(tranche)));
    Cases c;
    mettre(c, tranche, p, scene);
    const std::uint16_t siennes = cibles_de(tranche);
    return static_cast<std::uint16_t>((jouent & ~siennes) | (jouent_de(scene, c) & siennes));
}

int Sequenceur::rang_du_pas(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    if (m_->repart) {
        // Une mesure tient un nombre entier de pas, quelle que soit leur division.
        const int d = DIVISIONS[m_->motifs[z(piste_de(voie))].division];
        k = std::max<std::int64_t>(k - section_a(static_cast<double>(k * d)).debut * IMPULSIONS_MESURE / d, 0);
    }
    return static_cast<int>(k % m_->longueur_de(voie));
}

int Sequenceur::pas_lu(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    const int t = piste_de(voie);
    return pas_ecrit(variation_a(t, static_cast<double>(k * DIVISIONS[m_->motifs[z(t)].division])), rang_du_pas(voie, k), m_->tour_de(voie));
}

Pas Sequenceur::pas_de(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    const int i = rang_du_pas(voie, k);
    Pas p = m_->pas[z(voie)][z(pas_lu(voie, k))];
    // Un pas dont ce n'est pas le tour est un pas vide, verrous compris : rien ne s'y ajoute, et son tirage reste le sien.
    const auto selon_sa_condition = [&](Pas x) noexcept [[clang::nonblocking]] {
        if (x.condition != TOUJOURS && !condition_tenue(voie, k, x.condition)) {
            x.actif = false;
            x.verrous = AUCUN_VERROU;
        }
        return x;
    };
    const int t = piste_de(voie);
    if (!est_un_fut(voie) || (changes_ >> t & 1) == 0) return selon_sa_condition(p);
    const int f = fut_de(voie), d = DIVISIONS[m_->motifs[z(t)].division];
    if (const int fill = (fills_ecrits_ >> t & 1) != 0 ? -1 : fill_a(t, k * d); fill >= 0 && futs::remplir(fill, f, k * d, p)) return p;
    const auto place_ = static_cast<double>(k * d);
    const bool apres = rangs_apres_[z(t)].comptent() >= 0 && place_ >= static_cast<double>(mesure_ * IMPULSIONS_MESURE);
    return selon_sa_condition(futs::mener(p, (apres ? rangs_apres_ : rangs_)[z(t)], f, i, d, energie_a(t, place_)));
}

// --- Les conditions (S721) ------------------------------------------------------------------------

Sequenceur::Bornes Sequenceur::scene_autour(double place_) const noexcept [[clang::nonblocking]] {
    if (place_ < static_cast<double>(scene_debut_ * IMPULSIONS_MESURE)) return {avant_scene_debut_, scene_debut_};
    if (Section s; plus_loin(place_, s)) return {s.debut, deroule_ ? s.debut + cycle_de(s.scene) : FIN_INCONNUE};
    if (place_ >= static_cast<double>(mesure_ * IMPULSIONS_MESURE))
        if (const int qui = ce_qui_commence(); qui >= 0) return {mesure_, deroule_ ? mesure_ + cycle_de(qui) : FIN_INCONNUE};
    if (!deroule_ && scene_attend_ < 0) return {scene_debut_, FIN_INCONNUE};
    std::int64_t fin = deroule_ ? fin_de_la_scene() : scene_mesure_;
    if (scene_attend_ >= 0) fin = std::min(fin, scene_mesure_);
    return {scene_debut_, std::max(fin, mesure_)};
}

// Un fill joue-t-il à cette place, pour les pas « Fill » de cette piste ? Celui qu'on tient vaut pour toutes ; celui qui vient
// seul, pour son kit, et celui de la batterie pour les instruments.
bool Sequenceur::un_fill(int tranche, std::int64_t place_) const noexcept [[clang::nonblocking]] {
    return live_.fill() >= 0 || fill_seul(m_->est_un_kit(tranche) ? tranche : BATTERIE, place_, scene_autour(static_cast<double>(place_)).debut) >= 0;
}

// Le tour d'un pas : combien de fois sa boucle est déjà passée par lui depuis le départ de la scène.
bool Sequenceur::condition_tenue(int voie, std::int64_t k, std::uint8_t condition) const noexcept [[clang::nonblocking]] {
    const int t = piste_de(voie), d = DIVISIONS[m_->motifs[z(t)].division], longueur = m_->longueur_de(voie);
    if (condition == EN_FILL || condition == HORS_FILL) return un_fill(t, k * d) == (condition == EN_FILL);
    const Bornes la = scene_autour(static_cast<double>(k * d));
    const std::int64_t tour = std::max<std::int64_t>(k - la.debut * IMPULSIONS_MESURE / d, 0) / longueur;
    switch (condition) {
        case PREMIER: return tour == 0;
        case PAS_PREMIER: return tour != 0;
        case DERNIER: return la.fin != FIN_INCONNUE && (k + longueur) * d >= la.fin * IMPULSIONS_MESURE;
        default: break;
    }
    const auto rang = static_cast<std::size_t>(condition - UN_TOUR);
    return rang >= TOURS.size() || tour % TOURS[rang].sur == TOURS[rang].le - 1;
}

// La scène qui joue à cette place : celle qui part avec la mesure à venir y joue déjà.
int Sequenceur::scene_a(double place_) const noexcept [[clang::nonblocking]] {
    if (place_ >= static_cast<double>(mesure_ * IMPULSIONS_MESURE))
        if (const int qui = ce_qui_commence(); qui >= 0) return qui;
    return scene_;
}

// Les fûts de la batterie qu'on y joue, un bit par fût, ce que la main coupe compris : ce sont eux qui comptent pour
// l'énergie. Dans le déroulé, ceux de la scène ; dans la boucle, ce que les scènes lancées ont laissé jouer.
int Sequenceur::futs_de_la_scene(double place_) const noexcept [[clang::nonblocking]] {
    if (!deroule_) return static_cast<std::uint16_t>(jouent_a(place_) | m_->muets) >> CIBLE_FUT & futs::TOUS_LES_FUTS;
    // Les huit, si une case l'a fait entrer là où la scène n'en dit aucun.
    const int scene = scene_a(place_);
    const bool a_venir = place_ >= static_cast<double>(mesure_ * IMPULSIONS_MESURE);
    Cases c = a_venir && ce_qui_commence() >= 0 ? Cases{} : cases_;
    if (a_venir && part(BATTERIE)) mettre(c, BATTERIE, demandees_[BATTERIE].presence, scene);
    return dit(scene, c) >> CIBLE_FUT & futs::TOUS_LES_FUTS;
}

// L'énergie d'un kit à cette place : la piste, et pour la batterie la scène qui y joue et la main ; bornées ensemble.
int Sequenceur::energie_a(int tranche, double place_) const noexcept [[clang::nonblocking]] {
    double e = m_->motifs[z(tranche)].energie;
    if (tranche == BATTERIE) {
        e += m_->scenes[z(scene_a(place_))].energie + live_.energie() * futs::ENERGIE_MAX;
    }
    return static_cast<int>(std::clamp(std::floor(e + 0.5), -1.0 * futs::ENERGIE_MAX, 1.0 * futs::ENERGIE_MAX));
}

// Le fill que joue ce kit à cette place, en impulsions ; −1 : aucun. Celui qu'on tient ; ou celui qui finit chaque
// quatrième, huitième ou seizième mesure, comptées du début de la scène, à tour de rôle d'après la mesure du morceau.
int Sequenceur::fill_a(int tranche, std::int64_t place_) const noexcept [[clang::nonblocking]] {
    if (tranche == BATTERIE && live_.fill() >= 0) return live_.fill();
    return fill_seul(tranche, place_, place_ / IMPULSIONS_MESURE >= mesure_ && ce_qui_commence() >= 0 ? mesure_ : scene_debut_);
}

int Sequenceur::fill_seul(int tranche, std::int64_t place_, std::int64_t scene_debut) const noexcept [[clang::nonblocking]] {
    const int tous_les = futs::TOUS_LES[m_->motifs[z(tranche)].relance];
    if (tous_les == 0 || place_ % IMPULSIONS_MESURE < IMPULSIONS_MESURE / 2) return -1;
    const std::int64_t mesure = place_ / IMPULSIONS_MESURE;
    const std::int64_t depuis = mesure - scene_debut;
    return depuis >= 0 && (depuis + 1) % tous_les == 0 ? static_cast<int>(mesure / tous_les % futs::FILLS) : -1;
}

// Quels kits ne jouent pas comme c'est écrit. Un morceau qui n'en a aucun ne passe jamais par futs.h.
void Sequenceur::voir_les_kits() noexcept [[clang::nonblocking]] {
    changes_ = 0;
    for (const std::uint8_t t : LES_PISTES) {
        if (!m_->est_un_kit(t)) continue;
        if ((fills_a_voir_ >> t & 1) != 0) {
            bool un = false;
            for (int f = 0; f < FUTS; f++)
                for (const Pas& p : m_->pas[z(voie_du_fut(t, f))]) un = un || (p.actif && p.condition == EN_FILL);
            fills_ecrits_ = static_cast<std::uint16_t>(un ? fills_ecrits_ | bit(t) : fills_ecrits_ & ~bit(t));
            fills_a_voir_ = static_cast<std::uint16_t>(fills_a_voir_ & ~bit(t));
        }
        const Motif& mo = m_->motifs[t];
        bool change = mo.energie != 0 || mo.relance != 0;
        if (t == BATTERIE) {
            change = change || live_.energie() != 0 || live_.fill() >= 0;
            for (const Scene& s : m_->scenes) change = change || s.energie != 0;
        }
        if (!change) continue;
        changes_ = static_cast<std::uint16_t>(changes_ | bit(t));
        // Les scènes ne disent rien des fûts d'un autre kit : tous comptent. De sa variation, si.
        const double la = static_cast<double>(mesure_ * IMPULSIONS_MESURE);
        const int ici = t == BATTERIE ? futs_de_la_scene(la - 1) : futs::TOUS_LES_FUTS, variation = variation_qui_joue(t);
        const bool change_de_motif = (a_compter_ >> t & 1) != 0;
        a_compter_ = static_cast<std::uint16_t>(a_compter_ & ~bit(t));
        if (change_de_motif || !rangs_[t].vaut(ici, variation)) rangs_[t].compter(*m_, t, ici, variation);
        const int apres = t == BATTERIE ? futs_de_la_scene(la) : futs::TOUS_LES_FUTS, suivante = variation_a(t, la);
        if (apres == ici && suivante == variation) rangs_apres_[t].oublier();
        else if (change_de_motif || !rangs_apres_[t].vaut(apres, suivante)) rangs_apres_[t].compter(*m_, t, apres, suivante);
    }
}

// Le pas k a de quoi jouer ou verrouiller, et sa chance est sortie.
bool Sequenceur::pas_sort(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    const Pas p = pas_de(voie, k);
    if (!p.actif && p.verrous == AUCUN_VERROU) return false;
    return p.chance >= 100 || tirage(T_CHANCE, voie, k) * 100 < p.chance;
}

// Il joue, ou pose ses verrous : sa voie, en plus, n'est pas coupée, et le morceau n'est pas fini.
bool Sequenceur::pas_agit(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    const auto place_ = static_cast<double>(k * DIVISIONS[m_->motifs[z(piste_de(voie))].division]);
    return !roulent_[z(voie)] && voie_joue(voie, place_) && !apres_la_fin(place_) && pas_sort(voie, k);
}

Sequenceur::Instant Sequenceur::depart_du_pas(int voie, std::int64_t k) const noexcept [[clang::nonblocking]] {
    const Motif& mo = m_->motifs[z(piste_de(voie))];
    const Pas p = pas_de(voie, k);
    double ms = 0;
    if (p.actif || p.verrous != AUCUN_VERROU) {
        ms = p.decalage;
        // Le retard de son fût s'y ajoute ; « prevoir » compte que les deux ensemble ne passent pas la borne.
        if (est_un_fut(voie)) ms = std::clamp(ms + m_->retards[z(piste_de(voie))][z(fut_de(voie))], -DECALAGE_MS, DECALAGE_MS);
        if (mo.humain > 0) ms += (2 * tirage(T_INSTANT, voie, k) - 1) * HUMAIN_MS * mo.humain / 100;
    }
    return instant(swinguer(mo, static_cast<double>(k * DIVISIONS[mo.division])), ms * frequence_ / 1000);
}

// Quand décider le prochain pas d'une voie : à son instant, ou à celui d'un des suivants s'il tombe
// plus tôt (un pas court, et le suivant tiré de 125 ms en arrière). Les pas se décident dans l'ordre.
void Sequenceur::prevoir(int voie) noexcept [[clang::nonblocking]] {
    const std::int64_t k = prochain_[z(voie)];
    std::int64_t ech = depart_du_pas(voie, k).ech;
    const Motif& mo = m_->motifs[z(piste_de(voie))];
    const double au_plus = (DECALAGE_MS + HUMAIN_MS) * frequence_ / 1000;
    for (std::int64_t j = 1; j <= 16; j++) {
        const double place_ = swinguer(mo, static_cast<double>((k + j) * DIVISIONS[mo.division]));
        if (temps(place_) - au_plus > static_cast<double>(ech)) break;
        ech = std::min(ech, depart_du_pas(voie, k + j).ech);
    }
    ech_decision_[z(voie)] = ech;
}

// Le pas d'un motif a changé de durée : le prochain est le premier de la nouvelle grille, sans rejouer
// une place déjà décidée.
void Sequenceur::recaler(int voie) noexcept [[clang::nonblocking]] {
    const double d = DIVISIONS[m_->motifs[z(piste_de(voie))].division];
    const auto ici = static_cast<std::int64_t>(std::ceil(place_a(static_cast<double>(debut_)) / d - 1e-6));
    const auto apres = static_cast<std::int64_t>(std::floor(decide_[z(voie)] / d)) + 1;
    prochain_[z(voie)] = std::max({ici, apres, std::int64_t{0}});
}

void Sequenceur::compter_les_vivantes() noexcept [[clang::nonblocking]] {
    nb_vivantes_ = 0;
    for (int v = 0; v < VOIES; v++)
        if (m_->vit(v)) vivantes_[z(nb_vivantes_++)] = static_cast<std::uint8_t>(v);
}

// Une piste devient un kit, ou redevient un instrument. La rangée qui la jouait ne lance plus rien, ses notes et ses
// verrous finissent ici ; l'autre prend la suite, au premier de ses pas qui vient.
void Sequenceur::changer_de_sorte(int tranche) noexcept [[clang::nonblocking]] {
    compter_les_vivantes();
    if (!lit_) return;
    for (int i = 0; i < nb_attente_;) {
        if (m_->vit(attente_[z(i)].voie)) i++;
        else attente_[z(i)] = attente_[z(--nb_attente_)];
    }
    const Instant ici{place_a(static_cast<double>(debut_)), 0, debut_};
    for (int i = 0; i < nb_tenues_; i++) {
        Tenue& t = tenues_[z(i)];
        if (m_->vit(t.voie)) continue;
        t.liee = false;
        t.pas_fin = -1;
        t.fin = ici;
    }
    for (int i = 0; i < nb_actifs_; i++) {
        Actif& x = actifs_[z(i)];
        if (m_->vit(x.voie)) continue;
        x.finit = true;
        x.fin = ici;
    }
    for (int v = 0; v < VOIES; v++)
        if (piste_de(v) == tranche) recaler(v);
}

// Les notes d'un pas sur l'accord en cours ; rend leur nombre. L'arpège avance d'un rang.
int Sequenceur::notes_du_pas(int voie, std::int64_t k, const Pas& p, std::uint8_t* notes) noexcept [[clang::nonblocking]] {
    const Motif& mo = m_->motifs[z(piste_de(voie))];
    const accord_t accord = accord_de_la_ds(m_->accords[z(accord_[z(voie)])]);
    const int plus = mo.octave * 12 + mo.transposition;
    if (mo.sens == Sens::joue) {
        notes[0] = mo.suit ? note_juste(basse_de_la_ds(accord, p.degre, mo.octave) + mo.transposition) : note_juste(p.note + plus);
        return 1;
    }
    // Sans accords à suivre, la note du pas tient lieu d'accord.
    std::uint8_t base[NOTES_MAX] = {p.note};
    const int n = mo.suit ? notes_de_la_ds(accord, base) : 1;
    if (mo.sens == Sens::accord) {
        for (int j = 0; j < n; j++) notes[j] = note_juste(base[j] + plus);
        return n;
    }
    // L'arpège : ces notes sur plusieurs octaves, de la plus grave à la plus aiguë, une par pas.
    std::array<int, z(NOTES_MAX * OCTAVES_MAX)> liste{};
    int m = 0;
    for (int o = 0; o < std::min<int>(mo.octaves, OCTAVES_MAX); o++)
        for (int j = 0; j < n; j++) {
            const int note = base[j] + 12 * o + plus;
            int i = m++;
            for (; i > 0 && liste[z(i - 1)] > note; i--) liste[z(i)] = liste[z(i - 1)];
            liste[z(i)] = note;
        }
    const int rang = rang_arpege_[z(voie)]++;
    int i = rang % m;
    if (mo.sens == Sens::descend) i = m - 1 - i;
    else if (mo.sens == Sens::hasard) i = std::min(static_cast<int>(tirage(T_ARPEGE, voie, k) * m), m - 1);
    else if (mo.sens == Sens::aller_retour) {
        i = m < 2 ? 0 : rang % (2 * m - 2);
        if (i >= m) i = 2 * m - 2 - i;
    }
    notes[0] = note_juste(liste[z(i)]);
    return 1;
}

// Le prochain pas d'une voie : ce qu'il fera attend son instant.
void Sequenceur::decider(int voie) noexcept [[clang::nonblocking]] {
    const std::int64_t k = prochain_[z(voie)]++;
    const auto place_ = static_cast<double>(k * DIVISIONS[m_->motifs[z(piste_de(voie))].division]);
    const Pas p = pas_de(voie, k);
    decide_[z(voie)] = place_;
    const bool agit = pas_agit(voie, k);
    if (!est_un_fut(voie)) {
        // L'arpège repart au début de chaque accord, même quand c'est le même qui recommence.
        double debut = 0;
        const int a = accord_a(place_, debut);
        if (a != accord_[z(voie)] || debut != debut_accord_[z(voie)]) {
            accord_[z(voie)] = a;
            debut_accord_[z(voie)] = debut;
            rang_arpege_[z(voie)] = 0;
        }
        // La note qui attendait un glissé qui ne vient pas finit.
        if (!(agit && p.actif && p.glisse))
            for (int i = 0; i < nb_tenues_; i++) {
                Tenue& t = tenues_[z(i)];
                if (t.voie != voie || !t.liee) continue;
                t.liee = false;
                t.pas_fin = -1;
                t.fin = {place_a(static_cast<double>(curseur_)), 0, curseur_};
            }
    }
    // Dans le déroulé, une voie que sa scène fait taire se tait pour des mesures, et ses derniers verrous resteraient
    // posés tout ce temps. Ils finissent là où ce pas les aurait remplacés.
    const bool rend = deroule_ && !agit && !apres_la_fin(place_) && pas_sort(voie, k);
    if (agit || rend) {
        const Instant depart = depart_du_pas(voie, k);
        if (nb_attente_ < ATTENTE_MAX) {
            Attente& a = attente_[z(nb_attente_++)];
            a = {};
            a.quand = depart;
            a.pas = k;
            a.ordre = ordre_++;
            a.voie = static_cast<std::uint8_t>(voie);
            a.ecrit = static_cast<std::uint8_t>(pas_lu(voie, k));
            a.verrous = true;
            a.rend = rend;
            if (futs::du_fill(p.verrous)) a.fill = p.verrous;
        } else {
            oublies_++;
        }
        // Imprimé, il joue sa boucle ; une variation qui n'en a pas joue ses notes, plutôt que de se taire.
        const int piste = piste_de(voie);
        const bool en_boucle = m_->est_imprimee(piste) && m_->joue_sa_boucle(piste, variation_a(piste, static_cast<double>(k * DIVISIONS[m_->motifs[z(piste)].division])));
        if (agit && p.actif && !en_boucle) jouer_notes(voie, k, p, depart);
    }
    prevoir(voie);
}

// Les notes d'un pas : une par note de l'accord (égrenées), et par frappe du roulement.
void Sequenceur::jouer_notes(int voie, std::int64_t k, const Pas& p, const Instant& depart) noexcept [[clang::nonblocking]] {
    const Motif& mo = m_->motifs[z(piste_de(voie))];
    const int d = DIVISIONS[mo.division];
    const bool fut = est_un_fut(voie);
    std::uint8_t notes[NOTES_MAX] = {};
    const int n = fut ? 1 : notes_du_pas(voie, k, p, notes);
    const auto ecrit = static_cast<std::uint8_t>(pas_lu(voie, k));

    // Le roulement partage le pas, tel que le swing le laisse, en frappes égales. La dernière tient
    // jusqu'à la fin de la note.
    const int frappes = std::max<int>(p.roulement, 1);
    const double pas_reel = swinguer(mo, static_cast<double>((k + 1) * d)) - swinguer(mo, static_cast<double>(k * d));

    // L'égrenage de l'import est un nombre entier d'impulsions : il se compte alors comme sur la DS,
    // d'une impulsion à l'autre (après un pas que le swing met entre deux, depuis la suivante). Tout
    // autre se compte en millisecondes depuis la première note.
    const bool egrene = mo.sens == Sens::accord && !fut && mo.egrenage > 0;
    const double impulsions = mo.egrenage * m_->tempo * IMPULSIONS_NOIRE / 60000;
    const bool entier = egrene && std::round(impulsions) >= 1 && std::fabs(impulsions - std::round(impulsions)) < 1e-6;
    const double suivante = std::ceil(depart.place - RIEN);

    // Une note dont la suivante glisse tient jusqu'à elle, quelle que soit sa part.
    const Pas suivant = p.part < 100 && !fut ? pas_de(voie, k + p.duree) : Pas{};
    const bool entiere = p.part >= 100 || (suivant.actif && suivant.glisse && pas_agit(voie, k + p.duree));

    for (int h = 0; h < frappes; h++) {
        // L'élan : chaque frappe monte vers la dernière, ou descend depuis la première.
        const double e = p.elan / 100;
        double v = p.velocite * std::max(0.0, e >= 0 ? 1 - e * (frappes - 1 - h) : 1 + e * h);
        if (mo.humain > 0) v += (2 * tirage(T_VELOCITE + h + (h < 4 ? 0 : 9), voie, k) - 1) * HUMAIN_VELOCITE * mo.humain / 100;
        v = std::clamp(v, 1.0, 127.0);
        for (int j = 0; j < n; j++) {
            if (nb_attente_ >= ATTENTE_MAX) {
                oublies_++;
                continue;
            }
            const double base = j > 0 && entier ? suivante + j * std::round(impulsions) : depart.place;
            const double retard = egrene && !entier ? j * mo.egrenage * frequence_ / 1000 : 0;
            Attente& a = attente_[z(nb_attente_++)];
            a = {};
            a.quand = instant(base + h * pas_reel / frappes, depart.ecart + retard);
            a.velocite = v;
            a.pas = k;
            a.ordre = ordre_++;
            a.voie = static_cast<std::uint8_t>(voie);
            a.ecrit = ecrit;
            a.note = notes[j];
            if (fut) {
                a.coup = static_cast<std::uint8_t>(h);
                a.coups = static_cast<std::uint8_t>(frappes);
                a.pas_depart = depart.place;
                continue;
            }
            a.glisse = p.glisse && h == 0;
            if (h < frappes - 1) {
                a.fin = instant(base + (h + 1) * pas_reel / frappes, depart.ecart + retard);
                continue;
            }
            // La fin tombe sur une impulsion, comme sur la DS : la plus proche du pas, plus sa durée.
            // Au moins une impulsion après le début : une note que l'égrenage fait partir après la
            // fin de son pas n'a plus de durée, et en prend une (la DS aussi, depuis sa correction :
            // « jouer » de sequenceur.c).
            // Une part de son dernier pas (pas.part) : comptée du vrai départ, elle ne s'arrondit pas.
            const double tient = entiere ? p.duree * d : (p.duree - 1 + p.part / 100) * d;
            double fin = (entiere ? std::floor(depart.place + 0.5) : depart.place) + tient;
            if (j > 0 && entier) fin = base + tient - j * std::round(impulsions);
            const double debut = a.quand.place + retard / par_impulsion_;
            // D'un roulement dans un seul pas, c'est la part de son dernier coup.
            if (!entiere && frappes > 1 && p.duree == 1) fin = debut + (fin - tient + d - debut) * p.part / 100;
            const double au_moins = entiere ? 1 : std::min(1.0, p.part / 100 * d / frappes);
            a.fin = instant(std::max(fin, debut + au_moins), depart.ecart);
            a.duree = p.duree;
        }
    }
}

// --- Ce qui se fait à son instant ----------------------------------------------------------------

// Faux : la file est pleine. Rien n'a changé, ce sera au bloc suivant.
bool Sequenceur::dire(FileEvenements& f, const Evenement& e) noexcept [[clang::nonblocking]] {
    if (f.nombre >= f.taille) return false;
    Evenement x = e;
    x.quand = static_cast<std::uint32_t>(std::max<std::int64_t>(curseur_ - debut_, 0));
    x.fraction = fraction_;
    if (e.coup == 0) x.impulsion = impulsion_;
    return f.ajouter(x);
}

// La note suivante glisse-t-elle de celle-ci ? Le pas où elle finit est décidé, ou le sera à l'instant.
bool Sequenceur::glisse_vers(const Tenue& t) const noexcept [[clang::nonblocking]] {
    if (t.pas_fin < 0) return false;
    for (int i = 0; i < nb_attente_; i++) {
        const Attente& a = attente_[z(i)];
        if (a.glisse && a.voie == t.voie && a.pas == t.pas_fin) return true;
    }
    if (prochain_[t.voie] != t.pas_fin) return false;
    const Pas p = pas_de(t.voie, t.pas_fin);
    return p.actif && p.glisse && pas_agit(t.voie, t.pas_fin);
}

bool Sequenceur::finir_tenue(FileEvenements& f, int i) noexcept [[clang::nonblocking]] {
    Tenue& t = tenues_[z(i)];
    if (glisse_vers(t)) {
        t.liee = true;
        t.fin.ech = JAMAIS;
        return true;
    }
    Evenement e;
    e.sorte = Sorte::NoteRelachee;
    e.tranche = static_cast<std::uint8_t>(piste_de(t.voie));
    e.note = t.note;
    if (!dire(f, e)) return false;
    retirer(tenues_, nb_tenues_, i);
    return true;
}

bool Sequenceur::finir_actif(FileEvenements& f, int i) noexcept [[clang::nonblocking]] {
    const Actif& x = actifs_[z(i)];
    // Le pas l'emportait sur sa scène : elle le reprend.
    const std::uint64_t cle = cle_de(static_cast<std::uint8_t>(piste_de(x.voie)), x.rang, x.id);
    const int pose = nb_poses_ > 0 ? ou_est(cle) : 0;
    const bool a_la_scene = pose < nb_poses_ && poses_[z(pose)].cle == cle;
    if (!dire_un_reglage(f, a_la_scene ? Sorte::Reglage : Sorte::ReglageRendu, cle, a_la_scene ? poses_[z(pose)].valeur : 0)) return false;
    retirer(actifs_, nb_actifs_, i);
    return true;
}

// --- Le son d'une scène (S730) --------------------------------------------------------------------

// La place de cette clé parmi les poses, ou celle qu'elle y prendrait.
int Sequenceur::ou_est(std::uint64_t cle) const noexcept [[clang::nonblocking]] {
    int bas = 0, haut = nb_poses_;
    while (bas < haut) {
        const int milieu = (bas + haut) / 2;
        if (poses_[z(milieu)].cle < cle) bas = milieu + 1;
        else haut = milieu;
    }
    return bas;
}

bool Sequenceur::un_pas_le_tient(std::uint64_t cle) const noexcept [[clang::nonblocking]] {
    for (int i = 0; i < nb_actifs_; i++) {
        const Actif& x = actifs_[z(i)];
        if (cle_de(static_cast<std::uint8_t>(piste_de(x.voie)), x.rang, x.id) == cle) return true;
    }
    return false;
}

bool Sequenceur::dire_un_reglage(FileEvenements& f, Sorte sorte, std::uint64_t cle, double valeur) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.sorte = sorte;
    e.tranche = static_cast<std::uint8_t>(cle >> 32);
    e.rang = static_cast<std::uint16_t>(cle >> 16);
    e.id = static_cast<std::uint16_t>(cle);
    e.valeur = valeur;
    return dire(f, e);
}

// Dit la différence entre ce que les tranches ont entendu et ce que retient la scène : d'abord ce qu'elle ne retient plus (un
// effet déplacé rend son ancienne place avant de prendre la neuve), puis ce qu'elle dit d'autre. Un réglage que tient un pas
// ne bouge pas : il viendra d'ici quand le pas le lâchera. Faux : la file est pleine ; le bloc d'après reprend où elle en était.
bool Sequenceur::accorder_le_son(FileEvenements& f) noexcept [[clang::nonblocking]] {
    if (accorde_ || m_ == nullptr) return true;
    const Scene& s = m_->scenes[z(entendue_)];
    // Elle retient de quoi faire un instrument et un kit : ne valent que ceux de ce qu'est la piste.
    const auto chacun = [&](auto faire) noexcept [[clang::nonblocking]] {
        for (const std::uint8_t t : LES_PISTES)
            for (std::uint16_t v = s.sons[t]; v != AUCUN_VERROU; v = m_->verrou(v).suivant) {
                const Verrou& x = m_->verrou(v);
                const reg::Reglage* r = reg::trouver(x.id);
                if (r != nullptr && Morceau::a_lui(*r, m_->est_un_kit(t)) && !faire(cle_de(t, x.rang, x.id), x.valeur)) return;
            }
    };
    for (int i = 0; i < nb_poses_; i++) poses_[z(i)].retenue = false;
    chacun([&](std::uint64_t cle, double) noexcept [[clang::nonblocking]] {
        if (const int i = ou_est(cle); i < nb_poses_ && poses_[z(i)].cle == cle) poses_[z(i)].retenue = true;
        return true;
    });
    int reste = POSES_PAR_BLOC;
    bool pleine = false;
    int gardees = 0;
    for (int i = 0; i < nb_poses_; i++) {
        const Pose p = poses_[z(i)];
        if (!p.retenue && !pleine && reste > 0) {
            if (un_pas_le_tient(p.cle)) continue;
            pleine = !dire_un_reglage(f, Sorte::ReglageRendu, p.cle, 0);
            reste--;
            if (!pleine) continue;
        }
        poses_[z(gardees++)] = p;
    }
    nb_poses_ = gardees;
    if (pleine) return false;
    chacun([&](std::uint64_t cle, double valeur) noexcept [[clang::nonblocking]] {
        const int i = ou_est(cle);
        const bool la = i < nb_poses_ && poses_[z(i)].cle == cle;
        if (la && poses_[z(i)].dite && poses_[z(i)].valeur == valeur) return true;
        if (reste == 0) return false;
        if (!la && nb_poses_ == POSES_MAX) {
            oublies_++;
            return true;
        }
        if (!un_pas_le_tient(cle)) {
            pleine = !dire_un_reglage(f, Sorte::Reglage, cle, valeur);
            reste--;
            if (pleine) return false;
        }
        if (!la) {
            for (int j = nb_poses_++; j > i; j--) poses_[z(j)] = poses_[z(j - 1)];
        }
        poses_[z(i)] = {valeur, cle, true, true};
        return true;
    });
    accorde_ = !pleine && reste > 0;
    return !pleine;
}

void Sequenceur::redire_le_son() noexcept [[clang::nonblocking]] {
    for (int i = 0; i < nb_poses_; i++) poses_[z(i)].dite = false;
    accorde_ = false;
}

bool Sequenceur::retenir(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t i, double valeur) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !m_->retenir(scene, tranche, rang, i, valeur)) return false;
    // Redit même pareil : l'effet qui le portait vient peut-être d'être remplacé.
    const std::uint64_t cle = cle_de(tranche, rang, i);
    if (const int la = ou_est(cle); la < nb_poses_ && poses_[z(la)].cle == cle) poses_[z(la)].dite = false;
    if (!lit_ && scene == scene_) prendre_la_scene();
    accorde_ = accorde_ && scene != entendue_;
    return true;
}

bool Sequenceur::oublier(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t i) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !m_->oublier(scene, tranche, rang, i)) return false;
    if (!lit_ && scene == scene_) prendre_la_scene();
    accorde_ = accorde_ && scene != entendue_;
    return true;
}

// Au premier temps d'une mesure, avant ses notes : les coupures en attente, puis la scène, si c'est sa
// mesure (ce qu'elle joue remplace les coupures) ; ou la fin du déroulé.
bool Sequenceur::commencer_mesure(FileEvenements& f) noexcept [[clang::nonblocking]] {
    const int scene = ce_qui_commence();
    if (scene == FIN_DU_MORCEAU) {
        cesser(true);
        return tout_taire(f) && dire_la_scene(f);
    }
    const std::uint16_t jouent = jouent_a(static_cast<double>(mesure_ * IMPULSIONS_MESURE));
    // Une case qui part se dit comme une scène : celle qui joue, et ce qui joue désormais. La console coupe d'après cela.
    bool une_case = false;
    for (const std::uint8_t t : LES_PISTES) une_case = une_case || (attendent_ != 0 && demandees_[t].presence != Presence::inchangee && part(t));
    if (scene >= 0 || (une_case && jouent != jouent_)) {
        Evenement e;
        e.sorte = Sorte::Scene;
        e.rang = static_cast<std::uint16_t>(scene >= 0 ? scene : scene_);
        e.valeur = jouent;
        if (!dire(f, e)) return false;
    }
    jouent_ = jouent;
    bascules_ = 0;
    if (scene >= 0) cases_ = {};
    for (const std::uint8_t t : LES_PISTES) {
        avant_[t] = static_cast<std::int8_t>(variation_qui_joue(t));
        const Demande d = part(t) ? demandees_[t] : Demande{};
        if (d.variation != AUCUNE) lancees_[t] = d.variation;
        else if (scene >= 0) lancees_[t] = DE_LA_SCENE;
        if (d == Demande{}) continue;
        if (deroule_) mettre(cases_, t, d.presence, scene >= 0 ? scene : scene_);
        demander(t, {});
    }
    avant_mesure_ = mesure_;
    if (scene >= 0) {
        avant_scene_ = scene_;
        scene_ = scene;
        avant_scene_debut_ = scene_debut_;
        scene_debut_ = mesure_;
        scene_attend_ = -1;
        entendue_ = scene;
        accorde_ = false;
    }
    // Un autre tempo : à la place exacte du premier temps, où que tombe le bloc.
    const double neuf = scene >= 0 ? impulsion_voulue() : par_impulsion_;
    const bool autre_tempo = neuf != par_impulsion_;
    if (autre_tempo) {
        const auto ici = static_cast<double>(mesure_ * IMPULSIONS_MESURE);
        ancre_t_ = temps(ici);
        ancre_place_ = ici;
        par_avant_ = std::exchange(par_impulsion_, neuf);
    }
    mesure_++;
    ech_mesure_ = instant(static_cast<double>(mesure_ * IMPULSIONS_MESURE), 0).ech;
    // La mesure à venir devient celle qui joue, et une autre scène vient peut-être derrière elle.
    if (changes_ != 0) voir_les_kits();
    if (autre_tempo) {
        revoir_les_instants();
        for (int i = 0; i < nb_vivantes_; i++) prevoir(vivantes_[z(i)]);
    }
    return accorder_le_son(f);
}

bool Sequenceur::faire_attente(FileEvenements& f, int i) noexcept [[clang::nonblocking]] {
    const Attente a = attente_[z(i)];
    if (!(a.verrous ? poser_verrous(f, a) : jouer_note(f, a))) return false;
    attente_[z(i)] = attente_[z(--nb_attente_)];
    // La note qui a glissé laisse celles d'avant : elles finissent maintenant, après elle.
    if (a.glisse && !a.verrous)
        for (int j = 0; j < nb_tenues_; j++) {
            Tenue& t = tenues_[z(j)];
            if (t.voie != a.voie || t.pas == a.pas) continue;
            t.liee = false;
            t.fin = {place_a(static_cast<double>(curseur_)), 0, curseur_};
        }
    return true;
}

// Les verrous d'un pas remplacent ceux du pas d'avant de sa voie : ce qu'il ne reprend pas est rendu.
// Interrompue par une file pleine, elle reprend où elle en était.
bool Sequenceur::poser_verrous(FileEvenements& f, const Attente& a) noexcept [[clang::nonblocking]] {
    const auto tranche = static_cast<std::uint8_t>(piste_de(a.voie));
    // Une frappe d'un fill n'a pas les verrous du pas dont elle prend la place : au plus le sien, la hauteur du fût.
    Verrou du_fill;
    if (a.fill != AUCUN_VERROU) {
        const int fut = fut_de(a.voie), tune = futs::tune_du_fill(a.fill);
        du_fill.valeur = std::clamp(m_->accords_des_futs[tranche][z(fut)] + tune, -24.0, 24.0);
        du_fill.rang = static_cast<std::uint16_t>(fut);
        du_fill.id = id::fut_huit_accord;
    }
    const auto verrou_de = [&](std::uint16_t v) noexcept [[clang::nonblocking]] -> const Verrou& { return futs::du_fill(v) ? du_fill : m_->verrou(v); };
    const std::uint16_t ecrits = m_->pas[a.voie][a.ecrit].verrous;
    const bool nu = a.rend || (a.fill != AUCUN_VERROU && futs::tune_du_fill(a.fill) == 0);
    const std::uint16_t premier = nu ? AUCUN_VERROU : (a.fill != AUCUN_VERROU ? a.fill : ecrits);
    for (int i = 0; i < nb_actifs_;) {
        const Actif& x = actifs_[z(i)];
        bool repris = x.voie != a.voie;
        for (std::uint16_t v = premier; !repris && v != AUCUN_VERROU; v = verrou_de(v).suivant)
            repris = verrou_de(v).id == x.id && verrou_de(v).rang == x.rang;
        if (repris) i++;
        else if (!finir_actif(f, i)) return false;
    }
    for (std::uint16_t v = premier; v != AUCUN_VERROU; v = verrou_de(v).suivant) {
        const Verrou& verrou = verrou_de(v);
        int i = 0;
        while (i < nb_actifs_ && !(actifs_[z(i)].id == verrou.id && actifs_[z(i)].rang == verrou.rang &&
                                   piste_de(actifs_[z(i)].voie) == tranche)) i++;
        if (i == ACTIFS_MAX) {
            oublies_++;
            continue;
        }
        Actif& x = actifs_[z(i)];
        if (i == nb_actifs_ || x.valeur != verrou.valeur) {
            Evenement e;
            e.sorte = Sorte::Reglage;
            e.tranche = tranche;
            e.rang = verrou.rang;
            e.id = verrou.id;
            e.valeur = verrou.valeur;
            if (!dire(f, e)) return false;
            if (i == nb_actifs_) nb_actifs_++;
        }
        x = {};
        x.valeur = verrou.valeur;
        x.rang = verrou.rang;
        x.id = verrou.id;
        x.voie = a.voie;
        x.pas = a.fill != AUCUN_VERROU ? PAS_DU_FILL : a.ecrit;
        // Un fût qui verrouille ce que tout son kit partage (un effet, la tranche, un autre fût) ne le
        // garde que le temps de son pas : les autres frappes ne sont pas à lui.
        if (est_un_fut(a.voie)) {
            const reg::Reglage* r = reg::trouver(verrou.id);
            x.finit = r == nullptr || r->portee != reg::Portee::fut || verrou.rang != fut_de(a.voie);
            const Motif& mo = m_->motifs[z(piste_de(a.voie))];
            if (x.finit) x.fin = instant(swinguer(mo, static_cast<double>((a.pas + 1) * DIVISIONS[mo.division])), a.quand.ecart);
        }
    }
    return true;
}

bool Sequenceur::jouer_note(FileEvenements& f, const Attente& a) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.sorte = Sorte::Frappe;
    e.tranche = static_cast<std::uint8_t>(piste_de(a.voie));
    e.valeur = a.velocite;
    if (est_un_fut(a.voie)) {
        e.rang = static_cast<std::uint16_t>(fut_de(a.voie));
        if (a.coup > 0) {
            // Coupé, ou une autre voie écoutée seule, depuis le début de son pas : les frappes qui lui restent se taisent.
            if (!voie_joue(a.voie, a.quand.place)) return true;
            e.coup = a.coup;
            e.coups = a.coups;
            e.depuis_le_pas = (a.quand.place - a.pas_depart) * par_impulsion_;
            e.depuis_l_impulsion = (a.quand.place - std::round(a.quand.place)) * par_impulsion_;
            e.impulsion = (a.pas_depart - std::floor(a.pas_depart + RIEN)) * par_impulsion_;
        }
        return dire(f, e);
    }
    e.note = a.note;
    int i = 0;
    while (i < nb_tenues_ && !(tenues_[z(i)].voie == a.voie && tenues_[z(i)].note == a.note)) i++;
    // La même note sonne encore : un glissé la prolonge, sinon elle finit avant de repartir.
    const bool prolonge = i < nb_tenues_ && a.glisse && tenues_[z(i)].pas != a.pas;
    if (!prolonge) {
        if (i < nb_tenues_) {
            e.sorte = Sorte::NoteRelachee;
            e.valeur = 0;
            if (!dire(f, e)) return false;
            retirer(tenues_, nb_tenues_, i);
            e.valeur = a.velocite;
        }
        e.sorte = Sorte::NoteJouee;
        e.pas = static_cast<std::uint16_t>(a.ecrit + 1);
        for (int j = 0; j < nb_tenues_ && a.glisse; j++)
            if (tenues_[z(j)].voie == a.voie && tenues_[z(j)].pas != a.pas) e.glisse = 1;
        if (!dire(f, e)) return false;
        e.glisse = 0;
        i = nb_tenues_++;
    }
    Tenue& t = tenues_[z(i)];
    t = {};
    t.fin = a.fin;
    t.pas = a.pas;
    t.pas_fin = a.duree > 0 ? a.pas + a.duree : -1;
    t.voie = a.voie;
    t.note = a.note;
    return true;
}

// L'arrêt : chaque note finit, chaque verrou est rendu.
bool Sequenceur::tout_taire(FileEvenements& f) noexcept [[clang::nonblocking]] {
    while (nb_tenues_ > 0) {
        tenues_[0].pas_fin = -1;        // plus rien ne glisse
        if (!finir_tenue(f, 0)) return false;
    }
    while (nb_actifs_ > 0)
        if (!finir_actif(f, 0)) return false;
    if (!dire(f, {})) return false;     // Sorte::Arret
    taire_ = false;
    return true;
}

// La scène en cours, au départ, ou choisie à l'arrêt.
bool Sequenceur::dire_la_scene(FileEvenements& f) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.sorte = Sorte::Scene;
    e.rang = static_cast<std::uint16_t>(scene_);
    e.valeur = jouent_;
    dire_scene_ = !dire(f, e);
    return !dire_scene_;
}

// --- Le live (S63, live/jeu.h) --------------------------------------------------------------------

void Sequenceur::doser(std::uint8_t geste, double dose) noexcept [[clang::nonblocking]] {
    const bool roulait = live_.roule();
    if (live_.doser(geste, dose)) suivre_le_geste(roulait);
}

void Sequenceur::viser(std::uint8_t geste, std::uint8_t pistes) noexcept [[clang::nonblocking]] {
    const bool roulait = live_.roule();
    if (live_.viser(geste, pistes)) suivre_le_geste(roulait);
}

void Sequenceur::suivre_le_geste(bool roulait) noexcept [[clang::nonblocking]] {
    a_prevoir_ = true;
    if (!lit_) return;
    // Ce qu'une voie prise par un geste avait encore à jouer ne part plus, et la basse tenue finit ici.
    for (int i = 0; i < nb_attente_;) {
        const Attente& a = attente_[z(i)];
        if (!a.verrous && live_.tait(a.voie)) attente_[z(i)] = attente_[z(--nb_attente_)];
        else i++;
    }
    for (int i = 0; i < nb_tenues_; i++) {
        Tenue& t = tenues_[z(i)];
        if (!live_.tait(t.voie)) continue;
        t.liee = false;
        t.pas_fin = -1;
        t.fin = {place_a(static_cast<double>(debut_)), 0, debut_};
    }
    if (live_.roule() && !roulait) roule_dernier_ = roule_premier_ = -1;
    viser_le_roulement();
}

// Le swing du motif de la batterie vaut pour lui : à la double croche, un coup tombe là où tomberait le pas.
Sequenceur::Instant Sequenceur::instant_du_roulement() const noexcept [[clang::nonblocking]] { return instant(swinguer(m_->motifs[BATTERIE], roule_), 0); }

// Le premier coup de la grille qui n'est ni passé, ni déjà joué.
void Sequenceur::viser_le_roulement() noexcept [[clang::nonblocking]] {
    if (!live_.roule()) return;
    const int pas = live_.pas();
    roule_ = std::max(0.0, std::floor(place_a(static_cast<double>(debut_)) / pas) - 1) * pas;
    while (roule_ <= roule_dernier_ || instant_du_roulement().ech < debut_) roule_ += pas;
    roule_depart_ = departs_;
}

bool Sequenceur::rouler(FileEvenements& f) noexcept [[clang::nonblocking]] {
    if (roule_premier_ < 0) roule_premier_ = roule_;
    Evenement e;
    e.sorte = Sorte::Frappe;
    e.tranche = BATTERIE;
    e.rang = live::Jeu::CAISSE - BATTERIE;
    e.valeur = live::Jeu::force(roule_ - roule_premier_);
    if (!dire(f, e)) return false;
    roule_dernier_ = roule_;
    roule_ += live_.pas();
    return true;
}

// --- Un fût qui roule sous un doigt (S301) ---------------------------------------------------------

void Sequenceur::rouler_un_fut(int tranche, int fut, int pas, double velocite) noexcept [[clang::nonblocking]] {
    if (!est_piste(tranche) || fut < 0 || fut >= FUTS) return;
    const int voie = voie_du_fut(tranche, fut);
    int i = 0;
    while (i < nb_rouleaux_ && rouleaux_[z(i)].voie != voie) i++;
    if (pas <= 0) {
        if (i < nb_rouleaux_) retirer(rouleaux_, nb_rouleaux_, i);
        roulent_[z(voie)] = false;
        a_prevoir_ = true;
        return;
    }
    if (i == nb_rouleaux_) {
        if (i == static_cast<int>(rouleaux_.size()) || m_ == nullptr || !m_->est_un_kit(tranche)) return;
        rouleaux_[z(nb_rouleaux_++)] = {};
    }
    Rouleau& r = rouleaux_[z(i)];
    const bool neuf = r.pas == 0;
    r.voie = static_cast<std::uint8_t>(voie);
    r.pas = static_cast<std::uint8_t>(std::min(pas, static_cast<int>(futs::PAS_DU_ROULEAU.size()) - 1));
    r.velocite = std::clamp(velocite, 1.0, 127.0);
    if (rouleaux_depart_ != departs_) r.dernier = -1;       // la lecture vient de repartir
    if (!neuf && !lit_) return;
    if (neuf && (!lit_ || reste_a_compter_ > 0) && nb_coups_ < static_cast<int>(coups_.size())) coups_[z(nb_coups_++)] = r;
    if (!lit_) {
        roulent_[z(voie)] = true;
        return;
    }
    // Ce que son motif avait encore à jouer ne part plus.
    for (int k = 0; k < nb_attente_ && neuf;) {
        if (attente_[z(k)].voie == voie && !attente_[z(k)].verrous) attente_[z(k)] = attente_[z(--nb_attente_)];
        else k++;
    }
    roulent_[z(voie)] = true;
    a_prevoir_ = true;
    viser(r);
}

std::uint32_t Sequenceur::forcent() const noexcept [[clang::nonblocking]] {
    std::uint32_t qui = roule() ? 1u << cible_de_piste(BATTERIE) : 0;
    for (int i = 0; i < nb_rouleaux_; i++)
        if (const int voie = rouleaux_[z(i)].voie; m_ != nullptr && m_->vit(voie)) qui |= 1u << cible_de_piste(piste_de(voie));
    return qui;
}

std::uint32_t Sequenceur::taisent() const noexcept [[clang::nonblocking]] {
    std::uint32_t qui = 0;
    for (const std::uint8_t t : LES_PISTES)
        if (est_instrument(t) && live_.tait(voie_de(t))) qui |= 1u << cible_de_piste(t);
    return qui;
}

Sequenceur::Instant Sequenceur::instant_du_rouleau(const Rouleau& r) const noexcept [[clang::nonblocking]] {
    return instant(swinguer(m_->motifs[z(piste_de(r.voie))], static_cast<double>(r.n) * futs::PAS_DU_ROULEAU[r.pas]), 0);
}

// La première place de sa grille qui n'est ni passée, ni déjà jouée. Le swing la retarde d'une demi-paire au plus.
void Sequenceur::viser(Rouleau& r) noexcept [[clang::nonblocking]] {
    const double pas = futs::PAS_DU_ROULEAU[r.pas];
    r.n = static_cast<std::int64_t>(std::max(0.0, std::floor((place_a(static_cast<double>(debut_)) - IMPULSIONS_NOIRE) / pas)));
    while (static_cast<double>(r.n) * pas <= r.dernier + RIEN || instant_du_rouleau(r).ech < debut_) r.n++;
}

bool Sequenceur::rouler(FileEvenements& f, Rouleau& r) noexcept [[clang::nonblocking]] {
    // Break retient le kick, et la caisse qui roule déjà par son geste n'a pas deux baguettes de plus.
    if (!live_.tait(r.voie)) {
        Evenement e;
        e.sorte = Sorte::Frappe;
        e.tranche = static_cast<std::uint8_t>(piste_de(r.voie));
        e.rang = static_cast<std::uint16_t>(fut_de(r.voie));
        e.valeur = r.velocite;
        if (!dire(f, e)) return false;
    }
    r.dernier = static_cast<double>(r.n) * futs::PAS_DU_ROULEAU[r.pas];
    r.n++;
    return true;
}

// À l'arrêt, le doigt posé vaut une frappe.
bool Sequenceur::frapper_a_l_arret(FileEvenements& f) noexcept [[clang::nonblocking]] {
    while (nb_coups_ > 0) {
        const Rouleau& r = coups_[0];
        Evenement e;
        e.sorte = Sorte::Frappe;
        e.tranche = static_cast<std::uint8_t>(piste_de(r.voie));
        e.rang = static_cast<std::uint16_t>(fut_de(r.voie));
        e.valeur = r.velocite;
        if ((!lit_ || reste_a_compter_ > 0) && !live_.tait(r.voie) && !dire(f, e)) return false;
        retirer(coups_, nb_coups_, 0);
    }
    return true;
}

void Sequenceur::avancer(std::uint32_t n, FileEvenements& f) noexcept [[clang::nonblocking]] {
    if (lit_ && reste_a_compter_ > 0) {
        const std::uint32_t avant = compter(n, f), dits = f.nombre;
        if (avant < n) avancer(n - avant, f);
        for (std::uint32_t i = dits; i < f.nombre; i++) f.place[i].quand += avant;
        return;
    }
    curseur_ = std::max(curseur_, debut_);
    fraction_ = impulsion_ = 0;
    bool bon = !taire_ || tout_taire(f);
    if (bon && dire_scene_) bon = dire_la_scene(f);
    if (bon) bon = accorder_le_son(f);
    if (bon && nb_coups_ > 0) bon = frapper_a_l_arret(f);
    if (!lit_) {
        if (!bon) retenus_++;
        return;
    }
    if (a_prevoir_) {
        a_prevoir_ = false;
        voir_les_kits();
        for (int i = 0; i < nb_vivantes_; i++) prevoir(vivantes_[z(i)]);
    }
    if (live_.roule() && roule_depart_ != departs_) {
        roule_dernier_ = roule_premier_ = -1;       // la lecture est repartie
        viser_le_roulement();
    }
    if (nb_rouleaux_ > 0 && rouleaux_depart_ != departs_)
        for (int i = 0; i < nb_rouleaux_; i++) {
            rouleaux_[z(i)].dernier = -1;
            viser(rouleaux_[z(i)]);
        }
    rouleaux_depart_ = departs_;
    // Une piste imprimée sait où elle en est dès le départ, même au milieu d'une double croche ; puis à chacune.
    const bool imprimees = (m_->imprimees & ~m_->kits) != 0;
    if (imprimees && croche_depart_ != departs_) croche_ = -1;
    else if (imprimees) croche_ = static_cast<std::int64_t>(std::ceil(place_a(static_cast<double>(debut_)) / CROCHE_IMPRIMEE - RIEN));
    if (imprimees && croche_ > 0 && instant(static_cast<double>((croche_ - 1) * CROCHE_IMPRIMEE), 0).ech >= debut_) croche_--;
    croche_depart_ = departs_;
    // Les noires que le métronome bat dans ce bloc : toutes celles qui y tombent, la première sur son bord comprise.
    const auto noire_a = [this](std::int64_t k) noexcept [[clang::nonblocking]] { return instant(static_cast<double>(k * IMPULSIONS_NOIRE), 0).ech; };
    auto noire = static_cast<std::int64_t>(std::floor(place_a(static_cast<double>(debut_)) / IMPULSIONS_NOIRE));
    while (clic_ && noire_a(noire) < debut_) noire++;
    // Les doubles croches dites à la console DS, comptées de la même façon : un pas impair tombe où le swing le met.
    const auto pas_a = [this](std::int64_t k) noexcept [[clang::nonblocking]] { return instant(swinguer(Motif{}, static_cast<double>(k * futs::DOUBLE_CROCHE)), 0); };
    auto a_dire = static_cast<std::int64_t>(std::floor(place_a(static_cast<double>(debut_)) / futs::DOUBLE_CROCHE));
    if (a_dire > 0) a_dire--;
    while (pas_ && pas_a(a_dire).ech < debut_) a_dire++;
    const std::int64_t fin = debut_ + n;
    while (bon && lit_) {
        // Ce qui vient en premier ; au même échantillon, le plus petit genre, puis l'ordre où c'est venu.
        enum Genre { TENUE, ACTIF, MESURE, PAS_DIT, VERROUS, NOTE, DECISION, ROULE, FUT_ROULE, IMPRIMEES, CLIC };
        std::int64_t ech = ech_mesure_;
        Genre genre = MESURE;
        int qui = 0;
        std::uint32_t ordre = 0;
        auto comparer = [&](std::int64_t e, Genre g, int i, std::uint32_t o) noexcept [[clang::nonblocking]] {
            if (e > ech || (e == ech && (g > genre || (g == genre && o >= ordre)))) return;
            ech = e;
            genre = g;
            qui = i;
            ordre = o;
        };
        for (int i = 0; i < nb_tenues_; i++) comparer(tenues_[z(i)].fin.ech, TENUE, i, static_cast<std::uint32_t>(i));
        for (int i = 0; i < nb_actifs_; i++)
            if (actifs_[z(i)].finit) comparer(actifs_[z(i)].fin.ech, ACTIF, i, static_cast<std::uint32_t>(i));
        for (int i = 0; i < nb_attente_; i++)
            comparer(attente_[z(i)].quand.ech, attente_[z(i)].verrous ? VERROUS : NOTE, i, attente_[z(i)].ordre);
        for (int i = 0; i < nb_vivantes_; i++) {
            const int v = vivantes_[z(i)];
            comparer(ech_decision_[z(v)], DECISION, v, static_cast<std::uint32_t>(v));
        }
        if (live_.roule()) comparer(instant_du_roulement().ech, ROULE, 0, 0);
        for (int i = 0; i < nb_rouleaux_; i++)
            if (m_->vit(rouleaux_[z(i)].voie)) comparer(instant_du_rouleau(rouleaux_[z(i)]).ech, FUT_ROULE, i, static_cast<std::uint32_t>(i));
        if (imprimees) comparer(croche_ < 0 ? debut_ : instant(static_cast<double>(croche_ * CROCHE_IMPRIMEE), 0).ech, IMPRIMEES, 0, 0);
        if (clic_) comparer(noire_a(noire), CLIC, 0, 0);
        if (pas_) comparer(pas_a(a_dire).ech, PAS_DIT, 0, 0);
        if (ech >= fin) break;
        curseur_ = std::max(curseur_, ech);
        switch (genre) {
            case TENUE: dater(tenues_[z(qui)].fin); break;
            case ACTIF: dater(actifs_[z(qui)].fin); break;
            case MESURE: dater({static_cast<double>(mesure_ * IMPULSIONS_MESURE), 0, ech}); break;
            case VERROUS:
            case NOTE: dater(attente_[z(qui)].quand); break;
            case DECISION: break;
            case PAS_DIT: dater(pas_a(a_dire)); break;
            case ROULE: dater(instant_du_roulement()); break;
            case FUT_ROULE: dater(instant_du_rouleau(rouleaux_[z(qui)])); break;
            case IMPRIMEES:
            case CLIC: fraction_ = impulsion_ = 0; break;
        }
        switch (genre) {
            case TENUE: bon = finir_tenue(f, qui); break;
            case ACTIF: bon = finir_actif(f, qui); break;
            case MESURE: bon = commencer_mesure(f); break;
            case VERROUS:
            case NOTE: bon = faire_attente(f, qui); break;
            case DECISION: decider(qui); break;
            case ROULE: bon = rouler(f); break;
            case FUT_ROULE: bon = rouler(f, rouleaux_[z(qui)]); break;
            case IMPRIMEES: bon = dire_les_imprimees(f); break;
            case PAS_DIT: bon = dire_le_pas(f, a_dire++); break;
            case CLIC: bon = cliquer(f, noire++ % (IMPULSIONS_MESURE / IMPULSIONS_NOIRE) == 0); break;
        }
    }
    if (!bon) retenus_++;
    debut_ = lit_ ? fin : curseur_;     // le morceau a fini dans ce bloc : la place reste à sa fin
}

// --- Le métronome (S721) --------------------------------------------------------------------------

void Sequenceur::metronome(bool clic, bool decompte, double force) noexcept [[clang::nonblocking]] {
    clic_ = clic;
    decompte_ = decompte;
    force_ = std::clamp(force, 0.0, 1.0);
}

// Comme un clic : file pleine, il se perd, le suivant recale.
bool Sequenceur::dire_le_pas(FileEvenements& f, std::int64_t k) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.sorte = Sorte::Pas;
    e.tranche = reg::tranche::morceau;
    e.valeur = static_cast<double>(k);
    dire(f, e);
    return true;
}

// File pleine, un clic se perd plutôt que de retenir ce qui joue.
bool Sequenceur::cliquer(FileEvenements& f, bool premier) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.sorte = Sorte::Clic;
    e.tranche = reg::tranche::morceau;
    e.rang = premier ? 0 : 1;
    e.valeur = premier ? force_ : force_ * CRETE_FAIBLE;
    dire(f, e);
    return true;
}

// Ce que ce bloc compte du décompte. L'arrêt et la scène d'avant le départ se disent tout de suite, un doigt posé frappe
// comme à l'arrêt.
std::uint32_t Sequenceur::compter(std::uint32_t n, FileEvenements& f) noexcept [[clang::nonblocking]] {
    curseur_ = debut_;
    fraction_ = impulsion_ = 0;
    bool bon = !taire_ || tout_taire(f);
    if (bon && dire_scene_) bon = dire_la_scene(f);
    if (bon) bon = accorder_le_son(f);
    if (bon && nb_coups_ > 0) bon = frapper_a_l_arret(f);
    if (!bon) retenus_++;
    const auto reste = static_cast<std::int64_t>(std::llround(reste_a_compter_ * par_impulsion_));
    for (; clics_a_compter_ > 0; clics_a_compter_--) {
        const std::int64_t quand = reste + static_cast<std::int64_t>(std::ceil(-clics_a_compter_ * IMPULSIONS_NOIRE * par_impulsion_ - 1e-6));
        if (quand >= static_cast<std::int64_t>(n)) break;
        curseur_ = debut_ + std::max<std::int64_t>(quand, 0);
        cliquer(f, clics_a_compter_ == TEMPS_COMPTES);
    }
    curseur_ = debut_;
    if (reste <= static_cast<std::int64_t>(n)) {
        reste_a_compter_ = 0;
        return static_cast<std::uint32_t>(std::max<std::int64_t>(reste, 0));
    }
    reste_a_compter_ -= n / par_impulsion_;
    return n;
}

// File pleine, elles se redisent toutes : s'y retrouver deux fois à la même place ne change rien.
bool Sequenceur::dire_les_imprimees(FileEvenements& f) noexcept [[clang::nonblocking]] {
    const double ici = place_a(static_cast<double>(curseur_));
    const double place_ = croche_ < 0 ? ici : static_cast<double>(croche_ * CROCHE_IMPRIMEE);
    // Sa boucle se lit où en est le morceau, ou sa section si elles repartent, comme les pas dont elle vient.
    const double origine = m_->repart ? static_cast<double>(section_a(place_).debut * IMPULSIONS_MESURE) : 0;
    for (const std::uint8_t t : LES_PISTES) {
        if (!m_->est_imprimee(t)) continue;
        Evenement e;
        e.sorte = Sorte::Imprime;
        e.tranche = t;
        // Celle qui joue une machine se tait ici : ses notes partent par le MIDI.
        e.rang = voie_joue(voie_de(t), place_) && !m_->est_une_machine(t) ? static_cast<std::uint16_t>(variation_a(t, place_)) : IMPRIMEE_MUETTE;
        e.valeur = std::max(ici - origine, 0.0);
        if (!dire(f, e)) return false;
    }
    croche_ = croche_ < 0 ? static_cast<std::int64_t>(std::floor(ici / CROCHE_IMPRIMEE + RIEN)) + 1 : croche_ + 1;
    return true;
}

// --- Ce qu'on lui demande ------------------------------------------------------------------------

Morceau* Sequenceur::charger(Morceau* m) noexcept [[clang::nonblocking]] {
    Morceau* avant = m_;
    arreter();
    m_ = m;
    ancre_t_ = ancre_place_ = 0;
    debut_ = curseur_ = 0;
    scene_ = entendue_ = avant_scene_ = 0;
    nb_poses_ = 0;                      // ce morceau-là vient avec ses tranches : elles n'ont rien entendu
    accorde_ = false;
    scene_debut_ = 0;
    dire_scene_ = false;
    dernier_ = {};
    jouent_ = TOUTES;
    seules_ = 0;
    lancees_ = toutes(DE_LA_SCENE);
    cases_ = {};
    if (m_ == nullptr) return avant;
    jouent_ = static_cast<std::uint16_t>(TOUTES & ~m_->muets);
    seules_ = m_->seules;
    a_compter_ = fills_a_voir_ = TOUTES;
    a_prevoir_ = true;
    compter_les_vivantes();
    changer_tempo();
    return avant;
}

bool Sequenceur::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t i, double valeur) noexcept [[clang::nonblocking]] {
    const std::uint16_t kits = m_ != nullptr ? m_->kits : 0;
    if (m_ == nullptr || !m_->regler(tranche, rang, i, valeur)) return false;
    auto suivre = [](std::uint16_t& masque, std::uint16_t modele, int cible) noexcept [[clang::nonblocking]] {
        masque = static_cast<std::uint16_t>((masque & ~bit(cible)) | (modele & bit(cible)));
    };
    const auto permis = static_cast<std::uint16_t>(~m_->muets);
    std::uint16_t& coupures = deroule_ ? boucle_jouent_ : jouent_;
    if (i == id::frappe_actif || i == id::frappe_condition || i == id::piste_sorte) fills_a_voir_ = static_cast<std::uint16_t>(fills_a_voir_ | bit(tranche));
    switch (i) {
        case id::morceau_tempo:
        case id::scene_tempo:
            // À l'arrêt, on entend désormais la scène choisie, à son tempo.
            if (!lit_) prendre_la_scene();
            else changer_tempo();
            break;
        case id::tranche_muet: suivre(coupures, permis, cible_de_piste(tranche)); break;
        // (Ceux d'un autre kit ne suivent que leur réglage : aucune scène ne les change.)
        case id::fut_jeu_muet:
            if (tranche == BATTERIE) suivre(coupures, permis, CIBLE_FUT + rang);
            break;
        case id::tranche_solo: suivre(seules_, m_->seules, cible_de_piste(tranche)); break;
        case id::fut_jeu_solo:
            if (tranche == BATTERIE) suivre(seules_, m_->seules, CIBLE_FUT + rang);
            break;
        case id::piste_sorte:
            a_compter_ = static_cast<std::uint16_t>(a_compter_ | bit(tranche));
            if (kits != m_->kits) {
                changer_de_sorte(tranche);
                redire_le_son();
            }
            break;
        // Ce qui change le poids d'une frappe, ou combien il y en a (futs.h).
        case id::frappe_actif:
        case id::frappe_velocite:
        case id::motif_longueur:
        case id::fut_jeu_longueur: a_compter_ = static_cast<std::uint16_t>(a_compter_ | bit(tranche)); break;
        case id::motif_division:
            a_compter_ = static_cast<std::uint16_t>(a_compter_ | bit(tranche));
            for (int v = 0; v < VOIES; v++)
                if (piste_de(v) == tranche) recaler(v);
            break;
        default: break;
    }
    // Une coupure, ou ce que joue la scène en cours : le déroulé les suit tout de suite. Une scène demandée, puis
    // retirée du morceau, ne part plus.
    if (deroule_) {
        jouent_ = jouent_de(scene_, cases_);
        if (scene_attend_ >= m_->nb_scenes) scene_attend_ = -1;
    }
    a_prevoir_ = true;
    return true;
}

bool Sequenceur::deplacer_scene(int de, int vers, int nombre) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !m_->deplacer_scene(de, vers)) return false;
    m_->regler(reg::tranche::morceau, 0, id::morceau_nb_scenes, nombre);
    // Où est passée la scène de ce rang ; −1 : hors du morceau.
    auto ou = [&](int s) noexcept [[clang::nonblocking]] { return s == de ? vers : (de < vers && s > de && s <= vers ? s - 1 : (vers < de && s >= vers && s < de ? s + 1 : s)); };
    auto place = [&](int s) noexcept [[clang::nonblocking]] { return ou(s) < m_->nb_scenes ? ou(s) : -1; };
    // Celle d'avant la barre garde sa suite, même hors du morceau : ce qui en reste à jouer est à elle.
    avant_scene_ = ou(avant_scene_);
    for (int* s : {&scene_, &boucle_scene_, &dernier_.scene, &entendue_})
        if (const int la = place(*s); la >= 0) *s = la;
    if (scene_attend_ >= 0) scene_attend_ = place(scene_attend_);
    if (deroule_) jouent_ = jouent_de(scene_, cases_);
    // La même scène, ou celle qui a pris la place d'une qui s'en va.
    accorde_ = false;
    changer_tempo();
    a_prevoir_ = true;
    return true;
}

bool Sequenceur::verrouiller(std::uint8_t tranche, std::uint16_t pas, std::uint16_t rang, std::uint16_t i,
                             double valeur) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !m_->verrouiller(tranche, pas, rang, i, valeur)) return false;
    a_prevoir_ = true;
    return true;
}

bool Sequenceur::deverrouiller(std::uint8_t tranche, std::uint16_t pas, std::uint16_t rang,
                               std::uint16_t i) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !m_->deverrouiller(tranche, pas, rang, i)) return false;
    a_prevoir_ = true;
    // Ce pas le tient en ce moment : il est rendu tout de suite.
    int voie = 0, k = 0;
    if (!Morceau::situer(tranche, pas, voie, k)) return true;
    for (int j = 0; j < nb_actifs_; j++) {
        Actif& x = actifs_[z(j)];
        if (x.voie != voie || x.pas != k || x.id != i || x.rang != rang) continue;
        x.finit = true;
        x.fin = {place_a(static_cast<double>(debut_)), 0, debut_};
    }
    return true;
}

void Sequenceur::lire(int mesure) noexcept [[clang::nonblocking]] {
    const bool compte = decompte_ && !lit_ && dehors_ <= 0;
    partir(mesure);
    if (compte && lit_) compter_une_mesure();
}

void Sequenceur::compter_une_mesure() noexcept [[clang::nonblocking]] {
    // Le premier clic attend moins d'un tour, pour que le départ tombe au bord d'un tour, comme sans décompte : le même son.
    reste_a_compter_ = std::ceil(IMPULSIONS_MESURE * par_impulsion_ / TOUR - RIEN) * TOUR / par_impulsion_;
    clics_a_compter_ = TEMPS_COMPTES;
}

void Sequenceur::partir(int mesure) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr) return;
    arreter();
    mesure_ = std::max(mesure, 0);
    lit_ = true;
    departs_++;
    debut_ = curseur_ = 0;
    ancre_t_ = 0;
    ancre_place_ = static_cast<double>(mesure_ * IMPULSIONS_MESURE);
    ech_mesure_ = 0;
    // La scène choisie commence avec la mesure du départ.
    scene_debut_ = mesure_;
    avant_mesure_ = -1;
    dire_scene_ = true;
    redire_le_son();
    prendre_la_scene();
    for (int v = 0; v < VOIES; v++) {
        prochain_[z(v)] = mesure_ * IMPULSIONS_MESURE / DIVISIONS[m_->motifs[z(piste_de(v))].division];
        decide_[z(v)] = ancre_place_ - 1;
    }
    for (int v = 0; v < VOIES; v++) {
        accord_[z(v)] = accord_a(ancre_place_, debut_accord_[z(v)]);
        rang_arpege_[z(v)] = 0;
    }
    a_prevoir_ = true;
}

void Sequenceur::lire_deroule(int scene, int mesure) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || scene < 0 || scene >= m_->nb_scenes) return;
    derouler(scene, m_->debut_de(scene), std::clamp(mesure, 0, cycle_de(scene) - 1));
}

void Sequenceur::lire_section(int scene, int debut) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || scene < 0 || scene >= m_->nb_scenes) return;
    derouler(scene, std::max(debut, 0), 0);
}

// Le déroulé part, dans cette scène, qui commence à cette mesure du morceau.
void Sequenceur::derouler(int scene, int debut, int dedans) noexcept [[clang::nonblocking]] {
    const bool compte = decompte_ && !lit_ && dehors_ <= 0;
    partir(debut + dedans);                 // si le déroulé jouait déjà, la boucle vient de retrouver son état
    deroule_ = true;
    boucle_scene_ = scene_;
    boucle_jouent_ = jouent_;
    boucle_lancees_ = std::exchange(lancees_, toutes(DE_LA_SCENE));
    scene_ = scene;
    scene_debut_ = mesure_ - dedans;
    cases_ = {};
    jouent_ = jouent_de(scene, cases_);
    prendre_la_scene();
    if (compte) compter_une_mesure();       // au tempo de la scène d'où l'on part
}

// Au milieu d'une mesure : elle est déjà commencée, ses coupures et sa scène valent. L'arpège en est là où il en
// serait s'il avait joué depuis le début de l'accord.
void Sequenceur::reprendre(double place_) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr) return;
    const double ici = std::max(place_, 0.0);
    partir(static_cast<int>(std::floor(ici / IMPULSIONS_MESURE + RIEN)));
    if (ici <= ancre_place_ + RIEN) return;
    ancre_place_ = ici;
    mesure_++;
    ech_mesure_ = instant(static_cast<double>(mesure_ * IMPULSIONS_MESURE), 0).ech;
    for (int v = 0; v < VOIES; v++) {
        prochain_[z(v)] = static_cast<std::int64_t>(std::ceil(ici / DIVISIONS[m_->motifs[z(piste_de(v))].division] - RIEN));
        decide_[z(v)] = ici - 1;
    }
    for (int v = 0; v < VOIES; v++) {
        if (est_un_fut(v)) continue;
        accord_[z(v)] = accord_a(ici, debut_accord_[z(v)]);
        const double d = DIVISIONS[m_->motifs[z(piste_de(v))].division];
        for (auto k = static_cast<std::int64_t>(std::ceil(debut_accord_[z(v)] / d - RIEN)); k < prochain_[z(v)]; k++)
            if (pas_de(v, k).actif && pas_agit(v, k)) rang_arpege_[z(v)]++;
    }
}

void Sequenceur::mener(double par_impulsion, double tempo) noexcept [[clang::nonblocking]] {
    tempo_dehors_ = tempo;
    if (dehors_ == par_impulsion) return;
    dehors_ = par_impulsion;
    changer_tempo();
}

void Sequenceur::cesser(bool fini) noexcept [[clang::nonblocking]] {
    if (!lit_) return;
    if (deroule_) {
        dernier_ = ou_en_est_le_deroule(fini ? static_cast<double>(mesure_ * IMPULSIONS_MESURE) : place_a(static_cast<double>(debut_)));
        dernier_.lecture = false;
        dernier_.fini = fini;
    }
    // Les coupures demandées pour la mesure suivante se font à l'arrêt ; la scène qui attendait ne part
    // pas.
    jouent_ ^= bascules_;
    bascules_ = 0;
    scene_attend_ = -1;
    oublier_les_demandes();
    nb_attente_ = 0;
    lit_ = false;
    reste_a_compter_ = 0;
    taire_ = true;
    dire_scene_ = deroule_;     // celle que retrouve la boucle ; mais pas celle d'un départ que personne n'a entendu
    if (!deroule_) return;
    deroule_ = false;
    scene_ = boucle_scene_;
    jouent_ = boucle_jouent_;
    lancees_ = boucle_lancees_;
    cases_ = {};
}

// Le premier temps de la première mesure pas encore commencée dont le rang dans la scène qui joue est un multiple de ce que
// dit morceau.depart.
std::int64_t Sequenceur::prochain_depart() const noexcept [[clang::nonblocking]] {
    std::int64_t tous_les = 1;
    switch (m_->depart) {
        case 1: tous_les = 4; break;
        case 2: tous_les = cycle_de(scene_); break;
        case 3: tous_les = 8; break;
        default: break;
    }
    const std::int64_t n = std::max<std::int64_t>(mesure_ - scene_debut_, 0);
    return scene_debut_ + (n + tous_les - 1) / tous_les * tous_les;
}

void Sequenceur::lancer_variation(int tranche, int variation) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !est_piste(tranche) || variation < DE_LA_SCENE || variation >= VARIATIONS) return;
    a_prevoir_ = true;
    if (lit_) demander(tranche, {static_cast<std::int8_t>(variation), Presence::inchangee});
    else lancees_[z(tranche)] = static_cast<std::int8_t>(variation);
}

void Sequenceur::lancer_case(int tranche, int quoi) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || !est_piste(tranche) || quoi < DE_LA_SCENE || quoi > SILENCE) return;
    Demande d;
    d.presence = quoi == SILENCE ? Presence::se_tait : (quoi == DE_LA_SCENE ? Presence::de_la_scene : Presence::joue);
    if (quoi != SILENCE) d.variation = static_cast<std::int8_t>(quoi);
    a_prevoir_ = true;
    if (lit_) return demander(tranche, d);
    if (d.variation != AUCUNE) lancees_[z(tranche)] = d.variation;
    jouent_ = avec_la_case(jouent_, tranche, d.presence, scene_);
    dire_scene_ = true;
}

// Ce qui attend cette piste : la même demande, redite, s'annule ; une autre la remplace ; rien l'oublie.
void Sequenceur::demander(int tranche, const Demande& d) noexcept [[clang::nonblocking]] {
    Demande& la = demandees_[z(tranche)];
    la = la == d ? Demande{} : d;
    attendent_ = static_cast<std::uint16_t>(la == Demande{} ? attendent_ & ~bit(tranche) : attendent_ | bit(tranche));
    if (la == Demande{}) return;
    // Une scène attend : ce qu'on demande après elle part avec elle, même quand elle n'attend pas morceau.depart.
    const std::int64_t depart = prochain_depart();
    demandees_mesure_[z(tranche)] = scene_attend_ >= 0 ? std::min(depart, std::max(scene_mesure_, mesure_)) : depart;
}

void Sequenceur::oublier_les_demandes() noexcept [[clang::nonblocking]] {
    demandees_ = {};
    attendent_ = 0;
}

void Sequenceur::lancer_scene(int scene) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || scene < 0 || scene >= m_->nb_scenes) return;
    // Son énergie et ses variations peuvent changer les pas déjà prévus de la mesure où elle partira.
    a_prevoir_ = true;
    if (!lit_) {
        jouent_ = m_->scenes[z(scene)].jouent;
        lancees_ = toutes(DE_LA_SCENE);
        scene_ = scene;
        dire_scene_ = true;
        prendre_la_scene();
        return;
    }
    if (scene_attend_ == scene) {
        scene_attend_ = -1;
        return;
    }
    scene_attend_ = scene;
    oublier_les_demandes();
    scene_mesure_ = prochain_depart();
}

void Sequenceur::lancer_section(int scene) noexcept [[clang::nonblocking]] {
    if (m_ == nullptr || scene < 0 || scene >= m_->nb_scenes) return;
    if (!lit_ || scene_attend_ != scene) {
        lancer_scene(scene);
        scene_mesure_ = mesure_;
        return;
    }
    // Elle attend déjà, peut-être plus loin : elle vient à la prochaine barre, avec ce qu'on a demandé depuis pour une piste.
    scene_mesure_ = std::min(scene_mesure_, mesure_);
    for (const std::uint8_t t : LES_PISTES) demandees_mesure_[t] = std::min(demandees_mesure_[t], mesure_);
    a_prevoir_ = true;
}

void Sequenceur::basculer_a_la_mesure(int cible) noexcept [[clang::nonblocking]] {
    if (cible < 0 || cible >= CIBLES) return;
    (lit_ ? bascules_ : jouent_) ^= bit(cible);
}

void Sequenceur::ecouter_seule(int cible, bool seule) noexcept [[clang::nonblocking]] {
    if (cible < 0 || cible >= CIBLES) return;
    seules_ = static_cast<std::uint16_t>(seule ? seules_ | bit(cible) : seules_ & ~bit(cible));
}

Deroule Sequenceur::ou_en_est_le_deroule(double place_) const noexcept [[clang::nonblocking]] {
    Deroule d;
    const std::int64_t mesure = std::max(static_cast<std::int64_t>(std::floor(place_ / IMPULSIONS_MESURE + RIEN)), scene_debut_);
    const std::int64_t fin = fin_de_la_scene();
    d.lecture = true;
    d.scene = scene_;
    d.mesures = static_cast<int>(fin - scene_debut_);
    d.pas = std::max(place_ - static_cast<double>(scene_debut_ * IMPULSIONS_MESURE), 0.0) / (IMPULSIONS_NOIRE / 4);
    d.demandee = scene_attend_ >= 0;
    d.suivante = d.demandee ? scene_attend_ : apres_la_scene();
    d.reste = static_cast<int>(std::max(d.demandee ? std::min(scene_mesure_, fin) : fin, mesure_) - mesure);
    return d;
}

Place Sequenceur::place() const noexcept [[clang::nonblocking]] {
    Place r;
    if (m_ == nullptr) return r;
    const double ici = place_a(static_cast<double>(debut_));
    double debut = 0;
    r.lecture = lit_;
    r.pas = ici / (IMPULSIONS_NOIRE / 4);
    r.decompte = reste_a_compter_;
    if (lit_) {
        const Bornes la = scene_autour(ici);
        r.depuis = la.debut;
        r.jusqua = la.fin;
        for (const std::uint8_t t : LES_PISTES)
            if (un_fill(t, static_cast<std::int64_t>(ici))) r.fills = static_cast<std::uint16_t>(r.fills | bit(t));
    }
    r.accord = accord_a(ici, debut);
    r.scene = scene_;
    r.scene_suivante = scene_attend_;
    const auto mesure = static_cast<std::int64_t>(std::floor(ici / IMPULSIONS_MESURE + 1e-9)) - scene_debut_;
    r.mesure_scene = static_cast<int>(std::max<std::int64_t>(mesure, 0) % std::max<int>(m_->scenes[z(scene_)].cycle, 1));
    r.tempo = dehors_ > 0 ? tempo_dehors_ : m_->tempo_de(entendue_);
    r.deroule = deroule_ ? ou_en_est_le_deroule(ici) : dernier_;
    for (std::size_t i = 0; i < LES_PISTES.size(); i++) {
        const std::uint8_t t = LES_PISTES[i];
        VariationDite& v = r.variations[i];
        v.joue = static_cast<std::int8_t>(variation_qui_joue(t));
        const Demande& d = demandees_[t];
        if (d == Demande{}) continue;
        const std::int64_t mesure_du_depart = depart_de(t);
        if (d.variation != AUCUNE) {
            v.attend = d.variation >= 0 ? d.variation : static_cast<std::int8_t>(m_->variation_de(t, scene_));
            v.mesure = mesure_du_depart;
        }
        if (d.presence != Presence::inchangee) r.cases[i] = {d.presence == Presence::se_tait ? static_cast<std::int8_t>(SILENCE) : d.variation, mesure_du_depart};
    }
    return r;
}

}  // namespace atelier::sequence
