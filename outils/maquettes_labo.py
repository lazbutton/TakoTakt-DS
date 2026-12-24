#!/usr/bin/env python3
# TakoTakt Lab : les maquettes de l'éditeur de sons pour la DS, pour une toile
# Design de Claude (« Maquettes TakoTakt Lab »). Elles ont servi de cahier des
# charges à la ROM (labo/) et font encore foi pour ses écrans.
#
# Le Lab est une ROM à part. On y façonne un son, on l'enregistre sur la
# carte, TakoTakt DS le reprend. Ses textes sont en anglais ; son écran est
# sombre, monochrome et minimal : des gris de la grille 15 bits de la DS, du
# blanc pour ce qui est choisi ou allumé, aucune couleur.
#
# Deux étages : SYNTH, le synthé de TakoTakt DS (ses 40 réglages, rejoués en
# direct là-bas), et PUSH, ce que seul le Lab calcule (un empilement de voix,
# du mouvement, un chorus, un espace, un ton). Un module de PUSH allumé, et le
# son sort en sample au lieu de réglages.
#
# Comme les autres maquettes : chaque planche montre les deux écrans
# (256 × 192) à l'échelle 2, l'un sur l'autre, avec 12 px de charnière ; les
# polices sont celles de la ROM (Inter en bitmap : 9, 9 capitales, 11, 12, 16,
# 24) ; rien qui ne se dessine pas sur la DS (rectangles, arrondis de 8 au
# plus, traits d'un pixel, ni dégradé ni transparence).
#
#   python3 outils/maquettes_labo.py
#
# écrit build/maquettes-labo/project/ (canvas.json et un .dc.html par planche,
# à envoyer sur la toile) et build/maquettes-labo/apercu.html pour les
# regarder d'ici.
import datetime
import json
import math
import os
import sys
import random
import shutil

import maquettes as M
import maquettes_modes as D
import maquettes_proposition as P

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(os.path.dirname(ICI), 'build', 'maquettes-labo')
PROJET = os.path.join(RACINE, 'project')
S = 2
L = 256
esc = P.esc


# ---------------------------------------------------------------------------
# Les teintes : des gris de la grille de la DS (0 à 31), rien d'autre.

def g(n):
    return P.gris(n)


NOIR = g(0)         # le fond des deux écrans
NUIT = g(2)         # une touche du clavier, une ligne de liste au repos
FOND = g(4)         # la charnière, un bouton second
FILET = g(6)        # les filets, la piste d'une jauge
MARQUE = g(12)      # ce qui est éteint mais doit se voir : un contour, un réglage sans objet
SECOND = g(18)      # les noms des réglages, ce qui attend
TEXTE = g(26)       # les valeurs
BLANC = g(31)       # ce qui est choisi, allumé, tenu

# La hauteur des capitales de chaque police, pour poser un texte par son haut.
CAP = {'c': 7, 'p': 7, 't': 8, 'f': 9, 'ti': 12, 'g': 17}


def t(x, y, f, col, s, extra=''):
    return P.tx(x, y + CAP[f], f, col, s, extra)


def tc(x, y, w, f, col, s):
    return P.tx_c(x, y + CAP[f], w, f, col, s)


def td(xd, y, f, col, s, W=L):
    return P.tx_d(xd, y + CAP[f], f, col, s, W=W)


def hl(x, y, w, col=FILET):
    return P.rect(x, y, w, 1, col)


def vl(x, y, h, col=FILET):
    return P.rect(x, y, 1, h, col)


def cadre(x, y, w, h, col=BLANC, r=0):
    return P.boite(x, y, w, h, '', None, r, P.contour(col))


def mot(f, col, s):
    return f'<span style="{P.spol(f)}; color: {col}">{esc(s)}</span>'


def pastille(plein, col=TEXTE, d=6):
    fond = f'background: {col}' if plein else f'box-shadow: inset 0 0 0 {S}px {col}'
    return f'<span style="display: block; width: {d * S}px; height: {d * S}px; border-radius: {d * S // 2}px; {fond}"></span>'


def rang(x, y, items, droite=False, gap=4, h=12):
    """Des morceaux sur une ligne, centrés en hauteur ; x est le bord gauche, ou le droit."""
    p = f'right: {(L - x) * S:g}px' if droite else f'left: {x * S:g}px'
    return (f'<div style="position: absolute; {p}; top: {y * S:g}px; height: {h * S:g}px; display: flex; '
            f'align-items: center; gap: {gap * S:g}px; white-space: nowrap">{"".join(items)}</div>')


def btn(x, y, w, h, inner, label, courant=False):
    return P.bouton_libre(x, y, w, h, inner, label=label, courant=courant)


# Dessins (SVG, en pixels de la DS)

def pl(pts, col=BLANC, ep=1, tirets=None):
    d = f' stroke-dasharray="{tirets}"' if tirets else ''
    return (f'<polyline points="{P.points(pts)}" fill="none" stroke="{col}" stroke-width="{ep}" '
            f'stroke-linejoin="round" stroke-linecap="round"{d}></polyline>')


def seg(x0, y0, x1, y1, col=FILET, ep=1, tirets=None):
    d = f' stroke-dasharray="{tirets}"' if tirets else ''
    return f'<line x1="{x0:g}" y1="{y0:g}" x2="{x1:g}" y2="{y1:g}" stroke="{col}" stroke-width="{ep}"{d}></line>'


def aire(pts, col):
    return f'<polygon points="{P.points(pts)}" fill="{col}"></polygon>'


def poignee(x, y, plein=True, c=3):
    """Ce qu'on attrape au stylet : un carré de 7."""
    return (f'<rect x="{x - c:g}" y="{y - c:g}" width="{2 * c + 1}" height="{2 * c + 1}" '
            f'fill="{BLANC if plein else NOIR}" stroke="{BLANC}" stroke-width="1"></rect>')


def point(x, y, r=1.5, col=BLANC):
    return f'<circle cx="{x:g}" cy="{y:g}" r="{r:g}" fill="{col}"></circle>'


def carreau(x, y, w, h, col):
    return f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" fill="{col}"></rect>'


# Ondes, de 0 à 1 vers −1 à 1

def scie(p):
    return 2 * p - 1


def carre(p, larg=0.5):
    return 1.0 if p < larg else -1.0


def tri(p):
    return 1 - 4 * abs(p - 0.5)


def sinus(p):
    return math.sin(2 * math.pi * p)


def onde(f, w, h, cycles=2, x0=0, y0=0, n=None, marge=3):
    n = n or int(w * 2)
    v = [f((i * cycles / n) % 1.0) for i in range(n + 1)]
    crete = max(1.0, max(abs(x) for x in v))     # une onde qui dépasse est ramenée dans son cadre
    return [(x0 + i * w / n, y0 + h / 2 - v[i] / crete * (h / 2 - marge)) for i in range(n + 1)]


def nappe(coupe=3.2, desaccord=1.006, harmo=14, ronde=0.0):
    """Deux scies un peu désaccordées derrière un passe-bas : ce que montre l'oscilloscope."""
    def f(p):
        s = 0.0
        for k in range(1, harmo + 1):
            a = 1 / k / (1 + (k / coupe) ** 2)
            s += a * (math.sin(2 * math.pi * k * p) + 0.85 * math.sin(2 * math.pi * k * p * desaccord + 0.9 + ronde))
        return s * 0.62
    return f


# ---------------------------------------------------------------------------
# L'écran du haut : ce qu'on entend. Il ne se touche pas.
#
#   0 – 17    le nom du son, et sa forme (PATCH ou SAMPLE)
#   22 – 122  la vue : onde, spectre, niveau, mouvement, largeur, zones
#   127 – 174 le réglage tenu, écrit en grand
#   177 – 191 la chaîne (six modules du synthé, cinq de PUSH) et le niveau

MODULES_SYNTH = ['OSC', 'MIX', 'FILTER', 'ENV', 'LFO', 'AMP']
MODULES_PUSH = ['STACK', 'MOTION', 'CHORUS', 'SPACE', 'TONE']


def vue(titre, corps, droite=''):
    s = t(8, 24, 'c', SECOND, titre)
    if droite:
        s += td(248, 24, 'c', SECOND, droite)
    return s + P.dessin(8, 34, 240, 88, corps)


def haut(nom, la_vue, lecture=None, module=None, allumes=(), forme='patch', taille='', modifie=False,
         niveau=0.55, bandeau=None):
    s = rang(8, 3, [mot('f', BLANC, nom)] + ([mot('c', SECOND, 'EDITED')] if modifie else []), gap=6)
    s += rang(248, 3, [pastille(forme == 'sample'), mot('c', TEXTE, forme.upper())]
              + ([mot('c', SECOND, taille)] if taille else []), droite=True)
    s += hl(8, 18, 240)
    s += la_vue
    s += hl(8, 126, 240)
    if bandeau:
        s += P.rect(8, 131, 240, 40, BLANC)
        s += t(14, 136, 'c', NOIR, bandeau[0]) + t(14, 149, 'ti', NOIR, bandeau[1])
    elif lecture:
        nom_r, val, unite, notes, frac = lecture
        s += t(8, 132, 'c', SECOND, nom_r)
        f = 'g' if len(val) <= 9 else 'ti'
        s += P.ligne(8, 164 if f == 'g' else 161, [P.sp(f, BLANC, val)] + ([P.sp('ti', SECOND, unite, 4)] if unite else []))
        for k, n in enumerate(notes):
            assert len(n) <= 24, n
            s += td(248, 132 + k * 11, 'p', SECOND, n)
        if frac is not None:
            s += hl(8, 171, 240) + P.rect(8, 170, max(1, round(240 * frac)), 3, BLANC)
    s += hl(8, 176, 240)
    for i in range(len(MODULES_SYNTH)):
        x = 8 + i * 9
        s += P.rect(x, 182, 5, 5, BLANC) if module == i else cadre(x, 182, 5, 5, MARQUE)
    for j, m in enumerate(MODULES_PUSH):
        x = 8 + 6 * 9 + 7 + j * 9
        ici = module == 6 + j
        if m in allumes:
            s += P.rect(x, 182, 5, 5, BLANC if ici else SECOND)
        else:
            s += cadre(x, 182, 5, 5, BLANC if ici else MARQUE)
    s += hl(200, 184, 48) + P.rect(200, 183, round(48 * niveau), 3, BLANC)
    return s


def lire(nom, val, unite='', notes=(), frac=None):
    return (nom, val, unite, notes, frac)


# Les vues

def vue_onde(f=None, cycles=2, titre='WAVE'):
    f = f or nappe()
    corps = seg(0, 44, 240, 44) + pl(onde(f, 240, 80, cycles, 0, 4), ep=1.2)
    return vue(titre, corps, 'A3 · 220 HZ')


def xf(hz, w=240):
    """La place d'une fréquence, de 20 Hz à 20 kHz, en échelle logarithmique."""
    return w * math.log(hz / 20) / math.log(1000)


def bas12(hz, fc, reso):
    r = hz / fc
    d = 2 - 1.9 * reso
    return -10 * math.log10((1 - r * r) ** 2 + (r * d) ** 2)


def vue_spectre(fc=552, reso=0.16, courbe=None, fondamentale=110, titre='SPECTRUM', notes=3):
    corps = ''
    for hz in (100, 1000, 10000):
        corps += seg(xf(hz), 0, xf(hz), 88)
    rng = random.Random(7)
    for note in range(notes):
        f0 = fondamentale * (1, 1.498, 2.0)[note % 3]
        for k in range(1, 60):
            hz = f0 * k
            if hz > 18000:
                break
            db = -20 * math.log10(k) + (courbe(hz) if courbe else bas12(hz, fc, reso)) - 3 * note + rng.uniform(-2, 2)
            hauteur = max(0, min(84, 84 + db * 1.25))
            if hauteur > 1:
                corps += seg(xf(hz), 88, xf(hz), 88 - hauteur, SECOND if note else TEXTE)
    pts = []
    for i in range(121):
        hz = 20 * 1000 ** (i / 120)
        db = courbe(hz) if courbe else bas12(hz, fc, reso)
        pts.append((i * 2, max(2, min(86, 30 - db * 1.25))))
    corps += pl(pts, ep=1.2)
    return vue(titre, corps, '20 HZ – 20 K')


def vue_niveau(a=0.33, d=0.68, s_=0.79, r=0.98, titre='LEVEL'):
    """Le volume de ce qui joue, dans le temps : trois secondes, la note lâchée à 1,6 s."""
    corps = ''
    for sec in range(4):
        corps += seg(sec * 78, 0, sec * 78, 88)
    pts, x = [(0, 86)], 0
    for i in range(40):
        u = (i + 1) / 40
        pts.append((a * 78 * u, 86 - 80 * u))
    for i in range(40):
        u = (i + 1) / 40
        pts.append((a * 78 + d * 78 * u * 0.6, 6 + 80 * (1 - s_) * (1 - math.exp(-4 * u)) / (1 - math.exp(-4))))
    tenue = 1.6 * 78
    pts.append((tenue, 6 + 80 * (1 - s_)))
    for i in range(40):
        u = (i + 1) / 40
        pts.append((tenue + r * 78 * u, 86 - 80 * s_ * math.exp(-5 * u)))
    corps += aire(pts + [(pts[-1][0], 87), (0, 87)], FILET) + pl(pts, ep=1.2)
    corps += seg(tenue, 0, tenue, 88, SECOND, tirets='2 3')
    return vue(titre, corps, '3 S')


def vue_mouvement(courbes, titre='MOTION', droite='ONE LOOP · 4 S'):
    """Ce que le son fait dans le temps d'une boucle : une courbe par mouvement."""
    corps = seg(0, 44, 240, 44) + seg(0, 0, 0, 88) + seg(239.5, 0, 239.5, 88)
    for k, (f, cycles, ampl) in enumerate(courbes):
        pts = [(i, 44 - f((i * cycles / 240) % 1.0) * ampl) for i in range(241)]
        corps += pl(pts, BLANC if k == 0 else SECOND, 1.2, None if k == 0 else '3 3')
    corps += point(86, 44 - courbes[0][0]((86 * courbes[0][1] / 240) % 1.0) * courbes[0][2], 2.5)
    return vue(titre, corps, droite)


def vue_champ(largeur=0.25, titre='FIELD', n=260, graine=3):
    """La largeur : la gauche contre la droite. Une ligne droite, c'est du mono."""
    corps = seg(120 - 44, 88, 120 + 44, 0) + seg(120 + 44, 88, 120 - 44, 0)
    rng = random.Random(graine)
    for _ in range(n):
        m, c = rng.gauss(0, 0.33), rng.gauss(0, 0.33) * largeur
        x, y = 120 + c * 150, 44 - m * 74
        if 0 < x < 240 and 0 < y < 88:
            corps += carreau(x, y, 1, 1, BLANC)
    s = vue(titre, corps, f'WIDTH {round(largeur * 100)} %')
    return s + t(60, 112, 'c', SECOND, 'L') + t(190, 112, 'c', SECOND, 'R')


def vue_portrait(famille, lignes, f=None):
    corps = pl(onde(f or nappe(), 240, 46, 2, 0, 0), ep=1.2)
    s = vue(famille, corps)
    for k, (a, b) in enumerate(lignes):
        s += t(8, 90 + k * 11, 'c', SECOND, a) + td(248, 90 + k * 11, 'p', TEXTE, b)
    return s


def touches_piano(x0, y0, w, h, de=24, a=84, plein=()):
    """Un clavier en traits : de et a sont des notes MIDI (60 = C3)."""
    blanches = [n for n in range(de, a + 1) if n % 12 in (0, 2, 4, 5, 7, 9, 11)]
    pas = w / len(blanches)
    corps, xs = '', {}
    for i, n in enumerate(blanches):
        xs[n] = x0 + i * pas
        corps += f'<rect x="{x0 + i * pas:.2f}" y="{y0}" width="{pas:.2f}" height="{h}" fill="{TEXTE if n in plein else NOIR}" stroke="{MARQUE}" stroke-width="0.5"></rect>'
    for n in range(de, a):
        if n % 12 in (1, 3, 6, 8, 10):
            x = xs[n - 1] + pas * 0.68
            corps += carreau(x, y0, pas * 0.64, h * 0.58, MARQUE)
            xs[n] = x
    return corps, xs, pas


def vue_zones(zones, bas_=36, haut_=72, titre='ZONES'):
    """Les zones d'un sample sur le clavier, de C1 à C6 : une note rendue par zone, les autres transposées."""
    corps, xs, pas = touches_piano(0, 56, 240, 30, 24, 84)
    x0, x1 = xs[bas_], xs[haut_] + pas
    n = len(zones)
    for i, note in enumerate(zones):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        corps += f'<rect x="{a:.2f}" y="14" width="{b - a - 2:.2f}" height="30" fill="none" stroke="{BLANC}" stroke-width="1"></rect>'
        corps += pl([(a + 4 + k * (b - a - 10) / 30, 29 - 9 * math.sin(k * 0.9 + i) * math.exp(-k / 26)) for k in range(31)], SECOND)
        corps += seg(xs[note] + pas / 2, 44, xs[note] + pas / 2, 56, BLANC)
    s = vue(titre, corps, f'{n} ZONES')
    for i, note in enumerate(zones):
        a = x0 + (x1 - x0) * i / n
        s += t(8 + a + 3, 37, 'c', TEXTE, nom_note(note))
    return s


NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def nom_note(n):
    return f'{NOTES[n % 12]}{n // 12 - 2}'


def vue_rendu(avance=1.0, titre='RENDER', droite='1.0 S + 4.0 S'):
    """Le sample d'une zone : sa tête (l'attaque), puis la boucle."""
    rng = random.Random(11)
    corps = seg(0, 44, 240, 44)
    tete = 48
    fin = round(240 * avance)
    for x in range(0, fin, 2):
        if x < tete:
            amp = 34 * (x / tete) ** 0.6
        else:
            amp = 30 + 5 * math.sin((x - tete) / 192 * 2 * math.pi) + rng.uniform(-3, 3)
        corps += seg(x + 0.5, 44 - amp, x + 0.5, 44 + amp, TEXTE)
    corps += seg(tete, 0, tete, 88, BLANC, tirets='2 2') + seg(239.5, 0, 239.5, 88, BLANC, tirets='2 2')
    s = vue(titre, corps, droite)
    return s + t(12, 114, 'c', SECOND, 'HEAD') + t(60, 114, 'c', SECOND, 'LOOP')


# ---------------------------------------------------------------------------
# L'écran du bas : ce qu'on touche.
#
#   0 – 21    le rail : les pages du lieu
#   26 – 158  la page : un graphe qu'on attrape, des cases
#   162 – 191 les cinq lieux, et la lecture

LIEUX = ['SOUND', 'SYNTH', 'PUSH', 'PLAY', 'EXPORT']


def bas(lieu, rail, sel, corps, joue=False, allumes=()):
    s = ''
    n = len(rail)
    w = 240 / n
    for i, nom in enumerate(rail):
        choisi = i == sel
        col = BLANC if choisi else (TEXTE if nom in allumes else SECOND)
        inner = P.tx_c(0, 8 + CAP['c'], w, 'c', col, nom)
        if nom in allumes:
            inner += P.rect(w / 2 - 1.5, 2, 3, 3, BLANC)
        if choisi:
            inner += P.rect(w / 2 - 10, 20, 20, 2, BLANC)
        s += btn(8 + i * w, 0, w, 22, inner, nom.capitalize(), choisi)
    s += hl(0, 22, L) + corps + hl(0, 162, L)
    nav = ''
    for i, nom in enumerate(LIEUX):
        choisi = nom == lieu
        inner = P.tx_c(0, 12 + CAP['c'], 44, 'c', BLANC if choisi else SECOND, nom)
        if choisi:
            inner += P.rect(12, 0, 20, 2, BLANC)
        nav += btn(4 + i * 44, 162, 44, 30, inner, nom.capitalize(), choisi)
    s += f'<nav aria-label="Places">{nav}</nav>'
    if joue:
        ic = P.boite(0, 0, 24, 22, P.rect(8, 7, 8, 8, NOIR), BLANC, 3)
    else:
        ic = P.dessin(0, 0, 24, 22, f'<polygon points="9,6 17,11 9,16" fill="{BLANC}"></polygon>')
    return s + btn(228, 166, 24, 22, ic, 'Stop' if joue else 'Play')


def jauge(j, f=False):
    """La jauge d'une case, un pixel sous la valeur : pleine, autour du milieu, ou à crans."""
    if not j:
        return ''
    genre = j[0]
    if genre == 'bar':
        return hl(0, 25, 52) + P.rect(0, 25, max(1, round(52 * j[1])), 1, BLANC)
    if genre == 'bip':
        x = round(52 * j[1])
        return hl(0, 25, 52) + P.rect(26, 23, 1, 3, MARQUE) + P.rect(min(26, x), 25, max(1, abs(x - 26)), 1, BLANC)
    n, i = j[1], j[2]
    s, w = '', (52 - (n - 1) * 2) / n
    for k in range(n):
        s += P.rect(round(k * (w + 2)), 24 if k == i else 25, max(1, round(w)), 2 if k == i else 1, BLANC if k == i else FILET)
    return s


def cel(nom, val, j=None, off=False):
    return dict(nom=nom, val=val, j=j, off=off)


def cellules(cels, focus=None, y0=101, pas=29):
    """Jusqu'à huit cases de réglage : le nom, la valeur, une jauge d'un pixel. La croix en tient une (le cadre)."""
    s = ''
    for i, c in enumerate(cels):
        if c is None:
            continue
        x, y = 8 + 60 * (i % 4), y0 + pas * (i // 4)
        f = i == focus
        cn, cv = (BLANC, BLANC) if f else ((SECOND, SECOND) if c['off'] else (SECOND, TEXTE))
        inner = P.tx(0, 1 + CAP['c'], 'c', cn, c['nom']) + P.tx(0, 11 + CAP['f'], 'f', cv, '–' if c['off'] else c['val'])
        inner += '' if c['off'] else jauge(c['j'], f)
        if f:
            inner += cadre(-4, -2, 60, 31, BLANC, 2)
        s += btn(x, y, 52, 27, inner, f'{c["nom"].capitalize()} : {c["val"]}', f)
    return s


def graphe(corps, h=68, y=28):
    return P.dessin(8, y, 240, h, corps)


def inter(allume, x=220, y=27):
    """L'interrupteur d'un module de PUSH : allumé, le son devient un sample."""
    if allume:
        inner = P.boite(0, 4, 28, 13, P.tx_c(0, 3 + CAP['c'], 28, 'c', NOIR, 'ON'), BLANC, 6)
    else:
        inner = P.boite(0, 4, 28, 13, P.tx_c(0, 3 + CAP['c'], 28, 'c', SECOND, 'OFF'), None, 6, P.contour(MARQUE))
    return btn(x, y, 28, 22, inner, 'On' if allume else 'Off')


def bouton(x, y, w, h, texte, primaire=False, label=None):
    """Un bouton : plein et blanc pour ce qui s'engage (un seul par écran), en contour sinon."""
    if primaire:
        inner = P.boite(0, 0, w, h, P.tx_c(0, (h - CAP['c']) / 2 + CAP['c'], w, 'c', NOIR, texte), BLANC, 3)
    else:
        inner = P.boite(0, 0, w, h, P.tx_c(0, (h - CAP['c']) / 2 + CAP['c'], w, 'c', TEXTE, texte), None, 3, P.contour(MARQUE))
    return btn(x, y, w, h, inner, label or texte.capitalize())


def ligne_liste(y, gauche, droite='', focus=False, marque=None, h=24, x=8, w=240, sous=''):
    """Une ligne de liste. marque : 'plein' (ce son est chargé, ou c'est un sample), 'creux' (un patch)."""
    inner = ''
    xt = 4
    if marque:
        inner += (P.rect(4, h / 2 - 3, 6, 6, BLANC if focus else TEXTE, 3) if marque == 'plein'
                  else P.boite(4, h / 2 - 3, 6, 6, '', None, 3, P.contour(BLANC if focus else SECOND)))
        xt = 16
    inner += P.tx(xt, (h - CAP['t']) / 2 + CAP['t'], 't', BLANC if focus else TEXTE, gauche)
    if sous:
        inner += P.tx(xt + 4 + 6.2 * len(gauche), (h - CAP['p']) / 2 + CAP['p'], 'p', SECOND, sous)
    if droite:
        inner += P.tx_d(w - 4, (h - CAP['c']) / 2 + CAP['c'], 'c', TEXTE if focus else SECOND, droite, W=w)
    inner += cadre(0, 0, w, h, BLANC, 2) if focus else hl(0, h - 1, w)
    return btn(x, y, w, h, inner, gauche, focus)


# ---------------------------------------------------------------------------
# Les deux écrans

def ecran(h, b, titre):
    return (f'<main aria-label="{esc(titre)}" style="position: relative; width: 512px; height: 780px; '
            f'background: {FOND}; font-family: Inter, system-ui, sans-serif; overflow: hidden">'
            f'<section aria-label="Top screen" style="position: absolute; left: 0; top: 0; width: 512px; '
            f'height: 384px; background: {NOIR}; overflow: hidden">{h}</section>'
            f'<section aria-label="Touch screen" style="position: absolute; left: 0; top: 396px; width: 512px; '
            f'height: 384px; background: {NOIR}; overflow: hidden">{b}</section></main>')


# Le son que suivent les planches : « Pad chaud », retouché, poussé, devenu « Aurora ».
NOM = 'Pad chaud'
SYNTH = MODULES_SYNTH
PUSH = MODULES_PUSH


# ---------------------------------------------------------------------------
# SOUND : d'où part le son

FAMILLES = ['PADS', 'BASS', 'KEYS', 'LEADS', 'BELLS', 'PERC', 'FX']
NAPPES = ['Pad chaud', 'Cordes', 'Brume', 'Super scie', 'Pad FM', 'Chœur', 'Pad PWM', 'Aube']
RAIL_SOUND = ['LIBRARY', 'CARD', 'HISTORY', 'NEW']


def puces_familles(sel=0):
    s, x = '', 8
    for i, (f, w) in enumerate(zip(FAMILLES, (32, 32, 32, 40, 38, 36, 30))):
        choisi = i == sel
        inner = P.tx_c(0, 8 + CAP['c'], w, 'c', BLANC if choisi else SECOND, f)
        if choisi:
            inner += P.rect(w / 2 - 10, 19, 20, 1, BLANC)
        s += btn(x, 26, w, 22, inner, f.capitalize(), choisi)
        x += w
    return s


def portrait_pad():
    return vue_portrait('PADS · FACTORY', [('WAVES', 'Saw + Saw, +8 c'), ('FILTER', 'Low 552 Hz'), ('PLAYS', 'Poly, 1 voice a note')])


def sound_library():
    b = puces_familles(0)
    for i, nom in enumerate(NAPPES):
        x, y = (8 if i % 2 == 0 else 130), 52 + (i // 2) * 26
        b += ligne_liste(y, nom, focus=i == 0, marque='plein' if i == 0 else None, x=x, w=118)
    b += P.rect(250, 52, 2, 104, FILET) + P.rect(250, 52, 2, 76, SECOND)
    h = haut(NOM, portrait_pad(), lire('LOADED', 'Pad chaud', '', ('Touch a sound: it loads', 'and plays. Y: once more.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 0, b), 'Sound · Library')


def sound_new():
    b = t(8, 31, 'c', SECOND, 'START FROM')
    choix = [('INIT', 'One saw, filter open. Nothing else.'),
             ('RANDOM', 'A sound rolled inside musical bounds.'),
             ('FROM A PROJECT', 'The sound of a track in a TakoTakt DS project.'),
             ('RECORD', 'A take from the DS microphone.')]
    for i, (nom, quoi) in enumerate(choix):
        y = 42 + i * 29
        inner = P.tx(8, 4 + CAP['f'], 'f', BLANC if i == 3 else TEXTE, nom) + P.tx(8, 17 + CAP['p'], 'p', SECOND, quoi)
        inner += cadre(0, 0, 240, 27, BLANC, 2) if i == 3 else hl(0, 27, 240)
        b += btn(8, y, 240, 27, inner, nom.capitalize(), i == 3)
    h = haut(NOM, portrait_pad(), lire('NEW', 'Record', '', ('Changes not saved?', 'The Lab asks before', 'it loads another.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Sound · New')


def sound_projet():
    b = t(8, 31, 'c', SECOND, 'FROM A PROJECT') + td(248, 31, 'c', SECOND, 'FINAL · 4 TRACKS')
    pistes = [('Accords', 'Pad chaud'), ('Basse', 'Reese'), ('Arpège', 'Pluck'), ('Mélodie', 'Lead chant')]
    for i, (piste, son) in enumerate(pistes):
        b += ligne_liste(44 + i * 24, son, droite=piste.upper(), focus=i == 0)
    b += bouton(8, 142, 60, 18, 'BACK') + bouton(188, 142, 60, 18, 'LOAD', primaire=True)
    h = haut(NOM, portrait_pad(), lire('TRACK 1 OF FINAL', 'Pad chaud', '', ('The project is only', 'read: nothing in it', 'changes.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Sound · New · From a project')


CARTE = [('Aurora', 'SAMPLE · 654 K', 'plein'), ('Brume large', 'PATCH', 'creux'), ('Nuit blanche', 'SAMPLE · 393 K', 'plein'),
         ('Verre doux', 'PATCH', 'creux')]


def sound_card():
    b = t(8, 31, 'c', SECOND, 'ON THE CARD') + td(248, 31, 'c', SECOND, '4 SOUNDS · 1.0 M')
    for i, (nom, forme, marque) in enumerate(CARTE):
        b += ligne_liste(42 + i * 24, nom, droite=forme, focus=i == 1, marque=marque)
    b += bouton(8, 142, 56, 18, 'DELETE') + bouton(70, 142, 56, 18, 'RENAME') + bouton(192, 142, 56, 18, 'LOAD', primaire=True)
    v = vue_portrait('PADS · CARD', [('FORM', 'Patch, 40 settings'), ('FROM', 'Brume'), ('SAVED', 'From the Lab')], nappe(2.2, 1.012))
    h = haut(NOM, v, lire('ON THE CARD', 'Brume large', '', ('A filled dot: a sample.', 'A hollow dot: a patch.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 1, b), 'Sound · Card')


def sound_history():
    b = t(8, 31, 'c', SECOND, 'NEWEST FIRST') + td(248, 31, 'c', SECOND, 'X HELD: THE START')
    pas_ = [('Now', '', True), ('SPACE  On', 'PUSH', False), ('STACK  Voices 3 > 5', 'PUSH', False),
            ('CUTOFF  552 > 780 Hz', 'FILTER', False), ('Pad chaud loaded', 'START', False)]
    for i, (quoi, ou, ici) in enumerate(pas_):
        b += ligne_liste(42 + i * 23, quoi, droite=ou, focus=i == 3, marque='plein' if ici else None, h=22)
    h = haut(NOM, vue_spectre(552, 0.16), lire('GO BACK TO', 'Before cutoff', '', ('Touch a line: the sound', 'goes back to that', 'moment.')), modifie=True,
             allumes=('STACK', 'SPACE'), forme='sample', taille='654 K')
    return ecran(h, bas('SOUND', RAIL_SOUND, 2, b), 'Sound · History')


def sound_sans_carte():
    b = t(8, 31, 'c', SECOND, 'ON THE CARD')
    b += t(8, 62, 'ti', BLANC, 'No card.')
    b += t(8, 84, 't', SECOND, 'You can load, shape and play any sound.')
    b += t(8, 97, 't', SECOND, 'Saving needs a card: put one in, then')
    b += t(8, 110, 't', SECOND, 'touch CARD again.')
    b += bouton(172, 142, 76, 18, 'LOOK AGAIN')
    h = haut(NOM, portrait_pad(), lire('CARD', 'None', '', ('Nothing is lost: the', 'sound stays in the Lab.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 1, b), 'Sound · Card · no card')


def feuille(sur, titre, lignes, non, oui):
    """Une question avant un geste qui ne se défait pas : une phrase, deux boutons."""
    b = t(8, 34, 'c', SECOND, sur) + t(8, 50, 'ti', BLANC, titre)
    for k, (col, texte) in enumerate(lignes):
        b += t(8, 78 + k * 13, 't', col, texte)
    return b + bouton(8, 140, 70, 20, non) + bouton(178, 140, 70, 20, oui, primaire=True)


def sound_non_enregistre():
    b = feuille('BEFORE LOADING CORDES', 'Pad chaud has changes.',
                [(TEXTE, 'Save them first?'), (SECOND, 'Dropped changes do not come back:'),
                 (SECOND, 'HISTORY starts again with the new sound.')], 'DROP', 'SAVE FIRST')
    h = haut(NOM, vue_spectre(780, 0.16), lire('NOT SAVED', '3 changes', '', ('Cutoff, Stack, Space.', 'See HISTORY.')), modifie=True,
             allumes=ALL2, forme='sample', taille='≈ 654 K')
    return ecran(h, bas('SOUND', RAIL_SOUND, 0, b), 'Sound · Library · changes not saved')


def sound_supprimer():
    b = feuille('ON THE CARD', 'Delete Nuit blanche?',
                [(TEXTE, 'The sample leaves the card: 393 K back.'), (SECOND, 'A TakoTakt DS project that plays it'),
                 (SECOND, 'falls silent on that track.')], 'CANCEL', 'DELETE')
    v = vue_portrait('PADS · CARD', [('FORM', 'Sample, 3 zones'), ('SIZE', '393 K'), ('FROM', 'Aube')], nappe(1.6, 1.009))
    h = haut(NOM, v, lire('DELETE', 'Nuit blanche', '', ('A patch is copied into', 'the project. A sample', 'is not: it stays here.')))
    return ecran(h, bas('SOUND', RAIL_SOUND, 1, b), 'Sound · Card · delete')


def export_remplacer():
    b = feuille('ON THE CARD', 'Aurora is already there.',
                [(TEXTE, 'Replace it?'), (SECOND, 'Projects that play Aurora will play'),
                 (SECOND, 'the new one. Or go back and rename.')], 'BACK', 'REPLACE')
    h = haut(NOM, vue_rendu(1.0, 'THE SAMPLE · ZONE G2'), lire('SAVE AS', 'Aurora', '', ('takotakt/sons/', 'aurora.son', 'is already there.')), allumes=ALL2, forme='sample', taille='654 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 2, b), 'Export · Save · the name is taken')


# ---------------------------------------------------------------------------
# RECORD : le micro de la DS. Une prise devient la source du son, à la place des oscillateurs.

RAIL_REC = ['REC', 'MIX', 'FILTER', 'ENV', 'LFO', 'AMP']


def prise(n=120, graine=5, souffle=0.03):
    """Le volume d'une prise au micro, trait par trait : un silence, une voix qui attaque et s'éteint."""
    rng = random.Random(graine)
    amps = []
    for i in range(n):
        u = (i / n - 0.08) / 0.84
        if u < 0 or u > 1:
            amps.append(souffle * (0.6 + rng.random()))
            continue
        env = min(1, u / 0.05) * math.exp(-1.9 * max(0, u - 0.08)) * (0.78 + 0.22 * math.sin(u * 46))
        amps.append(max(souffle, env * (0.82 + 0.18 * rng.random())))
    return amps


def barres(amps, x0, y0, w, h, de=0.0, a=1.0):
    """Une prise en traits verticaux ; hors de [de, a], ce qui est coupé, en gris."""
    s, n = '', len(amps)
    for i, v in enumerate(amps):
        x = x0 + i * w / n + 0.5
        s += seg(x, y0 + h / 2 - v * h / 2, x, y0 + h / 2 + v * h / 2, TEXTE if de <= i / n <= a else MARQUE)
    return s


def vue_prise(titre, amps, droite='', de=0.0, a=1.0, tete=None, boucle=None):
    corps = seg(0, 44, 240, 44) + barres(amps, 0, 4, 240, 80, de, a)
    for i, v in enumerate(amps):
        if v >= 1.0:
            corps += carreau(i * 240 / len(amps) - 0.5, 0, 2, 2, BLANC) + carreau(i * 240 / len(amps) - 0.5, 86, 2, 2, BLANC)
    if boucle:
        corps += seg(240 * boucle[0], 0, 240 * boucle[0], 88, BLANC, tirets='2 2') + seg(240 * boucle[1], 0, 240 * boucle[1], 88, BLANC, tirets='2 2')
    if tete is not None:
        corps += seg(240 * tete, 0, 240 * tete, 88, BLANC)
    return vue(titre, corps, droite)


def bouton_micro(en_cours):
    """Le bouton d'enregistrement : on le tient au stylet, ou on tient A."""
    if en_cours:
        inner = P.boite(0, 0, 64, 44, P.rect(25, 15, 14, 14, NOIR, 2), BLANC, 8)
    else:
        inner = P.boite(0, 0, 64, 44, P.rect(25, 15, 14, 14, BLANC, 7), None, 8, P.contour(BLANC))
    return btn(96, 44, 64, 44, inner, 'Recording' if en_cours else 'Record', en_cours)


def record_pret():
    b = t(8, 31, 'c', SECOND, 'RECORD · THE DS MICROPHONE')
    b += bouton_micro(False) + tc(8, 93, 240, 'c', TEXTE, 'HOLD TO RECORD · A HELD RECORDS TOO')
    b += cellules([cel('LENGTH', '4 s', ('seg', 3, 1)), cel('START', 'Hold', ('seg', 2, 0)), cel('GAIN', 'Mid', ('seg', 4, 1))], y0=107)
    b += bouton(188, 140, 60, 18, 'BACK')
    calme = [0.03 + 0.05 * abs(math.sin(i * 0.7)) * (1 if i % 11 else 3) for i in range(120)]
    h = haut(NOM, vue_prise('MICROPHONE · LISTENING', calme, 'UP TO 4 S'),
             lire('LEVEL', '−18', 'dB', ('Sing, speak, hit', 'something. Stay under', 'the top of the meter.'), 0.55), niveau=0.3)
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Record · ready')


def record_en_cours():
    b = t(8, 31, 'c', SECOND, 'RECORD · THE DS MICROPHONE')
    b += bouton_micro(True) + tc(8, 93, 240, 'c', BLANC, 'RECORDING · RELEASE TO STOP')
    b += hl(8, 116, 240) + P.rect(8, 115, 84, 3, BLANC)
    b += t(8, 122, 'c', SECOND, '0') + td(248, 122, 'c', SECOND, '4.0 S')
    amps = prise()[:42] + [0.0] * 78
    h = haut(NOM, vue_prise('MICROPHONE · RECORDING', amps, 'UP TO 4 S', tete=0.35),
             lire('RECORDING', '1.4', 's', ('of 4.0 s', 'The phrase stops', 'while the mic is open.'), 0.35), niveau=0.8)
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Record · recording')


def record_prise():
    amps = prise()
    b = t(8, 31, 'c', SECOND, 'THE TAKE') + td(248, 31, 'c', SECOND, 'Y PLAYS IT')
    c = seg(0, 24, 240, 24) + barres(amps, 0, 2, 240, 44, 0.08, 0.92)
    c += seg(240 * 0.08, 0, 240 * 0.08, 48, BLANC, tirets='2 2') + seg(240 * 0.92, 0, 240 * 0.92, 48, BLANC, tirets='2 2')
    b += graphe(c, 48, 42)
    b += t(8, 100, 't', TEXTE, '2.1 s kept of 2.6 s.')
    b += t(8, 113, 't', SECOND, 'Silence cut at both ends, level brought up.')
    b += bouton(8, 140, 60, 18, 'AGAIN') + bouton(188, 140, 60, 18, 'KEEP', primaire=True)
    h = haut('Take 1', vue_prise('THE TAKE', amps, '2.1 S · 16 K', 0.08, 0.92),
             lire('TAKE', '2.1', 's', ('Peak −3 dB before,', 'full level now.', 'KEEP: shape it.')), forme='sample', taille='69 K')
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Record · the take')


def synth_rec():
    amps = prise()
    de, a, boucle = 0.13, 0.86, 0.47
    c = seg(0, 30, 240, 30) + barres(amps, 0, 6, 240, 48, de, a)
    c += seg(240 * de, 2, 240 * de, 58, BLANC) + poignee(240 * de, 4, plein=False)
    c += seg(240 * a, 2, 240 * a, 58, BLANC) + poignee(240 * a, 4, plein=False)
    c += seg(240 * boucle, 62, 240 * a, 62, BLANC) + seg(240 * boucle, 58, 240 * boucle, 66, BLANC) + seg(240 * a, 58, 240 * a, 66, BLANC)
    c += poignee(240 * boucle, 62)
    b = graphe(c)
    b += td(8 + 240 * boucle - 8, 87, 'c', SECOND, 'LOOP')
    b += cellules([cel('START', '0.12 s', ('bar', 0.13)), cel('END', '1.86 s', ('bar', 0.86)), cel('ROOT', 'A3', ('bar', 0.55)),
                   cel('FINE', '−12 c', ('bip', 0.38)), cel('REVERSE', 'Off', ('seg', 2, 0)), cel('LOOP', 'On', ('seg', 3, 1)),
                   cel('LOOP AT', '0.90 s', ('bar', 0.47)), cel('XFADE', '40 ms', ('bar', 0.2))], focus=6)
    h = haut('Take 1', vue_prise('THE RECORDING', amps, '1.7 S · 16 K', de, a, tete=0.62, boucle=(boucle, a)),
             lire('LOOP AT', '0.90', 's', ('The end fades into', 'this point over XFADE:', 'no click at the seam.'), 0.47),
             module=0, forme='sample', taille='56 K', modifie=True)
    return ecran(h, bas('SYNTH', RAIL_REC, 0, b, joue=True), 'Synth · Rec · the recording as the source')


def record_trop_fort():
    amps = [min(1.0, v * 1.5) for v in prise()]
    b = t(8, 31, 'c', SECOND, 'THE TAKE') + td(248, 31, 'c', SECOND, 'Y PLAYS IT')
    c = seg(0, 24, 240, 24) + barres(amps, 0, 2, 240, 44, 0.08, 0.92)
    b += graphe(c, 48, 42)
    b += t(8, 100, 't', BLANC, 'Too loud: the take clips.')
    b += t(8, 113, 't', SECOND, 'AGAIN records with GAIN one step lower.')
    b += bouton(8, 140, 84, 18, 'KEEP ANYWAY') + bouton(188, 140, 60, 18, 'AGAIN', primaire=True)
    h = haut('Take 1', vue_prise('THE TAKE', amps, '2.1 S · 16 K', 0.08, 0.92),
             lire('PEAK', 'Clipped', '', ('The top of the wave is', 'cut flat where marked:', 'it will sound harsh.')), forme='sample', taille='69 K', niveau=1.0)
    return ecran(h, bas('SOUND', RAIL_SOUND, 3, b), 'Record · the take is too loud')


def synth_mix_prise():
    c = seg(8, 24, 100, 24, MARQUE, tirets='2 3')
    for x in (132, 164):
        c += seg(x, 8, x, 52, FILET) + carreau(x - 4, 51, 9, 2, BLANC)
    c += seg(196, 30, 240, 30, FILET) + seg(218, 8, 218, 52, FILET) + point(207, 27, 3) + point(229, 33, 3)
    b = graphe(c)
    b += tc(16, 62, 92, 'c', SECOND, 'THE TAKE ALONE')
    b += tc(126, 86, 28, 'c', SECOND, 'SUB') + tc(158, 86, 28, 'c', SECOND, 'NOISE') + tc(204, 86, 44, 'c', BLANC, 'UNISON')
    b += cellules([cel('MIX', '', off=True), cel('SUB', '0', ('bar', 0)), cel('NOISE', '0', ('bar', 0)),
                   cel('UNISON', '2 voices', ('seg', 4, 1)), cel('SPREAD', '16 c', ('bar', 0.32)), cel('STEREO', '90', ('bar', 0.71))], focus=3)
    h = haut('Take 1', vue_champ(0.42), lire('UNISON', '2', 'voices', ('The take played twice,', 'slightly apart: wider.', 'More than 4: STACK.'), 0.33),
             module=1, forme='sample', taille='56 K', modifie=True)
    return ecran(h, bas('SYNTH', RAIL_REC, 1, b), 'Synth · Mix · on a recording')


def export_prise():
    amps = prise()
    b = t(8, 32, 'c', SECOND, 'THIS SOUND GOES OUT AS')
    b += t(8, 46, 'g', BLANC, 'Sample')
    b += t(8, 76, 't', TEXTE, 'Your recording, as it is.')
    b += t(8, 91, 't', SECOND, 'TakoTakt DS plays it through its filter,')
    b += t(8, 104, 't', SECOND, 'envelopes and LFO: they stay editable.')
    b += t(8, 124, 'c', SECOND, '1.7 S · 16 K · 56 K ON THE CARD')
    b += bouton(188, 140, 60, 20, 'SAVE', primaire=True)
    h = haut('Take 1', vue_prise('THE RECORDING', amps, '1.7 S · 16 K', 0.13, 0.86, boucle=(0.47, 0.86)),
             lire('FORM', 'Sample', '', ('Nothing in PUSH is on:', 'the recording goes', 'out as it is.')), forme='sample', taille='56 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 0, b), 'Export · Form · a recording')


# ---------------------------------------------------------------------------
# SYNTH : le synthé de TakoTakt DS, ses 40 réglages en six modules


def synth_osc():
    c = f'<rect x="0.5" y="2.5" width="108" height="63" fill="none" stroke="{MARQUE}"></rect>'
    c += f'<rect x="131.5" y="2.5" width="108" height="63" fill="none" stroke="{MARQUE}"></rect>'
    c += pl(onde(scie, 96, 40, 2, 6, 20), ep=1.2) + pl(onde(scie, 96, 40, 2, 137.5, 20), SECOND)
    b = graphe(c)
    b += t(14, 34, 'c', TEXTE, '1 · SAW') + t(145, 34, 'c', TEXTE, '2 · SAW  +8 C')
    b += tc(117, 58, 22, 'c', BLANC, 'MIX')
    b += cellules([cel('WAVE 1', 'Saw', ('seg', 5, 0)), cel('WAVE 2', 'Saw', ('seg', 5, 0)), cel('SEMI', '0', ('bip', 0.5)),
                   cel('FINE', '+8 c', ('bip', 0.58)), cel('WIDTH', '0', ('bar', 0), off=True), cel('MODE', 'Mix', ('seg', 4, 0)),
                   cel('FM', '0', ('bar', 0), off=True), cel('ENV MOD', '0', ('bip', 0.5))], focus=3)
    h = haut(NOM, vue_onde(), lire('FINE', '+8', 'cents', ('−50 to +50', 'Osc 2 against osc 1:', 'the saws beat slowly.'), 0.58), module=0)
    return ecran(h, bas('SYNTH', SYNTH, 0, b), 'Synth · Osc')


def synth_mix():
    c = seg(8, 24, 100, 24, MARQUE) + seg(8, 20, 8, 28, MARQUE) + seg(100, 20, 100, 28, MARQUE) + poignee(54, 24)
    for x in (132, 164):
        c += seg(x, 8, x, 52, FILET) + carreau(x - 4, 51, 9, 2, BLANC)
    c += seg(196, 30, 240, 30, FILET) + seg(218, 8, 218, 52, FILET) + point(207, 27, 3) + point(229, 33, 3)
    b = graphe(c)
    b += t(16, 62, 'c', SECOND, 'OSC 1') + td(108, 62, 'c', SECOND, 'OSC 2')
    b += tc(126, 86, 28, 'c', SECOND, 'SUB') + tc(158, 86, 28, 'c', SECOND, 'NOISE') + tc(204, 86, 44, 'c', BLANC, 'UNISON')
    b += cellules([cel('MIX', '64', ('bar', 0.5)), cel('SUB', '0', ('bar', 0)), cel('NOISE', '0', ('bar', 0)),
                   cel('UNISON', '2 voices', ('seg', 4, 1)), cel('SPREAD', '16 c', ('bar', 0.32)), cel('STEREO', '90', ('bar', 0.71))], focus=3)
    h = haut(NOM, vue_champ(0.42), lire('UNISON', '2', 'voices', ('1 to 4, played live.', 'More than 4:', 'PUSH › STACK.'), 0.33), module=1, modifie=True)
    return ecran(h, bas('SYNTH', SYNTH, 1, b), 'Synth · Mix')


def courbe_filtre(fc, reso, h=68, w=240):
    pts = []
    for i in range(121):
        hz = 20 * 1000 ** (i / 120)
        pts.append((i * 2, max(3, min(h - 14, 26 - bas12(hz, fc, reso) * 1.05))))
    return pts


def bas_filter(fc, reso, val, tenu=False):
    pts = courbe_filtre(fc, reso)
    c = ''.join(seg(xf(hz), 0, xf(hz), 68) for hz in (100, 1000, 10000))
    c += aire(pts + [(240, 68), (0, 68)], NUIT) + pl(pts, ep=1.2)
    x = xf(fc)
    y = max(3, 26 - bas12(fc, fc, reso) * 1.05)
    c += seg(x, y, xf(fc * 2 ** (16 * 1.125 / 12)), y, SECOND, tirets='2 2') + seg(xf(fc * 2 ** (16 * 1.125 / 12)), y - 3, xf(fc * 2 ** (16 * 1.125 / 12)), y + 3, SECOND)
    c += poignee(x, y, c=4 if tenu else 3)
    if tenu:
        c += f'<rect x="{x - 9:g}" y="{y - 9:g}" width="19" height="19" fill="none" stroke="{BLANC}" stroke-width="1" stroke-dasharray="2 2"></rect>'
    b = graphe(c)
    b += t(10, 86, 'c', SECOND, '100') + t(8 + xf(1000) + 3, 86, 'c', SECOND, '1 K') + t(8 + xf(10000) + 3, 86, 'c', SECOND, '10 K')
    b += cellules([cel('TYPE', 'Low', ('seg', 3, 0)), cel('CUTOFF', val, ('bar', 0.47 if fc < 600 else 0.52)), cel('RESO', '20', ('bar', 0.16)),
                   cel('ENV', '+16', ('bip', 0.63)), cel('KEY', '64', ('bar', 0.5)), cel('VELO', '40', ('bar', 0.31)),
                   cel('DRIVE', '0', ('bar', 0))], focus=1)
    return b


def synth_filter():
    h = haut(NOM, vue_spectre(552, 0.16), lire('CUTOFF', '552', 'Hz', ('26 Hz to 16.7 kHz', 'Square: across, cutoff;', 'up, resonance.'), 0.47), module=2)
    return ecran(h, bas('SYNTH', SYNTH, 2, bas_filter(552, 0.16, '552 Hz')), 'Synth · Filter')


def synth_filter_tenu():
    h = haut(NOM, vue_spectre(780, 0.16), lire('CUTOFF', '780', 'Hz', ('Was 552 Hz.', 'Lift the stylus:', 'it stays.'), 0.52), module=2, modifie=True)
    return ecran(h, bas('SYNTH', SYNTH, 2, bas_filter(780, 0.16, '780 Hz', tenu=True), joue=True), 'Synth · Filter · the stylus holds the square')


def enveloppe(a, d, s_, r, x0=6, y0=6, h=56, w=228):
    xa = x0 + 14 + a * 40
    xd = xa + 14 + d * 40
    xs = max(xd + 20, x0 + w - 30 - r * 46)
    xr = min(x0 + w, xs + 14 + r * 46)
    ys = y0 + h * (1 - s_)
    return [(x0, y0 + h), (xa, y0), (xd, ys), (xs, ys), (xr, y0 + h)]


def synth_env():
    amp = enveloppe(0.33, 0.68, 0.79, 0.98)
    flt = enveloppe(0.47, 0.98, 0.47, 0.98)
    c = seg(0, 62, 240, 62) + aire(amp, NUIT) + pl(flt, SECOND, 1, '2 2') + pl(amp, ep=1.2)
    c += poignee(*amp[1]) + poignee(*amp[2], plein=False) + poignee(*amp[4], plein=False)
    b = graphe(c)
    b += rang(248, 27, [mot('c', BLANC, 'AMP'), mot('c', SECOND, 'FILTER')], droite=True, gap=8, h=10)
    b += cellules([cel('AMP A', '331 ms', ('bar', 0.63)), cel('AMP D', '683 ms', ('bar', 0.71)), cel('AMP S', '100', ('bar', 0.79)),
                   cel('AMP R', '982 ms', ('bar', 0.75)), cel('FLT A', '475 ms', ('bar', 0.67)), cel('FLT D', '982 ms', ('bar', 0.75)),
                   cel('FLT S', '60', ('bar', 0.47)), cel('FLT R', '982 ms', ('bar', 0.75))], focus=0)
    h = haut(NOM, vue_niveau(), lire('AMP ATTACK', '331', 'ms', ('1 ms to 10 s', 'Squares: attack, decay', 'and sustain, release.'), 0.63), module=3)
    return ecran(h, bas('SYNTH', SYNTH, 3, b), 'Synth · Env')


def synth_lfo():
    c = seg(0, 34, 132, 34) + pl(onde(tri, 132, 52, 2, 0, 8), ep=1.2) + point(46, 21, 2.5)
    for k, v in enumerate((0, 10 / 127, 0, 0)):
        x = 160 + k * 24
        c += seg(x, 8, x, 52, FILET) + carreau(x - 4, 52 - 44 * v - 1, 9, 2, BLANC)
    b = graphe(c)
    for k, nom in enumerate(('PIT', 'FLT', 'WID', 'TRM')):
        b += tc(8 + 148 + k * 24, 86, 24, 'c', BLANC if k == 1 else SECOND, nom)
    b += cellules([cel('SHAPE', 'Tri', ('seg', 5, 0)), cel('RATE', '0.33 Hz', ('bar', 0.31)), cel('PITCH', '0', ('bar', 0)),
                   cel('FILTER', '10', ('bar', 0.08)), cel('WIDTH', '0', ('bar', 0), off=True), cel('TREMOLO', '0', ('bar', 0))], focus=1)
    h = haut(NOM, vue_mouvement([(tri, 1.32, 14)], 'FILTER, MOVED BY THE LFO', 'FOUR SECONDS'),
             lire('RATE', '0.33', 'Hz', ('0.05 to 20 Hz', 'One turn every', '3 seconds.'), 0.31), module=4)
    return ecran(h, bas('SYNTH', SYNTH, 4, b), 'Synth · Lfo')


def synth_amp():
    c = f'<rect x="0.5" y="2.5" width="150" height="62" fill="none" stroke="{MARQUE}"></rect>'
    c += seg(75.5, 3, 75.5, 64, FILET, tirets='1 3') + poignee(75.5, 64 - 62 * 90 / 127)
    c += seg(174, 58, 236, 58, FILET) + carreau(174, 57, 62 * 40 / 127, 3, BLANC)
    b = graphe(c)
    b += t(12, 84, 'c', SECOND, 'L') + td(154, 84, 'c', SECOND, 'R') + t(182, 62, 'c', SECOND, 'ECHO SEND')
    b += t(182, 32, 'c', SECOND, 'ACROSS, PAN') + t(182, 42, 'c', SECOND, 'UP, VOLUME')
    b += cellules([cel('VOLUME', '90', ('bar', 0.71)), cel('PAN', 'Center', ('bip', 0.5)), cel('ECHO', '40', ('bar', 0.31)),
                   cel('GLIDE', 'Off', ('bar', 0)), cel('PLAY', 'Poly', ('seg', 3, 0))], focus=0)
    h = haut(NOM, vue_niveau(titre='LEVEL'), lire('VOLUME', '90', '', ('0 to 127', 'TakoTakt DS keeps', 'this volume.'), 0.71), module=5)
    return ecran(h, bas('SYNTH', SYNTH, 5, b), 'Synth · Amp')


def synth_compare():
    h = haut(NOM, vue_spectre(552, 0.16), module=2, modifie=True,
             bandeau=('X HELD · YOU HEAR THE START', 'Pad chaud, as loaded'))
    return ecran(h, bas('SYNTH', SYNTH, 2, bas_filter(780, 0.16, '780 Hz'), joue=True), 'Synth · X held: the sound as it was loaded')


# ---------------------------------------------------------------------------
# PUSH : ce que seul le Lab calcule. Un module allumé, et le son devient un sample.

def push_eteint():
    b = t(8, 34, 'ti', BLANC, 'Nothing is pushed.')
    b += t(8, 56, 't', SECOND, 'This sound is a patch: TakoTakt DS plays')
    b += t(8, 69, 't', SECOND, 'it live, setting by setting.')
    b += t(8, 90, 't', SECOND, 'Turn a module on and the Lab renders the')
    b += t(8, 103, 't', SECOND, 'sound instead: it becomes a sample.')
    for i, m in enumerate(PUSH):
        inner = P.tx_c(0, 4 + CAP['c'], 44, 'c', SECOND, m) + P.boite(8, 15, 28, 11, '', None, 5, P.contour(MARQUE))
        b += btn(10 + i * 48, 128, 44, 30, inner, f'{m.capitalize()} : off')
    h = haut(NOM, vue_onde(), lire('FORM', 'Patch', '', ('40 settings, 64 bytes.', 'Plays live in', 'TakoTakt DS.')), module=None)
    return ecran(h, bas('PUSH', PUSH, -1, b), 'Push · everything off')


ALL1 = ('STACK',)
ALL2 = ('STACK', 'SPACE')


def push_stack():
    c = seg(0, 36, 240, 36) + seg(120, 6, 120, 66, FILET, tirets='1 3')
    c += pl([(40, 52), (80, 44), (120, 36), (160, 28), (200, 20)], MARQUE, 1, '1 3')
    for k, (x, y) in enumerate(((120, 36), (80, 44), (160, 28), (40, 52))):
        c += point(x, y, 3.5 if k == 0 else 2.5)
    c += poignee(200, 20)
    b = graphe(c) + inter(True)
    b += t(12, 31, 'c', SECOND, 'UP, DETUNE') + t(12, 86, 'c', SECOND, 'L') + td(244, 86, 'c', SECOND, 'R')
    b += cellules([cel('VOICES', '5', ('seg', 7, 4)), cel('DETUNE', '18 c', ('bar', 0.36)), cel('WIDTH', '80', ('bar', 0.8)),
                   cel('DRIFT', '12', ('bar', 0.12)), cel('LOW OCT', '0', ('bar', 0)), cel('HIGH OCT', '20', ('bar', 0.2)),
                   cel('PHASE', 'Free', ('seg', 2, 0))], focus=0)
    h = haut(NOM, vue_champ(0.8), lire('VOICES A NOTE', '5', 'voices', ('1 to 7', '3 notes: 15 voices.', 'TakoTakt DS has 12.'), 0.67),
             module=6, allumes=ALL1, forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('PUSH', PUSH, 0, b, allumes=ALL1), 'Push · Stack')


def push_motion():
    c = seg(0, 38, 240, 38) + seg(0.5, 12, 0.5, 64, MARQUE) + seg(239.5, 12, 239.5, 64, MARQUE)
    c += pl([(i, 38 - 20 * math.sin(2 * math.pi * i / 240)) for i in range(241)], ep=1.2)
    c += pl([(i, 38 - 11 * tri((i * 3 / 240) % 1.0)) for i in range(241)], SECOND, 1, '3 3')
    c += poignee(60, 18)
    b = graphe(c) + inter(True)
    b += t(12, 31, 'c', SECOND, 'ONE LOOP · 4.0 S')
    b += cellules([cel('1 TO', 'Cutoff', ('seg', 5, 0)), cel('1 SHAPE', 'Sine', ('seg', 4, 0)), cel('1 TURNS', '1 a loop', ('seg', 6, 0)),
                   cel('1 DEPTH', '30', ('bar', 0.3)), cel('2 TO', 'Pan', ('seg', 5, 1)), cel('2 SHAPE', 'Tri', ('seg', 4, 1)),
                   cel('2 TURNS', '3 a loop', ('seg', 6, 2)), cel('2 DEPTH', '20', ('bar', 0.2))], focus=2)
    v = vue_mouvement([(sinus, 1, 26), (tri, 3, 14)], 'MOTION')
    h = haut(NOM, v, lire('MOTION 1 · TURNS', '1', 'a loop', ('1, 2, 3, 4, 6 or 8', 'Whole turns: the loop', 'closes without a seam.'), None),
             module=7, allumes=('STACK', 'MOTION'), forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('PUSH', PUSH, 1, b, allumes=('STACK', 'MOTION')), 'Push · Motion')


def push_chorus():
    c = seg(0, 34, 240, 34)
    for k in range(3):
        c += pl([(i, 34 - 16 * math.sin(2 * math.pi * (i / 120 + k / 3))) for i in range(241)], BLANC if k == 0 else SECOND, 1.2 if k == 0 else 1,
                None if k == 0 else '2 3')
    c += poignee(30, 18)
    b = graphe(c) + inter(True)
    b += t(12, 31, 'c', SECOND, 'THREE DELAYS, A THIRD APART')
    b += cellules([cel('TYPE', 'Rich', ('seg', 3, 1)), cel('RATE', '0.50 Hz', ('bar', 0.4)), cel('DEPTH', '40', ('bar', 0.4)),
                   cel('WIDTH', '100', ('bar', 1.0)), cel('MIX', '35', ('bar', 0.35))], focus=1)
    h = haut(NOM, vue_champ(1.0, graine=5), lire('RATE', '0.50', 'Hz', ('2 turns a loop', 'Rates snap to the', 'loop, like MOTION.'), 0.4),
             module=8, allumes=('STACK', 'CHORUS'), forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('PUSH', PUSH, 2, b, allumes=('STACK', 'CHORUS')), 'Push · Chorus')


def push_space():
    c = seg(0, 62, 240, 62)
    for x, hh in ((6, 50), (14, 34), (19, 40), (27, 26), (33, 30)):
        c += seg(x, 62, x, 62 - hh, TEXTE)
    queue = [(40 + i, 62 - 30 * math.exp(-i / 62)) for i in range(200)]
    c += aire([(40, 62)] + queue + [(239, 62)], NUIT) + pl(queue, ep=1.2)
    c += poignee(40 + 62 * 2.3, 62 - 30 * math.exp(-2.3))
    c += seg(192, 4, 192, 62, SECOND, tirets='2 2')
    b = graphe(c) + inter(True)
    b += t(12, 31, 'c', SECOND, 'FIRST ECHOES') + t(206, 52, 'c', SECOND, '3.2 S')
    b += cellules([cel('TYPE', 'Hall', ('seg', 4, 1)), cel('SIZE', '60', ('bar', 0.6)), cel('DECAY', '3.2 s', ('bar', 0.55)),
                   cel('DAMP', '40', ('bar', 0.4)), cel('PRE', '20 ms', ('bar', 0.2)), cel('MIX', '30', ('bar', 0.3))], focus=2)
    h = haut(NOM, vue_niveau(0.33, 0.68, 0.79, 2.4, 'LEVEL'), lire('DECAY', '3.2', 's', ('0.3 to 12 s', 'The tail turns in the', 'loop. AMP R fades it.'), 0.55),
             module=9, allumes=ALL2, forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('PUSH', PUSH, 3, b, allumes=ALL2), 'Push · Space')


def egal(hz):
    return 2 / (1 + (hz / 160) ** 2) - 3 * math.exp(-(math.log2(hz / 800)) ** 2 / 0.9) + 4 / (1 + (5200 / hz) ** 2)


def push_tone():
    pts = [(i * 2, 34 - egal(20 * 1000 ** (i / 120)) * 3.4) for i in range(121)]
    c = ''.join(seg(xf(hz), 0, xf(hz), 68) for hz in (100, 1000, 10000)) + seg(0, 34, 240, 34, MARQUE, tirets='1 3')
    c += pl(pts, ep=1.2) + poignee(xf(70), 34 - 2 * 3.4, plein=False) + poignee(xf(800), 34 + 3 * 3.4) + poignee(xf(11000), 34 - 3.3 * 3.4, plein=False)
    b = graphe(c) + inter(True)
    b += t(10, 86, 'c', SECOND, '100') + t(8 + xf(1000) + 3, 86, 'c', SECOND, '1 K') + t(8 + xf(10000) + 3, 86, 'c', SECOND, '10 K')
    b += cellules([cel('LOW', '+2 dB', ('bip', 0.58)), cel('MID', '−3 dB', ('bip', 0.37)), cel('MID AT', '800 Hz', ('bar', 0.53)),
                   cel('HIGH', '+4 dB', ('bip', 0.67)), cel('DRIVE', '10', ('bar', 0.1)), cel('LEVEL', 'Auto', ('seg', 2, 0))], focus=1)
    h = haut(NOM, vue_spectre(courbe=lambda hz: bas12(hz, 780, 0.16) + egal(hz), titre='SPECTRUM'),
             lire('MID', '−3', 'dB', ('−12 to +12 dB', 'LEVEL Auto: measured,', 'set like factory sounds.'), 0.37),
             module=10, allumes=('STACK', 'SPACE', 'TONE'), forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('PUSH', PUSH, 4, b, allumes=('STACK', 'SPACE', 'TONE')), 'Push · Tone')


# ---------------------------------------------------------------------------
# PLAY : ce qui joue pendant qu'on règle

RAIL_PLAY = ['PHRASE', 'KEYS']
PHRASES = ['CHORD', 'CHORDS', 'ARP', 'BASS', 'LEAD']


def play_phrase():
    c = ''
    for mesure in range(5):
        c += seg(mesure * 60, 0, mesure * 60, 46, MARQUE if mesure in (0, 4) else FILET)
    # Fa dièse mineur, octave 3 : Dmaj7 (D2 F#2 A2 C#3), C#m7 (C#2 E2 G#2 B2), D#/F# (F#2 A#2 D#3 G3), Dmaj7.
    accords = [(50, 54, 57, 61), (49, 52, 56, 59), (54, 58, 63, 67), (50, 54, 57, 61)]
    for m, notes in enumerate(accords):
        for n in notes:
            c += carreau(m * 60 + 2, 44 - (n - 46) * 2, 55, 2, BLANC if m == 1 else TEXTE)
    c += seg(86, 0, 86, 46, BLANC)
    b = graphe(c, 46, 50)
    for i, p in enumerate(PHRASES):
        choisi = i == 1
        inner = P.tx_c(0, 7 + CAP['c'], 48, 'c', BLANC if choisi else SECOND, p)
        if choisi:
            inner += P.rect(14, 19, 20, 1, BLANC)
        b += btn(8 + i * 48, 26, 48, 22, inner, p.capitalize(), choisi)
    b += cellules([cel('KEY', 'F# minor', ('seg', 12, 6)), cel('OCTAVE', '3', ('seg', 5, 2)), cel('TEMPO', '90', ('bar', 0.25)),
                   cel('VELOCITY', '100', ('bar', 0.79)), cel('LENGTH', 'Tied', ('bar', 1.0)), cel('HOLD', 'Off', ('seg', 2, 0))], focus=2)
    h = haut(NOM, vue_niveau(), lire('PHRASE', 'Chords', '', ('Dmaj7 C#m7 D#/F# Dmaj7', 'START plays and stops.', 'Y: one chord, any time.')), module=None, niveau=0.6)
    return ecran(h, bas('PLAY', RAIL_PLAY, 0, b, joue=True), 'Play · Phrase')


def play_keys():
    b = t(8, 35, 'c', SECOND, 'OCTAVE')
    b += bouton(52, 28, 24, 22, '−', label='Octave down') + tc(78, 34, 30, 'f', BLANC, 'C3') + bouton(110, 28, 24, 22, '+', label='Octave up')
    b += bouton(196, 28, 52, 22, 'HOLD', primaire=True)
    tenues = {5, 7, 9}
    for k in range(14):
        actif = k in tenues
        b += P.boite(9 + k * 17, 58, 16, 98, P.rect(5, 84, 6, 6, NOIR) if actif else '', BLANC if actif else g(21), 2)
    for k in range(13):
        if k % 7 in (2, 6):
            continue
        b += P.boite(9 + (k + 1) * 17 - 5, 58, 10, 60, '', NOIR, 1, P.contour(MARQUE))
    h = haut(NOM, vue_onde(), lire('KEYS', 'A3 · C4 · E4', '', ('Higher on a key is', 'louder. HOLD keeps', 'the notes down.')), module=None, niveau=0.62)
    return ecran(h, bas('PLAY', RAIL_PLAY, 1, b), 'Play · Keys')


# ---------------------------------------------------------------------------
# EXPORT : ce que reçoit TakoTakt DS

RAIL_EXPORT = ['FORM', 'SAMPLE', 'SAVE']


def export_patch():
    b = t(8, 32, 'c', SECOND, 'THIS SOUND GOES OUT AS')
    b += t(8, 46, 'g', BLANC, 'Patch')
    b += t(8, 76, 't', TEXTE, 'Nothing in PUSH is on.')
    b += t(8, 91, 't', SECOND, 'TakoTakt DS plays it live and can still')
    b += t(8, 104, 't', SECOND, 'change every setting.')
    b += t(8, 124, 'c', SECOND, '40 SETTINGS · 64 BYTES ON THE CARD')
    b += bouton(188, 140, 60, 20, 'SAVE', primaire=True)
    h = haut('Brume large', vue_onde(nappe(2.2, 1.012)), lire('FORM', 'Patch', '', ('The Lab decides:', 'nothing in PUSH is on.')), modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 0, b), 'Export · Form · a patch')


def export_sample():
    b = t(8, 32, 'c', SECOND, 'THIS SOUND GOES OUT AS')
    b += t(8, 46, 'g', BLANC, 'Sample')
    b += t(8, 76, 't', TEXTE, 'Two PUSH modules are on.')
    b += t(8, 89, 't', SECOND, 'TakoTakt DS cannot compute them live:')
    b += t(8, 102, 't', SECOND, 'the Lab renders the sound.')
    for i, (m, on) in enumerate((('STACK', True), ('SPACE', True))):
        x = 8 + i * 84
        b += t(x, 124, 'c', TEXTE, m)
        b += btn(x + 40, 116, 28, 22, P.boite(0, 4, 28, 13, P.tx_c(0, 3 + CAP['c'], 28, 'c', NOIR, 'ON'), BLANC, 6), f'{m.capitalize()} : on')
    b += t(8, 146, 'p', SECOND, 'Turn both off to stay a patch.')
    b += bouton(188, 140, 60, 20, 'NEXT', primaire=True)
    h = haut(NOM, vue_champ(0.8), lire('FORM', 'Sample', '', ('The Lab decides:', 'two PUSH modules', 'are on.')), allumes=ALL2, forme='sample', taille='≈ 654 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 0, b), 'Export · Form · a sample')


ZONES = [43, 55, 67, 79]


def export_reglages():
    corps, xs, pas = touches_piano(0, 8, 240, 24, 24, 84)
    x0, x1 = xs[36], xs[83] + pas
    c = corps + carreau(x0, 2, x1 - x0, 2, BLANC) + poignee(x0, 3) + poignee(x1, 3, plein=False)
    for k in range(1, len(ZONES)):
        xz = x0 + (x1 - x0) * k / len(ZONES)
        c += seg(xz, 4, xz, 32, BLANC, tirets='2 2')
    b = graphe(c, 34, 26)
    b += t(8, 63, 'c', SECOND, 'C0') + td(248, 63, 'c', SECOND, 'C5')
    b += cellules([cel('LOW', 'C1', ('bar', 0.2)), cel('HIGH', 'B4', ('bar', 0.98)), cel('ZONES', '4', ('seg', 6, 3)),
                   cel('HEAD', '1.0 s', ('seg', 4, 1)), cel('LOOP', '4.0 s', ('seg', 4, 2)), cel('STEREO', 'Off', ('seg', 2, 0)),
                   cel('RATE', '16 k', ('seg', 2, 0))], focus=2, y0=74, pas=29)
    b += bouton(188, 106, 60, 20, 'RENDER', primaire=True)
    b += t(8, 137, 'c', TEXTE, '654 K OF 1 024 K') + td(248, 137, 'c', SECOND, 'ABOUT 10 S TO RENDER')
    b += hl(8, 152, 240) + P.rect(8, 151, 153, 3, BLANC)
    h = haut(NOM, vue_zones(ZONES, 36, 83), lire('ZONES', '4', '', ('One note rendered a', 'zone: G1, G2, G3, G4.', 'The rest: transposed.'), 0.5),
             allumes=ALL2, forme='sample', taille='654 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 1, b), 'Export · Sample · range, zones, loop')


def export_trop_gros():
    corps, xs, pas = touches_piano(0, 8, 240, 24, 24, 84)
    x0, x1 = xs[36], xs[83] + pas
    c = corps + carreau(x0, 2, x1 - x0, 2, BLANC) + poignee(x0, 3) + poignee(x1, 3, plein=False)
    for k in range(1, len(ZONES)):
        xz = x0 + (x1 - x0) * k / len(ZONES)
        c += seg(xz, 4, xz, 32, BLANC, tirets='2 2')
    b = graphe(c, 34, 26)
    b += t(8, 63, 'c', SECOND, 'C0') + td(248, 63, 'c', SECOND, 'C5')
    b += cellules([cel('LOW', 'C1', ('bar', 0.2)), cel('HIGH', 'B4', ('bar', 0.98)), cel('ZONES', '4', ('seg', 6, 3)),
                   cel('HEAD', '1.0 s', ('seg', 4, 1)), cel('LOOP', '4.0 s', ('seg', 4, 2)), cel('STEREO', 'On', ('seg', 2, 1)),
                   cel('RATE', '16 k', ('seg', 2, 0))], focus=5, y0=74, pas=29)
    b += btn(188, 106, 60, 20, P.boite(0, 0, 60, 20, P.tx_c(0, 6.5 + CAP['c'], 60, 'c', SECOND, 'RENDER'), None, 3,
                                       f'; box-sizing: border-box; border: {S}px dashed {MARQUE}'), 'Render, not possible yet')
    b += t(8, 137, 'c', BLANC, '1 309 K OF 1 024 K') + td(248, 137, 'c', BLANC, 'TOO BIG BY 285 K')
    b += P.rect(8, 151, 240, 3, BLANC) + P.rect(8 + 188, 147, 1, 11, BLANC)
    h = haut(NOM, vue_zones(ZONES, 36, 83), lire('SIZE', '1 309', 'K', ('285 K over the budget.', 'Mono, fewer zones or', 'a shorter loop.'), 1.0),
             allumes=ALL2, forme='sample', taille='1 309 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 1, b), 'Export · Sample · too big')


def export_rendu():
    b = t(8, 34, 'c', SECOND, 'RENDERING')
    b += t(8, 48, 'g', BLANC, '2 of 4')
    b += t(8, 80, 't', TEXTE, 'Zone G2: head, then the loop.')
    b += t(8, 93, 't', SECOND, 'The sound stops while the Lab computes.')
    b += hl(8, 114, 240) + P.rect(8, 113, 104, 3, BLANC)
    for k in range(1, 4):
        b += P.rect(8 + k * 60, 110, 1, 9, MARQUE)
    b += t(8, 122, 'c', SECOND, 'G1') + t(68, 122, 'c', BLANC, 'G2') + t(128, 122, 'c', SECOND, 'G3') + t(188, 122, 'c', SECOND, 'G4')
    b += bouton(188, 140, 60, 20, 'CANCEL')
    h = haut(NOM, vue_rendu(0.74, 'RENDER · ZONE G2'), lire('TIME LEFT', '5', 's', ('5 voices and a hall:', 'slower than the music.')), allumes=ALL2, forme='sample', taille='654 K', modifie=True, niveau=0.0)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 1, b), 'Export · Sample · rendering')


def export_ecoute():
    b = t(8, 32, 'c', SECOND, 'LISTEN TO')
    for i, (nom, quoi) in enumerate((('THE LAB', 'computed now'), ('THE SAMPLE', 'as TakoTakt DS plays'))):
        choisi = i == 1
        x = 8 + i * 122
        inner = P.tx(8, 7 + CAP['f'], 'f', BLANC if choisi else TEXTE, nom) + P.tx(8, 21 + CAP['p'], 'p', SECOND, quoi)
        inner += cadre(0, 0, 118, 34, BLANC, 2) if choisi else cadre(0, 0, 118, 34, MARQUE, 2)
        b += btn(x, 42, 118, 34, inner, nom.capitalize(), choisi)
    b += t(8, 86, 'c', SECOND, 'THE SAME CHORD, THE SAME LEVEL')
    b += t(8, 100, 't', TEXTE, '4 zones · 654 K · loops at 4.0 s')
    b += t(8, 114, 't', SECOND, 'Seam checked: no click at the loop.')
    b += bouton(8, 140, 84, 20, 'RENDER AGAIN') + bouton(188, 140, 60, 20, 'SAVE', primaire=True)
    h = haut(NOM, vue_rendu(1.0, 'THE SAMPLE · ZONE G2'), lire('LISTENING TO', 'The sample', '', ('X swaps the two while', 'the phrase plays.')), allumes=ALL2, forme='sample', taille='654 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 1, b, joue=True), 'Export · Sample · the Lab against the sample')


RANGS_CLAVIER = ['azertyuiop', 'qsdfghjklm', '^wxcvbnéè<', '?àç    -\'']


def export_nom():
    b = bouton(8, 27, 52, 20, 'CANCEL') + tc(60, 33, 136, 'c', SECOND, 'NAME THE SOUND') + bouton(196, 27, 52, 20, 'SAVE', primaire=True)
    b += cadre(8, 51, 240, 22, BLANC, 3) + t(14, 56, 'ti', BLANC, 'Aurora') + P.rect(67, 55, 1, 14, BLANC) + td(242, 58, 'c', SECOND, '18 LEFT')
    fleche = P.dessin(0, 0, 23, 20, f'<polygon points="11.5,5 17,11 14,11 14,15 9,15 9,11 6,11" fill="none" stroke="{TEXTE}" stroke-width="1"></polygon>')
    for r, rangee in enumerate(RANGS_CLAVIER):
        y = 77 + r * 21
        if r < 3:
            for k, ch in enumerate(rangee):
                foc = ch == 'a' and r == 0
                if ch == '^':
                    inner = P.boite(0, 0, 23, 20, fleche, NUIT, 2)
                elif ch == '<':
                    inner = P.boite(0, 0, 23, 20, P.tx_c(0, 6 + CAP['c'], 23, 'c', TEXTE, 'DEL'), NUIT, 2)
                else:
                    inner = P.boite(0, 0, 23, 20, P.tx_c(0, 4 + CAP['t'], 23, 't', BLANC if foc else TEXTE, ch), NUIT, 2, P.contour(BLANC) if foc else '')
                b += btn(8 + k * 24, y, 23, 20, inner, {'^': 'Shift', '<': 'Delete'}.get(ch, ch), foc)
        else:
            for x, w, ch, lab in ((8, 47, '123', 'Digits'), (56, 23, 'à', 'à'), (80, 23, 'ç', 'ç'), (104, 95, 'space', 'Space'), (200, 23, '-', '-'), (224, 24, "'", "'")):
                inner = P.boite(0, 0, w, 20, P.tx_c(0, 5 + CAP['p'], w, 'p' if len(ch) > 1 else 't', SECOND if len(ch) > 1 else TEXTE, ch), NUIT, 2)
                b += btn(x, y, w, 20, inner, lab)
    h = haut(NOM, vue_rendu(1.0, 'THE SAMPLE · ZONE G2'), lire('SAVE AS', 'Aurora', '', ('takotakt/sons/', 'aurora.son')), allumes=ALL2, forme='sample', taille='654 K', modifie=True)
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 2, b), 'Export · Save · the name')


def export_fait():
    b = t(8, 32, 'c', SECOND, 'SAVED')
    b += t(8, 46, 'g', BLANC, 'Aurora')
    b += t(8, 78, 't', TEXTE, 'On the card, with its recipe:')
    b += t(8, 91, 't', SECOND, 'the Lab can open it again and change it.')
    b += t(8, 112, 'c', SECOND, 'IN TAKOTAKT DS')
    b += t(8, 124, 't', TEXTE, 'Son  ›  the list of sounds  ›  Carte')
    b += bouton(8, 140, 84, 20, 'KEEP SHAPING') + bouton(178, 140, 70, 20, 'NEW SOUND', primaire=True)
    h = haut('Aurora', vue_rendu(1.0, 'THE SAMPLE · ZONE G2'), lire('ON THE CARD', '654', 'K', ('4 zones · G1 to G4', '370 K left for samples', 'in a project.'), 0.64), allumes=ALL2, forme='sample', taille='654 K')
    return ecran(h, bas('EXPORT', RAIL_EXPORT, 2, b), 'Export · Save · done')


# ---------------------------------------------------------------------------
# L'arrivée dans TakoTakt DS (en français, à ses couleurs) : la page Son

K = P.K


def tako_sons():
    """La vue des sons, une famille de plus : Carte. Un point plein : un sample ; creux : des réglages."""
    c = P.COUL[0]
    s = D.rail2(0)
    s += D.ligne_son(0, 'Aurora', 'Carte', '', vue=8)
    sons = [('Aurora', 'Carte', True), ('Brume large', '', False), ('Nuit blanche', '', True), ('Verre doux', '', False)]
    for i, (nom, fam, sample) in enumerate(sons):
        x, y = (130 if i % 2 else 4), 54 + i // 2 * 26
        inner = (P.rect(6, 9, 6, 6, K['texte'], 3) if sample else P.boite(6, 9, 6, 6, '', None, 3, P.contour(K['second'])))
        inner += P.tx(16, 16, 't', K['texte'], nom)
        if fam:
            inner += P.tx_d(116, 16, 'p', K['legende'], fam, W=122)
        s += P.panneau(x, y, 122, 24, inner, fond=P.mel(K['case'], c, 4) if i == 0 else None)
    s += P.tx(6, 118, 'p', K['legende'], 'Les sons faits dans le Lab, lus sur la carte.')
    s += P.tx(6, 131, 'p', K['legende'], 'Un point plein : un sample. Un point creux : des réglages.')
    s += D.onglets('compo', 'Son')
    return s.replace('Sons 9 / 8', 'Sons 9 / 9')


def tako_haut(preset, droite, sample=None):
    if sample:
        # Un sample rendu porte déjà son filtre et ses enveloppes : il arrive avec un patch neutre.
        neutre = dict(M.PAD, COUPURE=127, RESO=0, FA=0, FD=0, FS=127, AA=0, AD=0, AS=127)
        h = P.haut_son(0, preset, droite, neutre, [('scie', 2, 'Scie', ''), ('scie', 2, 'Scie', '')], '16,7 k', 0, 'Tri. · 0,33 Hz',
                       [('Vibrato', '0'), ('Filtre', '0'), ('Largeur', '0')], 'Osc')
    else:
        h = P.haut_son(0, preset, droite, M.PAD, [('scie', 2, 'Scie', ''), ('scie', 2, 'Scie', '+8c')], '780', 20, 'Tri. · 0,33 Hz',
                       [('Vibrato', '0'), ('Filtre', '10'), ('Largeur', '0')], 'Osc')
    if sample:
        c = P.COUL[0]
        rng = random.Random(4)
        barres = ''
        for x in range(0, 110, 2):
            amp = 12 * (x / 24) ** 0.6 if x < 24 else 11 + 2 * math.sin(x / 9) + rng.uniform(-1.5, 1.5)
            barres += f'<line x1="{6 + x + 0.5}" y1="{32 - amp:.1f}" x2="{6 + x + 0.5}" y2="{32 + amp:.1f}" stroke="{c}" stroke-width="1"></line>'
        barres += f'<line x1="30" y1="17" x2="30" y2="48" stroke="{K["second"]}" stroke-width="1" stroke-dasharray="2 2"></line>'
        inner = P.dessin(0, 0, 122, 68, barres)
        inner += P.ligne(6, 63, [P.sp('f', K['texte'], '4'), P.sp('p', K['second'], 'zones', 2)])
        inner += P.tx_d(116, 63, 'p', K['legende'], '654 Ko', W=122)
        h += P.panneau_haut(4, 37, 122, 68, 'SAMPLE', 'G1 – G4', inner, c)
    return h + D.pied2('compo')


def tako_patch():
    cels = [P.cel('Osc 1', 'Scie', j=('seg', 5, 0)), P.cel('Osc 2', 'Scie', j=('seg', 5, 0)), P.cel('Demi-t.', '0', j=('bip', 0.5)),
            P.cel('Désacc.', '+12c', j=('bip', 0.62)), P.cel('Mix 1-2', '64', j=('bar', 64 / 127)), P.cel('Largeur', '0', j=('bar', 0)),
            P.cel('Glisse', 'Non', j=('bar', 0)), P.cel('Jeu', 'Poly', j=('seg', 3, 0))]
    return D.ecran2(tako_haut('Brume large', 'Scie + Scie · Poly'), D.bas_son(0, 'Brume large', 'Carte', 'Osc', cels), 'TakoTakt DS · Son · des réglages venus du Lab')


def tako_sample():
    cels = [P.cel('Sample', 'Aurora', j=('seg', 4, 0)), P.cel('Zones', '4', j=('seg', 4, 3)), P.cel('Demi-t.', '0', j=('bip', 0.5)),
            P.cel('Désacc.', '0', j=('bip', 0.5)), P.cel('Départ', 'Tête', j=('seg', 2, 0)), P.cel('Boucle', '4,0 s', j=('bar', 1.0)),
            P.cel('Glisse', 'Non', j=('bar', 0)), P.cel('Jeu', 'Poly', j=('seg', 3, 0))]
    bas_ = D.bas_son(0, 'Aurora', 'Carte', 'Osc', cels).replace('>Osc<', '>Sample<')
    return D.ecran2(tako_haut('Aurora', 'Sample · Poly', sample=True), bas_, 'TakoTakt DS · Son · un sample venu du Lab')


def tako_liste():
    return D.ecran2(tako_haut('Aurora', 'Sample · Poly', sample=True), tako_sons(), 'TakoTakt DS · Son · la vue des sons, famille Carte')


# ---------------------------------------------------------------------------
# Les planches de principe (à l'échelle 1, en français)

def para(x, y, w, taille, col, texte, graisse=500, interligne=1.45):
    return (f'<p style="position: absolute; left: {x}px; top: {y}px; width: {w}px; margin: 0; font-size: {taille}px; '
            f'font-weight: {graisse}; line-height: {interligne}; color: {col}">{esc(texte)}</p>')


def titre_planche(texte, sous=''):
    s = f'<h1 style="position: absolute; left: 56px; top: 44px; margin: 0; font-size: 40px; font-weight: 700; letter-spacing: -0.5px; color: {BLANC}">{esc(texte)}</h1>'
    if sous:
        s += para(56, 104, 1080, 19, SECOND, sous)
    return s


def planche(corps, w, h, titre):
    return (f'<main aria-label="{esc(titre)}" style="position: relative; width: {w}px; height: {h}px; background: {NOIR}; '
            f'font-family: Inter, system-ui, sans-serif; overflow: hidden">{corps}</main>')


PRINCIPES = [
    ('Une source, deux étages', 'Un son part de deux oscillateurs, ou d\'une prise au micro de la DS. SYNTH est ce que TakoTakt DS '
                                'rejoue en direct, réglage par réglage. PUSH est ce que seul le Lab calcule : un module allumé, et le son sort en sample.'),
    ('Entrer, façonner, sortir', 'SOUND pour partir d\'un son. SYNTH et PUSH pour le façonner. EXPORT pour l\'envoyer à '
                                 'TakoTakt DS. PLAY choisit ce qui joue pendant ce temps. Cinq lieux, toujours en bas.'),
    ('En haut ce qu\'on entend, en bas ce qu\'on touche', 'L\'écran du haut ne se touche pas : il montre le son (onde, spectre, niveau, '
                                                           'largeur) et écrit en grand le réglage tenu. Tout ce qui se règle est en bas.'),
    ('Un graphe, huit cases', 'Chaque module a la même page : un dessin qu\'on attrape au stylet, et huit cases au plus. '
                              'Aucun sous-menu, aucune page cachée : onze modules, onze pages.'),
    ('Du blanc sur du noir', 'Aucune couleur. Le blanc dit ce qui est choisi, allumé ou tenu ; le gris, ce qui attend ; un cadre, '
                             'ce que tient la croix. Un seul bouton plein par écran : celui qui engage.'),
    ('Rien ne se perd', 'Chaque geste va dans HISTORY, et on y revient d\'un toucher. X tenu fait entendre le son de départ. '
                        'Le Lab n\'écrit sur la carte que dans EXPORT, et ne modifie jamais un projet.'),
]


def principes():
    s = titre_planche('TakoTakt Lab', 'Un éditeur de sons pour la DS. On y façonne un son, on l\'enregistre sur la carte, TakoTakt DS le reprend. '
                                      'Sombre, monochrome, minimal ; ses textes sont en anglais.')
    for i, (titre, texte) in enumerate(PRINCIPES):
        x, y = 56 + (i % 3) * 372, 210 + (i // 3) * 310
        s += f'<div style="position: absolute; left: {x}px; top: {y}px; width: 320px; height: 1px; background: {MARQUE}"></div>'
        s += para(x, y + 18, 320, 15, SECOND, f'0{i + 1}', 600)
        s += para(x, y + 44, 320, 23, BLANC, titre, 600, 1.25)
        s += para(x, y + 112, 320, 16, TEXTE, texte)
    return planche(s, 1200, 880, 'Principes')


TOUCHES = [
    ('Stylet', 'tout : toucher une case à choix passe au suivant ; glisser sur une case la règle (à droite ou en haut : plus) ; attraper un carré du graphe.'),
    ('Croix', 'd\'une case à l\'autre. Le cadre blanc suit.'),
    ('A tenu + croix', 'régler la case : ← → ±1, ↑ ↓ ±10. A seul : choix suivant, interrupteur, bouton plein. Page Record : A tenu enregistre.'),
    ('B', 'retour : fermer une liste, revenir d\'un pas dans un parcours.'),
    ('X tenu', 'entendre le son de départ, tel qu\'il a été chargé. Dans EXPORT : le Lab contre le sample.'),
    ('Y tenu', 'jouer l\'accord d\'essai, où qu\'on soit.'),
    ('L, R', 'onglet d\'avant, onglet d\'après, dans tous les lieux ; de SYNTH à PUSH, dans l\'ordre de la chaîne : OSC … AMP, puis STACK … TONE.'),
    ('SELECT', 'lieu suivant : SOUND, SYNTH, PUSH, PLAY, EXPORT.'),
    ('START', 'lancer et arrêter la phrase.'),
]


# Un tableau de données s'écrit en <table> simple : la toile sait alors en déplacer les lignes et les colonnes.
STYLE_TOUCHES = '.tk{border-collapse:separate;border-spacing:0;overflow:clip}'


def touches():
    s = titre_planche('Les touches', 'Les mêmes gestes que TakoTakt DS, pour ne rien réapprendre : la croix choisit, A tenu règle, Y fait entendre, START lance.')
    filet = f'border-bottom: 1px solid {FILET}'
    lignes = ''
    for touche, quoi in TOUCHES:
        lignes += (f'<tr><th scope="row" style="padding: 10px 24px 10px 0; text-align: left; vertical-align: middle; {filet}">'
                   f'<div style="width: 170px; box-sizing: border-box; padding: 8px 10px; border: 2px solid {MARQUE}; border-radius: 8px; '
                   f'text-align: center; font-size: 16px; font-weight: 600; line-height: 1.2; color: {BLANC}">{esc(touche)}</div></th>'
                   f'<td style="padding: 10px 0; vertical-align: middle; {filet}; font-size: 17px; font-weight: 500; line-height: 1.45; '
                   f'color: {TEXTE}">{esc(quoi)}</td></tr>')
    entete = f'padding: 0 0 10px; text-align: left; font-size: 13px; font-weight: 600; letter-spacing: 0.5px; color: {SECOND}; {filet}'
    s += (f'<table class="tk" style="position: absolute; left: 56px; top: 186px; width: 1088px">'
          f'<thead><tr><th scope="col" style="width: 19%; {entete}">TOUCHE</th>'
          f'<th scope="col" style="width: 81%; {entete}">CE QU\'ELLE FAIT</th></tr></thead>'
          f'<tbody>{lignes}</tbody></table>')
    return planche(s, 1200, 860, 'Les touches')


CARTE_MODULES = [
    ('SOUND', 'entrer', [('LIBRARY', '65 sons d\'usine, 7 familles'), ('CARD', 'les sons enregistrés'), ('HISTORY', 'chaque geste, pour y revenir'),
                         ('NEW', 'Init, Random, Project, Record')]),
    ('REC', 'synth', [('START, END', 'découper la prise'), ('ROOT, FINE', 'la note de la prise'), ('REVERSE', ''),
                      ('LOOP, LOOP AT', 'boucler'), ('XFADE', 'sans couture')]),
    ('OSC', 'synth', [('WAVE 1', 'P_FORME1'), ('WAVE 2', 'P_FORME2'), ('SEMI', 'P_DEMITONS'), ('FINE', 'P_DESACCORD'), ('WIDTH', 'P_LARGEUR'),
                      ('MODE', 'P_MODE'), ('FM', 'P_FM'), ('ENV MOD', 'P_ENV_MOD')]),
    ('MIX', 'synth', [('MIX', 'P_MIX'), ('SUB', 'P_SUB'), ('NOISE', 'P_BRUIT'), ('UNISON', 'P_UNISSON'), ('SPREAD', 'P_ECART'), ('STEREO', 'P_STEREO')]),
    ('FILTER', 'synth', [('TYPE', 'P_FILTRE'), ('CUTOFF', 'P_COUPURE'), ('RESO', 'P_RESO'), ('ENV', 'P_ENV_FILTRE'), ('KEY', 'P_SUIVI'),
                         ('VELO', 'P_VELOCITE'), ('DRIVE', 'P_SATURATION')]),
    ('ENV', 'synth', [('AMP A D S R', 'P_AA P_AD P_AS P_AR'), ('FLT A D S R', 'P_FA P_FD P_FS P_FR')]),
    ('LFO', 'synth', [('SHAPE', 'P_LFO_FORME'), ('RATE', 'P_LFO_VITESSE'), ('PITCH', 'P_LFO_HAUTEUR'), ('FILTER', 'P_LFO_FILTRE'),
                      ('WIDTH', 'P_LFO_LARGEUR'), ('TREMOLO', 'P_TREMOLO')]),
    ('AMP', 'synth', [('VOLUME', 'P_VOLUME'), ('PAN', 'P_PAN'), ('ECHO', 'P_ECHO'), ('GLIDE', 'P_GLISSE'), ('PLAY', 'P_JEU')]),
    ('STACK', 'push', [('VOICES', '1 à 7 par note'), ('DETUNE', ''), ('WIDTH', ''), ('DRIFT', ''), ('LOW OCT', ''), ('HIGH OCT', ''), ('PHASE', '')]),
    ('MOTION', 'push', [('1 TO, SHAPE', ''), ('1 TURNS, DEPTH', 'des tours entiers par boucle'), ('2 TO, SHAPE', ''), ('2 TURNS, DEPTH', '')]),
    ('CHORUS', 'push', [('TYPE', ''), ('RATE', 'calé sur la boucle'), ('DEPTH', ''), ('WIDTH', ''), ('MIX', '')]),
    ('SPACE', 'push', [('TYPE', ''), ('SIZE', ''), ('DECAY', ''), ('DAMP', ''), ('PRE', ''), ('MIX', '')]),
    ('TONE', 'push', [('LOW, MID, HIGH', ''), ('MID AT', ''), ('DRIVE', ''), ('LEVEL', 'Auto : au niveau des sons d\'usine')]),
    ('PLAY', 'jouer', [('PHRASE', 'Chord, Chords, Arp, Bass, Lead'), ('KEY, OCTAVE', ''), ('TEMPO, VELOCITY', ''), ('LENGTH, HOLD', ''), ('KEYS', 'deux octaves au stylet')]),
    ('EXPORT', 'sortir', [('FORM', 'Patch ou Sample : le Lab le dit'), ('LOW, HIGH', 'l\'étendue'), ('ZONES', 'une note rendue par zone'),
                          ('HEAD, LOOP', 'l\'attaque, puis la boucle'), ('STEREO, RATE', ''), ('SAVE', 'le nom, la carte')]),
]


def carte():
    s = titre_planche('Où va quoi', 'Les 40 réglages du synthé de TakoTakt DS, chacun à sa place (dessous, son nom dans le code), puis ceux que le Lab ajoute. REC prend la place d\'OSC quand la source est une prise au micro.')
    for i, (nom, etage, lignes) in enumerate(CARTE_MODULES):
        col, rangee = i % 8, i // 8
        x, y = 56 + col * 198, 190 + rangee * 360
        s += f'<div style="position: absolute; left: {x}px; top: {y}px; width: 172px; height: 1px; background: {BLANC if etage == "push" else MARQUE}"></div>'
        s += para(x, y + 14, 172, 13, SECOND, etage.upper(), 600)
        s += para(x, y + 36, 172, 22, BLANC, nom, 700, 1.2)
        for k, (a, b) in enumerate(lignes):
            s += para(x, y + 78 + k * 30, 172, 13.5, TEXTE, a, 600, 1.2)
            if b:
                s += para(x, y + 94 + k * 30, 172, 11, SECOND, b, 500, 1.2)
    return planche(s, 1680, 920, 'Où va quoi')


def nuance(x, y, niveau, nom, role):
    col = g(niveau)
    s = f'<div style="position: absolute; left: {x}px; top: {y}px; width: 150px; height: 84px; background: {col}; box-sizing: border-box; border: 1px solid {MARQUE}"></div>'
    s += para(x, y + 94, 150, 15, BLANC, nom, 600, 1.2)
    s += para(x, y + 114, 150, 12.5, SECOND, f'gris {niveau} sur 31 · {col}', 500, 1.2)
    s += para(x, y + 132, 150, 12.5, TEXTE, role, 500, 1.3)
    return s


def bloc_ds(x, y, w, h, inner):
    """Un morceau d'écran de la DS, à l'échelle 2, posé sur une planche."""
    return (f'<div style="position: absolute; left: {x}px; top: {y}px; width: {w * S}px; height: {h * S}px; background: {NOIR}; '
            f'box-sizing: content-box; border: 1px solid {FILET}; overflow: hidden">{inner}</div>')


def systeme():
    s = titre_planche('Le système', 'Tout se dessine sur la DS : huit gris de sa grille 15 bits, les six polices de la ROM, des traits d\'un pixel. Aucune cible sous 24 × 22 pixels.')
    for i, (n, nom, role) in enumerate(((0, 'Noir', 'le fond des deux écrans'), (2, 'Nuit', 'une touche, une aire sous une courbe'), (4, 'Fond', 'la charnière'),
                                        (6, 'Filet', 'les filets, la piste d\'une jauge'), (12, 'Marque', 'un contour éteint, un réglage sans objet'),
                                        (18, 'Second', 'les noms, ce qui attend'), (26, 'Texte', 'les valeurs'), (31, 'Blanc', 'choisi, allumé, tenu'))):
        s += nuance(56 + i * 172, 180, n, nom, role)
    # Les polices
    y = 380
    s += para(56, y, 400, 13, SECOND, 'LES POLICES (INTER, EN BITMAP)', 600)
    yy = y + 34
    for f, nom, usage in (('g', '24', 'la valeur tenue'), ('ti', '16', 'un titre, un nom saisi'), ('f', '12', 'les valeurs des cases'),
                          ('t', '11', 'les listes, le texte'), ('p', '9', 'une précision'), ('c', '9 CAPITALES', 'les noms des réglages')):
        s += f'<div style="position: absolute; left: 56px; top: {yy}px; {P.spol(f)}; color: {BLANC}; white-space: nowrap">{"CUTOFF" if f == "c" else "552 Hz"}</div>'
        s += para(250, yy + P.POL[f][0] / 2 - 9, 280, 14, TEXTE, f'{nom} · {usage}', 500, 1.2)
        yy += P.POL[f][0] + 28
    # Les éléments
    x0 = 560
    s += para(x0, y, 400, 13, SECOND, 'LES ÉLÉMENTS', 600)
    cases = cellules([cel('CUTOFF', '552 Hz', ('bar', 0.47)), cel('ENV', '+16', ('bip', 0.63)), cel('TYPE', 'Low', ('seg', 3, 0)), cel('WIDTH', '0', ('bar', 0), off=True)],
                     focus=0, y0=5)
    s += bloc_ds(x0, y + 30, 256, 38, cases)
    s += para(x0, y + 116, 520, 13.5, TEXTE, 'Une case : le nom, la valeur, une jauge d\'un pixel (pleine, autour du milieu, ou à crans). Le cadre : la croix la tient. Un tiret : sans objet ici.', 500, 1.4)
    rail = ''.join(btn(8 + i * 48, 0, 48, 22, P.tx_c(0, 8 + CAP['c'], 48, 'c', BLANC if i == 0 else (TEXTE if i == 3 else SECOND), m)
                       + (P.rect(22.5, 2, 3, 3, BLANC) if i in (0, 3) else '') + (P.rect(14, 20, 20, 2, BLANC) if i == 0 else ''), m.capitalize(), i == 0)
                   for i, m in enumerate(PUSH))
    s += bloc_ds(x0, y + 176, 256, 24, rail + hl(0, 22, 256))
    s += para(x0, y + 234, 520, 13.5, TEXTE, 'Le rail : la page choisie soulignée. Dans PUSH, un point au-dessus du nom : ce module est allumé.', 500, 1.4)
    divers = inter(True, 8, 4) + inter(False, 44, 4) + bouton(84, 7, 56, 18, 'SAVE', primaire=True) + bouton(146, 7, 56, 18, 'CANCEL')
    divers += P.dessin(212, 4, 36, 24, poignee(8, 12) + poignee(26, 12, plein=False))
    s += bloc_ds(x0, y + 280, 256, 32, divers)
    s += para(x0, y + 354, 520, 13.5, TEXTE, 'L\'interrupteur d\'un module de PUSH. Le bouton plein : ce qui engage, un seul par écran. Les carrés : ce qu\'on attrape, plein pour celui qu\'on tient.', 500, 1.4)
    liste = ligne_liste(4, 'Aurora', droite='SAMPLE · 654 K', focus=True, marque='plein') + ligne_liste(30, 'Brume large', droite='PATCH', marque='creux')
    s += bloc_ds(1120, y + 30, 256, 58, liste)
    s += para(1120, y + 156, 500, 13.5, TEXTE, 'Une ligne de liste. Le point plein : un sample ; creux : un patch.', 500, 1.4)
    forme = rang(8, 4, [pastille(False), mot('c', TEXTE, 'PATCH')]) + rang(72, 4, [pastille(True), mot('c', TEXTE, 'SAMPLE'), mot('c', SECOND, '654 K')])
    chaine = ''
    for i in range(6):
        chaine += P.rect(8 + i * 9, 26, 5, 5, BLANC) if i == 2 else cadre(8 + i * 9, 26, 5, 5, MARQUE)
    for j in range(5):
        xx = 8 + 54 + 7 + j * 9
        chaine += P.rect(xx, 26, 5, 5, SECOND) if j in (0, 3) else cadre(xx, 26, 5, 5, MARQUE)
    s += bloc_ds(1120, y + 206, 256, 38, forme + chaine)
    s += para(1120, y + 294, 500, 13.5, TEXTE, 'En haut : la forme du son, puis la chaîne. Six carrés pour SYNTH, cinq pour PUSH ; plein et blanc : le module ouvert ; plein et gris : un module de PUSH allumé.', 500, 1.4)
    return planche(s, 1680, 820, 'Le système')


# ---------------------------------------------------------------------------
# La toile

RANGS = [
    ('Sound · d\'où part le son', 'sound', [
        ('Main', 'Sound · Library', sound_library),
        ('Sound-New', 'Sound · New', sound_new),
        ('Sound-Project', 'Sound · New · From a project', sound_projet),
        ('Sound-Card', 'Sound · Card', sound_card),
        ('Sound-History', 'Sound · History', sound_history),
        ('Sound-Unsaved', 'Sound · des changements pas enregistrés', sound_non_enregistre),
        ('Sound-Delete', 'Sound · Card · supprimer', sound_supprimer),
        ('Sound-No-Card', 'Sound · Card · sans carte', sound_sans_carte)],
     'SOUND · entrer\n'
     '• Le Lab s\'ouvre ici, sur le dernier son façonné. Pas d\'écran de titre, pas de menu.\n'
     '• LIBRARY : les 65 sons d\'usine de TakoTakt DS, en sept familles. Toucher un son le charge et le fait sonner.\n'
     '• NEW : partir de rien (Init), d\'un tirage (Random), du son d\'une piste d\'un projet de la carte (le projet n\'est que lu), ou d\'une prise au micro (Record).\n'
     '• CARD : les sons déjà enregistrés. Un point plein : un sample ; creux : un patch. Un sample garde sa recette : le Lab le rouvre et le modifie.\n'
     '• HISTORY : chaque geste, du plus récent au plus ancien. Toucher une ligne ramène le son à ce moment.\n'
     '• Deux questions seulement, avant ce qui ne se défait pas : charger par-dessus des changements, supprimer un son de la carte.\n'
     '• Un patch est recopié dans le projet qui s\'en sert ; un sample, trop lourd, reste sur la carte : le supprimer fait taire la piste.\n'
     '• Sans carte, tout marche sauf enregistrer.'),
    ('Record · le micro de la DS', 'record', [
        ('Record-Ready', 'Record · prêt', record_pret),
        ('Record-Recording', 'Record · en cours', record_en_cours),
        ('Record-Take', 'Record · la prise', record_prise),
        ('Record-Too-Loud', 'Record · la prise est trop forte', record_trop_fort),
        ('Synth-Rec', 'Synth · Rec · la prise comme source', synth_rec),
        ('Synth-Mix-Take', 'Synth · Mix · sur une prise', synth_mix_prise),
        ('Export-Recording', 'Export · Form · une prise', export_prise)],
     'RECORD · le micro\n'
     '• On tient le bouton (ou A), on fait un son, on lâche. La phrase se tait tant que le micro est ouvert.\n'
     '• START : Hold (on tient le bouton) ou Sound (la prise part au premier son, les mains libres). GAIN : les quatre gains du micro de la DS. Y donne la note avant de chanter.\n'
     '• La prise : le silence coupé aux deux bouts, le niveau remonté. Y la fait entendre. AGAIN la refait, KEEP la garde.\n'
     '• Trop forte, elle écrête : le Lab marque les endroits et propose de la refaire un cran de gain plus bas.\n'
     '• Gardée, elle devient la source du son : dans SYNTH, le premier module s\'appelle REC au lieu d\'OSC. On y découpe (START, END), on y dit sa note (ROOT, que le Lab propose d\'après ce qu\'il entend), on la retourne, on la boucle (la fin se fond dans le point de boucle).\n'
     '• Tout le reste agit dessus comme sur des oscillateurs : MIX (sub, bruit, unisson ; le dosage des deux oscillateurs n\'a plus d\'objet), FILTER, ENV, LFO, AMP, puis PUSH.\n'
     '• À l\'export : rien d\'allumé dans PUSH, la prise sort telle quelle, et TakoTakt DS garde la main sur le filtre, les enveloppes et le LFO. Un module de PUSH allumé : le Lab la rend, comme un autre son.\n'
     '• À vérifier sur la console : la qualité du micro (environ 16 kHz, 12 bits), son souffle, la durée possible.'),
    ('Synth · ce que TakoTakt DS joue en direct', 'synth', [
        ('Synth-Osc', 'Synth · Osc', synth_osc),
        ('Synth-Mix', 'Synth · Mix', synth_mix),
        ('Synth-Filter', 'Synth · Filter', synth_filter),
        ('Synth-Filter-Held', 'Synth · Filter · le stylet tient le carré', synth_filter_tenu),
        ('Synth-Compare', 'Synth · X tenu : le son de départ', synth_compare),
        ('Synth-Env', 'Synth · Env', synth_env),
        ('Synth-Lfo', 'Synth · Lfo', synth_lfo),
        ('Synth-Amp', 'Synth · Amp', synth_amp)],
     'SYNTH · façonner, premier étage\n'
     '• Les 40 réglages du synthé de TakoTakt DS, en six modules dans l\'ordre du son : OSC, MIX, FILTER, ENV, LFO, AMP.\n'
     '• Chaque page : un graphe qu\'on attrape (le carré plein est celui qu\'on tient), et huit cases au plus.\n'
     '• La vue du haut suit le module : l\'onde pour OSC, la largeur pour MIX, le spectre pour FILTER, le niveau pour ENV et AMP, le mouvement pour LFO.\n'
     '• Le réglage tenu s\'écrit en grand en haut, avec sa course et une phrase qui dit ce qu\'il fait.\n'
     '• Une case à tiret : sans objet ici (WIDTH sans carré, FM hors du mode FM).\n'
     '• X tenu : le son tel qu\'il a été chargé, pour comparer.'),
    ('Push · ce que seul le Lab calcule', 'push', [
        ('Push-Off', 'Push · tout éteint', push_eteint),
        ('Push-Stack', 'Push · Stack', push_stack),
        ('Push-Motion', 'Push · Motion', push_motion),
        ('Push-Chorus', 'Push · Chorus', push_chorus),
        ('Push-Space', 'Push · Space', push_space),
        ('Push-Tone', 'Push · Tone', push_tone)],
     'PUSH · façonner, second étage\n'
     '• Cinq modules que la DS ne peut pas calculer en jouant douze voix : STACK (jusqu\'à sept voix par note), MOTION (deux mouvements lents), CHORUS, SPACE (une réverbe), TONE (un égaliseur, du grain).\n'
     '• Chacun a son interrupteur. Dès qu\'un seul est allumé, le son devient un sample : la pastille du haut se remplit et dit son poids.\n'
     '• Dans le Lab, on les entend en direct, sur moins de notes à la fois ; le rendu, lui, prend son temps.\n'
     '• Tout ce qui tourne (MOTION, CHORUS) fait des tours entiers dans la boucle : elle se referme sans couture.\n'
     '• TONE › LEVEL Auto : le Lab mesure le son et le met au niveau des sons d\'usine.'),
    ('Play · ce qui joue pendant qu\'on règle', 'play', [
        ('Play-Phrase', 'Play · Phrase', play_phrase),
        ('Play-Keys', 'Play · Keys', play_keys)],
     'PLAY · ce qu\'on entend en réglant\n'
     '• PHRASE : un accord tenu, quatre accords, un arpège, une basse ou une mélodie, en boucle. START lance et arrête, d\'où qu\'on soit.\n'
     '• Les quatre accords, en Fa dièse mineur : Dmaj7, C#m7, D#/F#, Dmaj7 (KEY les transpose). L\'arpège, la basse et la mélodie les suivent ; l\'accord tenu et Y jouent F#m.\n'
     '• KEYS : deux octaves au stylet ; plus haut sur la touche, plus fort. HOLD garde les notes.\n'
     '• Y tenu joue l\'accord d\'essai sans quitter la page où l\'on règle.'),
    ('Export · ce que reçoit TakoTakt DS', 'export', [
        ('Export-Patch', 'Export · Form · un patch', export_patch),
        ('Export-Sample', 'Export · Form · un sample', export_sample),
        ('Export-Settings', 'Export · Sample · étendue, zones, boucle', export_reglages),
        ('Export-Too-Big', 'Export · Sample · trop lourd', export_trop_gros),
        ('Export-Render', 'Export · Sample · le rendu', export_rendu),
        ('Export-Listen', 'Export · Sample · le Lab contre le sample', export_ecoute),
        ('Export-Name', 'Export · Save · le nom', export_nom),
        ('Export-Replace', 'Export · Save · le nom est pris', export_remplacer),
        ('Export-Saved', 'Export · Save · enregistré', export_fait)],
     'EXPORT · sortir\n'
     '• FORM : le Lab dit ce que le son devient. Des oscillateurs et rien d\'allumé dans PUSH : un patch (64 octets, modifiable dans TakoTakt DS). Sinon : un sample.\n'
     '• SAMPLE : l\'étendue sur le clavier, le nombre de zones (une note rendue par zone, les autres transposées), la tête (l\'attaque) et la boucle. Le poids et le temps de rendu se lisent avant de lancer.\n'
     '• Trop lourd pour un projet : le Lab le dit, dit de combien, et ne rend pas.\n'
     '• Le rendu fait taire le Lab le temps du calcul, zone par zone.\n'
     '• Avant d\'enregistrer : le Lab contre le sample, au même niveau, X pour passer de l\'un à l\'autre.\n'
     '• SAVE : le même clavier que TakoTakt DS. Le fichier va dans takotakt/sons/.\n'
     '• Les chiffres sont des ordres de grandeur, à mesurer sur la console : 1 024 K de samples par projet, 16 ou 32 kHz, une dizaine de secondes de rendu.'),
    ('Dans TakoTakt DS · l\'arrivée', 'tako', [
        ('Tako-Sounds', 'TakoTakt DS · la vue des sons, famille Carte', tako_liste),
        ('Tako-Patch', 'TakoTakt DS · Son · des réglages venus du Lab', tako_patch),
        ('Tako-Sample', 'TakoTakt DS · Son · un sample venu du Lab', tako_sample)],
     'DANS TAKOTAKT DS (en français, à ses couleurs)\n'
     '• La vue des sons gagne une famille, Carte : les sons du Lab lus sur la carte.\n'
     '• Un patch est un son comme les autres : ses cinq groupes de réglages, tous modifiables.\n'
     '• Un sample (rendu par le Lab, ou pris au micro) remplace les oscillateurs : le groupe Osc devient Sample. Le filtre, les enveloppes, le LFO et le reste agissent toujours dessus.\n'
     '• Un sample rendu arrive le filtre ouvert et l\'enveloppe à plat : il porte déjà les siens. Une prise brute garde les réglages faits dans le Lab.\n'
     '• À écrire dans TakoTakt DS : la lecture de la famille Carte, et un lecteur de samples (une forme d\'oscillateur de plus).'),
]


CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def photographier(planches):
    """Une photo de chaque planche pour les sessions qui codent le Lab : labo/maquettes/<Planche>.png, à l'échelle 2
    (python3 maquettes_labo.py --photos ; Chrome sans fenêtre, avec un profil à part)."""
    import subprocess
    import tempfile
    sortie = os.path.join(os.path.dirname(ICI), 'labo', 'maquettes')
    pages = os.path.join(RACINE, 'photos')
    os.makedirs(sortie, exist_ok=True)
    os.makedirs(pages, exist_ok=True)
    profil = tempfile.mkdtemp(prefix='maquettes-labo-')
    for nom, titre, corps, w, h in planches:
        page = os.path.join(pages, f'{nom}.html')
        with open(page, 'w') as fh:
            fh.write('<!doctype html><html lang="fr"><head><meta charset="utf-8">' + M.POLICE.replace('&amp;', '&')
                     + f'<style>html,body{{margin:0;background:#000}}{STYLE_TOUCHES}</style></head><body>{corps}</body></html>')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                        f'--user-data-dir={profil}', f'--window-size={w},{h}', '--virtual-time-budget=5000',
                        f'--screenshot={os.path.join(sortie, nom + ".png")}', 'file://' + page],
                       check=True, capture_output=True, timeout=180)
    shutil.rmtree(profil, ignore_errors=True)
    print(f'{len(planches)} photos dans {sortie}')


def main():
    if os.path.isdir(RACINE):
        shutil.rmtree(RACINE)
    os.makedirs(PROJET)
    boards, ordre, notes, apercu = {}, [], {}, []

    def ecrire(nom, titre, corps, w=512, h=780, style=''):
        with open(os.path.join(PROJET, f'{nom}.dc.html'), 'w') as fh:
            fh.write(M.fichier_dc(titre, corps, w, h, style))
        apercu.append((nom, titre, corps, w, h))

    y = 0
    for r, (titre_rang, cle, planches, note) in enumerate(RANGS):
        notes[f'rang{r + 1}'] = {'x': 0, 'y': y - 300, 'text': titre_rang, 'kind': 'title1', 'maxW': len(planches) * 592 - 80, 'page': 'ecrans'}
        for i, (nom, titre, f) in enumerate(planches):
            ecrire(nom, titre, f())
            boards[f'{nom}.dc.html'] = {'x': i * 592, 'y': y, 'w': 512, 'h': 780, 'title': titre, 'page': 'ecrans'}
            ordre.append(f'{nom}.dc.html')
        notes[f'note{r + 1}'] = {'x': len(planches) * 592, 'y': y, 'w': 560, 'text': note, 'fill': 'gray', 'size': 's', 'page': 'ecrans'}
        y += 780 + 420
    x = 0
    for nom, titre, f, w, h in (('System-Principles', 'Principes', principes, 1200, 880), ('System-Elements', 'Le système', systeme, 1680, 820),
                                ('System-Keys', 'Les touches', touches, 1200, 860), ('System-Map', 'Où va quoi', carte, 1680, 920)):
        ecrire(nom, titre, f(), w, h, STYLE_TOUCHES if nom == 'System-Keys' else '')
        boards[f'{nom}.dc.html'] = {'x': x, 'y': 0, 'w': w, 'h': h, 'title': titre, 'page': 'systeme'}
        ordre.append(f'{nom}.dc.html')
        x += w + 80
    index = {
        'v': 3,
        'createdOnFiles': {'v': 1, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},
        'title': 'Maquettes TakoTakt Lab',
        'launch': {'view': 'canvas', 'page': 'ecrans'},
        'pages': [{'id': 'ecrans', 'name': 'Les écrans'}, {'id': 'systeme', 'name': 'Le système'}],
        'boards': boards,
        'order': ordre,
        'notes': notes,
        'designSystems': [],
    }
    with open(os.path.join(PROJET, 'canvas.json'), 'w') as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)

    html = ['<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Aperçu du Lab</title>',
            M.POLICE.replace('&amp;', '&'), '<style>body{margin:0;background:#2a2a2a;font-family:Inter,sans-serif;color:#ddd;padding:24px}'
            'h2{font-size:15px;font-weight:600;margin:28px 0 10px}.r{display:flex;flex-wrap:wrap;gap:20px}figure{margin:0}'
            'figcaption{font-size:12px;margin-top:6px;color:#aaa}' + STYLE_TOUCHES + '</style></head><body>']
    for nom, titre, corps, w, h in apercu:
        html.append(f'<figure id="{nom}" style="display:inline-block;margin:0 16px 24px 0;vertical-align:top">{corps}<figcaption>{esc(nom)} · {esc(titre)}</figcaption></figure>')
    html.append('</body></html>')
    with open(os.path.join(RACINE, 'apercu.html'), 'w') as fh:
        fh.write('\n'.join(html))
    print(f'{len(boards)} planches dans {PROJET}, aperçu : {os.path.join(RACINE, "apercu.html")}')
    if '--photos' in sys.argv:
        photographier(apercu)


if __name__ == '__main__':
    main()
