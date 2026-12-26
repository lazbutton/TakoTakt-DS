#!/usr/bin/env python3
# TakoTakt DS : fabrique les maquettes de l'interface pour la toile Design de
# Claude (« Maquettes TakoTakt DS »), en trois pages : « Compo et Live », deux
# modes que la gâchette R échange (maquettes_modes.py, l'interface de la ROM) ;
# « Proposition », l'interface d'avant les deux modes (maquettes_proposition.py) ;
# et « Interface actuelle », les écrans d'avant elle (ce fichier). Chaque maquette montre
# les deux écrans (256 × 192 chacun) à l'échelle 2, l'un sur l'autre, avec
# 12 px de charnière.
# Tout vient du code, recopié à la main : positions et tailles de
# source/ds/ui.c, teintes et mélanges de source/ds/dessin.h, icônes de
# outils/images.swift, enveloppes et filtre des préréglages de
# source/coeur/synthe.c. Le contenu est celui de la démo, comme les captures
# de l'essai d'interface. Une interface changée dans ui.c ne change pas les
# maquettes : il faut reporter le changement ici.
#
#   python3 outils/maquettes.py
#
# écrit build/maquettes/project/ (canvas.json et un .dc.html par écran, à
# envoyer sur la toile) et build/maquettes/apercu.html : chaque écran actuel,
# sa proposition et sa capture d'essais/captures/ (faire d'abord make -C essais).
# Sur une toile déjà retouchée, n'envoyer que les .dc.html changés : le
# canvas.json d'ici remettrait les écrans à leur place de départ.
import os, math, random, json, datetime, shutil

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(os.path.dirname(ICI), 'build', 'maquettes')
PROJET = os.path.join(RACINE, 'project')
S = 2

C = dict(fond='#111113', panneau='#18181C', case='#222227', case_haute='#303037', trait='#2E2E34',
         trait_fort='#404048', texte='#E8E8EA', second='#A3A3AB', legende='#85858E', ambre='#E9A23B',
         bleu='#7AA2F7', vert='#4CC38A', violet='#C792EA', rouge='#E5534B', cyan='#56CCD6',
         touche='#D8D8DC', noire='#1A1A1E')
PISTES = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie']
COUL = [C['ambre'], C['bleu'], C['vert'], C['violet'], C['cyan']]


def mel(a, b, t):
    a, b = a.lstrip('#'), b.lstrip('#')
    r = []
    for i in (0, 2, 4):
        x, y = int(a[i:i + 2], 16), int(b[i:i + 2], 16)
        r.append(round(x + (y - x) * t / 15))
    return '#%02X%02X%02X' % tuple(r)


# Polices : PETITE 9, TEXTE 11 (Inter Medium), FORTE 12, TITRE 16 (SemiBold), GRANDE 24 (Bold)
F = {'p': (18, 500, 1), 't': (22, 500, 1), 'f': (24, 600, 1), 'ti': (32, 600, 2), 'g': (48, 700, 2)}


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def fcss(f, lh='1.2'):
    taille, graisse, _ = F[f]
    return f'font-size: {taille}px; font-weight: {graisse}; line-height: {lh}'


def div(style, inner=''):
    return f'<div style="{style}">{inner}</div>'


def ab(x, y, w=None, h=None):
    s = f'position: absolute; left: {x * S:g}px; top: {y * S:g}px'
    if w is not None:
        s += f'; width: {w * S:g}px'
    if h is not None:
        s += f'; height: {h * S:g}px'
    return s


def rect(x, y, w, h, col, r=0, extra=''):
    r = min(r, 8, h // 2, w // 2)      # d_arrondi borne le rayon à 8
    rs = f'; border-radius: {r * S}px' if r > 0 else ''
    return div(f'{ab(x, y, w, h)}; background: {col}{rs}{extra}')


def txt(x, y, f, col, s, extra=''):
    return div(f'position: absolute; left: {x * S}px; top: {y * S + F[f][2]}px; {fcss(f)}; color: {col}; '
               f'white-space: nowrap{extra}', esc(s))


def txt_r(xr, y, f, col, s, W=256, extra=''):
    return div(f'position: absolute; right: {(W - xr) * S}px; top: {y * S + F[f][2]}px; {fcss(f)}; color: {col}; '
               f'white-space: nowrap; text-align: right{extra}', esc(s))


def txt_c(x, y, l, f, col, s, extra=''):
    return div(f'position: absolute; left: {x * S}px; top: {y * S + F[f][2]}px; width: {l * S}px; {fcss(f)}; '
               f'color: {col}; white-space: nowrap; text-align: center{extra}', esc(s))


# Icônes : 14 × 14 (outils/images.swift), y retourné (CoreGraphics part du bas).
def _sinus():
    pts = ' '.join(f'{1 + i * 0.5:.2f},{7 - 4.2 * math.sin(i / 24 * 2 * math.pi):.2f}' for i in range(25))
    return f'<polyline points="{pts}" stroke-width="1.6"></polyline>'


def _midi():
    s = '<circle cx="7" cy="7" r="5.5" stroke-width="1.3"></circle>'
    for k in range(5):
        a = k * math.pi / 4
        s += (f'<circle cx="{7 + 3.2 * math.cos(a):.2f}" cy="{6.8 - 2.88 * math.sin(a):.2f}" r="0.9" '
              f'fill="currentColor" stroke="none"></circle>')
    return s


def _pas():
    s = ''
    for i in range(4):
        for yy in (7.5, 2.5):
            s += (f'<rect x="{0.5 + i * 3.4:.1f}" y="{yy}" width="2.6" height="4" rx="0.6" fill="currentColor" '
                  f'stroke="none"></rect>')
    return s


ICONES = {
    'lecture': '<polygon points="3.5,2 12,7 3.5,12" fill="currentColor" stroke="none"></polygon>',
    'arret': '<rect x="3" y="3" width="8" height="8" rx="1.2" fill="currentColor" stroke="none"></rect>',
    'rond': '<circle cx="7" cy="7" r="4" fill="currentColor" stroke="none"></circle>',
    'plus': '<path d="M7 2.5V11.5M2.5 7H11.5" stroke-width="1.6"></path>',
    'moins': '<path d="M2.5 7H11.5" stroke-width="1.6"></path>',
    'corbeille': '<path d="M2 3H12M5.5 3V1.5H8.5V3M3.5 4.5L4.3 12.2H9.7L10.5 4.5M6 10V6M8 10V6" stroke-width="1.3"></path>',
    'ecoute': ('<polygon points="1.5,9 4,9 7.5,12 7.5,2 4,5 1.5,5" fill="currentColor" stroke="none"></polygon>'
               '<path d="M9.62 4.88A3 3 0 0 1 9.62 9.12M10.8 2.86A5.3 5.3 0 0 1 10.8 11.14" stroke-width="1.3"></path>'),
    'wifi': ('<path d="M3.82 8.32A4.5 4.5 0 0 1 10.18 8.32M0.99 5.49A8.5 8.5 0 0 1 13.01 5.49" stroke-width="1.5"></path>'
             '<circle cx="7" cy="11" r="1.4" fill="currentColor" stroke="none"></circle>'),
    'gauche': '<path d="M9 2.5L4.5 7L9 11.5" stroke-width="1.8"></path>',
    'droite': '<path d="M5 2.5L9.5 7L5 11.5" stroke-width="1.8"></path>',
    'pas': _pas(),
    'accords': ('<rect x="1.5" y="9.6" width="8" height="2.4" rx="1" fill="currentColor" stroke="none"></rect>'
                '<rect x="1.5" y="5.8" width="11" height="2.4" rx="1" fill="currentColor" stroke="none"></rect>'
                '<rect x="4.5" y="2" width="6" height="2.4" rx="1" fill="currentColor" stroke="none"></rect>'),
    'son': _sinus(),
    'reglages': ('<path d="M1.5 3H12.5M1.5 7H12.5M1.5 11H12.5" stroke-width="1.4"></path>'
                 '<circle cx="4.5" cy="3" r="1.8" fill="currentColor" stroke="none"></circle>'
                 '<circle cx="9.5" cy="7" r="1.8" fill="currentColor" stroke="none"></circle>'
                 '<circle cx="6" cy="11" r="1.8" fill="currentColor" stroke="none"></circle>'),
    'midi': _midi(),
    'haut': '<path d="M2.5 9L7 4.5L11.5 9" stroke-width="1.8"></path>',
    'bas': '<path d="M2.5 5L7 9.5L11.5 5" stroke-width="1.8"></path>',
    'effacer': ('<path d="M1 7L4.5 2.5H13V11.5H4.5Z" stroke-width="1.3"></path>'
                '<path d="M6.5 9L10.5 5M10.5 9L6.5 5" stroke-width="1.3"></path>'),
}


def svg_icone(nom):
    return (f'<svg width="28" height="28" viewBox="0 0 14 14" fill="none" stroke="currentColor" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONES[nom]}</svg>')


def ico(nom, x, y, col):
    return div(f'{ab(x, y, 14, 14)}; color: {col}', svg_icone(nom))


# Boutons (bouton() de ui.c) : normal, plein, allumé, discret
def bouton(x, y, l, h, style='normal', icone=None, texte=None, focus=False, label=None, r=4):
    fond, encre = {
        'plein': (C['texte'], C['fond']),
        'allume': (mel(C['case'], C['ambre'], 5), C['ambre']),
        'discret': (C['fond'], C['second']),
        'normal': (C['case'], C['texte']),
    }[style]
    if focus and style not in ('plein', 'allume'):
        fond = C['case_haute']
    ombre = ''
    if focus:
        ombre = f'; box-shadow: inset 0 0 0 2px {C["second"] if style == "plein" else C["trait_fort"]}'
    contenu = ''
    if icone:
        contenu += svg_icone(icone)
    if texte:
        contenu += f'<span>{esc(texte)}</span>'
    aria = f' aria-label="{esc(label)}"' if label else ''
    return (f'<button type="button"{aria} style="{ab(x, y, l, h)}; box-sizing: border-box; margin: 0; padding: 0; '
            f'border: 0; border-radius: {r * S}px; background: {fond}; color: {encre}; display: flex; '
            f'align-items: center; justify-content: center; gap: 10px; font-family: inherit; {fcss("t")}; '
            f'white-space: nowrap{ombre}">{contenu}</button>')


def pct(v):
    return f'{v * 100:.1f}%'


# Une case de réglage (cellule() de ui.c), haute de 30
def jauge(j, coul):
    if j is None:
        return ''
    if j[0] == 'seg':
        n, k = j[1], j[2]
        segs = ''.join(div(f'flex: 1; height: 4px; border-radius: 2px; background: {coul if i == k else C["trait_fort"]}')
                       for i in range(n))
        return div('display: flex; gap: 4px; margin-top: 1px', segs)
    v = j[1]
    o = j[2] if len(j) > 2 else None
    o0 = 0 if o is None else o
    lo, hi = min(o0, v), max(o0, v)
    s = ''
    if hi > lo:
        s += div(f'position: absolute; left: {pct(lo)}; top: 0; width: {pct(hi - lo)}; height: 4px; background: {coul}')
    if o is not None:
        s += div(f'position: absolute; left: calc({pct(o)} - 1px); top: -2px; width: 2px; height: 8px; '
                 f'background: {C["second"]}')
    s += div(f'position: absolute; left: calc({pct(v)} - {6 * v:.1f}px); top: -2px; width: 6px; height: 8px; '
             f'border-radius: 2px; background: {C["texte"]}')
    return div(f'position: relative; height: 4px; margin-top: 1px; border-radius: 2px; background: {C["trait_fort"]}', s)


def case(nom, val, j, coul, focus=False, actif=True, petite=False):
    fond = C['case_haute'] if focus else C['panneau']
    ombre = f'; box-shadow: inset 0 0 0 2px {C["trait_fort"]}' if focus else ''
    lab = C['second'] if focus else C['legende']
    vc = C['texte'] if actif else C['legende']
    vt = 18 if petite else 22
    return div(f'box-sizing: border-box; height: 60px; min-width: 0; padding: 3px 10px 0; border-radius: 8px; '
               f'background: {fond}{ombre}; display: flex; flex-direction: column; overflow: hidden',
               div(f'height: 20px; font-size: 18px; font-weight: 500; line-height: 20px; color: {lab}; white-space: nowrap',
                   esc(nom))
               + div(f'height: 26px; font-size: {vt}px; font-weight: 500; line-height: 26px; color: {vc}; '
                     f'white-space: nowrap; overflow: hidden', esc(val))
               + (jauge(j, coul) if actif else ''))


def grille(x, y, w, cases, cols=4, gap_r=2, gap_c=1, colonnes=None):
    gc = colonnes or f'repeat({cols}, minmax(0, 1fr))'
    return div(f'{ab(x, y, w)}; display: grid; grid-template-columns: {gc}; gap: {gap_r * S}px {gap_c * S}px',
               ''.join(cases))


# Éléments communs

def entete(lecture=False, tempo='118,0', position='', ext=False, wifi='eteint', midi='arret', cpu='62 %',
           message=None):
    h = rect(0, 0, 256, 21, C['panneau']) + rect(0, 21, 256, 1, C['trait'])
    if message:
        h = rect(0, 0, 256, 21, mel(C['panneau'], C['ambre'], 3)) + rect(0, 21, 256, 1, C['trait'])
        h += rect(6, 7, 6, 6, C['ambre'], 3)
        h += txt(18, 3, 't', C['texte'], message)
        return div('position: absolute; left: 0; top: 0; width: 512px; height: 44px', h)
    h += ico('lecture' if lecture else 'arret', 6, 4, C['vert'] if lecture else C['legende'])
    bf, be = (mel(C['case'], C['bleu'], 5), C['bleu']) if ext else (C['case'], C['second'])
    g = (f'<span style="{fcss("ti")}; color: {C["texte"]}">{esc(tempo)}</span>'
         f'<span style="margin-left: 6px; {fcss("p")}; color: {C["legende"]}">BPM</span>'
         f'<span style="position: relative; top: -4px; margin-left: 8px; display: inline-block; width: 48px; '
         f'height: 24px; border-radius: 6px; background: {bf}; {fcss("p", "24px")}; color: {be}; '
         f'text-align: center">{"EXT" if ext else "INT"}</span>')
    if position:
        g += (f'<span style="position: relative; top: -2px; margin-left: 16px; {fcss("f")}; '
              f'color: {C["texte"]}">{esc(position)}</span>')
    h += div('position: absolute; left: 48px; top: 2px; display: flex; align-items: baseline; white-space: nowrap', g)
    h += ico('wifi', 170, 4, {'connecte': C['vert'], 'recherche': C['ambre']}.get(wifi, C['trait_fort']))
    h += ico('midi', 187, 4, C['vert'] if midi == 'ouverte' else C['trait_fort'])
    h += div(f'position: absolute; right: 12px; top: 13px; {fcss("p")}; white-space: nowrap',
             f'<span style="color: {C["legende"]}">CPU </span><span style="color: {C["second"]}">{esc(cpu)}</span>')
    return div('position: absolute; left: 0; top: 0; width: 512px; height: 44px', h)


def sortie(voix=0, permises=8, g=0, d=0, sonne='0000'):
    y0 = 152
    s = rect(4, y0, 200, 37, C['panneau'], 4) + txt(10, y0 + 2, 'p', C['legende'], 'Sortie')
    for c, n in enumerate((g, d)):
        segs = ''
        for i in range(38):
            col = C['rouge'] if i >= 35 else (C['ambre'] if i >= 29 else C['vert'])
            segs += div(f'width: 8px; height: 12px; background: {col if i < n else mel(C["panneau"], col, 2)}')
        s += div(f'{ab(10, y0 + 17 + c * 10)}; display: flex; gap: 2px', segs)
    s += rect(206, y0, 46, 37, C['panneau'], 4)
    s += div(f'{ab(212, y0 + 2)}; display: flex; align-items: baseline; white-space: nowrap',
             f'<span style="{fcss("f")}; color: {C["texte"]}">{voix}</span>'
             f'<span style="margin-left: 4px; {fcss("p")}; color: {C["legende"]}">/{permises} voix</span>')
    for t in range(4):
        s += rect(212 + t * 9, y0 + 24, 6, 6, COUL[t] if sonne[t] == '1' else mel(C['panneau'], COUL[t], 4), 3)
    return s


NOMS_PAGES = [('Pas', 'pas'), ('Accords', 'accords'), ('Son', 'son'), ('Réglages', 'reglages')]


def onglets(page, lecture=False):
    s = rect(0, 162, 256, 30, C['panneau']) + rect(0, 162, 256, 1, C['trait'])
    b = ''
    for i, (nom, icone) in enumerate(NOMS_PAGES):
        choisi = nom == page
        c = C['texte'] if choisi else C['legende']
        fond = C['case'] if choisi else 'transparent'
        cur = ' aria-current="page"' if choisi else ''
        b += (f'<button type="button"{cur} style="box-sizing: border-box; width: 102px; height: 50px; margin: 0; '
              f'padding: 2px 0 0; border: 0; border-radius: 10px; background: {fond}; color: {c}; display: flex; '
              f'flex-direction: column; align-items: center; gap: 0; font-family: inherit">'
              f'{svg_icone(icone)}<span style="{fcss("p")}; margin-top: 0">{esc(nom)}</span></button>')
    s += f'<nav aria-label="Pages" style="position: absolute; left: 4px; top: 330px; display: flex; gap: 2px">{b}</nav>'
    fond = mel(C['case'], C['vert'], 6) if lecture else C['case']
    s += bouton(212, 166, 41, 22, 'normal', 'arret' if lecture else 'lecture', label='Arrêt' if lecture else 'Lecture',
                r=6).replace(f'background: {C["case"]}; color: {C["texte"]}',
                             f'background: {fond}; color: {C["vert"] if lecture else C["texte"]}')
    return s


def pastilles(piste, sonne='00000', muet='', attente=''):
    s = ''
    for t, nom in enumerate(PISTES):
        x, l = 4 + t * 50, (50 if t == 4 else 49)
        choisi = t == piste
        m = muet and muet[t] == '1'
        pt = C['legende'] if m else (C['texte'] if sonne[t] == '1' else COUL[t])
        enc = C['legende'] if m else (C['texte'] if choisi else C['second'])
        barre = (f'; text-decoration: line-through; text-decoration-color: {C["rouge"]}; '
                 f'text-decoration-thickness: 2px') if m else ''
        cadre = f'; box-shadow: inset 0 0 0 2px {C["ambre"]}' if attente and attente[t] == '1' else ''
        s += div(f'{ab(x, 2, l - 1, 18)}; border-radius: 10px; background: {C["case_haute"] if choisi else C["panneau"]}'
                 f'{cadre}',
                 rect(4, 6, 5, 5, pt, 2)
                 + div(f'position: absolute; left: 24px; top: 7px; {fcss("p")}; color: {enc}; white-space: nowrap{barre}',
                       esc(nom)))
    return s


def sections(sec):
    s = ''
    for i, nom in enumerate(['Lecture', 'Pistes', 'MIDI', 'Projet']):
        choisi = nom == sec
        s += div(f'{ab(4 + i * 62, 2, 61 if i == 3 else 60, 18)}; border-radius: 10px; '
                 f'background: {C["case_haute"] if choisi else C["panneau"]}; {fcss("p", "36px")}; '
                 f'color: {C["texte"] if choisi else C["legende"]}; text-align: center', esc(nom))
    return s


# La progression de la démo : Am Am F Fmaj9 · Am Am7 F Fmaj9 · Dm Dm F F · Bbmaj7 Am/E F Fmaj9
DEMO = [(8, 'Am', 'i', 'g'), (4, 'F', '', 'c'), (4, 'F', '', 'c'), (4, 'A', '', 'c'), (4, 'A', '', 'c'),
        (4, 'F', '', 'c'), (4, 'F', '', 'c'), (8, 'Dm', '', 'g'), (8, 'F', 'VI', 'g'), (4, 'A#', '', 'cp'),
        (4, 'A', '', 'c'), (4, 'F', '', 'c'), (4, 'F', '', 'c')]


def frise(y0, H, courant=-1, choisi=-1, tete=-1):
    s = ''
    acc = 0
    for i, (d, nom, deg, mode) in enumerate(DEMO):
        xa = 4 + acc * 248 // 64
        acc += d
        xb = 4 + acc * 248 // 64
        boite = xb - xa - 2
        c = i == courant
        fond = C['ambre'] if c else mel(C['case'], C['ambre'], 6 if i == choisi else 3)
        enc = C['fond'] if c else C['ambre']
        f = 'p' if mode == 'cp' else 't'
        contenu = f'<span style="{fcss(f)}; color: {enc}">{esc(nom)}</span>'
        if deg:
            contenu += (f'<span style="margin-left: 8px; {fcss("p")}; '
                        f'color: {C["fond"] if c else C["second"]}">{esc(deg)}</span>')
        just = 'center' if mode.startswith('c') else 'flex-start'
        pad = '0' if just == 'center' else '0 0 0 8px'
        s += div(f'{ab(xa, y0, boite, H)}; box-sizing: border-box; padding: {pad}; border-radius: 8px; '
                 f'background: {fond}; display: flex; align-items: center; justify-content: {just}; '
                 f'overflow: hidden; white-space: nowrap',
                 div('display: flex; align-items: baseline', contenu))
    if tete >= 0:
        s += rect(tete, y0 - 2, 2, H + 4, C['texte'])
    return s


def titre_piste(t, nom, droite, apres=None, y=25):
    s = rect(6, y + 5, 7, 7, COUL[t], 3)
    g = f'<span style="{fcss("f")}; color: {C["texte"]}">{esc(nom)}</span>'
    if apres:
        g += apres
    s += div(f'position: absolute; left: 34px; top: {y * S + 1}px; display: flex; align-items: baseline; white-space: nowrap', g)
    if droite:
        s += txt_r(250, y + 2, 'p', C['second'], droite)
    return s


def connexion(etat='eteint'):
    v = {
        'eteint': [('Éteint', 'legende'), ('192.168.1.10 : 5004', 'legende'), ('Arrêtée', 'legende'),
                   ('Interne · 118 BPM · envoyée au Mac', 'vert'), ('0 reçu · 0 envoyé · horloge 0', 'legende')],
        'recherche': [('Recherche…', 'ambre'), ('192.168.1.10 : 5004', 'legende'), ('Arrêtée', 'legende'),
                      ('Interne · 118 BPM · envoyée au Mac', 'vert'), ('0 reçu · 0 envoyé · horloge 0', 'legende')],
        'connecte': [('Connecté · DS 192.168.1.42', 'vert'), ('192.168.1.10 : 5004 · Session 1', 'vert'),
                     ('Ouverte · 2,3 ms', 'vert'), ('Interne · 118 BPM · envoyée au Mac', 'vert'),
                     ('1 reçu · 0 envoyé · horloge 0', 'vert')],
    }[etat]
    s = ''
    for i, nom in enumerate(['Wi-Fi', 'Mac', 'Session', 'Horloge', 'MIDI']):
        y = 25 + 14 * i
        s += txt(6, y, 'p', C['legende'], nom)
        s += rect(58, y + 4, 5, 5, C[v[i][1]], 2)
        s += txt(68, y - 1, 't', C['texte'], v[i][0], '; max-width: 368px; overflow: hidden')
    if etat == 'connecte':
        s += div(f'{ab(6, 96, 30, 11)}; border-radius: 6px; background: {mel(C["case"], C["bleu"], 5)}; '
                 f'{fcss("p", "22px")}; color: {C["bleu"]}; text-align: center', 'reçu')
        s += txt(40, 95, 'p', C['second'], 'C3 · 90 · can 1')
    else:
        s += txt(6, 95, 'p', C['trait_fort'], 'Aucun message MIDI')
    s += txt(6, 121, 'p', C['legende'], 'Processeur')
    x = 62
    for part, col in ((50, 'vert'), (10, 'bleu'), (2, 'violet')):
        l = part * 188 // 100
        s += rect(x, 124, l, 6, C[col])
        x += l
    s += rect(x, 124, 250 - x, 6, C['trait'])
    s += txt(6, 134, 'p', C['second'], 'son 50 · écran 10 · réseau 2 · libre 38 %  ·  décrochages 0')
    return s


# Pas (dessiner_pas)
def pas(i, coul, on=False, dur=1, vel=100, prob=100, focus=False, joue=False, dans=True, texte_pas=None):
    if not dans:
        fond, enc = C['panneau'], C['trait_fort']
    elif on:
        fond, enc = mel(C['case'], coul, 7 + vel * 8 // 127), C['fond']
    else:
        fond, enc = (C['case_haute'], C['second']) if i % 4 == 0 else (C['case'], C['legende'])
    ombre = f'; box-shadow: inset 0 0 0 2px {C["texte"]}' if focus else ''
    s = ''
    if joue:
        s += div(f'position: absolute; left: 6px; top: 4px; width: 46px; height: 4px; border-radius: 2px; '
                 f'background: {C["texte"]}')
    if not on or not dans:
        s += div(f'position: absolute; left: 8px; top: 13px; {fcss("p")}; color: {enc}', str(i + 1))
    else:
        if texte_pas:
            s += div(f'position: absolute; left: 8px; top: 9px; {fcss("t")}; color: {enc}', esc(texte_pas))
        else:
            s += div(f'position: absolute; left: 8px; top: 16px; width: 10px; height: 10px; border-radius: 4px; '
                     f'background: {enc}')
        d = (f'×{dur}' if dur > 1 else '') + ('?' if prob < 100 else '')
        if d:
            s += div(f'position: absolute; right: 6px; top: 27px; {fcss("p")}; color: {enc}', d)
        s += div(f'position: absolute; left: 6px; top: 44px; width: {2 * (23 * vel // 127)}px; height: 4px; '
                 f'background: {enc}')
    return div(f'position: relative; height: 52px; border-radius: 8px; background: {fond}{ombre}; overflow: hidden', s)


def grille_pas(cases):
    return div(f'{ab(4, 24, 248)}; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px',
               ''.join(cases))


# Écrans

def ecran(haut, bas, titre):
    return (f'<main aria-label="{esc(titre)}" style="position: relative; width: 512px; height: 780px; '
            f'background: #000000; font-family: Inter, system-ui, sans-serif; overflow: hidden">'
            f'<section aria-label="Écran du haut" style="position: absolute; left: 0; top: 0; width: 512px; '
            f'height: 384px; background: {C["fond"]}; overflow: hidden">{haut}</section>'
            f'<section aria-label="Écran du bas" style="position: absolute; left: 0; top: 396px; width: 512px; '
            f'height: 384px; background: {C["fond"]}; overflow: hidden">{bas}</section></main>')


ACC_PAS = {0: 3, 3: 2, 6: 3, 10: 2, 12: 4}     # la piste Accords de la démo : pas → durée


def bas_pas(focus=0, joue=-1, sonne='00000', attente=''):
    s = pastilles(0, sonne, attente=attente)
    s += grille_pas([pas(i, C['ambre'], on=i in ACC_PAS, dur=ACC_PAS.get(i, 1), focus=i == focus, joue=i == joue)
                     for i in range(16)])
    s += txt(6, 80, 'p', C['legende'], 'Pas 1  ·  Accords  ·  Am')
    s += bouton(188, 79, 64, 14, 'discret', 'corbeille', label='Effacer les pas')
    a = C['ambre']
    s += grille(4, 95, 248, [
        case('Note', '—', None, a, actif=False), case('Vélocité', '100', ('bar', 99 / 126), a),
        case('Durée', '3 pas', ('bar', 2 / 15), a), case('Chance', '100 %', ('bar', 1), a),
        case('Longueur', '16 pas', ('bar', 1), a), case('Octave', '0', ('seg', 7, 3), a),
        case('Égrenage', 'Non', ('seg', 4, 0), a), case('Canal', '1', ('bar', 0), a)], gap_r=2)
    s += onglets('Pas', lecture=joue >= 0)
    return s


def haut_piste(lecture=False, courant=-1, tete=-1):
    s = titre_piste(0, 'Accords', 'Pas 1',
                    f'<span style="margin-left: 12px; {fcss("p")}; color: {C["legende"]}">sur</span>'
                    f'<span style="margin-left: 6px; {fcss("p")}; color: {C["ambre"]}">Am</span>')
    s += rect(28, 42, 228, 78, C['panneau'], 4)
    s += rect(30, 44, 14, 74, C['case'])
    for b in range(1, 4):
        s += rect(30 + 56 * b, 44, 1, 74, C['trait'])
    s += rect(30, 85, 224, 1, C['trait'])
    s += txt_r(26, 78, 'p', C['legende'], 'C3')
    col = mel(C['case'], C['ambre'], 13)
    for i, d in ACC_PAS.items():
        for y in (57, 81, 99):
            s += rect(31 + 14 * i, y, 14 * d - 2, 5, col)
    if courant >= 0:
        s += rect(30 + courant * 14, 44, 2, 74, C['texte'])
    s += frise(126, 20, courant=0 if lecture else -1, tete=tete)
    return s


def ecran_accueil():
    h = ''
    x0, y0, cote, pad, ecart = 72, 22, 112, 20, 6
    marge = (cote - 4 * pad - 3 * ecart) // 2
    h += rect(x0, y0, cote, cote, '#1C1C21', 24)
    h += rect(x0 + marge - 3, y0 + marge - 3, 4 * pad + 3 * ecart + 6, pad + 6, mel(C['fond'], C['ambre'], 2), 8)
    h += rect(x0 + marge + pad + ecart - 3, y0 + marge - 3, 2 * pad + ecart + 6, 4 * pad + 3 * ecart + 6,
              mel(C['fond'], C['ambre'], 2), 8)
    for r in range(4):
        for c in range(4):
            allume = r == 0 or c in (1, 2)
            h += rect(x0 + marge + c * (pad + ecart), y0 + marge + r * (pad + ecart), pad, pad,
                      C['ambre'] if allume else C['case'], 5)
    h += txt_c(0, y0 + cote + 10, 256, 'g', C['texte'], 'TakoTakt')
    h += txt_c(0, y0 + cote + 38, 256, 'p', C['legende'], 'Synthé, accords, séquenceur')
    return ecran(h, bas_pas(focus=0), 'Accueil')


def ecran_pas():
    h = entete(lecture=True, position='2.4.4')
    h += haut_piste(lecture=True, courant=15, tete=34)
    h += sortie(5, 8, 31, 31, '1001')
    return ecran(h, bas_pas(focus=-1, joue=15, sonne='10010'), 'Pas · en lecture')


def ecran_pas_coupures():
    # L tenu + toucher Basse et Arpège : coupées au premier temps de la mesure suivante (cadre ambre)
    h = entete(message='Batterie : coupure annulée')
    h += haut_piste(lecture=True, courant=3, tete=7)
    h += sortie(7, 8, 30, 30, '1111')
    return ecran(h, bas_pas(focus=-1, joue=3, sonne='11110', attente='01100'), 'Pas · coupures en attente')


def ecran_accords():
    h = entete()
    h += div(f'position: absolute; left: 12px; top: 46px; display: flex; align-items: baseline; white-space: nowrap',
             f'<span style="{fcss("g")}; color: {C["ambre"]}">Am</span>'
             f'<span style="position: relative; top: 4px; margin-left: 16px; {fcss("ti")}; color: {C["legende"]}">i</span>')
    h += txt(187, 27, 'p', C['legende'], 'Accord 1 / 13')
    h += txt_r(250, 39, 'p', C['second'], '8 temps')
    h += div(f'position: absolute; left: 14px; top: 113px; display: flex; gap: 20px; {fcss("t")}; white-space: nowrap',
             f'<span style="color: {C["ambre"]}">R</span><span style="color: {C["second"]}">3m</span>'
             f'<span style="color: {C["second"]}">5</span>')
    # Clavier : 3 octaves depuis C2, A2 (fondamentale), C3 et E3
    blanches = [0, 2, 4, 5, 7, 9, 11]
    dans = {5: 'racine', 7: 'dans', 9: 'dans'}
    for k in range(21):
        etat = dans.get(k)
        col = C['ambre'] if etat == 'racine' else (mel(C['touche'], C['ambre'], 9) if etat else C['touche'])
        h += rect(12 + k * 11, 74, 10, 34, col, 2)
    for k in range(1, 21):
        if (k % 7) in (0, 3):     # pas de noire avant C et F
            continue
        h += rect(12 + k * 11 - 4, 74, 7, 21, C['noire'], 2)
    h += txt(6, 112, 'p', C['legende'], 'Ensuite, souvent')
    for i, n in enumerate(['Dm', 'Em', 'F', 'Bdim']):
        h += rect(92 + i * 41, 109, 39, 16, C['case'], 4) + txt(95 + i * 41, 109, 'p', C['texte'], n)
    h += frise(128, 18, choisi=0)
    h += sortie()

    b = div(f'{ab(6, 5)}; width: 284px; {fcss("p")}; color: {C["second"]}; white-space: nowrap; overflow: hidden',
            'A mineur  ·  13 accords  ·  64 temps')
    b += bouton(152, 3, 24, 18, 'discret', 'ecoute', label='Écouter')
    b += bouton(177, 3, 24, 18, 'discret', 'rond', label='Apprendre')
    b += bouton(202, 3, 24, 18, 'discret', 'plus', label='Insérer')
    b += bouton(227, 3, 26, 18, 'discret', 'corbeille', label='Supprimer')
    prog = [('A', 'm'), ('F', ''), ('F', 'maj9'), ('A', 'm'), ('A', 'm7'), ('F', ''), ('F', 'maj9'), ('D', 'm'),
            ('F', ''), ('A#', 'maj7'), ('A', 'm'), ('F', ''), ('F', 'maj9')]
    cases_acc = []
    for i in range(16):
        if i < len(prog):
            fond = mel(C['case'], C['ambre'], 6 if i == 0 else 3)
            ombre = f'; box-shadow: inset 0 0 0 2px {C["texte"]}' if i == 0 else ''
            cases_acc.append(div(f'position: relative; height: 44px; border-radius: 8px; background: {fond}{ombre}; overflow: hidden',
                                 div(f'position: absolute; left: 6px; top: -1px; {fcss("t")}; color: {C["ambre"]}', esc(prog[i][0]))
                                 + div(f'position: absolute; left: 6px; top: 21px; {fcss("p")}; color: {C["second"]}', esc(prog[i][1]))))
        elif i == len(prog):
            cases_acc.append(div(f'position: relative; height: 44px; border-radius: 8px; background: {C["panneau"]}; color: {C["legende"]}',
                                 div('position: absolute; left: 16px; top: 8px', svg_icone('plus'))))
        else:
            cases_acc.append(div(f'height: 44px; border-radius: 8px; background: {C["panneau"]}'))
    b += div(f'{ab(4, 24, 248)}; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 2px 4px',
             ''.join(cases_acc))
    degres = [('i', 'Am'), ('ii°', 'Bdim'), ('III', 'C'), ('iv', 'Dm'), ('v', 'Em'), ('VI', 'F'), ('VII', 'G')]
    cd = []
    for d, (g, n) in enumerate(degres):
        egal = d == 0
        fond = mel(C['case'], C['ambre'], 5) if egal else C['case']
        cd.append(div(f'position: relative; height: 44px; border-radius: 8px; background: {fond}; overflow: hidden',
                      div(f'position: absolute; left: 0; right: 0; top: -1px; {fcss("t")}; color: {C["ambre"] if egal else C["texte"]}; text-align: center', esc(g))
                      + div(f'position: absolute; left: 0; right: 0; top: 21px; {fcss("p")}; color: {C["legende"]}; text-align: center', esc(n))))
    b += div(f'{ab(4, 72, 215)}; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px', ''.join(cd))
    b += bouton(221, 72, 31, 22, 'normal', texte='7e')
    a = C['ambre']
    b += grille(4, 97, 248, [
        case('Fondam.', 'A', ('bar', 9 / 11), a), case('Qualité', 'm', ('bar', 1 / 20), a),
        case('Renvers.', 'Non', ('seg', 4, 0), a), case('Voicing', 'Serré', ('seg', 4, 0), a),
        case('Octave', '2', ('seg', 7, 2), a), case('Durée', '8 temps', ('bar', 7 / 15), a),
        case('Tonalité', 'A', ('bar', 9 / 11), a), case('Gamme', 'Mineur', ('seg', 7, 1), a)], gap_r=1)
    b += onglets('Accords')
    return ecran(h, b, 'Accords')


def enveloppe_pts(a, d, s_, r):
    x, bas, hauteur = 12, 102, 44
    wa, wd, ws, wr = 4 + a * 24 // 127, 4 + d * 24 // 127, 18, 4 + r * 24 // 127
    ys = bas - s_ * hauteur // 127
    return [(x, bas), (x + wa, bas - hauteur), (x + wa + wd, ys), (x + wa + wd + ws, ys), (x + wa + wd + ws + wr, bas)]


def courbe_filtre(coupure, reso, genre=0):
    x0, L, haut0, H = 136, 110, 56, 48
    note = 20 + coupure * 112 / 127
    fc = min(440 * 2 ** ((note - 69) / 12), 0.45 * 32768)
    k = 2 - reso * 1.92 / 127
    y0db = haut0 + 18
    xc = x0 + int(math.log2(fc / 20) / 9.643856 * (L - 1))
    pts = []
    wv = 20 / fc
    for i in range(L):
        w2 = wv * wv
        re, im = 1 - w2, k * wv
        den = re * re + im * im
        m2 = 1 / den if genre == 0 else (w2 / den if genre == 1 else w2 * w2 / den)
        db = 10 * math.log10(m2 + 1e-12)
        y = max(haut0, min(haut0 + H - 1, y0db - int(db)))
        pts.append((x0 + i, y))
        wv *= 1.0634495
    return xc, y0db, pts


def haut_son(t, preset, droite, params, filtre_txt, lfo_txt, lfo_bas):
    c = COUL[t]
    p = params
    apres = f'<span style="margin-left: 12px; {fcss("p")}; color: {C["second"]}">{esc(preset)}</span>'
    s = titre_piste(t, PISTES[t] if t != 9 else 'Instrument', droite, apres)
    # Enveloppes
    s += rect(4, 42, 122, 66, C['panneau'], 4)
    s += txt(10, 43, 'p', C['legende'], 'Enveloppes')
    s += txt_r(88, 43, 'p', c, 'ampli')
    s += txt_r(120, 43, 'p', mel(C['panneau'], c, 8), 'filtre')
    fpts = enveloppe_pts(p['FA'], p['FD'], p['FS'], p['FR'])
    apts = enveloppe_pts(p['AA'], p['AD'], p['AS'], p['AR'])
    poly = lambda pts: ' '.join(f'{x * 2 - 8:g},{y * 2 - 84 - 1:g}' for x, y in pts)
    s += (f'<svg aria-hidden="true" width="244" height="132" viewBox="0 0 244 132" style="position: absolute; '
          f'left: 8px; top: 84px; overflow: visible">'
          f'<polyline points="{poly(fpts)}" fill="none" stroke="{mel(C["panneau"], c, 7)}" stroke-width="4" '
          f'stroke-linejoin="round"></polyline>'
          f'<polyline points="{poly(apts)}" fill="none" stroke="{c}" stroke-width="4" stroke-linejoin="round"></polyline>'
          f'</svg>')
    # Filtre
    s += rect(130, 42, 122, 66, C['panneau'], 4)
    s += txt(136, 43, 'p', C['legende'], filtre_txt)
    xc, y0db, pts = courbe_filtre(p['COUPURE'], p['RESO'])
    rel = lambda x, y: (x * 2 - 260, y * 2 - 84)
    aire = ' '.join(f'{rel(x, y)[0]:g},{rel(x, y)[1]:g} {rel(x + 1, y)[0]:g},{rel(x + 1, y)[1]:g}' for x, y in pts)
    x_fin = rel(136 + 110, 0)[0]
    aire = f'{rel(136, 104)[0]:g},{rel(136, 104)[1]:g} ' + aire + f' {x_fin:g},{rel(0, 104)[1]:g}'
    ligne = ' '.join(f'{rel(x, y)[0] + 1:g},{rel(x, y)[1] + 1:g}' for x, y in pts)
    s += (f'<svg aria-hidden="true" width="244" height="132" viewBox="0 0 244 132" style="position: absolute; '
          f'left: 260px; top: 84px">'
          f'<rect x="12" y="{y0db * 2 - 84}" width="220" height="2" fill="{C["trait"]}"></rect>'
          f'<rect x="{xc * 2 - 260}" y="28" width="2" height="96" fill="{C["trait_fort"]}"></rect>'
          f'<polygon points="{aire}" fill="{mel(C["panneau"], c, 3)}"></polygon>'
          f'<polyline points="{ligne}" fill="none" stroke="{c}" stroke-width="2"></polyline></svg>')
    # LFO
    s += rect(4, 112, 248, 36, C['panneau'], 4)
    s += (f'<svg aria-hidden="true" width="120" height="48" viewBox="0 0 120 48" style="position: absolute; '
          f'left: 18px; top: 236px"><polyline points="2,44 58,4 114,44" fill="none" stroke="{c}" '
          f'stroke-width="2"></polyline></svg>')
    s += txt(76, 114, 't', C['texte'], lfo_txt)
    s += txt(76, 131, 'p', C['legende'], lfo_bas)
    return s


PAD = dict(FA=85, FD=95, FS=60, FR=95, AA=80, AD=90, AS=100, AR=95, COUPURE=60, RESO=20)
PLUCK = dict(FA=0, FD=68, FS=0, FR=60, AA=0, AD=78, AS=0, AR=72, COUPURE=45, RESO=40)


def piano(coul, notes=()):
    s = ''
    for k in range(14):
        s += rect(9 + k * 17, 133, 16, 26, coul if ('b', k) in notes else C['touche'], 3)
    for k in range(13):
        if k % 7 in (2, 6):
            continue
        s += rect(9 + (k + 1) * 17 - 6, 132, 10, 18, coul if ('n', k) in notes else C['noire'], 2)
    return s


def bas_son(t, preset, groupe, cases_, notes=(), sonne='00000', lecture=False):
    c = COUL[t]
    s = pastilles(t, sonne)
    s += bouton(4, 24, 22, 20, 'normal', 'gauche', label='Préréglage précédent')
    s += div(f'{ab(27, 24, 128, 20)}; border-radius: 8px; background: {C["panneau"]}; {fcss("t", "40px")}; '
             f'color: {C["texte"]}; text-align: center; white-space: nowrap', esc(preset))
    s += bouton(156, 24, 22, 20, 'normal', 'droite', label='Préréglage suivant')
    s += bouton(184, 24, 20, 20, 'normal', 'moins', label='Octave plus bas')
    s += txt_c(205, 26, 26, 't', C['second'], 'C2')
    s += bouton(232, 24, 20, 20, 'normal', 'plus', label='Octave plus haut')
    for g, nom in enumerate(['Osc', 'Filtre', 'Env', 'LFO', 'Plus']):
        choisi = nom == groupe
        s += div(f'{ab(4 + g * 50, 47, 48 if g == 4 else 49, 17)}; border-radius: 8px; '
                 f'background: {C["case_haute"] if choisi else C["panneau"]}; {fcss("p", "34px")}; '
                 f'color: {c if choisi else C["legende"]}; text-align: center', nom)
    s += grille(4, 67, 248, cases_, gap_r=1)
    s += piano(c, notes)
    s += onglets('Son', lecture)
    return s


def cases_osc(c):
    return [case('Osc 1', 'Scie', ('seg', 5, 0), c, focus=True), case('Osc 2', 'Scie', ('seg', 5, 0), c),
            case('Demi-t.', '0', ('bar', 0.5, 0.5), c), case('Désacc.', '+8c', ('bar', 0.56, 0.5), c),
            case('Mix 1-2', '64', ('bar', 64 / 127), c), case('Largeur', '0', ('bar', 0), c),
            case('Glisse', 'Non', ('bar', 0), c), case('Jeu', 'Poly', ('seg', 3, 0), c)]


def cases_plus(c, focus=True):
    return [case('Mode', 'Mix', ('seg', 4, 0), c, focus=focus), case('FM', '0', ('bar', 0), c),
            case('Env mod', '0', ('bar', 0.5, 0.5), c), case('Sub', '0', ('bar', 0), c),
            case('Unisson', 'Non', ('seg', 4, 0), c), case('Écart', '16c', ('bar', 0.32), c),
            case('Stéréo', '90', ('bar', 90 / 127), c), case('Trémolo', '0', ('bar', 0), c)]


def ecran_son():
    h = entete()
    h += haut_son(0, 'Pad chaud', 'Scie + Scie · Poly', PAD, 'Passe-bas 552Hz', 'LFO Tri. · 0,33Hz',
                  'vibrato 0 · filtre 10 · largeur 0')
    h += sortie()
    return ecran(h, bas_son(0, 'Pad chaud', 'Osc', cases_osc(C['ambre'])), 'Son · Osc')


def ecran_son_plus():
    h = entete()
    h += haut_son(2, 'Pluck', 'Scie + Carré +12 · Poly', PLUCK, 'Passe-bas 257Hz', 'LFO Tri. · 0,05Hz',
                  'vibrato 0 · filtre 0 · largeur 0')
    h += sortie(1, 8, 4, 2, '0000')
    return ecran(h, bas_son(2, 'Pluck', 'Plus', cases_plus(C['vert'])), 'Son · Plus (Arpège)')


# Batterie
KICK, CAISSE, CHARLEY = {0, 4, 8, 12}, {4, 12}, {2, 6, 10, 14, 15}


def haut_batterie(courant=-1, tete=-1, pas_choisi=2, coupe=-1):
    c = COUL[4]
    s = titre_piste(4, 'Batterie', 'Caisse Claire · pas 3')
    x0, cw, y0, rh = 58, 12, 46, 22
    s += rect(x0 - 2, y0 - 2, 16 * cw + 4, 3 * rh + 2, C['panneau'], 4)
    s += rect(x0 + pas_choisi * cw, y0, cw, 3 * rh - 2, C['case'])
    for k in range(1, 4):
        s += rect(x0 + k * 4 * cw, y0, 1, 3 * rh - 2, C['trait'])
    for f, (nom, ens) in enumerate((('Kick', KICK), ('Caisse', CAISSE), ('Charley', CHARLEY))):
        y = y0 + f * rh
        choisi, cp = f == 1, f == coupe
        s += rect(6, y + 7, 5, 5, c if choisi and not cp else C['trait_fort'], 2)
        barre = (f'; text-decoration: line-through; text-decoration-color: {C["rouge"]}; '
                 f'text-decoration-thickness: 2px') if cp else ''
        s += txt(15, y + 3, 'p', C['trait_fort'] if cp else (C['texte'] if choisi else C['legende']), nom, barre)
        for i in range(16):
            x = x0 + i * cw + 1
            if i not in ens:
                s += rect(x + 4, y + 9, 2, 2, C['trait_fort'])
                continue
            hp = 10 if (f == 2 and i == 15) else 18
            s += rect(x, y + 1 + (18 - hp) // 2, cw - 2, hp, C['trait_fort'] if cp else mel(C['case'], c, 13), 2)
    if courant >= 0:
        s += rect(x0 + courant * cw, y0, 2, 3 * rh - 2, C['texte'])
    s += frise(126, 20, courant=0 if courant >= 0 else -1, tete=tete)
    return s


def futs_petits(choisi, coupe=-1, focus=-1):
    s = ''
    for f, nom in enumerate(['Kick', 'Caisse', 'Charley']):
        ch, cp = f == choisi, f == coupe
        c = C['legende'] if cp else COUL[4]
        ombre = f'; box-shadow: inset 0 0 0 2px {C["texte"]}' if f == focus else ''
        barre = (f'; text-decoration: line-through; text-decoration-color: {C["rouge"]}; '
                 f'text-decoration-thickness: 2px') if cp else ''
        enc = C['legende'] if cp else (C['texte'] if ch else C['second'])
        s += div(f'{ab(4 + f * 61, 79, 60, 14)}; border-radius: 8px; background: {mel(C["case"], c, 4) if ch else C["case"]}'
                 f'{ombre}',
                 rect(5, 5, 5, 5, c if ch else C['trait_fort'], 2)
                 + div(f'position: absolute; left: 28px; top: 3px; {fcss("p")}; color: {enc}{barre}', nom))
    return s


def ecran_batterie_pas():
    h = entete(lecture=True, position='1.3.4')
    h += haut_batterie(courant=11, tete=12)
    h += sortie(7, 8, 30, 30, '1111')
    c = COUL[4]
    b = pastilles(4, '11110')
    b += grille_pas([pas(i, c, on=i in CAISSE, joue=i == 11) for i in range(16)])
    b += futs_petits(1)
    b += bouton(188, 79, 64, 14, 'discret', 'corbeille', label='Effacer les pas du fût')
    b += grille(4, 95, 248, [
        case('Vélocité', '100', ('bar', 100 / 127), c), case('Chance', '100 %', ('bar', 1), c),
        case('Son', 'Claire', ('seg', 4, 0), c), case('Écho', '30', ('bar', 30 / 127), c),
        case('Accord', '203 Hz', ('bar', 0.5), c), case('Déclin', '230 ms', ('bar', 0.5), c),
        case('Timbre', '62 %', ('bar', 0.62), c), case('Volume', '95', ('bar', 95 / 127), c)], gap_r=2)
    b += onglets('Pas', lecture=True)
    return ecran(h, b, 'Batterie · Pas · en lecture')


def ecran_batterie_coupee():
    # Toucher la caisse déjà choisie : coupée (barrée de rouge, ses pas en gris en haut)
    c = COUL[4]
    h = entete(message='Caisse coupée')
    h += haut_batterie(coupe=1)
    h += sortie(0, 8, 24, 24, '0000')
    b = pastilles(4, '00001')
    b += grille_pas([pas(i, c, on=i in CAISSE) for i in range(16)])
    b += futs_petits(1, coupe=1, focus=1)
    b += bouton(188, 79, 64, 14, 'discret', 'corbeille', label='Effacer les pas du fût')
    b += grille(4, 95, 248, [
        case('Vélocité', '100', ('bar', 100 / 127), c), case('Chance', '100 %', ('bar', 1), c),
        case('Son', 'Claire', ('seg', 4, 0), c), case('Écho', '30', ('bar', 30 / 127), c),
        case('Accord', '203 Hz', ('bar', 0.5), c), case('Déclin', '191 ms', ('bar', 0.45), c),
        case('Timbre', '62 %', ('bar', 0.62), c), case('Volume', '95', ('bar', 95 / 127), c)], gap_r=2)
    b += onglets('Pas')
    return ecran(h, b, 'Batterie · fût coupé')


def onde_charley():
    rnd = random.Random(7)
    d = ''
    for i in range(236):
        amp = 36 * math.exp(-i / 30.0)
        if i < 2:
            amp *= 0.6 + 0.2 * i
        hi = amp * (0.35 + 0.65 * rnd.random())
        lo = amp * (0.35 + 0.65 * rnd.random())
        yh, yb = 84 - int(hi), 84 + int(lo)
        x = (10 + i) * 2 - 8 + 1
        d += f'M{x} {yh * 2 - 84}V{yb * 2 - 84 + 2}'
    return d


def ecran_batterie_son():
    c = COUL[4]
    h = entete(message='Batterie rétablie')
    h += titre_piste(4, 'Batterie', 'Charley 808 · MIDI F#1')
    h += rect(4, 42, 248, 86, C['panneau'], 4)
    h += rect(10, 84, 236, 1, C['trait'])
    h += (f'<svg aria-hidden="true" width="496" height="172" viewBox="0 0 496 172" style="position: absolute; '
          f'left: 8px; top: 84px"><path d="{onde_charley()}" stroke="{c}" stroke-width="2" fill="none"></path></svg>')
    h += txt_r(246, 44, 'p', C['legende'], '68 ms')
    h += txt(6, 132, 'p', C['second'], 'Accord 7,0 kHz · Timbre 31 % · Volume 80 · Écho 50')
    h += sortie(0, 8, 4, 0, '0000')
    b = pastilles(4)
    for f, (nom, ligne) in enumerate((('Kick', 'Rond · 285 ms'), ('Caisse', 'Claire · 230 ms'),
                                      ('Charley', '808 · 68 ms'))):
        ch = f == 2
        b += div(f'{ab(4 + f * 83, 24, 82, 38)}; border-radius: 8px; background: {mel(C["case"], c, 4) if ch else C["case"]}',
                 rect(5, 8, 5, 5, c if ch else C['trait_fort'], 2)
                 + div(f'position: absolute; left: 28px; top: 5px; {fcss("t")}; color: {C["texte"] if ch else C["second"]}', nom)
                 + div(f'position: absolute; left: 10px; top: 47px; {fcss("p")}; color: {C["legende"]}; white-space: nowrap', esc(ligne)))
    b += grille(4, 66, 248, [
        case('Accord', '7,0 kHz', ('bar', 0.45), c), case('Déclin', '68 ms', ('bar', 0.2), c),
        case('Timbre', '31 %', ('bar', 0.31), c), case('Volume', '80', ('bar', 80 / 127), c),
        case('Son', '808', ('seg', 4, 0), c), case('Écho', '50', ('bar', 50 / 127), c, focus=True),
        case('Longueur', '16 pas', ('bar', 1), c), case('Sortie', 'Les 2', ('seg', 3, 2), c)], gap_r=2)
    b += grille(4, 130, 61, [case('Canal', '10', ('bar', 9 / 15), c)], cols=1)
    b += txt(72, 133, 'p', C['legende'], 'Notes MIDI : Kick C1,')
    b += txt(72, 145, 'p', C['legende'], 'Caisse D1, Charley F#1')
    b += onglets('Son')
    return ecran(h, b, 'Batterie · Son')


# Réglages
def haut_reglages(etat='eteint', **kw):
    h = entete(**kw) + connexion(etat) + sortie(**({'voix': 1, 'g': 6, 'd': 6, 'sonne': '1000'} if etat == 'connecte' else {}))
    return h


CASQUES = ['Stéréo', 'Son + clic', 'Séparé']


def ecran_reglages_lecture(casque=0, focus='tempo', titre='Réglages · Lecture'):
    a = C['ambre']
    b = sections('Lecture')
    b += txt(6, 25, 'p', C['legende'], 'Horloge')
    b += grille(4, 37, 248, [case('Tempo', '118', ('bar', 78 / 200), a, focus=focus == 'tempo'),
                             case('Swing', 'Non', ('bar', 0), a),
                             case('Horloge', 'Interne', ('seg', 2, 0), a), case('Envoi', 'Oui', ('seg', 2, 1), a)])
    b += txt(6, 71, 'p', C['legende'], 'Écho et sortie')
    b += grille(4, 83, 248, [case('Écho', '3/16', ('bar', 2 / 15), a), case('Retour', '50', ('bar', 50 / 127), a),
                             case('Niveau', '70', ('bar', 70 / 127), a), case('Volume', '100', ('bar', 100 / 127), a)])
    # Casque, sons et processeur (léger ou normal sur la DS) ; à droite, les voix.
    b += grille(4, 121, 185, [case('Casque', CASQUES[casque], ('seg', 3, casque), a, focus=focus == 'casque'),
                              case('Sons', 'Par piste', ('seg', 2, 0), a),
                              case('Processeur', 'Normal', ('seg', 2, 1), a)], cols=3)
    b += txt(196, 124, 'p', C['second'], '12 voix')
    b += txt(196, 137, 'p', C['legende'], 'un par piste')
    b += onglets('Réglages')
    return ecran(haut_reglages(), b, titre)


def ecran_reglages_casque_separe():
    return ecran_reglages_lecture(casque=2, focus='casque', titre='Réglages · Casque séparé')


def ecran_reglages_pistes():
    a = C['ambre']
    b = sections('Pistes')
    for t in range(4):
        y = 26 + t * 33
        b += rect(8, y + 12, 7, 7, COUL[t], 3)
        b += txt(20, y + 8, 't', C['texte'], PISTES[t])
        b += grille(66, y, 186, [case('Canal', str(t + 1), ('bar', t / 15), a),
                                 case('Sortie', 'Les 2', ('seg', 3, 2), a), case('Muet', 'Non', ('seg', 2, 0), a)],
                    cols=3)
    b += onglets('Réglages')
    return ecran(haut_reglages(), b, 'Réglages · Pistes')


def ecran_reglages_midi():
    a = C['ambre']
    b = sections('MIDI')
    b += rect(4, 25, 180, 32, C['panneau'], 4)
    b += ico('wifi', 10, 34, C['vert'])
    b += txt(30, 27, 't', C['texte'], 'Wi-Fi  ·  Connecté')
    b += txt(30, 42, 'p', C['legende'], 'Adresse de la DS : 192.168.1.42')
    b += bouton(188, 25, 64, 32, 'normal', texte='Réseaux')
    b += txt(6, 59, 'p', C['legende'], 'Session MIDI réseau du Mac')
    b += grille(4, 71, 248, [case('IP', '192', ('bar', 192 / 255), a), case('', '168', ('bar', 168 / 255), a),
                             case('', '1', ('bar', 1 / 255), a), case('', '10', ('bar', 10 / 255), a),
                             case('Port', '5004', ('bar', (5004 - 1024) / 64510), a)],
                colonnes='48fr 48fr 48fr 48fr 52fr')
    b += bouton(4, 105, 166, 24, 'normal', 'midi', 'Fermer la session')
    b += bouton(174, 105, 78, 24, 'normal', texte='Wi-Fi auto')
    b += rect(8, 137, 6, 6, C['vert'], 3)
    b += txt(20, 133, 'p', C['second'], 'Session : Ouverte · 2,3 ms')
    b += txt(20, 145, 'p', C['legende'], 'Envoyés 0 · reçus 0 · trames 0 · file 0')
    b += onglets('Réglages')
    return ecran(haut_reglages('connecte', wifi='connecte', midi='ouverte'), b, 'Réglages · MIDI (connecté)')


def ecran_reglages_projet():
    b = sections('Projet')
    b += txt(6, 23, 'p', C['legende'], 'En cours  ·  38 projets sur la carte')
    b += txt(6, 33, 'f', C['texte'], 'Final')
    b += bouton(188, 26, 64, 20, 'normal', texte='Renommer')
    for r, nom in enumerate(['Essai 35', 'Essai 36', 'Final']):
        y = 50 + r * 15
        choisi = nom == 'Final'
        fond = C['case_haute'] if choisi else (C['panneau'] if r % 2 else C['case'])
        b += div(f'{ab(4, y, 222, 14)}; border-radius: 6px; background: {fond}',
                 div(f'position: absolute; left: 12px; top: 1px; {fcss("t")}; color: {C["texte"]}', esc(nom))
                 + (rect(166, 5, 5, 5, C['ambre'], 2)
                    + div(f'position: absolute; left: 348px; top: 3px; {fcss("p")}; color: {C["ambre"]}', 'en cours')
                    if choisi else ''))
    b += bouton(230, 50, 22, 36, 'normal', 'haut', label='Monter dans la liste')
    b += bouton(230, 88, 22, 36, 'normal', 'bas', label='Descendre dans la liste')
    for i, (nom, st) in enumerate([('Enregistrer', 'plein'), ('Copie…', 'normal'), ('Ouvrir', 'normal'),
                                   ('Supprimer', 'normal'), ('Nouveau', 'normal'), ('Démo', 'normal')]):
        x = [4, 87, 171][i % 3]
        l = [81, 82, 81][i % 3]
        b += bouton(x, 127 if i < 3 else 145, l, 16, st, texte=nom)
    b += onglets('Réglages')
    return ecran(haut_reglages(message='« Final » enregistré'), b, 'Réglages · Projet')


TOUCHES = [
    [('a', 1), ('z', 1), ('e', 1), ('r', 1), ('t', 1), ('y', 1), ('u', 1), ('i', 1), ('o', 1), ('p', 1)],
    [('q', 1), ('s', 1), ('d', 1), ('f', 1), ('g', 1), ('h', 1), ('j', 1), ('k', 1), ('l', 1), ('m', 1)],
    [('MAJ', 1), ('w', 1), ('x', 1), ('c', 1), ('v', 1), ('b', 1), ('n', 1), ('é', 1), ('è', 1), ('EFF', 1)],
    [('COUCHE', 2), ('à', 1), ('ç', 1), (' ', 4), ('-', 1), ("'", 1)],
]


def ecran_clavier():
    b = bouton(4, 2, 60, 18, 'discret', texte='Annuler')
    b += txt_c(66, 4, 120, 'f', C['texte'], 'Nouvelle copie')
    b += bouton(188, 2, 64, 18, 'plein', texte='Valider')
    b += div(f'{ab(4, 26, 248, 28)}; box-sizing: border-box; border-radius: 10px; background: {C["panneau"]}; '
             f'box-shadow: inset 0 0 0 2px {C["trait_fort"]}',
             div(f'position: absolute; left: 16px; top: 8px; display: flex; align-items: flex-start; {fcss("ti")}; '
                 f'color: {C["texte"]}; white-space: nowrap',
                 '<span>Mon morceau</span>'
                 + div(f'width: 4px; height: 38px; margin-left: 2px; background: {C["ambre"]}'))
             + div(f'position: absolute; right: 12px; top: 29px; {fcss("p")}; color: {C["legende"]}', '12'))
    for r, rang in enumerate(TOUCHES):
        col = 0
        for t, u in rang:
            x, y, l = 3 + col * 25, 60 + r * 25, u * 25 - 2
            col += u
            speciale = t in ('MAJ', 'EFF', 'COUCHE')
            focus = t == 'u'
            fond = C['case_haute'] if focus else (C['panneau'] if speciale else C['case'])
            ombre = f'; box-shadow: inset 0 0 0 2px {C["texte"]}' if focus else ''
            if t == 'EFF':
                contenu, aria = svg_icone('effacer'), ' aria-label="Effacer"'
            elif t == 'MAJ':
                contenu, aria = svg_icone('haut'), ' aria-label="Majuscule"'
            elif t == 'COUCHE':
                contenu, aria = f'<span style="{fcss("p")}">123 éô</span>', ''
            elif t == ' ':
                contenu, aria = f'<span style="{fcss("p")}; color: {C["legende"]}">espace</span>', ''
            else:
                contenu, aria = esc(t), ''
            b += (f'<button type="button"{aria} style="{ab(x, y, l, 23)}; box-sizing: border-box; margin: 0; '
                  f'padding: 0; border: 0; border-radius: 8px; background: {fond}{ombre}; color: {C["texte"]}; '
                  f'display: flex; align-items: center; justify-content: center; font-family: inherit; '
                  f'{fcss("t")}">{contenu}</button>')
    b += onglets('Réglages')
    return ecran(haut_reglages(), b, 'Clavier · Nouvelle copie')


def ecran_wifi():
    b = bouton(4, 2, 26, 18, 'discret', 'gauche', label='Retour')
    b += txt(34, 3, 'f', C['texte'], 'Wi-Fi')
    b += txt(74, 5, 'p', C['legende'], 'Recherche…')
    b += bouton(150, 2, 48, 18, 'discret', texte='Couper')
    b += bouton(200, 2, 53, 18, 'normal', texte='Chercher')
    b += bouton(4, 24, 248, 22, 'normal', texte='Réglages Wi-Fi de la console (WFC)')
    # Seulement les réseaux que la console peut rejoindre : ouverts, ou réglés en WFC.
    aps = [('Studio-DS', 'Ouvert', 90, True), ('Vieux-routeur', 'WEP · réglé en WFC', 40, True)]
    for i, (ssid, secu, force, possible) in enumerate(aps):
        y = 50 + i * 27
        focus = i == 0
        barres = ''.join(rect(8 + b_ * 4, 16 - b_ * 3, 3, 4 + b_ * 3, C['texte'] if force > b_ * 25 else C['trait_fort'])
                         for b_ in range(4))
        b += div(f'{ab(4, y, 248, 26)}; border-radius: 8px; background: {C["case_haute"] if focus else C["panneau"]}'
                 + (f'; box-shadow: inset 0 0 0 2px {C["texte"]}' if focus else ''),
                 barres
                 + div(f'position: absolute; left: 60px; top: 3px; {fcss("t")}; color: {C["texte"] if possible else C["legende"]}', esc(ssid))
                 + div(f'position: absolute; left: 60px; top: 27px; {fcss("p")}; color: {C["legende"]}; white-space: nowrap', esc(secu)))
    b += onglets('Réglages')
    return ecran(haut_reglages('recherche', wifi='recherche'), b, 'Wi-Fi · Réseaux')


# Les artboards, dans l'ordre
RANGS = [
    ('Jouer : Pas, Accords, Son, Batterie', [
        ('Main', 'Accueil', ecran_accueil),
        ('Pas', 'Pas · en lecture', ecran_pas),
        ('Pas-Coupures', 'Pas · coupures en attente', ecran_pas_coupures),
        ('Accords', 'Accords', ecran_accords),
        ('Son', 'Son · Osc', ecran_son),
        ('Son-Plus', 'Son · Plus (Arpège)', ecran_son_plus),
        ('Batterie-Pas', 'Batterie · Pas · en lecture', ecran_batterie_pas),
        ('Batterie-Coupee', 'Batterie · fût coupé', ecran_batterie_coupee),
        ('Batterie-Son', 'Batterie · Son', ecran_batterie_son),
    ]),
    ('Réglages', [
        ('Reglages-Lecture', 'Réglages · Lecture', ecran_reglages_lecture),
        ('Reglages-Casque', 'Réglages · Casque séparé', ecran_reglages_casque_separe),
        ('Reglages-Pistes', 'Réglages · Pistes', ecran_reglages_pistes),
        ('Reglages-MIDI', 'Réglages · MIDI (connecté)', ecran_reglages_midi),
        ('Reglages-Projet', 'Réglages · Projet', ecran_reglages_projet),
        ('Clavier', 'Clavier · Nouvelle copie', ecran_clavier),
        ('Wifi', 'Wi-Fi · Réseaux', ecran_wifi),
    ]),
]

POLICE = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&amp;display=swap">'


def fichier_dc(titre, corps, w=512, h=780, style=''):
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{esc(titre)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{POLICE}
<style>
body{{margin:0}}{style}
</style>
</helmet>
{corps}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{
    return {{}};
  }}
}}
</script>
</body>
</html>
'''


REPERES = ("Repères\n"
           "Échelle 2 : 1 pixel de la DS = 2 px. Chaque écran 256 × 192 → 512 × 384 ; la charnière fait 12 px.\n"
           "Écran du bas : contenu de 0 à 162 (BARRE_Y), barre d'onglets en dessous.\n"
           "Polices Inter : petite 9 → 18 px, texte 11 → 22, forte 12 → 24 (SemiBold), titre 16 → 32, grande 24 → 48 (Bold).\n"
           "Teintes : fond #111113, panneau #18181C, case #222227, case haute #303037, trait #2E2E34, trait fort #404048, "
           "texte #E8E8EA, second #A3A3AB, légende #85858E.\n"
           "Pistes : Accords ambre #E9A23B, Basse bleu #7AA2F7, Arpège vert #4CC38A, Mélodie violet #C792EA, "
           "Batterie cyan #56CCD6 ; rouge #E5534B.\n"
           "Case de réglage : 30 de haut (60 px), nom, valeur, jauge à segments (choix courts) ou à curseur.")


def main():
    import maquettes_proposition as P
    if os.path.isdir(RACINE):
        shutil.rmtree(RACINE)
    os.makedirs(PROJET)
    boards, ordre, notes = {}, [], {}

    def ecrire(chemin, titre, corps, w=512, h=780, style=''):
        with open(os.path.join(PROJET, chemin), 'w') as fh:
            fh.write(fichier_dc(titre, corps, w, h, style))

    # Page « Proposition » : la nouvelle interface, puis sa planche Système
    proposition = []
    y = 0
    for r, (titre_rang, liste) in enumerate(P.RANGS):
        notes[f'proposition{r + 1}'] = {'x': 0, 'y': y - 300, 'text': titre_rang, 'kind': 'title1',
                                        'maxW': len(liste) * 592 - 80, 'page': 'proposition'}
        for i, (nom, titre, f) in enumerate(liste):
            corps = f()
            ecrire(f'{nom}.dc.html', titre, corps)
            boards[f'{nom}.dc.html'] = {'x': i * 592, 'y': y, 'w': 512, 'h': 780, 'title': titre,
                                        'page': 'proposition'}
            ordre.append(f'{nom}.dc.html')
            proposition.append((nom.removeprefix('Proposition-').replace('Accueil', 'Main'), titre, corps))
        y += 780 + 420
    w, h = P.SYS_W * 2, P.SYS_H * 2
    ecrire('Proposition-Systeme.dc.html', 'Système', P.systeme(), w, h)
    boards['Proposition-Systeme.dc.html'] = {'x': len(P.RANGS[1][1]) * 592, 'y': 1200, 'w': w, 'h': h,
                                             'title': 'Système : teintes, polices, éléments', 'page': 'proposition'}
    ordre.append('Proposition-Systeme.dc.html')
    notes['principes'] = {'x': len(P.RANGS[0][1]) * 592, 'y': 0, 'w': 520, 'text': P.PRINCIPES, 'fill': 'purple', 'size': 's',
                          'page': 'proposition'}
    w, h = P.VAR_W * 2, P.VAR_H * 2
    ecrire('Proposition-Couleurs.dc.html', 'Couleurs', P.variantes(), w, h)
    boards['Proposition-Couleurs.dc.html'] = {'x': 0, 'y': 2400, 'w': w, 'h': h,
                                              'title': 'Couleurs : rose par défaut, et les autres choix',
                                              'page': 'proposition'}
    ordre.append('Proposition-Couleurs.dc.html')
    notes['proposition3'] = {'x': 0, 'y': 2100, 'text': 'Proposition : couleurs', 'kind': 'title1', 'maxW': w,
                             'page': 'proposition'}

    # Page « Interface actuelle » : les écrans tels que la ROM les dessine
    actuelle = []
    y = 0
    for r, (titre_rang, liste) in enumerate(RANGS):
        notes[f'titre{r + 1}'] = {'x': 0, 'y': y - 300, 'text': titre_rang, 'kind': 'title1',
                                 'maxW': len(liste) * 592 - 80, 'page': 'actuelle'}
        for i, (nom, titre, f) in enumerate(liste):
            corps = f()
            ecrire(f'{nom}.dc.html', titre, corps)
            boards[f'{nom}.dc.html'] = {'x': i * 592, 'y': y, 'w': 512, 'h': 780, 'title': titre, 'page': 'actuelle'}
            ordre.append(f'{nom}.dc.html')
            actuelle.append((nom, titre, corps))
        y += 780 + 420
    notes['reperes'] = {'x': len(RANGS[1][1]) * 592, 'y': 1200, 'w': 512, 'text': REPERES, 'fill': 'gray', 'size': 's',
                        'page': 'actuelle'}

    # Page « Compo et Live » : deux modes, une gâchette (maquettes_modes.py)
    import maquettes_modes as D
    modes = []
    w, h = D.PRIN_W * 2, D.PRIN_H * 2
    ecrire('Modes-Principe.dc.html', 'Deux modes, une gâchette', D.principes(), w, h)
    boards['Modes-Principe.dc.html'] = {'x': 0, 'y': 0, 'w': w, 'h': h, 'title': 'Principe : deux modes, une gâchette',
                                        'page': 'modes'}
    w2, h2 = D.CIB_W * 2, D.CIB_H * 2
    ecrire('Modes-Cibles.dc.html', 'Des cibles pour le stylet', D.cibles(), w2, h2)
    boards['Modes-Cibles.dc.html'] = {'x': w + 80, 'y': 0, 'w': w2, 'h': h2,
                                      'title': "Cibles : l'écran Pas aujourd'hui et en Compo", 'page': 'modes'}
    ordre += ['Modes-Principe.dc.html', 'Modes-Cibles.dc.html']
    notes['modes0'] = {'x': 0, 'y': -300, 'text': 'Compo et Live : R passe de l’un à l’autre', 'kind': 'title1',
                       'maxW': w + 80 + w2, 'page': 'modes'}
    y = h + 420
    for r, (titre_rang, liste) in enumerate(D.RANGS):
        # un écran fait 512 × 780 ; une planche (la rangée Live commence par le déroulé) donne sa taille
        x = 0
        for nom, titre, f, *taille in liste:
            w_, h_ = taille or (512, 780)
            corps = f()
            ecrire(f'{nom}.dc.html', titre, corps, w_, h_)
            boards[f'{nom}.dc.html'] = {'x': x, 'y': y, 'w': w_, 'h': h_, 'title': titre, 'page': 'modes'}
            ordre.append(f'{nom}.dc.html')
            modes.append((nom, titre, corps))
            x += w_ + 80
        notes[f'modes{r + 1}'] = {'x': 0, 'y': y - 300, 'text': titre_rang, 'kind': 'title1',
                                  'maxW': x - 80, 'page': 'modes'}
        if r == 1:
            notes['trancher'] = {'x': x, 'y': y, 'w': 560, 'text': D.A_TRANCHER, 'fill': 'orange',
                                 'size': 's', 'page': 'modes'}
        y += 780 + 420
    h3 = D.hauteur_carte()
    ecrire('Modes-Carte.dc.html', 'Où va quoi', D.carte(), D.CARTE_W, h3, style=D.CARTE_STYLE)
    boards['Modes-Carte.dc.html'] = {'x': 0, 'y': y, 'w': D.CARTE_W, 'h': h3,
                                     'title': 'Où va quoi : chaque fonction, en Compo et en Live', 'page': 'modes'}
    ordre.append('Modes-Carte.dc.html')
    notes['modes3'] = {'x': 0, 'y': y - 300, 'text': 'Où va quoi', 'kind': 'title1', 'maxW': D.CARTE_W,
                       'page': 'modes'}

    index = {
        'v': 3,
        'createdOnFiles': {'v': 1, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},
        'title': 'Maquettes TakoTakt DS',
        'launch': {'view': 'canvas', 'page': 'proposition'},
        'pages': [{'id': 'proposition', 'name': 'Proposition'}, {'id': 'actuelle', 'name': 'Interface actuelle'},
                  {'id': 'modes', 'name': 'Compo et Live'}],
        'boards': boards,
        'order': ordre,
        'notes': notes,
        'designSystems': [],
    }
    with open(os.path.join(PROJET, 'canvas.json'), 'w') as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)

    # Aperçu local : chaque écran actuel, sa proposition, la capture des essais
    captures = {'Main': 'accueil', 'Pas': 'lecture-pas', 'Pas-Coupures': 'coupures-attente',
                'Batterie-Coupee': 'batterie-coupee', 'Reglages-Casque': 'reglages-casque-separe',
                'Accords': 'accords', 'Son': 'son',
                'Son-Plus': 'son-plus-arpege', 'Batterie-Pas': 'batterie-lecture', 'Batterie-Son': 'batterie-son',
                'Reglages-Lecture': 'reglages', 'Reglages-Pistes': 'reglages-pistes',
                'Reglages-MIDI': 'reglages-midi-connecte', 'Reglages-Projet': 'projets-liste', 'Clavier': 'clavier',
                'Wifi': 'wifi'}
    cap = '../../essais/captures/'
    html = ['<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Aperçu</title>',
            POLICE.replace('&amp;', '&'), '<style>body{margin:0;background:#333;font-family:Inter,sans-serif;color:#ddd}'
            '.l{display:flex;gap:24px;padding:24px;align-items:flex-start}h2{margin:24px 24px 0;font-size:20px}</style>'
            '</head><body>']
    nouveaux = {nom: corps for nom, titre, corps in proposition}
    vide = '<div style="width: 512px"></div>'
    for nom, titre, avant in actuelle:
        image = f'<img src="{cap}{captures[nom]}.png" width="512" height="780" alt="">' if nom in captures else ''
        html.append(f'<h2 id="{nom}">{esc(titre)}</h2><div class="l">{avant}{nouveaux.get(nom, vide)}{image}</div>')
    noms_actuels = {nom for nom, titre, corps in actuelle}
    for nom, titre, nouveau in proposition:
        if nom not in noms_actuels:
            html.append(f'<h2 id="{nom}">{esc(titre)}</h2><div class="l">{vide}{nouveau}</div>')
    html.append(f'<h2 id="Systeme">Système</h2><div class="l">{P.systeme()}</div>')
    html.append(f'<h2 id="Couleurs">Couleurs</h2><div class="l">{P.variantes()}</div>')
    # Compo et Live : chaque écran à côté de la capture de l'essai d'interface qui lui répond
    html.append(f'<style>{D.CARTE_STYLE}</style><h2 id="Modes">Compo et Live</h2>'
                f'<div class="l">{D.principes()}</div><div class="l">{D.cibles()}</div>')
    captures_modes = {'Modes-Compo-Pas': 'lecture-pas', 'Modes-Compo-Piste': 'pas-piste',
                      'Modes-Compo-Melodie': 'pas-melodie', 'Modes-Compo-Batterie': 'batterie-pas',
                      'Modes-Compo-Accords': 'accords', 'Modes-Compo-Son': 'son', 'Modes-Compo-Son-Piano': 'son-piano',
                      'Modes-Compo-Son-Batterie': 'batterie-son', 'Modes-Compo-Son-Sons': 'son-vue-sons',
                      'Modes-Compo-Son-Carte': 'son-carte-choisi', 'Modes-Compo-Son-Sample': 'son-sample-0', 'Modes-Compo-Projet': 'projets-liste',
                      'Modes-Compo-Clavier': 'clavier', 'Modes-Compo-Wifi': 'wifi',
                      'Modes-Live-Preparer': 'live-1-preparer', 'Modes-Live-Lancer': 'live-2-lancer',
                      'Modes-Live-Enchainer': 'live-3-enchainer', 'Modes-Live-Varier': 'live-4-varier',
                      'Modes-Live-Lacher': 'live-5-lacher', 'Modes-Live-Mixage': 'live-mixage',
                      'Modes-Live-Finir': 'live-6-finir'}
    for nom, titre, corps in modes:
        image = (f'<img src="{cap}{captures_modes[nom]}.png" width="512" height="780" alt="">'
                 if nom in captures_modes else '')
        html.append(f'<h2 id="{nom}">{esc(titre)}</h2><div class="l">{corps}{image}</div>')
    html.append(f'<h2 id="Carte">Où va quoi</h2><div class="l">{D.carte()}</div>')
    html.append('</body></html>')
    with open(os.path.join(RACINE, 'apercu.html'), 'w') as fh:
        fh.write(''.join(html))
    print(f'{len(ordre)} maquettes dans {os.path.relpath(PROJET)}, aperçu : {os.path.relpath(RACINE)}/apercu.html')


if __name__ == '__main__':
    main()
