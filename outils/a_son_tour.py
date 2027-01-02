#!/usr/bin/env python3
"""Chacun son tour : un seul travail lourd à la fois sur tout le Mac, dans l'ordre d'arrivée.

    python3 outils/a_son_tour.py S804 -- npx vitest run essais/app/bureau-grille.test.ts
    python3 outils/a_son_tour.py S802 --seul -- make -C mac moteur
    python3 outils/a_son_tour.py S804 --leger -- npx svelte-check
    python3 outils/a_son_tour.py --qui

Lourd : ouvrir l'app (un essai à fenêtre, une photo) : un cœur sur dix, 1,5 Go. Un à la fois.
Seul : compiler le moteur, l'essayer. Rien de lourd à côté, même quand il y a deux places.
Léger : les types (trois secondes, 800 Mo), les essais sans fenêtre. Trois à la fois.

« --en-retrait » : ce qui peut attendre (repasser les essais d'avant) ne prend un billet que quand personne d'autre n'attend.

« --places 2 » ouvre une seconde place aux essais à fenêtre : le pilote, sur un mot de l'utilisateur. « --places 1 » la
referme.

Ce n'est pas un verrou : qui s'arrête, ou meurt, rend sa place aussitôt. Personne n'attend plus de « patience » minutes
(soixante : à vingt, quand la file est longue, on perdait sa place juste avant son tour) : passé ce temps, rien n'est lancé et
le code rendu est 75. La session fait autre chose, et revient.

Pourquoi : le 1er janvier 2027, huit sessions qui compilaient ensemble ont fait redémarrer la machine (16 Go).
"""
import json
import os
import subprocess
import sys
import tempfile
import time

PLACES = {"lourd": 1, "leger": 3}
DOSSIER = os.path.join(tempfile.gettempdir(), "takotakt-a-son-tour")
TROP_TARD = 75


def vivant(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    return True


def places(sorte):
    """Combien travaillent à la fois ; pour le lourd, ce que le pilote a ouvert."""
    try:
        with open(os.path.join(DOSSIER, "places"), encoding="utf-8") as f:
            return int(f.read()) if sorte == "lourd" else PLACES[sorte]
    except (OSError, ValueError):
        return PLACES[sorte]


def la_file(sorte):
    """Les billets de cette sorte, du plus vieux au plus neuf ; ceux d'un processus mort s'en vont."""
    ici = os.path.join(DOSSIER, sorte)
    os.makedirs(ici, exist_ok=True)
    billets = []
    for nom in sorted(os.listdir(ici)):
        chemin = os.path.join(ici, nom)
        try:
            with open(chemin, encoding="utf-8") as f:
                b = json.load(f)
        except (OSError, ValueError):
            continue  # en train de s'écrire, ou déjà parti
        if vivant(b["pid"]):
            billets.append((chemin, b))
        else:
            oter(chemin)
    return billets


def oter(chemin):
    try:
        os.remove(chemin)
    except FileNotFoundError:
        pass


def ecrire(chemin, billet):
    provisoire = os.path.join(DOSSIER, f"{os.getpid()}.provisoire")
    with open(provisoire, "w", encoding="utf-8") as f:
        json.dump(billet, f, ensure_ascii=False)
    os.replace(provisoire, chemin)


def minutes(depuis):
    s = int(time.time() - depuis)
    return f"{s // 60} min {s % 60:02d} s" if s >= 60 else f"{s} s"


def qui():
    personne = True
    for sorte in PLACES:
        for i, (_, b) in enumerate(la_file(sorte)):
            personne = False
            etat = f"travaille depuis {minutes(b['commence'])}" if b.get("commence") else f"attend depuis {minutes(b['depuis'])}"
            print(f"{sorte:6} {i + 1}. {b['nom']} : {etat} · {b['quoi'][:90]}")
    if personne:
        print("personne")


def attendre_son_tour(chemin, sorte, nom, patience):
    dit = None
    fin = time.time() + patience * 60
    while True:
        file = la_file(sorte)
        rang = next((i for i, (c, _) in enumerate(file) if c == chemin), None)
        if rang is None:  # quelqu'un a vidé le dossier : reprendre un billet en bout de file serait injuste, on y va
            return True
        devant = [b for _, b in file[:rang]]
        moi = file[rang][1]
        if not devant or (rang < places(sorte) and not moi.get("seul") and not any(b.get("seul") for b in devant)):
            return True
        if time.time() > fin:
            return False
        noms = ", ".join(b["nom"] for b in devant)
        if noms != dit:
            dit = noms
            print(f"[{nom}] attend son tour : {noms}", file=sys.stderr, flush=True)
        time.sleep(1)


def laisser_passer(sorte, patience):
    """En retrait : tant que quelqu'un attend, on ne prend même pas de billet. Faux : la patience est à bout."""
    fin = time.time() + patience * 60
    while any(not b.get("commence") for _, b in la_file(sorte)):
        if time.time() > fin:
            return False
        time.sleep(5 + os.getpid() % 5)  # deux en retrait ne se jettent pas ensemble sur la même place
    return True


def main(mots):
    if mots == ["--qui"]:
        qui()
        return 0
    if len(mots) == 2 and mots[0] == "--places" and mots[1] in ("1", "2"):
        os.makedirs(DOSSIER, exist_ok=True)
        with open(os.path.join(DOSSIER, "places"), "w", encoding="utf-8") as f:
            f.write(mots[1])
        print(f"{mots[1]} essai(s) à fenêtre à la fois")
        return 0
    if "--" not in mots or not mots or mots[0].startswith("-"):
        print(__doc__, file=sys.stderr)
        return 64
    coupe = mots.index("--")
    options, commande = mots[1:coupe], mots[coupe + 1 :]
    nom, sorte, patience = mots[0], "leger" if "--leger" in options else "lourd", 60
    for o in options:
        if o.startswith("--patience="):
            patience = float(o.split("=", 1)[1])
    if not commande:
        return 64
    os.makedirs(os.path.join(DOSSIER, sorte), exist_ok=True)
    if "--en-retrait" in options and not laisser_passer(sorte, patience):
        print(f"[{nom}] en retrait : toujours du monde après {patience:g} min, rien n'est lancé", file=sys.stderr)
        return TROP_TARD
    billet = {"pid": os.getpid(), "nom": nom, "quoi": " ".join(commande), "depuis": time.time(), "seul": "--seul" in options}
    chemin = os.path.join(DOSSIER, sorte, f"{time.time_ns():020d}-{os.getpid()}")
    ecrire(chemin, billet)
    try:
        if not attendre_son_tour(chemin, sorte, nom, patience):
            print(f"[{nom}] toujours pas son tour après {patience:g} min : rien n'est lancé", file=sys.stderr)
            return TROP_TARD
        billet["commence"] = time.time()
        ecrire(chemin, billet)
        # Un essai à fenêtre se fige quand l'écran s'éteint : l'écran reste allumé le temps d'un travail lourd.
        eveil = ["caffeinate", "-dimu"] if sorte == "lourd" and sys.platform == "darwin" else []
        return subprocess.call(eveil + commande)
    except KeyboardInterrupt:
        return 130
    finally:
        oter(chemin)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
