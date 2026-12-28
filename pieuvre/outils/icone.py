# L'icône de la ROM dans le menu de la DS (pieuvre/icon.gif, 32 × 32) : le logo, la pieuvre d'un seul trait, blanc sur un carré noir aux coins
# ronds. Le trait est celui de l'app Mac (mac/app/ressources/icone/moyenne.svg), agrandi : son icône à elle a une marge que celle d'une DS n'a pas la
# place de perdre. Les yeux sont posés sur des pixels entiers.
#
#   python3 pieuvre/outils/icone.py            écrit pieuvre/icon.gif
#   python3 pieuvre/outils/icone.py --verifier dit s'il est à jour
#
# Un GIF dont la quinzième couleur est transparente et sans compression : le seul que ndstool garde tel quel (outils/icone.py dit pourquoi).
import os, re, struct, sys

N, FIN = 32, 8                          # le côté ; les points essayés dans un pixel, par côté
ICI = os.path.dirname(os.path.abspath(__file__))
SVG = os.path.join(ICI, '../../mac/app/ressources/icone/moyenne.svg')
ECHELLE, HAUT, TRAIT = 0.90, 3.4, 1.75  # la taille du logo (il en fait 32), sa première rangée, la grosseur du trait
YEUX = [(12, 11), (18, 11)]             # leur coin, deux pixels sur deux


def courbe():
    """Le trait du logo, en points serrés, à sa place dans l'icône."""
    d = re.search(r'<path d="([^"]+)"', open(SVG).read())[1]
    points, ici, c = [], None, 0
    mots = re.findall(r'[MC]|-?[\d.]+', d)
    while c < len(mots):
        lettre = mots[c]
        c += 1
        v = []
        while c < len(mots) and mots[c] not in 'MC':
            v.append(float(mots[c]))
            c += 1
        if lettre == 'M':
            ici = (v[0], v[1])
            points.append(ici)
            continue
        for k in range(0, len(v), 6):
            (x0, y0), (x1, y1, x2, y2, x3, y3) = ici, v[k:k + 6]
            for i in range(1, 41):
                t, u = i / 40, 1 - i / 40
                points.append((u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3, u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3))
            ici = (x3, y3)
    haut = min(y for _, y in points)
    return [((x - 16) * ECHELLE + N / 2, (y - haut) * ECHELLE + HAUT + TRAIT / 2) for x, y in points]


def dans_le_carre(x, y, r=6.5):
    x, y = abs(x - N / 2), abs(y - N / 2)
    b = N / 2 - 1
    return x <= b and y <= b and (x <= b - r or y <= b - r or (x - b + r) ** 2 + (y - b + r) ** 2 <= r * r)


def image():
    """Chaque pixel : 0 transparent, 1 (noir) à 14 (blanc)."""
    P = courbe()
    img = [[0] * N for _ in range(N)]
    for y in range(N):
        for x in range(N):
            if not dans_le_carre(x + 0.5, y + 0.5):
                continue
            proches = [(a, b) for a, b in P if abs(a - x - 0.5) < 3 and abs(b - y - 0.5) < 3]
            pleins = 0
            for i in range(FIN * FIN if proches else 0):
                a, b = x + (i % FIN + 0.5) / FIN, y + (i // FIN + 0.5) / FIN
                pleins += any((a - c) ** 2 + (b - e) ** 2 <= TRAIT * TRAIT / 4 for c, e in proches)
            img[y][x] = 1 + round(13 * (pleins / (FIN * FIN)) ** 0.8)       # (un peu relevé : un trait gris se perd sur l'écran d'une DS)
    for x, y in YEUX:
        for k in range(4):
            img[y + k // 2][x + k % 2] = 14
    return img


def gif(img):
    codes, plats = [], [15 if v == 0 else v for r in img for v in r]
    for k in range(0, len(plats), 12):
        codes += [16] + plats[k:k + 12]
    bits, n, octets = 0, 0, bytearray()
    for c in codes + [17]:
        bits |= c << n
        n += 5
        while n >= 8:
            octets.append(bits & 255)
            bits, n = bits >> 8, n - 8
    if n:
        octets.append(bits & 255)
    gris = [(0,) * 3] + [(round(round(31 * k / 13) * 255 / 31),) * 3 for k in range(14)] + [(0,) * 3]
    blocs = b''.join(bytes((len(octets[k:k + 255]),)) + bytes(octets[k:k + 255]) for k in range(0, len(octets), 255))
    return (b'GIF89a' + struct.pack('<HHBBB', N, N, 0xE3, 0, 0) + b''.join(bytes(c) for c in gris) + b'\x21\xF9\x04\x09\x00\x00\x0F\x00'
            + b'\x2C' + struct.pack('<HHHHB', 0, 0, N, N, 0) + b'\x04' + blocs + b'\x00\x3B')


sortie, octets = os.path.join(ICI, '../icon.gif'), gif(image())
if '--verifier' in sys.argv:
    meme = os.path.exists(sortie) and open(sortie, 'rb').read() == octets
    print("l'icône est à jour" if meme else "l'icône n'est pas à jour : python3 pieuvre/outils/icone.py")
    sys.exit(not meme)
open(sortie, 'wb').write(octets)
