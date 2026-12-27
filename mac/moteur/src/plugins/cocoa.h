// TakoTakt Atelier : la boucle de Cocoa dans le fil principal du moteur, qui n'en a pas d'ordinaire : il attend l'app sur sa
// prise (lien/serveur.h). Un plugin qui a une fenêtre en a besoin, et lui seul : sans fenêtre, le moteur attend comme avant.
//
// LE FIL PRINCIPAL PEUT ÊTRE RETENU. Un bouton qu'on tient, un menu ouvert, une question (« votre licence ? ») : le plugin, ou
// Cocoa pour lui, fait tourner une boucle à lui dans un appel qui ne rend la main qu'à la fin. L'app tue un moteur muet dix
// secondes, et l'on peut tenir un bouton plus longtemps. La prise est donc servie de l'intérieur de ces boucles aussi
// (Service::entretemps), de deux façons :
//   - le plugin traite un événement : tout se fait, sauf ce qui l'enlèverait de sous ses pieds, qui attend ;
//   - le moteur est lui-même au milieu d'un ordre à un plugin (Pendant) : on répond aux pings, et tout le reste attend.
//
// Tout ici est au fil principal.
#pragma once

#include <functional>
#include <span>
#include <vector>

#include <poll.h>

namespace atelier::plugins::cocoa {

// Rend ce processus capable de montrer une fenêtre, sans icône dans le Dock et sans menu. À faire avant de charger un plugin :
// sans cela, la fenêtre où il demande sa licence ne se verrait pas. Faux : il n'y a pas d'écran ici.
bool preparer();

// Ce que sert la boucle quand un plugin la retient.
struct Service {
    // Ce qu'il faut surveiller ; « occupe » : le moteur est au milieu d'un ordre.
    std::function<std::vector<pollfd>(bool occupe)> descripteurs;
    // Quelque chose est arrivé, ou l'heure est venue. Rend les millisecondes d'ici la prochaine fois (négatif : pas avant
    // qu'il arrive quelque chose).
    std::function<int(bool occupe)> entretemps;
};
void servir(Service s);

// Une fenêtre a-t-elle besoin de la boucle ? Les nôtres, celles que des plugins ouvrent eux-mêmes, et un instant après la
// dernière, le temps qu'elle disparaisse de l'écran.
bool demandee();
// Comme poll, en laissant vivre les fenêtres : rend la main au premier événement traité, à la première chose arrivée, ou à
// l'heure dite.
int attendre(std::span<pollfd> f, int delai_ms);
// Un plugin est plus bas dans la pile, au milieu d'un événement : rien de lui ne doit être retiré.
bool retenue();

// Des plugins remettent une partie de leur travail à plus tard, par la boucle du fil principal : un état donné, un retard qui
// change. Fait passer ce qui y attend, et n'attend rien.
void laisser_faire();

// Une fenêtre de plus, ou de moins.
void compter(int de_plus);

// Le moteur est au milieu d'un ordre à un plugin, tant qu'elle vit. Et ce que Cocoa y laisse à jeter l'est à la fin.
class Pendant {
public:
    Pendant();
    ~Pendant();
    Pendant(const Pendant&) = delete;
    Pendant& operator=(const Pendant&) = delete;

private:
    void* bassin_;
    bool occupe_avant_, sert_avant_;
};

}  // namespace atelier::plugins::cocoa
