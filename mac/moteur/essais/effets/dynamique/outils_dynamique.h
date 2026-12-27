// TakoTakt Atelier : ce que les essais de la dynamique ont en commun. Les mesures qui manquent au banc
// (mesures/banc.h est commun, il ne se change pas d'ici) : la vraie crête, et le clic d'un réglage sur un son
// continu, y compris pour un effet qui retarde.
#pragma once

#include <string>
#include <utility>
#include <vector>

#include "mesures/banc.h"

namespace atelier::essais_dynamique {

using Reglages = std::vector<std::pair<std::string, double>>;

// La vraie crête, en dB : l'onde entre les échantillons, en 32 points par trame, par un sinus cardinal de
// 256 points sous une fenêtre de Blackman-Harris. Quatre fois plus fin que ce que lit le limiteur, et d'une
// autre fenêtre : ce n'est pas lui qui se juge lui-même. Juste jusqu'à 23,2 kHz à 48 kHz.
double vraie_crete_db(const banc::Signal& s);

// Un effet seul dans l'emplacement 0 du général. Contrairement à banc::passer_effet, il continue d'un appel
// à l'autre, et se règle entre deux.
class Banc {
public:
    explicit Banc(const std::string& module, const Reglages& reglages = {}, double frequence = 48000);
    void regler(const std::string& id, double valeur);
    banc::Son passer(const banc::Signal& gauche, const banc::Signal& droite);
    banc::Signal passer(const banc::Signal& mono) { return passer(mono, mono).g; }

private:
    double frequence_;
    Atelier moteur_;
};

// La plus forte cassure (en dB, sous la crête du son) quand ce réglage va au minimum, au maximum, puis à sa
// valeur par défaut, sur un sinus de 110 Hz qui ne s'arrête jamais ; et, sans « id », celle de l'effet laissé
// tranquille. (banc::mesurer_effet recommence son sinus à chaque pas, sur une demi-période : dans un effet
// qui retarde, c'est ce raccord qu'il mesure.)
double cassure_en_reglant(const std::string& module, const Reglages& reglages, const std::string& id = "");
// Les réglages continus d'un module, sans le mélange.
std::vector<std::string> reglages_continus(const std::string& module);

// Le gain d'un effet au fil du temps, en dB, d'après ce qui entre et ce qui sort (retard compté) : lu là où
// le son d'entrée est assez loin de zéro, les autres trames reprenant la valeur d'avant.
banc::Signal gain_au_fil_db(const banc::Signal& entree, const banc::Signal& sortie, int retard = 0);
// La première trame, à partir de « de », où le signal passe la valeur dans ce sens ; −1 : jamais.
long passe(const banc::Signal& s, std::size_t de, double valeur, bool monte);

// Un kick, une basse en scie, un charley : de quoi faire travailler un effet sans les modules de la batterie.
banc::Signal kick(double secondes, double bpm, double frequence = 48000);
banc::Signal basse(double hz, double secondes, double frequence = 48000);
banc::Signal bruit_borne(double amplitude, double secondes, double coupure_hz, std::uint64_t graine);

}  // namespace atelier::essais_dynamique
