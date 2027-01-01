# TakoTakt Atelier (la version Mac) : ce que toutes les maquettes partagent.
# Les teintes, les éléments (module, cellule, jauge, bouton), les courbes
# calculées (ondes, filtres, enveloppes : les lois du moteur de la DS) et le
# cadre de la fenêtre (barre, pistes, macros, clavier).
#
# Le style reprend celui de la DS et l'agrandit :
# - un module est une petite DS : un écran noir en haut, où l'on regarde (et
#   attrape) la courbe, sa façade dessous, où l'on règle ; une charnière entre
#   les deux ;
# - une cellule de réglage dit son nom, sa valeur dans sa vraie unité, et sa
#   jauge ; la bande citron au-dessus dit ce qui la fait bouger ;
# - la couleur de la piste dessine le son, le citron ce qui le module, le blanc
#   ce qu'on tient, le vert la lecture, le rouge ce qui est coupé ; le rose est
#   l'accent de l'app, comme sur la DS.
#
# Se lance par maquettes_mac.py.

import html
import json
import math
import os
import random
import subprocess

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, 'build', 'maquettes-mac')

W, H = 1440, 900
FINE = '\u202f'     # espace fine insécable
POLICE = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
          'family=Inter:opsz,wght@14..32,400..800&amp;display=swap">')

# Les fonds : l'encre de la DS, sur 24 bits au lieu de 15
K = dict(
    nuit='#050509', ecran='#0A0A11', facade='#12121A', panneau='#1A1A24', releve='#252531', survol='#30303E',
    filet='#2B2B38', bord='#363645', creux='#3D3D4C', eteint='#56566A', discret='#83839A', legende='#A3A3B6',
    second='#C6C6D4', texte='#ECECF4', blanc='#FCFCFF', ivoire='#ECECF3', ivoire_ombre='#BCBCCB',
    rose='#F773AD', bleu='#7BA5F7', vert='#4AC68C', violet='#C694EF', cyan='#52CED6',
    citron='#EFE75A', rouge='#F75A52', menthe='#5AE7B5', lilas='#AD7BFF',
)
PISTES = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie']
COUL = [K['rose'], K['bleu'], K['vert'], K['violet'], K['cyan']]


def esc(t):
    return html.escape(str(t), quote=True)


def hexa(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mel(a, b, t):
    """De la teinte a vers b, t de 0 à 1."""
    return '#%02X%02X%02X' % tuple(round(x + (y - x) * t) for x, y in zip(hexa(a), hexa(b)))


def nb(x, d=0):
    """Un nombre à la française."""
    s = f'{x:.{d}f}'.replace('.', ',').replace('-', '−')
    return s


def f1(x):
    """Une coordonnée : une décimale, sans zéro inutile."""
    s = f'{x:.1f}'
    return s[:-2] if s.endswith('.0') else s


# --- Le son : les lois du moteur de la DS (synthe.c) -------------------------

def coupure_hz(p):
    return 440 * 2 ** ((20 + p * 112 / 127 - 69) / 12)


def duree_ms(p):
    return 10000 ** (p / 127)


def lfo_hz(p):
    return .05 * 400 ** (p / 127)


def reso_k(p):
    return 2 - p * 1.92 / 127


def harmo(onde, n=48, pos=.0, largeur=.5, f0=220.):
    """Les harmoniques d'une onde : [(amplitude, phase)], x = Σ a·sin(2πkφ + p)."""
    h = []
    for k in range(1, n + 1):
        a, p = 0., 0.
        if onde == 'sinus':
            a = 1. if k == 1 else 0.
        elif onde == 'scie':
            a = 2 / (math.pi * k) * (1 if k % 2 else -1)
        elif onde == 'tri':
            a = (8 / (math.pi * k) ** 2) * (1 if k % 4 == 1 else -1) if k % 2 else 0.
        elif onde == 'carre':
            a = 4 / (math.pi * k) * math.sin(math.pi * k * largeur)
            p = math.pi / 2 - math.pi * k * largeur
        elif onde == 'voyelle':
            # Les formants de A, O, É, I, OU, mêlés d'une voyelle à la suivante
            V = [((730, 1.), (1090, .5), (2440, .16)), ((570, 1.), (840, .42), (2410, .06)),
                 ((390, 1.), (1990, .36), (2550, .24)), ((270, 1.), (2290, .3), (3010, .26)),
                 ((300, 1.), (870, .2), (2240, .05))]
            i = min(int(pos * 4), 3)
            t = pos * 4 - i
            for (fa, ga), (fb, gb) in zip(V[i], V[i + 1]):
                fc, g = fa + (fb - fa) * t, ga + (gb - ga) * t
                a += g / (1 + ((k * f0 - fc) / (60 + fc * .07)) ** 2)
            p = .6 * k
        elif onde == 'verre':
            a = math.exp(-((k - 1 - pos * 9) / 1.6) ** 2) + .55 / k * (k % 3 == 1)
            p = k * k * .7
        h.append((a, p))
    return h


def valeur(h, phi):
    return sum(a * math.sin(2 * math.pi * (k + 1) * phi + p) for k, (a, p) in enumerate(h) if a)


def onde(h, n, cycles=1., phase=0., norme=True):
    y = [valeur(h, phase + cycles * i / (n - 1)) for i in range(n)]
    if norme:
        m = max(abs(v) for v in y) or 1
        y = [v / m for v in y]
    return y


def reponse(f, sorte, fc, k=1.414, ordre=1):
    """La réponse complexe d'un filtre d'état (celui de la DS), en cascade."""
    s = 1j * f / fc
    d = 1 + k * s + s * s
    r = {'bas': 1 / d, 'haut': s * s / d, 'bande': k * s / d, 'coupe': (1 + s * s) / d}[sorte]
    return r ** ordre


def formant(f, pos):
    """Un filtre à formants : trois passe-bandes en parallèle, d'une voyelle à l'autre."""
    A, B = ((730, 1.), (1090, .7), (2440, .35)), ((390, 1.), (1990, .6), (2550, .45))
    r = 0
    for (fa, ga), (fb, gb) in zip(A, B):
        fc, g = fa * (fb / fa) ** pos, ga + (gb - ga) * pos
        r += g * reponse(f, 'bande', fc, .16)
    return r


def db(x):
    return 20 * math.log10(max(abs(x), 1e-6))


def adsr(t, att, dec, mai, rel, tenue, palier=0.):
    """Attaque droite, déclin et relâche exponentiels (−60 dB à la durée réglée)."""
    if t < 0:
        return 0.
    def montee(u):
        if u < att:
            return u / max(att, .01)
        if u < att + palier:
            return 1.
        return mai + (1 - mai) * 10 ** (-3 * (u - att - palier) / max(dec, .01))
    if t < tenue:
        return montee(t)
    return montee(tenue) * 10 ** (-3 * (t - tenue) / max(rel, .01))


# --- Les faits : la démo et les sons de la DS, tirés de son cœur --------------

_faits = None


def faits():
    """Compile maquettes_mac_faits.c avec le cœur de la DS et lit ce qu'il dit."""
    global _faits
    if _faits is None:
        os.makedirs(SORTIE, exist_ok=True)
        coeur = os.path.join(RACINE, 'source', 'coeur')
        prog = os.path.join(SORTIE, 'faits')
        srcs = [os.path.join(coeur, f) for f in ('synthe.c', 'rendu.itcm.arm.c', 'accords.c', 'projet.c',
                                                 'sequenceur.c', 'rtpmidi.c', 'batterie.arm.c', 'ensemble.c',
                                                 'envoi.c')]
        subprocess.run(['cc', '-std=gnu11', '-O2', '-w', '-DESSAI_HOTE', '-I' + coeur, '-o', prog,
                        os.path.join(RACINE, 'outils', 'maquettes_mac_faits.c'), *srcs, '-lm'], check=True)
        _faits = json.loads(subprocess.run([prog], check=True, capture_output=True, text=True).stdout)
    return _faits


# --- Le dessin ---------------------------------------------------------------

def chemin(pts, ferme=False):
    s = 'M' + ' '.join(f'{f1(x)} {f1(y)}' for x, y in pts)
    return s + ('Z' if ferme else '')


def trait(pts, c, e=2, o=None, plus=''):
    op = f' stroke-opacity="{o}"' if o is not None else ''
    return (f'<path d="{chemin(pts)}" fill="none" stroke="{c}" stroke-width="{e}" stroke-linejoin="round" '
            f'stroke-linecap="round"{op}{plus}></path>')


def aire(pts, y0, c, o=1.):
    p = [(pts[0][0], y0)] + list(pts) + [(pts[-1][0], y0)]
    op = f' fill-opacity="{o}"' if o != 1 else ''
    return f'<path d="{chemin(p, True)}" fill="{c}"{op}></path>'


def ligne(x1, y1, x2, y2, c, e=1, tirets=None):
    t = f' stroke-dasharray="{tirets}"' if tirets else ''
    return (f'<line x1="{f1(x1)}" y1="{f1(y1)}" x2="{f1(x2)}" y2="{f1(y2)}" stroke="{c}" stroke-width="{e}"{t}>'
            '</line>')


def rec(x, y, w, h, c, r=0, o=None, contour=None):
    a = f' rx="{r}"' if r else ''
    b = f' fill-opacity="{o}"' if o is not None else ''
    d = f' stroke="{contour}"' if contour else ''
    return f'<rect x="{f1(x)}" y="{f1(y)}" width="{f1(w)}" height="{f1(h)}" fill="{c}"{a}{b}{d}></rect>'


def rond(x, y, r, c, contour=None, e=1.5):
    d = f' stroke="{contour}" stroke-width="{e}"' if contour else ''
    return f'<circle cx="{f1(x)}" cy="{f1(y)}" r="{f1(r)}" fill="{c}"{d}></circle>'


def mot(x, y, t, c, taille=11, g=500, ancre='start', esp=None):
    e = f' letter-spacing="{esp}"' if esp else ''
    a = f' text-anchor="{ancre}"' if ancre != 'start' else ''
    return (f'<text x="{f1(x)}" y="{f1(y)}" fill="{c}" font-size="{taille}" font-weight="{g}"{a}{e}>{esc(t)}</text>')


def svg(w, h, dedans, style='', titre=None):
    r = f'role="img" aria-label="{esc(titre)}"' if titre else 'aria-hidden="true"'
    return (f'<svg width="{f1(w)}" height="{f1(h)}" viewBox="0 0 {f1(w)} {f1(h)}" {r} '
            f'style="display: block; flex: none{"; " + style if style else ""}">{dedans}</svg>')


# Les icônes : 16 × 16, au trait de 1,6
ICONES = {
    'lecture': '<path d="M4.5 2.6v10.8L13 8z" fill="currentColor" stroke="none"></path>',
    'arret': '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none"></rect>',
    'rec': '<circle cx="8" cy="8" r="4.5" fill="currentColor" stroke="none"></circle>',
    'gauche': '<path d="M10 3.5 5.5 8l4.5 4.5"></path>',
    'droite': '<path d="M6 3.5 10.500 8 6 12.500"></path>',
    'bas': '<path d="M4 6.250 8 10.250l4-4"></path>',
    'plus': '<path d="M8 3.500v9M3.500 8h9"></path>',
    'croix': '<path d="M4.500 4.500l7 7M11.500 4.500l-7 7"></path>',
    'annuler': '<path d="M5.500 3 2.800 5.800l2.700 2.700M3 5.800h6.200a3.600 3.600 0 0 1 0 7.200H6.500"></path>',
    'refaire': '<path d="M10.500 3l2.700 2.800-2.700 2.700M13 5.800H6.800a3.600 3.600 0 0 0 0 7.200h2.700"></path>',
    'de': '<rect x="2.500" y="2.500" width="11" height="11" rx="2.500"></rect>'
          '<circle cx="5.700" cy="5.700" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="10.300" cy="10.300" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="10.300" cy="5.700" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="5.700" cy="10.300" r="1" fill="currentColor" stroke="none"></circle>',
    'garder': '<path d="M8 2.500v7M5 6.800 8 9.800l3-3M2.800 10.500v2.700h10.400v-2.700"></path>',
    'sortir': '<path d="M8 9.500v-7M5 5.200 8 2.200l3 3M2.800 10.500v2.700h10.400v-2.700"></path>',
    'casque': '<path d="M2.800 10.500V8.200a5.200 5.200 0 0 1 10.400 0v2.300"></path>'
              '<rect x="2" y="9" width="3" height="4.500" rx="1.200" fill="currentColor" stroke="none"></rect>'
              '<rect x="11" y="9" width="3" height="4.500" rx="1.200" fill="currentColor" stroke="none"></rect>',
    'son': '<path d="M2.500 6.200v3.600h2.300L8 12.600V3.400L4.800 6.200z" fill="currentColor"></path>'
           '<path d="M10.500 5.800a3.200 3.200 0 0 1 0 4.400M12.300 4a5.700 5.700 0 0 1 0 8"></path>',
    'coupe': '<path d="M2.500 6.200v3.600h2.300L8 12.600V3.400L4.800 6.200z" fill="currentColor"></path>'
             '<path d="M10.700 6l3.600 4M14.300 6l-3.600 4"></path>',
    'chercher': '<circle cx="7" cy="7" r="4.200"></circle><path d="M10.200 10.200l3.300 3.300"></path>',
    'etoile': '<path d="M8 2.300l1.700 3.600 3.900.5-2.900 2.700.8 3.900L8 11.100 4.500 13l.8-3.900L2.400 6.400l3.900-.5z"></path>',
    'etoile_pleine': '<path d="M8 2.300l1.700 3.600 3.900.5-2.900 2.700.8 3.900L8 11.100 4.500 13l.8-3.900L2.400 6.400l3.900-.5z" '
                     'fill="currentColor"></path>',
    'poignee': '<circle cx="6" cy="4" r="1.100" fill="currentColor" stroke="none"></circle>'
               '<circle cx="10" cy="4" r="1.100" fill="currentColor" stroke="none"></circle>'
               '<circle cx="6" cy="8" r="1.100" fill="currentColor" stroke="none"></circle>'
               '<circle cx="10" cy="8" r="1.100" fill="currentColor" stroke="none"></circle>'
               '<circle cx="6" cy="12" r="1.100" fill="currentColor" stroke="none"></circle>'
               '<circle cx="10" cy="12" r="1.100" fill="currentColor" stroke="none"></circle>',
    'carte': '<path d="M4 2.500h5.500L13 6v7.500H4z"></path><path d="M6.500 2.700v2.500M8.700 2.700v2.500"></path>',
    'console': '<rect x="2.500" y="1.800" width="11" height="5.700" rx="1.400"></rect>'
               '<rect x="2.500" y="8.700" width="11" height="5.500" rx="1.400"></rect>'
               '<path d="M5.500 4.600h5M5.500 11.400h5" stroke-width="1.200"></path>',
    'dossier': '<path d="M2.300 4.200c0-.6.400-1 1-1h3l1.400 1.500h5c.600 0 1 .4 1 1v6.100c0 .6-.4 1-1 1H3.300c-.6 0-1-.4-1-1z">'
               '</path>',
    'cadenas': '<rect x="3.500" y="7" width="9" height="6.500" rx="1.500" fill="currentColor"></rect>'
               '<path d="M5.500 7V5.200a2.500 2.500 0 0 1 5 0V7"></path>',
    'coche': '<path d="M3.500 8.500l3 3 6-7"></path>',
    'curseurs': '<path d="M3 4.500h10M3 11.500h10"></path><circle cx="6" cy="4.500" r="1.700" fill="currentColor"></circle>'
                '<circle cx="10" cy="11.500" r="1.700" fill="currentColor"></circle>',
    'crayon': '<path d="M3 13l.7-3L10.500 3.200l2.300 2.300L6 12.300z"></path>',
    'aimant': '<path d="M4 2.500v5.700a4 4 0 0 0 8 0V2.500M4 5h2.600M9.400 5H12"></path>',
}


def icone(nom, c='currentColor', t=16, e=1.6):
    return (f'<svg width="{t}" height="{t}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="{e}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" '
            f'style="display: block; flex: none; color: {c}">{ICONES[nom]}</svg>')


# --- Les textes ---------------------------------------------------------------

def sp(t, taille=13, g=500, c=None, plus=''):
    return (f'<span style="font-size: {taille}px; font-weight: {g}; color: {c or K["texte"]}; white-space: nowrap'
            f'{"; " + plus if plus else ""}">{t}</span>')


def cap(t, c=None, taille=11):
    """Un titre de groupe, en petites capitales espacées, comme sur la DS."""
    return sp(t, taille, 650, c or K['legende'], 'letter-spacing: .07em; text-transform: uppercase')


# --- Les éléments ---------------------------------------------------------------

GRILLE = f'radial-gradient(circle at 1px 1px, {mel(K["ecran"], K["creux"], .42)} .8px, transparent 1px)'


def fond_ecran(rayon='11px 11px 3px 3px', plus=''):
    """Un écran : l'encre la plus noire et sa trame de pixels."""
    return (f'background: {GRILLE} 0 0 / 8px 8px, {K["ecran"]}; border-radius: {rayon}; '
            f'box-shadow: inset 0 0 0 1px {mel(K["ecran"], K["creux"], .45)}{"; " + plus if plus else ""}')


def fond_facade(rayon='3px 3px 11px 11px', plus=''):
    return (f'background: {K["panneau"]}; border-radius: {rayon}; '
            f'box-shadow: inset 0 1px 0 {K["filet"]}{"; " + plus if plus else ""}')


def charniere():
    b = f'<div style="width: 22px; height: 3px; border-radius: 2px; background: {K["bord"]}"></div>'
    return (f'<div style="height: 5px; display: flex; align-items: center; justify-content: space-between; '
            f'padding: 0 26px">{b}{b}</div>')


def voyant(c, allume=True, t=8):
    if allume:
        return f'<span style="width: {t}px; height: {t}px; border-radius: 50%; background: {c}; flex: none"></span>'
    return (f'<span style="width: {t}px; height: {t}px; border-radius: 50%; box-sizing: border-box; '
            f'border: 1.5px solid {K["eteint"]}; flex: none"></span>')


def titre_ecran(titre, droite='', c=None, allume=True, choix=True):
    """La ligne du haut d'un écran : le voyant qui allume le module, son nom, ce qu'il est."""
    coul = c or K['legende']
    d = ''
    if droite:
        d = (f'<button type="button" style="display: flex; align-items: center; gap: 4px; color: {K["second"]}">'
             f'{sp(droite, 12, 550, K["texte"] if allume else K["discret"])}'
             f'{icone("bas", K["legende"], 13) if choix else ""}</button>')
    return (f'<div style="position: absolute; left: 12px; right: 10px; top: 9px; height: 18px; display: flex; '
            f'align-items: center; justify-content: space-between; gap: 8px">'
            f'<button type="button" aria-label="{esc(titre)} : allumé ou éteint" style="display: flex; '
            f'align-items: center; gap: 7px">{voyant(coul if allume else K["eteint"], allume)}'
            f'{cap(titre, K["texte"] if allume else K["discret"])}</button>{d}</div>')


def module(titre, droite, dessin, facade, he, c, allume=True, tenu=False, style='', choix=True, rayons=True):
    """Un module, comme une petite DS : l'écran, la charnière, la façade."""
    cadre = f'; outline: 1.5px solid {mel(K["ecran"], c, .75)}; outline-offset: 0' if tenu else ''
    return (f'<section aria-label="{esc(titre)}" style="display: flex; flex-direction: column; min-width: 0'
            f'{"; " + style if style else ""}">'
            f'<div style="position: relative; height: {he}px; overflow: hidden; {fond_ecran()}{cadre}">'
            f'{dessin}{titre_ecran(titre, droite, c, allume, choix)}</div>{charniere()}'
            f'<div style="flex: 1; {fond_facade()}; padding: 5px 5px; display: flex; flex-direction: column; '
            f'justify-content: space-between; box-sizing: border-box">{facade}</div></section>')


def jauge(v=None, c=None, centre=None, mod=None, segs=None, tenu=False):
    """La jauge d'une cellule : de 0 à 1, ou depuis un centre ; des segments pour un choix ; la bande citron
    de ce qui module, avec le point où elle en est."""
    b = ''
    if segs:
        i, n = segs
        for k in range(n):
            b += (f'<span style="flex: 1; height: 3px; border-radius: 2px; '
                  f'background: {c if k == i else K["creux"]}"></span>')
        return f'<span style="display: flex; gap: 3px; height: 9px; align-items: flex-end">{b}</span>'
    if v is None:
        return '<span style="height: 9px"></span>'
    a, z = (0, v) if centre is None else (min(centre, v), max(centre, v))
    b += (f'<span style="position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 2px; '
          f'background: {K["creux"]}"></span>')
    if z > a:
        b += (f'<span style="position: absolute; left: {f1(a * 100)}%; width: {f1((z - a) * 100)}%; bottom: 0; '
              f'height: 3px; border-radius: 2px; background: {c}"></span>')
    b += (f'<span style="position: absolute; left: calc({f1(v * 100)}% - 1px); bottom: -1px; width: 2px; '
          f'height: 7px; border-radius: 1px; background: {K["blanc"]}"></span>')
    if mod:
        m0, m1, ici = mod
        b += (f'<span style="position: absolute; left: {f1(m0 * 100)}%; width: {f1((m1 - m0) * 100)}%; '
              f'bottom: 6px; height: 2px; border-radius: 1px; background: {mel(K["panneau"], K["citron"], .68)}">'
              f'</span><span style="position: absolute; left: calc({f1(ici * 100)}% - 2.5px); bottom: 4.5px; '
              f'width: 5px; height: 5px; border-radius: 50%; background: {K["citron"]}"></span>')
    return f'<span style="position: relative; display: block; height: 9px">{b}</span>'


def cel(leg, val, unite='', v=None, c=None, centre=None, mod=None, segs=None, tenu=False, eteint=False, flex=1,
        premiere=False, large=False):
    """Une cellule de réglage : la légende, la valeur et son unité, la jauge."""
    cadre = (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {K["blanc"]}; border-radius: 7px' if tenu
             else '')
    u = (f'<span style="font-size: 11px; line-height: 1; font-weight: 500; color: {K["legende"]}; '
         f'margin-left: 3px">{unite}</span>'
         if unite else '')
    cv = K['discret'] if eteint else K['texte']
    filet = '' if premiere or tenu else (f'<span style="position: absolute; left: 0; top: 11px; bottom: 11px; '
                                         f'width: 1px; background: {K["filet"]}"></span>')
    return (f'<button type="button" aria-label="{esc(leg)}" style="position: relative; flex: {flex} 1 0; '
            f'min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: 7px 9px 9px; '
            f'text-align: left{"; " + cadre if cadre else ""}">{filet}'
            f'<span style="font-size: 11px; line-height: 14px; font-weight: 500; white-space: nowrap; '
            f'color: {K["second"] if tenu else K["legende"]}">{leg}</span>'
            f'<span style="display: block; height: 19px; font-size: 15px; line-height: 19px; font-weight: 620; '
            f'white-space: nowrap; color: {cv}">{val}{u}</span>'
            f'{jauge(v, K["eteint"] if eteint else c, centre, mod, segs, tenu)}</button>')


def rang(*cels):
    return f'<div style="display: flex">{"".join(cels)}</div>'


def bouton(t, ic=None, c=None, plein=False, h=30, plus='', etiquette=None, grand=13):
    fond = c if plein else K['releve']
    encre = '#1B0A12' if plein else (c or K['texte'])
    i = icone(ic, 'currentColor', 15) if ic else ''
    a = f' aria-label="{esc(etiquette)}"' if etiquette else ''
    pad = '0 13px' if t else f'0 {(h - 15) // 2}px'
    return (f'<button type="button"{a} style="height: {h}px; padding: {pad}; border-radius: 8px; '
            f'background: {fond}; color: {encre}; display: flex; align-items: center; gap: 7px; flex: none; '
            f'font-size: {grand}px; font-weight: 600; white-space: nowrap'
            f'{"" if plein else "; box-shadow: inset 0 1px 0 " + K["bord"]}{"; " + plus if plus else ""}">'
            f'{i}{t}</button>')


def pastilles(noms, i, c, h=26, encre='#1B0A12'):
    """L'interrupteur en pastille de la DS (Compo | Live)."""
    b = ''
    for k, n in enumerate(noms):
        s = (f'background: {c}; color: {encre}' if k == i else f'color: {K["legende"]}')
        b += (f'<button type="button" aria-pressed="{"true" if k == i else "false"}" style="height: {h - 4}px; '
              f'padding: 0 11px; border-radius: {h}px; font-size: 11px; font-weight: 700; letter-spacing: .05em; '
              f'{s}">{n}</button>')
    return (f'<div style="display: flex; padding: 2px; border-radius: {h}px; flex: none; '
            f'box-shadow: inset 0 0 0 1.5px {K["creux"]}">{b}</div>')


def segments(noms, i, c, h=26):
    """Un choix parmi quelques-uns, dans un rail."""
    b = ''
    for k, n in enumerate(noms):
        s = (f'background: {mel(K["panneau"], c, .3)}; color: {K["blanc"]}' if k == i else f'color: {K["legende"]}')
        b += (f'<button type="button" aria-pressed="{"true" if k == i else "false"}" style="height: {h - 4}px; '
              f'padding: 0 10px; border-radius: 6px; font-size: 12px; font-weight: 600; white-space: nowrap; '
              f'{s}">{n}</button>')
    return (f'<div style="display: flex; gap: 2px; padding: 2px; border-radius: 8px; flex: none; '
            f'background: {K["ecran"]}">{b}</div>')


def leds(n, allumes, w=5, h=6, ecart=2, eteinte=None):
    """Une rangée de diodes : « allumes » donne la teinte de chacune (les premières)."""
    b = ''.join(f'<span style="width: {w}px; height: {h}px; border-radius: 1.5px; '
                f'background: {allumes[k] if k < len(allumes) else (eteinte or K["releve"])}"></span>'
                for k in range(n))
    return f'<span style="display: flex; gap: {ecart}px">{b}</span>'


def teintes_niveau(n, total):
    return [K['rouge'] if k >= total - 1 else K['citron'] if k >= total * .8 else K['vert'] for k in range(n)]


def logo(t=20):
    """Le T de TakoTakt : seize pads, ceux du T allumés."""
    b = ''
    for r in range(4):
        for c in range(4):
            on = r == 0 or c in (1, 2)
            b += rec(c * 5, r * 5, 4, 4, K['rose'] if on else K['creux'], 1.1)
    return (f'<svg width="{t}" height="{t}" viewBox="0 0 19 19" role="img" aria-label="TakoTakt" '
            f'style="display: block; flex: none">{b}</svg>')


# --- Le cadre de la fenêtre ------------------------------------------------------

def barre(position='3.1.2', joue=True, accord='Bm7', apres='D', dans='4 t.'):
    """La barre du haut : la ligne d'état de la DS, au large."""
    feux = ''.join(f'<span style="width: 12px; height: 12px; border-radius: 50%; background: {c}"></span>'
                   for c in ('#FF5F57', '#FEBC2E', '#28C840'))
    tete, reste = position.split('.', 1)
    voix = [K['rose']] * 4 + [K['bleu']] + [K['vert']] * 3 + [K['violet']]
    niveaux = ''.join(leds(14, teintes_niveau(n, 14), 4, 5) for n in (11, 10))
    return (
        f'<header style="height: 52px; flex: none; display: flex; align-items: center; background: {K["nuit"]}; '
        f'border-bottom: 1px solid {K["filet"]}; padding: 0 16px 0 20px; box-sizing: border-box">'
        f'<div style="flex: 1; display: flex; align-items: center; gap: 12px; min-width: 0">'
        f'<div style="display: flex; gap: 8px; margin-right: 8px" aria-hidden="true">{feux}</div>{logo(20)}'
        f'<button type="button" style="display: flex; align-items: center; gap: 6px">{sp("Démo", 15, 650)}'
        f'{icone("bas", K["legende"], 14)}</button>'
        f'<span style="display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; '
        f'border-radius: 6px; background: {K["releve"]}; color: {K["second"]}">{icone("console", K["second"], 13, 1.5)}'
        f'{sp("de la DS", 11, 600, K["second"])}</span>'
        f'<span style="display: flex; gap: 2px; margin-left: 4px">'
        f'<button type="button" aria-label="Annuler" style="padding: 6px">{icone("annuler", K["second"])}</button>'
        f'<button type="button" aria-label="Refaire" style="padding: 6px">{icone("refaire", K["eteint"])}</button>'
        f'</span></div>'
        f'<div style="display: flex; align-items: center; gap: 20px; flex: none">'
        f'<div style="display: flex; gap: 6px">'
        f'<button type="button" aria-label="Arrêter" style="width: 44px; height: 32px; border-radius: 8px; '
        f'display: flex; align-items: center; justify-content: center; '
        f'background: {K["vert"] if joue else K["releve"]}; color: {"#06170F" if joue else K["texte"]}">'
        f'{icone("arret" if joue else "lecture", "currentColor", 16)}</button>'
        f'<button type="button" aria-label="Capturer ce qu’on joue" style="width: 36px; height: 32px; '
        f'border-radius: 8px; display: flex; align-items: center; justify-content: center; '
        f'background: {K["releve"]}; color: {K["rouge"]}">{icone("rec", "currentColor", 14)}</button></div>'
        f'<span style="font-size: 22px; font-weight: 700; color: {K["blanc"]}; min-width: 62px; '
        f'letter-spacing: -.01em">{tete}<span style="font-weight: 500; color: {K["legende"]}">.{reste}</span></span>'
        f'<span style="display: flex; align-items: baseline; gap: 6px"><span style="font-size: 22px; '
        f'font-weight: 700; color: {K["blanc"]}; letter-spacing: -.01em">124,0</span>{sp("BPM", 11, 600, K["legende"])}'
        f'<span style="margin-left: 8px">{sp(f"swing 51{FINE}%", 12, 500, K["legende"])}</span></span>'
        f'<span style="display: flex; align-items: baseline; gap: 8px"><span style="font-size: 18px; '
        f'font-weight: 700; color: {K["rose"]}">{accord}</span>{sp("›", 13, 500, K["discret"])}'
        f'{sp(apres, 14, 600, K["second"])}{sp(f"dans {dans}", 12, 500, K["legende"])}</span></div>'
        f'<div style="flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 13px">'
        f'<span style="font-size: 11px; font-weight: 700; color: {K["second"]}; padding: 2px 7px; '
        f'border-radius: 5px; box-shadow: inset 0 0 0 1.5px {K["creux"]}">INT</span>'
        f'{sp(f"CPU 9{FINE}%", 12, 500, K["legende"])}'
        f'<span style="display: flex; align-items: center; gap: 7px">{leds(12, voix, 5, 8)}'
        f'<span style="font-size: 11px; font-weight: 600">9<span style="color: {K["legende"]}">/32</span></span></span>'
        f'<span style="display: flex; flex-direction: column; gap: 3px">{niveaux}</span>'
        f'{bouton("Exporter", "sortir", K["rose"], True, 30)}</div></header>')


def motif(p):
    """Les 16 pas d'une piste en miniature, la hauteur disant la vélocité."""
    d = faits()
    v = [0] * 16
    if p < 4:
        for x in d['pistes'][p]['pas']:
            if x['i'] < 16:
                v[x['i']] = x['vel']
    else:
        for f in d['batterie']:
            for i, vel, _ in f['pas']:
                if i < 16:
                    v[i] = max(v[i], vel)
    return v


SONS_PISTES = ['Flûte', 'Reese', 'Chœur', 'Caisse', 'Rond · Claire · 808']
PAGES_PISTES = ['Main.dc.html', 'Modulation.dc.html', 'Pas.dc.html', 'Effets.dc.html', 'Batterie.dc.html']


def carte_piste(p, choisie=False, tete=1, niveau=.6, muette=False):
    c = COUL[p]
    pas = ''
    for i, v in enumerate(motif(p)):
        h = 3 if not v else 5 + round(9 * v / 127)
        coul = K['blanc'] if i == tete and v else (mel(K['panneau'], c, .9 if choisie else .62) if v else K['creux'])
        pas += (f'<span style="width: 6px; height: {h}px; border-radius: 1.5px; background: {coul}; '
                f'margin-left: {3 if i and i % 4 == 0 else 0}px"></span>')
    fond = (f'background: {mel(K["panneau"], c, .22)}; box-shadow: inset 0 0 0 1.5px {mel(K["panneau"], c, .62)}'
            if choisie else f'background: {K["panneau"]}; box-shadow: inset 0 1px 0 {K["filet"]}')
    n = round(niveau * 14)
    vu = ''.join(f'<span style="width: 4px; height: 3px; border-radius: 1px; '
                 f'background: {teintes_niveau(14, 14)[13 - k] if 13 - k < n else K["releve"]}"></span>'
                 for k in range(14))
    ic = K['second'] if choisie else K['legende']
    return (
        f'<div style="display: flex; gap: 8px; padding: 12px 10px 12px 12px; border-radius: 10px; {fond}">'
        f'<a href="{PAGES_PISTES[p]}" style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; '
        f'text-decoration: none"><span style="display: flex; align-items: center; gap: 7px">{voyant(c)}'
        f'{sp(PISTES[p], 14, 620, K["blanc"] if choisie else K["texte"])}</span>'
        f'{sp(SONS_PISTES[p], 12, 500, K["second"] if choisie else K["legende"])}'
        f'<span style="display: flex; align-items: flex-end; gap: 1.5px; height: 14px; margin-top: 5px">{pas}'
        f'</span></a>'
        f'<span style="display: flex; flex-direction: column; justify-content: space-between; align-items: center">'
        f'<button type="button" aria-label="Couper {PISTES[p]}">{icone("son", ic, 15, 1.5)}</button>'
        f'<button type="button" aria-label="{PISTES[p]} en solo">{icone("casque", ic, 15, 1.5)}</button></span>'
        f'<span style="display: flex; flex-direction: column; gap: 1.5px; justify-content: center" '
        f'aria-hidden="true">{vu}</span></div>')


def crete(p=None):
    """La crête d'une piste jouée seule, ou celle de la démo entière, en dB."""
    d = faits()
    return db(max(d['onde']) * 33 / 32768) if p is None else d['seules'][p]['crete']


def en_db(v):
    return f'{nb(v, 1)}{FINE}dB'


def colonne(choisie=0, actif=None):
    """La colonne des pistes : les cinq de la DS, les deux retours et le général."""
    niv = [max(.05, min(1, (48 + q['ici']) / 48)) for q in faits()['seules']]
    cartes = ''.join(carte_piste(p, p == choisie and actif is None, niveau=niv[p]) for p in range(5))

    def retour(nom, quoi, n):
        return (f'<span style="display: flex; align-items: center; gap: 8px; height: 26px">'
                f'{sp(nom, 13, 600)}{sp(quoi, 12, 500, K["legende"])}'
                f'<span style="margin-left: auto">{leds(10, teintes_niveau(n, 10), 3, 6, 1.5, K["creux"] if actif == "mixage" else None)}'
                f'</span></span>')
    fond = (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {K["eteint"]}' if actif == 'mixage'
            else f'background: {K["panneau"]}; box-shadow: inset 0 1px 0 {K["filet"]}')
    ici = f'; background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {K["eteint"]}' if actif == 'importer' else ''
    return (
        f'<nav aria-label="Pistes" style="width: 212px; flex: none; display: flex; flex-direction: column; gap: 6px; '
        f'padding: 12px 0 0 12px; box-sizing: border-box">{cartes}'
        f'<a href="Mixage.dc.html" style="margin-top: 6px; padding: 7px 12px 8px; border-radius: 10px; '
        f'text-decoration: none; display: flex; flex-direction: column; {fond}">'
        f'{retour("Écho", "6/16", 5)}{retour("Réverbe", "Salle", 4)}'
        f'<span style="height: 1px; background: {K["filet"]}; margin: 4px 0"></span>'
        f'<span style="display: flex; align-items: center; gap: 8px; height: 28px">{sp("Mixage", 13, 600)}'
        f'{sp(en_db(crete()), 12, 500, K["legende"])}<span style="margin-left: auto; color: {K["legende"]}">'
        f'{icone("droite", K["legende"], 14)}</span></span></a>'
        f'<a href="Importer.dc.html" style="margin: auto 0 12px; height: 34px; padding: 0 12px; border-radius: 10px; '
        f'text-decoration: none; display: flex; align-items: center; gap: 8px; color: {K["second"]}{ici}">'
        f'{icone("console", K["second"] if ici else K["legende"], 16, 1.5)}'
        f'{sp("Importer de la DS", 12, 600, K["blanc"] if ici else K["second"])}</a></nav>')


ONGLETS = [('Son', 'Main.dc.html'), ('Modulation', 'Modulation.dc.html'), ('Effets', 'Effets.dc.html'),
           ('Pas', 'Pas.dc.html'), ('Sonothèque', 'Sonotheque.dc.html')]


def entete(page, c, son, detail='', compare=1, droite=None, onglets=None):
    """La ligne de la piste : ses pages, son son, la comparaison avec la DS."""
    b = ''
    for nom, lien in onglets or ONGLETS:
        ici = nom == page
        b += (f'<a href="{lien}" {"aria-current=" + chr(34) + "page" + chr(34) + " " if ici else ""}'
              f'style="position: relative; height: 56px; display: flex; align-items: center; padding: 0 2px; '
              f'text-decoration: none; font-size: 15px; font-weight: 620; '
              f'color: {K["blanc"] if ici else K["legende"]}">{nom}'
              + (f'<span style="position: absolute; left: 0; right: 0; bottom: 8px; height: 3px; border-radius: 2px; '
                 f'background: {c}"></span>' if ici else '') + '</a>')
    choix = (
        f'<div style="display: flex; align-items: center; gap: 4px">'
        f'{bouton("", "gauche", None, False, 34, etiquette="Son précédent")}'
        f'<a href="Sonotheque.dc.html" style="height: 34px; width: 246px; box-sizing: border-box; padding: 0 12px; '
        f'border-radius: 8px; background: {K["releve"]}; box-shadow: inset 0 1px 0 {K["bord"]}; '
        f'display: flex; align-items: center; gap: 8px; text-decoration: none">{voyant(c)}{sp(son, 14, 620)}'
        f'{sp(detail, 12, 500, K["legende"])}<span style="margin-left: auto">{icone("bas", K["legende"], 14)}</span>'
        f'</a>{bouton("", "droite", None, False, 34, etiquette="Son suivant")}</div>')
    fin = droite if droite is not None else (
        f'{pastilles(["DS", "ATELIER"], compare, c)}'
        f'{bouton("Varier", "de", None, False, 34)}{bouton("Garder", "garder", None, False, 34)}')
    return (f'<div style="height: 56px; flex: none; display: flex; align-items: center; gap: 22px">{b}'
            f'<span style="flex: 1"></span>{choix}{fin}</div>')


BLANCHES = [0, 2, 4, 5, 7, 9, 11]


def clavier(w, h, premiere=36, octaves=5, tenues=(), c=None, second=()):
    """Le clavier ivoire de la DS ; « tenues » : les notes qui sonnent."""
    n = octaves * 7 + 1
    lw = w / n
    b = ''
    noires = ''
    for i in range(n):
        note = premiere + (i // 7) * 12 + BLANCHES[i % 7]
        on = note in tenues
        deux = note in second
        coul = c if on else (mel(K['ivoire'], c, .35) if deux else K['ivoire'])
        x = i * lw
        b += rec(x + .75, 0, lw - 1.5, h, coul, 3)
        b += rec(x + .75, h - 6, lw - 1.5, 6, mel(c, '#000000', .25) if on else K['ivoire_ombre'], 3)
        if i % 7 == 0:
            b += mot(x + lw / 2, h - 11, f'C{note // 12 - 2}', '#1B0A12' if on else '#5A5A6C', 11, 600, 'middle')
        if i % 7 in (0, 1, 3, 4, 5) and i < n - 1:
            nn = note + 1
            on2 = nn in tenues
            noires += rec(x + lw - lw * .3, -4, lw * .6, h * .62 + 4, c if on2 else '#15151E', 3)
            if not on2:
                noires += rec(x + lw - lw * .3 + 2, h * .62 - 7, lw * .6 - 4, 4, '#2C2C3A', 1.5)
    return svg(w, h, b + noires, 'border-radius: 4px; overflow: hidden', 'Clavier')


def macro(i, nom, v, c=None):
    """Une macro : elle fait bouger le son, donc citron."""
    c = c or K['citron']
    return (f'<button type="button" aria-label="Macro {i} : {esc(nom)}" style="position: relative; min-width: 0; '
            f'display: flex; flex-direction: column; justify-content: space-between; padding: 8px 10px 10px; '
            f'border-radius: 8px; background: {K["panneau"]}; box-shadow: inset 0 1px 0 {K["filet"]}; '
            f'text-align: left">'
            f'<span style="display: flex; justify-content: space-between; align-items: baseline; gap: 4px">'
            f'{sp(nom, 12, 600, K["second"])}{sp(str(i), 11, 600, K["discret"])}</span>'
            f'<span style="display: flex; flex-direction: column; gap: 3px">'
            f'<span style="font-size: 15px; line-height: 17px; font-weight: 640; color: {K["texte"]}">{v}'
            f'<span style="font-size: 11px; color: {K["legende"]}; font-weight: 500">{FINE}%</span></span>'
            f'{jauge(v / 100, c)}</span></button>')


def dock(macros, tenues, c, second=(), h=138, premiere=36, octaves=5, w=1440):
    """Le bas de la fenêtre : les huit macros, les molettes et le clavier."""
    m = ''.join(macro(i + 1, n, v) for i, (n, v) in enumerate(macros))
    lw = 712

    def molette(nom, v, centre=False):
        hh = h - 24 - 18
        y = 3 + (1 - v) * (hh - 6 - 14)
        b = rec(0, 0, 22, hh, K['ecran'], 6) + rec(10, 6, 2, hh - 12, K['creux'], 1)
        if centre:
            b += rec(7, hh / 2 - .5, 8, 1, K['discret'])
        b += rec(2, y, 18, 14, K['ivoire'], 4) + rec(5, y + 6.500, 12, 1, K['ivoire_ombre'])
        return (f'<span style="display: flex; flex-direction: column; align-items: center; gap: 4px">'
                f'{svg(22, hh, b)}{sp(nom, 11, 500, K["legende"])}</span>')
    return (
        f'<footer style="height: {h}px; flex: none; display: flex; gap: 14px; padding: 12px; box-sizing: border-box; '
        f'background: {K["nuit"]}; border-top: 1px solid {K["filet"]}">'
        f'<div style="flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); '
        f'grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px">{m}</div>'
        f'<div style="display: flex; gap: 8px">{molette("Haut.", .5, True)}{molette("Mol.", .18)}</div>'
        f'{clavier(lw, h - 24, premiere, octaves, tenues, c, second)}</footer>')


def dock_pads(macros, frappes, c, h=138):
    """Le bas de la fenêtre à la batterie : les macros, et huit pads ivoire à la place du clavier."""
    m = ''.join(macro(i + 1, n, v) for i, (n, v) in enumerate(macros))
    b = ''
    for i, (nom, note) in enumerate(FUTS):
        on = i in frappes
        b += (f'<button type="button" style="border-radius: 9px; background: {c if on else K["ivoire"]}; '
              f'box-shadow: inset 0 -5px 0 {mel(c, "#000000", .25) if on else K["ivoire_ombre"]}; padding: 8px 12px 0; '
              f'display: flex; justify-content: space-between; align-items: flex-start; color: #14141C">'
              f'{sp(nom, 14, 680, "#14141C")}{sp(note, 11, 600, "#0F3A3E" if on else "#5A5A6C")}</button>')
    return (
        f'<footer style="height: {h}px; flex: none; display: flex; gap: 14px; padding: 12px; box-sizing: border-box; '
        f'background: {K["nuit"]}; border-top: 1px solid {K["filet"]}">'
        f'<div style="flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); '
        f'grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px">{m}</div>'
        f'<div style="width: 786px; flex: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); '
        f'grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px">{b}</div></footer>')


FUTS = [('Kick', 'C1'), ('Caisse', 'D1'), ('Charley', 'F#1'), ('Ouvert', 'A#1'), ('Clap', 'D#1'), ('Tom', 'A1'),
        ('Perc', 'G#2'), ('Ride', 'D#2')]


def fenetre(contenu, choisie=0, bas='', actif=None, position='3.1.2', accord=('Bm7', 'D', '4 t.')):
    """La fenêtre entière."""
    return (
        f'<div style="width: {W}px; height: {H}px; display: flex; flex-direction: column; overflow: hidden; '
        f'background: {K["facade"]}; color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; '
        f'font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased">'
        f'{barre(position, True, *accord)}'
        f'<div style="flex: 1; min-height: 0; display: flex">{colonne(choisie, actif)}'
        f'<main style="flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 0 14px 12px">'
        f'{contenu}</main></div>{bas}</div>')


STYLE = ('body { margin: 0 }\n'
         'button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer }\n'
         f'a {{ color: {K["texte"]} }}\n'
         f'a:hover {{ color: {K["blanc"]} }}\n')


# Les captures de la DS que montrent les écrans : envoyées une fois sur la toile (leur adresse), et lues dans
# pieuvre/essais/captures/interface/captures pour l'aperçu
CAPTURES = {'pas': '/_blob/35f76f7415ef12dee6bcc3ac9e7a238b', 'son': '/_blob/4a16ef827e1334419f309b6de66b8eda'}


def capture(nom, w, haut=True, titre=''):
    """Un des deux écrans d'une capture de la DS (512 × 384 chacun, 12 px entre eux), sur w pixels de large."""
    h = w * 3 / 4
    dy = 0 if haut else -w * 396 / 512
    return (f'<span style="position: relative; display: block; width: {f1(w)}px; height: {f1(h)}px; overflow: hidden">'
            f'<img src="{CAPTURES[nom]}" alt="{esc(titre)}" width="512" height="780" style="position: absolute; left: 0; '
            f'top: {f1(dy)}px; width: {f1(w)}px; height: {f1(w * 780 / 512)}px; display: block"></span>')


def ecrire(nom, titre, corps, w=W, h=H, style=''):
    """Écrit un écran de la toile, et son aperçu qui s'ouvre seul."""
    projet = os.path.join(SORTIE, 'project')
    apercus = os.path.join(SORTIE, 'apercu')
    os.makedirs(projet, exist_ok=True)
    os.makedirs(apercus, exist_ok=True)
    props = json.dumps({'$preview': {'width': w, 'height': h}})
    with open(os.path.join(projet, nom + '.dc.html'), 'w') as f:
        f.write(f'<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<title>{esc(titre)}</title>\n'
                f'<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n<helmet>\n{POLICE}\n<style>\n'
                f'{STYLE}{style}</style>\n</helmet>\n{corps}\n</x-dc>\n'
                f"<script type=\"text/x-dc\" data-dc-script data-props='{props}'>\n"
                'class Component extends DCLogic {\n  renderVals() {\n    return {};\n  }\n}\n</script>\n</body>\n</html>\n')
    local = corps.replace('.dc.html', '.html')
    for n, url in CAPTURES.items():
        local = local.replace(url, 'file://' + os.path.join(RACINE, 'pieuvre', 'essais', 'captures', 'interface', 'captures', n + '.png'))
    with open(os.path.join(apercus, nom + '.html'), 'w') as f:
        f.write(f'<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<title>{esc(titre)}</title>\n'
                f'{POLICE}\n<style>\n{STYLE}{style}</style>\n</head>\n<body>\n{local}\n'
                '</body>\n</html>\n')
