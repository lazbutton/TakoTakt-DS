// TakoTakt Atelier : la note qui glisse. Le séquenceur dit qu'elle part liée à la précédente ; le synthé la
// joue liée quel que soit le jeu de la piste : la même voix va à la nouvelle hauteur, rien ne repart.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <initializer_list>
#include <numbers>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Joue ces événements : une trame depuis le départ, une note (négative : sa fin), et si elle glisse.
struct Jeu final : Meneur {
    struct Fait {
        std::uint64_t trame = 0;
        int note = 0;
        bool glisse = false;
    };
    explicit Jeu(std::vector<Fait> f) : faits(std::move(f)) {}
    void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        for (; suivant < faits.size() && faits[suivant].trame < t + TOUR; suivant++) {
            const Fait& f = faits[suivant];
            Evenement e;
            e.quand = static_cast<std::uint32_t>(f.trame - t);
            e.sorte = f.note > 0 ? Sorte::NoteJouee : Sorte::NoteRelachee;
            e.note = static_cast<std::uint8_t>(std::abs(f.note));
            e.glisse = f.glisse ? 1 : 0;
            e.valeur = 127;
            file.ajouter(e);
        }
        t += TOUR;
    }
    std::vector<Fait> faits;
    std::size_t suivant = 0;
    std::uint64_t t = 0;
};

struct Rendu {
    Son son;
    int voix = 0;       // au plus, pendant qu'on joue
};
Rendu jouer(std::vector<Jeu::Fait> faits, int jeu, double glisse_ms, double secondes) {
    Etabli e({48000, 0, true, 1});
    e.regler(0, "melange.jeu", jeu);
    e.regler(0, "melange.glisse", glisse_ms);
    e.regler(0, "env_ampli.maintien", 100);
    e.rendre(0);
    Jeu j(std::move(faits));
    e.moteur().mener(&j);
    Rendu r{e.rendre(secondes), 0};
    Releve v;
    while (e.moteur().relever(v)) r.voix = std::max(r.voix, static_cast<int>(v.voix[0]));
    return r;
}

double hz(int note) { return 440 * std::exp2((note - 69) / 12.0); }

}  // namespace

ESSAI(glisse_une_note_part_liee_quel_que_soit_le_jeu) {
    // A2, puis E3 qui glisse d'elle à 0,25 s et laisse finir A2 au même échantillon ; E3 finit à 0,5 s.
    const std::vector<Jeu::Fait> lies = {{0, 57, false}, {12000, 64, true}, {12000, -57, false}, {24000, -64, false}};
    for (int jeu : {0, 1, 2}) {
        const Rendu r = jouer(lies, jeu, 40, 1);
        VERIFIER(r.voix == 1);
        // Le volume ne bouge pas : aucune enveloppe ne repart, aucune voix ne s'ajoute.
        const Signal autour(r.son.g.begin() + 11000, r.son.g.begin() + 23000);
        for (double c : enveloppe(autour, 48000, 10)) VERIFIER_PROCHE(en_db(c), 0, 0.02);
        // La hauteur part de la première, passe entre les deux, arrive à la seconde. Sans clic.
        VERIFIER_PROCHE(cents(hauteur_hz({r.son.g.begin() + 4000, r.son.g.begin() + 12000}, 48000, hz(57)), hz(57)), 0, 0.1);
        VERIFIER_PROCHE(cents(hauteur_hz({r.son.g.begin() + 14000, r.son.g.begin() + 24000}, 48000, hz(64)), hz(64)), 0, 0.1);
        VERIFIER(saut_db(r.son.g) < en_db(2 * std::numbers::pi * hz(64) / 48000) + 0.05);
        // Sa fin est entendue : la voix se rend.
        VERIFIER(niveaux(r.son.depuis(0.8).g).crete_db == SILENCE_DB);
    }
    // Le même jeu sans le drapeau, en Poly : deux voix, l'ancienne s'éteint pendant que l'autre part.
    std::vector<Jeu::Fait> detaches = lies;
    detaches[1].glisse = false;
    VERIFIER(jouer(detaches, 0, 40, 1).voix == 2);
}

ESSAI(glisse_sans_temps_de_glisse_elle_reste_liee) {
    const Rendu r = jouer({{0, 57, false}, {12000, 64, true}, {12000, -57, false}, {24000, -64, false}}, 0, 0, 1);
    VERIFIER(r.voix == 1);
    VERIFIER_PROCHE(cents(hauteur_hz({r.son.g.begin() + 12100, r.son.g.begin() + 22000}, 48000, hz(64)), hz(64)), 0, 0.1);
    // La pente du sinus change d'un coup, et un filtre la dépasse un peu avant de s'y poser : de 0,07 dB ici, de
    // 0,25 au plus en théorie. Un clic d'un pour cent de la crête en ferait 2.
    VERIFIER(saut_db(r.son.g) < en_db(2 * std::numbers::pi * hz(64) / 48000) + 0.1);
}

ESSAI(glisse_un_accord_voix_par_voix) {
    // Trois notes glissent vers trois autres, dans le même tour où l'accord d'avant finit. Puis vers quatre :
    // trois voix glissent, la quatrième part.
    const Rendu r = jouer({{0, 48, false}, {0, 52, false}, {0, 55, false},
                           {12010, 50, true}, {12010, 53, true}, {12010, 57, true}, {12010, -48, false}, {12010, -52, false}, {12010, -55, false},
                           {36000, 60, true}, {36000, 64, true}, {36000, 67, true}, {36000, 71, true},
                           {36000, -50, false}, {36000, -53, false}, {36000, -57, false},
                           {60000, -60, false}, {60000, -64, false}, {60000, -67, false}, {60000, -71, false}}, 0, 20, 1.6);
    const Signal deux(r.son.g.begin() + 14000, r.son.g.begin() + 35000), trois(r.son.g.begin() + 45000, r.son.g.begin() + 60000);
    for (int n : {50, 53, 57}) VERIFIER_PROCHE(raie_db(deux, 48000, hz(n)), 0, 0.1);
    // Trois sinus à pleine échelle, et rien d'autre : de l'accord d'avant il ne reste rien.
    VERIFIER_PROCHE(niveaux(deux).rms_db, 10 * std::log10(3 / 2.0), 0.05);
    for (int n : {60, 64, 67, 71}) VERIFIER_PROCHE(raie_db(trois, 48000, hz(n)), 0, 0.2);
    VERIFIER(r.voix == 4);
    VERIFIER(niveaux(r.son.depuis(1.45).g).crete_db == SILENCE_DB);
}

ESSAI(glisse_sans_rien_d_ou_partir_elle_part_seule) {
    const Rendu r = jouer({{100, 60, true}, {12000, -60, false}, {30000, 64, true}, {40000, -64, false}}, 0, 40, 1);
    VERIFIER(r.voix == 1);
    // Elle part de sa propre hauteur, pas de celle d'une note finie depuis longtemps.
    VERIFIER_PROCHE(raie_db({r.son.g.begin() + 4000, r.son.g.begin() + 11000}, 48000, hz(60)), 0, 0.05);
    VERIFIER_PROCHE(raie_db({r.son.g.begin() + 34000, r.son.g.begin() + 39000}, 48000, hz(64)), 0, 0.05);
}
