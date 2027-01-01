#!/usr/bin/env python3
# TakoTakt DS : la nouvelle interface proposée, en maquettes (la page
# « Proposition » de la toile « Maquettes TakoTakt DS »). Les mêmes écrans,
# dans les mêmes états, que les maquettes de l'interface actuelle
# (maquettes.py), redessinés. Une interface retirée le 1er janvier 2027 ; gardé
# pour les planches du Lab.
#
# Ce qui change :
# - l'écran du haut devient un afficheur : fond plus noir, une barre d'état
#   d'une ligne, un pied de 14 pixels pour les voix et les niveaux (les
#   messages y passent), d'où plus de place pour ce qu'on regarde ;
# - l'écran du bas devient une façade : les réglages en panneaux à colonnes,
#   un titre de groupe en capitales au-dessus (le pas, la piste, le fût), des
#   valeurs plus fortes, des jauges fines ;
# - les pas dessinent leur durée, les quatre pas d'un temps sont groupés ;
# - la bande des accords montre quatre mesures autour de la tête, aux noms
#   entiers, et la boucle entière en miniature dessous ;
# - l'écran Son a quatre panneaux (oscillateurs, filtre, enveloppes, LFO),
#   celui du groupe choisi en bas est éclairé ;
# - la batterie devient une boîte à rythmes : les trois fûts sur 16 pas à la
#   fois, une table de mixage ; son canal et sa sortie vont dans Réglages ›
#   Pistes, avec ceux des autres pistes ;
# - Réglages montre la chaîne Wi-Fi → Mac → session plutôt qu'un tableau.
#
# Les couleurs : des fonds « encre » (gris à peine bleutés), un accent rose à
# la place de l'ambre (l'accent de l'interface et la piste Accords), les autres
# pistes gardent le bleu, le vert, le violet et le cyan de TakoTakt ; des
# couleurs d'état (ok, attente, alerte). L'accent se choisit dans Réglages ›
# Écran : rose (par défaut), lilas, menthe ou citron (PALETTES) ; une pièce
# libre de config_t (reserve) le garderait, 0 voulant dire rose. Toutes sont sur
# la grille 15 bits de la DS (5 bits par couleur), mélangées comme melange() de
# dessin.c. PALETTES en garde d'autres (rose, menthe, citron, et l'actuelle).
#
# Ce qui ne change pas : 256 × 192 par écran ; Inter en bitmap (une police de
# plus : les capitales 9 SemiBold espacées) ; des rectangles arrondis de rayon
# 8 au plus (d_arrondi) ; des filets d'un pixel ; ni dégradé ni transparence.
#
# Ne se lance pas : maquettes_labo.py s'en sert.

import math
import random

import maquettes as M

S = 2           # 1 pixel de la DS = 2 px
L = 256         # largeur d'un écran


# Teintes : toutes sur la grille 15 bits (v << 3 | v >> 2 pour l'afficher)

def c5(r, v, b):
    return '#%02X%02X%02X' % tuple((x << 3) | (x >> 2) for x in (r, v, b))


def gris(n):
    return c5(n, n, n)


def en5(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) >> 3 for i in (0, 2, 4))


def mel(a, b, t):
    """melange() de dessin.c : de a vers b, t de 0 à 15, en 15 bits."""
    if t <= 0:
        return a
    if t >= 15:
        return b
    return c5(*[x + (((y - x) * t * 17 + 128) >> 8) for x, y in zip(en5(a), en5(b))])


# Les teintes ont des rôles : accent (l'interface : choix, bouton principal,
# voyant de la page, interrupteurs), accords (la piste Accords et la bande des
# accords), les quatre autres pistes, ok (lecture, connecté), attente
# (recherche, zone moyenne des niveaux), alerte. Les fonds sont une « encre »
# (gris bleuté) ou des gris neutres.
FONDS = {
    'encre': dict(ecran=c5(1, 1, 2), facade=c5(2, 2, 3), panneau=c5(3, 3, 4), case=c5(4, 4, 5),
                  releve=c5(5, 5, 6), creux=c5(7, 7, 8), eteint=c5(9, 9, 11), discret=c5(12, 12, 14),
                  legende=c5(18, 18, 20), second=c5(22, 22, 24), texte=c5(28, 28, 29), blanc=c5(30, 30, 31),
                  ivoire=c5(28, 28, 29), ivoire_ombre=c5(23, 23, 25)),
    'gris': dict(ecran=gris(1), facade=gris(2), panneau=gris(3), case=gris(4), releve=gris(5), creux=gris(7),
                 eteint=gris(9), discret=gris(12), legende=gris(18), second=gris(22), texte=gris(28),
                 blanc=gris(30), ivoire=gris(28), ivoire_ombre=gris(23)),
}
TEINTES = dict(
    ambre=c5(29, 20, 7), bleu=c5(15, 20, 30), vert=c5(9, 24, 17), violet=c5(24, 18, 29), cyan=c5(10, 25, 26),
    rouge=c5(30, 9, 8), rose=c5(30, 14, 21), lilas=c5(21, 15, 31), citron=c5(29, 28, 11), menthe=c5(11, 28, 22),
    azur=c5(11, 22, 30), jaune=c5(29, 26, 11),
)
PALETTES = {
    # nom : fonds, accent, accords, basse, arpège, mélodie, batterie, attente
    'actuelle': ('gris', 'ambre', 'ambre', 'bleu', 'vert', 'violet', 'cyan', 'ambre'),
    'rose': ('encre', 'rose', 'rose', 'bleu', 'vert', 'violet', 'cyan', 'citron'),
    'lilas': ('encre', 'lilas', 'lilas', 'bleu', 'vert', 'rose', 'cyan', 'citron'),
    'citron': ('encre', 'citron', 'citron', 'bleu', 'vert', 'violet', 'cyan', 'citron'),
    'menthe': ('encre', 'menthe', 'menthe', 'bleu', 'lilas', 'rose', 'cyan', 'citron'),
}
K = {}
COUL = [None] * 5


def appliquer(nom):
    """Met en place une palette : K (les rôles) et COUL (les pistes)."""
    fonds, accent, accords, basse, arpege, melodie, batterie, attente = PALETTES[nom]
    K.clear()
    K.update(FONDS[fonds])
    K.update(TEINTES)
    K.update(accent=TEINTES[accent], accords=TEINTES[accords], basse=TEINTES[basse], arpege=TEINTES[arpege],
             melodie=TEINTES[melodie], batterie=TEINTES[batterie], attente=TEINTES[attente],
             ok=TEINTES['vert'], alerte=TEINTES['rouge'])
    COUL[:] = [K['accords'], K['basse'], K['arpege'], K['melodie'], K['batterie']]


PALETTE = 'rose'
appliquer(PALETTE)
PISTES = M.PISTES
esc = M.esc


# Polices : taille en px (à l'échelle 2), graisse, espacement
POL = {
    'c': (18, 600, 1),      # capitales 9, SemiBold, espacées (la nouvelle)
    'p': (18, 500, 0),      # petite 9
    't': (22, 500, 0),      # texte 11
    'f': (24, 600, 0),      # forte 12
    'ti': (32, 600, 0),     # titre 16
    'g': (48, 700, 0),      # grande 24
}
ASC = 0.864                 # du haut de la ligne (interligne 1) à la ligne de base, en em


def spol(f):
    taille, graisse, esp = POL[f]
    s = f'font-size: {taille}px; font-weight: {graisse}; line-height: 1; font-variant-numeric: tabular-nums'
    if esp:
        s += f'; letter-spacing: {esp}px'
    return s


def haut_ligne(yb, f):
    return round(2 * yb - ASC * POL[f][0], 1)


# Éléments de base (coordonnées en pixels de la DS)

def div(style, inner=''):
    return f'<div style="{style}">{inner}</div>'


def pos(x, y, w=None, h=None):
    s = f'position: absolute; left: {x * S:g}px; top: {y * S:g}px'
    if w is not None:
        s += f'; width: {w * S:g}px'
    if h is not None:
        s += f'; height: {h * S:g}px'
    return s


def rayon(r, w, h):
    return max(0, min(r, 8, int(w) // 2, int(h) // 2))


def rect(x, y, w, h, col, r=0, extra=''):
    r = rayon(r, w, h)
    rs = f'; border-radius: {r * S}px' if r else ''
    return div(f'{pos(x, y, w, h)}; background: {col}{rs}{extra}')


def boite(x, y, w, h, inner='', fond=None, r=0, extra=''):
    st = pos(x, y, w, h)
    if fond:
        st += f'; background: {fond}'
    r = rayon(r, w, h)
    if r:
        st += f'; border-radius: {r * S}px'
    return div(st + extra, inner)


def contour(col, ep=1):
    return f'; box-shadow: inset 0 0 0 {ep * S}px {col}'


def panneau(x, y, w, h, inner='', fond=None, r=4, relief=None, extra=''):
    """Un panneau, avec un filet plus clair en haut (le relief)."""
    fond = fond or K['panneau']
    relief = K['releve'] if relief is None else relief
    hl = rect(r, 0, w - 2 * r, 1, relief) if relief else ''
    return boite(x, y, w, h, hl + inner, fond, r, extra)


def tx(x, yb, f, col, s, extra=''):
    return (f'<div style="position: absolute; left: {x * S:g}px; top: {haut_ligne(yb, f):g}px; {spol(f)}; '
            f'color: {col}; white-space: nowrap{extra}">{esc(s)}</div>')


def tx_d(xd, yb, f, col, s, W=L, extra=''):
    return (f'<div style="position: absolute; right: {(W - xd) * S:g}px; top: {haut_ligne(yb, f):g}px; '
            f'{spol(f)}; color: {col}; white-space: nowrap; text-align: right{extra}">{esc(s)}</div>')


def tx_c(x, yb, w, f, col, s, extra=''):
    return (f'<div style="position: absolute; left: {x * S:g}px; top: {haut_ligne(yb, f):g}px; '
            f'width: {w * S:g}px; {spol(f)}; color: {col}; white-space: nowrap; text-align: center{extra}">'
            f'{esc(s)}</div>')


def sp(f, col, s, marge=0, extra=''):
    """Un morceau de ligne : (police, couleur, texte, marge à gauche, style en plus)."""
    return (f, col, s, marge, extra)


def puce_sp(f, col, s, fond, marge=0):
    return sp(f, col, s, marge, f'; background: {fond}; padding: {S}px {3 * S}px; border-radius: {2 * S}px')


def ligne(x, yb, morceaux, W=None, droite=False, extra=''):
    """Des morceaux de texte sur une même ligne de base yb."""
    tmax = max(POL[m[0]][0] for m in morceaux)
    top = round(2 * yb - ASC * tmax, 1)
    p = f'right: {(W - x) * S:g}px' if droite else f'left: {x * S:g}px'
    spans = ''
    for f, col, s, marge, ext in morceaux:
        m = f'; margin-left: {marge * S:g}px' if marge else ''
        spans += f'<span style="{spol(f)}; color: {col}{m}{ext}">{esc(s)}</span>'
    return (f'<div style="position: absolute; {p}; top: {top:g}px; display: flex; align-items: baseline; '
            f'white-space: nowrap{extra}">{spans}</div>')


ICONES_EN_PLUS = {
    'cadenas': ('<rect x="3" y="6.5" width="8" height="6" rx="1.2" fill="currentColor" stroke="none"></rect>'
                '<path d="M4.8 6.5V4.6a2.2 2.2 0 0 1 4.4 0v1.9" stroke-width="1.4"></path>'),
}


def svg(nom, t=14):
    corps = ICONES_EN_PLUS.get(nom) or M.ICONES[nom]
    return (f'<svg width="{t * S}" height="{t * S}" viewBox="0 0 14 14" fill="none" stroke="currentColor" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{corps}</svg>')


def icone(nom, x, y, col, t=14):
    return div(f'{pos(x, y, t, t)}; color: {col}', svg(nom, t))


def dessin(x, y, w, h, corps):
    """Un dessin SVG en coordonnées de la DS (viewBox), à l'échelle 2."""
    return (f'<svg aria-hidden="true" width="{w * S:g}" height="{h * S:g}" viewBox="0 0 {w:g} {h:g}" '
            f'style="{pos(x, y)}; overflow: visible">{corps}</svg>')


def points(pts):
    return ' '.join(f'{px:.2f},{py:.2f}' for px, py in pts)


# Boutons

def bouton(x, y, w, h, texte=None, ic=None, style='second', focus=False, label=None, r=4, f='t',
           fond=None, encre=None, t_ic=14):
    f0, e0 = {
        'primaire': (K['accent'], K['facade']),
        'second': (K['releve'], K['texte']),
        'fantome': (None, K['second']),
        'danger': (K['case'], K['alerte']),
        'allume': (mel(K['case'], K['accent'], 5), K['accent']),
    }[style]
    fond, encre = fond or f0, encre or e0
    ombres = []
    if style == 'second':
        ombres.append(f'inset 0 {S}px 0 {gris(7)}')
    elif style == 'danger':
        ombres.append(f'inset 0 {S}px 0 {gris(6)}')
    if focus:
        ombres.append(f'inset 0 0 0 {S}px {K["blanc"]}')
    st = (f'{pos(x, y, w, h)}; box-sizing: border-box; margin: 0; padding: 0; border: 0; '
          f'border-radius: {rayon(r, w, h) * S}px; background: {fond or "transparent"}; color: {encre}; '
          f'display: flex; align-items: center; justify-content: center; gap: {5 * S}px; font-family: inherit; '
          f'{spol(f)}; white-space: nowrap')
    if ombres:
        st += '; box-shadow: ' + ', '.join(ombres)
    contenu = (svg(ic, t_ic) if ic else '') + (f'<span>{esc(texte)}</span>' if texte else '')
    aria = f' aria-label="{esc(label)}"' if label else ''
    return f'<button type="button"{aria} style="{st}">{contenu}</button>'


def bouton_libre(x, y, w, h, inner, label=None, courant=False, extra=''):
    """Un bouton qui contient des éléments placés (pastilles, pas, fûts)."""
    aria = f' aria-label="{esc(label)}"' if label else ''
    cur = ' aria-current="true"' if courant else ''
    return (f'<button type="button"{aria}{cur} style="{pos(x, y, w, h)}; margin: 0; padding: 0; border: 0; '
            f'background: transparent; font-family: inherit; text-align: left{extra}">{inner}</button>')


def interrupteur(x, y, allume, coul):
    """Un interrupteur 18 × 10."""
    fond = coul if allume else K['creux']
    bouton_x = 9 if allume else 1
    return boite(x, y, 18, 10, rect(bouton_x, 1, 8, 8, K['texte'] if allume else K['second'], 4), fond, 5)


# Écran du haut : barre d'état, pied, titre

def barre_etat(lecture=False, position='', ext=False, wifi='eteint', midi='arret', cpu='62 %', temps=0):
    s = rect(0, 17, L, 1, K['case'])
    s += icone('lecture' if lecture else 'arret', 3, 2, K['ok'] if lecture else K['legende'])
    m = [sp('ti', K['texte'], '118,0'), sp('p', K['legende'], 'BPM', 3)]
    if position:
        mes, reste = position.split('.', 1)
        m += [sp('f', K['texte'], mes, 10), sp('f', K['legende'], '.' + reste)]
    s += ligne(19, 14, m)
    cw = {'connecte': K['ok'], 'recherche': K['attente']}.get(wifi, K['eteint'])
    cm = K['ok'] if midi == 'ouverte' else K['eteint']
    bord = mel(K['case'], K['bleu'], 6) if ext else K['creux']
    droite = (f'<span style="display: inline-block; height: {11 * S}px; padding: 0 {3 * S}px; '
              f'border-radius: {2 * S}px; box-shadow: inset 0 0 0 {S}px {bord}; {spol("c")}; '
              f'line-height: {11 * S}px; color: {K["bleu"] if ext else K["second"]}">{"EXT" if ext else "INT"}</span>'
              f'<span style="display: inline-flex; margin-left: {6 * S}px; color: {cw}">{svg("wifi", 12)}</span>'
              f'<span style="display: inline-flex; margin-left: {3 * S}px; color: {cm}">{svg("midi", 12)}</span>'
              f'<span style="margin-left: {6 * S}px; {spol("c")}; color: {K["legende"]}">CPU</span>'
              f'<span style="margin-left: {3 * S}px; {spol("p")}; color: {K["second"]}">{esc(cpu)}</span>')
    s += (f'<div style="position: absolute; right: {5 * S}px; top: {S}px; height: {17 * S}px; display: flex; '
          f'align-items: center; white-space: nowrap">{droite}</div>')
    return s


def pied(voix=0, permises=12, couleurs=(), g=0, d=0, message=None, sorte='ok', mode=12):
    s = rect(0, 178, L, 1, K['case'])
    if message:
        s += rect(0, 179, L, 13, mel(K['ecran'], K[sorte], 3))
        s += rect(6, 183, 5, 5, K[sorte], 2)
        s += tx(16, 189, 't', K['texte'], message)
        return s
    # Au-delà de 12 voix (un seul instrument, 14), des cases plus serrées (ui.c, pied).
    pas, large = (4, 3) if mode > 12 else (6, 4)
    for i in range(permises):
        s += rect(6 + i * pas, 182, large, 6, couleurs[i] if i < len(couleurs) else K['case'], 1)
    s += ligne(6 + permises * pas + 3, 188, [sp('p', K['texte'], str(voix)), sp('p', K['legende'], f'/{permises} voix', 1)])
    for c, (y, n) in enumerate(((182, g), (186, d))):
        segs = ''
        for i in range(33):
            col = K['alerte'] if i >= 30 else (K['attente'] if i >= 25 else K['ok'])
            segs += div(f'width: {3 * S}px; height: {2 * S}px; background: {col if i < n else K["case"]}')
        s += div(f'{pos(120, y)}; display: flex; gap: {S}px', segs)
    return s


def titre(t, nom, apres=(), droite='', yb=31):
    s = rect(6, yb - 7, 6, 6, COUL[t], 3)
    s += ligne(16, yb, [sp('f', K['texte'], nom)] + list(apres))
    if droite:
        s += tx_d(251, yb, 'p', K['second'], droite)
    return s


# Écran du bas : pistes, sections, onglets

LARG5 = [50, 49, 50, 49, 50]


def rail_pistes(sel, sonne='00000', muet='00000', attente='00000'):
    inner, x = '', 0
    for t, nom in enumerate(PISTES):
        w = LARG5[t]
        choisi, m = t == sel, muet[t] == '1'
        b = rect(1, 1, w - 2, 16, mel(K['case'], COUL[t], 4), 4) if choisi else ''
        if attente[t] == '1':
            b += boite(1, 1, w - 2, 16, '', None, 4, contour(K['attente']))
        b += rect(5, 7, 5, 5, K['eteint'] if m else (K['blanc'] if sonne[t] == '1' else COUL[t]), 2)
        barre = (f'; text-decoration: line-through; text-decoration-color: {K["rouge"]}; '
                 f'text-decoration-thickness: {S}px') if m else ''
        b += tx(12, 13, 'p', K['texte'] if choisi else (K['legende'] if m else K['second']), nom, barre)
        inner += bouton_libre(x, 0, w, 18, b, courant=choisi)
        x += w
    return panneau(4, 2, 248, 18, inner, r=5, relief=False)


SECTIONS = ['Lecture', 'Pistes', 'MIDI', 'Projet', 'Écran', 'Ensemble']
LARG6 = [40, 37, 33, 38, 36, 64]    # ui.c, LARG6


def rail_sections(sel):
    inner, x = '', 0
    for i, nom in enumerate(SECTIONS):
        w = LARG6[i]
        choisi = nom == sel
        b = rect(1, 1, w - 2, 16, K['releve'], 4, f'; box-shadow: inset 0 {S}px 0 {K["creux"]}') if choisi else ''
        b += tx_c(0, 13, w, 'p', K['texte'] if choisi else K['legende'], nom)
        inner += bouton_libre(x, 0, w, 18, b, courant=choisi)
        x += w
    return panneau(4, 2, 248, 18, inner, r=5, relief=False)


ONGLETS = [('Pas', 'pas'), ('Accords', 'accords'), ('Son', 'son'), ('Réglages', 'reglages')]


def barre_onglets(page, lecture=False, ext=False):
    s = rect(0, 162, L, 30, K['panneau']) + rect(0, 162, L, 1, K['releve'])
    nav = ''
    for i, (nom, ic) in enumerate(ONGLETS):
        choisi = nom == page
        col = K['texte'] if choisi else K['legende']
        inner = icone(ic, 18, 3, col) + tx_c(0, 26, 50, 'p', col, nom)
        if choisi:
            inner += rect(17, 0, 16, 2, K['accent'], 1)
        nav += bouton_libre(2 + i * 50, 162, 50, 30, inner, courant=choisi)
    s += f'<nav aria-label="Pages">{nav}</nav>'
    if ext:
        s += bouton(206, 165, 46, 24, 'EXT', style='second', f='c', encre=K['bleu'], label='Horloge du Mac', r=6)
    elif lecture:
        s += bouton(206, 165, 46, 24, ic='arret', style='second', fond=K['ok'], encre=K['facade'], label='Arrêt', r=6)
    else:
        s += bouton(206, 165, 46, 24, ic='lecture', style='second', label='Lecture', r=6)
    return s


def entete(yb, morceaux, droite='', x=4, w=248):
    """Un titre de groupe en capitales, prolongé d'un filet jusqu'au bord (ou à droite)."""
    tmax = max(POL[m[0]][0] for m in morceaux)
    top = round(2 * yb - ASC * tmax, 1)
    spans = ''
    for f, col, s, marge, ext in morceaux:
        mg = f'; margin-left: {marge * S:g}px' if marge else ''
        spans += f'<span style="{spol(f)}; color: {col}{mg}{ext}">{esc(s)}</span>'
    filet = div(f'flex: 1; align-self: center; height: {S}px; margin: 0 {4 * S}px 0 {5 * S}px; '
                f'background: {K["releve"]}; position: relative; top: -{2 * S}px')
    return (f'<div style="position: absolute; left: {x * S:g}px; top: {top:g}px; width: {w * S:g}px; '
            f'display: flex; align-items: baseline; white-space: nowrap">{spans}{filet}{droite}</div>')


# Panneau de réglages : des colonnes, un nom, une valeur, une jauge

def cel(nom, val='', unite='', j=None, actif=True, petit=False):
    return dict(nom=nom, val=val, unite=unite, j=j, actif=actif, petit=petit)


def pct(v):
    return f'{v * 100:.2f}%'


def jauge(x, y, w, j, coul):
    if not j:
        return ''
    if j[0] == 'seg':
        n, k = j[1], j[2]
        segs = ''.join(div(f'flex: 1; height: {2 * S}px; border-radius: {S}px; '
                           f'background: {coul if i == k else K["creux"]}') for i in range(n))
        return div(f'{pos(x, y, w)}; display: flex; gap: {2 * S}px', segs)
    v = j[1]
    o = 0.5 if j[0] == 'bip' else 0
    lo, hi = min(o, v), max(o, v)
    s = ''
    if hi > lo:
        s += div(f'position: absolute; left: {pct(lo)}; top: 0; width: {pct(hi - lo)}; height: {2 * S}px; '
                 f'background: {coul}')
    if j[0] == 'bip':
        s += div(f'position: absolute; left: calc(50% - {S // 2}px); top: -{S}px; width: {S}px; '
                 f'height: {4 * S}px; background: {K["second"]}')
    s += div(f'position: absolute; left: calc({pct(v)} - {v * S:.2f}px); top: -{S}px; width: {S}px; '
             f'height: {4 * S}px; background: {K["blanc"]}')
    return div(f'{pos(x, y, w, 2)}; border-radius: {S}px; background: {K["creux"]}', s)


def colonne(cx, cw, c, coul, foc, centre=False):
    lab = K['texte'] if foc else K['legende']
    if c['nom']:
        s = tx_c(cx, 10, cw, 'p', lab, c['nom']) if centre else tx(cx + 6, 10, 'p', lab, c['nom'])
    else:
        s = ''
    if not c['actif']:
        return s + tx(cx + 6, 22, 'f', K['eteint'], '—')
    m = [sp('t' if c['petit'] else 'f', K['texte'], c['val'])]
    if c['unite']:
        m.append(sp('p', K['second'], c['unite'], 2))
    if centre:
        s += ligne(cx, 22, m, extra=f'; width: {cw * S}px; justify-content: center')
    else:
        s += ligne(cx + 6, 22, m)
    s += jauge(cx + 6, 25, cw - 12, c['j'], coul)
    return s


def rack(x, y, w, cels, coul, focus=None, largeurs=None, h=30, fond=None, separateurs=True, centre=False):
    n = len(cels)
    if largeurs is None:
        base = w // n
        largeurs = [base] * n
        for i in range(w - base * n):
            largeurs[n - 1 - i] += 1
    inner, cx = '', 0
    for i, c in enumerate(cels):
        cw = largeurs[i]
        if i == focus:
            inner += rect(cx + 1, 1, cw - 2, h - 2, K['releve'], 3, contour(K['blanc']))
        elif i > 0 and i - 1 != focus and separateurs:
            inner += rect(cx, 7, 1, h - 14, K['releve'])
        inner += colonne(cx, cw, c, coul, i == focus, centre)
        cx += cw
    return panneau(x, y, w, h, inner, fond=fond)


# Les pas : 2 rangées de 8, les 4 pas d'un temps groupés, la durée dessinée

X8 = [4 + i * 31 + (2 if i >= 4 else 0) for i in range(8)]


def grille_pas(y0, coul, actifs, h=22, focus=-1, joue=-1, longueur=16, chance=None, textes=None):
    """actifs : {pas : durée}."""
    chance, textes = chance or {}, textes or {}
    couverts = {}
    for i, d in actifs.items():
        fin = min(i + d, longueur)
        for j in range(i + 1, fin):
            couverts[j] = j == fin - 1
    s = queues = ''
    for i in range(16):
        x, y = X8[i % 8], y0 + (i // 8) * (h + 2)
        on = i in actifs
        if i >= longueur:
            fond, num, hl = K['panneau'], K['eteint'], None
        elif on:
            fond = mel(K['case'], coul, 13)
            num, hl = K['facade'], mel(fond, K['blanc'], 6)
        elif i in couverts:
            fond, num, hl = mel(K['case'], coul, 2), K['legende'], mel(K['case'], coul, 3)
        else:
            fond, num, hl = K['case'], K['legende'], K['releve']
        inner = rect(3, 0, 23, 1, hl) if hl else ''
        if i == joue:
            inner += rect(4, 1, 21, 2, K['blanc'], 1)
        if on and textes.get(i):
            inner += tx_c(0, h // 2 + 4, 29, 't', K['facade'], textes[i])
        else:
            inner += tx(4, 10, 'p', num, str(i + 1))
        if on and chance.get(i, 100) < 100:
            inner += tx_d(25, 10, 'p', K['facade'], '?', W=29)
        extra = '; overflow: hidden' + (contour(K['blanc']) if i == focus else '')
        s += boite(x, y, 29, h, inner, fond, 3, extra)
        if i in couverts:
            debut = X8[(i - 1) % 8] + 29 if i % 8 else x
            fin = x + 29 - 5 if couverts[i] else x + 29
            queues += rect(debut, y + h - 7, fin - debut, 3, mel(K['case'], coul, 10), 1 if couverts[i] else 0)
    return s + queues


# La progression de la démo (16 mesures) : nom, durée en temps, degré
PROG = [('Am', 8, 'i'), ('F', 4, 'VI'), ('Fmaj9', 4, ''), ('Am', 4, 'i'), ('Am7', 4, 'i7'), ('F', 4, 'VI'),
        ('Fmaj9', 4, ''), ('Dm', 8, 'iv'), ('F', 8, 'VI'), ('A#maj7', 4, ''), ('Am/E', 4, 'i'), ('F', 4, 'VI'),
        ('Fmaj9', 4, '')]


def bande_accords(y, courant=-1, choisi=-1, tete=None, debut=0, h=16):
    """Quatre mesures (16 temps) autour de la tête, puis la boucle en miniature."""
    s, acc = '', 0
    for i, (nom, d, deg) in enumerate(PROG):
        a, b = acc, acc + d
        acc = b
        if b <= debut or a >= debut + 16:
            continue
        xa = 4 + round((max(a, debut) - debut) * 248 / 16)
        xb = 4 + round((min(b, debut + 16) - debut) * 248 / 16)
        if i == courant:
            fond, enc, enc2, ext = K['accords'], K['facade'], mel(K['accords'], K['facade'], 9), ''
        elif i == choisi:
            fond, enc, enc2, ext = mel(K['case'], K['accords'], 5), K['accords'], K['second'], contour(K['accords'])
        else:
            fond, enc, enc2, ext = mel(K['panneau'], K['accords'], 3), K['accords'], K['second'], ''
        m = [sp('f', enc, nom)] + ([sp('p', enc2, deg, 4)] if deg else [])
        s += boite(xa, y, xb - xa - 2, h, ligne(6, 12, m), fond, 3, ext + '; overflow: hidden')
    if tete is not None:
        s += rect(tete, y - 2, 1, h + 4, K['blanc'])
    ym = y + h + 5
    acc = 0
    for i, (nom, d, deg) in enumerate(PROG):
        xa = 4 + round(acc * 248 / 64)
        acc += d
        xb = 4 + round(acc * 248 / 64)
        col = K['accords'] if i in (courant, choisi) else mel(K['ecran'], K['accords'], 5)
        s += rect(xa, ym, xb - xa - 1, 3, col)
    xa, xb = 4 + round(debut * 248 / 64), 4 + round((debut + 16) * 248 / 64) - 1
    s += rect(xa, ym + 5, xb - xa, 1, K['second']) + rect(xa, ym + 4, 1, 2, K['second'])
    s += rect(xb - 1, ym + 4, 1, 2, K['second'])
    return s


# Un artboard : les deux écrans l'un sur l'autre

def ecran(haut, bas, titre_):
    return (f'<main aria-label="{esc(titre_)}" style="position: relative; width: 512px; height: 780px; '
            f'background: #000000; font-family: Inter, system-ui, sans-serif; overflow: hidden">'
            f'<section aria-label="Écran du haut" style="position: absolute; left: 0; top: 0; width: 512px; '
            f'height: 384px; background: {K["ecran"]}; overflow: hidden">{haut}</section>'
            f'<section aria-label="Écran du bas" style="position: absolute; left: 0; top: 396px; width: 512px; '
            f'height: 384px; background: {K["facade"]}; overflow: hidden">{bas}</section></main>')


# ---------------------------------------------------------------------------
# Page Pas

ACC_PAS = M.ACC_PAS


def rouleau(courant=-1, pas_choisi=0, coul=None):
    """Le piano-roll de la piste Accords (Am : A2, C3, E3)."""
    coul = coul or K['accords']
    x0, y0, cw, hp, haut = 27, 39, 14, 8, 66
    s = rect(4, 37, 248, 100, K['facade'], 4)
    for b in (0, 2):
        s += rect(x0 + b * 4 * cw, y0, 4 * cw, 96, K['panneau'])
    s += rect(x0 + pas_choisi * cw, y0, cw, 96, K['case'])
    s += rect(x0, y0 + (haut - 60) * hp + hp - 1, 16 * cw, 1, K['releve'])
    s += tx_d(24, y0 + (haut - 60) * hp + 7, 'p', K['legende'], 'C3')
    note = mel(K['panneau'], coul, 13)
    reflet = mel(note, K['blanc'], 6)
    for i, d in ACC_PAS.items():
        for n in (57, 60, 64):
            y = y0 + (haut - n) * hp
            s += rect(x0 + i * cw + 1, y, d * cw - 2, hp - 1, note, 2)
            s += rect(x0 + i * cw + 3, y, d * cw - 6, 1, reflet)
    if courant >= 0:
        x = x0 + courant * cw
        s += rect(x, y0, 1, 96, K['blanc']) + rect(x - 1, y0 - 2, 3, 2, K['blanc'])
    return s


def haut_pas(lecture=True):
    s = barre_etat(lecture=lecture, position='2.4.4' if lecture else '', temps=4)
    s += titre(0, 'Accords', [sp('p', K['legende'], 'sur', 6),
                              puce_sp('p', K['accords'], 'Am', mel(K['ecran'], K['accords'], 3), 4)], 'Pas 1 / 16')
    s += rouleau(courant=15 if lecture else -1)
    s += bande_accords(141, courant=0 if lecture else -1, tete=124 if lecture else None)
    if lecture:
        s += pied(5, 12, [COUL[0]] * 3 + [COUL[3], COUL[2]], 26, 25)
    else:
        s += pied()
    return s


def bas_pas(focus=0, joue=-1, sonne='00000'):
    a = COUL[0]
    s = rail_pistes(0, sonne)
    s += grille_pas(22, a, ACC_PAS, focus=focus, joue=joue)
    s += entete(78, [sp('c', K['texte'], 'PAS 1'), sp('p', K['legende'], 'sur', 5), sp('p', K['accords'], 'Am', 3)],
                w=226)
    s += bouton(232, 70, 20, 12, ic='corbeille', style='fantome', label='Effacer les pas de la piste', t_ic=12)
    s += rack(4, 83, 248, [cel('Note', actif=False), cel('Vélocité', '100', j=('bar', 99 / 126)),
                           cel('Durée', '3', 'pas', ('bar', 2 / 15)), cel('Chance', '100', '%', ('bar', 1))], a)
    s += entete(123, [sp('c', K['texte'], 'PISTE'), sp('p', K['legende'], 'Accords', 5)])
    s += rack(4, 128, 248, [cel('Longueur', '16', 'pas', ('bar', 1)), cel('Octave', '0', j=('seg', 7, 3)),
                            cel('Égrenage', 'Non', j=('seg', 4, 0)), cel('Canal', '1', j=('bar', 0))], a)
    s += barre_onglets('Pas', lecture=joue >= 0)
    return s


def ecran_accueil():
    h = ''
    x0, y0, cote, pad, ecart = 72, 22, 112, 20, 6
    marge = (cote - 4 * pad - 3 * ecart) // 2
    h += panneau(x0, y0, cote, cote, fond=K['panneau'], r=8, relief=K['case'])
    lueur = mel(K['panneau'], K['accent'], 2)
    h += rect(x0 + marge - 3, y0 + marge - 3, 4 * pad + 3 * ecart + 6, pad + 6, lueur, 8)
    h += rect(x0 + marge + pad + ecart - 3, y0 + marge - 3, 2 * pad + ecart + 6, 4 * pad + 3 * ecart + 6, lueur, 8)
    for r in range(4):
        for c in range(4):
            allume = r == 0 or c in (1, 2)
            xx, yy = x0 + marge + c * (pad + ecart), y0 + marge + r * (pad + ecart)
            h += rect(xx, yy, pad, pad, K['accent'] if allume else K['case'], 5)
            h += rect(xx + 4, yy, pad - 8, 1, mel(K['accent'], K['blanc'], 6) if allume else K['releve'])
    h += tx_c(0, 165, L, 'g', K['texte'], 'TakoTakt')
    h += tx_c(0, 181, L, 'c', K['legende'], 'SYNTHÉ · ACCORDS · SÉQUENCEUR')
    return ecran(h, bas_pas(focus=0), 'Accueil')


def ecran_pas():
    return ecran(haut_pas(True), bas_pas(focus=-1, joue=15, sonne='10010'), 'Pas · en lecture')


# ---------------------------------------------------------------------------
# Page Accords

def haut_accords():
    s = barre_etat()
    s += ligne(6, 48, [sp('g', K['accords'], 'Am'), sp('ti', K['legende'], 'i', 6)])
    s += tx_d(251, 31, 'c', K['legende'], 'ACCORD 1 / 13')
    s += ligne(251, 45, [sp('f', K['texte'], '8'), sp('p', K['second'], 'temps · 2 mesures', 3)], W=L, droite=True)
    chips = ''
    for t, (fond, enc) in (('R', (K['accords'], K['facade'])), ('3m', (K['case'], K['texte'])),
                           ('5', (K['case'], K['texte']))):
        chips += (f'<span style="display: inline-block; height: {12 * S}px; padding: 0 {4 * S}px; '
                  f'border-radius: {3 * S}px; background: {fond}; color: {enc}; {spol("f")}; '
                  f'line-height: {12 * S}px">{esc(t)}</span>')
    chips += (f'<span style="margin-left: {3 * S}px; {spol("p")}; color: {K["legende"]}">'
              f'fondamentale, tierce mineure, quinte</span>')
    s += div(f'{pos(6, 53)}; display: flex; align-items: center; gap: {3 * S}px', chips)
    # Clavier : trois octaves depuis C2 ; A2 (fondamentale), C3 et E3
    dans = {5: 'racine', 7: 'dans', 9: 'dans'}
    for k in range(21):
        e = dans.get(k)
        if e == 'racine':
            col, ombre = K['accords'], mel(K['accords'], K['facade'], 4)
        elif e:
            col = mel(K['ivoire'], K['accords'], 9)
            ombre = mel(col, K['facade'], 3)
        else:
            col, ombre = K['ivoire'], K['ivoire_ombre']
        s += boite(12 + k * 11, 69, 10, 38, rect(0, 34, 10, 4, ombre), col, 2, '; overflow: hidden')
    for k in range(1, 21):
        if k % 7 in (0, 3):
            continue
        s += boite(12 + k * 11 - 4, 69, 7, 24, rect(1, 21, 5, 2, gris(7)), K['panneau'], 2, '; overflow: hidden')
    s += tx(6, 120, 'c', K['legende'], 'ENSUITE, SOUVENT')
    for i, (n, dg) in enumerate([('Dm', 'iv'), ('Em', 'v'), ('F', 'VI'), ('Bdim', 'ii°')]):
        s += panneau(4 + i * 62, 124, 60, 18, ligne(6, 13, [sp('f', K['texte'], n), sp('p', K['legende'], dg, 4)]))
    s += bande_accords(147, choisi=0)
    s += pied()
    return s


def bas_accords():
    a = K['accords']
    s = ligne(6, 14, [sp('f', K['accords'], 'A mineur'), sp('p', K['legende'], '13 accords · 64 temps', 6)])
    for i, (ic, lab) in enumerate((('ecoute', 'Écouter'), ('rond', 'Apprendre'), ('plus', 'Insérer'),
                                   ('corbeille', 'Supprimer'))):
        s += bouton(166 + i * 22, 3, 20, 16, ic=ic, style='fantome', label=lab)
    prog = [('A', 'm'), ('F', ''), ('F', 'maj9'), ('A', 'm'), ('A', 'm7'), ('F', ''), ('F', 'maj9'), ('D', 'm'),
            ('F', ''), ('A#', 'maj7'), ('A', 'm/E'), ('F', ''), ('F', 'maj9')]
    for i in range(16):
        x, y = X8[i % 8], 22 + (i // 8) * 24
        if i < len(prog):
            choisi = i == 0
            fond = mel(K['case'], a, 6 if choisi else 3)
            inner = rect(3, 0, 23, 1, mel(fond, K['blanc'], 3))
            inner += tx(4, 11, 'f', K['accords'], prog[i][0]) + tx(4, 19, 'p', K['second'], prog[i][1])
            s += boite(x, y, 29, 22, inner, fond, 3, '; overflow: hidden' + (contour(K['blanc']) if choisi else ''))
        elif i == len(prog):
            s += boite(x, y, 29, 22, icone('plus', 7, 4, K['legende']), K['facade'], 3,
                       f'; outline: {S}px dashed {K["creux"]}; outline-offset: -{S}px')
        else:
            s += rect(x, y, 29, 22, K['panneau'], 3)
    degres = [('i', 'Am'), ('ii°', 'Bdim'), ('III', 'C'), ('iv', 'Dm'), ('v', 'Em'), ('VI', 'F'), ('VII', 'G')]
    for d, (g, n) in enumerate(degres):
        egal = d == 0
        fond = mel(K['case'], a, 5) if egal else K['case']
        inner = rect(3, 0, 23, 1, mel(fond, K['blanc'], 3) if egal else K['releve'])
        inner += tx_c(0, 11, 29, 'f', K['accords'] if egal else K['texte'], g) + tx_c(0, 19, 29, 'p', K['legende'], n)
        s += bouton_libre(X8[d], 71, 29, 22, boite(0, 0, 29, 22, inner, fond, 3, '; overflow: hidden'),
                          label=f'Degré {g}')
    s += bouton(X8[7], 71, 29, 22, '7e', style='second', f='f')
    s += rack(4, 97, 248, [cel('Fondam.', 'A', j=('bar', 9 / 11)), cel('Qualité', 'm', j=('bar', 1 / 20)),
                           cel('Renvers.', 'Non', j=('seg', 4, 0)), cel('Voicing', 'Serré', j=('seg', 4, 0))], a)
    s += rack(4, 129, 122, [cel('Octave', '2', j=('seg', 7, 2)), cel('Durée', '8', 'temps', ('bar', 7 / 15))], a)
    s += rack(130, 129, 122, [cel('Tonalité', 'A', j=('bar', 9 / 11)), cel('Gamme', 'Mineur', j=('seg', 7, 1))], a,
              fond=mel(K['panneau'], a, 1))
    s += barre_onglets('Accords')
    return s


def ecran_accords():
    return ecran(haut_accords(), bas_accords(), 'Accords')


# ---------------------------------------------------------------------------
# Page Son

def onde(forme, w, h, cycles=2):
    pts = []
    for k in range(cycles):
        a, b = k * w / cycles, (k + 1) * w / cycles
        if forme == 'scie':
            pts += [(a, h), (b, 0), (b, h)]
        else:
            m = (a + b) / 2
            pts += [(a, h), (a, 0), (m, 0), (m, h), (b, h)]
    return pts


def panneau_haut(x, y, w, h, legende, droite, inner, coul=None):
    """Un panneau de l'afficheur ; celui du groupe choisi en bas est éclairé."""
    cap = coul or K['legende']
    s = tx(6, 11, 'c', cap, legende)
    if isinstance(droite, list):
        s += ligne(w - 6, 11, droite, W=w, droite=True)
    elif droite:
        s += tx_d(w - 6, 11, 'p', K['second'], droite, W=w)
    ext = contour(mel(K['facade'], coul, 7)) if coul else ''
    return panneau(x, y, w, h, s + inner, fond=K['facade'], relief=K['case'], extra=ext)


def haut_son(t, preset, droite, p, osc, filtre_hz, reso, lfo, lfo_dest, groupe='Osc'):
    c = COUL[t]
    s = barre_etat()
    s += titre(t, PISTES[t], [sp('p', K['second'], preset, 6)], droite)
    # Oscillateurs
    o = ''
    for k, (forme, cycles, nom, detail) in enumerate(osc):
        bx = 6 + k * 57
        o += boite(bx, 17, 53, 31, dessin(0, 0, 53, 31,
                   f'<polyline points="{points([(4 + px, 6 + py) for px, py in onde(forme, 45, 19, cycles)])}" '
                   f'fill="none" stroke="{c if k == 0 else mel(K["facade"], c, 9)}" stroke-width="1.5" '
                   f'stroke-linejoin="round"></polyline>'), K['ecran'], 3)
        o += ligne(bx, 60, [sp('p', K['texte'], nom)] + ([sp('p', K['legende'], detail, 3)] if detail else []))
    s += panneau_haut(4, 37, 122, 68, 'OSCILLATEURS', 'Mix 64', o, c if groupe in ('Osc', 'Plus') else None)
    # Filtre
    xc, y0db, pts = M.courbe_filtre(p['COUPURE'], p['RESO'])
    gx = lambda x: 6 + (x - 136)
    gy = lambda y: 17 + (y - 56) * 31 / 47
    aire = [(gx(136), 48)] + [(gx(x), gy(y)) for x, y in pts] + [(gx(245), 48)]
    f = dessin(0, 0, 122, 68,
               f'<rect x="6" y="{gy(y0db):.2f}" width="110" height="1" fill="{K["case"]}"></rect>'
               f'<rect x="{gx(xc):.2f}" y="17" width="1" height="31" fill="{K["creux"]}"></rect>'
               f'<polygon points="{points(aire)}" fill="{mel(K["facade"], c, 3)}"></polygon>'
               f'<polyline points="{points([(gx(x), gy(y)) for x, y in pts])}" fill="none" stroke="{c}" '
               f'stroke-width="1.5"></polyline>')
    f += ligne(6, 63, [sp('f', K['texte'], filtre_hz), sp('p', K['second'], 'Hz', 2)])
    f += tx_d(116, 63, 'p', K['legende'], f'Réso {reso}', W=122)
    s += panneau_haut(130, 37, 122, 68, 'FILTRE', 'Passe-bas', f, c if groupe == 'Filtre' else None)
    # Enveloppes
    ex = lambda x: 6 + (x - 12) * 108 / 102
    ey = lambda y: 20 + (y - 58) * 40 / 44
    fpts = [(ex(x), ey(y)) for x, y in M.enveloppe_pts(p['FA'], p['FD'], p['FS'], p['FR'])]
    apts = [(ex(x), ey(y)) for x, y in M.enveloppe_pts(p['AA'], p['AD'], p['AS'], p['AR'])]
    e = dessin(0, 0, 122, 68,
               f'<rect x="6" y="60" width="110" height="1" fill="{K["case"]}"></rect>'
               f'<polygon points="{points(apts)}" fill="{mel(K["facade"], c, 3)}"></polygon>'
               f'<polyline points="{points(fpts)}" fill="none" stroke="{mel(K["facade"], c, 7)}" '
               f'stroke-width="1.5" stroke-linejoin="round"></polyline>'
               f'<polyline points="{points(apts)}" fill="none" stroke="{c}" stroke-width="1.5" '
               f'stroke-linejoin="round"></polyline>')
    e += ligne(116, 25, [sp('p', c, 'ampli'), sp('p', mel(K['facade'], c, 8), 'filtre', 4)], W=122, droite=True)
    s += panneau_haut(4, 108, 122, 68, 'ENVELOPPES', '', e, c if groupe == 'Env' else None)
    # LFO
    tri = [(6, 33), (33.5, 18), (61, 33), (88.5, 18), (116, 33)]
    lf = dessin(0, 0, 122, 68, f'<rect x="6" y="25.5" width="110" height="1" fill="{K["case"]}"></rect>'
                f'<polyline points="{points(tri)}" fill="none" stroke="{c}" stroke-width="1.5" '
                f'stroke-linejoin="round"></polyline>')
    for k, (nom, v) in enumerate(lfo_dest):
        lf += tx(6 + k * 38, 50, 'p', K['legende'], nom) + tx(6 + k * 38, 63, 'f', K['texte'], v)
    s += panneau_haut(130, 108, 122, 68, 'LFO', lfo, lf, c if groupe == 'LFO' else None)
    return s


def piano(coul, notes=()):
    s = ''
    for k in range(14):
        actif = ('b', k) in notes
        col = coul if actif else K['ivoire']
        ombre = mel(coul, K['facade'], 4) if actif else K['ivoire_ombre']
        s += boite(9 + k * 17, 125, 16, 34, rect(0, 30, 16, 4, ombre), col, 3, '; overflow: hidden')
    for k in range(13):
        if k % 7 in (2, 6):
            continue
        actif = ('n', k) in notes
        s += boite(9 + (k + 1) * 17 - 5, 125, 10, 21, rect(1, 18, 8, 2, mel(coul, K['facade'], 4) if actif else gris(7)),
                   coul if actif else K['panneau'], 2, '; overflow: hidden')
    return s


def bas_son(t, preset, categorie, groupe, cels, focus=0):
    c = COUL[t]
    s = rail_pistes(t)
    pr = bouton(0, 0, 18, 18, ic='gauche', style='fantome', label='Préréglage précédent')
    pr += ligne(18, 13, [sp('t', K['texte'], preset), sp('p', K['legende'], categorie, 5)],
                extra=f'; width: {124 * S}px; justify-content: center')
    pr += bouton(142, 0, 18, 18, ic='droite', style='fantome', label='Préréglage suivant')
    pr += rect(18, 4, 1, 10, K['releve']) + rect(141, 4, 1, 10, K['releve'])
    s += panneau(4, 22, 160, 18, pr)
    oc = bouton(0, 0, 22, 18, ic='moins', style='fantome', label='Octave plus bas')
    oc += tx_c(22, 13, 40, 'f', K['texte'], 'C2')
    oc += bouton(62, 0, 22, 18, ic='plus', style='fantome', label='Octave plus haut')
    oc += rect(22, 4, 1, 10, K['releve']) + rect(61, 4, 1, 10, K['releve'])
    s += panneau(168, 22, 84, 18, oc)
    for g, nom in enumerate(['Osc', 'Filtre', 'Env', 'LFO', 'Plus']):
        choisi = nom == groupe
        x = 4 + round(g * 248 / 5)
        w = 4 + round((g + 1) * 248 / 5) - x
        inner = tx_c(0, 11, w, 'p', K['texte'] if choisi else K['legende'], nom)
        if choisi:
            inner += rect(w // 2 - 10, 14, 20, 2, c, 1)
        s += bouton_libre(x, 43, w, 16, inner, courant=choisi)
    s += rect(4, 59, 248, 1, K['releve'])
    s += rack(4, 62, 248, cels[:4], c, focus=focus)
    s += rack(4, 93, 248, cels[4:], c)
    s += piano(c)
    s += barre_onglets('Son')
    return s


def cels_osc():
    return [cel('Osc 1', 'Scie', j=('seg', 5, 0)), cel('Osc 2', 'Scie', j=('seg', 5, 0)),
            cel('Demi-t.', '0', j=('bip', 0.5)), cel('Désacc.', '+8c', j=('bip', 0.56)),
            cel('Mix 1-2', '64', j=('bar', 64 / 127)), cel('Largeur', '0', j=('bar', 0)),
            cel('Glisse', 'Non', j=('bar', 0)), cel('Jeu', 'Poly', j=('seg', 3, 0))]


def cels_plus():
    return [cel('Mode', 'Mix', j=('seg', 4, 0)), cel('FM', '0', j=('bar', 0)),
            cel('Env mod', '0', j=('bip', 0.5)), cel('Sub', '0', j=('bar', 0)),
            cel('Unisson', 'Non', j=('seg', 4, 0)), cel('Écart', '16c', j=('bar', 0.32)),
            cel('Stéréo', '90', j=('bar', 90 / 127)), cel('Trémolo', '0', j=('bar', 0))]


def ecran_son():
    h = haut_son(0, 'Pad chaud', 'Scie + Scie · Poly', M.PAD,
                 [('scie', 2, 'Scie', ''), ('scie', 2, 'Scie', '+8c')], '552', 20, 'Tri. · 0,33 Hz',
                 [('Vibrato', '0'), ('Filtre', '10'), ('Largeur', '0')], 'Osc')
    h += pied()
    return ecran(h, bas_son(0, 'Pad chaud', 'Nappe', 'Osc', cels_osc()), 'Son · Osc')


def ecran_son_plus():
    h = haut_son(2, 'Pluck', 'Scie + Carré +12 · Poly', M.PLUCK,
                 [('scie', 2, 'Scie', ''), ('carre', 4, 'Carré', '+12')], '257', 40, 'Tri. · 0,05 Hz',
                 [('Vibrato', '0'), ('Filtre', '0'), ('Largeur', '0')], 'Plus')
    h += pied(1, 12, [COUL[2]], 4, 2)
    return ecran(h, bas_son(2, 'Pluck', 'Clavier', 'Plus', cels_plus()), 'Son · Plus (Arpège)')


# ---------------------------------------------------------------------------
# Batterie : une boîte à rythmes
#
# Page Pas : les trois fûts en rangées de 16 pas, tous visibles et réglables
# sans changer de fût (toucher un pas choisit aussi son fût). La hauteur d'un
# pas dit sa vélocité ; un pas en contour a une chance de moins de 100 %.
# L'afficheur montre la vélocité du fût choisi, colonne sur colonne avec les
# pas du bas, et un voyant par fût, allumé tant qu'il sonne. Page Son : une
# table de mixage (son, volume, écho, couper), puis le timbre du fût choisi ;
# l'afficheur montre la forme du son calculé. Le canal et la sortie de la
# batterie passent dans Réglages › Pistes, avec ceux des autres pistes.

# La batterie de la démo (projet.c) : ses pas {pas : (vélocité, chance)}, ses
# sons comme batterie_texte() les écrit (texte, unité, position de la jauge).
FUTS = [
    dict(nom='Kick', pas={0: (110, 100), 4: (110, 100), 8: (110, 100), 12: (110, 100)},
         sons=['Rond', '808', 'Sec', 'Dur', 'Tek', 'Zap'], son=0, midi='C1', coupe='coupé',
         accord=('52', 'Hz', 50 / 127), declin=('285', 'ms', 70 / 127), timbre=('50', '%', 64 / 127),
         volume=110, echo=0, duree=285),
    dict(nom='Caisse', pas={4: (100, 100), 12: (100, 100)},
         sons=['Claire', 'Clap', 'Rim', 'Grosse', 'Tek'], son=0, midi='D1', coupe='coupée',
         accord=('203', 'Hz', 64 / 127), declin=('230', 'ms', 64 / 127), timbre=('62', '%', 80 / 127),
         volume=95, echo=30, duree=230),
    dict(nom='Charley', pas={2: (90, 100), 6: (90, 100), 10: (90, 100), 14: (90, 100), 15: (55, 50)},
         sons=['808', 'Bruit', 'Shaker', 'Ride', 'Tek'], son=0, midi='F#1', coupe='coupé',
         accord=('7,0', 'kHz', 64 / 127), declin=('68', 'ms', 40 / 127), timbre=('31', '%', 40 / 127),
         volume=80, echo=40, duree=68),
]
X0_PAS = 55     # le premier pas ; des pas de 10, 2 entre deux pas, 4 entre deux temps
MS_PAS = 127    # un pas (une double croche) à 118 BPM, en ms


def x_pas(i):
    return X0_PAS + (i // 4) * 50 + (i % 4) * 12


def barre_rouge(coupe):
    return (f'; text-decoration: line-through; text-decoration-color: {K["rouge"]}; '
            f'text-decoration-thickness: {S}px') if coupe else ''


def nom_son(f):
    return f"{FUTS[f]['nom']} {FUTS[f]['sons'][FUTS[f]['son']]}"


def sonnent(courant, coupe=-1):
    """Les fûts qui sonnent à la tête de lecture : leur dernière frappe n'est pas
    finie. Oui ou non, comme synthe_frappe_en_cours() le dit déjà."""
    s = set()
    for f, fu in enumerate(FUTS):
        frappes = [i for i in fu['pas'] if i <= courant]
        if courant >= 0 and f != coupe and frappes and (courant - max(frappes)) * MS_PAS < fu['duree']:
            s.add(f)
    return s


def voyant(x, y, allume, coul):
    """Un voyant rond de 8 : allumé, blanc cerclé de la couleur du fût ; éteint, sombre."""
    if allume:
        return rect(x, y, 8, 8, coul, 4) + rect(x + 2, y + 2, 4, 4, K['blanc'], 2)
    return rect(x, y, 8, 8, K['creux'], 4)


def barre_pas(x, y, h, vel, chance, col):
    """Un pas allumé : une barre de la hauteur de sa vélocité, en contour si sa chance est sous 100 %."""
    hp = max(3, round(h * vel / 127))
    if chance < 100:
        return boite(x, y + h - hp, 10, hp, '', None, 2, contour(col))
    return rect(x, y + h - hp, 10, hp, col, 2) + rect(x + 2, y + h - hp, 6, 1, mel(col, K['blanc'], 6))


def grille_batterie(choisi, pas_choisi, joue=-1, coupe=-1, attente=-1, son=()):
    """Les trois fûts en rangées de 16 pas (de 20 à 111). L'étiquette d'un fût :
    toucher le choisit et le fait entendre ; toucher le fût choisi le coupe ou
    le rétablit ; L tenu + toucher : coupé ou rétabli à la mesure suivante."""
    c = COUL[4]
    s = ''
    for f, fu in enumerate(FUTS):
        y = 23 + f * 30
        ch, cp = f == choisi, f == coupe
        point = K['creux'] if cp else (K['blanc'] if f in son else (c if ch else K['creux']))
        inner = rect(5, 7, 5, 5, point, 2)
        inner += tx(13, 13, 'p', K['legende'] if cp else (K['texte'] if ch else K['second']), fu['nom'],
                    barre_rouge(cp))
        inner += tx(13, 23, 'p', K['eteint'] if cp else K['legende'], fu['sons'][fu['son']])
        fond = mel(K['case'], K['legende'] if cp else c, 4) if ch else K['panneau']
        ext = contour(K['attente']) if f == attente else ''
        s += bouton_libre(4, y, 47, 28, boite(0, 0, 47, 28, inner, fond, 4, ext), label=fu['nom'], courant=ch)
        for b in range(4):
            s += rect(x_pas(4 * b) - 2, y, 50, 28, K['panneau'], 3)
        col = K['creux'] if cp else mel(K['case'], c, 13)
        for i in range(16):
            x = x_pas(i)
            s += rect(x, y + 3, 10, 22, K['releve'] if i == joue else K['case'], 2)
            if i in fu['pas']:
                s += barre_pas(x, y + 3, 22, *fu['pas'][i], col)
            if i == joue:       # la tête de lecture : un trait blanc en haut du pas, comme ailleurs
                s += rect(x + 1, y + 4, 8, 2, K['blanc'], 1)
            if ch and i == pas_choisi:
                s += boite(x - 1, y + 2, 12, 24, '', None, 3, contour(K['blanc']))
    return s


def bas_batterie(choisi=2, pas_choisi=15, joue=12, coupe=-1, attente=-1, sonne='11111'):
    c = COUL[4]
    vel, chance = FUTS[choisi]['pas'].get(pas_choisi, (100, 100))
    s = rail_pistes(4, sonne)
    s += grille_batterie(choisi, pas_choisi, joue, coupe, attente, sonnent(joue, coupe))
    s += entete(123, [sp('c', K['texte'], f'PAS {pas_choisi + 1}'), sp('p', K['legende'], nom_son(choisi), 5)],
                w=142)
    s += bouton(148, 115, 20, 12, ic='corbeille', style='fantome', label='Effacer les pas du fût', t_ic=12)
    s += entete(123, [sp('c', K['texte'], 'BATTERIE')], x=172, w=80)
    s += rack(4, 127, 164, [cel('Vélocité', str(vel), j=('bar', vel / 127)),
                            cel('Chance', str(chance), '%', ('bar', chance / 100))], c)
    s += rack(172, 127, 80, [cel('Longueur', '16', 'pas', ('bar', 1))], c)
    s += barre_onglets('Pas', lecture=joue >= 0)
    return s


def haut_batterie(choisi=2, pas_choisi=15, courant=12, coupe=-1, attente=-1):
    c = COUL[4]
    fu = FUTS[choisi]
    lecture = courant >= 0
    position = f'1.{courant // 4 + 1}.{courant % 4 + 1}' if lecture else ''
    s = barre_etat(lecture=lecture, position=position)
    s += titre(4, 'Batterie', droite=f'{nom_son(choisi)} · pas {pas_choisi + 1}')
    # La vélocité du fût choisi, colonne sur colonne avec les pas de l'écran du bas
    cp = choisi == coupe
    cap = tx(6, 11, 'c', K['legende'], f"VÉLOCITÉ · {fu['nom'].upper()}")
    if cp:
        cap += tx_d(242, 11, 'p', K['rouge'], fu['coupe'], W=248)
    else:
        cap += tx_d(242, 11, 'p', K['legende'], 'en contour : chance < 100 %', W=248)
    s += panneau(4, 37, 248, 76, cap, fond=K['facade'], relief=K['case'])
    for b in range(4):
        s += rect(x_pas(4 * b) - 2, 52, 50, 56, K['panneau'] if b % 2 else K['facade'], 2)
    s += rect(x_pas(pas_choisi) - 1, 52, 12, 56, K['case'], 2)
    s += rect(X0_PAS - 2, 106, 198, 1, K['creux'])
    s += tx_d(50, 60, 'p', K['legende'], '127') + tx_d(50, 107, 'p', K['legende'], '0')
    col = K['creux'] if cp else mel(K['facade'], c, 13)
    for i in range(16):
        if i in fu['pas']:
            s += barre_pas(x_pas(i), 56, 50, *fu['pas'][i], col)
    if lecture:
        x = x_pas(courant) + 4
        s += rect(x, 52, 1, 56, K['blanc']) + rect(x - 1, 50, 3, 2, K['blanc'])
    # Un voyant par fût : allumé tant que sa frappe sonne, éteint sinon ; puis son nom et son son
    son = sonnent(courant, coupe)
    for f, k in enumerate(FUTS):
        x = 4 + f * 83
        cpk = f == coupe
        inner = voyant(6, 7, f in son, c)
        inner += tx(18, 14, 'p', K['legende'] if cpk else (K['texte'] if f == choisi else K['second']), k['nom'],
                    barre_rouge(cpk))
        inner += tx_d(75, 14, 'p', K['legende'], k['sons'][k['son']], W=81)
        s += panneau(x, 117, 81, 22, inner, fond=K['facade'], relief=K['case'],
                     extra=contour(K['attente']) if f == attente else '')
    s += bande_accords(145, courant=0 if lecture else -1, tete=round(4 + courant * 248 / 64) if lecture else None)
    return s


def ecran_batterie_pas():
    h = haut_batterie()
    h += pied(7, 12, [COUL[0]] * 3 + [COUL[1], COUL[2], COUL[3], COUL[0]], 26, 25)
    return ecran(h, bas_batterie(), 'Batterie · Pas · en lecture')


def ecran_batterie_coupures():
    # La caisse, choisie, vient d'être retouchée : coupée. L tenu + Charley : le
    # charley sera coupé au premier temps de la mesure suivante ; il joue
    # encore, encadré de citron en attendant.
    h = haut_batterie(choisi=1, pas_choisi=12, courant=14, coupe=1, attente=2)
    h += pied(message='Charley coupé à la mesure', sorte='attente')
    return ecran(h, bas_batterie(choisi=1, pas_choisi=12, joue=14, coupe=1, attente=2), 'Batterie · coupures')


def tranche(f, choisi=2, coupe=-1):
    """Une tranche de la table de mixage : le fût (toucher : le choisir et
    l'entendre), son son parmi quatre, son volume, son écho, couper."""
    k, c = FUTS[f], COUL[4]
    ch, cp = f == choisi, f == coupe
    tete_ = rect(6, 7, 5, 5, K['creux'] if cp or not ch else c, 2)
    tete_ += tx(14, 13, 't', K['legende'] if cp else (K['texte'] if ch else K['second']), k['nom'], barre_rouge(cp))
    tete_ += tx_d(75, 13, 'p', K['legende'], k['midi'], W=81)
    inner = bouton_libre(0, 0, 81, 17, tete_, label=k['nom'], courant=ch)
    inner += boite(6, 18, 69, 14, tx_c(0, 10, 69, 'p', K['legende'] if cp else K['texte'], k['sons'][k['son']]),
                   K['facade'], 3)
    inner += bouton(6, 18, 14, 14, ic='gauche', style='fantome', label=f"{k['nom']} : son précédent", t_ic=10, r=3)
    inner += bouton(61, 18, 14, 14, ic='droite', style='fantome', label=f"{k['nom']} : son suivant", t_ic=10, r=3)
    for yb, nom, v in ((46, 'Volume', k['volume']), (64, 'Écho', k['echo'])):
        inner += tx(6, yb, 'p', K['legende'], nom) + tx_d(75, yb, 'f', K['legende'] if cp else K['texte'], str(v),
                                                           W=81)
        inner += jauge(6, yb + 3, 69, ('bar', v / 127), K['legende'] if cp else c)
    inner += bouton(6, 73, 69, 13, k['coupe'].capitalize() if cp else 'Couper', style='danger' if cp else 'second',
                    f='p', label=f"Couper {k['nom']}", r=3)
    fond = mel(K['case'], c, 3) if ch else K['panneau']
    return panneau(4 + f * 83, 22, 81, 90, inner, fond=fond, extra=contour(c) if ch else '')


def onde_fut(amp=28):
    rnd = random.Random(7)
    haut, bas = [], []
    for i in range(237):
        a = amp * math.exp(-i / 30.0) * (0.6 + 0.2 * min(i, 2))
        haut.append((i, -a * (0.45 + 0.55 * rnd.random())))
        bas.append((i, a * (0.45 + 0.55 * rnd.random())))
    return haut, bas


def haut_batterie_son(choisi=2, focus=1, fut=None):
    """L'afficheur de la page Son de la batterie, sans son pied : la forme du
    son du fût choisi, ses sons (cinq, six pour le kick), ses cinq valeurs (celle du curseur
    éclairée : 0 à 2 le timbre, 3 le volume, 4 l'écho). fut : un fût à
    montrer à la place de FUTS[choisi] (d'autres valeurs)."""
    c = COUL[4]
    k = fut or FUTS[choisi]
    h = barre_etat()
    h += titre(4, 'Batterie', droite=f"{nom_son(choisi)} · MIDI {k['midi']}")
    # La forme du son calculé
    hautes, basses = onde_fut()
    ym = 42
    forme = [(px + 6, ym + py) for px, py in hautes] + [(px + 6, ym + py) for px, py in reversed(basses)]
    env = [(6 + i, ym - 28 * math.exp(-i / 30.0)) for i in range(0, 237, 3)]
    corps = (f'<rect x="6" y="{ym}" width="236" height="1" fill="{K["case"]}"></rect>'
             f'<polygon points="{points(forme)}" fill="{mel(K["facade"], c, 10)}"></polygon>'
             f'<polyline points="{points(env)}" fill="none" stroke="{c}" stroke-width="1"></polyline>')
    inner = tx(6, 11, 'c', K['legende'], 'FORME DU SON') + dessin(0, 0, 248, 84, corps)
    for n, lab in enumerate(['0', f"{k['duree'] // 2} ms", f"{k['duree']} ms"]):
        x = 6 + n * 118
        inner += rect(x, 73, 1, 3, K['creux'])
        inner += tx(x, 82, 'p', K['legende'], lab) if n < 2 else tx_d(242, 82, 'p', K['legende'], lab, W=248)
    h += panneau(4, 37, 248, 86, inner, fond=K['facade'], relief=K['case'])
    # Les sons du fût sur 210 de large : cinq de 40, ou les six du kick de 33
    h += tx(6, 138, 'c', K['legende'], 'SONS')
    ls = (212 - 2 * len(k['sons'])) // len(k['sons'])
    for m, nom in enumerate(k['sons']):
        sel = m == k['son']
        h += boite(40 + m * (ls + 2), 127, ls, 15, tx_c(0, 11, ls, 'p', K['texte'] if sel else K['second'], nom),
                   mel(K['facade'], c, 4) if sel else K['facade'], 3, contour(c) if sel else contour(K['case']))
    # Ses valeurs ; celle du curseur en bas est éclairée
    vals = [('ACCORD', k['accord'][:2]), ('DÉCLIN', k['declin'][:2]), ('TIMBRE', k['timbre'][:2]),
            ('VOLUME', (str(k['volume']), '')), ('ÉCHO', (str(k['echo']), ''))]
    for n, (lab, (v, u)) in enumerate(vals):
        foc = n == focus
        m = [sp('f', K['texte'], v)] + ([sp('p', K['second'], u, 2)] if u else [])
        h += panneau(4 + n * 50, 147, 48, 27, tx(5, 10, 'c', c if foc else K['legende'], lab) + ligne(5, 22, m),
                     fond=K['facade'], relief=K['case'], extra=contour(mel(K['facade'], c, 7)) if foc else '')
    return h


def ecran_batterie_son(choisi=2, focus=1):
    c = COUL[4]
    k = FUTS[choisi]
    h = haut_batterie_son(choisi, focus) + pied()
    # L'écran du bas : la table de mixage, puis le timbre du fût choisi
    b = rail_pistes(4)
    for f in range(3):
        b += tranche(f, choisi)
    b += entete(122, [sp('c', K['texte'], 'SON'), sp('p', K['legende'], nom_son(choisi), 5)])
    b += rack(4, 126, 248, [cel('Accord', k['accord'][0], k['accord'][1], ('bar', k['accord'][2])),
                            cel('Déclin', k['declin'][0], k['declin'][1], ('bar', k['declin'][2])),
                            cel('Timbre', k['timbre'][0], k['timbre'][1], ('bar', k['timbre'][2]))], c, focus=focus)
    b += barre_onglets('Son')
    return ecran(h, b, 'Batterie · Son (table de mixage)')


# ---------------------------------------------------------------------------
# Réglages

def haut_connexion(etat='eteint', message=None):
    co = etat == 'connecte'
    s = barre_etat(wifi=etat if etat != 'eteint' else 'eteint', midi='ouverte' if co else 'arret')
    noeuds = {
        'eteint': [('WI-FI', 'Éteint', '', K['eteint']), ('MAC', '192.168.1.10', 'port 5004', K['eteint']),
                   ('SESSION', 'Arrêtée', '', K['eteint'])],
        'recherche': [('WI-FI', 'Recherche…', '', K['attente']), ('MAC', '192.168.1.10', 'port 5004', K['eteint']),
                      ('SESSION', 'Arrêtée', '', K['eteint'])],
        'connecte': [('WI-FI', 'Studio-DS', '192.168.1.42', K['ok']),
                     ('MAC', '192.168.1.10', 'Session 1', K['ok']), ('SESSION', 'Ouverte', '2,3 ms', K['ok'])],
    }[etat]
    x = 4
    for i, (cap, val, sous, col) in enumerate(noeuds):
        w = (74, 92, 68)[i]
        inner = tx(6, 11, 'c', K['legende'], cap) + rect(w - 11, 6, 5, 5, col, 2)
        inner += tx(6, 23, 't', K['texte'] if col != K['eteint'] or i == 1 else K['second'], val)
        if sous:
            inner += tx(6, 33, 'p', K['legende'], sous)
        s += panneau(x, 22, w, 37, inner, fond=K['facade'], relief=K['case'],
                     extra=contour(mel(K['facade'], col, 6)) if col != K['eteint'] else '')
        if i < 2:
            s += rect(x + w, 40, 7, 1, K['ok'] if co else K['creux'])
        x += w + 7
    cartes = [('HORLOGE', 'Interne · 118 BPM', 'envoyée au Mac', K['ok']),
              ('MIDI', '1 reçu · 0 envoyé' if co else '0 reçu · 0 envoyé', 'horloge 0',
               K['ok'] if co else K['eteint'])]
    for i, (cap, val, sous, col) in enumerate(cartes):
        inner = tx(6, 11, 'c', K['legende'], cap) + rect(111, 6, 5, 5, col, 2)
        inner += tx(6, 22, 't', K['texte'], val) + tx(6, 32, 'p', K['legende'], sous)
        s += panneau(4 + i * 126, 62, 122, 36, inner, fond=K['facade'], relief=K['case'])
    if co:
        s += boite(6, 101, 28, 11, tx_c(0, 9, 28, 'c', K['bleu'], 'REÇU'), mel(K['case'], K['bleu'], 5), 2)
        s += ligne(38, 110, [sp('p', K['texte'], 'C3'), sp('p', K['legende'], '· vél. 90 · canal 1', 3)])
    else:
        s += tx(6, 110, 'p', K['eteint'], 'Aucun message MIDI')
    p = tx(6, 11, 'c', K['legende'], 'PROCESSEUR')
    p += ligne(242, 12, [sp('f', K['texte'], '62'), sp('p', K['second'], '%', 2)], W=248, droite=True)
    x = 6
    barre = ''
    for part, col in ((50, K['ok']), (10, K['bleu']), (2, K['lilas'])):
        l = round(part * 236 / 100)
        barre += rect(x, 19, l, 6, col)
        x += l
    p += barre + rect(x, 19, 242 - x, 6, K['case'])
    leg = ''
    for k, (nom, v, col) in enumerate((('son', '50', K['ok']), ('écran', '10', K['bleu']),
                                        ('réseau', '2', K['lilas']), ('libre', '38', K['case']))):
        xx = 6 + k * 60
        leg += rect(xx, 33, 5, 5, col, 1) + ligne(xx + 8, 39, [sp('p', K['second'], nom), sp('p', K['texte'], v, 3)])
    p += leg + tx(6, 53, 'p', K['legende'], 'Décrochages 0 · 12 voix permises sur 12')
    s += panneau(4, 115, 248, 60, p, fond=K['facade'], relief=K['case'])
    s += pied(1, 12, [COUL[0]], 6, 6, message=message) if co else pied(message=message)
    return s


def bas_reglages_lecture():
    a = K['accent']
    s = rail_sections('Lecture')
    s += entete(31, [sp('c', K['texte'], 'HORLOGE')])
    s += rack(4, 35, 248, [cel('Tempo', '118', 'BPM', ('bar', 78 / 200)), cel('Swing', 'Non', j=('bar', 0)),
                           cel('Horloge', 'Interne', j=('seg', 2, 0)),
                           cel('Envoi', 'Oui', j=('seg', 2, 1))], a, focus=0)
    s += entete(78, [sp('c', K['texte'], 'ÉCHO ET SORTIE')])
    s += rack(4, 82, 248, [cel('Écho', '3/16', j=('bar', 2 / 15)), cel('Retour', '50', j=('bar', 50 / 127)),
                           cel('Niveau', '70', j=('bar', 70 / 127)), cel('Volume', '100', j=('bar', 100 / 127))], a)
    s += entete(125, [sp('c', K['texte'], 'CASQUE ET SONS')])
    s += rack(4, 129, 124, [cel('Casque', 'Séparé', j=('seg', 3, 2)),
                            cel('Sons', 'Par piste', j=('seg', 2, 0), petit=True)], a)
    s += tx(134, 141, 'p', K['second'], 'G : synthé, D : batterie')
    s += tx(134, 153, 'p', K['legende'], '12 voix, un son par piste')
    s += barre_onglets('Réglages')
    return s


def bas_reglages_pistes():
    """Les cinq pistes, batterie comprise : canal, sortie, muet."""
    a = K['accent']
    s = rail_sections('Pistes')
    for x, lab in ((6, 'PISTE'), (76, 'CANAL'), (138, 'SORTIE'), (200, 'MUET')):
        s += tx(x, 31, 'c', K['legende'], lab)
    for t in range(5):
        y = 35 + t * 25
        canal = 10 if t == 4 else t + 1
        inner = rect(6, 9, 6, 6, COUL[t], 3) + tx(16, 15, 't', K['texte'], PISTES[t])
        cols = [(str(canal), ('bar', (canal - 1) / 15)), ('Les 2', ('seg', 3, 2)), ('Non', ('seg', 2, 0))]
        for k, (v, j) in enumerate(cols):
            cx = 66 + k * 62
            if k:
                inner += rect(cx, 5, 1, 13, K['releve'])
            inner += tx(cx + 6, 14, 'f', K['texte'], v) + jauge(cx + 6, 18, 50, j, a)
        s += panneau(4, y, 248, 23, inner)
    s += barre_onglets('Réglages')
    return s


def bas_reglages_midi():
    a = K['accent']
    s = rail_sections('MIDI')
    w = icone('wifi', 7, 9, K['ok'])
    w += ligne(27, 14, [sp('t', K['texte'], 'Wi-Fi'), sp('p', K['ok'], 'Connecté', 5)])
    w += tx(27, 26, 'p', K['legende'], 'Studio-DS · DS 192.168.1.42')
    s += panneau(4, 23, 184, 32, w)
    s += bouton(192, 23, 60, 32, 'Réseaux', style='second')
    s += entete(67, [sp('c', K['texte'], 'SESSION DU MAC')])
    s += rack(4, 71, 248, [cel('Adresse', '192', j=('bar', 192 / 255)), cel('', '168', j=('bar', 168 / 255)),
                           cel('', '1', j=('bar', 1 / 255)), cel('', '10', j=('bar', 10 / 255)),
                           cel('Port', '5004', j=('bar', (5004 - 1024) / 64510))], a, largeurs=[48, 48, 48, 48, 56],
              separateurs=False, centre=True)
    for k in range(3):
        s += tx_c(4 + 48 * (k + 1) - 3, 95, 6, 'f', K['legende'], '.')
    s += tx_c(4 + 192 - 3, 95, 6, 'f', K['legende'], ':')
    s += bouton(4, 105, 160, 22, 'Fermer la session', ic='midi', style='second')
    s += panneau(168, 105, 84, 22, tx(6, 15, 'p', K['texte'], 'Wi-Fi fixe') + interrupteur(60, 6, False, a))
    s += rect(6, 136, 5, 5, K['ok'], 2)
    s += ligne(15, 141, [sp('p', K['texte'], 'Session ouverte'), sp('p', K['second'], '· 2,3 ms', 3)])
    s += tx(15, 153, 'p', K['legende'], 'Envoyés 0 · reçus 0 · trames 0 · file 0')
    s += barre_onglets('Réglages')
    return s


def bas_reglages_projet():
    s = rail_sections('Projet')
    s += ligne(6, 31, [sp('c', K['legende'], 'EN COURS'), sp('p', K['legende'], '· 38 projets sur la carte', 4)])
    s += tx(6, 46, 'ti', K['texte'], 'Final')
    s += bouton(190, 27, 62, 18, 'Renommer', style='second')
    noms = ['Essai 33', 'Essai 34', 'Essai 35', 'Essai 36', 'Final']
    li = ''
    for r, nom in enumerate(noms):
        y = 2 + r * 14
        choisi = nom == 'Final'
        if choisi:
            li += rect(2, y, 210, 13, mel(K['case'], K['accent'], 4), 3)
        elif r:
            li += rect(8, y - 1, 200, 1, K['case'])
        li += tx(8, y + 10, 't', K['texte'], nom)
        if choisi:
            li += rect(154, y + 4, 5, 5, K['accent'], 2) + tx(162, y + 10, 'c', K['accent'], 'EN COURS')
    li += rect(216, 4, 2, 66, K['case'], 1) + rect(216, 52, 2, 18, K['second'], 1)
    s += panneau(4, 50, 222, 74, li)
    s += bouton(230, 50, 22, 36, ic='haut', style='second', label='Monter dans la liste')
    s += bouton(230, 88, 22, 36, ic='bas', style='second', label='Descendre dans la liste')
    for i, (nom, st) in enumerate([('Enregistrer', 'primaire'), ('Copie…', 'second'), ('Ouvrir', 'second'),
                                   ('Nouveau', 'second'), ('Démo', 'second'), ('Supprimer', 'danger')]):
        s += bouton([4, 87, 170][i % 3], 128 if i < 3 else 145, [81, 81, 82][i % 3], 15, nom, style=st)
    s += barre_onglets('Réglages')
    return s


CHOIX_COULEUR = [('rose', 'Rose', 'par défaut'), ('lilas', 'Lilas', 'Mélodie en rose'),
                 ('menthe', 'Menthe', 'Arpège en lilas'), ('citron', 'Citron', 'le plus lumineux')]


def couleurs_de(nom):
    """L'accent et les cinq pistes d'une palette, sans la mettre en place."""
    _f, accent, accords, basse, arpege, melodie, batterie, _a = PALETTES[nom]
    return TEINTES[accent], [TEINTES[c] for c in (accords, basse, arpege, melodie, batterie)]


def carte_couleur(x, y, nom, titre_, note, choisi, focus):
    acc, pistes = couleurs_de(nom)
    logo = ''
    for r in range(4):
        for c in range(4):
            logo += rect(2 + c * 7, 2 + r * 7, 5, 5, acc if (r == 0 or c in (1, 2)) else K['case'], 1)
    inner = boite(7, 7, 30, 30, logo, K['ecran'], 4)
    inner += tx(44, 17, 'f', K['texte'], titre_)
    for k, col in enumerate(pistes):
        inner += rect(44 + k * 8, 22, 5, 5, col, 2)
    inner += tx(44, 38, 'p', K['second'] if choisi else K['legende'], note)
    inner += boite(108, 7, 9, 9, rect(2, 2, 5, 5, acc, 2) if choisi else '', K['ecran'], 4,
                   contour(acc if choisi else K['creux']))
    if focus:
        ext = contour(K['blanc'])
    else:
        ext = contour(mel(K['panneau'], acc, 8)) if choisi else ''
    fond = mel(K['panneau'], acc, 3) if choisi else K['panneau']
    return bouton_libre(x, y, 123, 44, panneau(0, 0, 123, 44, inner, fond=fond, extra=ext),
                        label=f'Couleur {titre_}', courant=choisi)


def bas_reglages_ecran(choix='rose', focus='rose'):
    s = rail_sections('Écran')
    s += entete(31, [sp('c', K['texte'], "COULEUR D'ACCENT")])
    for i, (nom, titre_, note) in enumerate(CHOIX_COULEUR):
        s += carte_couleur(4 + (i % 2) * 125, 35 + (i // 2) * 48, nom, titre_, note, nom == choix, nom == focus)
    s += tx(6, 141, 'p', K['second'], "Pour l'interface et la piste Accords.")
    s += tx(6, 153, 'p', K['legende'], 'Gardée sur la carte, pour tous les projets.')
    s += barre_onglets('Réglages')
    return s


TOUCHES = M.TOUCHES


def bas_clavier():
    s = bouton(4, 2, 60, 18, 'Annuler', style='fantome')
    s += tx_c(66, 15, 120, 'f', K['texte'], 'Nouvelle copie')
    s += bouton(192, 2, 60, 18, 'Valider', style='primaire')
    champ = ligne(8, 21, [sp('ti', K['texte'], 'Mon morceau'),
                          sp('p', K['accent'], '', 1, f'; display: inline-block; width: {2 * S}px; '
                             f'height: {18 * S}px; background: {K["accent"]}; position: relative; top: {3 * S}px')])
    champ += tx_d(242, 26, 'p', K['legende'], '12 restants', W=248)
    s += panneau(4, 23, 248, 31, champ, extra=contour(mel(K['panneau'], K['accent'], 8)))
    for r, rang in enumerate(TOUCHES):
        col = 0
        for t, u in rang:
            x, y, w = 3 + col * 25, 58 + r * 25, u * 25 - 2
            col += u
            speciale = t in ('MAJ', 'EFF', 'COUCHE')
            focus = t == 'u'
            fond = K['case'] if speciale else K['releve']
            if focus:
                fond = gris(7)
            ombres = [f'inset 0 {S}px 0 {gris(6) if speciale else gris(8)}', f'inset 0 -{2 * S}px 0 {K["panneau"]}']
            if focus:
                ombres.append(f'inset 0 0 0 {S}px {K["blanc"]}')
            if t == 'EFF':
                contenu, aria = svg('effacer'), ' aria-label="Effacer"'
            elif t == 'MAJ':
                contenu, aria = svg('haut'), ' aria-label="Majuscule"'
            elif t == 'COUCHE':
                contenu, aria = f'<span style="{spol("p")}">123 éô</span>', ''
            elif t == ' ':
                contenu, aria = f'<span style="{spol("p")}; color: {K["legende"]}">espace</span>', ''
            else:
                contenu, aria = esc(t), ''
            s += (f'<button type="button"{aria} style="{pos(x, y, w, 23)}; box-sizing: border-box; margin: 0; '
                  f'padding: 0 0 {2 * S}px; border: 0; border-radius: {3 * S}px; background: {fond}; '
                  f'color: {K["second"] if speciale else K["texte"]}; box-shadow: {", ".join(ombres)}; '
                  f'display: flex; align-items: center; justify-content: center; font-family: inherit; '
                  f'{spol("t")}">{contenu}</button>')
    s += barre_onglets('Réglages')
    return s


def bas_wifi():
    s = bouton(4, 2, 18, 18, ic='gauche', style='fantome', label='Retour')
    s += ligne(25, 15, [sp('f', K['texte'], 'Wi-Fi'), sp('p', K['attente'], 'Recherche…', 6)])
    s += bouton(146, 2, 48, 18, 'Couper', style='fantome')
    s += bouton(196, 2, 56, 18, 'Chercher', style='second')
    wfc = tx(8, 14, 't', K['texte'], 'Réglages Wi-Fi de la console') + tx_d(222, 14, 'p', K['legende'], 'WFC', W=248)
    wfc += icone('droite', 230, 3, K['legende'])
    s += bouton_libre(4, 23, 248, 20, panneau(0, 0, 248, 20, wfc), label='Réglages Wi-Fi de la console (WFC)')
    s += entete(56, [sp('c', K['texte'], 'RÉSEAUX TROUVÉS'), sp('p', K['legende'], '3', 5)])
    aps = [('Studio-DS', 'Ouvert', 4, 'OUVERT', True), ('Box-Maison', 'Mot de passe : le régler en WFC', 3, 'WPA2', False),
           ('Vieux-routeur', 'Réglé en WFC', 2, 'WEP', True)]
    for i, (ssid, detail, barres, secu, possible) in enumerate(aps):
        y = 60 + i * 31
        focus = i == 0
        inner = ''
        for b in range(4):
            inner += rect(9 + b * 4, 18 - b * 3, 3, 4 + b * 3, K['texte'] if b < barres else K['creux'], 1)
        inner += tx(32, 13, 't', K['texte'] if possible else K['legende'], ssid)
        inner += tx(32, 24, 'p', K['legende'], detail)
        badge_fond = mel(K['case'], K['ok'], 5) if secu == 'OUVERT' else K['case']
        badge_col = K['ok'] if secu == 'OUVERT' else (K['second'] if possible else K['legende'])
        bw = 42 if secu == 'OUVERT' else 28
        badge = tx_c(0, 9, bw, 'c', badge_col, secu)
        if secu != 'OUVERT':
            badge = icone('cadenas', 3, 0, badge_col, 10) + tx(14, 9, 'c', badge_col, secu)
            bw = 40 if secu == 'WPA2' else 35
        inner += boite(242 - bw, 9, bw, 11, badge, badge_fond, 2)
        s += bouton_libre(4, y, 248, 28, panneau(0, 0, 248, 28, inner, fond=K['releve'] if focus else None,
                                                  relief=gris(7) if focus else None,
                                                  extra=contour(K['blanc']) if focus else ''), label=ssid)
    s += barre_onglets('Réglages')
    return s


def ecran_reglages_lecture():
    return ecran(haut_connexion(), bas_reglages_lecture(), 'Réglages · Lecture')


def ecran_reglages_pistes():
    return ecran(haut_connexion(), bas_reglages_pistes(), 'Réglages · Pistes')


def ecran_reglages_midi():
    return ecran(haut_connexion('connecte'), bas_reglages_midi(), 'Réglages · MIDI (connecté)')


def ecran_reglages_projet():
    return ecran(haut_connexion(message='« Final » enregistré'), bas_reglages_projet(), 'Réglages · Projet')


def ecran_reglages_ecran():
    return ecran(haut_connexion(), bas_reglages_ecran(), 'Réglages · Écran (couleur)')


def ecran_clavier():
    return ecran(haut_connexion(), bas_clavier(), 'Clavier · Nouvelle copie')


def ecran_wifi():
    return ecran(haut_connexion('recherche'), bas_wifi(), 'Wi-Fi · Réseaux')


# ---------------------------------------------------------------------------
# Planche « Système » : teintes, polices, éléments

SYS_W, SYS_H = 552, 640


def systeme():
    s = tx(16, 34, 'ti', K['texte'], 'Système de la proposition')
    s += tx(16, 50, 'p', K['legende'], 'Teintes, polices et éléments, à l\'échelle 2 comme les écrans '
                                       '(1 pixel de la DS = 2 px). Teintes sur la grille 15 bits de la DS.')
    s += tx(16, 78, 'c', K['second'], 'TEINTES')
    neutres = [('ecran', 'écran'), ('facade', 'façade'), ('panneau', 'panneau'), ('case', 'case'),
               ('releve', 'relief'), ('creux', 'creux'), ('eteint', 'éteint'), ('legende', 'légende'),
               ('second', 'second'), ('texte', 'texte'), ('blanc', 'blanc')]
    for i, (k, nom) in enumerate(neutres):
        x = 16 + i * 48
        s += rect(x, 86, 44, 28, K[k], 4, contour(K['releve']) if i < 4 else '')
        s += tx(x, 126, 'p', K['texte'], nom) + tx(x, 137, 'p', K['legende'], K[k])
    roles = [('accent', 'accent'), ('accords', 'Accords'), ('basse', 'Basse'), ('arpege', 'Arpège'),
             ('melodie', 'Mélodie'), ('batterie', 'Batterie'), ('ok', 'lecture, ok'), ('attente', 'attente'),
             ('alerte', 'alerte')]
    for i, (k, nom) in enumerate(roles):
        x = 16 + i * 58
        s += rect(x, 148, 54, 22, K[k], 4)
        s += tx(x, 182, 'p', K['texte'], nom) + tx(x, 193, 'p', K['legende'], K[k])
    s += tx(16, 205, 'p', K['legende'], "L'accent se choisit dans Réglages › Écran : rose (par défaut), lilas, "
                                        'menthe ou citron ; la piste Accords le suit.')
    s += tx(16, 224, 'c', K['second'], 'POLICES')
    pol = [('c', 'ÉCHO ET SORTIE · PAS 1', 'Capitale 9 · SemiBold, espacée · la nouvelle'),
           ('p', 'Vélocité · sur Am · 5/12 voix', 'Petite 9 · Medium'),
           ('t', 'Pad chaud · Studio-DS', 'Texte 11 · Medium'),
           ('f', '100 · 3 pas · Fmaj9', 'Forte 12 · SemiBold'),
           ('ti', '118,0 · Mon morceau', 'Titre 16 · SemiBold'),
           ('g', 'Am · TakoTakt', 'Grande 24 · Bold')]
    yb = 242
    for f, ex, spec in pol:
        s += tx(16, yb, f, K['texte'], ex) + tx(300, yb, 'p', K['legende'], spec)
        yb += {'c': 18, 'p': 18, 't': 20, 'f': 24, 'ti': 34, 'g': 0}[f]
    s += tx(16, 368, 'c', K['second'], 'RÉGLAGES')
    a = K['accent']
    s += rack(16, 374, 248, [cel('Barre', '100', j=('bar', 0.79)), cel('Centrée', '+8c', j=('bip', 0.56)),
                             cel('Choix', 'Non', j=('seg', 4, 0)), cel('Inactif', actif=False)], a)
    s += rack(280, 374, 248, [cel('Choisi', '118', 'BPM', ('bar', 0.39)), cel('Unité', '3', 'pas', ('bar', 0.13)),
                              cel('Long', 'Par piste', j=('seg', 2, 0), petit=True), cel('Bord', '0', j=('bar', 0))],
              a, focus=0)
    s += tx(16, 415, 'p', K['legende'], 'Barre, centrée (bipolaire), choix court en segments, inactif')
    s += tx(280, 415, 'p', K['legende'], 'Au curseur : un contour blanc, comme partout')
    s += tx(16, 436, 'c', K['second'], 'PAS')
    s += boite(12, 444, 256, 22, grille_pas(0, a, {1: 3}, focus=5, joue=0, longueur=7, chance={1: 60}),
               extra='; overflow: hidden')
    for k, lab in enumerate(['joué', 'allumé', 'durée', '', 'éteint', 'curseur', '', 'hors']):
        if lab:
            s += tx_c(12 + X8[k] - 4, 478, 37, 'p', K['legende'], lab)
    s += tx(280, 436, 'c', K['second'], 'PISTES ET SECTIONS')
    s += boite(276, 440, 256, 22, rail_pistes(2, '10000', '00010', '01000'))
    s += boite(276, 462, 256, 22, rail_sections('MIDI'))
    s += tx(280, 492, 'p', K['legende'], 'Accords sonne, Basse attend la mesure, Mélodie est coupée')
    s += tx(16, 498, 'c', K['second'], 'BOUTONS')
    s += bouton(16, 504, 70, 18, 'Enregistrer', style='primaire')
    s += bouton(90, 504, 60, 18, 'Copie…', style='second')
    s += bouton(154, 504, 60, 18, 'Annuler', style='fantome')
    s += bouton(218, 504, 70, 18, 'Supprimer', style='danger')
    s += bouton(292, 504, 22, 18, ic='corbeille', style='fantome', label='Effacer')
    s += bouton(318, 504, 22, 18, ic='rond', style='allume', label='Apprendre')
    s += bouton(344, 504, 22, 18, ic='plus', style='second', label='Insérer', focus=True)
    s += boite(372, 508, 24, 10, interrupteur(0, 0, True, a)) + boite(400, 508, 24, 10, interrupteur(0, 0, False, a))
    s += tx(16, 536, 'p', K['legende'], 'Primaire (une par écran), second, fantôme, danger, icône, allumé, au curseur, interrupteur')
    s += tx(16, 560, 'c', K['second'], 'BARRES')

    def morceau(x, y, h, y_ecran, inner, fond):
        return boite(x, y, 256, h, div(f'position: absolute; left: 0; top: -{y_ecran * S}px; width: 512px; '
                                       f'height: 384px', inner), fond, extra='; overflow: hidden')
    s += morceau(12, 566, 18, 0, barre_etat(lecture=True, position='2.4.4', temps=4), K['ecran'])
    s += morceau(276, 566, 14, 178, pied(5, 12, [COUL[0]] * 3 + [COUL[3], COUL[2]], 26, 25), K['ecran'])
    s += morceau(12, 590, 30, 162, barre_onglets('Pas', lecture=True), K['facade'])
    s += morceau(276, 590, 14, 178, pied(message='« Final » enregistré'), K['ecran'])
    s += tx(16, 632, 'p', K['legende'], 'Barre d\'état et pied de l\'afficheur ; barre d\'onglets en lecture ; '
                                        'un message dans le pied')
    return (f'<main aria-label="Système" style="position: relative; width: {SYS_W * S}px; height: {SYS_H * S}px; '
            f'background: {K["facade"]}; font-family: Inter, system-ui, sans-serif; overflow: hidden">{s}</main>')


# Planche « Couleurs » : l'écran Pas dans chaque palette, côte à côte

VARIANTES = [('rose', 'Rose', 'par défaut ; garde les autres pistes de TakoTakt'),
             ('lilas', 'Lilas', 'calme ; la Mélodie passe en rose'),
             ('menthe', 'Menthe', 'fraîche ; près du vert de la lecture'),
             ('citron', 'Citron', "lumineuse ; tire vers l'ancien ambre")]
VAR_W, VAR_H = 4 * 256 + 3 * 24 + 2 * 16, 390 + 66


def variantes():
    s = ''
    for i, (nom, titre_, note) in enumerate(VARIANTES):
        appliquer(nom)
        if i == 0:
            s += ligne(16, 22, [sp('c', K['second'], 'AU CHOIX DANS RÉGLAGES › ÉCRAN'),
                                sp('p', K['legende'], "l'écran Pas dans chaque palette", 6)])
        x = 16 + i * (256 + 24)
        s += ligne(x, 42, [sp('f', K['texte'], titre_), sp('p', K['legende'], note, 6)])
        s += rect(x, 48, 54, 6, K['accent'], 2)
        for k, c in enumerate(COUL[1:]):
            s += rect(x + 60 + k * 14, 48, 10, 6, c, 2)
        s += div(f'{pos(x, 60)}; width: 512px; height: 780px', ecran_pas())
    appliquer(PALETTE)
    return (f'<main aria-label="Couleurs" style="position: relative; width: {VAR_W * S}px; height: {VAR_H * S}px; '
            f'background: {K["facade"]}; font-family: Inter, system-ui, sans-serif; overflow: hidden">{s}</main>')


# Les écrans, dans l'ordre des maquettes de l'interface actuelle
RANGS = [
    ('Proposition : jouer', [
        ('Proposition-Accueil', 'Accueil', ecran_accueil),
        ('Proposition-Pas', 'Pas · en lecture', ecran_pas),
        ('Proposition-Accords', 'Accords', ecran_accords),
        ('Proposition-Son', 'Son · Osc', ecran_son),
        ('Proposition-Son-Plus', 'Son · Plus (Arpège)', ecran_son_plus),
        ('Proposition-Batterie-Pas', 'Batterie · Pas · en lecture', ecran_batterie_pas),
        ('Proposition-Batterie-Coupures', 'Batterie · coupures', ecran_batterie_coupures),
        ('Proposition-Batterie-Son', 'Batterie · Son (table de mixage)', ecran_batterie_son),
    ]),
    ('Proposition : réglages', [
        ('Proposition-Reglages-Lecture', 'Réglages · Lecture', ecran_reglages_lecture),
        ('Proposition-Reglages-Pistes', 'Réglages · Pistes', ecran_reglages_pistes),
        ('Proposition-Reglages-MIDI', 'Réglages · MIDI (connecté)', ecran_reglages_midi),
        ('Proposition-Reglages-Projet', 'Réglages · Projet', ecran_reglages_projet),
        ('Proposition-Reglages-Ecran', 'Réglages · Écran (couleur)', ecran_reglages_ecran),
        ('Proposition-Clavier', 'Clavier · Nouvelle copie', ecran_clavier),
        ('Proposition-Wifi', 'Wi-Fi · Réseaux', ecran_wifi),
    ]),
]

PRINCIPES = (
    "Principes de la proposition\n"
    "• En haut, un afficheur : fond plus noir, barre d'état d'une ligne, pied de 14 px (voix, niveaux, messages). "
    "24 px de plus pour ce qu'on regarde.\n"
    "• En bas, une façade : réglages en panneaux à colonnes, titre de groupe en capitales (le pas, la piste, le fût), "
    "valeur forte, jauge fine. Au curseur : un contour blanc, partout.\n"
    "• Les pas : quatre par temps, groupés ; la durée se dessine, la tête de lecture est une barre blanche.\n"
    "• Coupures (pistes et fûts) : le nom barré de rouge ; en attente de la mesure suivante, un cadre citron.\n"
    "• Les accords : quatre mesures autour de la tête, aux noms entiers ; la boucle entière en miniature.\n"
    "• Son : quatre panneaux, celui du groupe choisi éclairé.\n"
    "• Batterie : une boîte à rythmes. Pas : les trois fûts sur 16 pas à la fois (hauteur : vélocité ; "
    "en contour : chance < 100 %), la vélocité du fût choisi sur l'afficheur. Son : une table de mixage "
    "(son, volume, écho, couper), puis le timbre du fût. Canal et sortie : Réglages › Pistes.\n"
    "• Couleurs : fonds encre (gris à peine bleutés), accent rose par défaut pour l'interface, les accords et "
    "les Réglages, au choix dans Réglages › Écran (rose, lilas, menthe, citron) ; la couleur de la piste pour ce "
    "qui la règle ; vert, citron et rouge pour l'état (lecture, attente, alerte). Plus d'orange.\n"
    "• Faisable sur la DS : teintes 15 bits, Inter en bitmap (une police de plus : capitales 9 SemiBold), "
    "arrondis de 8 au plus, ni dégradé ni transparence. Le coût du dessin reste à mesurer (make MESURE=2).")
