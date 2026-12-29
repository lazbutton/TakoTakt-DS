// TakoTakt Atelier : la table des réglages d'une tranche (voir table.h).
#include "noyau/table.h"

#include <algorithm>

namespace atelier {

Table::Table(double frequence)
    : duree_(std::max(1, static_cast<int>(LISSAGE_S * frequence))),
      duree_verrou_(std::max(1, static_cast<int>(VERROU_S * frequence))),
      premier_effet_(ports::effets(0)),
      nb_piste_(ports::nb_piste()),
      total_(ports::total()),
      etat_(static_cast<std::size_t>(total_)),
      valeurs_(static_cast<std::size_t>(total_) * LOT_MAX, 0.0),
      vue_(static_cast<std::size_t>(total_)),
      mobiles_(static_cast<std::size_t>(total_)) {
    for (int p = 0; p < total_; p++) {
        vue_[static_cast<std::size_t>(p)] = base(p);
        definir(p, ports::reglage_de(p, 0));
    }
}

void Table::frequence(double f) noexcept {
    duree_ = std::max(1, static_cast<int>(LISSAGE_S * f));
    duree_verrou_ = std::max(1, static_cast<int>(VERROU_S * f));
}

// Le port prend le réglage « r » (nul : aucun), à sa valeur par défaut.
void Table::definir(int port, const reg::Reglage* r) noexcept [[clang::nonblocking]] {
    Etat& e = etat_[static_cast<std::size_t>(port)];
    const double v = r != nullptr ? r->defaut : 0;
    e.projet = e.cible = e.courant = v;
    e.pas = 0;
    e.reste = 0;
    e.verrou = false;
    e.lisse = r != nullptr && r->se_lisse && r->genre == reg::Genre::continu;
    std::fill_n(place(port), LOT_MAX, v);
}

void Table::viser(int port, double valeur, bool saut, int duree) noexcept [[clang::nonblocking]] {
    Etat& e = etat_[static_cast<std::size_t>(port)];
    e.cible = valeur;
    if (saut || !e.lisse) {
        e.courant = valeur;
        e.reste = 0;
    } else {
        e.reste = duree;
        e.pas = (valeur - e.courant) / duree;
    }
    if (!e.mobile) {
        e.mobile = true;
        mobiles_[static_cast<std::size_t>(nb_mobiles_++)] = port;
    }
}

void Table::poser(int port, double valeur, bool saut) noexcept [[clang::nonblocking]] {
    if (port < 0 || port >= total_) return;
    Etat& e = etat_[static_cast<std::size_t>(port)];
    e.projet = valeur;
    if (!e.verrou) viser(port, valeur, saut, duree_);
}

void Table::verrouiller(int port, double valeur) noexcept [[clang::nonblocking]] {
    if (port < 0 || port >= total_) return;
    etat_[static_cast<std::size_t>(port)].verrou = true;
    viser(port, valeur, !d_effet(port), duree_verrou_);
}

void Table::rendre(int port) noexcept [[clang::nonblocking]] {
    if (port < 0 || port >= total_) return;
    Etat& e = etat_[static_cast<std::size_t>(port)];
    if (!e.verrou) return;
    e.verrou = false;
    viser(port, e.projet, !d_effet(port), duree_verrou_);
}

void Table::lisser(int port, bool oui) noexcept [[clang::nonblocking]] {
    if (port >= 0 && port < total_) etat_[static_cast<std::size_t>(port)].lisse = oui;
}

void Table::sorte(int emplacement, std::uint8_t sorte) noexcept [[clang::nonblocking]] {
    if (emplacement < 0 || emplacement >= RANGS_D_EFFET) return;
    sortes_[emplacement] = sorte;
    const int debut = nb_piste_ + emplacement * ports::PAR_EMPLACEMENT;
    for (int n = 0; n < ports::PAR_EMPLACEMENT; n++) {
        const std::uint16_t code = n < ports::PAR_EFFET ? static_cast<std::uint16_t>(sorte * 256 + n)
                                                         : static_cast<std::uint16_t>(reg::code_module::emplacement * 256 + n - ports::PAR_EFFET);
        definir(debut + n, n < ports::PAR_EFFET && sorte == 0 ? nullptr : reg::trouver(code));
    }
}

void Table::deplacer(int de, int vers) noexcept [[clang::nonblocking]] {
    if (de < 0 || de >= EMPLACEMENTS || vers < 0 || vers >= EMPLACEMENTS) return;
    const int sens = de < vers ? 1 : -1;
    for (int e = de; e != vers; e += sens) {
        // L'emplacement e et son voisin échangent tout : la sorte, les valeurs, où elles vont.
        std::swap(sortes_[e], sortes_[e + sens]);
        const int a = nb_piste_ + e * ports::PAR_EMPLACEMENT, b = a + sens * ports::PAR_EMPLACEMENT;
        for (int n = 0; n < ports::PAR_EMPLACEMENT; n++) {
            Etat &x = etat_[static_cast<std::size_t>(a + n)], &y = etat_[static_cast<std::size_t>(b + n)];
            const bool mx = x.mobile, my = y.mobile;
            std::swap(x, y);
            x.mobile = mx;
            y.mobile = my;
            // Tous deux repassent par avancer() : leurs valeurs du lot sont à refaire.
            for (int port : {a + n, b + n}) {
                Etat& z = etat_[static_cast<std::size_t>(port)];
                if (!z.mobile) {
                    z.mobile = true;
                    mobiles_[static_cast<std::size_t>(nb_mobiles_++)] = port;
                }
            }
        }
    }
}

void Table::avancer(int n) noexcept [[clang::nonblocking]] {
    for (int k = 0; k < nb_mobiles_;) {
        const int port = mobiles_[static_cast<std::size_t>(k)];
        Etat& e = etat_[static_cast<std::size_t>(port)];
        double* v = place(port);
        if (e.reste == 0) {
            // Arrivé : toutes ses valeurs sont la même, et il sort de la liste.
            std::fill_n(v, LOT_MAX, e.courant);
            e.mobile = false;
            mobiles_[static_cast<std::size_t>(k)] = mobiles_[static_cast<std::size_t>(--nb_mobiles_)];
            continue;
        }
        for (int i = 0; i < n; i++) {
            if (e.reste > 0) {
                e.courant += e.pas;
                if (--e.reste == 0) e.courant = e.cible;
            }
            v[i] = e.courant;
        }
        k++;
    }
}

}  // namespace atelier
