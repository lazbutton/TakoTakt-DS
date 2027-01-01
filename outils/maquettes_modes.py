#!/usr/bin/env python3
# TakoTakt DS : deux modes, une gâchette. Les maquettes de la page « Compo et
# Live » de la toile « Maquettes TakoTakt DS » : l'interface d'avant, retirée le
# 1er janvier 2027 (voir maquettes.py ; gardé pour les planches du Lab). Live et
# les écrans de Compo dessinés ici y sont (avec les deux modes, R, R ⇅, L et la
# pastille du mode) ; ce qui en diffère est dit dans A_TRANCHER, plus bas.
#
# L'écran du bas montrait tout à la fois, avec de petites cibles (la bande
# des pages, la corbeille, Suivre : 12 pixels de haut ; les boutons des
# projets : 15). Ses éléments se partagent en deux modes, et la gâchette R
# passe de l'un à l'autre :
# - Compo, l'atelier : écrire les pas, les accords, les sons, régler le
#   projet. Au stylet : aucune cible sous 24 × 22 pixels, un seul panneau de
#   réglages, celui de ce qu'on a choisi (le pas ; la piste par un onglet) ;
# - Live, la scène : jouer un set. Des scènes (ce qui joue, la page de
#   chaque piste, un cycle) qui tournent en boucle jusqu'à Suivante, des pads
#   pour couper, des gestes à tenir pour monter et lâcher sur le 1 (Break,
#   Roulement, Écho, le filtre). En haut, un tableau de bord : la scène, sa
#   mesure, la suivante et quand, l'accord, le set entier.
#
# Les touches : R court, changer de mode ; R tenu, l'autre mode le temps de
# le tenir ; L court, onglet suivant ; L tenu + toucher, l'autre geste
# (couper tout de suite plutôt qu'à la mesure, ±0,1 BPM). Le reste comme
# avant ; au stylet, R ⇅ dans les onglets fait comme R. Le mode se voit au
# pied de l'écran du haut, à droite, juste au-dessus de R : une pastille
# COMPO | LIVE.
#
# Même système que l'interface d'avant (maquettes_proposition.py) :
# ses teintes, ses polices, ses éléments ; le blanc pour ce qui est choisi en
# Live, l'accent en Compo. Faisable sur la DS : rien de plus que ce qu'elle
# dessine déjà (rectangles arrondis de 8 au plus, filets, Inter en bitmap).
#
# Ne se lance pas : maquettes_labo.py s'en sert.

import maquettes as M
import maquettes_proposition as P
from maquettes_proposition import (COUL, K, L, S, X8, bande_accords, boite, bouton, bouton_libre, cel, contour,
                                   dessin, div, esc, grille_pas, icone, jauge, ligne, mel, panneau, rack, rect, sp,
                                   spol, tx, tx_c, tx_d)

PISTES = M.PISTES

# Les icônes des onglets de Live et quelques autres, dans le dessin de celles
# d'images.swift (14 × 14, traits de 1,2 à 1,6)
P.ICONES_EN_PLUS.update({
    'scene': ''.join(f'<rect x="{x}" y="{y}" width="4.8" height="4.8" rx="1.1" fill="currentColor" stroke="none">'
                     f'</rect>' for x in (1.6, 7.6) for y in (1.6, 7.6)),
    'mixage': ('<path d="M3 1.8V12.2M7 1.8V12.2M11 1.8V12.2" stroke-width="1.2"></path>'
               '<rect x="1.2" y="7.6" width="3.6" height="2.4" rx="0.7" fill="currentColor" stroke="none"></rect>'
               '<rect x="5.2" y="3.2" width="3.6" height="2.4" rx="0.7" fill="currentColor" stroke="none"></rect>'
               '<rect x="9.2" y="5.6" width="3.6" height="2.4" rx="0.7" fill="currentColor" stroke="none"></rect>'),
    'effets': ('<rect x="1.5" y="1.5" width="11" height="11" rx="2.2" stroke-width="1.3"></rect>'
               '<path d="M8.6 3.6V12.5M1.5 5.4H6.8" stroke-width="0.9"></path>'
               '<circle cx="8.6" cy="5.4" r="2.1" fill="currentColor" stroke="none"></circle>'),
    'tempo': ('<path d="M4.2 12.5L5.9 1.8H8.1L9.8 12.5Z" stroke-width="1.3"></path>'
              '<path d="M5 9.6H9" stroke-width="1.1"></path><path d="M7 9.6L10.9 3.4" stroke-width="1.4"></path>'),
    'clavier': ('<rect x="1.5" y="2" width="11" height="10" rx="1.3" stroke-width="1.2"></rect>'
                '<path d="M5.2 7.5V12M8.8 7.5V12" stroke-width="1"></path>'
                '<rect x="4.1" y="2" width="2.2" height="5.6" fill="currentColor" stroke="none"></rect>'
                '<rect x="7.7" y="2" width="2.2" height="5.6" fill="currentColor" stroke="none"></rect>'),
    'retablir': ('<path d="M3.2 7.6A4 4 0 1 0 4.6 4.1" stroke-width="1.4"></path>'
                 '<path d="M2.8 1.9V4.7H5.6" stroke-width="1.4"></path>'),
    'echo': ('<circle cx="3.6" cy="7" r="1.7" fill="currentColor" stroke="none"></circle>'
             '<path d="M6.6 4.4A3.4 3.4 0 0 1 6.6 9.6M9.4 2.4A6.3 6.3 0 0 1 9.4 11.6" stroke-width="1.4"></path>'),
    'suite': ''.join(f'<circle cx="{x}" cy="7" r="1.3" fill="currentColor" stroke="none"></circle>'
                     for x in (3, 7, 11)),
    'echanger': ('<path d="M4.6 12V2.4M2.2 4.8L4.6 2.4L7 4.8M9.4 2V11.6M7 9.2L9.4 11.6L11.8 9.2" '
                 'stroke-width="1.5"></path>'),
    'scenes': ''.join(f'<rect x="1.5" y="{y}" width="3" height="2.6" rx="0.6" fill="currentColor" stroke="none"></rect>'
                      f'<path d="M6.5 {y + 1.3}H12.5" stroke-width="1.4"></path>' for y in (1.8, 5.7, 9.6)),
    'precedente': ('<path d="M3 2.5V11.5" stroke-width="1.6"></path>'
                   '<polygon points="11.5,2.5 5,7 11.5,11.5" fill="currentColor" stroke="none"></polygon>'),
    'suivante': ('<polygon points="2.5,2.5 9,7 2.5,11.5" fill="currentColor" stroke="none"></polygon>'
                 '<path d="M11 2.5V11.5" stroke-width="1.6"></path>'),
    'garder': ('<path d="M7 1.8V8.2M4.4 5.8L7 8.4L9.6 5.8" stroke-width="1.4"></path>'
               '<path d="M2 9V11.6H12V9" stroke-width="1.4"></path>'),
})


# ---------------------------------------------------------------------------
# Le mode : la pastille du pied, les onglets

def pastille_mode(mode, x, y):
    """R, puis COMPO | LIVE (72 × 11) : la moitié du mode allumée, l'accent en
    Compo, le blanc en Live. Au pied de l'écran du haut, à droite : juste
    au-dessus de la gâchette R."""
    live = mode == 'live'
    s = boite(x, y, 10, 11, tx_c(0, 8, 10, 'c', K['legende'], 'R'), None, 2, contour(K['creux']))
    p = ''
    for k, (nom, w, xx) in enumerate((('COMPO', 42, 0), ('LIVE', 30, 42))):
        allume = (k == 1) == live
        if allume:
            p += rect(xx, 0, w, 11, K['blanc'] if live else K['accent'], 5)
        p += tx_c(xx, 8, w, 'c', K['facade'] if allume else K['legende'], nom)
    return s + boite(x + 14, y, 72, 11, p, None, 5, contour(K['creux']))


def pied2(mode, voix=0, permises=8, couleurs=(), g=0, d=0, message=None, sorte='ok'):
    """Le pied de l'afficheur : les voix et les niveaux, plus courts, puis R
    et la pastille du mode. Un message prend la place des voix et des niveaux."""
    s = rect(0, 178, L, 1, K['case'])
    s += pastille_mode(mode, 166, 180)
    if message:
        s += rect(0, 179, 162, 13, mel(K['ecran'], K[sorte], 3))
        s += rect(6, 183, 5, 5, K[sorte], 2)
        s += tx(16, 189, 't', K['texte'], message)
        return s
    for i in range(permises):
        s += rect(6 + i * 6, 182, 4, 6, couleurs[i] if i < len(couleurs) else K['case'], 1)
    s += ligne(6 + permises * 6 + 3, 188, [sp('p', K['texte'], str(voix)), sp('p', K['legende'], f'/{permises} voix', 1)])
    for c, (y, n) in enumerate(((182, g), (186, d))):
        segs = ''
        for i in range(16):
            col = K['alerte'] if i >= 15 else (K['attente'] if i >= 12 else K['ok'])
            segs += div(f'width: {3 * S}px; height: {2 * S}px; background: {col if i * 33 / 16 < n else K["case"]}')
        s += div(f'{P.pos(97, y)}; display: flex; gap: {S}px', segs)
    return s


class pied_du_mode:
    """Les écrans du haut d'avant (maquettes_proposition), avec le pied du
    mode à la place du leur."""

    def __init__(self, mode):
        self.mode = mode

    def __enter__(self):
        self.ancien = P.pied
        P.pied = lambda *a, **kw: pied2(self.mode, *a, **kw)

    def __exit__(self, *e):
        P.pied = self.ancien


ONGLETS = {
    'compo': [('Pas', 'pas'), ('Accords', 'accords'), ('Son', 'son'), ('Réglages', 'reglages')],
    'live': [('Jouer', 'scene'), ('Scènes', 'scenes'), ('Gestes', 'effets'), ('Mixage', 'mixage')],
}


def onglets(mode, page, lecture=False):
    """La barre d'onglets du mode, à la même place dans les deux : quatre
    onglets de 44, R ⇅ (changer de mode au stylet, comme R) et la lecture.
    Le voyant de l'onglet : l'accent en Compo, le blanc en Live."""
    live = mode == 'live'
    s = rect(0, 162, L, 30, K['panneau']) + rect(0, 162, L, 1, K['releve'])
    nav = ''
    for i, (nom, ic) in enumerate(ONGLETS[mode]):
        choisi = nom == page
        col = K['texte'] if choisi else K['legende']
        inner = icone(ic, 15, 3, col) + tx_c(0, 26, 44, 'p', col, nom)
        if choisi:
            inner += rect(14, 0, 16, 2, K['blanc'] if live else K['accent'], 1)
        nav += bouton_libre(2 + i * 44, 162, 44, 30, inner, courant=choisi)
    s += f'<nav aria-label="Onglets de {"Live" if live else "Compo"}">{nav}</nav>'
    ech = tx(6, 16, 'c', K['second'], 'R') + icone('echanger', 15, 6, K['texte'], 12)
    s += bouton_libre(182, 165, 32, 24, boite(0, 0, 32, 24, ech, K['releve'], 6,
                                              f'; box-shadow: inset 0 {S}px 0 {P.gris(7)}'),
                      label='Changer de mode (R)')
    if lecture:
        s += bouton(218, 165, 34, 24, ic='arret', style='second', fond=K['ok'], encre=K['facade'], label='Arrêt', r=6)
    else:
        s += bouton(218, 165, 34, 24, ic='lecture', style='second', label='Lecture', r=6)
    return s


def ecran2(haut, bas, titre_, mode='compo'):
    """Les deux écrans l'un sur l'autre ; en Live, le bas est aussi noir que le haut."""
    fond = K['ecran'] if mode == 'live' else K['facade']
    return (f'<main aria-label="{esc(titre_)}" style="position: relative; width: 512px; height: 780px; '
            f'background: #000000; font-family: Inter, system-ui, sans-serif; overflow: hidden">'
            f'<section aria-label="Écran du haut" style="position: absolute; left: 0; top: 0; width: 512px; '
            f'height: 384px; background: {K["ecran"]}; overflow: hidden">{haut}</section>'
            f'<section aria-label="Écran du bas" style="position: absolute; left: 0; top: 396px; width: 512px; '
            f'height: 384px; background: {fond}; overflow: hidden">{bas}</section></main>')


# ---------------------------------------------------------------------------
# Éléments de Compo : le rail des pistes, des segments, les pages, un panneau
# de réglages plus haut

def rail2(sel, sonne='00000', y=2, h=22):
    """Les pistes, 22 de haut (18 avant)."""
    inner, x = '', 0
    for t, nom in enumerate(PISTES):
        w = P.LARG5[t]
        choisi = t == sel
        b = rect(1, 1, w - 2, h - 2, mel(K['case'], COUL[t], 4), 4) if choisi else ''
        b += rect(5, 8, 5, 5, K['blanc'] if sonne[t] == '1' else COUL[t], 2)
        b += tx(12, 15, 'p', K['texte'] if choisi else K['second'], nom)
        inner += bouton_libre(x, 0, w, h, b, courant=choisi, label=nom)
        x += w
    return panneau(4, y, 248, h, inner, r=5, relief=False)


def segments(x, y, w, h, noms, sel, police='c', points_=None):
    """Un choix en segments (l'onglet Pas ou Piste, le fût) ; points_ : une
    couleur de pastille par segment, devant son nom."""
    inner, n = '', len(noms)
    for i, nom in enumerate(noms):
        xa, xb = round(i * w / n), round((i + 1) * w / n)
        sw = xb - xa
        choisi = i == sel
        b = rect(1, 1, sw - 2, h - 2, K['releve'], 4, f'; box-shadow: inset 0 {S}px 0 {K["creux"]}') if choisi else ''
        col = K['texte'] if choisi else K['legende']
        if points_:
            pt = points_[i] if choisi else mel(K['panneau'], points_[i], 8)
            b += (f'<div style="{P.pos(0, 0, sw, h)}; display: flex; align-items: center; justify-content: center; '
                  f'gap: {4 * S}px"><span style="width: {5 * S}px; height: {5 * S}px; border-radius: {2 * S}px; '
                  f'background: {pt}"></span><span style="{spol(police)}; color: {col}">{esc(nom)}</span></div>')
        else:
            b += tx_c(0, h // 2 + 4, sw, police, col, nom)
        inner += bouton_libre(xa, 0, sw, h, b, courant=choisi, label=nom)
    return panneau(x, y, w, h, inner, r=5, relief=False)


def pages(y, n, vue, coul, tete=None, xd=252, h=22, w=24):
    """Les pages de 16 pas, à droite : 1 à n, puis + tant qu'il y en a moins
    de 4. La page vue est pleine ; celle qui joue a un point blanc qui avance
    (tete : page, pas). Toucher la page qui joue la fait suivre."""
    items = list(range(n)) + (['+'] if n < 4 else [])
    x = xd - len(items) * w - (len(items) - 1) * 3
    s = ''
    for k, it in enumerate(items):
        xx = x + k * (w + 3)
        if it == '+':
            s += bouton_libre(xx, y, w, h, boite(0, 0, w, h, icone('plus', (w - 14) // 2, (h - 14) // 2,
                                                                   K['legende']), None, 4, contour(K['releve'])),
                              label='Ajouter une page')
            continue
        vu = it == vue
        inner = tx_c(0, 15, w, 'f', K['facade'] if vu else K['second'], str(it + 1))
        if tete and tete[0] == it:
            inner += rect(3 + round(tete[1] * (w - 8) / 15), h - 4, 2, 2, K['blanc'])
        s += bouton_libre(xx, y, w, h, boite(0, 0, w, h, inner, mel(K['case'], coul, 8) if vu else K['case'], 4),
                          label=f'Page {it + 1}', courant=vu)
    return s


def rack2(x, y, w, cels, coul, focus=None, h=42, largeurs=None, police='ti'):
    """Un panneau de réglages plus haut : la valeur en titre 16 (forte 12
    quand les colonnes sont étroites), la jauge dessous."""
    n = len(cels)
    if largeurs is None:
        base = w // n
        largeurs = [base] * n
        for i in range(w - base * n):
            largeurs[n - 1 - i] += 1
    inner, cx = '', 0
    for i, c in enumerate(cels):
        cw = largeurs[i]
        foc = i == focus
        if foc:
            inner += rect(cx + 1, 1, cw - 2, h - 2, K['releve'], 3, contour(K['blanc']))
        elif i > 0 and i - 1 != focus:
            inner += rect(cx, 8, 1, h - 16, K['releve'])
        inner += tx(cx + 6, 13, 'p', K['texte'] if foc else K['legende'], c['nom'])
        if not c['actif']:
            inner += tx(cx + 6, h - 11, police, K['eteint'], '—')
        else:
            m = [sp(police, K['texte'], c['val'])]
            if c['unite']:
                m.append(sp('p', K['second'], c['unite'], 2))
            inner += ligne(cx + 6, h - 11, m)
            inner += jauge(cx + 6, h - 7, cw - 12, c['j'], coul)
        cx += cw
    return panneau(x, y, w, h, inner)


def grille_pas2(y0, coul, actifs, h=27, focus=-1, joue=-1, longueur=16, chance=None, textes=None):
    """Les pas de grille_pas(), plus hauts : le numéro en haut à gauche, la
    note (s'il y en a une) en bas, le « ? » d'une chance sous 100 % en haut à
    droite, sans qu'ils se gênent."""
    chance, textes = chance or {}, textes or {}
    couverts = {}
    for i, d in actifs.items():
        fin = min(i + d, longueur)
        for j in range(i + 1, fin):
            if j not in actifs:         # une note qui commence là se lie : sa traîne s'arrête
                couverts[j] = j == fin - 1
    s = queues = ''
    for i in range(16):
        x, y = X8[i % 8], y0 + (i // 8) * (h + 2)
        on = i in actifs
        if i >= longueur:
            fond, num, hl = K['panneau'], K['eteint'], None
        elif on:
            fond = mel(K['case'], coul, 13)
            num, hl = mel(fond, K['facade'], 9), mel(fond, K['blanc'], 6)
        elif i in couverts:
            fond, num, hl = mel(K['case'], coul, 2), K['legende'], mel(K['case'], coul, 3)
        else:
            fond, num, hl = K['case'], K['legende'], K['releve']
        inner = rect(3, 0, 23, 1, hl) if hl else ''
        if i == joue:
            inner += rect(4, 1, 21, 2, K['blanc'], 1)
        inner += tx(4, 10, 'p', num, str(i + 1))
        if on and textes.get(i):
            inner += tx_c(0, h - 6, 29, 'f', K['facade'], textes[i])
        if on and chance.get(i, 100) < 100:
            inner += tx_d(25, 10, 'p', K['facade'], '?', W=29)
        extra = '; overflow: hidden' + (contour(K['blanc']) if i == focus else '')
        s += boite(x, y, 29, h, inner, fond, 3, extra)
        if i in couverts:
            debut = X8[(i - 1) % 8] + 29 if i % 8 else x
            fin = x + 29 - 5 if couverts[i] else x + 29
            queues += rect(debut, y + h - 7, fin - debut, 3, mel(K['case'], coul, 10), 1 if couverts[i] else 0)
    return s + queues


# La géométrie de l'écran du bas en Compo (en pixels de la DS)
RAIL_Y = 2          # les pistes : 2 à 24
GRILLE_Y = 28       # les pas : 28 à 55 et 57 à 84 (27 de haut)
PAS_H = 27
LIGNE_Y = 89        # segments et pages : 89 à 111
REGLAGES_Y = 115    # le panneau de réglages : 115 à 157


# ---------------------------------------------------------------------------
# Compo › Pas

ACC_PAS = M.ACC_PAS
MELODIE = {0: ('A4', 2), 2: ('C5', 2), 3: ('E5', 4), 6: ('G5', 2), 7: ('E5', 3), 10: ('D5', 3), 12: ('C5', 3),
           15: ('G4', 1)}
MIDI_MEL = {'G4': 79, 'A4': 81, 'C5': 84, 'D5': 86, 'E5': 88, 'G5': 91}


def bas_pas(joue=-1, sonne='00000'):
    """La piste Accords : 16 pas de 27 de haut, le pas choisi en dessous."""
    a = COUL[0]
    s = rail2(0, sonne)
    s += grille_pas2(GRILLE_Y, a, ACC_PAS, h=PAS_H, joue=joue)
    s += segments(4, LIGNE_Y, 104, 22, ['PAS 1', 'PISTE'], 0)
    s += pages(LIGNE_Y, 1, 0, a, tete=(0, joue) if joue >= 0 else None)
    s += rack2(4, REGLAGES_Y, 248, [cel('Note', actif=False), cel('Vélocité', '100', j=('bar', 99 / 126)),
                                    cel('Durée', '3', 'pas', ('bar', 2 / 15)), cel('Chance', '100', '%', ('bar', 1))], a)
    s += onglets('compo', 'Pas', lecture=joue >= 0)
    return s


def haut_pas(lecture=True):
    with pied_du_mode('compo'):
        return P.haut_pas(lecture)


def ecran_pas():
    return ecran2(haut_pas(True), bas_pas(joue=15, sonne='10010'), 'Compo · Pas · en lecture')


def bas_piste():
    """L'onglet Piste de l'Arpège : ses réglages, et la corbeille à la place
    des pages (elle efface les pas de la piste, toutes pages)."""
    c = COUL[2]
    s = rail2(2)
    actifs = {i: 1 for i in range(16)}
    s += grille_pas2(GRILLE_Y, c, actifs, h=PAS_H, chance={i: 70 for i in range(1, 16, 2)}, focus=4)
    s += segments(4, LIGNE_Y, 104, 22, ['PAS 5', 'PISTE'], 1)
    s += bouton(172, LIGNE_Y, 80, 22, 'Effacer', ic='corbeille', style='danger', f='p', t_ic=12,
                label='Effacer les pas de la piste')
    s += rack2(4, REGLAGES_Y, 248, [cel('Longueur', '16', 'pas', ('bar', 15 / 63)), cel('Octave', '+1', j=('seg', 7, 4)),
                                    cel('Sens', 'Haut-bas', j=('seg', 4, 2)), cel('Étendue', '2', 'oct.', ('seg', 3, 1))],
               c, police='f')
    s += onglets('compo', 'Pas')
    return s


def rouleau_arpege():
    """L'arpège haut-bas sur deux octaves, depuis A3 (Am, une octave au-dessus) : le haut montre ce que joue chaque pas."""
    c = COUL[2]
    x0, y0, cw, hp = 27, 39, 14, 4
    s = rect(4, 37, 248, 100, K['facade'], 4)
    for b in (0, 2):
        s += rect(x0 + b * 4 * cw, y0, 4 * cw, 96, K['panneau'])
    s += rect(x0 + 4 * cw, y0, cw, 96, K['case'])
    notes = [69, 72, 76, 81, 84, 88, 84, 81, 76, 72, 69, 72, 76, 81, 84, 88]
    haut = 91
    for i, n in enumerate(notes):
        y = y0 + (haut - n) * hp + 2
        col = mel(K['panneau'], c, 13 if i % 2 == 0 else 8)
        s += rect(x0 + i * cw + 2, y, cw - 4, hp + 1, col, 1)
    s += rect(x0, y0 + (haut - 72) * hp + 4, 16 * cw, 1, K['releve'])
    s += tx_d(24, y0 + (haut - 72) * hp + 7, 'p', K['legende'], 'C4')
    s += rect(x0, y0 + (haut - 84) * hp + 4, 16 * cw, 1, K['releve'])
    s += tx_d(24, y0 + (haut - 84) * hp + 7, 'p', K['legende'], 'C5')
    return s


def haut_piste():
    s = P.barre_etat()
    s += P.titre(2, 'Arpège', [sp('p', K['second'], 'Pluck', 6)], 'Haut-bas · 2 octaves')
    s += rouleau_arpege()
    s += bande_accords(141, choisi=0)
    s += pied2('compo')
    return s


def ecran_piste():
    return ecran2(haut_piste(), bas_piste(), 'Compo · Pas · onglet Piste (Arpège)')


def rouleau_melodie(pas_choisi=3, tete=-1):
    """La mélodie de la démo en piano-roll, de G4 à G5."""
    c = COUL[3]
    x0, y0, cw, hp, haut = 27, 39, 14, 7, 92
    s = rect(4, 37, 248, 100, K['facade'], 4)
    for b in (0, 2):
        s += rect(x0 + b * 4 * cw, y0, 4 * cw, 96, K['panneau'])
    s += rect(x0 + pas_choisi * cw, y0, cw, 96, K['case'])
    for n, nom in ((84, 'C5'), (91, 'G5')):
        s += rect(x0, y0 + (haut - n) * hp + hp - 1, 16 * cw, 1, K['releve'])
        s += tx_d(24, y0 + (haut - n) * hp + 6, 'p', K['legende'], nom)
    note = mel(K['panneau'], c, 13)
    reflet = mel(note, K['blanc'], 6)
    for i, (nom, d) in MELODIE.items():
        y = y0 + (haut - MIDI_MEL[nom]) * hp
        d = min(d, 16 - i)
        s += rect(x0 + i * cw + 1, y, d * cw - 2, hp - 1, note if i != pas_choisi else mel(note, K['blanc'], 4), 2)
        s += rect(x0 + i * cw + 3, y, d * cw - 6, 1, reflet)
    if tete >= 0:
        x = x0 + tete * cw
        s += rect(x, y0, 1, 96, K['blanc']) + rect(x - 1, y0 - 2, 3, 2, K['blanc'])
    return s


def haut_melodie():
    s = P.barre_etat(lecture=True, position='2.1.3')
    s += P.titre(3, 'Mélodie', [sp('p', K['second'], 'Lead chant', 6)], 'Page 1 / 2 · pas 4')
    s += rouleau_melodie(3)
    s += bande_accords(141, courant=0)
    s += pied2('compo', 4, 8, [COUL[0]] * 3 + [COUL[3]], 22, 21)
    return s


def bas_melodie():
    """La Mélodie, deux pages : on écrit la page 1 pendant que la 2 joue (le
    point blanc) ; la note sur le pas, glisser dessus la change."""
    c = COUL[3]
    s = rail2(3, '10010')
    actifs = {i: d for i, (n, d) in MELODIE.items()}
    textes = {i: n for i, (n, d) in MELODIE.items()}
    s += grille_pas2(GRILLE_Y, c, actifs, h=PAS_H, focus=3, chance={2: 75, 15: 50}, textes=textes)
    s += segments(4, LIGNE_Y, 104, 22, ['PAS 4', 'PISTE'], 0)
    s += pages(LIGNE_Y, 2, 0, c, tete=(1, 2))
    s += rack2(4, REGLAGES_Y, 248, [cel('Note', 'E5', j=('bar', 88 / 127)), cel('Vélocité', '110', j=('bar', 109 / 126)),
                                    cel('Durée', '4', 'pas', ('bar', 3 / 15)), cel('Chance', '100', '%', ('bar', 1))], c,
               focus=0)
    s += onglets('compo', 'Pas', lecture=True)
    return s


def ecran_melodie():
    return ecran2(haut_melodie(), bas_melodie(), 'Compo · Pas · Mélodie, deux pages')


# Compo › Pas, la batterie : un fût à la fois en bas (les pas aussi grands
# que ceux des autres pistes), les trois en haut

FUTS = P.FUTS


def grille_fut(f, focus=-1, joue=-1):
    """Les 16 pas d'un fût : la hauteur de la barre dit la vélocité, un
    contour une chance sous 100 %."""
    c = COUL[4]
    s = ''
    for i in range(16):
        x, y = X8[i % 8], GRILLE_Y + (i // 8) * (PAS_H + 2)
        on = i in FUTS[f]['pas']
        fond = mel(K['case'], c, 3) if on else K['case']
        inner = rect(3, 0, 23, 1, mel(fond, K['blanc'], 3) if on else K['releve'])
        inner += tx(4, 10, 'p', K['second'] if on else K['legende'], str(i + 1))
        if on:
            vel, ch = FUTS[f]['pas'][i]
            hb = max(3, round(14 * vel / 127))
            if ch < 100:
                inner += boite(4, PAS_H - 4 - hb, 21, hb, '', None, 2, contour(c))
            else:
                inner += rect(4, PAS_H - 4 - hb, 21, hb, c, 2) + rect(6, PAS_H - 4 - hb, 17, 1, mel(c, K['blanc'], 6))
        if i == joue:
            inner += rect(4, 1, 21, 2, K['blanc'], 1)
        s += boite(x, y, 29, PAS_H, inner, fond, 3, '; overflow: hidden' + (contour(K['blanc']) if i == focus else ''))
    return s


def bas_batterie(choisi=1, pas_choisi=4):
    c = COUL[4]
    s = rail2(4)
    s += grille_fut(choisi, focus=pas_choisi)
    s += segments(4, LIGNE_Y, 138, 22, [f['nom'] for f in FUTS], choisi, police='p', points_=[c] * 3)
    s += pages(LIGNE_Y, 1, 0, c)
    vel, ch = FUTS[choisi]['pas'].get(pas_choisi, (100, 100))
    s += rack2(4, REGLAGES_Y, 214, [cel('Vélocité', str(vel), j=('bar', (vel - 1) / 126)),
                                    cel('Chance', str(ch), '%', ('bar', ch / 100)),
                                    cel('Frappes', '×1', j=('seg', 3, 0)),
                                    cel('Longueur', '16', 'pas', ('bar', 15 / 63))], c)
    s += bouton(222, REGLAGES_Y, 30, 42, ic='corbeille', style='danger', label='Effacer les pas du fût')
    s += onglets('compo', 'Pas')
    return s


def haut_batterie(choisi=1, pas_choisi=4):
    """Les trois fûts sur 16 pas, colonne sur colonne avec ceux du bas : ce
    qu'on écrit en bas, fût par fût, se voit ici en entier."""
    c = COUL[4]
    s = P.barre_etat()
    s += P.titre(4, 'Batterie', droite=f"{P.nom_son(choisi)} · pas {pas_choisi + 1}")
    s += panneau(4, 37, 248, 100, fond=K['facade'], relief=K['case'])
    x0 = 58

    def xp(i):
        return x0 + (i // 4) * 48 + (i % 4) * 12

    for b in range(4):
        s += rect(xp(4 * b) - 2, 41, 48, 92, K['panneau'] if b % 2 else K['facade'], 2)
    s += rect(xp(pas_choisi) - 1, 41, 12, 92, K['case'], 2)
    for f, fu in enumerate(FUTS):
        y = 43 + f * 30
        ch = f == choisi
        if ch:
            s += rect(6, y - 1, 48, 28, mel(K['facade'], c, 3), 3)
        s += P.voyant(9, y + 4, False, c)
        s += tx(20, y + 11, 'p', K['texte'] if ch else K['second'], fu['nom'])
        s += tx(9, y + 22, 'p', K['legende'], fu['sons'][fu['son']])
        s += rect(x0 - 2, y + 26, 190, 1, K['creux'])
        col = mel(K['facade'], c, 13 if ch else 8)
        for i in range(16):
            if i in fu['pas']:
                s += P.barre_pas(xp(i), y + 2, 23, *fu['pas'][i], col)
    s += bande_accords(145, choisi=0)
    s += pied2('compo')
    return s


def ecran_batterie():
    return ecran2(haut_batterie(), bas_batterie(), 'Compo · Pas · Batterie (la caisse)')


# ---------------------------------------------------------------------------
# Compo › Accords

PROG_BAS = [('A', 'm'), ('F', ''), ('F', 'maj9'), ('A', 'm'), ('A', 'm7'), ('F', ''), ('F', 'maj9'), ('D', 'm'),
            ('F', ''), ('A#', 'maj7'), ('A', 'm/E'), ('F', ''), ('F', 'maj9')]


def bas_accords():
    """En haut, la tonalité (un bouton : elle s'ouvre en grand), apprendre,
    insérer, supprimer ; la progression ; les degrés pour l'écrire ; l'accord
    choisi en un panneau. Toucher un accord le choisit et le fait entendre ;
    glisser dessus change son octave."""
    a = K['accords']
    s = bouton(4, 2, 92, 22, 'A mineur', ic='bas', style='second', f='f', t_ic=10, label='Tonalité et gamme')
    s += tx(102, 16, 'p', K['legende'], '13 accords')
    s += bouton(176, 2, 24, 22, ic='rond', style='fantome', label='Apprendre')
    s += bouton(202, 2, 24, 22, ic='plus', style='fantome', label='Insérer')
    s += bouton(228, 2, 24, 22, ic='corbeille', style='fantome', label='Supprimer')
    for i in range(16):
        x, y = X8[i % 8], 28 + (i // 8) * 25
        if i < len(PROG_BAS):
            choisi = i == 0
            fond = mel(K['case'], a, 6 if choisi else 3)
            inner = rect(3, 0, 23, 1, mel(fond, K['blanc'], 3))
            inner += tx(4, 11, 'f', a, PROG_BAS[i][0]) + tx(4, 20, 'p', K['second'], PROG_BAS[i][1])
            s += boite(x, y, 29, 23, inner, fond, 3, '; overflow: hidden' + (contour(K['blanc']) if choisi else ''))
        elif i == len(PROG_BAS):
            s += boite(x, y, 29, 23, icone('plus', 7, 4, K['legende']), K['facade'], 3,
                       f'; outline: {S}px dashed {K["creux"]}; outline-offset: -{S}px')
        else:
            s += rect(x, y, 29, 23, K['panneau'], 3)
    degres = [('i', 'Am'), ('ii°', 'Bdim'), ('III', 'C'), ('iv', 'Dm'), ('v', 'Em'), ('VI', 'F'), ('VII', 'G')]
    for d, (g, n) in enumerate(degres):
        egal = d == 0
        fond = mel(K['case'], a, 5) if egal else K['case']
        inner = rect(3, 0, 23, 1, mel(fond, K['blanc'], 3) if egal else K['releve'])
        inner += tx_c(0, 12, 29, 'f', a if egal else K['texte'], g) + tx_c(0, 21, 29, 'p', K['legende'], n)
        s += bouton_libre(X8[d], 81, 29, 25, boite(0, 0, 29, 25, inner, fond, 3, '; overflow: hidden'),
                          label=f'Degré {g}')
    s += bouton(X8[7], 81, 29, 25, '7e', style='second', f='f')
    s += rack2(4, 113, 248, [cel('Fondam.', 'A', j=('bar', 9 / 11)), cel('Qualité', 'm', j=('bar', 1 / 20)),
                             cel('Renvers.', 'Non', j=('seg', 4, 0)), cel('Voicing', 'Serré', j=('seg', 4, 0)),
                             cel('Durée', '8', 'temps', ('bar', 7 / 15))], a, h=42, police='f',
               largeurs=[46, 46, 50, 50, 56])
    s += onglets('compo', 'Accords')
    return s


def ecran_accords():
    with pied_du_mode('compo'):
        haut = P.haut_accords()
    return ecran2(haut, bas_accords(), 'Compo · Accords')


# ---------------------------------------------------------------------------
# Compo › Son

GROUPES = ['Osc', 'Filtre', 'Env', 'LFO', 'Plus', '']


def ligne_son(t, preset, categorie, groupe, vue=None, pages=8, premier='Osc'):
    """Le préréglage (‹ ›, 28 de large) et son nom, qui ouvre la vue des sons
    (▾), puis les groupes et le piano (♪) en onglets. La vue ouverte (vue : sa
    page, sur « pages »), la ligne dit sa page (▴), que ‹ › tournent. Le premier
    groupe d'une piste à sample est Sample."""
    c = COUL[t]
    ouverte = vue is not None
    s = bouton(4, 28, 30, 22, ic='gauche', style='second', label='Page précédente' if ouverte else 'Préréglage précédent')
    if ouverte:
        inner = tx_c(0, 15, 182, 't', K['accent'], f'Sons {vue + 1} / {pages}') + icone('haut', 164, 6, K['accent'], 10)
        s += panneau(37, 28, 182, 22, inner, fond=mel(K['case'], K['accent'], 5), relief=False)
    else:
        inner = ligne(0, 15, [sp('t', K['texte'], preset), sp('p', K['legende'], categorie, 5)],
                      extra=f'; width: {182 * S}px; justify-content: center') + icone('bas', 164, 6, K['legende'], 10)
        s += panneau(37, 28, 182, 22, inner, relief=False)
    s += bouton(222, 28, 30, 22, ic='droite', style='second', label='Page suivante' if ouverte else 'Préréglage suivant')
    if ouverte:
        return s
    x = 4
    for g, nom in enumerate([premier] + list(GROUPES[1:])):
        w = 41 if g in (0, 1, 3, 4) else 42
        choisi = nom == groupe
        col = K['texte'] if choisi else K['legende']
        inner = icone('clavier', (w - 14) // 2, 3, col) if not nom else tx_c(0, 13, w, 'p', col, nom)
        if choisi:
            inner += rect(w // 2 - 10, 19, 20, 2, c, 1)
        s += bouton_libre(x, 54, w, 22, inner, courant=choisi, label=nom or 'Clavier')
        x += w
    s += rect(4, 76, 248, 1, K['releve'])
    return s


def bas_son(t, preset, categorie, groupe, cels, premier='Osc'):
    c = COUL[t]
    s = rail2(t)
    s += ligne_son(t, preset, categorie, groupe, premier=premier)
    s += rack2(4, 80, 248, cels[:4], c, h=38, focus=0, police='f')
    s += rack2(4, 120, 248, cels[4:], c, h=38, police='f')
    s += onglets('compo', 'Son')
    return s


def haut_son_pad():
    h = P.haut_son(0, 'Pad chaud', 'Scie + Scie · Poly', M.PAD,
                   [('scie', 2, 'Scie', ''), ('scie', 2, 'Scie', '+8c')], '552', 20, 'Tri. · 0,33 Hz',
                   [('Vibrato', '0'), ('Filtre', '10'), ('Largeur', '0')], 'Osc')
    return h + pied2('compo')


def ecran_son():
    return ecran2(haut_son_pad(), bas_son(0, 'Pad chaud', 'Nappe', 'Osc', P.cels_osc()), 'Compo · Son · Osc')


def bas_son_clavier():
    """L'onglet ♪ : le piano en grand, deux octaves, et son octave ; les
    réglages sont dans les autres onglets."""
    c = COUL[0]
    s = rail2(0)
    s += ligne_son(0, 'Pad chaud', 'Nappe', '')
    s += tx(6, 93, 'c', K['legende'], 'OCTAVE')
    oc = bouton(0, 0, 30, 22, ic='moins', style='fantome', label='Octave plus bas')
    oc += tx_c(30, 15, 36, 'f', K['texte'], 'C2')
    oc += bouton(66, 0, 30, 22, ic='plus', style='fantome', label='Octave plus haut')
    oc += rect(30, 5, 1, 12, K['releve']) + rect(65, 5, 1, 12, K['releve'])
    s += panneau(48, 81, 96, 22, oc)
    notes = {('b', 5), ('b', 7), ('b', 9)}      # Am : A2, C3, E3
    for k in range(14):
        actif = ('b', k) in notes
        col = c if actif else K['ivoire']
        ombre = mel(c, K['facade'], 4) if actif else K['ivoire_ombre']
        s += boite(9 + k * 17, 107, 16, 51, rect(0, 46, 16, 5, ombre), col, 3, '; overflow: hidden')
    for k in range(13):
        if k % 7 in (2, 6):
            continue
        s += boite(9 + (k + 1) * 17 - 5, 107, 10, 31, rect(1, 27, 8, 3, P.gris(7)), K['panneau'], 2,
                   '; overflow: hidden')
    s += onglets('compo', 'Son')
    return s


def ecran_son_clavier():
    return ecran2(haut_son_pad(), bas_son_clavier(), 'Compo · Son · onglet ♪ (le piano)')


# La première page de la vue des sons : chaque nom, et la famille au premier
# son de chacune (et en haut de la page)
SONS_PAGE1 = [('Pad chaud', 'Nappe'), ('Cordes', ''), ('Brume', ''), ('Super scie', ''), ('Pad FM', ''),
              ('Chœur', ''), ('Pad PWM', ''), ('Aube', '')]


def bas_son_sons():
    """La vue des sons, le nom touché : huit sons par page en deux colonnes,
    celui de la piste dans sa couleur ; un son touché devient le sien et
    sonne tant qu'on le tient."""
    c = COUL[0]
    s = rail2(0)
    s += ligne_son(0, 'Pad chaud', 'Nappe', '', vue=0, pages=10)
    for i, (nom, fam) in enumerate(SONS_PAGE1):
        x, y = (130 if i % 2 else 4), 54 + i // 2 * 26
        inner = tx(6, 16, 't', K['texte'], nom)
        if fam:
            inner += tx_d(116, 16, 'p', K['legende'], fam, W=122)
        s += panneau(x, y, 122, 24, inner, fond=mel(K['case'], c, 4) if i == 0 else None)
    s += onglets('compo', 'Son')
    return s


def ecran_son_sons():
    return ecran2(haut_son_pad(), bas_son_sons(), 'Compo · Son · la vue des sons')


# Une piste à sample (un son de TakoTakt Lab) : quatre zones d'une seconde de
# tête et quatre de boucle, à 16 364 Hz.

def haut_son_sample():
    """Le panneau Sample à la place des oscillateurs : l'onde en colonnes d'un
    pixel sur deux, le trait où commence la boucle, les zones et leurs racines,
    le poids. Le sample porte déjà son filtre et ses enveloppes : ils arrivent
    ouverts."""
    c = COUL[0]
    neutre = dict(M.PAD, COUPURE=127, RESO=0, FA=0, FD=0, FS=127, AA=0, AD=0, AS=127)
    h = P.haut_son(0, 'Aurora', 'Sample · Poly', neutre, [], '17 k', 0, 'Tri. · 0,33 Hz',
                   [('Vibrato', '0'), ('Filtre', '0'), ('Largeur', '0')], '')
    onde = ''
    for i in range(55):
        a = i if i < 11 else 13 - (i % 5 == 2)
        onde += f'<rect x="{6 + i * 2}" y="{32 - a}" width="1" height="{2 * a + 1}" fill="{c}"></rect>'
    for y in range(17, 48, 4):
        onde += f'<rect x="28" y="{y}" width="1" height="2" fill="{K["second"]}"></rect>'
    inner = P.dessin(0, 0, 122, 68, onde)
    inner += ligne(6, 63, [sp('f', K['texte'], '4'), sp('p', K['second'], 'zones', 2)])
    inner += tx_d(116, 63, 'p', K['legende'], '654 Ko', W=122)
    h += P.panneau_haut(4, 37, 122, 68, 'SAMPLE', 'G1 – G4', inner, c)
    return h + pied2('compo')


def ecran_son_carte():
    """La famille Carte, la dernière de la vue des sons : un point plein, un
    sample ; creux, des réglages. Un sample touché se charge ; un message dit
    alors son poids et ce qui reste au projet."""
    c = COUL[0]
    s = rail2(0) + ligne_son(0, 'Aurora', 'Carte', '', vue=9, pages=10)
    for i, (nom, sample) in enumerate((('Aurora', True), ('Brume large', False), ('Nuit blanche', True),
                                       ('Verre doux', False))):
        inner = (rect(6, 9, 6, 6, K['texte'], 3) if sample
                 else boite(6, 9, 6, 6, '', None, 3, P.contour(K['second'])))
        inner += tx(16, 16, 't', K['texte'], nom)
        if i == 0:
            inner += tx_d(116, 16, 'p', K['legende'], 'Carte', W=122)
        s += panneau(130 if i % 2 else 4, 54 + i // 2 * 26, 122, 24, inner,
                     fond=mel(K['case'], c, 4) if i == 0 else None)
    s += tx(6, 118, 'p', K['legende'], 'Les sons faits dans le Lab, lus sur la carte.')
    s += tx(6, 131, 'p', K['legende'], 'Un point plein : un sample. Un point creux : des réglages.')
    s += onglets('compo', 'Son')
    return ecran2(haut_son_sample(), s, 'Compo · Son · la famille Carte')


def ecran_son_sample():
    """Sample à la place d'Osc : les zones et la boucle se lisent, le reste se règle."""
    cel = P.cel
    cels = [cel('Sample', 'Aurora', j=('seg', 2, 0)), cel('Zones', '4', j=('seg', 4, 3)),
            cel('Demi-t.', '0', j=('bip', 0.5)), cel('Désacc.', '0', j=('bip', 0.5)),
            cel('Départ', 'Tête', j=('seg', 2, 0)), cel('Boucle', '4,0', 's', j=('bar', 1.0)),
            cel('Glisse', 'Non', j=('bar', 0)), cel('Jeu', 'Poly', j=('seg', 3, 0))]
    return ecran2(haut_son_sample(), bas_son(0, 'Aurora', 'Carte', 'Sample', cels, premier='Sample'),
                  'Compo · Son · un sample')


# ---------------------------------------------------------------------------
# Compo › Réglages › Projet

def rail_sections2(sel):
    inner, x = '', 0
    for i, nom in enumerate(P.SECTIONS):
        w = P.LARG6[i]
        choisi = nom == sel
        b = (rect(1, 1, w - 2, 20, K['releve'], 4, f'; box-shadow: inset 0 {S}px 0 {K["creux"]}')
             if choisi else '')
        b += tx_c(0, 15, w, 'p', K['texte'] if choisi else K['legende'], nom)
        inner += bouton_libre(x, 0, w, 22, b, courant=choisi)
        x += w
    return panneau(4, 2, 248, 22, inner, r=5, relief=False)


def bas_projet():
    """Les projets : une rangée de 22 par projet, quatre actions de 24 ;
    Nouveau, Démo, Supprimer et Renommer sont sous ⋯."""
    s = rail_sections2('Projet')
    s += ligne(6, 37, [sp('c', K['legende'], 'EN COURS'), sp('p', K['legende'], '· 38 projets sur la carte', 4)])
    s += tx(6, 54, 'ti', K['texte'], 'Final')
    noms = ['Essai 35', 'Essai 36', 'Final']
    li = ''
    for r, nom in enumerate(noms):
        y = 2 + r * 22
        choisi = nom == 'Final'
        if choisi:
            li += rect(2, y, 206, 21, mel(K['case'], K['accent'], 4), 4)
        elif r:
            li += rect(8, y - 1, 194, 1, K['case'])
        li += tx(10, y + 14, 't', K['texte'], nom)
        if choisi:
            li += rect(148, y + 8, 5, 5, K['accent'], 2) + tx(156, y + 14, 'c', K['accent'], 'EN COURS')
    li += rect(212, 4, 2, 62, K['case'], 1) + rect(212, 46, 2, 20, K['second'], 1)
    s += panneau(4, 60, 218, 70, li)
    s += bouton(226, 60, 26, 34, ic='haut', style='second', label='Monter dans la liste')
    s += bouton(226, 96, 26, 34, ic='bas', style='second', label='Descendre dans la liste')
    s += bouton(4, 134, 78, 24, 'Enregistrer', style='primaire', f='p')
    s += bouton(86, 134, 60, 24, 'Ouvrir', style='second', f='p')
    s += bouton(150, 134, 64, 24, 'Copie…', style='second', f='p')
    s += bouton(218, 134, 34, 24, ic='suite', style='second', label='Nouveau, Démo, Supprimer, Renommer')
    s += onglets('compo', 'Réglages')
    return s


def ecran_projet():
    with pied_du_mode('compo'):
        haut = P.haut_connexion(message='« Final » enregistré')
    return ecran2(haut, bas_projet(), 'Compo · Réglages · Projet')


# ---------------------------------------------------------------------------
# Compo › Son, la batterie : un fût à la fois, comme sa page Pas
#
# La table de mixage avait trois tranches de 81 de large : leurs ‹ › faisaient
# 14 × 14, Couper 69 × 13, le volume et l'écho 75 × 17. Tout ne tient pas en
# cibles de 24 × 22 pour trois fûts à la fois (et le timbre en plus) : le bas
# règle le fût choisi, l'afficheur le montre en détail, comme aujourd'hui.

SON_Y = 54          # les sons du fût : 54 à 76
TIMBRE_Y = 80       # Accord, Déclin, Timbre : 80 à 118
MIX_Y = 120         # Volume, Écho et Couper : 120 à 158


def bas_son_batterie(choisi=2, focus='Écho', fut=None, coupe=False):
    """Les fûts en segments (toucher : le choisir et l'entendre ; le fût
    choisi retouché : le couper ou le rétablir ; L tenu : à la mesure), ses
    sons (six pour le kick, quatre pour les autres ; un toucher), son timbre,
    puis son volume, son écho et Couper
    (L tenu : à la mesure)."""
    c = COUL[4]
    k = fut or FUTS[choisi]
    s = rail2(4)
    s += segments(4, RAIL_Y + 26, 248, 22, [f['nom'] for f in FUTS], choisi, police='p', points_=[c] * 3)
    s += segments(4, SON_Y, 248, 22, k['sons'], k['son'], police='p')
    timbre = [cel('Accord', *k['accord'][:2], ('bar', k['accord'][2])),
              cel('Déclin', *k['declin'][:2], ('bar', k['declin'][2])),
              cel('Timbre', *k['timbre'][:2], ('bar', k['timbre'][2]))]
    noms = ['Accord', 'Déclin', 'Timbre', 'Volume', 'Écho']
    s += rack2(4, TIMBRE_Y, 248, timbre, c, h=38, police='f',
               focus=noms.index(focus) if noms.index(focus) < 3 else None)
    mix = [cel('Volume', str(k['volume']), j=('bar', k['volume'] / 127)),
           cel('Écho', str(k['echo']), j=('bar', k['echo'] / 127))]
    s += rack2(4, MIX_Y, 186, mix, K['legende'] if coupe else c, h=38, police='f',
               focus=noms.index(focus) - 3 if noms.index(focus) >= 3 else None)
    if coupe:
        s += bouton(194, MIX_Y, 58, 38, k['coupe'].capitalize(), style='danger', label=f"Rétablir {k['nom']}")
    else:
        s += bouton(194, MIX_Y, 58, 38, 'Couper', style='second', label=f"Couper {k['nom']}")
    s += onglets('compo', 'Son')
    return s


def ecran_son_batterie():
    # Comme la capture de l'essai : le charley choisi, son écho monté de 10
    charley = dict(FUTS[2], echo=50)
    haut = P.haut_batterie_son(2, 4, charley) + pied2('compo')
    return ecran2(haut, bas_son_batterie(2, 'Écho', charley), 'Compo · Son · Batterie (le charley)')


# ---------------------------------------------------------------------------
# Compo › Réglages › MIDI › Réseaux, et le clavier à l'écran

def bas_wifi():
    """Retour, Couper et Chercher sur la ligne du rail (22 de haut) ; la
    console (WFC) en rangée de 22 ; quatre réseaux de 24, sans titre au-dessus
    (la place qu'il prenait)."""
    s = bouton(4, 2, 30, 22, ic='gauche', style='fantome', label='Retour')
    s += ligne(38, 17, [sp('f', K['texte'], 'Wi-Fi'), sp('p', K['attente'], 'Recherche…', 6)])
    s += bouton(140, 2, 48, 22, 'Couper', style='fantome')
    s += bouton(192, 2, 60, 22, 'Chercher', style='second')
    wfc = tx(8, 15, 't', K['texte'], 'Réglages Wi-Fi de la console') + tx_d(222, 15, 'p', K['legende'], 'WFC', W=248)
    wfc += icone('droite', 230, 4, K['legende'])
    s += bouton_libre(4, 28, 248, 22, panneau(0, 0, 248, 22, wfc), label='Réglages Wi-Fi de la console (WFC)')
    # Seulement les réseaux que la console peut rejoindre : ouverts, ou réglés en WFC.
    aps = [('Studio-DS', 'Ouvert', 4, 'OUVERT'), ('Vieux-routeur', 'Réglé en WFC', 2, 'WEP')]
    for i in range(4):
        y, h = 54 + i * 26, 24
        if i >= len(aps):
            continue
        ssid, detail, barres, secu = aps[i]
        focus = i == 0
        inner = ''
        for b in range(4):
            inner += rect(9 + b * 4, 16 - b * 3, 3, 4 + b * 3, K['texte'] if b < barres else K['creux'], 1)
        inner += tx(32, 11, 't', K['texte'], ssid)
        inner += tx(32, 21, 'p', K['legende'], detail)
        if secu == 'OUVERT':
            bw = 42
            badge = tx_c(0, 9, bw, 'c', K['ok'], secu)
            badge_fond = mel(K['case'], K['ok'], 5)
        else:
            col = K['second']
            bw = 40 if secu == 'WPA2' else 35
            badge = icone('cadenas', 3, 0, col, 10) + tx(14, 9, 'c', col, secu)
            badge_fond = K['case']
        inner += boite(242 - bw, (h - 11) // 2, bw, 11, badge, badge_fond, 2)
        s += bouton_libre(4, y, 248, h, panneau(0, 0, 248, h, inner, fond=K['releve'] if focus else None,
                                                  relief=P.gris(7) if focus else None,
                                                  extra=contour(K['blanc']) if focus else ''), label=ssid)
    s += onglets('compo', 'Réglages')
    return s


def ecran_wifi():
    with pied_du_mode('compo'):
        haut = P.haut_connexion('recherche')
    return ecran2(haut, bas_wifi(), 'Compo · Réglages · MIDI · Réseaux')


CLAVIER_Y = 56      # quatre rangées de touches de 24 × 24, une de 26 en 26
TOUCHE_PAS = 25     # une touche tous les 25 pixels : 24 de large, 1 entre deux


def bas_clavier(titre_='Nouvelle copie', nom='Mon morceau', focus='u'):
    """Annuler et Valider sur 22 (pour une scène, « Supprimer la scène » entre
    les deux) ; le nom sur 24 ; des touches de 24 × 24 (avant : 23 × 23),
    AZERTY, Maj, 123 éô."""
    s = bouton(4, 2, 64, 22, 'Annuler', style='fantome')
    if titre_:
        s += tx_c(68, 17, 120, 'f', K['texte'], titre_)
    else:
        s += bouton(72, 2, 112, 22, 'Supprimer la scène', ic='corbeille', style='danger', f='p', t_ic=12)
    s += bouton(188, 2, 64, 22, 'Valider', style='primaire')
    champ = ligne(8, 18, [sp('ti', K['texte'], nom),
                          sp('p', K['accent'], '', 1, f'; display: inline-block; width: {2 * S}px; '
                             f'height: {16 * S}px; background: {K["accent"]}; position: relative; top: {S}px')])
    champ += tx_d(242, 17, 'p', K['legende'], f'{23 - len(nom)} restants', W=248)
    s += panneau(4, 28, 248, 24, champ, extra=contour(mel(K['panneau'], K['accent'], 8)))
    for r, rang in enumerate(P.TOUCHES):
        col = 0
        for t, u in rang:
            x, y, w = 3 + col * TOUCHE_PAS, CLAVIER_Y + r * 26, u * TOUCHE_PAS - 1
            col += u
            speciale = t in ('MAJ', 'EFF', 'COUCHE')
            foc = t == focus
            fond = P.gris(7) if foc else (K['case'] if speciale else K['releve'])
            ombres = [f'inset 0 {S}px 0 {P.gris(6) if speciale else P.gris(8)}', f'inset 0 -{2 * S}px 0 {K["panneau"]}']
            if foc:
                ombres.append(f'inset 0 0 0 {S}px {K["blanc"]}')
            if t == 'EFF':
                contenu, aria = P.svg('effacer'), ' aria-label="Effacer"'
            elif t == 'MAJ':
                contenu, aria = P.svg('haut'), ' aria-label="Majuscule"'
            elif t == 'COUCHE':
                contenu, aria = f'<span style="{spol("p")}">123 éô</span>', ''
            elif t == ' ':
                contenu, aria = f'<span style="{spol("p")}; color: {K["legende"]}">espace</span>', ''
            else:
                contenu, aria = esc(t), ''
            s += (f'<button type="button"{aria} style="{P.pos(x, y, w, 24)}; box-sizing: border-box; margin: 0; '
                  f'padding: 0 0 {2 * S}px; border: 0; border-radius: {3 * S}px; background: {fond}; '
                  f'color: {K["second"] if speciale else K["texte"]}; box-shadow: {", ".join(ombres)}; '
                  f'display: flex; align-items: center; justify-content: center; font-family: inherit; '
                  f'{spol("t")}">{contenu}</button>')
    s += onglets('compo', 'Réglages')
    return s


def ecran_clavier():
    with pied_du_mode('compo'):
        haut = P.haut_connexion()
    return ecran2(haut, bas_clavier(), 'Compo · Réglages · Projet · le clavier')


# ---------------------------------------------------------------------------
# Live : un set, du début à la fin
#
# Un set est fait de scènes (huit au plus) : ce qui joue (les pistes, les
# fûts), la page de chaque piste, la longueur de son cycle en mesures. On
# les prépare (Scènes : Garder ici range l'état du moment dans la scène
# choisie), START lance la première. Une scène tourne en boucle jusqu'à
# Suivante (→) : la suivante part alors à la mesure, aux 4 mesures ou à la
# fin du cycle ; ce sont les coupures à la mesure d'avant, toutes
# ensemble. Pendant une scène, on coupe et on rétablit (Jouer), puis Revenir
# à la scène ; on monte et on lâche sur le 1 (Gestes : Break, Roulement,
# Écho, le filtre en XY). Sur la dernière, Suivante arrête le set.

SCENES = [
    # nom, cycle en mesures, pistes (Accords, Basse, Arpège, Mélodie, Batterie), fûts (Kick, Caisse, Charley)
    ('Intro', 8, '10100', '000'),
    ('Couplet', 16, '11101', '101'),
    ('Refrain', 16, '11111', '111'),
    ('Pont', 8, '10010', '000'),
    ('Refrain', 16, '11111', '111'),
    ('Fin', 8, '10000', '000'),
]
# les mesures du set si chaque scène a joué un cycle : la position de la barre d'état
DEBUTS = [sum(d for _, d, _, _ in SCENES[:i]) for i in range(len(SCENES))]
TETE = 8        # le temps 3 de la mesure : le pas 9 joue


def accord_a(mesure, temps):
    """L'accord qui joue à la mesure du set et au temps donnés, le suivant, et
    dans combien de temps il vient : la progression de la démo boucle sur 16
    mesures."""
    t = ((mesure - 1) * 4 + temps - 1) % 64
    acc = 0
    for i, (nom, d, deg) in enumerate(P.PROG):
        if acc <= t < acc + d:
            suivant = P.PROG[(i + 1) % len(P.PROG)]
            return (nom, deg), (suivant[0], suivant[2]), acc + d - t
        acc += d


def bande_set(scene, mesure=0, temps=1, attente=-1, y=125, h=20, lecture=True, x0=4, w=248, legende=True):
    """Le set : ses scènes dans l'ordre, toutes de la même largeur (chacune
    tourne en boucle jusqu'à Suivante) ; celle qui joue en clair, celle qui
    attend encadrée de citron, la tête en blanc à sa place dans le cycle."""
    s = ''
    n = len(SCENES)
    if legende:
        s += ligne(x0 + 2, y - 5, [sp('c', K['legende'], 'LE SET'),
                                   sp('p', K['legende'], f'· {n} scènes, chacune en boucle jusqu’à Suivante', 4)])
    for i, (nom, d, _, _) in enumerate(SCENES):
        xa = x0 + round(i * w / n)
        xb = x0 + round((i + 1) * w / n)
        if i == scene:
            fond, enc = K['texte'], K['facade']
        elif i < scene and lecture:
            fond, enc = mel(K['panneau'], K['blanc'], 1), K['legende']
        else:
            fond, enc = K['panneau'], K['second']
        ext = '; overflow: hidden' + (contour(K['attente'], 2) if i == attente else '')
        s += boite(xa, y, xb - xa - 2, h, tx_c(0, h // 2 + 4, xb - xa - 2, 'p', enc, nom), fond, 3, ext)
    if lecture and mesure:
        d = SCENES[scene][1]
        x = x0 + round((scene + (mesure - 1 + (temps - 1) / 4) / d) * w / n)
        s += rect(x, y - 2, 1, h + 4, K['blanc'])
    return s


def haut_live(scene, mesure, temps, ensuite, lecture=True, voix=(5, [0, 0, 0, 2, 3]), attente=-1, modifiee=False,
              banniere=None, message=None, sorte='ok', coupes=()):
    """Le tableau de bord de Live : la scène, sa mesure et ses mesures en
    segments ; ce qui vient ensuite et quand ; l'accord et le suivant ; le set.
    ensuite : (nom, quand, en attente) ; banniere : (titre, grand, quand),
    à la place de la scène, pendant un geste tenu (Break)."""
    nom, duree, _, _ = SCENES[scene]
    m_set = DEBUTS[scene] + max(mesure, 1)
    s = P.barre_etat(lecture=lecture, position=f'{m_set}.{temps}.1' if lecture else '')
    if banniere:
        titre_, grand, quand = banniere
        c = tx(6, 11, 'c', K['blanc'], titre_)
        c += tx(6, 38, 'g', K['texte'], grand)
        c += tx_d(242, 11, 'c', K['legende'], 'LA MESURE', W=248)
        for b in range(4):
            c += rect(190 + b * 14, 28, 10, 10, K['blanc'] if b < temps else K['creux'], 5)
        c += tx_d(242, 50, 'p', K['attente'], quand, W=248)
        s += panneau(4, 21, 248, 54, c, fond=mel(K['facade'], K['blanc'], 1), relief=K['case'],
                     extra=contour(K['blanc'], 1))
    else:
        c = ligne(6, 11, [sp('c', K['legende'], f'SCÈNE {scene + 1} / {len(SCENES)}')]
                  + ([P.puce_sp('c', K['attente'], 'MODIFIÉE', mel(K['facade'], K['attente'], 3), 6)] if modifiee else []))
        c += tx(6, 39, 'g', K['texte'], nom)
        if lecture:
            c += tx_d(242, 11, 'c', K['legende'], 'MESURE', W=248)
            c += ligne(242, 39, [sp('g', K['texte'], str(mesure)), sp('ti', K['legende'], f'/ {duree}', 3)], W=248,
                       droite=True)
        else:
            c += tx_d(242, 11, 'c', K['attente'], 'PRÊTE', W=248)
            c += ligne(242, 39, [sp('ti', K['legende'], f'{duree} mesures')], W=248, droite=True)
        lg = 236 / duree
        for b in range(duree):
            col = K['second'] if b < mesure - 1 else (K['blanc'] if b == mesure - 1 and lecture else K['creux'])
            c += rect(6 + round(b * lg), 45, max(1, round((b + 1) * lg) - round(b * lg) - 2), 4, col, 1)
        s += panneau(4, 21, 248, 54, c, fond=K['facade'], relief=K['case'])
    en_nom, en_quand, en_attente = ensuite
    e = tx(6, 11, 'c', K['attente'] if en_attente else K['legende'], 'ENSUITE')
    e += tx_d(116, 11, 'p', K['attente'] if en_attente else K['second'], en_quand, W=122)
    e += tx(6, 27, 'f', K['texte'], en_nom)
    s += panneau(4, 79, 122, 34, e, fond=K['facade'], relief=K['case'],
                 extra=contour(mel(K['facade'], K['attente'], 9)) if en_attente else '')
    (acc, deg), (suiv, sdeg), dans = accord_a(m_set, temps) if lecture else (('Am', 'i'), ('F', 'VI'), 8)
    a = tx(6, 11, 'c', K['legende'], 'ACCORD') + tx_d(116, 11, 'p', K['second'], f'dans {dans} t.', W=122)
    a += ligne(6, 27, [sp('f', K['accords'], acc)] + ([sp('p', K['legende'], deg, 3)] if deg else [])
               + [sp('p', K['second'], '→', 6), sp('f', K['texte'], suiv, 4)])
    s += panneau(130, 79, 122, 34, a, fond=K['facade'], relief=K['case'])
    s += bande_set(scene, mesure, temps, attente, lecture=lecture)
    if lecture:
        s += ligne(6, 166, [sp('c', K['legende'], 'JOUENT'),
                            sp('p', K['texte'], ' · '.join(n for t, (n, on) in enumerate(zip(M.PISTES, SCENES[scene][2]))
                                                         if on == '1' and t not in coupes), 6)])
    n, cols = voix
    s += pied2('live', n, 8, [COUL[c] for c in cols], 27 if n else 0, 26 if n else 0, message=message, sorte=sorte)
    return s


# Live › Jouer : la scène suivante en grand, les huit pads, revenir et garder

PADS = [
    # nom, sous-titre, couleur, pas de la mesure
    ('Accords', 'Pad chaud', 0, {0, 3, 6, 10, 12}),
    ('Basse', 'Basse ronde', 1, {0, 3, 6, 8, 11, 14}),
    ('Arpège', 'Pluck', 2, set(range(16))),
    ('Mélodie', 'Lead chant', 3, {0, 2, 3, 6, 7, 10, 12, 15}),
    ('Batterie', '3 fûts', 4, {0, 2, 4, 6, 8, 10, 12, 14, 15}),
    ('Kick', 'Rond', 4, {0, 4, 8, 12}),
    ('Caisse', 'Claire', 4, {4, 12}),
    ('Charley', '808', 4, {2, 6, 10, 14, 15}),
]
PAD_W, PAD_H = 59, 43


def pad(k, x, y, etat='joue', sonne=False, badge=None):
    """Un pad de Live. etat : joue ; hors (pas dans la scène : sombre, sans
    rouge) ; coupe (coupé à la main, en écart à la scène : barré de rouge) ;
    solo ; sourdine (les autres pendant un solo). badge : (texte, couleur),
    ENTRE ou SORT quand une scène attend, DANS 2 pour une coupure. Toucher :
    couper ou rétablir ; tenir : solo. Il s'éclaire tant que sa piste sonne."""
    nom, sous, t, pas = PADS[k]
    c = COUL[t]
    eteint = etat in ('coupe', 'sourdine', 'hors')
    fond = K['panneau'] if eteint else mel(K['panneau'], c, 7 if sonne else 3)
    inner = rect(4, 0, PAD_W - 8, 1, mel(fond, K['blanc'], 3))
    inner += tx(6, 14, 't', K['legende'] if eteint else K['texte'], nom, P.barre_rouge(etat == 'coupe'))
    if etat == 'coupe' and not badge:
        badge = ('COUPÉ' if k in (5, 7) else 'COUPÉE', K['alerte'])
    if etat == 'solo':
        badge = ('SOLO', K['blanc'])
    if badge:
        inner += tx(6, 26, 'c', badge[1], badge[0])
    else:
        inner += tx(6, 26, 'p', K['eteint'] if eteint else (K['texte'] if sonne else K['second']), sous)
    for i in range(16):
        if i == TETE and not eteint:
            col = K['blanc']
        elif i in pas:
            col = K['eteint'] if eteint else (c if sonne else mel(fond, c, 10))
        else:
            col = K['releve'] if eteint else K['case']
        inner += rect(6 + i * 3, PAD_H - 9, 2, 4, col)
    ext = '; overflow: hidden'
    if etat == 'solo':
        ext += contour(K['blanc'], 2)
    elif badge and badge[1] == K['attente']:
        ext += contour(K['attente'], 2)
    return bouton_libre(x, y, PAD_W, PAD_H, boite(0, 0, PAD_W, PAD_H, inner, fond, 6, ext), label=nom)


def bouton_suivante(nom, quand, sorte='auto'):
    """Le grand bouton de Live (208 × 36) : la scène suivante, et quand elle
    partira si on le touche. sorte : repos (la scène qui joue tourne en
    boucle), attente (touchée, la suivante attend la mesure ; toucher encore :
    annuler), fin (sur la dernière scène : l'arrêt)."""
    attente = sorte == 'attente'
    cap = {'repos': 'SUIVANTE', 'attente': 'EN ATTENTE', 'fin': 'FIN DU SET'}[sorte]
    col = K['attente'] if attente else K['legende']
    inner = tx(10, 13, 'c', col, cap) + tx(10, 29, 'f', K['texte'], nom)
    inner += tx_d(180, 13, 'p', K['attente'] if attente else K['second'], quand, W=208)
    inner += icone('arret' if sorte == 'fin' else 'suivante', 186, 11, K['attente'] if attente else K['texte'])
    fond = mel(K['case'], K['attente'], 2) if attente else K['releve']
    ext = contour(K['attente'], 2) if attente else f'; box-shadow: inset 0 {S}px 0 {P.gris(7)}'
    return bouton_libre(44, 4, 208, 36, boite(0, 0, 208, 36, inner, fond, 6, ext),
                        label=f'{cap.capitalize()} : {nom}')


def jouer(scene, etats, sonnent, badges=None, suivante=('Couplet', 'à la mesure', 'repos'), ecarts=0):
    """Rejouer la scène (←) et Suivante (→) en grand ; les huit pads ; Revenir
    à la scène et Garder dans la scène."""
    badges = badges or {}
    s = bouton(4, 4, 36, 36, ic='precedente', style='second', label='Rejouer la scène (←)', r=6)
    s += bouton_suivante(*suivante)
    for k in range(8):
        s += pad(k, 4 + (k % 4) * 63, 44 + (k // 4) * 47, etats[k], k in sonnent, badges.get(k))
    rev = f'Revenir à la scène · {ecarts}' if ecarts else 'Revenir à la scène'
    s += bouton(4, 138, 122, 22, rev, ic='retablir', style='second', f='p', t_ic=12,
                encre=K['attente'] if ecarts else None)
    s += bouton(130, 138, 122, 22, 'Garder dans la scène', ic='garder', style='second', f='p', t_ic=12)
    return s + onglets('live', 'Jouer', lecture=True)


def etats_scene(scene, coupes=(), solo=-1):
    """L'état des huit pads pour une scène : joue ou hors scène, ou coupé à la main."""
    _, _, pistes, futs = SCENES[scene]
    dans = [pistes[0], pistes[1], pistes[2], pistes[3], pistes[4], futs[0], futs[1], futs[2]]
    e = ['joue' if d == '1' else 'hors' for d in dans]
    for k in coupes:
        e[k] = 'coupe'
    if solo >= 0:
        e = ['sourdine'] * 8
        e[solo] = 'solo'
    return e


def sonnent(scene, etats):
    """Les pads qui sonnent au pas 9 (la tête), d'après la démo."""
    au_pas = {0: True, 1: True, 2: True, 3: True, 4: True, 5: True, 6: False, 7: False}
    return {k for k in range(8) if etats[k] in ('joue', 'solo') and au_pas[k]}


# Live › Scènes : préparer le set

def carte_scene(i, x, y, choisie=False, joue=False, attente=False, jouee=False):
    nom, d, pistes, _ = SCENES[i]
    inner = tx(6, 11, 'c', K['legende'] if not joue else K['facade'], str(i + 1))
    if joue:
        inner += icone('lecture', 13, 3, K['facade'], 10)
    inner += tx(6, 25, 't', K['facade'] if joue else K['texte'], nom)
    inner += tx(6, 37, 'p', mel(K['texte'], K['facade'], 8) if joue else K['second'], f'{d} mes.')
    for t in range(5):
        on = pistes[t] == '1'
        inner += rect(33 + t * 4, 6, 3, 3, COUL[t] if on else (mel(K['texte'], K['facade'], 10) if joue else K['creux']), 1)
    fond = K['texte'] if joue else (mel(K['panneau'], K['blanc'], 1) if jouee else K['panneau'])
    ext = '; overflow: hidden'
    if attente:
        ext += contour(K['attente'], 2)
    elif choisie:
        ext += contour(K['blanc'])
    return bouton_libre(x, y, PAD_W, 44, boite(0, 0, PAD_W, 44, inner, fond, 6, ext),
                        label=f'Scène {i + 1} : {nom}', courant=joue)


def scenes(choisie=0, joue=-1, attente=-1, lecture=False):
    """Le tempo (− et +, taper) et quand une scène part ; les huit scènes ;
    la scène choisie : la longueur de son cycle, Garder ici, Renommer."""
    tp = bouton(0, 0, 22, 22, ic='moins', style='fantome', label='Moins vite')
    tp += tx_c(22, 15, 48, 'f', K['texte'], '118,0')
    tp += bouton(70, 0, 22, 22, ic='plus', style='fantome', label='Plus vite')
    tp += rect(22, 5, 1, 12, K['releve']) + rect(69, 5, 1, 12, K['releve'])
    s = panneau(4, 4, 92, 22, tp)
    s += bouton(100, 4, 40, 22, 'Taper', style='second', f='p')
    s += segments(144, 4, 108, 22, ['1 mes.', '4 mes.', 'Fin'], 0, police='p')
    for k in range(8):
        x, y = 4 + (k % 4) * 63, 30 + (k // 4) * 48
        if k < len(SCENES):
            s += carte_scene(k, x, y, choisie=k == choisie, joue=k == joue, attente=k == attente, jouee=k < joue)
        else:
            s += bouton_libre(x, y, PAD_W, 44, boite(0, 0, PAD_W, 44, icone('plus', 22, 15, K['legende']), None, 6,
                                                      f'; outline: {S}px dashed {K["creux"]}; outline-offset: -{S}px'),
                              label='Scène vide')
    nom, d, _, _ = SCENES[choisie]
    du = bouton(0, 0, 22, 26, ic='gauche', style='fantome', label='Cycle plus court')
    du += ligne(22, 17, [sp('c', K['legende'], 'CYCLE'), sp('f', K['texte'], str(d), 4), sp('p', K['second'], 'mes.', 2)],
                extra=f'; width: {66 * S}px; justify-content: center')
    du += bouton(88, 0, 22, 26, ic='droite', style='fantome', label='Cycle plus long')
    s += panneau(4, 128, 110, 26, du)
    s += bouton(118, 128, 70, 26, 'Garder ici', ic='garder', style='second', f='p', t_ic=12)
    s += bouton(192, 128, 60, 26, 'Renommer', style='second', f='p')
    return s + onglets('live', 'Scènes', lecture=lecture)


# Live › Gestes : le filtre en XY et trois gestes à tenir

GESTES = [
    # nom, ce qu'il fait, touche
    ('Break', 'kick et basse', 'Y'),
    ('Roulement', 'caisse · 1/16', 'X'),
    ('Écho', 'lancer', 'B'),
]


def gestes(tenus=(), dx=36, dy=-24, cibles=(0, 2)):
    """Le filtre en XY, en décalage (le centre, c'est le son tel qu'il est ;
    il y revient au relâcher), sur les pistes choisies ; Break, Roulement et
    Écho, à tenir au doigt ou par Y, X et B. Lâché, Break rend le kick et la
    basse au premier temps de la mesure suivante : le drop."""
    s = ''
    x0, y0, w, h = 4, 4, 152, 116
    px, py = x0 + w / 2 + dx, y0 + h / 2 + dy
    grille = mel(K['panneau'], K['case'], 8)
    xy = ''
    for k in (1, 3):
        xy += rect(round(w * k / 4), 6, 1, h - 12, grille) + rect(6, round(h * k / 4), w - 12, 1, grille)
    xy += rect(w // 2, 6, 1, h - 12, K['case']) + rect(6, h // 2, w - 12, 1, K['case'])
    xy += tx(6, 13, 'c', K['legende'], 'FILTRE')
    xy += tx_d(w - 6, 13, 'p', K['texte'], f'{dx * 2 // 3:+d} · {-dy * 4 // 3:+d}', W=w)
    xy += tx(6, h - 6, 'p', K['legende'], '− sombre') + tx_d(w - 6, h - 6, 'p', K['legende'], 'clair +', W=w)
    xy += dessin(0, 0, w, h, f'<line x1="{w / 2 + 0.5}" y1="{h / 2 + 0.5}" x2="{px - x0}" y2="{py - y0}" '
                             f'stroke="{K["second"]}" stroke-width="1"></line>')
    xy += rect(w // 2 - 2, h // 2 - 2, 5, 5, K['second'], 2)
    xy += rect(px - x0 - 7, py - y0 - 7, 14, 14, K['blanc'], 7, contour(K['panneau'], 2))
    s += panneau(x0, y0, w, h, xy, r=6)
    for k, (nom, quoi, t) in enumerate(GESTES):
        tenu = nom in tenus
        inner = tx(8, 16, 't', K['facade'] if tenu else K['texte'], nom)
        inner += tx(8, 28, 'p', mel(K['texte'], K['facade'], 8) if tenu else K['legende'], 'lâcher : le 1' if tenu and nom == 'Break' else quoi)
        inner += boite(70, 4, 16, 14, tx_c(0, 10, 16, 'c', K['facade'] if tenu else K['texte'], t),
                       mel(K['texte'], K['facade'], 4) if tenu else K['case'], 3,
                       '' if tenu else f'; box-shadow: inset 0 -{S}px 0 {K["creux"]}, inset 0 0 0 {S}px {K["releve"]}')
        fond = K['texte'] if tenu else mel(K['case'], K['blanc'], 1)
        s += bouton_libre(160, 4 + k * 40, 92, 36, boite(0, 0, 92, 36, inner, fond, 6,
                                                         '' if tenu else contour(K['releve'])),
                          label=f'{nom} (tenir, ou {t})')
    for k, nom in enumerate(['Accords', 'Basse', 'Arpège', 'Mélodie']):
        c, choisi = COUL[k], k in cibles
        inner = rect(7, 9, 5, 5, c if choisi else mel(K['panneau'], c, 6), 2)
        inner += tx(17, 16, 'p', K['texte'] if choisi else K['legende'], nom)
        s += bouton_libre(4 + k * 62, 126, 58, 24, boite(0, 0, 58, 24, inner,
                                                         mel(K['case'], c, 4) if choisi else K['panneau'], 4),
                          label=f'Filtre sur {nom}', courant=choisi)
    return s + onglets('live', 'Gestes', lecture=True)


# Live › Mixage : six tranches (volume, écho, couper)

TRANCHES = [
    # nom, couleur (None : le général), volume, écho, coupée
    ('Accords', 0, 90, 40, False),
    ('Basse', 1, 100, 0, False),
    ('Arpège', 2, 95, 50, False),
    ('Mélodie', 3, 82, 70, False),
    ('Batterie', 4, 100, 100, False),
    ('Général', None, 100, 70, False),
]


def tranche(i, x, focus=False, hors=False):
    """Une tranche ; hors : sa piste n'est pas dans la scène (sombre, sans rouge)."""
    nom, t, vol, echo, coupe = TRANCHES[i]
    c = COUL[t] if t is not None else K['texte']
    w = 40
    inner = rect(6, 3, w - 12, 2, c, 1)
    inner += tx_c(0, 16, w, 'p', K['texte'], nom)
    # l'écho : son nom et sa pilule font une cible de 40 × 24 (glisser)
    inner += tx_c(0, 28, w, 'c', K['legende'], 'ÉCHO' if t is not None else 'NIVEAU')
    plein = round(30 * echo / 127)
    pilule = rect(0, 0, plein, 12, mel(K['creux'], c, 6), 3) if plein else ''
    pilule += tx_c(0, 9, 30, 'p', K['texte'], str(echo))
    inner += boite(5, 31, 30, 12, pilule, K['creux'], 3)
    inner += tx_c(0, 58, w, 'f', K['legende'] if coupe or hors else K['texte'], str(vol))
    haut_f, bas_f = 64, 122
    cap = bas_f - round((bas_f - haut_f) * vol / 127)
    inner += rect(18, haut_f, 4, bas_f - haut_f, K['creux'], 2)
    inner += rect(18, cap, 4, bas_f - cap, K['eteint'] if coupe or hors else c, 2)
    if t is None:
        # le général : les niveaux de sortie à côté de son curseur
        for k, n in enumerate((27, 26)):
            hh = round((bas_f - haut_f) * n / 33)
            inner += rect(27 + k * 4, haut_f, 2, bas_f - haut_f, K['case'], 1)
            inner += rect(27 + k * 4, bas_f - hh, 2, hh, K['ok'], 1)
            inner += rect(27 + k * 4, bas_f - hh, 2, 4, K['attente'], 1)
    inner += rect(5, cap - 5, 30, 10, K['ivoire'], 3, contour(K['blanc']) if focus else '')
    inner += rect(9, cap, 22, 1, K['ivoire_ombre'])
    if hors:
        inner += bouton(3, 128, 34, 22, 'Hors', style='fantome', f='p', encre=K['legende'],
                        label=f'{nom} : hors de la scène')
    elif t is not None:
        inner += bouton(3, 128, 34, 22, 'Coupée' if coupe else 'Couper', style='danger' if coupe else 'second',
                        f='p', fond=mel(K['case'], K['alerte'], 3) if coupe else None)
    else:
        inner += tx_c(0, 143, w, 'c', K['legende'], 'SORTIE')
    return panneau(x, 4, w, 154, inner, r=5)


def bas_mixage(scene=3):
    pistes = SCENES[scene][2]
    s = ''
    for i in range(6):
        s += tranche(i, 3 + i * 42, focus=i == 3, hors=i < 5 and pistes[i] == '0')
    s += onglets('live', 'Mixage', lecture=True)
    return s


# Un set, du début à la fin : les écrans dans l'ordre d'un concert

def ecran_live_preparer():
    # À l'arrêt : l'Intro est choisie, prête.
    haut = haut_live(0, 0, 1, ('Couplet', 'sur Suivante', False), lecture=False, voix=(0, []))
    return ecran2(haut, scenes(choisie=0), 'Live · 1 Préparer : les scènes', 'live')


def ecran_live_lancer():
    # START : l'Intro joue (mesure 3 de son cycle de 8) et tourne en boucle ;
    # Suivante dit quand le Couplet partirait.
    e = etats_scene(0)
    haut = haut_live(0, 3, 3, ('Couplet', 'sur Suivante', False), voix=(4, [0, 0, 0, 2]))
    bas = jouer(0, e, sonnent(0, e), suivante=('Couplet', 'à la mesure', 'repos'))
    return ecran2(haut, bas, 'Live · 2 Lancer : START', 'live')


def ecran_live_enchainer():
    # Fin du Couplet : Suivante touchée, le Refrain attend la mesure (dans 2
    # temps) ; la Mélodie et la caisse y entreront.
    e = etats_scene(1)
    badges = {3: ('ENTRE', K['attente']), 6: ('ENTRE', K['attente'])}
    haut = haut_live(1, 16, 3, ('Refrain', 'dans 2 temps', True), attente=2)
    bas = jouer(1, e, sonnent(1, e), badges, suivante=('Refrain', 'dans 2 temps', 'attente'))
    return ecran2(haut, bas, 'Live · 3 Enchaîner : Suivante', 'live')


def ecran_live_varier():
    # Le Refrain, mesure 5 : la basse coupée tout de suite (L tenu), le
    # charley coupé à la mesure (dans 2 temps). Revenir les rétablira.
    e = etats_scene(2, coupes=(1,))
    haut = haut_live(2, 5, 3, ('Pont', 'sur Suivante', False), modifiee=True, voix=(5, [0, 0, 0, 2, 3]), coupes=(1,))
    bas = jouer(2, e, sonnent(2, e), {7: ('DANS 2', K['attente'])}, suivante=('Pont', 'à la mesure', 'repos'),
                ecarts=2)
    return ecran2(haut, bas, 'Live · 4 Varier : couper, revenir', 'live')


def ecran_live_lacher():
    # La montée : Break et Roulement tenus, le filtre qui s'ouvre ; lâcher
    # Break rend le kick et la basse sur le 1 de la mesure suivante.
    haut = haut_live(2, 8, 2, ('Pont', 'sur Suivante', False),
                     banniere=('BREAK · KICK ET BASSE COUPÉS', 'Lâche sur le 1', 'dans 3 temps'), coupes=(1,))
    return ecran2(haut, gestes(tenus=('Break', 'Roulement'), dx=44, dy=-30), 'Live · 4 Varier : Break, lâcher',
                  'live')


def ecran_live_mixage():
    haut = haut_live(3, 2, 3, ('Refrain', 'sur Suivante', False), voix=(4, [0, 0, 0, 3]),
                     message='Mélodie : volume 82', sorte='ok')
    return ecran2(haut, bas_mixage(), 'Live · Mixage', 'live')


def ecran_live_finir():
    # La dernière scène : elle tourne en boucle ; Suivante arrêtera le set.
    e = etats_scene(5)
    haut = haut_live(5, 5, 3, ('Arrêt', 'sur Suivante', False), voix=(3, [0, 0, 0]))
    bas = jouer(5, e, sonnent(5, e), suivante=('Arrêt', 'à la mesure', 'fin'))
    return ecran2(haut, bas, 'Live · 5 Finir', 'live')


# La planche du déroulé : un set, ses cinq étapes, les touches de Live

PROC_W, PROC_H = 600, 390

ETAPES = [
    ('Préparer', "Faire ses scènes : ce qui joue, la page de chaque piste, la longueur du cycle. Garder ici "
                 "range l'état du moment dans la scène choisie ; choisir quand elles partent.",
     'Scènes', 'Garder ici'),
    ('Lancer', "START lance la scène choisie. Avec le Mac en horloge externe, c'est son START qui lance.",
     'Jouer', 'START'),
    ('Enchaîner', "Une scène tourne en boucle jusqu'à Suivante. La suivante part alors à la mesure, aux 4 "
                  "mesures ou à la fin du cycle ; toucher encore l'annule.",
     'Jouer', 'Suivante (→)'),
    ('Varier', "Couper une piste, un fût, puis Revenir à la scène. Monter avec Break, Roulement et le "
               "filtre ; lâcher sur le 1.",
     'Jouer, Gestes', 'les pads ; Y, X, B tenus'),
    ('Finir', "Sur la dernière scène, Suivante arrête le set, au même moment qu'une scène partirait. "
              "START, lui, arrête à la mesure.",
     'Jouer', 'Suivante, ou START'),
]

TOUCHES_LIVE = [
    (['START'], 'lecture, arrêt'),
    (['→'], 'scène suivante'),
    (['←'], 'rejouer la scène'),
    (['Y'], 'Break'),
    (['X'], 'Roulement'),
    (['B'], 'Écho'),
    (['L'], 'tenu + toucher : tout de suite'),
]


def processus():
    s = tx(16, 32, 'ti', K['texte'], 'Un set, du début à la fin')
    s += tx(16, 48, 'p', K['legende'], "Live suit le déroulé d'un concert : on prépare ses scènes, on lance, on "
                                       "enchaîne, on varie, on finit. Chaque étape a son geste.")
    # avant le set, puis le set de la démo ; les étapes marquées au-dessus
    s += boite(16, 74, 58, 24, tx_c(0, 16, 58, 'p', K['legende'], 'avant'), None, 3,
               f'; outline: {S}px dashed {K["creux"]}; outline-offset: -{S}px')
    x0, w = 80, 504
    s += bande_set(-1, lecture=False, y=74, h=24, x0=x0, w=w, legende=False)
    reperes = [(16, 'PRÉPARER'), (x0, 'LANCER'), (x0 + round(w / 6), 'ENCHAÎNER'),
               (x0 + round(2.5 * w / 6), 'VARIER'), (x0 + w, 'FINIR')]
    for k, (x, lab) in enumerate(reperes):
        col = K['blanc']
        s += rect(x if k < 4 else x - 1, 64, 1, 8, col)
        if k < 4:
            s += ligne(x + 3, 70, [sp('c', K['blanc'], str(k + 1)), sp('c', K['second'], lab, 3)])
        else:
            s += ligne(x - 3, 70, [sp('c', K['blanc'], str(k + 1)), sp('c', K['second'], lab, 3)], W=600, droite=True)
    s += ligne(16, 112, [sp('p', K['legende'], 'La démo en six scènes ; chacune tourne en boucle jusqu’à Suivante.')])
    # les cinq étapes
    for k, (titre_, texte, ou, geste) in enumerate(ETAPES):
        x = 16 + k * 116
        s += boite(x, 124, 16, 16, tx_c(0, 12, 16, 'f', K['facade'], str(k + 1)), K['blanc'], 8)
        s += (f'<div style="{P.pos(x, 146, 108)}">'
              f'<p style="margin: 0; font-size: 24px; font-weight: 600; line-height: 1.2; color: {K["texte"]}">'
              f'{esc(titre_)}</p>'
              f'<p style="margin: 8px 0 0; font-size: 18px; font-weight: 500; line-height: 1.4; color: {K["second"]}">'
              f'{esc(texte)}</p>'
              f'<p style="margin: 14px 0 0; font-size: 16px; font-weight: 600; letter-spacing: 1px; '
              f'color: {K["legende"]}">OÙ</p>'
              f'<p style="margin: 2px 0 0; font-size: 18px; font-weight: 600; color: {K["texte"]}">{esc(ou)}</p>'
              f'<p style="margin: 10px 0 0; font-size: 16px; font-weight: 600; letter-spacing: 1px; '
              f'color: {K["legende"]}">GESTE</p>'
              f'<p style="margin: 2px 0 0; font-size: 18px; font-weight: 600; color: {K["texte"]}">{esc(geste)}</p>'
              f'</div>')
        if k < 4:
            s += dessin(x + 100, 128, 14, 8, f'<path d="M1 4H12M9 1L12 4L9 7" fill="none" stroke="{K["releve"]}" '
                                            f'stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path>')
    s += rect(16, 316, 568, 1, K['releve'])
    s += tx(16, 332, 'c', K['second'], 'LES TOUCHES EN LIVE')
    for k, (noms, quoi) in enumerate(TOUCHES_LIVE):
        x, y = 16 + (k % 4) * 142, 340 + (k // 4) * 22
        for n in noms:
            w_ = max(16, 6 + round(len(n) * 6.4))
            s += touche(x, y, n, w_)
            x += w_ + 3
        s += ligne(x + 3, y + 10, [sp('p', K['texte'], quoi)])
    return (f'<main aria-label="Le déroulé d’un set" style="position: relative; width: {PROC_W * S}px; '
            f'height: {PROC_H * S}px; background: {K["facade"]}; font-family: Inter, system-ui, sans-serif; '
            f'overflow: hidden">{s}</main>')


# ---------------------------------------------------------------------------
# Les planches : le principe, les cibles avant et après, où va quoi

def paragraphe(x, y, w, f, col, texte, interligne=1.45, extra=''):
    taille, graisse, esp = P.POL[f]
    return (f'<p style="position: absolute; left: {x * S}px; top: {y * S}px; width: {w * S}px; margin: 0; '
            f'font-size: {taille}px; font-weight: {graisse}; line-height: {interligne}; color: {col}{extra}">'
            f'{esc(texte)}</p>')


def bloc(x, y, w, titre_, texte, f_titre='f', col_titre=None):
    """Un titre et son texte, l'un sous l'autre, dans le flux (le titre peut
    prendre deux lignes)."""
    t, g, _ = P.POL[f_titre]
    p, gp, _ = P.POL['p']
    return (f'<div style="{P.pos(x, y, w)}">'
            f'<p style="margin: 0; font-size: {t}px; font-weight: {g}; line-height: 1.2; '
            f'color: {col_titre or K["texte"]}">{esc(titre_)}</p>'
            f'<p style="margin: {4 * S}px 0 0; font-size: {p}px; font-weight: {gp}; line-height: 1.4; '
            f'color: {K["second"]}">{esc(texte)}</p></div>')


def mini(ecran_html, x, y, echelle=0.5):
    """Un écran (512 × 780) en petit."""
    return (f'<div style="{P.pos(x, y, 256 * echelle, 390 * echelle)}; overflow: hidden; border-radius: {6 * S}px; '
            f'box-shadow: 0 0 0 {S}px {K["releve"]}"><div style="width: 512px; height: 780px; '
            f'transform: scale({echelle}); transform-origin: 0 0">{ecran_html}</div></div>')


def touche(x, y, nom, w=None):
    w = w or max(16, 6 + round(len(nom) * 6.2))
    return boite(x, y, w, 14, tx_c(0, 10, w, 'c', K['texte'], nom), K['case'], 3,
                 f'; box-shadow: inset 0 -{S}px 0 {K["creux"]}, inset 0 0 0 {S}px {K["releve"]}')


PRIN_W, PRIN_H = 600, 500

TOUCHES_MODES = [
    (['R'], 'court', 'Compo ⇄ Live'),
    (['R'], 'tenu', "l'autre mode, le temps de tenir"),
    (['L'], 'court', 'onglet suivant'),
    (['L'], 'tenu + toucher', 'couper tout de suite'),
    (['SELECT'], '', 'piste suivante'),
    (['X', 'Y'], '', 'couper la piste, écouter'),
    (['START'], '', 'lecture, arrêt'),
    (['A', 'B'], '', 'et la croix : comme avant'),
]

PRINCIPES_MODES = [
    ('1', 'Le haut montre, le bas touche',
     "Ce qui ne se touche pas (l'état, les valeurs, le contexte) monte en haut : le bas ne garde que des cibles."),
    ('2', 'Une chose à la fois',
     'Un seul panneau de réglages : celui du pas choisi, ou celui de la piste, par un onglet.'),
    ('3', 'Des cibles pour le stylet et le pouce',
     'Compo : 24 × 22 pixels au moins (6 mm). Live : Suivante en grand (168 × 36), des pads de 59 × 43.'),
    ('4', 'Le mode se voit',
     "COMPO | LIVE au pied de l'écran du haut, au-dessus de R ; l'accent en Compo, le blanc en Live, le bas noir."),
]


def principes():
    s = tx(16, 32, 'ti', K['texte'], 'Deux modes, une gâchette')
    s += tx(16, 48, 'p', K['legende'], 'R passe de Compo à Live et revient. Les deux écrans changent ensemble ; '
                                       'chaque mode a ses quatre onglets, à la même place.')
    s += mini(ecran_pas(), 16, 64)
    s += mini(ecran_live_enchainer(), 196, 64)
    # R entre les deux
    s += boite(150, 140, 40, 40, tx_c(0, 26, 40, 'ti', K['texte'], 'R'), K['case'], 8,
               f'; box-shadow: inset 0 -{2 * S}px 0 {K["creux"]}, inset 0 0 0 {S}px {K["releve"]}')
    s += dessin(146, 124, 48, 72, f'<path d="M8 10H40M34 5L40 10L34 15" fill="none" stroke="{K["second"]}" '
                                  f'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>'
                                  f'<path d="M40 62H8M14 57L8 62L14 67" fill="none" stroke="{K["second"]}" '
                                  f'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>')
    s += ligne(16, 274, [sp('c', K['accent'], 'COMPO'), sp('p', K['texte'], "l'atelier", 6)])
    s += paragraphe(16, 280, 132, 'p', K['second'], 'Écrire les pas, les accords, les sons ; régler le projet. '
                                                   'Au stylet.')
    s += ligne(196, 274, [sp('c', K['blanc'], 'LIVE'), sp('p', K['texte'], 'la scène', 6)])
    s += paragraphe(196, 280, 132, 'p', K['second'], 'Enchaîner les scènes d’un set, couper, monter, lâcher sur '
                                                    'le 1. Au doigt.')
    # les touches : les touches à gauche, ce qu'elles font à droite
    s += tx(340, 74, 'c', K['second'], 'LES TOUCHES')
    y = 82
    for noms, quand, quoi in TOUCHES_MODES:
        x = 340
        for n in noms:
            w = max(16, 6 + round(len(n) * 6.4))
            s += touche(x, y, n, w)
            x += w + 3
        m = []
        if quand:
            m.append(sp('p', K['legende'], quand))
        m.append(sp('p', K['texte'], quoi, 6 if quand else 0))
        s += ligne(392, y + 10, m)
        y += 19
    # les onglets des deux modes, à la même place, avec R ⇅ et la lecture
    def morceau_onglets(mode, page, yy):
        return boite(340, yy, 252, 30, div('position: absolute; left: 0; top: -324px; width: 512px; height: 384px',
                                           onglets(mode, page)), K['facade'], 4, '; overflow: hidden')

    s += tx(340, 252, 'c', K['accent'], 'LES ONGLETS DE COMPO')
    s += morceau_onglets('compo', 'Pas', 257)
    s += tx(340, 299, 'c', K['blanc'], 'LES ONGLETS DE LIVE')
    s += morceau_onglets('live', 'Jouer', 304)
    s += tx(340, 348, 'p', K['legende'], 'R ⇅ fait comme R, au stylet ; la lecture reste à droite.')
    # les principes
    s += rect(16, 362, 568, 1, K['releve'])
    for k, (num, titre_, texte) in enumerate(PRINCIPES_MODES):
        x = 16 + k * 144
        s += boite(x, 374, 16, 16, tx_c(0, 12, 16, 'f', K['facade'], num), K['accent'], 8)
        s += bloc(x + 22, 375, 116, titre_, texte)
    return (f'<main aria-label="Principe" style="position: relative; width: {PRIN_W * S}px; height: {PRIN_H * S}px; '
            f'background: {K["facade"]}; font-family: Inter, system-ui, sans-serif; overflow: hidden">{s}</main>')


# Les cibles de l'écran Pas, avant Compo et en Compo
CIBLES_AVANT = (
    [(4 + sum(P.LARG5[:t]), 2, P.LARG5[t], 18) for t in range(5)]
    + [(X8[i % 8], 22 + (i // 8) * 24, 29, 22) for i in range(16)]
    + [(120, 70, 20, 12), (142, 70, 38, 12)] + [(182 + p * 18, 70, 16, 12) for p in range(4)]
    + [(4 + k * 62, 83, 62, 30) for k in range(4)] + [(4 + k * 62, 128, 62, 30) for k in range(4)]
    + [(2 + i * 50, 162, 50, 30) for i in range(4)] + [(206, 165, 46, 24)]
)
CIBLES_APRES = (
    [(4 + sum(P.LARG5[:t]), RAIL_Y, P.LARG5[t], 22) for t in range(5)]
    + [(X8[i % 8], GRILLE_Y + (i // 8) * (PAS_H + 2), 29, PAS_H) for i in range(16)]
    + [(4, LIGNE_Y, 52, 22), (56, LIGNE_Y, 52, 22), (201, LIGNE_Y, 24, 22), (228, LIGNE_Y, 24, 22)]
    + [(4 + k * 62, REGLAGES_Y, 62, 42) for k in range(4)]
    + [(2 + i * 44, 162, 44, 30) for i in range(4)] + [(182, 165, 32, 24), (218, 165, 34, 24)]
)


def bas_pas_rom():
    """L'écran Pas tel que la ROM le dessinait avant Compo : la corbeille et
    la bande des pages (Suivre, 1, +, +, +) sur une ligne de 12."""
    a = COUL[0]
    s = P.rail_pistes(0)
    s += grille_pas(22, a, ACC_PAS)
    s += P.entete(78, [sp('c', K['texte'], 'PAS 1'), sp('p', K['legende'], 'sur', 5), sp('p', K['accords'], 'Am', 3)],
                  w=112)
    s += bouton(120, 70, 20, 12, ic='corbeille', style='fantome', label='Effacer les pas de la piste', t_ic=12)
    s += rect(146, 74, 4, 4, K['accent'], 2) + tx(153, 79, 'p', K['texte'], 'Suivre')
    for p in range(4):
        if p == 0:
            s += boite(182, 70, 16, 12, tx_c(0, 9, 16, 'p', K['facade'], '1'), mel(K['case'], a, 8), 3)
        else:
            s += boite(182 + p * 18, 70, 16, 12, tx_c(0, 9, 16, 'p', K['legende'], '+'), None, 3, contour(K['releve']))
    s += rack(4, 83, 248, [cel('Note', actif=False), cel('Vélocité', '100', j=('bar', 99 / 126)),
                           cel('Durée', '3', 'pas', ('bar', 2 / 15)), cel('Chance', '100', '%', ('bar', 1))], a)
    s += P.entete(123, [sp('c', K['texte'], 'PISTE'), sp('p', K['legende'], 'Accords', 5)])
    s += rack(4, 128, 248, [cel('Longueur', '16', 'pas', ('bar', 15 / 63)), cel('Octave', '0', j=('seg', 7, 3)),
                            cel('Égrenage', 'Non', j=('seg', 4, 0)), cel('Canal', '1', j=('bar', 0))], a)
    s += P.barre_onglets('Pas')
    return s


def calque(cibles):
    s = ''
    for x, y, w, h in cibles:
        m = min(w, h)
        col = K['alerte'] if m < 16 else (K['attente'] if m < 22 else K['ok'])
        s += div(f'{P.pos(x, y, w, h)}; box-sizing: border-box; border: {S}px solid {col}; '
                 f'background: {col}33; border-radius: {S}px')
    return s


CIB_W, CIB_H = 600, 312


def cibles():
    s = tx(16, 32, 'ti', K['texte'], 'Des cibles pour le stylet')
    s += tx(16, 48, 'p', K['legende'], "L'écran Pas, chaque cible encadrée : rouge sous 16 pixels de côté, "
                                       'citron de 16 à 21, vert à partir de 22.')
    for k, (titre_, bas, cib, note) in enumerate((
            ('AVANT', bas_pas_rom(), CIBLES_AVANT,
             '40 cibles ; la plus petite, 16 × 12 (une page) ; six de 12 pixels de haut'),
            ('COMPO', bas_pas(), CIBLES_APRES,
             '35 cibles, R ⇅ compris ; la plus petite, 24 × 22 : 2,75 fois plus grande ; aucune sous 22'))):
        x = 16 + k * 296
        s += tx(x, 70, 'c', K['second'] if k == 0 else K['accent'], titre_)
        s += boite(x, 76, 256, 192, bas + calque(cib), K['facade'], 4, '; overflow: hidden')
        s += paragraphe(x, 274, 256, 'p', K['second'], note)
    return (f'<main aria-label="Cibles" style="position: relative; width: {CIB_W * S}px; height: {CIB_H * S}px; '
            f'background: {K["facade"]}; font-family: Inter, system-ui, sans-serif; overflow: hidden">{s}</main>')


# Où va quoi : chaque fonction d'avant, et sa place dans les deux modes
NOUVEAU = '§'       # marque une fonction nouvelle

CARTE = [
    ('Les deux modes', [
        ('Changer de mode', '—', 'R, ou R ⇅ dans les onglets' + NOUVEAU, 'R, ou R ⇅ dans les onglets' + NOUVEAU),
        ('Changer de page', 'L et R, au relâcher', 'L : onglet suivant ; ou le toucher',
         'L : onglet suivant ; ou le toucher'),
    ]),
    ('Le set', [
        ('Des scènes : ce qui joue, la page de chaque piste, un cycle', '—', '—',
         'Scènes : huit scènes, Garder ici' + NOUVEAU),
        ('Enchaîner les scènes', '—', '—', 'Jouer : Suivante (→) ; sinon, la scène tourne en boucle' + NOUVEAU),
        ('Quand une scène part', '—', '—', 'Scènes : à la mesure, aux 4 mesures, à la fin du cycle' + NOUVEAU),
        ('Revenir à la scène, garder ce qui joue', '—', '—', 'Jouer : Revenir, Garder dans la scène' + NOUVEAU),
        ('Où en est le set', '—', '—', 'en haut : la scène, sa mesure, la suivante, le set'),
        ('Finir', 'START', 'START', 'Suivante sur la dernière scène ; START, à la mesure'),
    ]),
    ('Transport et tempo', [
        ('Lecture, arrêt', 'START, ▶', 'START, ▶', 'START, ▶ : lance la scène choisie'),
        ('Tempo', 'Réglages › Lecture', 'Réglages › Lecture', 'Scènes : − et + (L tenu : ±0,1)'),
        ('Taper le tempo', '—', '—', 'Scènes : Taper' + NOUVEAU),
        ('Swing, horloge, envoi', 'Réglages › Lecture', 'Réglages › Lecture', '—'),
    ]),
    ('Pistes et coupures', [
        ('Choisir la piste', 'pastilles, SELECT', 'pistes (22 de haut), SELECT', '—'),
        ('Couper, rétablir une piste ou un fût', 'pastille retouchée, L ou R tenu, X',
         'L tenu + toucher, X', 'Jouer : toucher son pad'),
        ('À la mesure ou tout de suite', 'L tenu ou R tenu', 'L tenu : à la mesure',
         'Jouer : à la mesure ; L tenu, tout de suite'),
        ('Solo', '—', '—', 'Jouer : tenir un pad' + NOUVEAU),
        ('Ce qui attend la mesure', 'cadre citron', 'cadre citron', 'Jouer : cadre citron, « dans 2 », ENTRE'),
    ]),
    ('Pas', [
        ('Allumer, éteindre, choisir un pas', 'Pas', 'Pas : des pas de 29 × 27', '—'),
        ('Note, vélocité, durée, chance', 'Pas, sous les pas', 'Pas, onglet Pas', '—'),
        ('Pages : aller, ajouter, suivre', 'Pas : une bande de 12 de haut', 'Pas : des pages de 24 × 22 ; '
                                                                           'toucher celle qui joue la suit', '—'),
        ('Longueur, octave, égrenage, sens, étendue', 'Pas, sous le pas', 'Pas, onglet Piste', '—'),
        ('Effacer les pas', 'Pas : corbeille de 20 × 12', 'Pas, onglet Piste : Effacer (batterie : la corbeille '
                                                           'à côté du panneau)', '—'),
        ('Pas de la batterie', 'Pas : trois rangées de pas de 10',
         'Pas : un fût à la fois, en grand ; les trois en haut', '—'),
    ]),
    ('Accords', [
        ('Progression, degrés, insérer, supprimer, apprendre', 'Accords', 'Accords', '—'),
        ('Fondamentale, qualité, renversement, voicing, durée', 'Accords : deux panneaux',
         'Accords : un panneau de cinq', '—'),
        ('Octave de l’accord', 'Accords', 'Accords : glisser sur l’accord', '—'),
        ('Tonalité, gamme', 'Accords', 'Accords : le bouton « A mineur »', '—'),
        ('L’accord en cours, le suivant', 'en haut (Pas, Accords)', 'en haut (Pas, Accords)',
         'en haut : l’accord, le suivant, dans combien de temps'),
    ]),
    ('Son et gestes', [
        ('Préréglage, les 40 réglages', 'Son', 'Son', '—'),
        ('Piano pour essayer', 'Son, toujours là', 'Son, onglet ♪ : deux octaves', '—'),
        ('Volume, écho d’une piste', 'Son, onglet LFO', 'Son, onglet LFO', 'Mixage : sa tranche'),
        ('Volume, écho, son des fûts', 'Son (Batterie) : une table de mixage',
         'Son (Batterie) : un fût à la fois, ses sons d’un toucher',
         'Mixage : la tranche Batterie, les trois ensemble' + NOUVEAU),
        ('Coupure et résonance en jouant', 'Son, onglet Filtre', 'Son, onglet Filtre',
         'Gestes : en XY, sur les pistes choisies' + NOUVEAU),
        ('Break : couper kick et basse, les rendre sur le 1', '—', '—', 'Gestes : Break, ou Y tenu' + NOUVEAU),
        ('Roulement de caisse', '—', '—', 'Gestes : Roulement, ou X tenu' + NOUVEAU),
        ('Lancer l’écho', '—', '—', 'Gestes : Écho, ou B tenu' + NOUVEAU),
        ('Écho : temps, retour, niveau ; volume général', 'Réglages › Lecture', 'Réglages › Lecture',
         'Mixage : le niveau, le général'),
    ]),
    ('Projet et réglages', [
        ('Casque ; sons par piste ou un seul', 'Réglages › Lecture', 'Réglages › Lecture', '—'),
        ('Canal et sortie des pistes', 'Réglages › Pistes (aussi sous le pas)',
         'Réglages › Pistes (aussi : Pas, onglet Piste)', '—'),
        ('MIDI, Wi-Fi', 'Réglages › MIDI ; Réseaux : boutons de 18', 'Réglages › MIDI ; Réseaux : boutons de 22',
         '—'),
        ('Nommer un projet, une scène', 'le clavier : touches de 23', 'le clavier : touches de 24 × 24',
         'Scènes : Renommer, le même clavier'),
        ('Projets', 'Réglages › Projet : boutons de 15', 'Réglages › Projet : 4 boutons de 24, le reste sous ⋯', '—'),
        ('Couleur d’accent', 'Réglages › Écran', 'Réglages › Écran', '—'),
    ]),
]


def cellule(texte, col, gras=False):
    if texte == '—':
        return f'<span style="color: {K["eteint"]}">—</span>'
    nouveau = texte.endswith(NOUVEAU)
    texte = texte.removesuffix(NOUVEAU)
    poids = '600' if gras else '500'
    s = f'<span style="color: {col}; font-weight: {poids}">{esc(texte)}</span>'
    if nouveau:
        s += (f'<br><span style="display: inline-block; margin-top: 6px; padding: 1px 8px; border-radius: 6px; '
              f'font-size: 15px; line-height: 22px; font-weight: 600; letter-spacing: 1px; color: {K["accent"]}; '
              f'box-shadow: inset 0 0 0 2px {mel(K["facade"], K["accent"], 7)}">NOUVEAU</span>')
    return s


def carte():
    s = (f'<h1 style="margin: 0; font-size: 32px; font-weight: 600; color: {K["texte"]}">Où va quoi</h1>'
         f'<p style="margin: 8px 0 0; font-size: 18px; font-weight: 500; color: {K["legende"]}">'
         f'Chaque fonction d’avant les deux modes, et sa place en Compo et en Live. Tout reste faisable ; '
         f'certaines se font aux deux endroits.</p>')
    for titre_, lignes in CARTE:
        s += (f'<h2 style="margin: 36px 0 10px; font-size: 18px; font-weight: 600; letter-spacing: 2px; '
              f'color: {K["second"]}">{esc(titre_.upper())}</h2>')
        corps = ''
        for fonction, avant, compo, live in lignes:
            corps += ('<tr>'
                      f'<th scope="row">{cellule(fonction, K["texte"], True)}</th>'
                      f'<td>{cellule(avant, K["legende"])}</td>'
                      f'<td>{cellule(compo, K["texte"])}</td>'
                      f'<td>{cellule(live, K["texte"])}</td></tr>')
        s += ('<table class="t">'
              f'<thead><tr><th scope="col" style="width: 28%">Fonction</th>'
              f'<th scope="col" style="width: 22%">Avant</th>'
              f'<th scope="col" style="width: 25%"><span style="color: {K["accent"]}">Compo</span></th>'
              f'<th scope="col" style="width: 25%"><span style="color: {K["blanc"]}">Live</span></th></tr></thead>'
              f'<tbody>{corps}</tbody></table>')
    return (f'<main aria-label="Où va quoi" style="box-sizing: border-box; width: {CARTE_W}px; '
            f'min-height: {hauteur_carte()}px; padding: 48px 56px 56px; background: {K["facade"]}; '
            f'font-family: Inter, system-ui, sans-serif">{s}</main>')


CARTE_W = 1200
CARTE_STYLE = (
    '.t{width:100%;border-collapse:separate;border-spacing:0;overflow:clip;border-radius:12px;'
    f'background:{K["panneau"]};font-size:20px;line-height:1.35}}'
    f'.t th,.t td{{text-align:left;vertical-align:top;padding:12px 16px;border-bottom:2px solid {K["case"]}}}'
    f'.t thead th{{font-size:16px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:{K["legende"]};'
    f'background:{K["case"]};border-bottom:0}}'
    '.t tbody tr:last-child th,.t tbody tr:last-child td{border-bottom:0}'
)


def hauteur_carte():
    """La hauteur de la planche, comptée d'avance (le cadre de la toile est
    fixe) : chaque cellule en lignes de 27 px, d'après sa largeur et une
    lettre de 10 px en moyenne ; une ligne de plus pour « nouveau ». Un peu
    plus que ce que Chrome mesure, jamais moins."""
    largeurs = [0.28 * 1088 - 32, 0.22 * 1088 - 32, 0.25 * 1088 - 32, 0.25 * 1088 - 32]

    def lignes(texte, w):
        n, l = 1, 0
        for mot in texte.removesuffix(NOUVEAU).split(' '):
            lm = len(mot) * 10.0
            if l and l + 5.5 + lm > w:
                n, l = n + 1, lm
            else:
                l += (5.5 if l else 0) + lm
        return n

    h = 48 + 39 + 8 + 2 * 22 + 56
    for _, rangs in CARTE:
        h += 36 + 22 + 10 + 46
        for r in rangs:
            hr = max(lignes(c, w) * 27 + (32 if c.endswith(NOUVEAU) else 0) for c, w in zip(r, largeurs))
            h += hr + 26
    return h + 48


# ---------------------------------------------------------------------------
# Les artboards de la page « Compo et Live »

RANGS = [
    ('Compo : écrire, au stylet', [
        ('Modes-Compo-Pas', 'Compo · Pas · en lecture', ecran_pas),
        ('Modes-Compo-Piste', 'Compo · Pas · onglet Piste', ecran_piste),
        ('Modes-Compo-Melodie', 'Compo · Pas · Mélodie, deux pages', ecran_melodie),
        ('Modes-Compo-Batterie', 'Compo · Pas · Batterie', ecran_batterie),
        ('Modes-Compo-Accords', 'Compo · Accords', ecran_accords),
        ('Modes-Compo-Son', 'Compo · Son', ecran_son),
        ('Modes-Compo-Son-Piano', 'Compo · Son · onglet ♪', ecran_son_clavier),
        ('Modes-Compo-Son-Sons', 'Compo · Son · la vue des sons', ecran_son_sons),
        ('Modes-Compo-Son-Carte', 'Compo · Son · la famille Carte', ecran_son_carte),
        ('Modes-Compo-Son-Sample', 'Compo · Son · un sample', ecran_son_sample),
        ('Modes-Compo-Son-Batterie', 'Compo · Son · Batterie', ecran_son_batterie),
        ('Modes-Compo-Projet', 'Compo · Réglages · Projet', ecran_projet),
        ('Modes-Compo-Clavier', 'Compo · Réglages · le clavier', ecran_clavier),
        ('Modes-Compo-Wifi', 'Compo · Réglages · MIDI · Réseaux', ecran_wifi),
    ]),
    ('Live : un set, du début à la fin', [
        ('Modes-Live-Deroule', 'Le déroulé d’un set', processus, PROC_W * S, PROC_H * S),
        ('Modes-Live-Preparer', 'Live · 1 Préparer : les scènes', ecran_live_preparer),
        ('Modes-Live-Lancer', 'Live · 2 Lancer : START', ecran_live_lancer),
        ('Modes-Live-Enchainer', 'Live · 3 Enchaîner : Suivante', ecran_live_enchainer),
        ('Modes-Live-Varier', 'Live · 4 Varier : couper, revenir', ecran_live_varier),
        ('Modes-Live-Lacher', 'Live · 4 Varier : Break, lâcher sur le 1', ecran_live_lacher),
        ('Modes-Live-Mixage', 'Live · Mixage', ecran_live_mixage),
        ('Modes-Live-Finir', 'Live · 5 Finir', ecran_live_finir),
    ]),
]

A_TRANCHER = (
    "Dans la ROM, et ce qui reste\n"
    "• Live est dans la ROM : les scènes dans le projet (version 7 : ce qui joue, un cycle), qui tournent en "
    "boucle jusqu'à Suivante et partent à la mesure, aux 4 mesures ou à la fin du cycle (le séquenceur) ; le "
    "solo, Break, le roulement, l'écho et le filtre ; un volume et un écho pour toute la batterie ; R, R ⇅, L "
    "et la pastille du mode.\n"
    "• Compo aussi : les pistes sur 22, des pas de 29 × 27, Pas | Piste et des pages de 24 × 22 (toucher celle "
    "qui joue la suit), un seul panneau ; la batterie un fût à la fois, les trois en haut ; la tonalité en grand "
    "à la place de l'accord ; le piano en onglet ; ⋯ dans les projets. Écouter un accord : le toucher, ou Y. "
    "Sa page Son aussi, un fût à la fois (ses sons d'un toucher, puis son timbre, son volume, son écho "
    "et Couper), Réseaux et le clavier (des touches de 24 × 24) : plus aucune cible sous 24 × 22 en Compo, "
    "ce qu'un essai d'interface vérifie page par page.\n"
    "• Reste à faire : la page de chaque piste dans une scène (comment la choisir ?) ; une boucle "
    "d'accords par scène ? ; le tempo au dixième (L tenu : ±0,1).\n"
    "• Pas vérifié sans la console : le doigt sur Suivante, sur des pads de 59 × 43 et sur les cibles de "
    "Compo ; les gestes à l'oreille ; le coût du dessin (make MESURE=2).")
