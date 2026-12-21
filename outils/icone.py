# TakoTakt DS : fabrique icon.gif, l'icône de la ROM (32 × 32, 16 couleurs,
# la couleur 0 transparente), d'après le logo de TakoTakt (build/icon.svg du
# dépôt TakoTakt) : 4 × 4 pads, ceux qui dessinent un T allumés en rose (le
# rose de l'accent par défaut de la DS ; le logo du Mac est ambre), sur un carré
# arrondi sombre. Redessiné au pixel : réduit, le logo serait flou. Les roses
# sont sur la grille 15 bits de la DS, comme ceux de l'interface.
#
#   python3 outils/icone.py        écrit icon.gif, et 3ds/icone.png (48 × 48)

import struct
import zlib

PALETTE = [
    (255, 0, 255),   # 0 transparent
    (0x1F, 0x1F, 0x24),  # 1 fond, en haut
    (0x14, 0x14, 0x17),  # 2 fond, en bas
    (0x2E, 0x2E, 0x34),  # 3 bord
    (0xFF, 0x9C, 0xC6),  # 4 pad allumé, clair
    (0xF7, 0x73, 0xAD),  # 5 pad allumé : le rose de l'accent
    (0xC6, 0x5A, 0x8C),  # 6 pad allumé, ombre
    (0x2A, 0x2A, 0x2F),  # 7 pad éteint
    (0x4A, 0x31, 0x39),  # 8 lueur
]
PALETTE += [(0, 0, 0)] * (16 - len(PALETTE))

N = 32
img = [[0] * N for _ in range(N)]


def dans_arrondi(x, y, x0, y0, x1, y1, r):
    """Le pixel (x, y) est-il dans le rectangle [x0, x1] × [y0, y1] aux coins de rayon r ?"""
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = x0 + r if x < x0 + r else (x1 - r if x > x1 - r else x)
    cy = y0 + r if y < y0 + r else (y1 - r if y > y1 - r else y)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6


# Le carré, son dégradé et son bord
for y in range(N):
    for x in range(N):
        if dans_arrondi(x, y, 1, 1, 30, 30, 6):
            bord = not all(dans_arrondi(x + dx, y + dy, 1, 1, 30, 30, 6) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            img[y][x] = 3 if bord else (1 if y < 16 else 2)

# Les pads : 5 × 5, coins coupés, 2 pixels entre eux, de 3 à 28
ALLUMES = {(c, 0) for c in range(4)} | {(c, r) for c in (1, 2) for r in (1, 2, 3)}
PAS = [3, 10, 17, 24]

# La lueur derrière le T : les pixels du fond entre les pads allumés
for y in range(3, 29):
    for x in range(3, 29):
        dans_t = (3 <= y <= 7) or (10 <= x <= 21)
        if dans_t and img[y][x] in (1, 2):
            img[y][x] = 8

for r, py in enumerate(PAS):
    for c, px in enumerate(PAS):
        allume = (c, r) in ALLUMES
        for dy in range(5):
            for dx in range(5):
                if (dx in (0, 4)) and (dy in (0, 4)):
                    continue        # coin coupé
                if allume:
                    couleur = 4 if dy <= 1 else (6 if dy == 4 else 5)
                else:
                    couleur = 7
                img[py + dy][px + dx] = couleur

# Un GIF dont la dernière couleur (15) est transparente, comme l'icône de
# BlocksDS : seul format où ndstool (v2.0.2)
# garde la transparence de l'icône (un BMP ou un PNG, même à palette et tRNS,
# lui donnaient un fond magenta). Codé sans compression : un « effacement »
# LZW toutes les 12 couleurs garde les codes sur 5 bits, que tout lecteur lit.
def gif(img, palette):
    taille_min = 4                      # 16 couleurs
    effacer, fin = 1 << taille_min, (1 << taille_min) + 1
    codes = []
    # Comme l'icône de BlocksDS : la transparente est la dernière couleur (15).
    plats = [15 if v == 0 else v for rangee in img for v in rangee]
    for k in range(0, len(plats), 12):
        codes.append(effacer)
        codes += plats[k:k + 12]
    codes.append(fin)
    bits, n, octets = 0, 0, bytearray()
    for c in codes:
        bits |= c << n
        n += taille_min + 1
        while n >= 8:
            octets.append(bits & 255)
            bits >>= 8
            n -= 8
    if n:
        octets.append(bits & 255)
    blocs = b"".join(bytes((len(octets[k:k + 255]),)) + bytes(octets[k:k + 255]) for k in range(0, len(octets), 255))
    largeur, hauteur = len(img[0]), len(img)
    entete = b"GIF89a" + struct.pack("<HHBBB", largeur, hauteur, 0xE3, 0, 0)
    couleurs = [(0, 0, 0)] + list(palette[1:15]) + [(0, 0, 0)]
    table = b"".join(bytes(c) for c in couleurs)
    controle = b"\x21\xF9\x04\x09\x00\x00\x0F\x00"      # la couleur 15 transparente
    image = b"\x2C" + struct.pack("<HHHHB", 0, 0, largeur, hauteur, 0)
    return entete + table + controle + image + bytes((taille_min,)) + blocs + b"\x00\x3B"


with open("icon.gif", "wb") as f:
    f.write(gif(img, PALETTE))


# La même pour la 3DS : 48 × 48, le logo au milieu sur le fond sombre (son
# menu ne connaît pas la transparence).
def png(img, palette, cote):
    marge = (cote - N) // 2
    lignes = b""
    for y in range(cote):
        lignes += b"\0"
        for x in range(cote):
            dedans = marge <= x < marge + N and marge <= y < marge + N
            v = img[y - marge][x - marge] if dedans else 0
            lignes += bytes(palette[v or 2]) + b"\xff"

    def bloc(sorte, corps):
        return struct.pack(">I", len(corps)) + sorte + corps + struct.pack(">I", zlib.crc32(sorte + corps))

    return (b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", struct.pack(">IIBBBBB", cote, cote, 8, 6, 0, 0, 0))
            + bloc(b"IDAT", zlib.compress(lignes, 9)) + bloc(b"IEND", b""))


with open("3ds/icone.png", "wb") as f:
    f.write(png(img, PALETTE, 48))

for rangee in img:
    print("".join(" .:#ABCo~"[v] if v < 9 else "?" for v in rangee))
