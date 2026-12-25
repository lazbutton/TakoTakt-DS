# TakoTakt DS sur l'iPad mini : les souches des bibliothèques d'iOS 9.
#
#   python3 souches.py souches.txt <dossier>
#
# Écrit dans <dossier>, rangé comme un SDK, une souche (.tbd) par bibliothèque
# de souches.txt : son chemin sur l'iPad, et les symboles que l'app y prend,
# pour armv7. L'éditeur de liens s'en contente : il n'a besoin que de savoir
# où chaque symbole se trouvera sur l'iPad.

import os
import sys


def lire(chemin):
    """Les bibliothèques de la liste, dans l'ordre : (chemin sur l'iPad, symboles, classes)."""
    bibliotheques = []
    with open(chemin) as f:
        for numero, ligne in enumerate(f, 1):
            ligne = ligne.split("#")[0].rstrip()
            if not ligne:
                continue
            if ligne.startswith("/"):
                bibliotheques.append((ligne, [], []))
                continue
            if not ligne[0].isspace() or not bibliotheques:
                sys.exit(f"{chemin}:{numero}: ni une bibliothèque, ni un symbole d'une bibliothèque")
            for mot in ligne.split():
                (bibliotheques[-1][2] if mot.startswith("@") else bibliotheques[-1][1]).append(mot.lstrip("@"))
    return bibliotheques


def souche(installee, symboles, classes):
    lignes = [
        "--- !tapi-tbd",
        "tbd-version:     4",
        "targets:         [ armv7-ios ]",
        f"install-name:    '{installee}'",
        "exports:",
        "  - targets:         [ armv7-ios ]",
    ]
    if symboles:
        lignes.append("    symbols:         [ " + ", ".join(f"'{s}'" for s in sorted(set(symboles))) + " ]")
    if classes:
        lignes.append("    objc-classes:    [ " + ", ".join(f"'{c}'" for c in sorted(set(classes))) + " ]")
    return "\n".join(lignes + ["...", ""])


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__ or "python3 souches.py souches.txt <dossier>")
    liste, dossier = sys.argv[1], sys.argv[2]
    vus = set()
    for installee, symboles, classes in lire(liste):
        double = vus & set(symboles)
        if double:
            sys.exit(f"{liste}: dans deux bibliothèques : {' '.join(sorted(double))}")
        vus |= set(symboles)
        # /usr/lib/libSystem.B.dylib → usr/lib/libSystem.B.tbd ; un cadre → …/UIKit.framework/UIKit.tbd
        relatif = installee.lstrip("/")
        if relatif.endswith(".dylib"):
            relatif = relatif[: -len(".dylib")]
        chemin = os.path.join(dossier, relatif + ".tbd")
        os.makedirs(os.path.dirname(chemin), exist_ok=True)
        with open(chemin, "w") as f:
            f.write(souche(installee, symboles, classes))
        # -lSystem et -lobjc cherchent le nom sans version.
        nom = os.path.basename(relatif)
        if nom.startswith("lib") and nom.count(".") == 1:
            court = os.path.join(os.path.dirname(chemin), nom.split(".")[0] + ".tbd")
            if os.path.lexists(court):
                os.remove(court)
            os.symlink(os.path.basename(chemin), court)


main()
