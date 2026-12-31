#!/usr/bin/env python3
# Fabrique « See You Soon » (boisha, HERS) en projet TakoTakt :
# see_you_soon.sds, version 9.
#
#   python3 morceaux/see_you_soon.py [sortie.sds]     (sans nom : à côté de ce fichier)
#
# De la techno à 140 BPM, sans accords ni mélodie : un kick sur chaque temps,
# un clap sur 2 et 4, un charley ouvert à contretemps, une basse qui roule sur
# Fa♯, et autour des percussions. La DS n'a que trois fûts : les autres
# percussions sont jouées par les pistes du synthé, chacune avec un son court.
#
# Tout vient de l'enregistrement : le tempo au peigne des croches (140,00), la
# grille sur les attaques, les instruments séparés (demucs), puis chaque
# frappe isolée sur la grille et moyennée en spectres (le bruit y reste) ;
# le coup du 3e temps, par soustraction des formes d'onde (le kick est le même
# à chaque temps). Les fûts sont choisis parmi les modèles de la DS d'après
# ces frappes, les sons du synthé ajustés en comparant leur rendu aux frappes
# et à la basse isolée (son spectre, ses harmoniques, sa forme dans le temps).
#
# Ce que le format ne garde pas : la compression de la basse par le kick (ici
# la basse se tait sur le temps et revient, par sa relâche et son attaque) et
# ses réattaques ; le coup grave qui tombe une triple croche avant le 2e et le
# 4e temps (ici sur la double croche) ; le kick qui tient 150 ms puis se
# coupe net (celui de la DS décline) ; le clap en une seule salve (celui de
# la DS en fait plusieurs, la plus forte 20 ms après) ; le kick qui perd son
# grave pendant les deux mesures sans basse d'avant une reprise (ici il reste
# entier, et cette coupure n'est une scène que la première fois) ; l'ambiance
# très large derrière la batterie, et la voix de la cassure.

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sds
from sds import J_ACC, J_BAS, J_ARP, J_MEL, J_BAT, J_CAISSE, J_CHARLEY, J_FUTS

# Les sons, dans l'ordre des réglages (synthe.h, P_FORME1 à P_TREMOLO) : quatre
# sons à lui, qui ne sont pas des préréglages de la ROM.
SONS = {
    # « Maracas » : du bruit dans un filtre passe-bande à 4 kHz, qui monte en
    # 30 ms et retombe : le charley fermé du morceau, plutôt un shaker
    "maracas": [4, 4, 24, 50, 64, 0, 0, 0, 1, 100, 0, 64, 0, 0, 0, 0, 0, 0, 127, 0, 46, 82, 40, 70,
                0, 0, 0, 0, 0, 110, 64, 10, 0, 0, 64, 0, 0, 40, 90, 0],
    # « Sub pompé » : un sinus et un triangle à l'octave du dessous, mono ; la
    # note monte en 90 ms et s'éteint en un tiers de seconde. Coupée sur
    # chaque temps, elle plonge sous le kick et revient : la basse qui roule
    "basse": [3, 2, 12, 50, 52, 0, 0, 1, 0, 100, 20, 64, 64, 0, 5, 0, 0, 0, 127, 0, 62, 0, 127, 80,
              0, 0, 0, 0, 0, 100, 64, 0, 0, 0, 64, 0, 0, 40, 0, 0],
    # « Caisse » : le tic du 3e temps, un bruit très court
    "tic": [2, 2, 36, 50, 30, 0, 0, 0, 0, 110, 20, 64, 0, 60, 30, 90, 0, 55, 0, 50, 0, 62, 0, 58,
            0, 0, 0, 0, 0, 100, 64, 15, 0, 0, 80, 0, 0, 40, 90, 0],
    # « Tom sourd » : un sinus et une scie dans un filtre à 330 Hz, dont la
    # hauteur tombe à l'attaque ; il enfle en 40 ms et retombe : le coup grave
    # du morceau, sur La1 (110 Hz)
    "tom": [3, 0, 24, 50, 60, 0, 0, 1, 0, 50, 0, 64, 0, 0, 15, 10, 0, 62, 0, 50, 51, 75, 0, 80,
            0, 0, 0, 0, 0, 105, 64, 0, 0, 0, 106, 0, 0, 40, 90, 0],
}
P_VOLUME = 29

REGLAGES = {
    "nom": "See You Soon",
    "tempo": 140,
    "tonique": 6, "mode": 1,            # Fa♯ mineur
    "echo": (3, 40, 60), "volume": 127,
    # Le volume de chaque son dans le mixage
    "volumes": {"maracas": 86, "basse": 83, "tic": 88, "tom": 99},
    # Les fûts : modèle, accord, déclin, timbre, volume ; leur envoi d'écho
    "futs": {
        "kick": [3, 60, 90, 50, 120],       # Dur
        "caisse": [1, 64, 76, 40, 94],      # Clap
        "charley": [2, 84, 68, 0, 108],     # Shaker
    },
    "echo_futs": [0, 0, 0],
    "kit_volume": 95,
    # Pour ne rendre qu'une partie : les cibles gardées dans les scènes
    "masque": 255,
}

# Pas d'harmonie dans ce morceau : une seule case, Fa♯ et sa quinte. La basse
# en joue la fondamentale ; la piste Arpège, la note la plus grave (Fa♯3) ;
# la piste Accords joue du bruit, où les notes ne changent rien.
ACCORDS = [sds.accord(6, "5", 0, sds.SERRE, 3, 4)]

# La basse, Fa♯1 : (double croche dans la mesure, durée). Elle se tait sur
# chaque temps, où tombe le kick.
BASSE = [(1, 1), (2, 2), (5, 2), (7, 1), (9, 1), (10, 2), (13, 2), (15, 1)]

# Le coup grave, La1 (MIDI 45) : avant le 2e et le 4e temps, et après leur
# contretemps
TOM = [3, 6, 11, 14]
NOTE_TOM = 45

# Les maracas : la dernière double croche de chaque temps (dans le morceau,
# celles du 2e et du 4e temps sont plus faibles selon les parties)
MARACAS = [3, 7, 11, 15]

# La batterie, une mesure : le kick sur les quatre temps, le clap sur 2 et 4,
# le charley ouvert à chaque contretemps.
BATTERIE = {
    "longueur": 16,
    "kick": {0: 100, 4: 100, 8: 100, 12: 100},
    "caisse": {4: 100, 12: 100},
    "charley": {2: 100, 6: 100, 10: 100, 14: 100},
}

# Le set, dans l'ordre du morceau (160 mesures) : nom, cycle en mesures, ce qui
# joue. Accords : les maracas ; Arpège : le tic du 3e temps ; Mélodie : le
# coup grave.
TOUT = J_BAT | J_FUTS
SCENES = [
    ("Intro", 32, TOUT | J_BAS | J_MEL | J_ARP),                        # 0 à 31
    ("Maracas", 14, TOUT | J_BAS | J_MEL | J_ARP | J_ACC),              # 32 à 45
    ("Coupure", 2, TOUT | J_MEL | J_ARP | J_ACC),                       # 46 et 47 : sans la basse
    ("Suite", 32, TOUT | J_BAS | J_MEL | J_ARP | J_ACC),                # 48 à 79
    ("Cassure", 8, J_BAS | J_MEL | J_ACC),                              # 80 à 87 : sans batterie
    ("Montée", 8, J_BAT | J_CAISSE | J_CHARLEY | J_BAS | J_MEL | J_ARP | J_ACC),    # 88 à 95 : sans kick
    ("Plein", 32, TOUT | J_BAS | J_MEL | J_ACC),                        # 96 à 127 : sans le tic
    ("Fin", 32, TOUT | J_BAS | J_MEL),                                  # 128 à 159 : sans les maracas
]


def fabriquer(r=None, sons=None):
    r = {**REGLAGES, **(r or {})}
    sons = {k: list(v) for k, v in {**SONS, **(sons or {})}.items()}
    for nom, volume in r["volumes"].items():
        sons[nom][P_VOLUME] = volume
    masque = r["masque"]

    maracas = {k: (0, 100, 1) for k in MARACAS}
    basse = {k: (sds.B_FOND, 100, duree) for k, duree in BASSE}
    tic = {8: (0, 100, 1)}
    tom = {k: (NOTE_TOM, 100, 1) for k in TOM}

    futs = [r["futs"]["kick"], r["futs"]["caisse"], r["futs"]["charley"]]
    return sds.ecrire({
        "nom": r["nom"], "tempo": r["tempo"], "tonique": r["tonique"], "mode": r["mode"],
        "echo": r["echo"], "volume": r["volume"],
        "accords": ACCORDS,
        "pistes": [
            {"patch": sons["maracas"], "pas": maracas, "longueur": 16},
            {"patch": sons["basse"], "pas": basse, "longueur": 16},
            {"patch": sons["tic"], "pas": tic, "longueur": 16, "mode": sds.ARP_HAUT},
            {"patch": sons["tom"], "pas": tom, "longueur": 16},
        ],
        "batterie": {
            "longueur": BATTERIE["longueur"],
            "pas": [BATTERIE["kick"], BATTERIE["caisse"], BATTERIE["charley"]],
            "sons": [f[1:] for f in futs], "modeles": [f[0] for f in futs],
            "echo": r["echo_futs"], "volume": r["kit_volume"],
        },
        "scenes": [(nom, cycle, jouent & masque) for nom, cycle, jouent in SCENES],
        "depart": sds.DEPART_CYCLE,
    })


if __name__ == "__main__":
    sortie = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                                                "see_you_soon.sds")
    with open(sortie, "wb") as f:
        f.write(fabriquer())
    print(sortie, "écrit")
