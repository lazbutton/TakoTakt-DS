# Écrit un projet TakoTakt (.sds, version 9) : l'image de projet_t
# (source/coeur/projet.h), 3520 octets. Sert aux morceaux transcrits de ce
# dossier : chacun décrit son projet en clair et appelle ecrire().

import struct

NB_PISTES, PAS_MAX, NB_ACCORDS, NB_FUTS, NB_SCENES = 4, 64, 16, 3, 8
VERSION, TAILLE = 9, 3520
FICHIER_MAX = 32
# Le sampler (version 9) : le nuage d'une piste (commun.h), l'écho granulaire
GRAIN_OCTETS, ECHO_GRAIN_OCTETS = 32, 4
ACC, BAS, ARP, MEL = 0, 1, 2, 3
KICK, CAISSE, CHARLEY = 0, 1, 2

# Les qualités d'accord, dans l'ordre d'accords.c
QUALITES = ["", "m", "7", "maj7", "m7", "m7b5", "dim", "dim7", "aug", "sus2", "sus4", "7sus4", "6", "m6",
            "add9", "madd9", "9", "maj9", "m9", "mMaj7", "5"]
# Les voicings (accords.c)
SERRE, DROP2, OUVERT, PLUS_BASSE = range(4)
# Les choix de la basse (projet.h)
B_FOND, B_TIERCE, B_QUINTE, B_SEPTIEME, B_OCTAVE, B_QUINTE_GRAVE = range(6)
# Les sens de l'arpège
ARP_HAUT, ARP_BAS, ARP_HAUT_BAS, ARP_HASARD = range(4)
# Ce qui joue dans une scène : les quatre pistes, la batterie, ses trois fûts
J_ACC, J_BAS, J_ARP, J_MEL, J_BAT, J_KICK, J_CAISSE, J_CHARLEY = 1, 2, 4, 8, 16, 32, 64, 128
J_FUTS = J_KICK | J_CAISSE | J_CHARLEY
# Quand part la scène suivante
DEPART_MESURE, DEPART_4, DEPART_CYCLE = range(3)

NOTES_FUTS = [36, 38, 42]


def accord(fond, qualite="", renv=0, voicing=SERRE, octave=3, temps=4):
    """Un accord : fondamentale (0 = Do … 11 = Si), qualité (« m », « add9 »…), renversement, voicing, octave, durée en temps."""
    return (fond, QUALITES.index(qualite), renv, voicing, octave, temps)


def piste(patch, pas=None, longueur=16, octave=0, muet=0, mode=0, etendue=1, canal=0, val_vide=0):
    """Une piste : ses 40 réglages de son, et ses pas allumés {rang: (valeur, vélocité, durée en pas)}."""
    assert len(patch) == 40
    o = b""
    for i in range(PAS_MAX):
        if pas and i in pas:
            val, vel, duree = pas[i]
            o += struct.pack("5B", 1, val, vel, duree, 100)
        else:
            o += struct.pack("5B", 0, val_vide, 100, 1, 100)
    return o + struct.pack("BBBbBBBB", longueur, canal, 3, octave, muet, mode, etendue, 0) + bytes(patch)


def fichier_son(nom):
    """Le nom du fichier d'un son de la carte, sans « .son », sur FICHIER_MAX octets."""
    fichier = nom.encode("utf-8")
    assert len(fichier) < FICHIER_MAX, "le nom d'un fichier tient en 31 octets"
    return fichier.ljust(FICHIER_MAX, b"\0")


def ecrire(p):
    """Le projet décrit par le dictionnaire « p », en octets."""
    nom = p["nom"].encode("utf-8")
    assert len(nom) < 24, "le nom tient en 23 octets"
    echo = p.get("echo", (3, 50, 70))
    o = b"SYDS" + struct.pack("<HH", VERSION, TAILLE) + nom.ljust(24, b"\0")
    o += struct.pack("<H12B2x", p["tempo"], p.get("swing", 50), p["tonique"], p.get("mode", 0), len(p["accords"]), 0, 1,
                     echo[0], echo[1], echo[2], p.get("volume", 100), 0, 0)
    # Les cases d'après la grille ne jouent pas : celles d'un projet neuf, ou
    # celles que l'éditeur de la DS a laissées (« accords_reste »).
    accords = list(p["accords"]) + list(p.get("accords_reste", []))
    accords += [(0, 0, 0, 0, 3, 4)] * (NB_ACCORDS - len(accords))
    assert len(accords) == NB_ACCORDS
    for f, q, rv, vo, oc, d in accords:
        o += struct.pack("BBBBbB", f, q, rv, vo, oc, d)
    assert len(o) == 144

    assert len(p["pistes"]) == NB_PISTES
    for t, pi in enumerate(p["pistes"]):
        o += piste(pi["patch"], pi.get("pas"), pi.get("longueur", 16), pi.get("octave", 0), pi.get("muet", 0),
                   pi.get("mode", 0), pi.get("etendue", 1), t, 72 if t == MEL else 0)
    assert len(o) == 1616

    b = p["batterie"]
    for f in range(NB_FUTS):
        frappes = b["pas"][f]
        for i in range(PAS_MAX):
            o += struct.pack("5B", 1 if i in frappes else 0, NOTES_FUTS[f], frappes.get(i, 100), 1, 100)
    o += struct.pack("4B", b.get("longueur", 16), 9, 3, b.get("muet", 0))
    for f in range(NB_FUTS):
        o += struct.pack("4B", *b["sons"][f])               # accord, déclin, timbre, volume
    o += struct.pack("3Bx", *b.get("echo", (0, 0, 0)))      # l'envoi d'écho de chaque fût
    o += struct.pack("3B", *b["modeles"])
    o += struct.pack("B", b.get("muets", 0))
    o += struct.pack("BB2x", b.get("volume", 100), b.get("envoi", 100))
    assert len(o) == 2604

    scenes = p["scenes"]
    assert 1 <= len(scenes) <= NB_SCENES
    o += struct.pack("BB2x", len(scenes), p.get("depart", DEPART_CYCLE))
    for i in range(NB_SCENES):
        if i < len(scenes):
            nom_s, cycle, jouent = scenes[i]
            n = nom_s.encode("utf-8")
            assert len(n) < 12, "le nom d'une scène tient en 11 octets"
            o += n.ljust(12, b"\0") + struct.pack("BB2x", cycle, jouent)
        else:
            o += bytes(16)
    assert len(o) == 2736

    # Le sample de chaque piste : le nom de son fichier, sans « .son » (aucun, d'ordinaire).
    for pi in p["pistes"]:
        o += fichier_son(pi.get("sample", ""))
    assert len(o) == 2864

    # Le sampler (version 9). Sans rien dire, des zéros : chaque sample d'un
    # trait, les fûts à leurs modèles, l'écho d'avant.
    for pi in p["pistes"]:
        nuage = bytes(pi.get("nuage", b""))                 # les octets G_… de grain.h
        assert len(nuage) <= GRAIN_OCTETS
        o += nuage.ljust(GRAIN_OCTETS, b"\0")
    for pi in p["pistes"]:
        places = pi.get("places", {})                       # {rang du pas: place de 0 à 127}
        o += bytes(places[i] + 1 if i in places else 0 for i in range(PAS_MAX))
    for pi in p["pistes"]:
        o += fichier_son(pi.get("sample2", ""))             # le second sample du nuage
    o += bytes(pi.get("envers", 0) for pi in p["pistes"])   # 0 à l'endroit, 1 à l'envers, 2 un pas sur deux
    for f in range(NB_FUTS):
        o += fichier_son(b.get("samples", ("", "", ""))[f]) # le sample d'un fût, à la place de son modèle
    o += struct.pack("3B", *b.get("etouffe", (0, 0, 0)))    # son groupe d'étouffement, 0 : aucun
    o += struct.pack("4B", *p.get("echo_grain", (0, 0, 0, 0)))
    o += bytes(37)
    assert len(o) == TAILLE
    return o
