#!/usr/bin/env python3
# Fabrique « Moon (And It Went Like) » (Julia Minkin et Kid Francescoli) en
# projet TakoTakt : moon_and_it_went_like.sds, version 7.
#
#   python3 morceaux/moon.py [sortie.sds]     (sans nom : à côté de ce fichier)
#
# Le morceau est à 118 BPM et tourne sur huit mesures : Sol add9, Si mineur,
# Ré sur Fa♯, Sol, deux mesures chacun. La phrase chantée dure ces huit
# mesures, et une piste n'a que 64 pas : le projet est donc écrit à
# demi-tempo, 59 BPM, où un pas vaut une croche du morceau et une mesure de la
# DS deux mesures du morceau. La boucle entière tient ainsi dans les 64 pas,
# la basse tombe juste sur chaque accord, et la voix est jouée par la piste
# Mélodie.
#
# Tout vient de l'enregistrement : le tempo au peigne des doubles croches,
# les instruments séparés (demucs), les accords et la basse au spectre, la
# phrase à la hauteur de la voix isolée (pYIN) sur toutes ses reprises, les
# fûts d'après chaque frappe isolée. Les sons du synthé sont ajustés en
# comparant son rendu à l'instrument isolé (la nappe en stéréo, sur trois
# passages ; la basse et la voix sur leurs harmoniques).
#
# Ce que le format ne garde pas : la double croche (le second charley de
# chaque contretemps, la nappe qui bat quatre fois par temps à partir du
# pont : ici deux fois), le Sol de passage de la voix (une double croche,
# ici une croche), le kick de la première partie (1, « et » de 2, 3 : ici
# les quatre temps, comme dans tout le reste), le filtre de la nappe qui
# s'ouvre pendant l'introduction, les paroles.

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sds
from sds import J_ACC, J_BAS, J_MEL, J_BAT, J_KICK, J_CAISSE, J_FUTS

# Les sons, dans l'ordre des réglages (synthe.h, P_FORME1 à P_TREMOLO) : trois
# préréglages de la ROM, à leur volume du mixage près.
SONS = {
    # « Pad pulsé » : deux scies à l'octave dans un filtre à 2 kHz, deux voix
    # par note étalées à gauche et à droite. Relancé à chaque croche, il
    # frappe puis retombe vers sa tenue (la moitié) : c'est le battement de la
    # nappe du morceau, plus fort sur le contretemps (la vélocité).
    "nappe": [0, 0, 36, 62, 66, 0, 0, 0, 0, 85, 29, 64, 0, 50, 0, 0, 0, 0, 127, 0, 30, 92, 64, 70,
              0, 0, 0, 0, 0, 90, 64, 30, 0, 0, 64, 0, 1, 38, 115, 0],
    # « Sub glissé » : une scie dans un filtre presque fermé et résonant, mono,
    # qui glisse d'une note à l'autre en un dixième de seconde
    "basse": [0, 0, 24, 50, 0, 0, 80, 1, 0, 41, 93, 64, 64, 0, 0, 0, 0, 0, 127, 0, 15, 0, 127, 55,
              0, 0, 0, 0, 0, 100, 64, 0, 0, 0, 64, 0, 0, 40, 0, 0],
    # « Voix » : deux triangles à l'octave dans un filtre passe-bande résonant
    # (un formant vers 2 kHz), un peu de souffle ; chaque note monte en 90 ms
    # et arrive par en dessous (deux demi-tons, l'enveloppe de modulation)
    "voix": [2, 2, 36, 50, 70, 40, 58, 0, 1, 85, 105, 64, 30, 0, 10, 8, 0, 81, 0, 40, 62, 0, 127, 68,
             0, 0, 0, 0, 0, 90, 64, 30, 0, 0, 61, 0, 0, 40, 90, 0],
    # La piste Arpège ne joue rien : le son d'un projet neuf (« Pluck »)
    "arpege": [0, 1, 36, 54, 40, 30, 0, 0, 0, 45, 40, 100, 64, 60, 0, 0, 0, 68, 0, 60, 0, 78, 0, 72,
               0, 0, 0, 0, 0, 95, 64, 50, 0, 0, 64, 0, 0, 40, 90, 0],
}
P_VOLUME = 29

REGLAGES = {
    "nom": "Moon (And It Went Like)",
    "tempo": 59,                        # la moitié de 118 : un pas = une croche
    "tonique": 11, "mode": 1,           # Si mineur
    "echo": (3, 40, 60), "volume": 127,
    # Le volume de chaque son dans le mixage
    "volumes": {"nappe": 90, "basse": 74, "voix": 60},
    # La nappe, relancée à chaque croche : sur le temps, puis sur le contretemps
    "vel_nappe": (46, 127),
    # Les fûts : modèle, accord, déclin, timbre, volume
    "futs": {
        "kick": [3, 44, 83, 36, 104],       # Dur
        "caisse": [3, 60, 96, 66, 110],     # Grosse
        "charley": [1, 120, 104, 126, 63],  # Bruit
    },
    "kit_volume": 84,
    # Pour ne rendre qu'une partie : les cibles gardées dans les scènes
    "masque": 255,
}

# La grille : quatre accords de deux mesures du morceau (quatre temps ici),
# étalés comme la nappe les joue (voicing ouvert, à l'octave 1) : Sol1 Ré2 Si2
# (La3), Si1 Fa♯2 Ré3, Fa♯1 Ré2 La2, Sol1 Ré2 Si2. L'oscillateur à l'octave du
# son double chaque note au-dessus.
ACCORDS = [
    sds.accord(7, "add9", 0, sds.OUVERT, 1, 4),     # Sol add9
    sds.accord(11, "m", 0, sds.OUVERT, 1, 4),       # Si mineur
    sds.accord(2, "", 1, sds.OUVERT, 1, 4),         # Ré sur Fa♯
    sds.accord(7, "", 0, sds.OUVERT, 1, 4),         # Sol
]

# La basse, une octave sous la piste : la fondamentale, sauf sous Ré, où elle
# joue la tierce (Fa♯) : Sol0, Si0, Fa♯0, Sol0, une note tenue par accord.
BASSE = [sds.B_FOND, sds.B_FOND, sds.B_TIERCE, sds.B_FOND]

# La phrase chantée : (croche dans la boucle de 64, note MIDI, durée en
# croches, vélocité). Notes en lettres, C3 = 60 : Ré3 62, Si2 59, Fa♯3 66…
PHRASE = [
    (4, 62, 2, 100), (6, 59, 1, 100),                                           # mesure 1 : Ré Si
    (12, 66, 2, 100), (14, 62, 2, 100),                                         # 2 : Fa♯ Ré
    (20, 66, 1, 100), (21, 64, 1, 100), (22, 66, 1, 100), (23, 67, 1, 100),     # 3 : Fa♯ Mi Fa♯ Sol
    (24, 66, 2, 100), (26, 62, 2, 100), (28, 59, 2, 100), (30, 57, 1, 100),     # 4 : Fa♯ Ré Si La
    (36, 62, 2, 100), (38, 59, 1, 100),                                         # 5 : Ré Si
    (44, 66, 2, 100), (46, 62, 2, 100),                                         # 6 : Fa♯ Ré
    (48, 59, 1, 100),                                                           # 7 : Si ; 8 : rien
]

# La batterie, une mesure du morceau (huit croches) : le kick sur les quatre
# temps, la caisse sur 2 et 4, le charley à chaque contretemps.
BATTERIE = {
    "longueur": 8,
    "kick": {0: 100, 2: 100, 4: 100, 6: 100},
    "caisse": {2: 100, 6: 100},
    "charley": {1: 100, 3: 100, 5: 100, 7: 100},
}

# Le set, dans l'ordre du morceau : nom, cycle en mesures de la DS (deux
# mesures du morceau), ce qui joue.
SCENES = [
    ("Intro", 16, J_ACC),                                               # 0 à 31 : la nappe seule
    ("Basse", 4, J_ACC | J_BAS),                                        # 32 à 39
    ("Batterie", 16, J_ACC | J_BAS | J_BAT | J_FUTS),                   # 40 à 71
    ("Voix", 16, J_ACC | J_MEL),                                        # 72 à 103 : le pont
    ("Reprise", 8, J_ACC | J_MEL | J_BAT | J_KICK | J_CAISSE),          # 104 à 119 : sans charley, la basse à peine
    ("Plein", 24, J_ACC | J_BAS | J_MEL | J_BAT | J_FUTS),              # 120 à 167
    ("Sans nappe", 8, J_BAS | J_MEL | J_BAT | J_KICK | J_CAISSE),       # 168 à 183
    ("Fin", 4, J_ACC | J_MEL),                                          # 184 à 191
]


def fabriquer(r=None, sons=None):
    r = {**REGLAGES, **(r or {})}
    sons = {k: list(v) for k, v in {**SONS, **(sons or {})}.items()}
    for nom, volume in r["volumes"].items():
        sons[nom][P_VOLUME] = volume
    masque = r["masque"]

    # La nappe : les 64 croches, plus fortes sur le contretemps
    faible, fort = r["vel_nappe"]
    nappe = {i: (0, fort if i % 2 else faible, 1) for i in range(sds.PAS_MAX)}
    basse = {16 * a: (choix, 100, 16) for a, choix in enumerate(BASSE)}
    voix = {c: (note, vel, duree) for c, note, duree, vel in PHRASE}

    futs = [r["futs"]["kick"], r["futs"]["caisse"], r["futs"]["charley"]]
    return sds.ecrire({
        "nom": r["nom"], "tempo": r["tempo"], "tonique": r["tonique"], "mode": r["mode"],
        "echo": r["echo"], "volume": r["volume"],
        "accords": ACCORDS,
        "pistes": [
            {"patch": sons["nappe"], "pas": nappe, "longueur": 64},
            {"patch": sons["basse"], "pas": basse, "longueur": 64, "octave": -1},
            {"patch": sons["arpege"]},
            {"patch": sons["voix"], "pas": voix, "longueur": 64},
        ],
        "batterie": {
            "longueur": BATTERIE["longueur"],
            "pas": [BATTERIE["kick"], BATTERIE["caisse"], BATTERIE["charley"]],
            "sons": [f[1:] for f in futs], "modeles": [f[0] for f in futs],
            "volume": r["kit_volume"],
        },
        "scenes": [(nom, cycle, jouent & masque) for nom, cycle, jouent in SCENES],
        "depart": sds.DEPART_CYCLE,
    })


if __name__ == "__main__":
    sortie = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                                                "moon_and_it_went_like.sds")
    with open(sortie, "wb") as f:
        f.write(fabriquer())
    print(sortie, "écrit")
