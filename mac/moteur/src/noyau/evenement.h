// TakoTakt Atelier : ce que le séquenceur fait jouer, daté à l'échantillon.
//
// C'est le contrat entre le séquenceur (sequence/) et ce qui joue (noyau/, voix/, batterie/, ds/). Le
// séquenceur remplit une file de ces événements pour le bloc demandé ; il ne connaît ni les voix ni
// le protocole. Ce qui joue les lit dans l'ordre et coupe son calcul à leurs instants.
//
// On n'y change pas le sens d'un champ ni d'une sorte : on ajoute à la fin.
#pragma once

#include <cstdint>

namespace atelier {

enum class Sorte : uint8_t {
    NoteJouee = 0,     // note : la note MIDI (C3 = 60, comme la DS) ; valeur : la vélocité, de 1 à 127
    NoteRelachee = 1,  // note : la note
    Frappe = 2,        // rang : le fût ; valeur : la vélocité, de 1 à 127
    Reglage = 3,       // un pas verrouille un réglage : (tranche, rang, id) est son adresse, valeur est dans son unité
    ReglageRendu = 4,  // le verrou est fini : le réglage (tranche, rang, id) revient à la valeur du projet
    Scene = 5,         // rang : la scène qui commence ; valeur : ce qui joue alors (Sequenceur::jouent)
    Arret = 6,         // tout se tait : la lecture s'arrête
    Imprime = 7,       // une piste imprimée, à chaque double croche. rang : la variation qu'elle joue, de 0 à 3 ; au-delà, elle
                       // se tait. valeur : la place du morceau à cet instant, en impulsions depuis son début (ou celui
                       // de sa section, si morceau.repart)
    Clic = 8,          // le métronome bat une noire. rang : 0, un premier temps ; valeur : sa crête, de 0 à 1
    Pas = 9,           // une double croche commence, dite pour la console DS seule. valeur : son rang depuis le début du morceau
};

struct Evenement {
    uint32_t quand = 0;  // en échantillons depuis le début du bloc demandé, à la fréquence de la carte
    Sorte sorte = Sorte::Arret;
    uint8_t tranche = 0;  // la piste : 0 à 4, 8 à 10 (contrats/adresses.json)
    uint8_t note = 0;
    uint8_t glisse = 0;   // NoteJouee, à 1 : elle part liée à celle qui sonne sur sa piste, qui finit juste après
    uint16_t rang = 0;
    uint16_t id = 0;  // le code du réglage, celui du registre (reg::…)
    double valeur = 0;
    // L'instant exact tombe tant d'échantillon avant « quand » (de 0 à 1, non compris) : la console DS, à
    // une autre fréquence, y retrouve sa propre trame.
    double fraction = 0;
    // Le temps écoulé, en échantillons, depuis la dernière impulsion (24 par noire) jusqu'à cet instant exact :
    // 0 s'il tombe sur une impulsion. La DS compte de là, en trames entières, un pas que le swing retarde.
    double impulsion = 0;
    // NoteJouee : la place de son pas dans le motif, à partir de 1 ; 0 : jouée à la main. La console DS y lit d'où partent
    // ses grains (projet_t.places).
    uint16_t pas = 0;
    // Frappe : la énième d'un pas qui en a plusieurs (0 : la première), leur nombre, et le temps écoulé depuis le début du pas,
    // en échantillons. « impulsion » est alors celle du pas. La DS les compte en trames entières, depuis lui.
    uint8_t coup = 0, coups = 1;
    double depuis_le_pas = 0;
    double depuis_l_impulsion = 0;      // depuis l'impulsion la plus proche, en trames ; négatif : elle vient après
    // Jouée à la main sur un clavier (sequence/direct.h) : elle sonne au plus tôt, sans attendre l'avance prise pour une machine.
    bool a_la_main = false;
};

// Les événements d'un bloc, triés par instant ; à instant égal, dans l'ordre où le séquenceur les a
// décidés (un relâchement avant la note qui la rejoue). Sa place est prise une fois pour toutes :
// rien ne s'alloue dans le fil du son. Pleine, elle refuse et compte ce qu'elle a perdu.
struct FileEvenements {
    Evenement* place = nullptr;
    uint32_t taille = 0;
    uint32_t nombre = 0;
    uint32_t perdus = 0;

    bool ajouter(const Evenement& e) noexcept {
        if (nombre >= taille) {
            perdus++;
            return false;
        }
        place[nombre++] = e;
        return true;
    }
    void vider() noexcept { nombre = 0; }
};

}  // namespace atelier
