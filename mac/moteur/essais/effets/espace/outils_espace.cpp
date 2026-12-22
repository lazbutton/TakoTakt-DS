// TakoTakt Atelier : ce que les essais des effets d'espace ont en commun (voir outils_espace.h).
#include "effets/espace/outils_espace.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>

namespace atelier::banc::espace {

Son impulsion(double secondes, double gauche, double droite, double frequence) {
    Son s;
    s.frequence = frequence;
    s.g.assign(static_cast<std::size_t>(secondes * frequence), 0.0);
    s.d = s.g;
    s.g[0] = gauche;
    s.d[0] = droite;
    return s;
}

Raie raie(const Signal& s, std::size_t debut, std::size_t n, double hz, double frequence) {
    double c = 0, q = 0;
    for (std::size_t i = 0; i < n && debut + i < s.size(); i++) {
        const double a = 2 * PI * hz * static_cast<double>(i) / frequence;
        c += s[debut + i] * std::cos(a);
        q += s[debut + i] * std::sin(a);
    }
    return {std::hypot(c, q), std::atan2(q, c) / (2 * PI)};
}

std::size_t plus_fort(const Signal& s, std::size_t debut) {
    std::size_t ou = debut;
    for (std::size_t i = debut; i < s.size(); i++)
        if (std::fabs(s[i]) > std::fabs(s[ou])) ou = i;
    return ou;
}

Clic pire_clic(const std::string& module, const Reglages& reglages, const std::string& sauf) {
    Clic pire;
    for (const Clic& c : clics(module, reglages)) {
        if (c.reglage == sauf) continue;
        if (c.pendant_db > c.etabli_db + 6 && c.pendant_db > pire.pendant_db) pire = c;
    }
    return pire;
}

double commun(const std::string& module, const Reglages& reglages, double clic_db, const std::string& sauf) {
    const MesuresEffet m = mesurer_effet(module, reglages);
    VERIFIER(m.nul_a_zero_db < -120);
    VERIFIER(m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == EffetNu(module, reglages).retard());
    const Clic pire = pire_clic(module, reglages, sauf);
    VERIFIER(pire.pendant_db < clic_db);
    if (pire.reglage.empty())
        std::printf("    %-10s nul %.0f dB, retard %d, aucun changement ne casse le son plus que lui-même, coût %.2f %%\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce,
                    100 * m.cout);
    else
        std::printf("    %-10s nul %.0f dB, retard %d, pire cassure %.0f dB (%s, établi %.0f), coût %.2f %%\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce, pire.pendant_db,
                    pire.reglage.c_str(), pire.etabli_db, 100 * m.cout);
    return m.cout;
}

void secouer(const std::string& module, double plafond) {
    std::uint64_t premiere = 0;
    for (int fois = 0; fois < 2; fois++) {
        couleur::Passage p(module);
        Hasard h(99);
        Empreinte e;
        double crete = 0;
        for (int tour = 0; tour < 90; tour++) {
            for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
                const reg::Reglage& r = reg::REGLAGES[i];
                if (!std::string(r.id).starts_with(module + ".") || h.unite() < 0.5) continue;
                const double u = h.unite();
                p.regler(r.id, reg::de_norme(r, u < 0.15 ? 0 : (u > 0.85 ? 1 : u)));
            }
            const Son s = p.passer(des_deux(tour % 7 == 6 ? silence(2048) : bruit(tour % 5 == 0 ? 8 : 0.7, 2048, static_cast<std::uint64_t>(tour))));
            for (const Signal* c : {&s.g, &s.d})
                for (const double v : *c) crete = std::isfinite(v) ? std::max(crete, std::fabs(v)) : 1e300;
            e.ajouter(s.g.data(), s.g.size());
            e.ajouter(s.d.data(), s.d.size());
        }
        VERIFIER(crete < plafond);
        if (fois == 0) premiere = e.valeur();
        else VERIFIER(e.valeur() == premiere);
    }
}

}  // namespace atelier::banc::espace
