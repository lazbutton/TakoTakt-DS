// TakoTakt Atelier : l'onde d'une frappe d'un fût (S303) : celle du son que rend le moteur, colonne par colonne ; ses
// demandes, dans leur fil ; et le glissé, dont rien ne reste derrière.
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

#include "batterie/modeles.h"
#include "batterie/ondes.h"
#include "essai.h"
#include "lien/regie.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

msg::FutOndeLire demande(int fut, const batterie::Valeurs& v, std::uint16_t cle = 0, std::uint16_t colonnes = 128, float ms = 0) {
    msg::FutOndeLire d;
    d.jeton = 1000u + cle;
    d.cle = cle;
    d.fut = static_cast<std::uint8_t>(fut);
    d.velocite = 127;
    d.colonnes = colonnes;
    d.duree = ms;
    d.tranche = 255;
    for (const batterie::Valeur& x : v) d.reglages.push_back({0, x.id, x.valeur});
    return d;
}
int signe(std::uint8_t o) { return static_cast<std::int8_t>(o); }

template <typename F>
bool attendre(F f) {
    for (int i = 0; i < 5000 && !f(); i++) std::this_thread::sleep_for(std::chrono::milliseconds(1));
    return f();
}

}  // namespace

ESSAI(ondes_celle_que_rend_le_moteur) {
    // Les 64 modèles, ceux de la DS compris : chaque colonne est le plus bas et le plus haut du son rendu.
    double calcul = 0;
    for (int f = 0; f < 8; f++)
        for (int m = 0; m < 8; m++) {
            const batterie::Valeurs v = batterie::modele(f, m);
            const auto avant = std::chrono::steady_clock::now();
            const msg::FutOnde o = batterie::onde_du_fut(demande(f, v));
            calcul += std::chrono::duration<double>(std::chrono::steady_clock::now() - avant).count();
            const batterie::SonSeul s = batterie::rendre_seul(f, v, 8);
            double crete = 0, somme = 0;
            std::size_t fin = 0;
            for (std::size_t i = 0; i < s.g.size(); i++) {
                crete = std::max({crete, std::fabs(s.g[i]), std::fabs(s.d[i])});
                somme += (s.g[i] * s.g[i] + s.d[i] * s.d[i]) / 2;
            }
            for (std::size_t i = 0; i < s.g.size(); i++)
                if (std::max(std::fabs(s.g[i]), std::fabs(s.d[i])) > crete / 1000) fin = i + 1;
            VERIFIER_PROCHE(o.crete, crete, 1e-6);
            VERIFIER_PROCHE(o.duree, static_cast<double>(fin) / 48, 0.05);
            VERIFIER_PROCHE(o.energie / (somme / 48000), 1, 1e-3);
            VERIFIER(o.colonnes.octets.size() == 256);
            const double pas = static_cast<double>(o.couverte) * 48 / 128;
            int ecart = 0;
            for (std::size_t c = 0; c < 128; c++) {
                double bas = 1e9, haut = -1e9;
                for (auto i = static_cast<std::size_t>(static_cast<double>(c) * pas); i < static_cast<std::size_t>(static_cast<double>(c + 1) * pas); i++) {
                    bas = std::min({bas, s.g[i], s.d[i]});
                    haut = std::max({haut, s.g[i], s.d[i]});
                }
                // Une trame de plus ou de moins au bord d'une colonne : l'arrondi de la durée en f32.
                if (std::abs(signe(o.colonnes.octets[2 * c]) - static_cast<int>(std::lround(127 * bas / crete))) > 1) ecart++;
                if (std::abs(signe(o.colonnes.octets[2 * c + 1]) - static_cast<int>(std::lround(127 * haut / crete))) > 1) ecart++;
            }
            VERIFIER(ecart <= 2);
        }
    std::printf("    les 64 formes : %.0f ms de calcul\n", calcul * 1000);
}

ESSAI(ondes_une_couche_seule) {
    const batterie::Valeurs v = batterie::modele(1, 4);
    auto d = demande(1, v);
    double hauteurs[4] = {}, cretes[4] = {};
    for (int c = 0; c < 4; c++) {
        d.couche = static_cast<std::uint8_t>(c);
        const msg::FutOnde o = batterie::onde_du_fut(d);
        hauteurs[c] = o.hauteur;
        cretes[c] = o.crete;
    }
    VERIFIER(hauteurs[0] > 0 && hauteurs[1] > 0 && hauteurs[2] <= 0 && hauteurs[3] <= 0);
    VERIFIER(cretes[1] > 0 && cretes[3] > 0);
    // Un son de la DS tel quel est tout entier son corps.
    d = demande(0, batterie::modele(0, 0));
    d.couche = 3;
    VERIFIER(batterie::onde_du_fut(d).crete <= 0);
    // Une demande impossible a sa réponse, vide.
    d.fut = 200;
    d.colonnes = 0;
    VERIFIER(batterie::onde_du_fut(d).colonnes.octets.size() == 2);
}

ESSAI(ondes_un_glisse_ne_laisse_rien_derriere_lui) {
    Regie r;
    std::vector<msg::FutOnde> dites;
    r.noter_les(dites);
    std::vector<msg::Ignore> ignores;
    r.noter_les(ignores);
    // Soixante valeurs d'un coup sous la même clé, et les huit autres fûts qui attendent aussi.
    for (int i = 0; i < 60; i++) {
        auto d = demande(0, {{reg::id::fut_modele, 4}, {reg::id::fut_corps_declin, 200.0 + i}}, 7);
        d.jeton = static_cast<std::uint32_t>(i);
        r.dire(d);
    }
    for (std::uint16_t k = 8; k < 16; k++) r.dire(demande(k - 8, batterie::modele(k - 8, 5), k));
    const batterie::Ondes& o = r.moteur->ondes();
    VERIFIER(attendre([&] { return o.calculees() + o.remplacees() == 68; }));
    r.moteur->ronde();
    VERIFIER(ignores.empty());
    VERIFIER(dites.size() == o.calculees());
    // La dernière est rendue ; pour rien, au plus celles que le fil avait déjà prises.
    VERIFIER(std::any_of(dites.begin(), dites.end(), [](const msg::FutOnde& x) { return x.cle == 7 && x.jeton == 59; }));
    std::printf("    un glissé de 60 valeurs d'un coup : %zu ondes de sa clé calculées\n",
                static_cast<std::size_t>(std::count_if(dites.begin(), dites.end(), [](const msg::FutOnde& x) { return x.cle == 7; })));
}

ESSAI(ondes_les_huit_molettes_s_y_voient) {
    batterie::Valeurs v = batterie::modele(0, 4);
    const msg::FutOnde avant = batterie::onde_du_fut(demande(0, v));
    v.push_back({reg::id::fut_huit_declin, 0.5});
    v.push_back({reg::id::fut_huit_accord, 12});
    const msg::FutOnde apres = batterie::onde_du_fut(demande(0, v));
    VERIFIER(apres.duree < 0.75f * avant.duree);
    VERIFIER_PROCHE(apres.hauteur / avant.hauteur, 2, 1e-3);
    VERIFIER(apres.colonnes.octets != avant.colonnes.octets);
}
