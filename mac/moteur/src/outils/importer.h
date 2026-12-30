// TakoTakt Atelier : un projet de la DS (.sds) écrit en JSON, tel que le dit mac/contrats/IMPORT.md.
#pragma once

#include <cstdint>
#include <span>
#include <string>

namespace atelier::outils {

// Le JSON du projet, ou une chaîne vide s'il est illisible. « fichier » : son nom, sans dossier.
// Un son du Lab (.son) s'y relit aussi : son patch, devenu un son de l'Atelier (IMPORT.md, « Un son du Lab seul »).
std::string importer_json(std::span<const std::uint8_t> sds, const std::string& fichier);

}  // namespace atelier::outils
