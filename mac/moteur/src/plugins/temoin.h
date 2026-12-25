// TakoTakt Atelier : le témoin. Un plugin tourne dans le moteur : s'il plante, le moteur tombe avec lui, et l'app en
// relance un autre, qui rechargerait le même plugin et retomberait. Le témoin est un petit fichier où reste écrit QUI était
// en train de travailler quand le moteur est tombé ; le moteur suivant le lit, écarte ce plugin-là, et le morceau joue
// sans lui.
//
//   - Dans le fil principal (charger, donner un état) : le nom s'écrit avant et s'efface après. Un moteur tué parce qu'il ne
//     répondait plus laisse donc aussi une trace.
//   - Dans le fil du son : rien ne s'écrit, un fichier ferait attendre. Le passage note seulement qui est entré, et c'est le
//     signal du plantage qui l'écrit.
//   - Un plugin qui se fige en jouant, lui, ne plante pas : la loge s'en aperçoit (loge.h) et le désigne avant de faire tomber
//     le moteur exprès. Sans cela le son se tairait pour toujours, sans que l'app sache qu'il faut relancer.
//
// Ce qu'il ne voit pas : un plugin qui plante dans un fil à lui, ou qui abîme la mémoire d'un autre et meurt plus tard.
#pragma once

#include <atomic>
#include <string>

#include <pthread.h>

namespace atelier::plugins::temoin {

// Ce qu'a laissé un moteur tombé : la classe du plugin en cause. « plante » : c'est sûr, il était dedans. Sinon le moteur a
// été arrêté pendant qu'il chargeait celui-là : parce qu'il ne répondait plus, ou parce que l'utilisateur a quitté l'app.
struct Trace {
    std::string id;
    bool plante = false;
};
// Lit la trace, vide le fichier, et ce moteur-ci s'en sert à son tour. Sans identifiant : rien. « garde » vide : pas de témoin.
Trace ouvrir(const std::string& garde);

// Un plugin, du point de vue du témoin : son nom, et le fil qui est dedans.
class Passage {
public:
    explicit Passage(const std::string& id);
    ~Passage();
    Passage(const Passage&) = delete;
    Passage& operator=(const Passage&) = delete;

private:
    friend class Dedans;
    friend void ecrire_qui(int);
    std::atomic<pthread_t> fil_{nullptr};
    char id_[33] = {};                  // et la lettre qui dit « il a planté »
    int place_ = -1;
};

// Ce fil est dans le plugin, tant qu'il vit. Rien ne s'alloue, rien n'attend.
class Dedans {
public:
    explicit Dedans(Passage& p) noexcept;
    ~Dedans();
    Dedans(const Dedans&) = delete;
    Dedans& operator=(const Dedans&) = delete;

private:
    Passage& p_;
    pthread_t avant_;
};

// Celui-là : le moteur va tomber à cause de lui.
void designer(const std::string& id);

// Le fil principal fait faire à ce plugin quelque chose de long ou de risqué : son nom est écrit tant qu'il vit.
class Operation {
public:
    explicit Operation(const std::string& id);
    ~Operation();
    Operation(const Operation&) = delete;
    Operation& operator=(const Operation&) = delete;
};

}  // namespace atelier::plugins::temoin
