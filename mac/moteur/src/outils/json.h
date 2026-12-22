// TakoTakt Atelier : du JSON, lu à la lettre et écrit comme l'app l'écrit (app/src/modele/ecrire.ts) : sur une
// ligne ce qui tient en 120 colonnes, une clé par ligne sinon. Le même contenu donne les mêmes octets des deux
// côtés. Hors du fil du son.
#pragma once

#include <cstddef>
#include <string>
#include <utility>
#include <vector>

namespace atelier::outils {

struct Json {
    enum class Genre { rien, vrai, faux, nombre, texte, liste, objet };
    Genre genre = Genre::rien;
    double n = 0;
    std::string s;                                          // le texte
    std::vector<Json> liste;
    std::vector<std::pair<std::string, Json>> objet;        // dans l'ordre du fichier

    static Json de(double v);
    static Json de(std::string v);
    static Json une_liste() { return vide(Genre::liste); }
    static Json un_objet() { return vide(Genre::objet); }

    // La valeur de cette clé ; « rien » si elle manque.
    const Json& operator[](const char* cle) const;
    bool a(const char* cle) const;
    // Ajoute une clé à la fin ; ce qui est vide (rien, un texte, une liste ou un objet vides) ne s'écrit pas.
    void mettre(const char* cle, Json v);
    void ajouter(Json v) { liste.push_back(std::move(v)); }

private:
    static Json vide(Genre g) {
        Json j;
        j.genre = g;
        return j;
    }
};

// Faux : le texte n'est pas du JSON ; « pourquoi » dit où.
bool lire_json(const std::string& texte, Json& j, std::string& pourquoi);
// Le texte d'un fichier, avec son retour à la ligne final.
std::string ecrire_json(const Json& j);

}  // namespace atelier::outils
