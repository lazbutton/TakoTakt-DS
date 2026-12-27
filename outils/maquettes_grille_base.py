# TakoTakt Atelier, la nouvelle interface (« La grille ») : ce que toutes ses
# maquettes partagent. Les teintes, les éléments (pad, molette à couronne,
# fader, bouton), la démo (accords, motifs, scènes) et le cadre de la fenêtre.
#
# L'idée : tout TakoTakt tient dans une grille de 8.
# - 8 colonnes : Accords, Basse, Arpège, Mélodie, Batterie, Kick, Caisse,
#   Charley (ce que dit `scene_t.jouent` sur la DS) ;
# - 8 scènes, 8 fûts, 8 macros par son, 8 rangées de notes, 64 pas (8 × 8) ;
# - l'APC mini mk2 a 8 × 8 pads et 9 faders, la BCR32 4 × 8 molettes : l'écran
#   montre la même chose qu'elles, qu'elles soient branchées ou non.
#
# Les teintes sont celles de la DS (`dessin.h`), sur 24 bits, comme dans les
# maquettes d'avant. Se lance par maquettes_grille.py.

import html
import json
import math
import os

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, 'build', 'maquettes-grille')

W, H = 1440, 900
FINE = '\u202f'     # espace fine insécable
INSEC = '\u00a0'
POLICE = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
          'family=Inter:opsz,wght@14..32,400..800&amp;display=swap">')

K = dict(
    nuit='#050509', ecran='#0A0A11', facade='#12121A', panneau='#1A1A24', releve='#252531', survol='#30303E',
    filet='#2B2B38', bord='#363645', creux='#3D3D4C', eteint='#56566A', discret='#8E8EA6', legende='#A9A9BC',
    second='#C6C6D4', texte='#ECECF4', blanc='#FCFCFF', ivoire='#ECECF3', ivoire_ombre='#BCBCCB',
    rose='#F773AD', bleu='#7BA5F7', vert='#4AC68C', violet='#C694EF', cyan='#52CED6',
    citron='#EFE75A', rouge='#F75A52', menthe='#5AE7B5', lilas='#AD7BFF',
    kick='#2F9FAD', caisse='#52CED6', charley='#A5EBEF', encre='#1B0A12',
)

# Les huit colonnes : les cinq pistes, puis les trois fûts que la DS coupe à part
COLONNES = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie', 'Kick', 'Caisse', 'Charley']
COUL = [K['rose'], K['bleu'], K['vert'], K['violet'], K['cyan'], K['kick'], K['caisse'], K['charley']]
PISTES = COLONNES[:5]
FUTS = ['Kick', 'Caisse', 'Charley', 'Ouvert', 'Clap', 'Tom', 'Perc', 'Ride']
MODELES = ['Rond', 'Claire', '808', 'Long', 'Salle', 'Peau', 'Bois', 'Cloche']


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
    return f'{x:.{d}f}'.replace('.', ',').replace('-', '−')


def f1(x):
    s = f'{x:.2f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


# --- Le balisage -----------------------------------------------------------------

def D(style, *dedans, tag='div', **attr):
    a = ''.join(f' {k.rstrip("_").replace("_", "-")}="{esc(v)}"' for k, v in attr.items() if v is not None)
    return f'<{tag}{a} style="{style}">{"".join(dedans)}</{tag}>'


def B(style, *dedans, nom=None, tenu=None):
    """Un vrai bouton : `nom` est son étiquette quand il n'a pas de texte, `tenu` s'il est enfoncé."""
    a = f' aria-label="{esc(nom)}"' if nom else ''
    p = '' if tenu is None else f' aria-pressed="{"true" if tenu else "false"}"'
    return f'<button type="button"{a}{p} style="{style}">{"".join(dedans)}</button>'


def T(t, taille=13, g=500, c=None, plus=''):
    return (f'<span style="font-size: {taille}px; font-weight: {g}; color: {c or K["texte"]}; white-space: nowrap'
            f'{"; " + plus if plus else ""}">{t}</span>')


def CAP(t, c=None, taille=11):
    """Un titre de zone, en capitales espacées, comme sur la DS."""
    return T(t, taille, 650, c or K['legende'], 'letter-spacing: .08em; text-transform: uppercase')


def RANG(ecart, *dedans, plus=''):
    return D(f'display: flex; align-items: center; gap: {ecart}px{"; " + plus if plus else ""}', *dedans)


def PILE(ecart, *dedans, plus=''):
    return D(f'display: flex; flex-direction: column; gap: {ecart}px{"; " + plus if plus else ""}', *dedans)


def RESSORT():
    return '<span style="flex: 1"></span>'


# --- Le dessin ---------------------------------------------------------------------

def chemin(pts, ferme=False):
    return 'M' + ' '.join(f'{f1(x)} {f1(y)}' for x, y in pts) + ('Z' if ferme else '')


def trait(pts, c, e=2, o=None, plus=''):
    op = f' stroke-opacity="{o}"' if o is not None else ''
    return (f'<path d="{chemin(pts)}" fill="none" stroke="{c}" stroke-width="{e}" stroke-linejoin="round" '
            f'stroke-linecap="round"{op}{plus}></path>')


def aire(pts, y0, c, o=1.):
    p = [(pts[0][0], y0)] + list(pts) + [(pts[-1][0], y0)]
    op = f' fill-opacity="{o}"' if o != 1 else ''
    return f'<path d="{chemin(p, True)}" fill="{c}"{op}></path>'


def ligne(x1, y1, x2, y2, c, e=1, tirets=None, o=None):
    t = f' stroke-dasharray="{tirets}"' if tirets else ''
    op = f' stroke-opacity="{o}"' if o is not None else ''
    return (f'<line x1="{f1(x1)}" y1="{f1(y1)}" x2="{f1(x2)}" y2="{f1(y2)}" stroke="{c}" stroke-width="{e}" '
            f'stroke-linecap="round"{t}{op}></line>')


def rec(x, y, w, h, c, r=0, o=None, contour=None, e=1):
    a = f' rx="{f1(r)}"' if r else ''
    b = f' fill-opacity="{o}"' if o is not None else ''
    d = f' stroke="{contour}" stroke-width="{e}"' if contour else ''
    return f'<rect x="{f1(x)}" y="{f1(y)}" width="{f1(w)}" height="{f1(h)}" fill="{c}"{a}{b}{d}></rect>'


def rond(x, y, r, c, contour=None, e=1.5, o=None):
    d = f' stroke="{contour}" stroke-width="{e}"' if contour else ''
    b = f' fill-opacity="{o}"' if o is not None else ''
    return f'<circle cx="{f1(x)}" cy="{f1(y)}" r="{f1(r)}" fill="{c}"{d}{b}></circle>'


def mot(x, y, t, c, taille=11, g=500, ancre='start', esp=None):
    e = f' letter-spacing="{esp}"' if esp else ''
    a = f' text-anchor="{ancre}"' if ancre != 'start' else ''
    return f'<text x="{f1(x)}" y="{f1(y)}" fill="{c}" font-size="{taille}" font-weight="{g}"{a}{e}>{esc(t)}</text>'


def svg(w, h, dedans, style='', titre=None):
    r = f'role="img" aria-label="{esc(titre)}"' if titre else 'aria-hidden="true"'
    return (f'<svg width="{f1(w)}" height="{f1(h)}" viewBox="0 0 {f1(w)} {f1(h)}" {r} '
            f'style="display: block; flex: none{"; " + style if style else ""}">{dedans}</svg>')


# Les icônes : 16 × 16, au trait de 1,6 (celles des maquettes d'avant, et quelques-unes de plus)
ICONES = {
    'lecture': '<path d="M4.5 2.6v10.8L13 8z" fill="currentColor" stroke="none"></path>',
    'arret': '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none"></rect>',
    'rec': '<circle cx="8" cy="8" r="4.5" fill="currentColor" stroke="none"></circle>',
    'gauche': '<path d="M10 3.5 5.5 8l4.5 4.5"></path>',
    'droite': '<path d="M6 3.5 10.5 8 6 12.5"></path>',
    'bas': '<path d="M4 6.25 8 10.25l4-4"></path>',
    'haut': '<path d="M4 9.75 8 5.75l4 4"></path>',
    'plus': '<path d="M8 3.5v9M3.5 8h9"></path>',
    'moins': '<path d="M3.5 8h9"></path>',
    'croix': '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"></path>',
    'annuler': '<path d="M5.5 3 2.8 5.8l2.7 2.7M3 5.8h6.2a3.6 3.6 0 0 1 0 7.2H6.5"></path>',
    'refaire': '<path d="M10.5 3l2.7 2.8-2.7 2.7M13 5.8H6.8a3.6 3.6 0 0 0 0 7.2h2.7"></path>',
    'de': '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"></rect>'
          '<circle cx="5.7" cy="5.7" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="10.3" cy="10.3" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="10.3" cy="5.7" r="1" fill="currentColor" stroke="none"></circle>'
          '<circle cx="5.7" cy="10.3" r="1" fill="currentColor" stroke="none"></circle>',
    'sortir': '<path d="M8 9.5v-7M5 5.2 8 2.2l3 3M2.8 10.5v2.7h10.4v-2.7"></path>',
    'entrer': '<path d="M8 2.5v7M5 6.8 8 9.8l3-3M2.8 10.5v2.7h10.4v-2.7"></path>',
    'casque': '<path d="M2.8 10.5V8.2a5.2 5.2 0 0 1 10.4 0v2.3"></path>'
              '<rect x="2" y="9" width="3" height="4.5" rx="1.2" fill="currentColor" stroke="none"></rect>'
              '<rect x="11" y="9" width="3" height="4.5" rx="1.2" fill="currentColor" stroke="none"></rect>',
    'son': '<path d="M2.5 6.2v3.6h2.3L8 12.6V3.4L4.8 6.2z" fill="currentColor"></path>'
           '<path d="M10.5 5.8a3.2 3.2 0 0 1 0 4.4M12.3 4a5.7 5.7 0 0 1 0 8"></path>',
    'coupe': '<path d="M2.5 6.2v3.6h2.3L8 12.6V3.4L4.8 6.2z" fill="currentColor"></path>'
             '<path d="M10.7 6l3.6 4M14.3 6l-3.6 4"></path>',
    'chercher': '<circle cx="7" cy="7" r="4.2"></circle><path d="M10.2 10.2l3.3 3.3"></path>',
    'etoile': '<path d="M8 2.3l1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9L2.4 6.4l3.9-.5z"></path>',
    'carte': '<path d="M4 2.5h5.5L13 6v7.5H4z"></path><path d="M6.5 2.7v2.5M8.7 2.7v2.5"></path>',
    'console': '<rect x="2.5" y="1.8" width="11" height="5.7" rx="1.4"></rect>'
               '<rect x="2.5" y="8.7" width="11" height="5.5" rx="1.4"></rect>'
               '<path d="M5.5 4.6h5M5.5 11.4h5" stroke-width="1.2"></path>',
    'dossier': '<path d="M2.3 4.2c0-.6.4-1 1-1h3l1.4 1.5h5c.6 0 1 .4 1 1v6.1c0 .6-.4 1-1 1H3.3c-.6 0-1-.4-1-1z"></path>',
    'cadenas': '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5" fill="currentColor"></rect>'
               '<path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"></path>',
    'coche': '<path d="M3.5 8.5l3 3 6-7"></path>',
    'crayon': '<path d="M3 13l.7-3L10.5 3.2l2.3 2.3L6 12.3z"></path>',
    'corbeille': '<path d="M3.5 4.5h9M6.5 4.5V3h3v1.5M4.7 4.5l.6 8.5h5.4l.6-8.5"></path>',
    'copier': '<rect x="5.5" y="5.5" width="8" height="8" rx="1.6"></rect>'
              '<path d="M10.5 5.5V3.8c0-.7-.6-1.3-1.3-1.3H3.8c-.7 0-1.3.6-1.3 1.3v5.400c0 .7.6 1.3 1.3 1.3h1.7"></path>',
    'grille': '<rect x="2.5" y="2.500" width="4.6" height="4.6" rx="1.1"></rect>'
              '<rect x="8.9" y="2.500" width="4.6" height="4.6" rx="1.1"></rect>'
              '<rect x="2.5" y="8.900" width="4.6" height="4.6" rx="1.1"></rect>'
              '<rect x="8.9" y="8.900" width="4.6" height="4.6" rx="1.1"></rect>',
    'molette': '<circle cx="8" cy="8" r="5.3"></circle><path d="M8 8V4.2"></path>',
    'reglages': '<path d="M3 4.5h10M3 11.5h10"></path><circle cx="6" cy="4.5" r="1.7" fill="currentColor"></circle>'
                '<circle cx="10" cy="11.5" r="1.7" fill="currentColor"></circle>',
    'fleche': '<path d="M3 8h9.5M9 4.500 12.500 8 9 11.500"></path>',
    'boucle': '<path d="M3 8a5 5 0 0 1 8.600-3.500M13 8a5 5 0 0 1-8.600 3.500"></path>'
              '<path d="M11.400 2v2.800H8.600M4.600 14v-2.800h2.800"></path>',
    'usb': '<path d="M8 13.500V3M5.800 5.200 8 3l2.200 2.200M8 9.500 4.800 7.800V6.300M8 11l3.200-1.700V7.800"></path>'
           '<circle cx="8" cy="13.500" r="1" fill="currentColor"></circle>',
    'wifi': '<path d="M2.3 6.4a8.2 8.2 0 0 1 11.4 0M4.6 9a4.9 4.9 0 0 1 6.8 0"></path>'
            '<circle cx="8" cy="11.8" r="1.2" fill="currentColor" stroke="none"></circle>',
    'lien': '<path d="M6.700 9.300a2.800 2.800 0 0 0 4 0l2-2a2.800 2.800 0 0 0-4-4l-.7.7"></path>'
            '<path d="M9.300 6.700a2.800 2.800 0 0 0-4 0l-2 2a2.800 2.800 0 0 0 4 4l.7-.7"></path>',
    'main': '<path d="M5.500 8V3.700a1 1 0 0 1 2 0V7M7.500 7V2.900a1 1 0 0 1 2 0V7M9.500 7V3.700a1 1 0 0 1 2 0v5.800'
            'c0 2.500-1.500 4-3.800 4-1.700 0-2.700-.8-3.500-2.200L2.500 8.600a1 1 0 0 1 1.700-1L5.500 9"></path>',
    'note': '<path d="M6 11.500V3.500l6-1.200v7.700"></path><circle cx="4.500" cy="11.500" r="1.700" fill="currentColor"></circle>'
            '<circle cx="10.500" cy="10" r="1.700" fill="currentColor"></circle>',
    'vague': '<path d="M1.800 8c1.300-4.500 2.900-4.500 4.200 0s2.900 4.500 4.200 0 2.700-4.500 4 0"></path>',
    'clavier': '<rect x="2" y="3.500" width="12" height="9" rx="1.500"></rect><path d="M6 3.500v9M10 3.500v9"></path>',
}


def icone(nom, c='currentColor', t=16, e=1.6):
    return (f'<svg width="{t}" height="{t}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="{e}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" '
            f'style="display: block; flex: none; color: {c}">{ICONES[nom]}</svg>')


def logo(t=20):
    """Le T de TakoTakt : seize pads, ceux du T allumés."""
    b = ''
    for r in range(4):
        for c in range(4):
            b += rec(c * 5, r * 5, 4, 4, K['rose'] if (r == 0 or c in (1, 2)) else K['creux'], 1.1)
    return (f'<svg width="{t}" height="{t}" viewBox="0 0 19 19" role="img" aria-label="TakoTakt" '
            f'style="display: block; flex: none">{b}</svg>')


# --- Les éléments ---------------------------------------------------------------------

def carte(dedans, style='', fond=None, rayon=14):
    """Une zone de l'écran : un fond de façade, des coins ronds."""
    return D(f'background: {fond or K["facade"]}; border-radius: {rayon}px; box-sizing: border-box'
             f'{"; " + style if style else ""}', dedans)


def bouton(t, ic=None, c=None, plein=False, h=32, plus='', nom=None, taille=13, tenu=None):
    fond = (c or K['rose']) if plein else K['releve']
    encre = K['encre'] if plein else (c or K['texte'])
    i = icone(ic, 'currentColor', 15) if ic else ''
    pad = '0 13px' if t else f'0 {(h - 15) // 2}px'
    return B(f'height: {h}px; padding: {pad}; border-radius: 9px; background: {fond}; color: {encre}; display: flex; '
             f'align-items: center; justify-content: center; gap: 7px; flex: none; font-size: {taille}px; '
             f'font-weight: 620; white-space: nowrap'
             f'{"" if plein else "; box-shadow: inset 0 1px 0 " + K["bord"]}{"; " + plus if plus else ""}',
             i, t, nom=nom, tenu=tenu)


def bouton_nu(ic, nom, c=None, t=28, taille=16, plus=''):
    return B(f'width: {t}px; height: {t}px; border-radius: 8px; display: flex; align-items: center; '
             f'justify-content: center; color: {c or K["legende"]}; flex: none{"; " + plus if plus else ""}',
             icone(ic, 'currentColor', taille), nom=nom)


def segments(noms, i, c=None, h=30, taille=12, large=None, fond=None):
    """Un choix parmi quelques-uns, dans un rail."""
    b = ''
    for k, n in enumerate(noms):
        s = (f'background: {mel(K["panneau"], c, .34) if c else K["survol"]}; color: {K["blanc"]}' if k == i
             else f'color: {K["legende"]}')
        w = f'flex: 1 1 0; min-width: 0; ' if large else ''
        b += B(f'{w}height: {h - 4}px; padding: 0 11px; border-radius: 7px; font-size: {taille}px; font-weight: 620; '
               f'white-space: nowrap; display: flex; align-items: center; justify-content: center; {s}', n,
               tenu=(k == i))
    return D(f'display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: {fond or K["ecran"]}; '
             f'box-sizing: border-box; {"width: " + str(large) + "px" if large else "flex: none"}', b)


def pastilles(noms, i, c, h=28):
    """L'interrupteur en pastille de la DS (Compo | Live) : ici Simple | Complet."""
    b = ''
    for k, n in enumerate(noms):
        s = f'background: {c}; color: {K["encre"]}' if k == i else f'color: {K["legende"]}'
        b += B(f'height: {h - 4}px; padding: 0 12px; border-radius: {h}px; font-size: 11px; font-weight: 720; '
               f'letter-spacing: .05em; text-transform: uppercase; display: flex; align-items: center; {s}', n,
               tenu=(k == i))
    return D(f'display: flex; padding: 2px; border-radius: {h}px; flex: none; '
             f'box-shadow: inset 0 0 0 1.5px {K["creux"]}', b)


def puce(t, c=None, plein=False, h=22, ic=None, taille=11):
    """Une étiquette courte : la tonalité, la famille d'un son, « DS »."""
    fond = mel(K['panneau'], c, .26) if (c and not plein) else (c if plein else K['releve'])
    encre = K['encre'] if plein else (mel(c, K['blanc'], .35) if c else K['second'])
    return D(f'height: {h}px; padding: 0 {8 if h < 26 else 10}px; border-radius: {h}px; background: {fond}; '
             f'color: {encre}; display: inline-flex; align-items: center; gap: 5px; font-size: {taille}px; '
             f'font-weight: 650; white-space: nowrap; flex: none',
             icone(ic, 'currentColor', 12) if ic else '', t, tag='span')


def voyant(c, allume=True, t=8):
    if allume:
        return f'<span style="width: {t}px; height: {t}px; border-radius: 50%; background: {c}; flex: none"></span>'
    return (f'<span style="width: {t}px; height: {t}px; border-radius: 50%; box-sizing: border-box; '
            f'border: 1.5px solid {K["eteint"]}; flex: none"></span>')


def touche(t, c=None, w=None):
    """Une touche du clavier du Mac, pour dire un raccourci."""
    return D(f'height: 20px; min-width: {w or 20}px; padding: 0 6px; box-sizing: border-box; border-radius: 5px; '
             f'background: {K["releve"]}; box-shadow: inset 0 -1.5px 0 {K["nuit"]}, inset 0 0 0 1px {K["bord"]}; '
             f'color: {c or K["second"]}; font-size: 11px; font-weight: 650; display: inline-flex; '
             f'align-items: center; justify-content: center; flex: none', t, tag='span')


# Un pad : ce qu'on touche partout. Éteint, c'est un creux ; allumé, il prend la teinte de sa piste,
# plus ou moins fort selon la force de la note.
def teinte_pad(c, force=1.):
    return c if force >= 1 else mel(K['ecran'], c, .28 + .72 * force)


def pad(w, h, c=None, force=1., tenu=False, joue=False, temps=False, queue=False, fantome=False, r=7,
        dedans='', plus='', nom=None, verrou=False):
    """c : la teinte s'il est allumé. queue : la suite d'une note longue. fantome : où tomberait la note.
    temps : premier pas d'un temps. joue : la lecture y passe. tenu : choisi (cadre blanc)."""
    if c and queue:
        fond = mel(K['ecran'], c, .34)
        ombre = ''
    elif c:
        fond = teinte_pad(c, force)
        ombre = f'inset 0 1px 0 {mel(fond, K["blanc"], .32)}, inset 0 -2px 0 {mel(fond, K["nuit"], .22)}'
    else:
        fond = K['releve'] if joue else (mel(K['ecran'], K['panneau'], .9) if temps else K['ecran'])
        ombre = f'inset 0 0 0 1px {mel(K["filet"], K["bord"], .5) if joue else K["filet"]}'
    if fantome and not c:
        ombre = f'inset 0 0 0 1.5px {mel(K["ecran"], fantome, .5)}'
    cadre = f'; outline: 2px solid {K["blanc"]}; outline-offset: 1px' if tenu else ''
    marque = ''
    if verrou:
        marque = (f'<span style="position: absolute; right: 4px; top: 4px; width: 6px; height: 6px; '
                  f'border-radius: 50%; background: {K["citron"]}"></span>')
    a = f' aria-label="{esc(nom)}"' if nom else ' aria-hidden="true" tabindex="-1"'
    return (f'<button type="button"{a} style="position: relative; width: {f1(w)}px; height: {f1(h)}px; '
            f'border-radius: {r}px; background: {fond}; box-shadow: {ombre or "none"}; flex: none; display: flex; '
            f'align-items: center; justify-content: center{cadre}{"; " + plus if plus else ""}">{marque}{dedans}'
            f'</button>')


def couronne(v, c, t=44, centre=False, eteinte=False, tenu=False, n=15, mod=None):
    """Une molette et sa couronne de diodes, comme celles de la BCR32 : v de 0 à 1. centre : depuis le milieu
    (un panoramique). mod : la valeur verrouillée ou modulée, en citron."""
    r = t / 2
    rr = r - 2.6          # le rayon des diodes
    rc = r - 8.5          # le bouton
    b = ''
    ici = v * (n - 1)
    for k in range(n):
        a = math.radians(135 + 270 * k / (n - 1))
        x, y = r + rr * math.cos(a), r + rr * math.sin(a)
        if centre:
            m = (n - 1) / 2
            on = (m <= k <= ici + .25) or (ici - .25 <= k <= m)
        else:
            on = k <= ici + .25
        teinte = (K['eteint'] if eteinte else c) if on else K['creux']
        if mod is not None and abs(k - mod * (n - 1)) < .5:
            teinte = K['citron']
        b += rond(x, y, 1.7 if t >= 40 else 1.35, teinte)
    a = math.radians(135 + 270 * v)
    b += rond(r, r, rc, K['releve'], K['blanc'] if tenu else K['bord'], 1.5)
    b += ligne(r + (rc - 7.5) * math.cos(a), r + (rc - 7.5) * math.sin(a), r + (rc - 2.5) * math.cos(a),
               r + (rc - 2.5) * math.sin(a), K['blanc'] if not eteinte else K['discret'], 2)
    return svg(t, t, b)


def molette(nom, val, v, c, t=44, w=86, unite='', centre=False, tenu=False, eteinte=False, mod=None, no=None):
    """Une molette et ce qu'elle dit : son nom dessous, sa valeur."""
    u = T(unite, 10, 550, K['legende'], 'margin-left: 2px') if unite else ''
    n = (f'<span style="position: absolute; left: 0; top: -2px; font-size: 10px; font-weight: 650; '
         f'color: {K["discret"]}">{no}</span>') if no is not None else ''
    return B(f'position: relative; width: {w}px; display: flex; flex-direction: column; align-items: center; gap: 3px; '
             f'flex: none', n, couronne(v, c, t, centre, eteinte, tenu, mod=mod),
             T(nom, 11, 600, K['texte'] if tenu else K['second'], 'line-height: 13px'),
             D('display: flex; align-items: baseline; line-height: 13px',
               T(val, 11, 550, K['discret'] if eteinte else K['legende']), u), nom=nom)


def glissiere(v, c, w=120, h=18, centre=None):
    """Une réglette horizontale : un rail, ce qui est rempli, la poignée."""
    a, z = (0, v) if centre is None else (min(centre, v), max(centre, v))
    return D(f'position: relative; width: {w}px; height: {h}px; flex: none',
             D(f'position: absolute; left: 0; right: 0; top: {h / 2 - 2}px; height: 4px; border-radius: 2px; '
               f'background: {K["creux"]}'),
             D(f'position: absolute; left: {f1(a * 100)}%; width: {f1((z - a) * 100)}%; top: {h / 2 - 2}px; height: 4px; '
               f'border-radius: 2px; background: {c}'),
             D(f'position: absolute; left: calc({f1(v * 100)}% - 6px); top: {h / 2 - 7}px; width: 12px; height: 14px; '
               f'border-radius: 4px; background: {K["ivoire"]}; box-shadow: 0 1px 2px {K["nuit"]}'))


REPERES_DB = [(6, 0.), (0, .17), (-6, .34), (-12, .5), (-24, .72), (-48, .93), (-90, 1.)]


def place_db(v):
    """Où est un gain sur la course d'un fader, de 0 (en haut) à 1."""
    for (a, pa), (b, pb) in zip(REPERES_DB, REPERES_DB[1:]):
        if v >= b:
            return pa + (pb - pa) * (a - v) / (a - b)
    return 1.


def niveaux(h, niveau, n=None, w=5, crete=None):
    """Une colonne de diodes : le niveau, du vert au rouge."""
    n = n or int(h // 5)
    b = ''
    for k in range(n):
        f = k / (n - 1)                      # 0 en bas
        on = f <= niveau
        teinte = K['rouge'] if f > .93 else K['citron'] if f > .8 else K['vert']
        if crete is not None and abs(f - crete) < .5 / n:
            on, teinte = True, K['blanc']
        b += rec(0, h - (k + 1) * (h / n) + 1, w, h / n - 2, teinte if on else K['releve'], 1)
    return svg(w, h, b)


def fader(gain, c, h=170, w=40, niveau=.6, muet=False, tenu=False):
    """Un fader : sa course, sa poignée d'ivoire, et le niveau à côté."""
    y = 8 + (h - 16) * place_db(gain)
    b = rec(w / 2 - 2, 6, 4, h - 12, K['ecran'], 2)
    b += rec(w / 2 - 2, y, 4, h - 6 - y, K['eteint'] if muet else c, 2)
    for v, p in REPERES_DB[:-1]:
        yy = 8 + (h - 16) * p
        b += ligne(w / 2 - 12, yy, w / 2 - 7, yy, K['creux'])
    b += rec(w / 2 - 13, y - 8, 26, 16, K['ivoire'], 4, contour=K['blanc'] if tenu else None, e=1.5)
    b += ligne(w / 2 - 8, y, w / 2 + 8, y, K['ivoire_ombre'], 2)
    return svg(w, h, b)


def repere_apc(w, h, texte='APC', c=None, bas=False, droite=False):
    """Les quatre coins blancs : ce que montrent les pads de l'APC en ce moment."""
    c = c or K['blanc']
    t, e, m = 16, 2, 6            # la longueur d'un coin, son trait, sa marge autour de la grille
    ww, hh = w + 2 * m, h + 2 * m
    coins = ''
    for (x, y, bx, by) in ((1, 1, 1, 1), (ww - 1, 1, -1, 1), (1, hh - 1, 1, -1), (ww - 1, hh - 1, -1, -1)):
        coins += (f'<path d="M{f1(x)} {f1(y + by * t)}V{f1(y + by * 5)}Q{f1(x)} {f1(y)} {f1(x + bx * 5)} {f1(y)}'
                  f'H{f1(x + bx * t)}" fill="none" stroke="{c}" stroke-width="{e}" stroke-linecap="round"></path>')
    etiq = ''
    if texte:
        etiq = D(f'position: absolute; {"right" if droite else "left"}: 22px; {"bottom" if bas else "top"}: -8px; '
                 f'height: 16px; padding: 0 7px; '
                 f'border-radius: 8px; background: {c}; color: {K["nuit"]}; font-size: 10px; font-weight: 750; '
                 f'letter-spacing: .06em; display: flex; align-items: center; white-space: nowrap', texte)
    return D(f'position: absolute; left: {-m}px; top: {-m}px; width: {ww}px; height: {hh}px; pointer-events: none',
             svg(ww, hh, coins), etiq)


# --- La démo : ce que jouent les maquettes -----------------------------------------------

TEMPO = '124,0'
TONALITE = 'B majeur'
GAMME = ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#']            # B majeur
# La progression : (nom, degré, temps de départ, durée en temps, notes)
ACCORDS = [('Bmaj7', 'I', 0, 8, 'B  D#  F#  A#'), ('Bm7', 'i', 8, 4, 'B  D  F#  A'), ('D', 'bIII', 12, 4, 'D  F#  A')]
SONS = ['Flûte', 'Reese', 'Chœur', 'Lead chant', 'Néon']
DESCRIPTIONS = ['souffle, douce', 'sombre, qui bat', 'voix, large', 'lié, chantant', 'électrique, net']
FAMILLES_SON = ['Solos', 'Basses', 'Nappes', 'Solos', 'Kits']
MACROS = [
    [('Brillance', 58), ('Mordant', 24), ('Grain', 12), ('Halo', 38), ('Vibrato', 35), ('Air', 42), ('Largeur', 70),
     ('Espace', 48)],
    [('Brillance', 34), ('Mordant', 61), ('Grain', 28), ('Halo', 8), ('Vibrato', 0), ('Air', 12), ('Largeur', 22),
     ('Espace', 6)],
    [('Brillance', 45), ('Mordant', 10), ('Grain', 8), ('Halo', 55), ('Vibrato', 20), ('Air', 64), ('Largeur', 92),
     ('Espace', 30)],
    [('Brillance', 62), ('Mordant', 40), ('Grain', 14), ('Halo', 22), ('Vibrato', 46), ('Air', 18), ('Largeur', 36),
     ('Espace', 44)],
    [('Accord', 50), ('Clarté', 58), ('Décharge', 35), ('Arc', 24), ('Gaz', 12), ('Largeur', 48), ('Pixels', 8),
     ('Nuit', 30)],
]
VOLUMES = [-15.5, -4.3, -13.6, -6.0, -2.0, -3.0, -6.5, -9.0]      # dB : les 5 pistes, puis Kick, Caisse, Charley
NIVEAUX = [.46, .62, .5, .34, .7, .66, .5, .38]
ECHOS = [31, 0, 12, 49, 0, 0, 8, 14]
REVERBES = [24, 6, 38, 30, 8, 0, 12, 6]

F, M_, P_ = 1., .72, .45      # fort, moyen, doux


def _mesures(*m):
    """Colle des mesures de 16 pas : chaque mesure est un dict pas → valeur."""
    d = {}
    for k, mes in enumerate(m):
        for p, v in mes.items():
            d[k * 16 + p] = v
    return d


# La batterie : huit fûts, 64 pas. pas → force
_kick = {0: F, 4: F, 8: F, 12: F}
_caisse = {4: F, 12: F}
_charley = {2: F, 6: F, 10: F, 14: M_, 3: P_, 11: P_}
_ouvert = {14: M_}
_clap = {4: M_, 12: M_}
_perc = {3: M_, 10: P_, 13: M_}
BATTERIE = [
    _mesures(_kick, _kick, _kick, {0: F, 4: F, 8: F, 11: M_, 12: F, 14: F}),
    _mesures(_caisse, {4: F, 12: F, 15: P_}, _caisse, {4: F, 12: F, 13: P_, 15: M_}),
    _mesures(_charley, _charley, _charley, {2: F, 6: F, 10: F, 3: P_}),
    _mesures(_ouvert, _ouvert, _ouvert, {6: M_}),
    _mesures(_clap, _clap, _clap, {4: M_, 12: F}),
    _mesures({}, {}, {}, {10: M_, 13: F, 14: M_, 15: F}),
    _mesures(_perc, _perc, {3: M_, 13: M_}, {3: M_, 9: P_}),
    {},
]

# La mélodie : (pas, rangée depuis le bas 0..7, durée, force), sur la gamme de B majeur à partir de B3
MELODIE = [(0, 4, 2, F), (3, 2, 1, M_), (6, 4, 2, F), (8, 6, 3, F), (12, 5, 2, M_), (14, 4, 2, F),
           (16, 2, 2, F), (19, 1, 1, M_), (22, 2, 2, F), (24, 4, 5, F), (30, 0, 2, M_),
           (32, 4, 2, F), (35, 3, 1, M_), (38, 4, 2, F), (40, 5, 3, F), (44, 4, 2, M_), (46, 2, 2, F),
           (48, 3, 2, F), (51, 2, 1, M_), (54, 1, 2, F), (56, 2, 6, F)]
# La basse : (pas, degré, durée, force) ; les degrés de bas en haut : R, 3, 5b, 5, 7, 8
DEGRES = ['R', '3', '5b', '5', '7', '8']
_basse = [(0, 0, 2, F), (3, 0, 1, M_), (6, 5, 1, F), (8, 0, 2, F), (11, 3, 1, M_), (14, 4, 2, M_)]
BASSE = [(p + 16 * k, d, n, f) for k in range(4) for (p, d, n, f) in _basse]
# L'arpège : monte, deux octaves ; les pas qui jouent (les autres se taisent)
ARPEGE_MUETS = {7, 15}
# Les accords : (pas, durée, force), plaqués
_acc = [(0, 3, F), (6, 2, M_), (10, 4, F)]
ACC_PAS = [(p + 16 * k, n, f) for k in range(4) for (p, n, f) in _acc]

# Les scènes : nom, mesures, ce qui joue (les huit colonnes)
SCENES = [
    ('Intro', 8, (1, 0, 1, 0, 1, 0, 0, 1)),
    ('Couplet', 16, (1, 1, 1, 0, 1, 1, 1, 1)),
    ('Refrain', 16, (1, 1, 1, 1, 1, 1, 1, 1)),
    ('Pont', 8, (1, 0, 0, 1, 1, 0, 0, 1)),
    ('Refrain', 16, (1, 1, 1, 1, 1, 1, 1, 1)),
    ('Fin', 8, (1, 0, 1, 0, 0, 0, 0, 0)),
]


def accord_au_pas(p):
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        if t0 * 4 <= p % 64 < (t0 + dur) * 4:
            return i
    return 0


def notes_piste(i):
    """Ce que joue une piste sur 64 pas, en (pas, rangée depuis le bas, durée, force), et son nombre de rangées."""
    if i == 0:
        return [(p, r, n, f) for (p, n, f) in ACC_PAS for r in range(4)], 4
    if i == 1:
        return BASSE, 6
    if i == 2:
        return [(p, p % 8, 1, F if p % 4 == 0 else M_) for p in range(64) if p % 16 not in ARPEGE_MUETS], 8
    if i == 3:
        return MELODIE, 8
    return [(p, 7 - r, 1, f) for r, fut in enumerate(BATTERIE) for p, f in fut.items()], 8


def rangees(i, accord=0):
    """Les noms des rangées de la grille d'une piste, de haut en bas : (court, long, tonique)."""
    if i == 4:
        return [(f, m, False) for f, m in zip(FUTS, MODELES)]
    if i == 3:
        n = [('B', '4'), ('A#', '4'), ('G#', '4'), ('F#', '4'), ('E', '4'), ('D#', '4'), ('C#', '4'), ('B', '3')]
        return [(a, b, a == 'B') for a, b in n]
    ton = [['B', 'D#', 'F#', 'A#'], ['B', 'D', 'F#', 'A'], ['D', 'F#', 'A', 'D']][accord]
    if i == 1:
        notes = {'R': ton[0], '3': ton[1], '5': ton[2], '7': ton[3], '8': ton[0],
                 '5b': {'F#': 'F', 'A': 'Ab'}.get(ton[2], 'F')}
        noms = {'R': 'fondamentale', '3': 'tierce', '5b': 'quinte bémol', '5': 'quinte', '7': 'septième',
                '8': 'octave'}
        return [(d, f'{notes[d]} · {noms[d]}', d == 'R') for d in reversed(DEGRES)]
    if i == 2:
        return [(ton[k % 4], '5' if k >= 4 else '4', k % 4 == 0) for k in reversed(range(8))]
    return [(ton[k], ['fondamentale', 'tierce', 'quinte', 'septième'][k], k == 0) for k in reversed(range(4))]


# --- Le cadre de la fenêtre -----------------------------------------------------------------

def feux():
    return RANG(8, *[D(f'width: 12px; height: 12px; border-radius: 50%; background: {c}')
                     for c in ('#FF5F57', '#FEBC2E', '#28C840')], plus='flex: none')


def lieux(noms, i):
    """Les lieux de l'app : Composer, Jouer (et Sculpter, Mixer en mode complet)."""
    b = ''
    for k, n in enumerate(noms):
        on = k == i
        b += B(f'height: 32px; padding: 0 {11 if len(noms) > 2 else 14}px; border-radius: 9px; font-size: 14px; '
               f'font-weight: {680 if on else 560}; '
               f'display: flex; align-items: center; '
               f'{"background: " + K["releve"] + "; color: " + K["blanc"] + "; box-shadow: inset 0 1px 0 " + K["bord"] if on else "color: " + K["legende"]}',
               n, tenu=on)
    return D('display: flex; gap: 2px; flex: none', b)


def manettes(apc=False, mini=False, bcr=False, lies=True, court=False):
    """Dans la barre : les contrôleurs, allumés quand ils sont branchés. Un contrôleur absent n'a que son dessin."""
    def une(ic, nom, on):
        if not on:
            return D(f'width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; '
                     f'justify-content: center; box-shadow: inset 0 0 0 1px {K["filet"]}', icone(ic, K['eteint'], 14))
        return D(f'height: 26px; padding: 0 8px 0 7px; border-radius: 8px; display: flex; align-items: center; '
                 f'gap: 6px; background: {K["releve"]}', icone(ic, K['blanc'], 14),
                 '' if court else T(nom, 11, 650, K['texte']), voyant(K['vert'], True, 6))
    lien = ''
    if sum((apc, mini, bcr)) >= 2:
        lien = icone('lien', K['vert'] if lies else K['eteint'], 13)
    return B('display: flex; align-items: center; gap: 4px; flex: none', une('grille', 'APC', apc),
             une('clavier', 'MiniLab', mini), une('molette', 'BCR32', bcr), lien, nom='Contrôleurs')


def barre(lieu=0, complet=False, position='1.3.1', joue=True, apc=False, mini=False, bcr=False, lies=True,
          projet='Démo', capture=False):
    """La barre : le projet, les lieux, la lecture, le tempo et la tonalité, le mode, les contrôleurs, l'export."""
    noms = ['Composer', 'Jouer', 'Sculpter', 'Mixer'] if complet else ['Composer', 'Jouer']
    lecture = B(f'width: 46px; height: 34px; border-radius: 10px; background: {K["vert"] if joue else K["releve"]}; '
                f'color: {K["encre"] if joue else K["texte"]}; display: flex; align-items: center; '
                f'justify-content: center', icone('arret' if joue else 'lecture', 'currentColor', 16),
                nom='Arrêter' if joue else 'Lire')
    rec_ = B(f'width: 34px; height: 34px; border-radius: 10px; background: {K["rouge"] if capture else K["releve"]}; '
             f'color: {K["encre"] if capture else K["rouge"]}; display: flex; align-items: center; '
             f'justify-content: center', icone('rec', 'currentColor', 14), nom='Garder ce que je joue')
    pos = D('display: flex; align-items: baseline; gap: 1px; min-width: 62px',
            T(position, 20, 650, K['blanc'], 'font-variant-numeric: tabular-nums; letter-spacing: -.01em'))
    tempo = B('display: flex; align-items: baseline; gap: 4px',
              T(TEMPO, 20, 700, K['blanc'], 'letter-spacing: -.01em'), T('BPM', 10, 650, K['legende']))
    ton = B(f'height: 28px; padding: 0 10px; border-radius: 8px; background: {K["releve"]}; display: flex; '
            f'align-items: center; gap: 6px', T(TONALITE, 13, 620), icone('bas', K['legende'], 12))
    gauche = RANG(14, feux(), RANG(8, logo(20), B('display: flex; align-items: center; gap: 5px',
                                                    T(projet, 15, 650), icone('bas', K['legende'], 13))),
                  RANG(2, bouton_nu('annuler', 'Annuler'), bouton_nu('refaire', 'Refaire', K['eteint'])),
                  lieux(noms, lieu))
    milieu = RANG(14, RANG(6, lecture, rec_), pos, tempo, ton)
    droite = RANG(12, pastilles(['Simple', 'Complet'], 1 if complet else 0, K['rose']),
                  manettes(apc, mini, bcr, lies, court=complet),
                  bouton('Exporter', 'sortir', K['rose'], True, 32))
    return D(f'height: 52px; flex: none; display: flex; align-items: center; padding: 0 16px 0 18px; '
             f'gap: {8 if complet else 16}px; '
             f'background: {K["nuit"]}; box-shadow: inset 0 -1px 0 {K["filet"]}; box-sizing: border-box',
             gauche, RESSORT(), milieu, RESSORT(), droite, tag='header')


def fenetre(dedans, par_dessus='', **b):
    """La fenêtre entière, 1440 × 900 : la barre, puis l'écran. par_dessus : une feuille posée devant."""
    return D(f'position: relative; width: {W}px; height: {H}px; overflow: hidden; background: {K["ecran"]}; '
             f'color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; '
             f'-webkit-font-smoothing: antialiased; display: flex; flex-direction: column',
             barre(**b),
             D('flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 14px 16px 16px; gap: 12px; '
               'box-sizing: border-box', dedans, tag='main'),
             par_dessus)


def voile(dedans, haut=52):
    """Ce qui assombrit l'écran derrière une feuille."""
    return D(f'position: absolute; left: 0; right: 0; top: {haut}px; bottom: 0; background: rgba(5, 5, 9, .62); '
             f'display: flex; align-items: center; justify-content: center', dedans)


STYLE = ('body { margin: 0 }\n'
         'button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; '
         'text-align: inherit }\n'
         f'a {{ color: {K["texte"]} }}\n'
         f'a:hover {{ color: {K["blanc"]} }}\n')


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
    with open(os.path.join(apercus, nom + '.html'), 'w') as f:
        f.write(f'<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<title>{esc(titre)}</title>\n'
                f'{POLICE}\n<style>\n{STYLE}{style}</style>\n</head>\n<body>\n'
                f'{corps.replace(".dc.html", ".html")}\n</body>\n</html>\n')
