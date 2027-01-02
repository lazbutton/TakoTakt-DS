#!/usr/bin/env python3
"""Fabrique fiches.js (ce que montre la page de suivi) depuis le plan, qui fait foi : mac/PLAN-COMPOSER.md.

    python3 outils/suivi_composer/fabriquer.py            l'écrit, et vérifie le plan
    python3 outils/suivi_composer/fabriquer.py --voir     le montre en un tableau, sans rien écrire

Le plan se lit ainsi : un groupe est un titre « ## Groupe N · … » suivi d'une phrase ; une fiche, un titre
« ### S800 · Son nom · Opus 5.6 `high` · L » puis ses lignes « - **Attend** : », « - **En un mot** : »,
« - **Écrit dans** : », « - **Tes choix** : » (s'il y en a), « - **Fini quand** : ». « S802 (son contrat) » : il suffit que son
contrat soit réuni. Ce qui manque, un numéro attendu qui n'existe pas, une boucle, un dossier que deux fiches du même moment
écrivent, un choix de l'utilisateur oublié ou fait deux fois : il le dit, et n'écrit rien.
"""
import json
import pathlib
import re
import sys

ICI = pathlib.Path(__file__).resolve().parent
PLAN = ICI.parent.parent / "mac" / "PLAN-COMPOSER.md"
TITRE = re.compile(r"^### (S\d{3}) · (.+?) · (\S+ [\d.]+) `(\w+)` · ([SML])$")
CHAMP = re.compile(r"^- \*\*(Attend|En un mot|Écrit dans|Tes choix|Fini quand)\*\* : (.+)$")
NOMS = {"Attend": "apres", "En un mot": "quoi", "Écrit dans": "fichiers", "Tes choix": "choix", "Fini quand": "fini"}


def clair(t):
    return re.sub(r"\*\*(.+?)\*\*", r"\1", t).replace("`", "").strip()


def lire():
    groupes, fiches, fiche, attend_le_mot = [], [], None, False
    for ligne in PLAN.read_text(encoding="utf-8").splitlines():
        if m := re.match(r"^## Groupe (\d) · (.+)$", ligne):
            groupes.append({"id": f"g{m[1]}", "titre": m[2], "mot": ""})
            fiche, attend_le_mot = None, True
        elif ligne.startswith("## "):
            fiche, attend_le_mot = None, False
        elif attend_le_mot and ligne.strip():
            groupes[-1]["mot"], attend_le_mot = clair(ligne), False
        elif m := TITRE.match(ligne):
            fiche = {"n": m[1], "titre": m[2], "modele": m[3], "effort": m[4], "taille": m[5], "groupe": groupes[-1]["id"]}
            fiches.append(fiche)
        elif ligne.startswith("### S"):
            sys.exit(f"titre de fiche illisible : {ligne}")
        elif fiche is not None and (m := CHAMP.match(ligne)):
            if m[1] == "Attend":
                fiche["contrats"] = re.findall(r"(S\d{3}) \(son contrat\)", m[2])
                fiche["apres"] = [n for n in re.findall(r"S\d{3}", m[2]) if n not in fiche["contrats"]]
            elif m[1] == "Tes choix":
                fiche["choix"] = re.findall(r"`([a-z]+-[a-z]+)`", m[2])
            else:
                fiche[NOMS[m[1]]] = clair(m[2])
            if m[1] == "Écrit dans":
                fiche["dossiers"] = re.findall(r"`([^`]+)`", m[2])
    for f in fiches:
        f["ordre"] = (
            f"Fais la fiche {f['n']} de mac/PLAN-COMPOSER.md ({f['titre']}). Lis d'abord « Pour chaque session » de ce plan, "
            f"puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche "
            f"claude/elated-lederberg-0ae7d9."
        )
    return groupes, fiches


def choisis():
    """Les identifiants cochés par l'utilisateur : le bloc de « Ce que tu as choisi »."""
    texte = PLAN.read_text(encoding="utf-8")
    bloc = re.search(r"^## Ce que tu as choisi$.*?^```\n(.*?)^```$", texte, re.S | re.M)
    return bloc[1].split() if bloc else []


def plaintes(fiches):
    dits = []
    faits = [c for f in fiches for c in f.get("choix", [])]
    for c in choisis():
        if faits.count(c) != 1:
            dits.append(f"le choix {c} est dans {faits.count(c)} fiche(s)")
    dits += [f"{c} n'est pas parmi les choix" for c in faits if c not in choisis()]
    tous = {f["n"]: f for f in fiches}
    for f in fiches:
        for c in ("apres", "quoi", "fichiers", "fini"):
            if c not in f:
                dits.append(f"{f['n']} n'a pas sa ligne « {c} »")
        for n in f.get("apres", []) + f.get("contrats", []):
            if n not in tous:
                dits.append(f"{f['n']} attend {n}, qui n'existe pas")

    def avant(n, vus=(), aussi_contrats=False):
        if n in vus:
            return {"boucle"}
        d = set()
        for x in tous[n].get("apres", []) + (tous[n].get("contrats", []) if aussi_contrats else []):
            if x in tous:
                d |= {x} | avant(x, vus + (n,), aussi_contrats)
        return d

    for f in fiches:
        if "boucle" in avant(f["n"], aussi_contrats=True):
            dits.append(f"{f['n']} s'attend elle-même")
    # deux fiches qui peuvent tourner en même temps n'écrivent jamais au même endroit
    for i, a in enumerate(fiches):
        for b in fiches[i + 1 :]:
            if a["n"] in avant(b["n"]) or b["n"] in avant(a["n"]):
                continue
            for x in a.get("dossiers", []):
                for y in b.get("dossiers", []):
                    memes = x == y or (x.endswith("/") and y.startswith(x)) or (y.endswith("/") and x.startswith(y))
                    if memes:
                        dits.append(f"{a['n']} et {b['n']} écrivent toutes deux dans {x if len(x) >= len(y) else y}")
    return dits


def main():
    groupes, fiches = lire()
    dits = plaintes(fiches)
    if "--voir" in sys.argv:
        for f in fiches:
            print(f"{f['groupe']} {f['n']} {f['taille']} {f['modele']:10} {f['effort']:6} {f['titre'][:44]:44} attend {', '.join(f.get('apres', []) + [c + '*' for c in f.get('contrats', [])]) or 'rien'}")
    if dits:
        sys.exit("\n".join(dits))
    if "--voir" not in sys.argv:
        for f in fiches:
            f.pop("dossiers", None)
        corps = "// Fabriqué par fabriquer.py depuis mac/PLAN-COMPOSER.md : ne pas modifier à la main.\n"
        corps += "const GROUPES = " + json.dumps(groupes, ensure_ascii=False, indent=1) + ";\n"
        corps += "const FICHES = " + json.dumps(fiches, ensure_ascii=False, indent=1) + ";\n"
        (ICI / "fiches.js").write_text(corps, encoding="utf-8")
    print(f"{len(choisis())} choix, chacun dans une fiche · {len(fiches)} fiches, {len(groupes)} groupes, aucun dossier partagé entre deux fiches du même moment")


if __name__ == "__main__":
    main()
