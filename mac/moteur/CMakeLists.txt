# TakoTakt Atelier : le moteur sonore. Se lance par « make -C mac moteur » (ou essais).
#
#   atelier-moteur   le moteur : il attend l'app sur sa prise
#   atelier-essais   ses essais, sans dépendance (essais/essai.h)
#
# Les sources se trouvent seules : un fichier ajouté sous src/ ou essais/ se compile sans toucher à
# ce fichier. -DATELIER_SANITAIRE=adresse compile avec AddressSanitizer et UBSan ; =temps-reel avec
# RealtimeSanitizer (il faut le clang de LLVM, celui d'Apple ne l'a pas).

cmake_minimum_required(VERSION 3.24)
project(atelier_moteur VERSION 0.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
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

# Avertissements en erreurs ; -Wfunction-effects vérifie ce qui porte [[clang::nonblocking]].
add_library(atelier-options INTERFACE)
target_compile_options(atelier-options INTERFACE
    -Wall -Wextra -Wpedantic -Wshadow -Wconversion -Wno-sign-conversion -Wfunction-effects -Werror)
if(ATELIER_SANITAIRE STREQUAL "adresse")
    target_compile_options(atelier-options INTERFACE -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer)
    target_link_options(atelier-options INTERFACE -fsanitize=address,undefined)
elseif(ATELIER_SANITAIRE STREQUAL "temps-reel")
    target_compile_options(atelier-options INTERFACE -fsanitize=realtime -fno-omit-frame-pointer)
    target_link_options(atelier-options INTERFACE -fsanitize=realtime)
elseif(NOT ATELIER_SANITAIRE STREQUAL "aucun")
    message(FATAL_ERROR "ATELIER_SANITAIRE : aucun, adresse ou temps-reel")
endif()

file(GLOB_RECURSE SOURCES CONFIGURE_DEPENDS src/*.cpp)
list(REMOVE_ITEM SOURCES ${CMAKE_CURRENT_SOURCE_DIR}/src/principal.cpp)
add_library(atelier STATIC ${SOURCES} ${GEN}/registre_gen.cpp ${GEN}/protocole_gen.cpp)
target_include_directories(atelier PUBLIC src ${GEN})
target_link_libraries(atelier PUBLIC atelier-options)

add_executable(atelier-moteur src/principal.cpp)
target_link_libraries(atelier-moteur PRIVATE atelier)

file(GLOB_RECURSE ESSAIS CONFIGURE_DEPENDS essais/*.cpp)
add_executable(atelier-essais ${ESSAIS} ${GEN}/vecteurs_gen.cpp)
target_include_directories(atelier-essais PRIVATE essais)
target_link_libraries(atelier-essais PRIVATE atelier)
add_dependencies(atelier-essais atelier-moteur)
