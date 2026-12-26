#!/usr/bin/env python3
# TakoTakt DS : les maquettes de l'app iPhone, la page « App iPhone » de la
# toile Design « Maquettes TakoTakt DS ».
#
# L'app montre les écrans de la DS (256 × 192) agrandis au pixel le plus
# proche, sur une coque plate. Ces maquettes montrent les mêmes écrans, pris à
# l'interface elle-même : l'essai d'interface est compilé avec
# essais/vecteur.c, c'est-à-dire avec la liste de dessin de l'app
# (ios/TakoTaktDS/liste.c, qui garde tout ce que ui.c demande au dessin :
# rectangles, arrondis, textes, icônes), et chaque capture est redessinée ici
# en vecteurs, à la définition de l'iPhone. Rien n'est recopié à la main : une
# interface changée dans ui.c change les maquettes, et ce qu'elles redessinent
# est ce que l'app reçoit.
#
# Deux rendus des mêmes écrans (le second est celui de l'app, Ecran.swift :
# un changement de ses règles ici se reporte là-bas) :
#  - « net » : ce que la DS dessine, tel quel, mais en vecteurs (Inter, coins
#    et traits exacts) ;
#  - « lumière » : le même, plus ce que l'iPhone sait faire et pas la DS :
#    ce qui est allumé éclaire (dégradé, halo), les surfaces prennent la
#    lumière par le haut, les filets sont fins. C'est le langage de l'icône.
# Et une coque : les touches de la DS, seules, en verre sombre ; tenues, elles
# s'allument.
#
#   python3 outils/maquettes_iphone.py [canvas.json de la toile]
#
# écrit build/maquettes-iphone/project/ (un .dc.html par maquette),
# build/maquettes-iphone/page.json (les entrées de la page) et
# build/maquettes-iphone/apercu.html, pour les regarder sans la toile. Avec
# l'index de la toile (son project/canvas.json, relu juste avant), écrit aussi
# project/canvas.json : cet index, plus la page ; le reste de la toile n'y
# change pas. Les deux images de « Aujourd'hui » (images/) sont des pièces
# jointes de la toile : leurs adresses sont dans images.json (sans lui, les
# maquettes les cherchent à côté, ce qui suffit à l'aperçu).

import hashlib
import html
import json
import math
import os
import re
import struct
import subprocess
import sys
import zlib

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
SORTIE = os.path.join(RACINE, 'build', 'maquettes-iphone')
CAPTURES = os.path.join(SORTIE, 'captures')
PROJET = os.path.join(SORTIE, 'project')
sys.path.insert(0, ICI)
import maquettes as M                   # noqa: E402  (les icônes, en SVG)
import maquettes_proposition as P       # noqa: E402
import maquettes_modes as D             # noqa: E402,F401  (ajoute ses icônes à celles de P)

L, H = 256, 192
# Les polices de images.swift, dans l'ordre de vecteur.c : taille, graisse,
# espace entre les lettres.
POLICES = [(9, 500, 0), (11, 500, 0), (12, 600, 0), (16, 600, 0), (24, 700, 0), (9, 600, 0.5)]
# Les icônes de images.h, dans l'ordre : leur dessin dans maquettes*.py.
ICONES = ['lecture', 'arret', 'rond', 'plus', 'moins', 'corbeille', 'ecoute', 'wifi', 'gauche', 'droite', 'pas',
          'accords', 'son', 'reglages', 'midi', 'haut', 'bas', 'effacer', 'copier', 'wifi', 'midi', 'corbeille',
          'gauche', 'droite', 'scene', 'scenes', 'effets', 'mixage', 'precedente', 'suivante', 'echanger', 'garder',
          'retablir', 'lecture', 'cadenas', 'clavier', 'suite', 'haut', 'bas']
EN_PLUS = {
    'copier': ('<rect x="4.5" y="4.5" width="8" height="8" rx="1.5" stroke-width="1.3"></rect>'
               '<path d="M2 9V2H9" stroke-width="1.3"></path>'),
}


def dessin_icone(nom):
    return EN_PLUS.get(nom) or P.ICONES_EN_PLUS.get(nom) or M.ICONES[nom]


# ---------------------------------------------------------------------------
# Les captures : l'essai d'interface, avec vecteur.c (la liste de dessin de
# l'app, ios/TakoTaktDS/liste.c) à la place de dessin.c

def enregistrer():
    os.makedirs(CAPTURES, exist_ok=True)
    coeur = [f'../source/coeur/{n}.c' for n in ('synthe', 'rendu.itcm.arm', 'accords', 'projet', 'sequenceur',
                                                 'rtpmidi', 'batterie.arm', 'ensemble', 'envoi', 'fichier_son')]
    binaire = os.path.join(SORTIE, 'interface_vecteur')
    subprocess.run(['cc', '-std=gnu11', '-O1', '-Wall', '-Wextra', '-Wno-unused-parameter',
                    '-Wno-deprecated-declarations', '-DESSAI_HOTE', '-DSAMPLES', '-Ihote', '-o', binaire, 'interface.c',
                    'faux_ds.c', 'vecteur.c', *coeur, '../source/ds/ui.c', '../source/ds/samples.c',
                    '../source/ds/images.c', '-lm'],
                   cwd=os.path.join(RACINE, 'essais'), check=True)
    r = subprocess.run([binaire], cwd=SORTIE, capture_output=True, text=True)
    # Ses deux dernières lignes : le bilan de l'essai d'interface, puis celui
    # de la liste (chaque liste rejouée en pixels a redonné l'écran).
    fin = r.stdout.strip().splitlines()[-2:]
    if r.returncode or len(fin) < 2 or ', 0 échecs' not in fin[0] or ', 0 écarts' not in fin[1]:
        sys.exit("L'essai d'interface a échoué avec la liste de dessin : " + ' / '.join(fin))
    return fin[0]


def charger(nom):
    with open(os.path.join(CAPTURES, nom + '.json')) as fh:
        return json.load(fh)


# ---------------------------------------------------------------------------
# Teintes

def rvb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def hexa(r, v, b):
    return '#%02X%02X%02X' % (round(r), round(v), round(b))


def mel(a, b, t):
    """De a vers b, t de 0 à 1."""
    return hexa(*(x + (y - x) * t for x, y in zip(rvb(a), rvb(b))))


def allume(c):
    """Une teinte vive : ce qui est allumé (l'accent, une piste, un état)."""
    r, v, b = rvb(c)
    return max(r, v, b) >= 0xB0 and max(r, v, b) - min(r, v, b) >= 0x38


def lum(c):
    r, v, b = rvb(c)
    return (0.2126 * r + 0.7152 * v + 0.0722 * b) / 255


# ---------------------------------------------------------------------------
# La liste d'un écran : [op, arguments, découpe]

def boite(op, a):
    if op in 'racpd':
        return a[0], a[1], a[2], a[3]
    if op == 'l':
        return min(a[0], a[2]), min(a[1], a[3]), abs(a[2] - a[0]) + 1, abs(a[3] - a[1]) + 1
    if op == 'i':
        return a[0], a[1], a[3], a[3]
    if op == 'k':
        return a[0], a[1], 24, 24
    if op == 't':
        t = POLICES[a[2]][0]
        return a[0], a[1] - t, a[5], t + 3
    raise ValueError(op)


def dedans(clip, b):
    return clip[0] <= b[0] and clip[1] <= b[1] and clip[2] >= b[0] + b[2] and clip[3] >= b[1] + b[3]


def commun(clip, b):
    x0, y0 = max(clip[0], b[0]), max(clip[1], b[1])
    x1, y1 = min(clip[2], b[0] + b[2]), min(clip[3], b[1] + b[3])
    return (x0, y0, x1, y1) if x0 < x1 and y0 < y1 else None


def pavage(morceaux, b):
    """Les morceaux, sans se chevaucher, couvrent-ils toute la boîte ?"""
    aire = sum((m[2] - m[0]) * (m[3] - m[1]) for m in morceaux)
    if aire != b[2] * b[3]:
        return False
    for i, m in enumerate(morceaux):
        for n in morceaux[i + 1:]:
            if m[0] < n[2] and n[0] < m[2] and m[1] < n[3] and n[1] < m[3]:
                return False
    return True


def lire(liste):
    """La liste de vecteur.c, rangée : chaque élément avec sa découpe (None :
    aucune). Une forme dessinée par morceaux (un panneau, redessiné sous
    chacune de ses cases) redevient une seule forme ; le filet clair posé en
    haut d'un arrondi devient son relief ; les traits qui se suivent, une
    courbe ; des colonnes voisines, une surface."""
    els, clip = [], (0, 0, L, H)
    for e in liste:
        if e[0] == 'C':
            clip = tuple(e[1:5])
        else:
            els.append([e[0], list(e[1:]), clip])

    # Les morceaux d'une même forme
    groupes = {}
    for i, (op, a, clip) in enumerate(els):
        if op in 'rap':
            groupes.setdefault((op, tuple(a)), []).append(i)
    retires = set()
    for (op, a), rangs in groupes.items():
        b = boite(op, a)
        morceaux = [commun(els[i][2], b) for i in rangs]
        if all(morceaux) and pavage(morceaux, b):
            els[rangs[0]][2] = None
            retires.update(rangs[1:])
    els = [e for i, e in enumerate(els) if i not in retires]
    for e in els:
        if e[2] and dedans(e[2], boite(e[0], e[1])):
            e[2] = None

    # Le relief : un filet d'un pixel, en haut d'un arrondi, entre ses coins
    sortie = []
    for op, a, clip in els:
        if op == 'r' and a[3] == 1 and sortie and sortie[-1][0] == 'a':
            pa = sortie[-1][1]
            if a[0] == pa[0] + pa[4] and a[1] == pa[1] and a[2] == pa[2] - 2 * pa[4] and pa[4] > 0:
                sortie[-1] = ['p', pa[:5] + [pa[5], a[4]], sortie[-1][2]]
                continue
        sortie.append([op, a, clip])
    els = sortie

    # Une surface sous une courbe : la DS la remplit colonne par colonne,
    # entre deux traits de la courbe. Les colonnes d'abord, en une surface.
    sortie, i = [], 0
    while i < len(els):
        op, a, clip = els[i]
        if op == 'r' and a[2] == 1:
            cols, autres, j = [], [], i
            while j < len(els) and els[j][2] == clip and (els[j][0] == 'l' or (
                    els[j][0] == 'r' and els[j][1][2] == 1 and els[j][1][4] == a[4]
                    and els[j][1][0] == a[0] + len(cols))):
                if els[j][0] == 'r':
                    cols.append((els[j][1][0], els[j][1][1], els[j][1][1] + els[j][1][3] - 1))
                else:
                    autres.append(els[j])
                j += 1
            if len(cols) >= 3:
                sortie.append(['S', [polygone(cols), a[4]], clip])
                sortie += autres
                i = j
                continue
        sortie.append(els[i])
        i += 1
    els = sortie

    # Les traits : une courbe épaisse est dessinée deux fois, décalée d'un
    # pixel ; des traits verticaux voisins remplissent une surface.
    sortie, i = [], 0
    while i < len(els):
        op, a, clip = els[i]
        if op != 'l':
            sortie.append(els[i])
            i += 1
            continue
        j = i
        while j < len(els) and els[j][0] == 'l' and els[j][1][4] == a[4] and els[j][2] == clip:
            j += 1
        sortie += traits([e[1][:4] for e in els[i:j]], a[4], clip)
        i = j
    return sortie


def polygone(cols):
    """Des colonnes voisines (x, haut, bas compris) : leur contour, d'un milieu de colonne à l'autre."""
    haut = [(x + 0.5, y) for x, y, _ in cols]
    bas = [(x + 0.5, y + 1) for x, _, y in cols]
    return ([(cols[0][0], haut[0][1])] + haut + [(cols[-1][0] + 1, haut[-1][1]), (cols[-1][0] + 1, bas[-1][1])]
            + bas[::-1] + [(cols[0][0], bas[0][1])])


def traits(segs, c, clip):
    """Une suite de traits d'une même teinte : ['L', points, épaisseur, c]
    pour une courbe, ['S', points, c] pour une surface (des colonnes)."""
    sortie, k = [], 0
    while k < len(segs):
        x0, y0, x1, y1 = segs[k]
        # des colonnes voisines : une surface, du haut de chacune à son bas
        if x0 == x1:
            cols = [(x0, min(y0, y1), max(y0, y1))]
            m = k + 1
            while m < len(segs) and segs[m][0] == segs[m][2] == cols[-1][0] + 1:
                cols.append((segs[m][0], min(segs[m][1], segs[m][3]), max(segs[m][1], segs[m][3])))
                m += 1
            if len(cols) >= 3:
                sortie.append(['S', [polygone(cols), c], clip])
                k = m
                continue
        # une courbe : le même trait deux fois, décalé d'un pixel
        pts, e = [], 1
        while k < len(segs):
            a = segs[k]
            double = k + 1 < len(segs) and any(
                segs[k + 1] == [a[0] + dx, a[1] + dy, a[2] + dx, a[3] + dy] for dx, dy in ((1, 0), (0, 1)))
            if pts and (double != (e == 2) or tuple(a[:2]) != pts[-1]):
                break
            e = 2 if double else 1
            if not pts:
                pts.append((a[0], a[1]))
            pts.append((a[2], a[3]))
            k += 2 if double else 1
        d = 1.0 if e == 2 else 0.5
        sortie.append(['L', [[(x + d, y + d) for x, y in pts], e, c], clip])
    return sortie


# ---------------------------------------------------------------------------
# Le rendu en SVG

def f(v):
    return ('%.2f' % v).rstrip('0').rstrip('.') if isinstance(v, float) else str(v)


class Ecran:
    """Un écran en SVG (viewBox 0 0 256 192). peau : 'net' ou 'lumiere'."""

    def __init__(self, liste, peau, cle):
        self.els = lire(liste)
        self.peau = peau
        self.id = 'e' + hashlib.md5(cle.encode()).hexdigest()[:7]
        self.defs = {}          # id → définition
        self.corps = []
        self.halos = {}         # flou → formes (ce qui est allumé éclaire autour)
        self.caches = []        # les formes allumées, pour ne pas les voiler de leur halo
        self.clip_en_cours = None
        self.fond = liste[0][5] if liste and liste[0][0] == 'r' else '#080810'

    # -- définitions
    def defn(self, nom, corps):
        ident = f'{self.id}-{nom}'
        self.defs.setdefault(ident, corps.replace('ID', ident))
        return ident

    def degrade(self, c):
        """Une surface allumée : plus claire en haut, plus dense en bas."""
        return self.defn('g' + c[1:], f'<linearGradient id="ID" x1="0" y1="0" x2="0" y2="1">'
                         f'<stop offset="0" stop-color="{mel(c, "#FFFFFF", 0.32)}"/>'
                         f'<stop offset="0.5" stop-color="{c}"/>'
                         f'<stop offset="1" stop-color="{mel(c, "#000000", 0.16)}"/></linearGradient>')

    def arete(self, c, force):
        """La lumière sur l'arête du haut : un contour qui s'éteint en descendant."""
        return self.defn(f'a{c[1:]}{int(force * 100)}', f'<linearGradient id="ID" x1="0" y1="0" x2="0" y2="1">'
                         f'<stop offset="0" stop-color="{c}" stop-opacity="{force}"/>'
                         f'<stop offset="0.6" stop-color="{c}" stop-opacity="0"/></linearGradient>')

    def decoupe(self, clip):
        x0, y0, x1, y1 = clip
        return self.defn(f'c{x0}-{y0}-{x1}-{y1}', f'<clipPath id="ID"><rect x="{x0}" y="{y0}" width="{x1 - x0}" '
                         f'height="{y1 - y0}"/></clipPath>')

    # -- sortie
    def poser(self, clip, s):
        if clip != self.clip_en_cours:
            if self.clip_en_cours:
                self.corps.append('</g>')
            if clip:
                self.corps.append(f'<g clip-path="url(#{self.decoupe(clip)})">')
            self.clip_en_cours = clip
        self.corps.append(s)

    def halo(self, flou, clip, s, cache=None):
        if self.peau != 'lumiere':
            return
        if clip:
            s = f'<g clip-path="url(#{self.decoupe(clip)})">{s}</g>'
        self.halos.setdefault(flou, []).append(s)
        if cache:
            self.caches.append(cache)

    # -- les formes
    def surface(self, clip, x, y, l, h, r, c, relief=None):
        rx = f' rx="{r}"' if r else ''
        forme = f'<rect x="{x}" y="{y}" width="{l}" height="{h}"{rx}'
        if self.peau == 'net':
            s = f'{forme} fill="{c}"/>'
            if relief:
                s += f'<rect x="{x + r}" y="{y}" width="{l - 2 * r}" height="1" fill="{relief}"/>'
            return self.poser(clip, s)
        petit, vif = min(l, h), allume(c)
        blanc = c == self.blanc
        # Un filet sombre : fin.
        if not vif and not blanc and not r and lum(c) < 0.3 and ((h == 1 and l >= 12) or (l == 1 and h >= 12)):
            if h == 1:
                return self.poser(clip, f'<rect x="{x}" y="{y + 0.25}" width="{l}" height="0.5" fill="{c}"/>')
            return self.poser(clip, f'<rect x="{x + 0.25}" y="{y}" width="0.5" height="{h}" fill="{c}"/>')
        if vif or blanc:
            fond = f'url(#{self.degrade(c)})' if h >= 5 and l >= 4 else c
            s = f'{forme} fill="{fond}"/>'
            if petit >= 9:
                s += (f'<rect x="{x + 0.3}" y="{y + 0.3}" width="{l - 0.6}" height="{h - 0.6}" '
                      f'rx="{max(r - 0.3, 0):g}" fill="none" stroke="url(#{self.arete("#FFFFFF", 0.7)})" '
                      f'stroke-width="0.6"/>')
            self.poser(clip, s)
            aire = l * h
            if blanc and aire > 260:
                flou, force = 5, 0.22          # une grande surface blanche : un halo discret
            elif petit <= 3:
                flou, force = 1.4, 0.95
            elif petit <= 8:
                flou, force = 2.4, 0.8
            elif petit <= 30:
                flou, force = 4, 0.6
            else:
                flou, force = 6, 0.5
            ombre = f'{forme} fill="{c}" opacity="{force}"/>'
            return self.halo(flou, clip, ombre, f'{forme} fill="#000"/>')
        s = f'{forme} fill="{c}"/>'
        if relief and petit >= 6:
            s += (f'<rect x="{x + 0.25}" y="{y + 0.25}" width="{l - 0.5}" height="{h - 0.5}" '
                  f'rx="{max(r - 0.25, 0):g}" fill="none" stroke="url(#{self.arete(mel(relief, "#FFFFFF", 0.25), 1)})" '
                  f'stroke-width="0.5"/>')
        self.poser(clip, s)

    def cadre(self, clip, x, y, l, h, r, c):
        vif = self.peau == 'lumiere' and (allume(c) or c == self.blanc)
        e = 1
        s = (f'<rect x="{x + e / 2}" y="{y + e / 2}" width="{l - e}" height="{h - e}" rx="{max(r - e / 2, 0):g}" '
             f'fill="none" stroke="{c}" stroke-width="{e}"')
        self.poser(clip, s + '/>')
        if vif:
            self.halo(2.4, clip, s + ' opacity="0.7"/>')

    def pointilles(self, clip, x, y, l, h, c):
        self.poser(clip, f'<rect x="{x + 0.5}" y="{y + 0.5}" width="{l - 1}" height="{h - 1}" rx="1.5" fill="none" '
                         f'stroke="{c}" stroke-width="1" stroke-dasharray="2 2" stroke-dashoffset="-1.5"/>')

    def courbe(self, clip, pts, e, c):
        chemin = ' '.join(f'{f(float(x))},{f(float(y))}' for x, y in pts)
        lumiere = self.peau == 'lumiere'
        ep = e if not lumiere else (1.5 if e == 2 else 0.75 if lum(c) < 0.3 and len(pts) == 2 else 1)
        s = (f'<polyline points="{chemin}" fill="none" stroke="{c}" stroke-width="{ep}" '
             f'stroke-linecap="{"round" if e == 2 else "square"}" stroke-linejoin="round"')
        self.poser(clip, s + '/>')
        if lumiere and allume(c) and e == 2:
            self.halo(2.4, clip, s + ' opacity="0.8"/>')

    def aire(self, clip, pts, c):
        chemin = ' '.join(f'{f(float(x))},{f(float(y))}' for x, y in pts)
        self.poser(clip, f'<polygon points="{chemin}" fill="{c}"/>')

    def icone(self, clip, x, y, n, t, c):
        s = (f'<svg x="{x}" y="{y}" width="{t}" height="{t}" viewBox="0 0 14 14" fill="none" stroke="currentColor" '
             f'stroke-linecap="round" stroke-linejoin="round" color="{c}">{dessin_icone(ICONES[n])}</svg>')
        self.poser(clip, s)
        if allume(c):
            self.halo(2.4, clip, f'<g opacity="0.7">{s}</g>')

    def potard(self, clip, x, y, v, origine, plein, vide):
        cx, cy, r = x + 12, y + 12, 9.3

        def arc(a, b):
            def pt(t):
                ang = math.radians(-135 + 270 * t / 254)
                return cx + r * math.sin(ang), cy - r * math.cos(ang)
            (xa, ya), (xb, yb) = pt(a), pt(b)
            grand = 1 if (b - a) * 270 / 254 > 180 else 0
            return f'M{xa:.2f} {ya:.2f}A{r} {r} 0 {grand} 1 {xb:.2f} {yb:.2f}'
        bas, haut = min(v, origine), max(v, origine)
        if haut - bas < 4:
            bas, haut = max(0, bas - 2), min(254, haut + 2)
        fin = ' stroke-linecap="round"' if self.peau == 'lumiere' else ''
        s = f'<path d="{arc(0, 254)}" fill="none" stroke="{vide}" stroke-width="2.6"{fin}/>'
        trace = f'<path d="{arc(bas, haut)}" fill="none" stroke="{plein}" stroke-width="2.6"{fin}'
        self.poser(clip, s + trace + '/>')
        if allume(plein):
            self.halo(2.4, clip, trace + ' opacity="0.8"/>')

    def texte(self, clip, x, yb, p, c, t, largeur, pose, l):
        taille, graisse, espace = POLICES[p]
        if pose == 1:
            x, ancre = x + largeur / 2, ' text-anchor="middle"'
        elif pose == 2:
            x, ancre = x + largeur, ' text-anchor="end"'
        else:
            ancre = ''
        esp = f' letter-spacing="{espace}"' if espace else ''
        self.poser(clip, f'<text x="{f(float(x))}" y="{yb}" font-size="{taille}" font-weight="{graisse}" '
                         f'fill="{c}"{ancre}{esp}>{html.escape(t)}</text>')

    # -- l'écran entier
    def svg(self, largeur, hauteur, label, blanc):
        self.blanc = blanc
        for op, a, clip in self.els:
            if op in 'ra':
                r = a[4] if op == 'a' else 0
                self.surface(clip, a[0], a[1], a[2], a[3], r, a[-1])
            elif op == 'p':
                self.surface(clip, a[0], a[1], a[2], a[3], a[4], a[5], a[6])
            elif op == 'c':
                self.cadre(clip, *a)
            elif op == 'd':
                self.pointilles(clip, *a)
            elif op == 'L':
                self.courbe(clip, *a)
            elif op == 'S':
                self.aire(clip, *a)
            elif op == 'i':
                self.icone(clip, *a)
            elif op == 'k':
                self.potard(clip, *a)
            elif op == 't':
                self.texte(clip, *a)
        if self.clip_en_cours:
            self.corps.append('</g>')
        lueur = ''
        if self.halos:
            cache = self.defn('cache', f'<mask id="ID" maskUnits="userSpaceOnUse" x="-24" y="-24" width="{L + 48}" '
                              f'height="{H + 48}"><rect x="-24" y="-24" width="{L + 48}" height="{H + 48}" '
                              f'fill="#FFF"/>{"".join(self.caches)}</mask>')
            for flou in sorted(self.halos):
                filtre = self.defn(f'f{int(flou * 10)}', f'<filter id="ID" filterUnits="userSpaceOnUse" x="-24" '
                                   f'y="-24" width="{L + 48}" height="{H + 48}" color-interpolation-filters="sRGB">'
                                   f'<feGaussianBlur stdDeviation="{flou}"/></filter>')
                lueur += f'<g filter="url(#{filtre})">{"".join(self.halos[flou])}</g>'
            lueur = f'<g mask="url(#{cache})" aria-hidden="true">{lueur}</g>'
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {L} {H}" width="{f(float(largeur))}" '
                f'height="{f(float(hauteur))}" role="img" aria-label="{html.escape(label)}" '
                f'font-family="Inter, system-ui, sans-serif" text-rendering="geometricPrecision" '
                f'style="display: block; overflow: visible">'
                f'<defs>{"".join(self.defs.values())}</defs>{"".join(self.corps)}{lueur}</svg>')


def ecran(nom, quel, peau, largeur, label=None):
    """L'écran 'haut' ou 'bas' d'une capture, en SVG de cette largeur."""
    cap = charger(nom)
    e = Ecran(cap[quel], peau, f'{nom}/{quel}/{peau}/{largeur}')
    label = label or ("Écran du haut" if quel == 'haut' else "Écran du bas")
    return e.svg(largeur, largeur * H / L, label, cap['teintes']['blanc'])


# ---------------------------------------------------------------------------
# L'iPhone : un 14 Pro, en points. Les deux écrans sur toute la largeur, l'un
# sur l'autre sans charnière, sous l'encoche ; les touches dessous.

TEL_L, TEL_H = 393, 852
SUR_HAUT, SUR_BAS = 59, 34
EC_H = TEL_L * H / L                # 294,75
Y_BAS = SUR_HAUT + EC_H             # 353,75
Y_COQUE = Y_BAS + EC_H              # 648,5
MARGE = 14
GRIS, LEGENDE, TEXTE, ENCRE = '#B5B5C6', '#9494A5', '#E7E7EF', '#101018'
IMAGES = {}                         # nom de fichier → adresse sur la toile (images.json)


def image(nom):
    return IMAGES.get(nom, f'images/{nom}')


def matiere(peau, tenu=None):
    """Une touche : du verre sombre, éclairé par le haut ; tenue, elle s'allume."""
    if peau == 'net':
        return f'background: {tenu}; color: {ENCRE}' if tenu else f'background: #292931; color: {TEXTE}'
    if tenu:
        r, v, b = rvb(tenu)
        return (f'background: linear-gradient(180deg, {mel(tenu, "#FFFFFF", 0.32)} 0%, {tenu} 50%, '
                f'{mel(tenu, "#000000", 0.16)} 100%); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.7), '
                f'0 0 4px rgba({r},{v},{b},0.9), 0 0 22px rgba({r},{v},{b},0.55); color: {ENCRE}')
    return ('background: linear-gradient(180deg, #2C2C37 0%, #1A1A22 100%); '
            'box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.3), inset 0 0 0 0.5px rgba(255,255,255,0.07), '
            f'inset 0 -1px 1.5px rgba(0,0,0,0.35), 0 1px 1.5px rgba(0,0,0,0.7), 0 6px 14px rgba(0,0,0,0.45); '
            f'color: {TEXTE}')


def touche(x, y, l, h, r, dedans, label, style, extra=''):
    return (f'<button type="button" aria-label="{html.escape(label)}" style="position: absolute; left: {f(float(x))}px; '
            f'top: {f(float(y))}px; width: {f(float(l))}px; height: {f(float(h))}px; border: 0; padding: 0; '
            f'border-radius: {f(float(r))}px; {style}; font-family: inherit; display: flex; align-items: center; '
            f'justify-content: center; gap: 7px{extra}">{dedans}</button>')


def mot(t, taille=12, graisse=500, c=None, extra=''):
    col = f'; color: {c}' if c else ''
    return f'<span style="font-size: {taille}px; font-weight: {graisse}; line-height: 1{col}{extra}">{html.escape(t)}</span>'


def chevron(sens, c=GRIS, t=14):
    d = {'haut': 'M3 9L7 5L11 9', 'bas': 'M3 5L7 9L11 5', 'gauche': 'M9 3L5 7L9 11', 'droite': 'M5 3L9 7L5 11'}[sens]
    return (f'<svg aria-hidden="true" width="{t}" height="{t}" viewBox="0 0 14 14" fill="none" stroke="{c}" '
            f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="{d}"/></svg>')


def croix(x, y, cote, peau, tenues, accent, cle):
    """La croix : une seule pièce, quatre touches. cle : de quoi nommer ses dégradés, sans doublon sur la toile."""
    s, a = cote, round(cote / 3)
    o, r, q = (s - a) / 2, 10, 5
    d = (f'M{o + r} 0H{o + a - r}A{r} {r} 0 0 1 {o + a} {r}V{o - q}A{q} {q} 0 0 0 {o + a + q} {o}H{s - r}'
         f'A{r} {r} 0 0 1 {s} {o + r}V{o + a - r}A{r} {r} 0 0 1 {s - r} {o + a}H{o + a + q}A{q} {q} 0 0 0 {o + a} '
         f'{o + a + q}V{s - r}A{r} {r} 0 0 1 {o + a - r} {s}H{o + r}A{r} {r} 0 0 1 {o} {s - r}V{o + a + q}'
         f'A{q} {q} 0 0 0 {o - q} {o + a}H{r}A{r} {r} 0 0 1 0 {o + a - r}V{o + r}A{r} {r} 0 0 1 {r} {o}H{o - q}'
         f'A{q} {q} 0 0 0 {o} {o - q}V{r}A{r} {r} 0 0 1 {o + r} 0Z')
    ident = 'x' + hashlib.md5(cle.encode()).hexdigest()[:7]
    if peau == 'net':
        fond = f'<path d="{d}" fill="#292931"/>'
        ombre = ''
    else:
        fond = (f'<defs><linearGradient id="{ident}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C2C37"/>'
                f'<stop offset="1" stop-color="#1A1A22"/></linearGradient><linearGradient id="{ident}b" x1="0" y1="0" '
                f'x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.3"/><stop offset="0.5" '
                f'stop-color="#FFFFFF" stop-opacity="0.04"/></linearGradient><radialGradient id="{ident}c"><stop '
                f'offset="0" stop-color="#101016"/><stop offset="1" stop-color="#1E1E27"/></radialGradient></defs>'
                f'<path d="{d}" fill="url(#{ident}a)" stroke="url(#{ident}b)" stroke-width="0.8"/>'
                f'<circle cx="{s / 2}" cy="{s / 2}" r="{a * 0.27:.1f}" fill="url(#{ident}c)"/>')
        ombre = '; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.7)) drop-shadow(0 6px 8px rgba(0,0,0,0.45))'
    html_ = (f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 {s} {s}" style="position: absolute; '
             f'left: {f(float(x))}px; top: {f(float(y))}px; overflow: visible{ombre}">{fond}</svg>')
    for nom, sens, bx, by in (('Haut', 'haut', o, 0), ('Bas', 'bas', o, s - o), ('Gauche', 'gauche', 0, o),
                              ('Droite', 'droite', s - o, o)):
        l, h = (a, o) if sens in ('haut', 'bas') else (o, a)
        tenu = sens in tenues
        lueur = ''
        if tenu:
            r_, v_, b_ = rvb(accent)
            lueur = (f'; background: radial-gradient(closest-side, rgba({r_},{v_},{b_},0.55), rgba({r_},{v_},{b_},0))')
        html_ += touche(x + bx, y + by, l, h, 8, chevron(sens, accent if tenu else GRIS), nom,
                        'background: transparent', lueur)
    return html_


def coque(peau, accent, live=False, tenues=(), cle=''):
    """Les touches de la DS, sous les écrans, sans rien d'autre : L, SELECT,
    START et R sur un rang, puis la croix à gauche et X Y A B à droite, de
    44 points (aujourd'hui : 31), jusqu'en bas de l'écran. Le milieu du bas
    reste libre : la barre d'accueil d'iOS y passe. tenues : celles qu'on
    tient, allumées (de l'accent en Compo, en blanc en Live, comme ce qui est
    choisi à l'écran)."""
    clair = '#F7F7FF' if live else accent
    m = lambda nom: matiere(peau, clair if nom in tenues else None)     # noqa: E731
    enc = lambda nom: ENCRE if nom in tenues else GRIS                  # noqa: E731
    s = ''
    le, hl, ya = 100, 44, Y_COQUE + 8
    s += touche(MARGE, ya, le, hl, hl / 2, mot('L', 16, 600), 'L', m('L'))
    s += touche(TEL_L - MARGE - le, ya, le, hl, hl / 2, mot('R', 16, 600), 'R', m('R'))
    lp, hp = 64, 32
    for k, nom in enumerate(('SELECT', 'START')):
        s += touche(TEL_L / 2 - lp - 4 + k * (lp + 8), ya + (hl - hp) / 2, lp, hp, hp / 2,
                    mot(nom, 10.5, 600, enc(nom), '; letter-spacing: 0.5px'), nom, m(nom))
    yb, cote = ya + hl + 8, 126
    s += croix(MARGE, yb, cote, peau, tenues, clair, cle)
    d, e = 44, 38
    cx, cy = TEL_L - MARGE - d / 2 - e, yb + cote / 2
    for nom, dx, dy in (('X', 0, -e), ('Y', -e, 0), ('A', e, 0), ('B', 0, e)):
        s += touche(cx + dx - d / 2, cy + dy - d / 2, d, d, d / 2, mot(nom, 16, 600), nom, m(nom))
    return s


def telephone(nom, peau='lumiere', tenues=(), titre=None):
    """L'app entière : les deux écrans d'une capture et la coque."""
    cap = charger(nom)
    lumiere = peau == 'lumiere'
    fond_coque = ('linear-gradient(180deg, #14141C 0%, #0A0A0F 100%)' if lumiere else '#101018')
    filet = ('; box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.07)' if lumiere else '')
    return (f'<main aria-label="{html.escape(titre or nom)}" style="position: relative; width: {TEL_L}px; '
            f'height: {TEL_H}px; overflow: hidden; background: #000000; font-family: Inter, system-ui, sans-serif">'
            f'<div aria-hidden="true" style="position: absolute; left: 0; top: {Y_COQUE}px; width: {TEL_L}px; '
            f'height: {TEL_H - Y_COQUE}px; background: {fond_coque}{filet}"></div>'
            f'<section aria-label="Écran du haut" style="position: absolute; left: 0; top: {SUR_HAUT}px; '
            f'width: {TEL_L}px; height: {EC_H}px">{ecran(nom, "haut", peau, TEL_L)}</section>'
            f'<section aria-label="Écran du bas" style="position: absolute; left: 0; top: {Y_BAS}px; '
            f'width: {TEL_L}px; height: {EC_H}px">{ecran(nom, "bas", peau, TEL_L)}</section>'
            f'<section aria-label="Touches">{coque(peau, cap["teintes"]["accent"], cap["mode"] == 1, tenues, f"{nom}/{peau}")}</section>'
            f'</main>')


# ---------------------------------------------------------------------------
# L'app d'aujourd'hui : les pixels de la DS agrandis au plus proche, et la
# coque de Console.swift (mêmes mesures, mêmes teintes).

def images_png(nom):
    """Les deux écrans d'une capture, en PNG de 256 × 192 (images/<nom>-haut.png, -bas.png)."""
    with open(os.path.join(CAPTURES, nom + '.png'), 'rb') as fh:
        d = fh.read()
    pos, idat, l, h = 8, b'', 0, 0
    while pos < len(d):
        n, sorte = struct.unpack('>I4s', d[pos:pos + 8])
        if sorte == b'IHDR':
            l, h = struct.unpack('>II', d[pos + 8:pos + 16])
        elif sorte == b'IDAT':
            idat += d[pos + 8:pos + 8 + n]
        pos += 12 + n
    brut = zlib.decompress(idat)
    e = l // L                              # l'échelle de la capture
    ligne = 1 + l * 3

    def bloc(sorte, corps):
        return struct.pack('>I', len(corps)) + sorte + corps + struct.pack('>I', zlib.crc32(sorte + corps))
    os.makedirs(os.path.join(SORTIE, 'images'), exist_ok=True)
    for quel, y0 in (('haut', 0), ('bas', (H + 6) * e)):
        lignes = b''
        for y in range(H):
            r = brut[(y0 + y * e) * ligne + 1:(y0 + y * e + 1) * ligne]
            lignes += b'\0' + b''.join(r[x * e * 3:x * e * 3 + 3] for x in range(L))
        with open(os.path.join(SORTIE, 'images', f'{nom}-{quel}.png'), 'wb') as fh:
            fh.write(b'\x89PNG\r\n\x1a\n' + bloc(b'IHDR', struct.pack('>IIBBBBB', L, H, 8, 2, 0, 0, 0))
                     + bloc(b'IDAT', zlib.compress(lignes, 9)) + bloc(b'IEND', b''))


def telephone_actuel(nom):
    """Comme Console.swift : l'échelle, la charnière de 6, 176 points de touches."""
    images_png(nom)
    zone_h = TEL_H - SUR_HAUT - SUR_BAS
    ech = min(TEL_L / L, (zone_h - 176 - 6) / (2 * H))
    l, h = L * ech, H * ech
    x = round(TEL_L / 2 - l / 2)
    y_bas = SUR_HAUT + h + 6
    s = ''
    for quel, y in (('haut', SUR_HAUT), ('bas', y_bas)):
        s += (f'<img src="{image(f"{nom}-{quel}.png")}" alt="Écran du {quel}, en pixels de la DS" style="position: '
              f'absolute; left: {x}px; top: {f(y)}px; width: {f(l)}px; height: {f(h)}px; image-rendering: pixelated">')
    # disposer() : les gâchettes, SELECT et START, la croix, X Y A B
    x0, x1, y0 = 12, TEL_L - 12, y_bas + h + 10
    plat = 'background: #292931; color: #E7E7EF; font-family: system-ui, sans-serif'
    s += touche(x0, y0, 76, 36, 18, mot('L', 16, 700), 'L', plat)
    s += touche(x1 - 76, y0, 76, 36, 18, mot('R', 16, 700), 'R', plat)
    s += touche(TEL_L / 2 - 6 - 72, y0 + 4, 72, 28, 14, mot('SELECT', 11, 700), 'SELECT', plat)
    s += touche(TEL_L / 2 + 6, y0 + 4, 72, 28, 14, mot('START', 11, 700), 'START', plat)
    dessous = y0 + 36 + 8
    cote = max(60, min(TEL_H - SUR_BAS - 10 - dessous, 150, (x1 - x0 - 24) / 2))
    c = cote / 3
    for bx, noms in ((x0, None), (x1 - cote, 'XYAB')):
        cases = {(1, 0): 0, (0, 1): 1, (2, 1): 2, (1, 2): 3}
        if noms is None:
            s += (f'<div aria-hidden="true" style="position: absolute; left: {f(bx + c - 1)}px; top: {f(dessous + c + 2)}px; '
                  f'width: {f(c + 2)}px; height: {f(c - 4)}px; background: #292931"></div>'
                  f'<div aria-hidden="true" style="position: absolute; left: {f(bx + c + 2)}px; top: {f(dessous + c - 1)}px; '
                  f'width: {f(c - 4)}px; height: {f(c + 2)}px; background: #292931"></div>')
        for (i, j), k in cases.items():
            if noms:
                s += touche(bx + i * c + 3, dessous + j * c + 3, c - 6, c - 6, c, mot(noms[k], 16, 700), noms[k], plat)
            else:
                s += touche(bx + i * c + 2, dessous + j * c + 2, c - 4, c - 4, 6, mot('▲◀▶▼'[k], 16, 700),
                            ('Haut', 'Gauche', 'Droite', 'Bas')[k], plat)
    return (f'<main aria-label="L’app aujourd’hui" style="position: relative; width: {TEL_L}px; height: {TEL_H}px; '
            f'overflow: hidden; background: #101018; font-family: system-ui, sans-serif">'
            f'<div aria-hidden="true" style="position: absolute; left: 133.5px; top: 11px; width: 126px; height: 37px; '
            f'border-radius: 19px; background: #000000"></div>{s}</main>')


# ---------------------------------------------------------------------------
# Les planches

def loupe(nom='lecture-pas', z=4):
    """Le même coin des deux écrans, quatre fois plus grand : aujourd'hui, net, en lumière."""
    images_png(nom)
    lw, hh, hb = 126, 36, 58                # le coin : 126 pixels de large, 36 du haut, 58 du bas
    colonnes = (("Aujourd’hui", "Les pixels de la DS, agrandis", None),
                ("Net", "Le même dessin, en vecteurs", 'net'),
                ("Lumière", "Et ce qui est allumé éclaire", 'lumiere'))
    s = ''
    for titre, sous, peau in colonnes:
        vues = ''
        for quel, h in (('haut', hh), ('bas', hb)):
            if peau:
                dedans = ecran(nom, quel, peau, L * z)
            else:
                dedans = (f'<img src="{image(f"{nom}-{quel}.png")}" alt="Écran du {quel}, en pixels de la DS" '
                          f'style="display: block; width: {L * z}px; height: {H * z}px; image-rendering: pixelated">')
            vues += (f'<div style="width: {lw * z}px; height: {h * z}px; overflow: hidden; border-radius: 10px; '
                     f'background: #000000">{dedans}</div>')
        s += (f'<section style="display: flex; flex-direction: column; gap: 12px"><div><h2 style="margin: 0; '
              f'font-size: 22px; font-weight: 600; color: {TEXTE}">{titre}</h2><p style="margin: 4px 0 4px; '
              f'font-size: 14px; font-weight: 500; color: {LEGENDE}">{sous}</p></div>{vues}</section>')
    l, h = 3 * lw * z + 2 * 32 + 2 * 40, 2 * 40 + 62 + (hh + hb) * z + 12
    return (f'<main aria-label="À la loupe" style="width: {l}px; height: {h}px; box-sizing: border-box; padding: 40px; '
            f'display: flex; gap: 32px; background: #16161C; font-family: Inter, system-ui, sans-serif">{s}</main>', l, h)


def couleurs(e=0.6):
    """L'accent au choix (Réglages › Écran) : les écrans et la coque le suivent."""
    s = ''
    for nom, titre in (('pas-rose', 'Rose'), ('pas-lilas', 'Lilas'), ('pas-menthe', 'Menthe'), ('pas-citron', 'Citron')):
        s += (f'<figure style="margin: 0; display: flex; flex-direction: column; gap: 14px; align-items: center">'
              f'<div style="width: {TEL_L * e:.1f}px; height: {TEL_H * e:.1f}px; overflow: hidden; border-radius: '
              f'{55 * e:.0f}px"><div style="width: {TEL_L}px; height: {TEL_H}px; transform: scale({e}); '
              f'transform-origin: 0 0">{telephone(nom, "lumiere", tenues=("A",), titre=titre)}</div></div>'
              f'<figcaption style="font-size: 15px; font-weight: 600; color: {TEXTE}">{titre}</figcaption></figure>')
    l, h = round(4 * TEL_L * e + 3 * 40 + 2 * 40), round(TEL_H * e + 2 * 40 + 34)
    return (f'<main aria-label="Couleurs" style="width: {l}px; height: {h}px; box-sizing: border-box; padding: 40px; '
            f'display: flex; gap: 40px; background: #16161C; font-family: Inter, system-ui, sans-serif">{s}</main>', l, h)


PRINCIPES = (
    "App iPhone : les mêmes écrans, mieux dessinés\n"
    "• Aujourd'hui : chaque pixel de la DS devient un carré de 4 à 5 pixels de l'iPhone ; la coque est plate.\n"
    "• Net : ce que l'interface demande au dessin (rectangles, arrondis, textes, icônes) est dessiné à la définition "
    "de l'iPhone, en Inter. Les écrans prennent toute la largeur, sans charnière ; le haut de l'app est noir, "
    "l'encoche s'y perd.\n"
    "• Lumière : ce que l'iPhone sait faire et pas la DS. Ce qui est allumé éclaire (dégradé, halo : pas, notes, "
    "voyants, lecture), les surfaces prennent la lumière par le haut, les filets sont fins. Le langage de l'icône.\n"
    "• La coque : les touches de la DS, seules, en verre sombre, de 44 points (31 aujourd'hui), jusqu'en bas de "
    "l'écran ; tenues, elles s'allument (l'accent en Compo, le blanc en Live).\n"
    "• Rien n'est recopié : ces écrans sortent de l'interface elle-même (ui.c), qui ne change pas ; le miroir et "
    "les projets restent ceux de la DS.\n"
    "• Dans l'app : le rendu « lumière » et la coque y sont (Ecran.swift, Touches.swift), d'après la même liste de "
    "dessin (liste.c). « Aujourd'hui » et « Net » ne sont qu'ici. Pas mesuré sur l'iPhone : ce que ce dessin coûte "
    "au processeur.")

# (fichier, titre, ce qu'il montre) par rangée ; un téléphone : la capture, le rendu, les touches tenues.
RANGS = [
    ("App iPhone : aujourd'hui, net, en lumière", [
        ('iPhone-Aujourdhui', "Aujourd'hui : les pixels de la DS, agrandis", ('actuel', 'lecture-pas')),
        ('iPhone-Net', 'Net : le même écran, en vecteurs', ('tel', 'lecture-pas', 'net', ())),
        ('iPhone-Lumiere', 'Lumière : ce qui est allumé éclaire', ('tel', 'lecture-pas', 'lumiere', ())),
        ('iPhone-Loupe', 'À la loupe : le même coin, quatre fois plus grand', ('loupe',)),
    ]),
    ('Compo, en lumière', [
        ('iPhone-Compo-Accords', 'Compo · Accords', ('tel', 'lecture-accords', 'lumiere', ())),
        ('iPhone-Compo-Son', 'Compo · Son', ('tel', 'son', 'lumiere', ())),
        ('iPhone-Compo-Sons', 'Compo · Son · la vue des sons', ('tel', 'son-vue-sons', 'lumiere', ())),
        ('iPhone-Compo-Melodie', 'Compo · Pas · Mélodie', ('tel', 'pas-melodie', 'lumiere', ())),
        ('iPhone-Compo-Batterie', 'Compo · Pas · Batterie, en lecture', ('tel', 'batterie-lecture', 'lumiere', ())),
        ('iPhone-Compo-Reglages', 'Compo · Réglages · Écran, une version à installer',
         ('tel', 'reglages-app-nouvelle', 'lumiere', ())),
    ]),
    ('Live, en lumière', [
        ('iPhone-Live-Scenes', 'Live · Scènes', ('tel', 'live-1-preparer', 'lumiere', ())),
        ('iPhone-Live-Jouer', 'Live · Jouer', ('tel', 'live-2-lancer', 'lumiere', ())),
        ('iPhone-Live-Attente', 'Live · Jouer · une scène attend', ('tel', 'live-3-enchainer', 'lumiere', ())),
        ('iPhone-Live-Break', 'Live · Gestes · Break tenu (Y)', ('tel', 'live-5-lacher', 'lumiere', ('Y',))),
        ('iPhone-Live-Mixage', 'Live · Mixage', ('tel', 'live-mixage', 'lumiere', ())),
        ('iPhone-Live-Miroir', 'Miroir : l’écran du chef', ('tel', 'miroir-jouer', 'lumiere', ())),
    ]),
    ('Accueil, couleurs', [
        ('iPhone-Accueil', 'Accueil', ('tel', 'accueil', 'lumiere', ())),
        ('iPhone-Couleurs', 'Couleurs : l’accent au choix, la coque le suit', ('couleurs',)),
    ]),
]


def fermer(corps):
    """Le format de la toile veut chaque élément fermé par sa balise (<rect …></rect>, pas <rect …/>)."""
    return re.sub(r'<(rect|path|circle|polyline|polygon|stop|feGaussianBlur)\b([^<>]*?)/>', r'<\1\2></\1>', corps)


def planche(quoi):
    if quoi[0] == 'actuel':
        return telephone_actuel(quoi[1]), TEL_L, TEL_H
    if quoi[0] == 'tel':
        return telephone(quoi[1], quoi[2], quoi[3]), TEL_L, TEL_H
    return loupe() if quoi[0] == 'loupe' else couleurs()


def main():
    print(enregistrer())
    chemin = os.path.join(SORTIE, 'images.json')
    if os.path.exists(chemin):
        with open(chemin) as fh:
            IMAGES.update(json.load(fh))
    os.makedirs(PROJET, exist_ok=True)
    boards, ordre, notes, apercu = {}, [], {}, []
    y = 0
    for r, (titre_rang, liste) in enumerate(RANGS):
        x = 0
        apercu.append(f'<h2>{html.escape(titre_rang)}</h2><div class="l">')
        for nom, titre, quoi in liste:
            corps, l, h = planche(quoi)
            with open(os.path.join(PROJET, f'{nom}.dc.html'), 'w') as fh:
                fh.write(M.fichier_dc(titre, fermer(corps), l, h))
            boards[f'{nom}.dc.html'] = {'x': x, 'y': y, 'w': l, 'h': h, 'title': titre, 'page': 'iphone'}
            if quoi[0] in ('actuel', 'tel'):
                boards[f'{nom}.dc.html']['radius'] = 55
            ordre.append(f'{nom}.dc.html')
            apercu.append(f'<div class="p" id="{nom}">{corps}<p>{html.escape(titre)}</p></div><!--/p-->')
            x += l + 80
        apercu.append('</div>')
        notes[f'iphone{r}'] = {'x': 0, 'y': y - 300, 'text': titre_rang, 'kind': 'title1', 'maxW': x - 80,
                               'page': 'iphone'}
        if r == 0:
            notes['iphone-principes'] = {'x': x, 'y': 0, 'w': 560, 'text': PRINCIPES, 'fill': 'pink', 'size': 's',
                                         'page': 'iphone'}
        y += TEL_H + 420
    with open(os.path.join(SORTIE, 'page.json'), 'w') as fh:
        json.dump({'page': {'id': 'iphone', 'name': 'App iPhone'}, 'boards': boards, 'order': ordre, 'notes': notes},
                  fh, ensure_ascii=False, indent=1)
    if len(sys.argv) > 1:
        # L'index de la toile, plus la page : ce qui n'est pas d'elle reste tel quel.
        with open(sys.argv[1]) as fh:
            index = json.load(fh)
        index['pages'] = [p for p in index.get('pages', []) if p['id'] != 'iphone'] + [{'id': 'iphone',
                                                                                         'name': 'App iPhone'}]
        for cle, neuf in (('boards', boards), ('notes', notes)):
            garde = {k: v for k, v in index.get(cle, {}).items() if v.get('page') != 'iphone'}
            index[cle] = {**garde, **neuf}
        index['order'] = [n for n in index.get('order', []) if n not in boards] + ordre
        with open(os.path.join(PROJET, 'canvas.json'), 'w') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(SORTIE, 'apercu.html'), 'w') as fh:
        fh.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Aperçu : app iPhone</title>'
                 + M.POLICE.replace('&amp;', '&') + '<style>body{margin:0;background:#333;font-family:Inter,sans-serif;'
                 'color:#ddd}.l{display:flex;gap:24px;padding:24px;align-items:flex-start}h2{margin:24px 24px 0;'
                 'font-size:20px}.p>p{font-size:12px;margin:6px 0}'
                 f'.p>main[style*="width: {TEL_L}px"]{{border-radius:55px}}</style></head><body>'
                 + ''.join(apercu) + '</body></html>')
    print(f'{len(ordre)} maquettes dans {os.path.relpath(PROJET)}, aperçu : {os.path.relpath(SORTIE)}/apercu.html')


if __name__ == '__main__':
    main()
