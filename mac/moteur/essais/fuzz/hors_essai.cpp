// TakoTakt Atelier : ce que la régie des essais (lien/regie.h) attend du programme d'essai, pour atelier-fuzz.
#ifdef ATELIER_FUZZ

#include <string>

#include "essai.h"
#include "fuzz/cibles.h"

namespace atelier::essais {

void echec(const char*, int, const std::string& texte) { fuzz::faute(texte.c_str()); }

}  // namespace atelier::essais

#endif
