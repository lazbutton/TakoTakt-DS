// TakoTakt Atelier : le séquenceur. Il joue un Morceau et rend ce qu'il fait jouer en événements
// datés à l'échantillon (noyau/evenement.h). Il ne connaît ni les voix, ni le protocole, ni l'interface.
//
// Pour un projet de la DS, il joue ce que joue source/coeur/sequenceur.c : les mêmes notes, aux mêmes
// instants, aux mêmes vélocités. Ce que la DS n'a pas vaut zéro dans un projet importé.
//
// Tout ce qui est ici tourne dans le fil du son, appelé par lui seul, entre deux blocs : ni
// allocation, ni verrou, ni appel système. Un autre fil lui parle par Commandes (commandes.h). Il
// porte ses tables avec lui (~300 Ko) : pas sur la pile du fil du son.
//
// Il ne parcourt que les voies qui vivent (Morceau::vit) : quinze sans kit de plus, comme avant S116.
//
// Le temps. Une place dans le morceau se compte en impulsions (24 par noire), avec sa fraction ; un
// instant, en échantillons depuis le départ de la lecture. Chaque événement garde sa place et ce qui
// l'en écarte en millisecondes (décalage, humain) : son instant se calcule depuis le dernier
// changement de tempo, sans rien accumuler. D'où deux propriétés : rien ne dérive, et la taille des
// blocs ne change rien à ce qui est joué.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>

#include "live/jeu.h"
#include "noyau/evenement.h"
#include "sequence/futs.h"
#include "sequence/morceau.h"

namespace atelier::sequence {

// Où en est le déroulé, le morceau lu scène après scène (le message « deroule »). Quand il ne joue pas : là où il
// s'est arrêté.
struct Deroule {
    bool lecture = false;
    bool fini = false;          // il s'est arrêté de lui-même, au bout de la dernière scène
    int scene = 0;
    int mesures = 0;            // ce que dure cette scène
    double pas = 0;             // en doubles croches depuis son début
    int suivante = -1;          // celle qui la suivra ; −1 : la fin du morceau
    bool demandee = false;      // suivante est lancée à la main ; sinon, elle vient dans l'ordre
    int reste = 0;              // les mesures avant elle, celle qui joue comprise
    bool operator==(const Deroule&) const = default;
};

// La variation que joue une piste, et celle qui l'attend (le message « variations »).
struct VariationDite {
    std::int8_t joue = 0;       // de 0 à 15
    std::int8_t attend = -1;    // −1 : aucune
    std::int64_t mesure = 0;    // la mesure du morceau où elle partira
    bool operator==(const VariationDite&) const = default;
};

// La case qui attend une piste (le message « cases ») : une lettre, de 0 à 15 ; Sequenceur::SILENCE ; DE_LA_SCENE.
struct CaseDite {
    static constexpr std::int8_t AUCUNE = -2;
    std::int8_t attend = AUCUNE;
    std::int64_t mesure = 0;    // la mesure du morceau où elle partira
    bool operator==(const CaseDite&) const = default;
};

// Où en est la lecture, à la fin du dernier bloc (le message « position »).
struct Place {
    bool lecture = false;
    double pas = 0;             // en doubles croches depuis le début du morceau ; à l'arrêt, là où elle s'est arrêtée
    double decompte = 0;        // en impulsions, avant le départ : la lecture est demandée, et attend sur son premier pas
    int accord = 0;             // son rang entier : suite × 16 + sa place (rang_d_accord)
    int scene = 0;
    int scene_suivante = -1;    // −1 : aucune n'attend
    int mesure_scene = 0;       // la mesure dans le cycle de la scène
    double tempo = 0;
    Deroule deroule;
    std::array<VariationDite, PISTES> variations{};     // dans l'ordre de LES_PISTES
    std::array<CaseDite, PISTES> cases{};
    // D'où se comptent les tours des pas à condition (S721) : la mesure où est partie la scène, celle où elle finira
    // (FIN_INCONNUE), et les pistes où joue un fill, un bit par tranche.
    static constexpr std::int64_t FIN_INCONNUE = -1;
    std::int64_t depuis = 0, jusqua = FIN_INCONNUE;
    std::uint16_t fills = 0;
    // Le morceau avance.
    bool avance() const noexcept [[clang::nonblocking]] { return lecture && decompte <= 0; }
};

class Sequenceur {
public:
    // À l'arrêt, sans morceau : il se tait.
    Sequenceur() noexcept = default;
    Sequenceur(const Sequenceur&) = delete;
    Sequenceur& operator=(const Sequenceur&) = delete;

    // La fréquence de la carte. Changée en jouant, la lecture continue de là où elle en est.
    void preparer(double frequence) noexcept [[clang::nonblocking]];

    // Prend ce morceau et rend celui d'avant (à libérer par un autre fil). La lecture s'arrête, au
    // début, sur la première scène. Le morceau reste à l'appelant ; il ne le touche plus.
    Morceau* charger(Morceau* m) noexcept [[clang::nonblocking]];

    // Un réglage ou un verrou change, en lecture aussi : il vaut pour les pas pas encore décidés. Faux :
    // il n'est pas au séquenceur (voir Morceau).
    bool regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];
    // Une scène change de place, et le morceau en a « nombre » après. La lecture suit la scène qui joue, celle qui attend
    // et celle que la boucle retrouvera. Emmenée hors du morceau, elle laisse la sienne à la suivante.
    bool deplacer_scene(int de, int vers, int nombre) noexcept [[clang::nonblocking]];
    bool verrouiller(std::uint8_t tranche, std::uint16_t pas, std::uint16_t rang, std::uint16_t id,
                     double valeur) noexcept [[clang::nonblocking]];
    // Cette variation d'un instrument imprimé a sa boucle, ou n'en a plus (Morceau::imprimer).
    void imprimer(std::uint8_t tranche, int variation, bool oui) noexcept [[clang::nonblocking]] {
        if (m_ != nullptr) m_->imprimer(tranche, variation, oui);
    }
    bool deverrouiller(std::uint8_t tranche, std::uint16_t pas, std::uint16_t rang,
                       std::uint16_t id) noexcept [[clang::nonblocking]];

    // Une scène retient un réglage d'une piste (S730), ou n'en dit plus rien. Tant qu'elle joue, il vaut ce qu'elle dit : le pas
    // qui le verrouille l'emporte, puis le lui rend ; la scène partie, il reprend sa valeur. À l'arrêt aussi, celle qui est
    // choisie. Une case lancée pour une seule piste n'en prend que la lettre.
    bool retenir(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];
    bool oublier(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) noexcept [[clang::nonblocking]];
    // Redit au prochain bloc tout ce que retient la scène qui joue : les tranches sont neuves, elles ne l'ont pas entendu.
    void redire_le_son() noexcept [[clang::nonblocking]];

    // Lit depuis le premier temps de cette mesure ; déjà en lecture, repart de là. À l'arrêt, le décompte passe d'abord, s'il
    // est demandé (metronome) ; de même pour lire_deroule.
    void lire(int mesure) noexcept [[clang::nonblocking]];
    void arreter() noexcept [[clang::nonblocking]] { cesser(false); }
    // Le déroulé : lit le morceau depuis cette mesure de cette scène. Chaque scène part seule à la fin de la
    // précédente, et la lecture s'arrête à la fin de la dernière. Une scène lancée à la main part selon
    // morceau.depart, au plus tard à la fin de celle qui joue ; l'ordre reprend après elle. La place se compte du
    // début du morceau : partir de la troisième scène joue ce qu'elle joue quand on l'atteint. Tant qu'il dure, ce
    // qui joue est ce que dit la scène, moins ce qui est coupé ; à l'arrêt, la boucle (lire) retrouve sa scène et
    // ses coupures. Une scène qui n'existe pas : rien ne change.
    void lire_deroule(int scene, int mesure) noexcept [[clang::nonblocking]];
    // Le déroulé encore, mais cette section commence à cette mesure du morceau, et non à sa place : ce qu'on entend d'une section
    // partie plus tard, ou qui tourne (« tenir »), au même endroit de ses motifs et du même hasard. L'export s'en sert.
    void lire_section(int scene, int debut) noexcept [[clang::nonblocking]];
    // La place où la lecture s'arrêtera d'elle-même, en impulsions. L'infini : elle ne s'arrêtera pas, ou une scène
    // demandée la prolonge.
    double fin() const noexcept [[clang::nonblocking]];
    // Lit depuis cette place, en impulsions, où qu'elle tombe dans une mesure (une horloge reçue qui reprend).
    void reprendre(double place_) noexcept [[clang::nonblocking]];
    // Le métronome (S721) : un Clic à chaque noire de la lecture, et une mesure comptée avant un départ. « force » : la crête
    // d'un premier temps ; les autres, sept dixièmes. Il n'est à aucun morceau, et vaut jusqu'à ce qu'on le redise.
    void metronome(bool clic, bool decompte, double force) noexcept [[clang::nonblocking]];
    // Un Sorte::Pas à chaque double croche de la lecture, au swing du morceau : la console DS y cale ses LFO et ses nuages.
    void dire_les_pas(bool oui) noexcept [[clang::nonblocking]] { pas_ = oui; }
    // Une horloge du dehors donne la durée d'une impulsion, en échantillons, et le tempo à dire. 0 : le tempo du
    // morceau. La place ne saute jamais.
    void mener(double par_impulsion, double tempo) noexcept [[clang::nonblocking]];
    // Les départs demandés depuis le début, reprises comprises.
    std::uint32_t departs() const noexcept [[clang::nonblocking]] { return departs_; }

    // Une scène part au premier temps d'une mesure, avant ses notes, selon morceau.depart : la
    // suivante, aux quatre mesures de celle qui joue, ou à la fin de son cycle. Ce qu'elle joue remplace
    // alors les coupures. Celle qui attend, redemandée, s'annule ; une autre la remplace. À l'arrêt :
    // tout de suite.
    void lancer_scene(int scene) noexcept [[clang::nonblocking]];

    // Une section, c'est-à-dire une scène, à la prochaine barre, quoi que dise morceau.depart (S802). Redemandée pendant qu'elle
    // attend, elle attend toujours ; une autre la remplace. Ce qu'on a demandé après elle pour une piste part avec elle. Le
    // reste est à lancer_scene.
    void lancer_section(int scene) noexcept [[clang::nonblocking]];

    // La variation d'une seule piste, lancée à la main (S510) : de 0 à 15, ou DE_LA_SCENE pour la rendre à ce que dit sa
    // scène. Elle part comme une scène, selon morceau.depart, au premier temps d'une mesure ; dans le déroulé, au plus tard
    // à la fin de la scène qui joue. Celle qui attend, redemandée, s'annule ; une autre la remplace. Elle vaut jusqu'à la
    // prochaine scène qui part ; une scène demandée après elle l'annule, une variation demandée après une scène part avec
    // elle et l'emporte. La boucle ne repart pas de son début : elle continue où elle en est, dans d'autres pas. À
    // l'arrêt : tout de suite.
    static constexpr int DE_LA_SCENE = -1;
    void lancer_variation(int tranche, int variation) noexcept [[clang::nonblocking]];

    // Une case de scène pour une seule piste, sans qu'aucune scène parte : une lettre, de 0 à 15, et la piste joue, même si sa
    // scène la tait ; SILENCE, et elle se tait ; DE_LA_SCENE, et elle revient à ce que dit sa scène, sa lettre et si elle joue.
    // Les règles d'une variation, et la même attente : une piste n'a qu'une demande, la dernière. Partie, elle est pour cette
    // piste ce qu'est une scène qui part, et prend la place de ce que dit la sienne, jusqu'à la prochaine : dans la boucle,
    // une lettre rétablit une piste coupée à la main ; dans le déroulé, non. Les gestes du live et l'écoute seule
    // l'emportent, comme sur une scène. Pour la batterie, ses fûts redeviennent ceux que dit sa scène ; tous les huit, si
    // elle n'en fait jouer aucun : elle entrerait sans un son.
    static constexpr int SILENCE = VARIATIONS;
    void lancer_case(int tranche, int quoi) noexcept [[clang::nonblocking]];

    // Dans le déroulé, une scène qui finit repart de son début (partie_tenue, S452) : 1, quelle qu'elle soit ; 2, la dernière
    // seulement ; 0, aucune. Une scène lancée à la main part quand même. Comme les doses du live, vaut jusqu'à ce qu'on la rende.
    void tenir(int laquelle) noexcept [[clang::nonblocking]];

    // Coupe ou rétablit une cible au premier temps de la mesure suivante (à l'arrêt : tout de suite) ;
    // redemandé, s'annule. Tout de suite : le réglage tranche.muet ou fut_jeu.muet.
    void basculer_a_la_mesure(int cible) noexcept [[clang::nonblocking]];

    // L'écoute seule d'une cible : dès qu'une l'a, les autres se taisent, et elle joue même coupée,
    // comme sur la DS. C'est aussi le réglage tranche.solo d'une piste, fut_jeu.solo d'un fût.
    void ecouter_seule(int cible, bool seule) noexcept [[clang::nonblocking]];

    // La dose d'un geste du live que joue le séquenceur (S63, S301) : reg::geste::break_, roulement, relance, energie. Elle
    // vaut tout de suite, et reste jusqu'à ce qu'on la rende : ni un arrêt ni un autre morceau n'y touchent.
    void doser(std::uint8_t geste, double dose) noexcept [[clang::nonblocking]];
    // Les pistes que prend Break ou Roulement (S513), un bit chacune ; 255 : toutes, comme au départ.
    void viser(std::uint8_t geste, std::uint8_t pistes) noexcept [[clang::nonblocking]];
    // La caisse roule : la batterie s'entend, même coupée.
    bool roule() const noexcept [[clang::nonblocking]] { return lit_ && live_.roule(); }

    // Un fût d'un kit roule (S301, fut_rouler) : « pas » de 1 à 4 (1/16, 1/24, 1/32, 1/64), 0 : lâché. Une frappe à chaque
    // place de la grille du morceau, swing de la piste compris, à la place de son motif et même coupé ; plusieurs à la fois.
    // Redit pendant qu'il roule, il change de pas sans repartir. À l'arrêt, une seule frappe, et il roulera avec la lecture.
    // Break et Roulement l'emportent. Comme leurs doses, il reste jusqu'à ce qu'on le lâche.
    void rouler_un_fut(int tranche, int fut, int pas, double velocite) noexcept [[clang::nonblocking]];
    // Les pistes qu'un geste fait entendre même coupées, un bit par cible.
    std::uint32_t forcent() const noexcept [[clang::nonblocking]];
    // Et les instruments qu'un geste fait taire (Break), de même : une machine branchée n'attend pas de note pour se taire.
    std::uint32_t taisent() const noexcept [[clang::nonblocking]];

    // La graine du hasard (chances, humain, arpège au hasard). Un même morceau, lu du même endroit avec
    // la même graine, joue toujours pareil.
    void semer(std::uint64_t graine) noexcept [[clang::nonblocking]] { graine_ = graine; }

    // Avance de n échantillons, et ajoute à la file ce qui y joue. Une file pleine ne perd rien : ce qui
    // n'y tient pas part au bloc suivant, en retard (voir retenus).
    void avancer(std::uint32_t n, FileEvenements& file) noexcept [[clang::nonblocking]];

    Place place() const noexcept [[clang::nonblocking]];
    // Une voie (un instrument ou un fût, morceau.h) joue-t-elle en ce moment, coupures et écoute seule comprises ?
    bool joue(int voie) const noexcept [[clang::nonblocking]] { return m_ == nullptr || voie_joue(voie, place_a(static_cast<double>(debut_))); }
    // Un fût frappé à la main sur cette piste sonne-t-il ? Non, si elle n'est pas un kit.
    bool fut_joue(int tranche, int fut) const noexcept [[clang::nonblocking]] {
        if (fut < 0 || fut >= FUTS || !est_piste(tranche)) return false;
        return m_ == nullptr || (m_->est_un_kit(tranche) && joue(voie_du_fut(tranche, fut)));
    }
    // Une note jouée à la main sur cet instrument s'entend-elle ? Une scène qui ne le joue pas n'y fait rien.
    bool s_entend_a_la_main(int tranche) const noexcept [[clang::nonblocking]] {
        return joue(voie_de(tranche)) || (seules_ == 0 && (m_->muets >> cible_de_piste(tranche) & 1) == 0);
    }
    // Le morceau, pour ce que le conducteur y lit (l'horloge). Nul : aucun.
    const Morceau* morceau() const noexcept [[clang::nonblocking]] { return m_; }
    // La durée d'une impulsion, en échantillons.
    double par_impulsion() const noexcept [[clang::nonblocking]] { return par_impulsion_; }
    std::uint16_t jouent() const noexcept [[clang::nonblocking]] { return jouent_; }     // coupures et scène comprises

    // Les blocs où la file était pleine, et ce qui n'a pas tenu dans les tables d'ici (ATTENTE_MAX,
    // ACTIFS_MAX) : 0, sauf morceau démesuré.
    std::uint32_t retenus() const noexcept [[clang::nonblocking]] { return retenus_; }
    std::uint32_t oublies() const noexcept [[clang::nonblocking]] { return oublies_; }

    static constexpr int ATTENTE_MAX = 1024;
    static constexpr int ACTIFS_MAX = 1024;    // une frappe d'un kit peut en porter 580
    // Ce que retient une scène : au plus, et ce qu'un bloc en dit. Une tranche entend 256 événements par tour : ses notes gardent
    // de la place, et le reste d'une scène qui en retient plus arrive au bloc d'après.
    static constexpr int POSES_MAX = 1024;
    static constexpr int POSES_PAR_BLOC = 192;

    // Humain à 100 % : l'écart le plus grand du départ (en ms) et de la vélocité.
    static constexpr double HUMAIN_MS = 20;
    // Le décalage d'un pas, au plus (pas.decalage, frappe.decalage).
    static constexpr double DECALAGE_MS = 125;
    static constexpr double HUMAIN_VELOCITE = 30;

private:
    // Un instant : une place, et l'écart à elle en échantillons. « ech » est l'échantillon où il tombe.
    struct Instant {
        double place = 0, ecart = 0;
        std::int64_t ech = 0;
    };
    // Ce qu'un pas décidé fera : ses verrous, puis ses notes ou ses frappes.
    struct Attente {
        Instant quand, fin;
        double velocite = 0;
        std::int64_t pas = 0;           // le pas, compté depuis le début du morceau
        std::uint32_t ordre = 0;
        std::uint8_t voie = 0, note = 0;
        std::uint8_t ecrit = 0;         // le pas écrit que lit ce pas-là, de 0 à 255
        bool verrous = false;           // l'application des verrous du pas
        bool rend = false;              // ou seulement la fin de ceux d'avant : la scène fait taire ce pas
        std::uint16_t fill = AUCUN_VERROU;      // celui d'un fill (futs::du_fill), à la place de ceux du pas
        bool glisse = false;
        std::uint8_t duree = 0;         // en pas
        // Une frappe d'un pas qui en a plusieurs : laquelle, sur combien, et où commence son pas (Evenement::coup).
        std::uint8_t coup = 0, coups = 1;
        double pas_depart = 0;
    };
    // Une note qui sonne, et sa fin.
    struct Tenue {
        Instant fin;
        std::int64_t pas = 0, pas_fin = 0;  // le pas qui l'a jouée, et celui où elle finit
        std::uint8_t voie = 0, note = 0;
        bool liee = false;              // elle attend la note qui glisse d'elle
    };
    // Un réglage verrouillé, et le pas qui le tient.
    struct Actif {
        Instant fin;
        double valeur = 0;
        std::uint16_t rang = 0, id = 0;
        std::uint16_t pas = 0;          // écrit, ou celui d'un fill
        std::uint8_t voie = 0;
        bool finit = false;             // à « fin » ; sinon, au prochain pas de sa voie qui joue
    };

    // Un réglage que retient la scène qui joue, tel que sa tranche l'a entendu. Rangés par clé.
    struct Pose {
        double valeur = 0;
        std::uint64_t cle = 0;
        bool dite = false, retenue = false;
    };
    static constexpr std::uint64_t cle_de(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) noexcept [[clang::nonblocking]] {
        return static_cast<std::uint64_t>(tranche) << 32 | static_cast<std::uint64_t>(rang) << 16 | id;
    }

    // Avant l'ancre, ce qui reste à faire de la scène d'avant garde le tempo de sa place.
    double temps(double place_) const noexcept [[clang::nonblocking]] { return ancre_t_ + (place_ - ancre_place_) * (place_ < ancre_place_ ? par_avant_ : par_impulsion_); }
    double place_a(double t) const noexcept [[clang::nonblocking]] { return ancre_place_ + (t - ancre_t_) / (t < ancre_t_ ? par_avant_ : par_impulsion_); }
    double impulsion_voulue() const noexcept [[clang::nonblocking]];
    void prendre_la_scene() noexcept [[clang::nonblocking]];
    int ou_est(std::uint64_t cle) const noexcept [[clang::nonblocking]];
    bool un_pas_le_tient(std::uint64_t cle) const noexcept [[clang::nonblocking]];
    bool dire_un_reglage(FileEvenements& f, Sorte sorte, std::uint64_t cle, double valeur) noexcept [[clang::nonblocking]];
    bool accorder_le_son(FileEvenements& f) noexcept [[clang::nonblocking]];
    Instant instant(double place_, double ecart) const noexcept [[clang::nonblocking]];
    void changer_tempo() noexcept [[clang::nonblocking]];
    void revoir_les_instants() noexcept [[clang::nonblocking]];
    void dater(const Instant& i) noexcept [[clang::nonblocking]];

    double swinguer(const Motif& m, double place_) const noexcept [[clang::nonblocking]];
    double tirage(int quoi, int voie, std::int64_t pas) const noexcept [[clang::nonblocking]];
    // La section qui joue à cette place (S802) : sa scène, et la mesure où elle a commencé. Un pas est de la section où il est
    // écrit : décidé un peu avant la barre, il est déjà à celle qui part avec elle ; retenu après, encore à celle d'avant.
    struct Section {
        int scene = 0;
        std::int64_t debut = 0;
    };
    Section section_a(double place_) const noexcept [[clang::nonblocking]];
    bool plus_loin(double place_, Section& s) const noexcept [[clang::nonblocking]];
    int accord_a(double place_, double& debut) const noexcept [[clang::nonblocking]];
    // Ce qu'une demande change à ce que joue une piste : sa lettre, si elle joue, ou les deux.
    enum class Presence : std::uint8_t { inchangee, joue, se_tait, de_la_scene };
    static constexpr std::int8_t AUCUNE = -2;
    struct Demande {
        std::int8_t variation = AUCUNE;
        Presence presence = Presence::inchangee;
        bool operator==(const Demande&) const = default;
    };
    // Ce que des cases ont mis à la place de ce que dit la scène : les cibles qui jouent, celles qui se taisent.
    struct Cases {
        std::uint16_t jouent = 0, se_taisent = 0;
    };
    void demander(int tranche, const Demande& d) noexcept [[clang::nonblocking]];
    bool part(int tranche) const noexcept [[clang::nonblocking]];
    std::int64_t depart_de(int tranche) const noexcept [[clang::nonblocking]];
    void mettre(Cases& c, int tranche, Presence p, int scene) const noexcept [[clang::nonblocking]];
    std::uint16_t avec_la_case(std::uint16_t jouent, int tranche, Presence p, int scene) const noexcept [[clang::nonblocking]];
    void oublier_les_demandes() noexcept [[clang::nonblocking]];
    std::uint16_t dit(int scene, const Cases& c) const noexcept [[clang::nonblocking]] {
        return static_cast<std::uint16_t>((m_->scenes[static_cast<std::size_t>(scene)].jouent | c.jouent) & ~c.se_taisent);
    }
    std::uint16_t jouent_de(int scene, const Cases& c) const noexcept [[clang::nonblocking]];
    std::int64_t fin_de_la_scene() const noexcept [[clang::nonblocking]];
    int ce_qui_commence() const noexcept [[clang::nonblocking]];
    int apres(int scene) const noexcept [[clang::nonblocking]];
    int apres_la_scene() const noexcept [[clang::nonblocking]] { return apres(scene_); }
    int cycle_de(int scene) const noexcept [[clang::nonblocking]];
    bool apres_la_fin(double place_) const noexcept [[clang::nonblocking]];
    Deroule ou_en_est_le_deroule(double place_) const noexcept [[clang::nonblocking]];
    void cesser(bool fini) noexcept [[clang::nonblocking]];
    std::uint16_t jouent_a(double place_) const noexcept [[clang::nonblocking]];
    bool voie_joue(int voie, double place_) const noexcept [[clang::nonblocking]];
    // Le pas k d'une voie : sa place dans sa boucle, comptée depuis le début du morceau, ou de sa section si elles repartent ;
    // puis le pas écrit qui s'y lit, selon la variation qu'elle joue là.
    int rang_du_pas(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    int pas_lu(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    int variation_qui_joue(int tranche) const noexcept [[clang::nonblocking]];
    int variation_a(int tranche, double place_) const noexcept [[clang::nonblocking]];
    std::int64_t prochain_depart() const noexcept [[clang::nonblocking]];
    // Le pas tel qu'on l'entendra : écrit, ou ce qu'en font l'énergie et le fill de son kit.
    Pas pas_de(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    void voir_les_kits() noexcept [[clang::nonblocking]];
    int energie_a(int tranche, double place_) const noexcept [[clang::nonblocking]];
    int scene_a(double place_) const noexcept [[clang::nonblocking]];
    int futs_de_la_scene(double place_) const noexcept [[clang::nonblocking]];
    int fill_a(int tranche, std::int64_t place_) const noexcept [[clang::nonblocking]];
    int fill_seul(int tranche, std::int64_t place_, std::int64_t scene_debut) const noexcept [[clang::nonblocking]];
    // Les conditions d'un pas (S721). La scène qui joue à cette place, en mesures ; fin : FIN_INCONNUE si rien ne la dit.
    struct Bornes {
        std::int64_t debut = 0, fin = 0;
    };
    static constexpr std::int64_t FIN_INCONNUE = Place::FIN_INCONNUE;
    Bornes scene_autour(double place_) const noexcept [[clang::nonblocking]];
    bool un_fill(int tranche, std::int64_t place_) const noexcept [[clang::nonblocking]];
    bool condition_tenue(int voie, std::int64_t k, std::uint8_t condition) const noexcept [[clang::nonblocking]];
    bool pas_sort(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    bool pas_agit(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    Instant depart_du_pas(int voie, std::int64_t k) const noexcept [[clang::nonblocking]];
    void prevoir(int voie) noexcept [[clang::nonblocking]];
    void recaler(int voie) noexcept [[clang::nonblocking]];
    void compter_les_vivantes() noexcept [[clang::nonblocking]];
    void changer_de_sorte(int tranche) noexcept [[clang::nonblocking]];

    void decider(int voie) noexcept [[clang::nonblocking]];
    void jouer_notes(int voie, std::int64_t k, const Pas& p, const Instant& depart) noexcept [[clang::nonblocking]];
    int notes_du_pas(int voie, std::int64_t k, const Pas& p, std::uint8_t* notes) noexcept [[clang::nonblocking]];
    bool glisse_vers(const Tenue& t) const noexcept [[clang::nonblocking]];

    bool dire(FileEvenements& f, const Evenement& e) noexcept [[clang::nonblocking]];
    bool finir_tenue(FileEvenements& f, int i) noexcept [[clang::nonblocking]];
    bool finir_actif(FileEvenements& f, int i) noexcept [[clang::nonblocking]];
    bool commencer_mesure(FileEvenements& f) noexcept [[clang::nonblocking]];
    bool faire_attente(FileEvenements& f, int i) noexcept [[clang::nonblocking]];
    bool poser_verrous(FileEvenements& f, const Attente& a) noexcept [[clang::nonblocking]];
    bool jouer_note(FileEvenements& f, const Attente& a) noexcept [[clang::nonblocking]];
    bool tout_taire(FileEvenements& f) noexcept [[clang::nonblocking]];
    bool dire_la_scene(FileEvenements& f) noexcept [[clang::nonblocking]];

    // Le roulement du live : l'instant de son prochain coup, et ce coup.
    Instant instant_du_roulement() const noexcept [[clang::nonblocking]];
    void viser_le_roulement() noexcept [[clang::nonblocking]];
    void suivre_le_geste(bool roulait) noexcept [[clang::nonblocking]];
    bool rouler(FileEvenements& f) noexcept [[clang::nonblocking]];

    // Les pistes imprimées : où en est le morceau, à cette double croche, et ce que chacune y joue.
    bool dire_les_imprimees(FileEvenements& f) noexcept [[clang::nonblocking]];

    // Un départ, sans décompte.
    void partir(int mesure) noexcept [[clang::nonblocking]];
    void derouler(int scene, int debut, int dedans) noexcept [[clang::nonblocking]];
    void compter_une_mesure() noexcept [[clang::nonblocking]];
    // Le métronome bat ; et le décompte, qui rend combien d'échantillons il a pris au bloc.
    bool cliquer(FileEvenements& f, bool premier) noexcept [[clang::nonblocking]];
    bool dire_le_pas(FileEvenements& f, std::int64_t k) noexcept [[clang::nonblocking]];
    std::uint32_t compter(std::uint32_t n, FileEvenements& f) noexcept [[clang::nonblocking]];

    // Un fût qui roule : son prochain coup, compté en pas du roulement depuis le début du morceau, et la place du dernier.
    struct Rouleau {
        std::int64_t n = 0;
        double dernier = -1, velocite = 0;
        std::uint8_t voie = 0, pas = 0;
    };
    Instant instant_du_rouleau(const Rouleau& r) const noexcept [[clang::nonblocking]];
    void viser(Rouleau& r) noexcept [[clang::nonblocking]];
    bool rouler(FileEvenements& f, Rouleau& r) noexcept [[clang::nonblocking]];
    bool frapper_a_l_arret(FileEvenements& f) noexcept [[clang::nonblocking]];

    Morceau* m_ = nullptr;
    double frequence_ = 48000;
    std::uint64_t graine_ = 0x5EED1234;

    bool lit_ = false;
    bool taire_ = false;                // à dire au prochain bloc : l'arrêt
    bool dire_scene_ = false;           // et la scène qui commence
    std::int64_t debut_ = 0;            // le premier échantillon du bloc, depuis le départ de la lecture
    std::int64_t curseur_ = 0;          // l'instant de ce qui se fait
    double fraction_ = 0;               // de combien son instant exact le précède (Evenement::fraction)
    double impulsion_ = 0;              // et ce qui l'éloigne de son impulsion (Evenement::impulsion)
    double par_impulsion_ = 1000;       // en échantillons
    double par_avant_ = 1000;           // et avant l'ancre
    double dehors_ = 0, tempo_dehors_ = 0;      // l'horloge reçue : sa période, son tempo (0 : on ne la suit pas)
    std::uint32_t departs_ = 0;
    double ancre_t_ = 0, ancre_place_ = 0;      // le dernier changement de tempo

    std::int64_t mesure_ = 0;           // la prochaine mesure à commencer
    std::int64_t ech_mesure_ = 0;
    std::uint16_t jouent_ = TOUTES;     // ce que laissent jouer les coupures et la scène
    std::uint16_t bascules_ = 0;        // les coupures qui attendent la mesure
    std::uint16_t seules_ = 0;
    int scene_ = 0;
    // Celle dont on entend le son et le tempo : elle, sauf après la fin d'un déroulé, où la boucle a retrouvé la sienne. Ce qui
    // sonne encore finit dans la scène qui l'a joué ; ce qu'on demande ensuite prend celle qui est choisie.
    int entendue_ = 0;
    std::int64_t scene_debut_ = 0;      // en mesures
    int avant_scene_ = 0;                       // celle d'avant : un pas retenu après le premier temps est encore à elle
    std::int64_t avant_scene_debut_ = 0;
    int scene_attend_ = -1;
    int tenue_ = 0;                     // 1 : celle qui joue repart quand elle finit ; 2 : la dernière seulement
    std::int64_t scene_mesure_ = 0;     // la mesure où elle partira
    // Les variations lancées à la main, par tranche. Celles qui jouaient avant la mesure « avant_mesure_ » : un pas qu'un
    // décalage fait tomber après elle est encore à elles.
    using Variations = std::array<std::int8_t, TRANCHES>;
    static constexpr Variations toutes(int v) noexcept {
        Variations r{};
        for (std::int8_t& x : r) x = static_cast<std::int8_t>(v);
        return r;
    }
    Variations lancees_ = toutes(DE_LA_SCENE), avant_{}, boucle_lancees_ = toutes(DE_LA_SCENE);
    // Ce qui attend chaque piste, variation ou case, et la mesure où cela partira ; et si l'une au moins attend.
    std::array<Demande, TRANCHES> demandees_{};
    std::array<std::int64_t, TRANCHES> demandees_mesure_{};
    std::uint16_t attendent_ = 0;
    std::int64_t avant_mesure_ = -1;
    // Le déroulé joue ; la scène et les coupures de la boucle, qu'elle retrouvera ; où il s'est arrêté.
    bool deroule_ = false;
    int boucle_scene_ = 0;
    std::uint16_t boucle_jouent_ = TOUTES;
    Cases cases_;                       // du déroulé, qui relit sa scène à chaque réglage ; la boucle, elle, garde jouent_
    Deroule dernier_;

    // Les voies du morceau qui vivent, dans l'ordre.
    std::array<std::uint8_t, VOIES_VIVANTES> vivantes_{};
    int nb_vivantes_ = 0;
    // Chaque voie décide ses pas dans l'ordre, un peu avant leur instant s'il le faut (un décalage
    // négatif).
    std::array<std::int64_t, VOIES> prochain_{};
    std::array<std::int64_t, VOIES> ech_decision_{};
    std::array<double, VOIES> decide_{};        // la place du dernier pas décidé
    bool a_prevoir_ = true;                     // un réglage a changé : revoir ces instants
    // L'arpège compte les pas joués depuis le début de l'accord.
    std::array<int, VOIES> rang_arpege_{};
    std::array<double, VOIES> debut_accord_{};
    std::array<int, VOIES> accord_{};

    std::array<Attente, ATTENTE_MAX> attente_{};
    int nb_attente_ = 0;
    std::uint32_t ordre_ = 0;
    std::array<Tenue, static_cast<std::size_t>(INSTRUMENTS) * 128> tenues_{};   // une par note et par instrument : jamais pleine
    int nb_tenues_ = 0;
    std::array<Actif, ACTIFS_MAX> actifs_{};
    int nb_actifs_ = 0;
    std::array<Pose, POSES_MAX> poses_{};
    int nb_poses_ = 0;
    bool accorde_ = true;               // les tranches ont entendu tout ce que retient la scène

    // Le live : ce que Break et Roulement changent. Du roulement : la place du prochain coup, celle du dernier et du premier
    // (−1 : pas encore), et le départ de la lecture pour lequel elles valent.
    live::Jeu live_;
    double roule_ = 0, roule_dernier_ = -1, roule_premier_ = -1;
    std::uint32_t roule_depart_ = 0;
    // Les fûts qui roulent sous un doigt, le départ pour lequel leurs places valent, et ceux qui ont encore leur coup de
    // l'arrêt à dire.
    std::array<Rouleau, VOIES_VIVANTES> rouleaux_{}, coups_{};
    int nb_rouleaux_ = 0, nb_coups_ = 0;
    std::uint32_t rouleaux_depart_ = 0;
    std::array<bool, VOIES> roulent_{};
    // La prochaine double croche à dire aux pistes imprimées, et le départ de la lecture pour lequel elle vaut.
    std::int64_t croche_ = 0;
    std::uint32_t croche_depart_ = 0;
    // Le métronome. Ce qui reste du décompte, en impulsions, et les clics qu'il a encore à dire. Tant qu'il dure,
    // debut_ ne bouge pas : le morceau attend au premier échantillon de sa lecture.
    bool clic_ = false, decompte_ = false;
    bool pas_ = false;
    double force_ = 0, reste_a_compter_ = 0;
    int clics_a_compter_ = 0;
    // Les kits (un bit par tranche) dont l'énergie ou un fill peut changer ce qui est écrit ; aucun : rien d'ici ne se lit.
    std::uint16_t changes_ = 0;
    std::uint16_t a_compter_ = TOUTES;          // ceux dont le motif a changé depuis que leurs rangs sont comptés
    // Les kits où est écrite une frappe « Fill » : elle prend la place des quatre fills tout faits. Et ceux à relire.
    std::uint16_t fills_ecrits_ = 0, fills_a_voir_ = TOUTES;
    // Ceux de la mesure en cours, et de celle qui vient quand on y joue d'autres fûts (la batterie) ou une autre variation.
    std::array<futs::Rangs, TRANCHES> rangs_{}, rangs_apres_{};
    std::uint32_t retenus_ = 0, oublies_ = 0;
};

}  // namespace atelier::sequence
