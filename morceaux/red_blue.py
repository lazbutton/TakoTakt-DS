#!/usr/bin/env python3
# Fabrique « Rëd Blue » (MANARËM) en projet TakoTakt : red_blue.sds, version 7.
#
#   python3 morceaux/red_blue.py [sortie.sds]     (sans nom : à côté de ce fichier)
#
# Le fichier est l'image de projet_t (source/coeur/projet.h) : 2736 octets.
# Le tempo, le riff, la basse et la batterie viennent de l'enregistrement :
# le tempo au peigne des doubles croches, les instruments séparés (demucs),
# les notes du riff relevées (basic-pitch) puis recoupées au spectre. Les
# accords, l'enveloppe du riff et les fûts ont ensuite été corrigés à
# l'oreille sur la DS ; les sons du synthé, ajustés en comparant son rendu
# à l'instrument isolé, en stéréo (le riff du morceau est très large).
#
# Ce que le format ne garde pas : les deux mesures de transition entre les
# parties (le morceau tourne sur 18 mesures, la grille ici sur 16), les voix
# parlées du pont et de la fin, les relances de batterie, et le riff à deux
# notes de l'intro (ici ses trois notes, comme dans la suite).

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sds
from sds import KICK, CAISSE, CHARLEY, B_FOND, B_QUINTE_GRAVE, ARP_HAUT

# Les qualités d'accord (accords.c)
MAJ, MIN, ADD9 = (sds.QUALITES.index(q) for q in ("", "m", "add9"))

# Les sons, dans l'ordre des réglages (synthe.h, P_FORME1 à P_TREMOLO). Ce
# sont trois préréglages de la ROM, à leur volume du mixage près.
SONS = {
    # « Stab large » : deux scies dans un filtre à 2 kHz, deux voix par note
    # étalées à gauche et à droite ; le coup monte en 60 ms et s'éteint vite
    "riff": [0, 0, 24, 53, 32, 0, 0, 0, 0, 86, 3, 93, 88, 88, 4, 0, 0, 3, 7, 40, 56, 44, 72, 68,
             0, 0, 0, 0, 0, 73, 64, 64, 0, 0, 64, 0, 1, 30, 127, 0],
    # « Basse tenue » : une scie et sa sous-octave dans un filtre fermé, mono
    "basse": [0, 0, 24, 50, 0, 0, 0, 1, 0, 33, 10, 64, 0, 0, 0, 0, 0, 0, 127, 0, 20, 0, 127, 40,
              0, 0, 0, 0, 0, 58, 64, 0, 0, 0, 64, 96, 0, 40, 0, 0],
    # « Pad octave » : une scie et un sinus à l'octave qui battent lentement
    "nappe": [0, 3, 36, 52, 64, 0, 0, 0, 0, 77, 0, 64, 32, 0, 0, 0, 0, 0, 127, 0, 64, 0, 127, 92,
              0, 0, 0, 0, 0, 55, 64, 80, 0, 0, 64, 0, 0, 40, 110, 0],
    # La piste Mélodie ne joue rien : le son d'un projet neuf (« Lead carré »)
    "melodie": [1, 1, 24, 56, 64, 40, 30, 2, 0, 80, 40, 75, 64, 40, 30, 0, 30, 70, 70, 60, 10, 60, 110, 55,
                0, 70, 10, 0, 30, 90, 64, 45, 0, 0, 64, 0, 0, 40, 90, 0],
}

REGLAGES = {
    "nom": "Rëd Blue",
    "tempo": 116, "swing": 50,
    "tonique": 8, "mode": 0,            # La♭ majeur
    "echo_temps": 3, "echo_retour": 40, "echo_niveau": 60, "volume": 127,
    # La vélocité d'un coup du riff d'après sa force mesurée (0 à 1)
    "vel_base": 46, "vel_pente": 97,
    # La nappe (piste Arpège) : les notes de l'accord l'une après l'autre à
    # chaque croche, tenues six pas : trois notes sonnent à la fois, une voix
    # chacune. Avec le riff (six voix, huit sur Mi♭add9) et la basse, les
    # douze voix de la DS suffisent tout juste.
    "nappe": {"pas": [0, 2, 4, 6, 8, 10, 12, 14], "duree": 6, "vel": 100},
    # Les fûts : modèle, accord, déclin, timbre, volume ; leur envoi d'écho
    "futs": {
        "kick": [3, 46, 88, 50, 81],        # Dur
        "caisse": [1, 78, 68, 68, 102],     # Clap
        "charley": [2, 70, 88, 0, 56],      # Shaker
    },
    "echo_futs": [0, 31, 25],
    "kit_volume": 127,
    # Les deux coups d'avant le 3e temps : un kick doux une mesure sur deux
    # (un tom grave dans le morceau), un clap moins fort l'autre mesure.
    "vel_tom": 50, "vel_clap_doux": 63,
    # Pour ne rendre qu'une partie : les cibles gardées dans les scènes
    "masque": 255,
}

# Le riff : la force de chaque coup, pas par pas, sur quatre mesures. Il
# enfle sur la première et la troisième, retombe sur les deux autres.
RIFF = [
    {2: .52, 4: .57, 5: .49, 7: .73, 8: .67, 10: .81, 11: .80, 13: .80, 15: .99},
    {1: .99, 2: .83, 4: .78, 5: .76, 7: .78, 8: .68, 9: .68, 10: .57, 11: .54, 12: .49, 13: .46, 14: .54, 15: .44},
    {2: .46, 3: .38, 4: .61, 5: .50, 7: .69, 9: .69, 10: .74, 12: .84, 13: .90, 15: .97},
    {0: .79, 2: .86, 3: .80, 5: .85, 6: .67, 8: .77, 9: .68, 11: .61, 12: .50, 13: .50, 14: .49},
]

# La grille, seize mesures : Ré♭, Fam/Do, Mi♭add9, Ré♭, puis La♭/Do, Dom,
# La♭/Do, Dom (le morceau commence par sa seconde moitié). Les accords sont
# écrits tels que le riff les joue : fondamentale, qualité, renversement,
# octave, durée en temps.
#
# La basse joue la fondamentale deux mesures, puis la quinte grave deux
# mesures : le Do sous Fam, le Sol sous Dom (une octave sous le reste de la
# ligne : le son, une scie et sa sous-octave, garde le registre). Sous le
# dernier Ré♭, qui tombe sur des mesures « quinte grave », elle joue donc
# La♭ : la piste Basse ne sait pas faire autrement sans changer l'accord.
ACCORDS = [
    (1, MAJ, 0, 3, 6),      # C#        C#3 F3 G#3
    (1, MAJ, 0, 3, 2),      # C#
    (5, MIN, 2, 2, 8),      # Fm/C      C3 F3 G#3
    (3, ADD9, 3, 2, 8),     # D#add9    D#3 F3 G3 A#3
    (1, MAJ, 0, 3, 8),      # C#
    (8, MAJ, 1, 2, 8),      # G#/C      C3 D#3 G#3
    (0, MIN, 0, 3, 8),      # Cm        C3 D#3 G3
    (8, MAJ, 1, 2, 8),      # G#/C
    (0, MIN, 0, 3, 8),      # Cm
]
# Les cases d'après, telles que l'éditeur de la DS les a laissées (elles ne
# jouent pas).
ACCORDS_RESTE = [(0, MIN, 0, 3, 8)] * 6 + [(0, MAJ, 0, 3, 4)]

# Ce qui joue dans une scène : les quatre pistes, la batterie, ses trois fûts.
B_ACC, B_BAS, B_ARP, B_MEL, B_BAT, B_K, B_S, B_H = 1, 2, 4, 8, 16, 32, 64, 128
FUTS = B_K | B_S | B_H
REFRAIN = B_ACC | B_BAS | B_ARP | B_BAT | FUTS

# Le set, dans l'ordre du morceau : nom, cycle en mesures, ce qui joue. La
# Reprise fait seize mesures (huit dans le morceau) pour que le refrain
# d'après reparte sur La♭ ; la Sortie s'arrête au bout de huit.
SCENES = [
    ("Intro", 8, B_ACC),
    ("Nappe", 8, B_ACC | B_ARP),
    ("Montée", 8, B_ACC | B_ARP | B_BAS),
    ("Refrain", 16, REFRAIN),
    ("Pont", 16, B_BAS | B_ARP),
    ("Reprise", 16, B_ACC | B_ARP | B_BAS),
    ("Refrain 2", 16, REFRAIN),
    ("Sortie", 8, B_ACC | B_BAS | B_BAT | B_K),
]


def fabriquer(r=None, sons=None):
    r = {**REGLAGES, **(r or {})}
    sons = {**SONS, **(sons or {})}
    masque = r["masque"]
    # À l'ouverture, rien n'est coupé.
    joue = 0xFF & masque
    assert sum(a[4] for a in ACCORDS) == 64

    # Le riff (piste Accords) : 64 pas
    riff = {}
    for m, mesure in enumerate(RIFF):
        for k, force in mesure.items():
            riff[m * 16 + k] = (0, max(1, min(127, round(r["vel_base"] + r["vel_pente"] * force))), 1)
    # La basse : une note par mesure, tenue jusqu'à la suivante
    basse = {m * 16: (choix, 100, 16) for m, choix in enumerate([B_FOND, B_FOND, B_QUINTE_GRAVE, B_QUINTE_GRAVE])}
    # La nappe (piste Arpège)
    n = r["nappe"]
    nappe = {k: (0, n["vel"], n["duree"]) for k in n["pas"]}

    # La batterie, deux mesures : le kick sur le 1 puis avant le 3e temps
    # (une mesure sur deux : après le 1), le clap sur 2 et 4, le charley à
    # contretemps.
    bat = [{}, {}, {}]
    for k in (0, 10, 16 + 2, 16 + 10):
        bat[KICK][k] = 100
    bat[KICK][7] = r["vel_tom"]
    for k in (4, 12, 16 + 4, 16 + 12):
        bat[CAISSE][k] = 100
    bat[CAISSE][16 + 7] = r["vel_clap_doux"]
    for k in (2, 6, 14, 16 + 6, 16 + 14):
        bat[CHARLEY][k] = 100
    futs = [r["futs"]["kick"], r["futs"]["caisse"], r["futs"]["charley"]]

    return sds.ecrire({
        "nom": r["nom"], "tempo": r["tempo"], "swing": r["swing"], "tonique": r["tonique"], "mode": r["mode"],
        "echo": (r["echo_temps"], r["echo_retour"], r["echo_niveau"]), "volume": r["volume"],
        "accords": [(f, q, rv, sds.SERRE, oc, d) for f, q, rv, oc, d in ACCORDS],
        "accords_reste": [(f, q, rv, sds.SERRE, oc, d) for f, q, rv, oc, d in ACCORDS_RESTE],
        "pistes": [
            {"patch": sons["riff"], "pas": riff, "longueur": 64, "muet": 0 if joue & B_ACC else 1},
            {"patch": sons["basse"], "pas": basse, "longueur": 64, "muet": 0 if joue & B_BAS else 1},
            {"patch": sons["nappe"], "pas": nappe, "longueur": 16, "muet": 0 if joue & B_ARP else 1, "mode": ARP_HAUT},
            # La piste Mélodie : vide
            {"patch": sons["melodie"], "longueur": 16, "muet": 0 if joue & B_MEL else 1},
        ],
        "batterie": {
            "longueur": 32, "pas": bat, "muet": 0 if joue & B_BAT else 1,
            "sons": [f[1:] for f in futs], "modeles": [f[0] for f in futs],
            "echo": r["echo_futs"],                     # l'écho de chaque fût
            "muets": (~(joue >> 5)) & 7,                # les fûts coupés
            "volume": r["kit_volume"], "envoi": 100,    # volume et envoi de toute la batterie
        },
        # Le set : la scène suivante part à la fin du cycle
        "scenes": [(nom, cycle, jouent & masque) for nom, cycle, jouent in SCENES],
        "depart": sds.DEPART_CYCLE,
    })


if __name__ == "__main__":
    sortie = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "red_blue.sds")
    with open(sortie, "wb") as f:
        f.write(fabriquer())
    print(sortie, "écrit")
