# TakoTakt Atelier : le moteur sonore. Se lance par « make -C mac moteur » (ou essais).
#
#   atelier-moteur   le moteur : il attend l'app sur sa prise
#   atelier-apercu   les deux écrans de la DS pour un projet, en PNG (src/outils/apercu.c)
#   atelier-essais   ses essais, sans dépendance (essais/essai.h)
#   atelier-embarque le même moteur en bibliothèque, pour l'app d'un téléphone (src/embarque/LISEZMOI.md) ; pour iOS
#                    (-DCMAKE_SYSTEM_NAME=iOS, « make -C mac moteur-ios »), elle seule se compile
#
# Les sources se trouvent seules : un fichier ajouté sous src/ ou essais/ se compile sans toucher à
# ce fichier. -DATELIER_SANITAIRE=adresse compile avec AddressSanitizer et UBSan ; =temps-reel avec
# RealtimeSanitizer (il faut le clang de LLVM, celui d'Apple ne l'a pas).

cmake_minimum_required(VERSION 3.24)

# Le macOS visé : celui que demande Electron (LSMinimumSystemVersion de son Info.plist), pour que
# l'app et ses deux programmes disent la même version. Sans cela, le binaire prend celle de la machine
# qui compile, et le DMG ne se lancerait que sur le macOS le plus récent. À poser avant project().
# FORCE quand il est vide : un dossier de compilation déjà configuré en a gardé un vide dans son cache.
if(NOT CMAKE_OSX_DEPLOYMENT_TARGET)
    set(CMAKE_OSX_DEPLOYMENT_TARGET "13.0" CACHE STRING "Le plus ancien macOS visé" FORCE)
endif()

project(atelier_moteur VERSION 0.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
# Les programmes partent dans le paquet de l'app : aucun chemin de la machine n'y reste, ni dans
# __FILE__, ni dans les informations de mise au point, ni dans les constantes ATELIER_… des essais.
get_filename_component(DEPOT ${CMAKE_CURRENT_SOURCE_DIR}/../.. ABSOLUTE)
# Le dossier de compilation après le dépôt : le dernier qui correspond l'emporte.
add_compile_options(-ffile-prefix-map=${DEPOT}=. -ffile-prefix-map=${CMAKE_BINARY_DIR}=.)
# Les chemins des fichiers objets que l'éditeur de liens note dans le binaire : sans le dossier de compilation.
add_link_options(-Wl,-oso_prefix,${CMAKE_BINARY_DIR}/)
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE RelWithDebInfo)
endif()

set(ATELIER_SANITAIRE "aucun" CACHE STRING "aucun, adresse ou temps-reel")

# Le code fabriqué depuis les contrats : refait dès qu'un contrat change.
set(CONTRATS ${CMAKE_CURRENT_SOURCE_DIR}/../contrats)
set(GEN ${CMAKE_CURRENT_SOURCE_DIR}/gen)
file(GLOB_RECURSE FICHIERS_CONTRATS CONFIGURE_DEPENDS ${CONTRATS}/*.json)
set(FABRIQUES ${GEN}/registre_gen.cpp ${GEN}/registre_gen.h ${GEN}/protocole_gen.cpp ${GEN}/protocole_gen.h
              ${GEN}/vecteurs_gen.cpp ${GEN}/vecteurs_gen.h)
find_package(Python3 REQUIRED COMPONENTS Interpreter)
add_custom_command(
    OUTPUT ${FABRIQUES}
    COMMAND ${Python3_EXECUTABLE} ${CONTRATS}/generer.py
    DEPENDS ${CONTRATS}/generer.py ${FICHIERS_CONTRATS}
    COMMENT "Les contrats : le C++ et le TypeScript fabriqués"
    VERBATIM)

# Les vérificateurs, pour le moteur comme pour le cœur de la DS.
add_library(atelier-sanitaire INTERFACE)
if(ATELIER_SANITAIRE STREQUAL "adresse")
    target_compile_options(atelier-sanitaire INTERFACE -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer)
    target_link_options(atelier-sanitaire INTERFACE -fsanitize=address,undefined)
elseif(ATELIER_SANITAIRE STREQUAL "temps-reel")
    # Le C++ seulement : le C de la DS peut venir d'un autre clang, et rien de lui ne va dans le rappel
    # du son. Ce qu'il appellerait d'interdit (une allocation, un verrou) se verrait quand même.
    target_compile_options(atelier-sanitaire INTERFACE $<$<COMPILE_LANGUAGE:CXX>:-fsanitize=realtime> -fno-omit-frame-pointer)
    target_link_options(atelier-sanitaire INTERFACE -fsanitize=realtime)
elseif(NOT ATELIER_SANITAIRE STREQUAL "aucun")
    message(FATAL_ERROR "ATELIER_SANITAIRE : aucun, adresse ou temps-reel")
endif()

# Avertissements en erreurs ; -Wfunction-effects vérifie ce qui porte [[clang::nonblocking]].
add_library(atelier-options INTERFACE)
target_compile_options(atelier-options INTERFACE
    -Wall -Wextra -Wpedantic -Wshadow -Wconversion -Wno-sign-conversion -Wfunction-effects -Werror)
# La bibliothèque standard sans ses inclusions de courtoisie : chaque fichier inclut lui-même ce qu'il
# nomme (<algorithm> pour std::fill, <cstring> pour std::memcpy…). Un clang plus récent en inclut
# moins : sans cela, un fichier qui compile ici casse ailleurs (la CI prend le dernier LLVM de Homebrew).
target_compile_definitions(atelier-options INTERFACE _LIBCPP_REMOVE_TRANSITIVE_INCLUDES)
target_link_libraries(atelier-options INTERFACE atelier-sanitaire)

# Le cœur de la DS, tel quel : le synthé, le séquenceur, la batterie et les projets (pas le réseau :
# rtpmidi.c, ensemble.c et envoi.c ne servent à rien ici). La recette d'essais/Makefile, moins
# ESSAI_HOTE (les espions des essais de la DS). NB_VOIX_MAX=32 : les 32 voix, les oscillateurs fins et les
# nuages de grains de l'iPhone ; SAMPLES : les sons du Lab, comme toutes les versions de la DS. Ils changent
# la taille de ses structures : tout ce qui lit ses en-têtes les reçoit.
set(DS_COEUR ${CMAKE_CURRENT_SOURCE_DIR}/../../source/coeur)
set(SOURCES_COEUR ${DS_COEUR}/synthe.c ${DS_COEUR}/rendu.itcm.arm.c ${DS_COEUR}/accords.c ${DS_COEUR}/projet.c
                  ${DS_COEUR}/sequenceur.c ${DS_COEUR}/batterie.arm.c ${DS_COEUR}/grain.c ${DS_COEUR}/fichier_son.c ${DS_COEUR}/colis.c)
add_library(coeur-ds STATIC ${SOURCES_COEUR})
set_target_properties(coeur-ds PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_compile_definitions(coeur-ds PUBLIC NB_VOIX_MAX=32 SAMPLES)
target_include_directories(coeur-ds SYSTEM INTERFACE ${DS_COEUR})
# -fno-common : une variable du cœur est à qui le contient. Sans cela, le moteur embarqué partagerait en silence les siennes
# avec un autre cœur du même programme (atelier-embarque, plus bas).
target_compile_options(coeur-ds PRIVATE -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations -fno-common)
target_link_libraries(coeur-ds PRIVATE atelier-sanitaire)

# Les interfaces VST3 (tiers/vst3/), telles que Steinberg les donne : leurs en-têtes et deux fichiers, sans nos avertissements.
set(TIERS_VST3 ${CMAKE_CURRENT_SOURCE_DIR}/tiers/vst3)
add_library(vst3 STATIC ${TIERS_VST3}/pluginterfaces/base/funknown.cpp ${TIERS_VST3}/pluginterfaces/base/coreiids.cpp)
target_include_directories(vst3 SYSTEM PUBLIC ${TIERS_VST3})
target_compile_options(vst3 PRIVATE -w)
target_link_libraries(vst3 PRIVATE atelier-sanitaire)

# Les .mm (la fenêtre d'un plugin, S222) sont du C++ qui parle à Cocoa : le même compilateur, les mêmes options, et ARC.
file(GLOB_RECURSE SOURCES CONFIGURE_DEPENDS src/*.cpp src/*.mm)
file(GLOB_RECURSE COCOA CONFIGURE_DEPENDS src/*.mm)
set_source_files_properties(${COCOA} PROPERTIES COMPILE_OPTIONS -fobjc-arc)
list(REMOVE_ITEM SOURCES ${CMAKE_CURRENT_SOURCE_DIR}/src/principal.cpp)
# Le moteur embarqué (S400) : tout le moteur, moins ce qu'une app de téléphone n'a pas ou ne fait pas (les plugins, un autre
# programme à lancer, les commandes et les outils de la sonothèque), plus src/embarque/.
set(PAS_EMBARQUE "/src/(plugins/|impression/imprimer\\.cpp|lien/export\\.cpp|materiel/midi_essai\\.cpp|outils/(carte|commandes|fabriquer_sons|futs|huit|intensites|mesurer_son|midi|patch_proche|son_du_lab|sons|vers_ds)\\.cpp|outils/morceaux\\.mm)")
set(EMBARQUE ${SOURCES})
list(FILTER EMBARQUE INCLUDE REGEX "/src/embarque/")
list(REMOVE_ITEM SOURCES ${EMBARQUE})
if(IOS)
    # Là, il n'y a que lui, et Core Audio n'y a pas de cartes (AudioHardware).
    list(FILTER SOURCES EXCLUDE REGEX "${PAS_EMBARQUE}|/src/materiel/(sortie|entree)_coreaudio")
else()
    list(FILTER SOURCES EXCLUDE REGEX "/src/materiel/sortie_ios")
endif()
# Une bibliothèque d'objets, pas une archive : un module du son s'inscrit par une variable de son
# fichier (noyau/modules.h), et l'éditeur de liens jetterait d'une archive un fichier que rien n'appelle.
add_library(atelier OBJECT ${SOURCES} ${GEN}/registre_gen.cpp ${GEN}/protocole_gen.cpp)
target_include_directories(atelier PUBLIC src ${GEN})
if(IOS)
    set(SYSTEME "-framework AudioToolbox" "-framework AVFAudio" "-framework CoreFoundation" "-framework Foundation" "-framework Accelerate" "-framework CoreMIDI")
    target_link_libraries(atelier PUBLIC atelier-options coeur-ds)
else()
    set(SYSTEME "-framework AudioToolbox" "-framework CoreAudio" "-framework CoreFoundation" "-framework Accelerate" "-framework CoreMIDI")
    target_link_libraries(atelier PUBLIC atelier-options coeur-ds vst3 ${SYSTEME} "-framework AppKit")
endif()

# La bibliothèque : un seul objet, d'où rien ne dépasse que « atelier_… » (atelier_embarque.h). Ainsi l'éditeur de liens de
# l'app la prend toute ou pas du tout, et ne peut pas y jeter un module du son qui s'inscrit seul ; et elle peut vivre à côté
# d'un autre moteur, ou d'un autre cœur de la DS, sans que leurs noms se confondent (atelier-essais le fait).
# Ce que joue le banc d'un téléphone (src/embarque/banc.h) : la démo et quelques sons, dans le programme.
set(DONNEES ${CMAKE_CURRENT_BINARY_DIR}/donnees_du_banc.cpp)
file(GLOB_RECURSE FICHIERS_SONS CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/../sons/*.json)
add_custom_command(
    OUTPUT ${DONNEES}
    COMMAND ${Python3_EXECUTABLE} ${CMAKE_CURRENT_SOURCE_DIR}/src/embarque/donnees.py ${CMAKE_CURRENT_SOURCE_DIR}/.. ${DONNEES}
    DEPENDS src/embarque/donnees.py src/embarque/morceaux.cpp ${CONTRATS}/vecteurs/import/demo.sds ${FICHIERS_SONS}
    COMMENT "Les sons du banc"
    VERBATIM)
add_library(atelier-embarque-objets OBJECT ${EMBARQUE} ${DONNEES})
target_include_directories(atelier-embarque-objets PRIVATE src ${GEN})
target_link_libraries(atelier-embarque-objets PRIVATE atelier-options)
target_compile_definitions(atelier-embarque-objets PRIVATE $<TARGET_PROPERTY:coeur-ds,INTERFACE_COMPILE_DEFINITIONS>)
target_include_directories(atelier-embarque-objets SYSTEM PRIVATE ${DS_COEUR})
add_dependencies(atelier-embarque-objets atelier)
set(UN_SEUL ${CMAKE_CURRENT_BINARY_DIR}/atelier-embarque.o)
add_custom_command(
    OUTPUT ${UN_SEUL}
    COMMAND ld -r -S -arch arm64 -exported_symbol _atelier_* -o ${UN_SEUL}
            "$<FILTER:$<TARGET_OBJECTS:atelier>,EXCLUDE,${PAS_EMBARQUE}>" $<TARGET_OBJECTS:atelier-embarque-objets> $<TARGET_OBJECTS:coeur-ds>
    # Un nom de plus serait un nom de trop : l'éditeur de liens de l'app le confondrait en silence avec un autre. (Celui
    # d'AddressSanitizer est à tout le programme.)
    COMMAND sh -c "! nm -gU $1 | grep -v -e ' _atelier_' -e _asan_" verifier ${UN_SEUL}
    DEPENDS atelier atelier-embarque-objets coeur-ds $<TARGET_OBJECTS:atelier> $<TARGET_OBJECTS:atelier-embarque-objets> $<TARGET_OBJECTS:coeur-ds>
    COMMAND_EXPAND_LISTS VERBATIM
    COMMENT "Le moteur embarqué, en un seul objet")
set_source_files_properties(${UN_SEUL} PROPERTIES EXTERNAL_OBJECT TRUE GENERATED TRUE)
add_library(atelier-embarque STATIC ${UN_SEUL})
set_target_properties(atelier-embarque PROPERTIES LINKER_LANGUAGE CXX)
target_link_libraries(atelier-embarque INTERFACE ${SYSTEME})
target_include_directories(atelier-embarque INTERFACE src/embarque)

if(IOS)
    # De quoi prouver qu'elle se lie, comme une app la lierait : du C, et les bibliothèques du système.
    add_executable(embarque-lien essais/embarque/lien.c)
    set_target_properties(embarque-lien PROPERTIES MACOSX_BUNDLE FALSE LINKER_LANGUAGE CXX)
    target_link_libraries(embarque-lien PRIVATE atelier-embarque)
    # Le moteur dans un vrai iOS, sans app : à lancer dans le simulateur (essais/embarque/LISEZMOI.md).
    add_executable(embarque-temoin essais/embarque/temoin.mm ${GEN}/protocole_gen.cpp ${GEN}/registre_gen.cpp)
    set_source_files_properties(essais/embarque/temoin.mm PROPERTIES COMPILE_OPTIONS -fobjc-arc)
    set_target_properties(embarque-temoin PROPERTIES MACOSX_BUNDLE FALSE)
    target_include_directories(embarque-temoin PRIVATE ${GEN})
    target_link_libraries(embarque-temoin PRIVATE atelier-embarque)
    return()
endif()

add_executable(atelier-moteur src/principal.cpp)
target_link_libraries(atelier-moteur PRIVATE atelier)

# Le témoin : le cœur seul, compilé comme les essais de la DS (-O1, ESSAI_HOTE), sans rien du moteur.
# Les essais comparent la console à ce qu'il rend, échantillon pour échantillon.
add_executable(coeur-temoin essais/temoin/coeur_temoin.c ${SOURCES_COEUR})
set_target_properties(coeur-temoin PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_compile_definitions(coeur-temoin PRIVATE NB_VOIX_MAX=32 SAMPLES ESSAI_HOTE)
target_include_directories(coeur-temoin PRIVATE ${DS_COEUR})
target_compile_options(coeur-temoin PRIVATE -O1 -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations)

# L'aperçu d'Importer (S28) : l'interface que porte la DS (pieuvre/) sur la fausse DS de ses essais, tels quels, et le cœur
# recompilé comme pour une DS (pas de NB_VOIX_MAX). ESSAI_HOTE : la place des onglets, que dit ui.c à ses
# essais. Ses écrans sur le Mac sont ceux de ses essais (ecran_hote.c), à la place de la mémoire vidéo (ecrans.c). L'app le
# lance à côté d'atelier-moteur.
set(DS_RACINE ${CMAKE_CURRENT_SOURCE_DIR}/../..)
file(GLOB SOURCES_PIEUVRE CONFIGURE_DEPENDS ${DS_RACINE}/pieuvre/source/*/*.c)
list(FILTER SOURCES_PIEUVRE EXCLUDE REGEX "/trait/ecrans\\.c$")
add_executable(atelier-apercu src/outils/apercu.c ${SOURCES_COEUR}
    ${DS_COEUR}/rtpmidi.c ${DS_COEUR}/ensemble.c ${DS_COEUR}/envoi.c ${DS_COEUR}/colis.c ${DS_COEUR}/wav.c
    ${SOURCES_PIEUVRE} ${DS_RACINE}/pieuvre/essais/ecran_hote.c
    ${DS_RACINE}/source/ds/samples.c ${DS_RACINE}/source/ds/rendu_projet.c
    ${DS_RACINE}/source/ds/vers_atelier.c ${DS_RACINE}/source/ds/images.c
    ${DS_RACINE}/essais/faux_ds.c ${DS_RACINE}/essais/png.c)
set_target_properties(atelier-apercu PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_compile_definitions(atelier-apercu PRIVATE ESSAI_HOTE SAMPLES)
target_include_directories(atelier-apercu PRIVATE ${DS_RACINE}/essais/hote)
target_compile_options(atelier-apercu PRIVATE -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations
    -Wno-misleading-indentation -Wno-missing-field-initializers -fno-common)
# Ses sources sont hors de ce dossier : le nom de leurs objets porte leur chemin entier, et le binaire
# le note. Sans la table de mise au point, rien ne reste.
target_link_options(atelier-apercu PRIVATE -Wl,-S)
# Pas de RealtimeSanitizer : rien ici n'est du fil du son, et le clang d'Apple, qui compile ce C, ne l'a pas.
if(ATELIER_SANITAIRE STREQUAL "adresse")
    target_link_libraries(atelier-apercu PRIVATE atelier-sanitaire)
endif()

# Les calculs de TakoTakt Lab (S752) : cordes, voix, nappes, bandes. Son code tel quel (labo/source, sans sa DS ni son
# interface), le cœur compilé pour lui : un programme à part, que l'app lance. Optimisé comme le Lab de l'iPhone
# (mac/iphone/lab/Makefile), pour les mêmes octets.
file(GLOB SOURCES_LAB CONFIGURE_DEPENDS ${DS_RACINE}/labo/source/modele/*.c ${DS_RACINE}/labo/source/moteur/*.c)
add_executable(atelier-lab src/outils/lab.c src/outils/lab_geste.c ${SOURCES_LAB} ${SOURCES_COEUR} ${DS_COEUR}/wav.c)
set_target_properties(atelier-lab PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_compile_definitions(atelier-lab PRIVATE LABO SAMPLES NB_VOIX_MAX=32)
target_include_directories(atelier-lab PRIVATE ${DS_RACINE}/labo/source ${DS_RACINE}/source ${DS_COEUR} ${DS_RACINE}/essais/hote)
target_compile_options(atelier-lab PRIVATE -O2 -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations -fno-common)
target_link_options(atelier-lab PRIVATE -Wl,-S)
if(ATELIER_SANITAIRE STREQUAL "adresse")
    target_link_libraries(atelier-lab PRIVATE atelier-sanitaire)
endif()

# La fausse DS qui envoie un morceau par le Wi-Fi (« colis ds », essais/colis.c) : pour les essais de l'app, jamais embarquée.
add_executable(atelier-fausse-ds ${DS_RACINE}/essais/colis.c ${SOURCES_COEUR})
set_target_properties(atelier-fausse-ds PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_compile_definitions(atelier-fausse-ds PRIVATE ESSAI_HOTE SAMPLES)
target_compile_options(atelier-fausse-ds PRIVATE -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations)
target_link_options(atelier-fausse-ds PRIVATE -Wl,-S)
# Et celle qui attend un morceau du Mac (« recevoir ds », essais/recevoir.c) : ce que la DS en fait, sa carte dans un dossier.
add_executable(atelier-ds-qui-attend ${DS_RACINE}/essais/recevoir.c ${SOURCES_COEUR})
set_target_properties(atelier-ds-qui-attend PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
target_include_directories(atelier-ds-qui-attend PRIVATE ${DS_RACINE}/essais/hote)
target_compile_definitions(atelier-ds-qui-attend PRIVATE ESSAI_HOTE SAMPLES)
target_compile_options(atelier-ds-qui-attend PRIVATE -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations)
target_link_options(atelier-ds-qui-attend PRIVATE -Wl,-S)

# Le plugin d'essai (S203), seul plugin que chargent les essais : de vrais paquets .vst3, sous build/. Un même fichier, une
# façon de se tenir par paquet. Sans les vérificateurs : le code d'un plugin n'est jamais le nôtre.
# Le premier a une vue (S222), en Objective-C++ ; les autres ne vont jamais jusque-là.
set(PLUGIN_D_ESSAI essai)
function(plugin_d_essai cible dossier nom)
    add_library(${cible} MODULE essais/plugins/vst3/${PLUGIN_D_ESSAI}.cpp ${TIERS_VST3}/pluginterfaces/base/funknown.cpp
                                ${TIERS_VST3}/pluginterfaces/base/coreiids.cpp)
    target_include_directories(${cible} SYSTEM PRIVATE ${TIERS_VST3})
    target_compile_definitions(${cible} PRIVATE ${ARGN})
    target_compile_options(${cible} PRIVATE -Wall -Wextra -fvisibility=hidden)
    target_link_libraries(${cible} PRIVATE "-framework CoreFoundation")
    set_target_properties(${cible} PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION vst3 OUTPUT_NAME ${nom}
        LIBRARY_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/plugins/${dossier}
        MACOSX_BUNDLE_GUI_IDENTIFIER takotakt.essai.${nom} MACOSX_BUNDLE_BUNDLE_NAME ${nom} MACOSX_BUNDLE_BUNDLE_VERSION 1.2.3)
    list(APPEND PLUGINS_D_ESSAI ${cible})
    set(PLUGINS_D_ESSAI ${PLUGINS_D_ESSAI} PARENT_SCOPE)
endfunction()
plugin_d_essai(plugin-essai essai Essai ESSAI_VUE)
set_source_files_properties(essais/plugins/vst3/vue.mm PROPERTIES COMPILE_OPTIONS -fobjc-arc)
target_sources(plugin-essai PRIVATE essais/plugins/vst3/vue.mm)
target_link_libraries(plugin-essai PRIVATE "-framework AppKit")
plugin_d_essai(plugin-plante casses Plante ESSAI_PLANTE)
plugin_d_essai(plugin-refuse casses Refuse ESSAI_REFUSE)
plugin_d_essai(plugin-muet muet Muet ESSAI_MUET)
# Celui qui a trois mille boutons (S640).
set(PLUGIN_D_ESSAI boutons)
plugin_d_essai(plugin-boutons boutons Boutons ESSAI_BOUTONS)
# Le synthé (S641).
set(PLUGIN_D_ESSAI synthe)
plugin_d_essai(plugin-synthe synthes Synthe ESSAI_SYNTHE)

file(GLOB_RECURSE ESSAIS CONFIGURE_DEPENDS essais/*.cpp essais/*.mm)
list(FILTER ESSAIS EXCLUDE REGEX "/essais/(plugins/vst3/|embarque/temoin)")
file(GLOB_RECURSE ESSAIS_COCOA CONFIGURE_DEPENDS essais/*.mm)
set_source_files_properties(${ESSAIS_COCOA} PROPERTIES COMPILE_OPTIONS -fobjc-arc)
# Les morceaux du banc sont aussi ceux des mesures du Mac (essais/mesures/morceau.h).
add_executable(atelier-essais ${ESSAIS} ${GEN}/vecteurs_gen.cpp src/embarque/morceaux.cpp ${DONNEES})
target_include_directories(atelier-essais PRIVATE essais)
target_compile_definitions(atelier-essais PRIVATE
    ATELIER_DS_COEUR="${DS_COEUR}" ATELIER_VECTEURS="${CONTRATS}/vecteurs"
    ATELIER_FUZZ_TROUVES="${CMAKE_CURRENT_SOURCE_DIR}/essais/fuzz/trouves")
target_link_libraries(atelier-essais PRIVATE atelier atelier-embarque)
add_dependencies(atelier-essais atelier-moteur coeur-temoin atelier-apercu ${PLUGINS_D_ESSAI})

# Le fuzz (S44) : -DATELIER_FUZZ=ON, avec le clang de LLVM pour le C et le C++ (celui d'Apple n'a pas libFuzzer). Rien de
# tout cela n'est dans la construction ordinaire. essais/fuzz/lancer.py compile et lance.
option(ATELIER_FUZZ "atelier-fuzz et atelier-fuzz-apercu" OFF)
if(ATELIER_FUZZ)
    # La bibliothèque standard vérifie aussi ses indices : AddressSanitizer ne voit pas qu'on sort d'un tableau pour
    # entrer dans son voisin, dans la même structure.
    set(SURVEILLANCE -fsanitize=address,undefined,float-cast-overflow -fno-sanitize-recover=all -fno-omit-frame-pointer)
    # Sous libFuzzer, strcmp n'est plus un calcul du compilateur : -Wfunction-effects n'y reconnaît plus rien. Il a déjà
    # jugé la construction ordinaire.
    target_compile_options(atelier-sanitaire INTERFACE ${SURVEILLANCE} -fsanitize=fuzzer-no-link $<$<COMPILE_LANGUAGE:CXX>:-Wno-function-effects>)
    # Ces deux-là cherchent un réglage dans des listes, des dizaines de milliers de fois par moteur construit : les suivre
    # branche par branche prendrait les quatre cinquièmes du temps. La mémoire y reste surveillée.
    set_source_files_properties(src/noyau/ports.cpp ${GEN}/registre_gen.cpp PROPERTIES
        COMPILE_OPTIONS "-fno-sanitize-coverage=inline-8bit-counters,indirect-calls,trace-cmp,pc-table,stack-depth")
    target_compile_definitions(atelier-sanitaire INTERFACE $<$<COMPILE_LANGUAGE:CXX>:_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_EXTENSIVE>)
    target_link_options(atelier-sanitaire INTERFACE ${SURVEILLANCE})
    add_executable(atelier-fuzz essais/fuzz/cibles.cpp essais/fuzz/messages.cpp essais/fuzz/libfuzzer.cpp essais/fuzz/hors_essai.cpp)
    target_include_directories(atelier-fuzz PRIVATE essais)
    target_compile_definitions(atelier-fuzz PRIVATE ATELIER_FUZZ)
    target_link_libraries(atelier-fuzz PRIVATE atelier)
    target_link_options(atelier-fuzz PRIVATE -fsanitize=fuzzer)
    # L'aperçu, tel quel, sur un .sds à la fois : le même code, compilé de la même façon.
    get_target_property(SOURCES_APERCU atelier-apercu SOURCES)
    list(REMOVE_ITEM SOURCES_APERCU src/outils/apercu.c)
    add_executable(atelier-fuzz-apercu essais/fuzz/apercu.c ${SOURCES_APERCU})
    set_target_properties(atelier-fuzz-apercu PROPERTIES C_STANDARD 11 C_EXTENSIONS ON)
    target_compile_definitions(atelier-fuzz-apercu PRIVATE ESSAI_HOTE SAMPLES)
    target_include_directories(atelier-fuzz-apercu PRIVATE ${DS_RACINE}/essais/hote)
    target_link_libraries(atelier-fuzz-apercu PRIVATE atelier-sanitaire)
    target_link_options(atelier-fuzz-apercu PRIVATE -fsanitize=fuzzer)
endif()
