#!/usr/bin/env python3
"""Ce que rend le moteur embarqué dans l'iOS du simulateur, contre le même moteur sur le Mac (iphone.sh --imprime).

  python3 iphone/essais/comparer.py <dossier du Mac> <dossier d'iOS>

Les mêmes fichiers des deux côtés ; un WAV d'une piste imprimée peut différer, l'AAC étant décodé par le système : il le dit en
dB sous la crête du son, et refuse au-dessus de -80. Tout autre fichier est le même, à l'octet près.
"""
import array
import math
import pathlib
import struct
import sys

SEUIL_DB = -80


def lire(chemin):
    """Les échantillons d'un WAV de 16, 24 ou 32 bits flottants, de -1 à 1."""
    o = chemin.read_bytes()
    i, forme, son = 12, None, b""
    while i + 8 <= len(o):
        nom, n = o[i:i + 4], struct.unpack("<I", o[i + 4:i + 8])[0]
        if nom == b"fmt ":
            forme = struct.unpack("<HHIIHH", o[i + 8:i + 24])
        elif nom == b"data":
            son = o[i + 8:i + 8 + n]
        i += 8 + n + n % 2
    bits = forme[5]
    if bits == 32:
        return array.array("f", son)
    if bits == 16:
        return [x / 32768 for x in array.array("h", son)]
    return [int.from_bytes(son[k:k + 3], "little", signed=True) / 8388608 for k in range(0, len(son) - 2, 3)]


def main():
    mac, ios = (pathlib.Path(x) for x in sys.argv[1:3])
    noms = [sorted(str(f.relative_to(d)) for f in d.rglob("*") if f.is_file()) for d in (mac, ios)]
    rates = 0
    if noms[0] != noms[1]:
        print("  ÉCHEC : pas les mêmes fichiers :", *(set(noms[0]) ^ set(noms[1])))
        rates += 1
    for nom in noms[0]:
        if nom not in noms[1]:
            continue
        a, b = (mac / nom).read_bytes(), (ios / nom).read_bytes()
        if a == b:
            print(f"  {nom} : les mêmes octets ({len(a)})")
            continue
        bon = False
        if nom.endswith(".wav"):
            x, y = lire(mac / nom), lire(ios / nom)
            crete = max(1e-12, max(map(abs, x), default=0))
            pire = max((abs(p - q) for p, q in zip(x, y)), default=0)
            autres = sum(1 for p, q in zip(x, y) if p != q)
            db = 20 * math.log10(max(pire, 1e-12) / crete)
            bon = len(x) == len(y) and db < SEUIL_DB
            print(f"  {'' if bon else 'ÉCHEC : '}{nom} : {autres} échantillons sur {len(x)} diffèrent, au pire {db:.0f} dB sous la crête ({20 * math.log10(crete):.1f})")
        else:
            print(f"  ÉCHEC : {nom} diffère")
        rates += 0 if bon else 1
    print(f"{rates} échec{'s' if rates > 1 else ''}")
    return 1 if rates else 0


sys.exit(main())
