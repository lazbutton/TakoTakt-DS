#!/usr/bin/env python3
# TakoTakt Atelier : Compo, repensé. Les maquettes de la page « Compo » de la
# toile Design « TakoTakt Atelier — la nouvelle interface ».
#
# L'idée : l'écran est rangé comme les deux contrôleurs.
# - au centre, la grille de la piste choisie : ce que tiennent les pads de l'APC ;
# - dessous, les pistes, jusqu'à huit : les huit boutons du bas de l'APC et ses
#   faders. On y choisit, on y coupe, on y écoute seule, on y ajoute une piste ;
# - à droite, le son et ses huit macros : la molette et les huit molettes du
#   MiniLab ; puis le pas tenu, et le motif.
# Deux modes, comme sur la DS : Compo et Live. Le mixage et le son en grand se
# déplient de la piste, au lieu d'être des lieux à part.
#
# La fenêtre plus grande ne grossit rien : elle déplie. `regler(w, h)` pose la
# mise en page d'une fenêtre : la grille gagne des mesures tant qu'un pad garde
# 34 pixels de large, la bande des pistes prend la hauteur que la grille laisse
# (des places, puis les tranches du mixage), le panneau du son s'élargit.
#
#   python3 outils/maquettes_compo.py                    écrit build/maquettes-compo/
#   python3 outils/maquettes_compo.py --photos           photographie aussi chaque écran (Chrome, sans fenêtre)
#   python3 outils/maquettes_compo.py --toile index.json ajoute la page à l'index de la toile lu dans ce fichier
#   python3 outils/maquettes_compo.py CompoApc Compo     seulement les écrans nommés
#
# Il écrit build/maquettes-compo/project/ (un .dc.html par écran, à envoyer sur la
# toile), apercu/ (les mêmes, qui s'ouvrent seuls), planches.json (le nom et la
# taille de chacune) et donnees.json (le morceau montré, et la mise en page à
# chaque taille de fenêtre). Les photos de référence de l'app, dans
# mac/maquettes/compo/ : make -C mac maquettes-compo.
#
# Les teintes, les éléments et le morceau montré sont ceux des maquettes de la
# grille (maquettes_grille_base.py), avec une sixième piste, ajoutée.

import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import maquettes_grille_base as base           # noqa: E402
from maquettes_grille_base import *            # noqa: E402,F401,F403
from maquettes_grille_manettes import *        # noqa: E402,F401,F403
from maquettes_grille import FORMES, LIVE, PADS_LIVE, forme, pose, spectre_tranche      # noqa: E402
from maquettes_grille import donnees as donnees_grille                                    # noqa: E402

base.SORTIE = os.path.join(RACINE, 'build', 'maquettes-compo')
SORTIE = base.SORTIE

AMBRE = '#F5A45A'          # la teinte d'une sixième piste : aucune des cinq, ni le citron du live, ni le rouge
LILAS = K['lilas']

# --- Le morceau montré : les cinq pistes de la démo, et une sixième, ajoutée ----------------------

_acide = [(0, 0, 1, F), (2, 0, 1, M_), (3, 3, 1, F), (5, 0, 1, P_), (6, 4, 2, F), (8, 0, 1, F), (10, 2, 1, M_),
          (11, 0, 1, F), (13, 5, 1, M_), (14, 3, 2, F)]
_acide_fin = [(0, 0, 1, F), (2, 0, 1, M_), (3, 3, 1, F), (5, 0, 1, P_), (6, 4, 2, F), (8, 7, 1, F), (9, 5, 1, M_),
              (10, 4, 1, F), (11, 3, 1, M_), (12, 2, 1, F), (13, 1, 1, M_), (14, 0, 2, F)]
ACIDE = ([(p + 16 * k, r, n, f) for k in range(3) for (p, r, n, f) in _acide]
         + [(p + 48, r, n, f) for (p, r, n, f) in _acide_fin])

P = [
    dict(nom='Accords', sorte='Accords', son='Flûte', fam='Solos', desc='souffle, douce', c=K['rose'], ic='clavier'),
    dict(nom='Basse', sorte='Basse', son='Reese', fam='Basses', desc='sombre, qui bat', c=K['bleu'], ic='vague'),
    dict(nom='Arpège', sorte='Arpège', son='Chœur', fam='Nappes', desc='voix, large', c=K['vert'], ic='haut'),
    dict(nom='Mélodie', sorte='Mélodie', son='Lead chant', fam='Solos', desc='lié, chantant', c=K['violet'],
         ic='note'),
    dict(nom='Batterie', sorte='Batterie', son='Néon', fam='Kits', desc='électrique, net', c=K['cyan'], ic='grille'),
    dict(nom='Acide', sorte='Mélodie', son='Basse acide', fam='Basses', desc='acide, résonante', c=AMBRE,
         ic='note'),
]
FORMES2 = dict(FORMES)
FORMES2['Basse acide'] = [100, 95, 97, 94, 97, 97, 95, 97, 94, 97, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
MACROS2 = list(MACROS) + [[('Brillance', 50), ('Mordant', 38), ('Grain', 22), ('Souffle', 8), ('Vibrato', 0),
                           ('Grave', 44), ('Ouverture', 63), ('Espace', 18)]]
VOL2 = [-15.5, -4.3, -13.6, -6.0, -2.0, -8.5]
NIV2 = [.46, .62, .5, .34, .7, .55]
PANO2 = [0, 0, -18, 12, 0, 24]
ECHO2 = [31, 0, 12, 49, 0, 22]
REV2 = [24, 6, 38, 30, 8, 10]


# La mélodie quand la grille montre deux octaves : la deuxième mesure monte
MELODIE2 = ([n for n in MELODIE if n[0] < 16]
            + [(16, 7, 2, F), (19, 8, 1, M_), (22, 9, 2, F), (24, 11, 5, F), (30, 7, 2, M_)]
            + [n for n in MELODIE if n[0] >= 32])
OCTAVES = 1                # les octaves que montre la grille d'une mélodie


def notes_de(k):
    """Ce que joue la piste k sur 64 pas : (pas, rangée depuis le bas, durée, force), et son nombre de rangées."""
    if k == 3 and OCTAVES == 2:
        return MELODIE2, 15
    return (ACIDE, 8) if k == 5 else notes_piste(k)


def rangees_de(k, accord=0):
    if k == 3 and OCTAVES == 2:
        noms = ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#']
        bas = [(noms[i % 7], str(3 + (i + 6) // 7), i % 7 == 0) for i in range(15)]
        return list(reversed(bas))
    return rangees(3 if k == 5 else k, accord)


# --- La taille de la fenêtre : rien ne grossit, tout se déplie --------------------------------------

NM = 1                     # les mesures que montre la grille
PM2 = 16                   # l'écart entre deux mesures
MARGE, ECART, HAUT = 16, 12, 14
GRAND = False              # une fenêtre de 2400 de large au moins
VOIE = False               # la voie de la force, sous la grille
FORME = 'places'           # la bande des pistes : des places, ou les tranches du mixage
BANDE = 170                # sa hauteur
GENW, RW = 116, 78         # le général ; un retour


def regler(w=1440, h=900, mesures=None):
    """Pose la mise en page d'une fenêtre de w × h. Les trois zones gardent leur place ; la grille gagne des
    mesures tant qu'un pad garde 34 de large, la bande des pistes prend la hauteur que la grille laisse."""
    global W, H, MARGE, ECART, HAUT, GRAND, DW, TW, NM, PW2, PE2, PT2, PM2, GW2, PH2, GH2
    global CW, VW, MW, MH, VOIE, FORME, BANDE, TMW, GENW, RW
    W, H = w, h
    GRAND = w >= 2400
    MARGE, ECART, HAUT = (20, 14, 18) if GRAND else (16, 12, 14)
    DW = 316 if w < 1800 else (392 if GRAND else 348)
    TW = 96 if GRAND else 84
    MW, MH = (150, 44) if GRAND else (116, 40)
    PE2, PT2, PM2 = 5, 7, 16
    large = w - 2 * MARGE - ECART - DW - 36 - TW - 8          # la place de la grille

    def pad(n):
        return int(((large - (n - 1) * (PM2 + PE2)) / n - 15 * PE2 - 3 * PT2) / 16)
    NM = mesures or max(n for n in (1, 2, 4) if n == 1 or pad(n) >= 34)
    PW2 = min(pad(NM), 64)
    GW2 = xp(16 * NM - 1) + PW2
    sous_barre = h - 52 - HAUT - MARGE
    VOIE = h >= 1300
    autour = 144 + max(MH, 30) + (58 if VOIE else 0)          # la carte de la grille, sans la grille
    # un pad : 60 de haut au plus. Si la fenêtre laisse 410 au mixage sans aplatir les pads, la bande porte
    # les tranches ; sinon des places, et la grille prend toute la hauteur
    avec_mixage = (sous_barre - ECART - 410 - autour - 7 * PE2) // 8
    if avec_mixage >= max(40, .75 * PW2):
        FORME, PH2 = 'tranches', min(60, avec_mixage)
    else:
        FORME, PH2 = 'places', min(60, (sous_barre - ECART - 170 - autour - 8 - 7 * PE2) // 8)
    GH2 = 8 * PH2 + 7 * PE2
    BANDE = sous_barre - ECART - (GH2 + autour) if FORME == 'tranches' else 170
    GENW, RW = (150, 104) if GRAND else (116, 78)
    CW = (w - 2 * MARGE - 28 - 8 * CG - 116) // 8
    VW = CW - 56
    TMW = (w - 2 * MARGE - 28 - 2 * RW - GENW - 11 * CG - 1) // 8


# --- La barre : deux modes, comme sur la DS ----------------------------------------------------------

def manettes2(apc=False, mini=False, lies=True):
    """Dans la barre : les deux contrôleurs, allumés quand ils sont branchés."""
    def une(ic, nom, on):
        if not on:
            return D(f'width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; '
                     f'justify-content: center; box-shadow: inset 0 0 0 1px {K["filet"]}', icone(ic, K['eteint'], 14))
        return D(f'height: 26px; padding: 0 8px 0 7px; border-radius: 8px; display: flex; align-items: center; '
                 f'gap: 6px; background: {K["releve"]}', icone(ic, K['blanc'], 14), T(nom, 11, 650, K['texte']),
                 voyant(K['vert'], True, 6))
    lien = icone('lien', K['vert'] if lies else K['eteint'], 13) if (apc and mini) else ''
    return B('display: flex; align-items: center; gap: 4px; flex: none', une('grille', 'APC', apc),
             une('clavier', 'MiniLab', mini), lien, nom='Contrôleurs')


def barre2(mode=0, position='1.3.1', joue=True, apc=False, mini=False, lies=True, projet='Démo', capture=False):
    """La barre : le projet, Compo | Live, la lecture, le tempo et la tonalité, les contrôleurs, l'export."""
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
                  pastilles(['Compo', 'Live'], mode, K['rose'], 30))
    milieu = RANG(14, RANG(6, lecture, rec_), pos, tempo, ton)
    droite = RANG(12, manettes2(apc, mini, lies), bouton('Exporter', 'sortir', K['rose'], True, 32))
    # trois parts égales autour de la lecture : elle reste au milieu, quoi qu'il y ait à gauche et à droite
    return D(f'height: 52px; flex: none; display: flex; align-items: center; padding: 0 16px 0 18px; gap: 16px; '
             f'background: {K["nuit"]}; box-shadow: inset 0 -1px 0 {K["filet"]}; box-sizing: border-box',
             D('flex: 1 1 0; min-width: 0; display: flex', gauche), milieu,
             D('flex: 1 1 0; min-width: 0; display: flex; justify-content: flex-end', droite), tag='header')


def fenetre2(dedans, par_dessus='', **b):
    """La fenêtre entière : la barre, puis l'écran. par_dessus : ce qui se pose devant."""
    return D(f'position: relative; width: {W}px; height: {H}px; overflow: hidden; background: {K["ecran"]}; '
             f'color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; '
             f'-webkit-font-smoothing: antialiased; display: flex; flex-direction: column',
             barre2(**b),
             D(f'flex: 1; min-height: 0; display: flex; flex-direction: column; '
               f'padding: {HAUT}px {MARGE}px {MARGE}px; gap: {ECART}px; box-sizing: border-box', dedans, tag='main'),
             par_dessus)


# --- Les repères : ce que tient chaque contrôleur ----------------------------------------------------

def coins(w, h, texte, bas=False, droite=False, marge=6):
    """Les quatre coins blancs et leur étiquette, autour d'une zone de w × h posée en (0, 0)."""
    c = K['blanc']
    t, e, m = 16, 2, marge
    ww, hh = w + 2 * m, h + 2 * m
    b = ''
    for (x, y, bx, by) in ((1, 1, 1, 1), (ww - 1, 1, -1, 1), (1, hh - 1, 1, -1), (ww - 1, hh - 1, -1, -1)):
        b += (f'<path d="M{f1(x)} {f1(y + by * t)}V{f1(y + by * 5)}Q{f1(x)} {f1(y)} {f1(x + bx * 5)} {f1(y)}'
              f'H{f1(x + bx * t)}" fill="none" stroke="{c}" stroke-width="{e}" stroke-linecap="round"></path>')
    etiq = D(f'position: absolute; {"right" if droite else "left"}: 22px; {"bottom" if bas else "top"}: -8px; '
             f'height: 16px; padding: 0 7px; border-radius: 8px; background: {c}; color: {K["nuit"]}; '
             f'font-size: 10px; font-weight: 750; letter-spacing: .06em; display: flex; align-items: center; '
             f'white-space: nowrap; text-transform: uppercase', texte)
    return D(f'position: absolute; left: {-m}px; top: {-m}px; width: {f1(ww)}px; height: {f1(hh)}px; '
             f'pointer-events: none', svg(ww, hh, b), etiq)


# --- La grille : la piste choisie, une mesure en grand -----------------------------------------------

PW2, PE2, PT2 = 53, 5, 7            # un pad, l'écart entre deux, ce qu'un temps ajoute
GW2 = 16 * PW2 + 15 * PE2 + 3 * PT2   # 944
PH2 = 51
GH2 = 8 * PH2 + 7 * PE2               # 443
TW = 84                               # la colonne des noms de rangées


def xp(i):
    """Où commence le pas i, compté depuis le premier pas montré."""
    return i * (PW2 + PE2) + (i // 4) * PT2 + (i // 16) * (PM2 - PT2)


def grille2(k, mesure=0, lecture=None, tenu=None, verrous=(), choisis=(), coupes=()):
    """Les pas des mesures montrées : (rangées) × 16 pads par mesure. tenu : (pas, rangée depuis le haut)."""
    notes, n = notes_de(k)
    c = P[k]['c']
    ph = (GH2 - (n - 1) * PE2) / n
    debut, pas = mesure * 16, 16 * NM
    pose_ = {}
    for (p, r, d, f) in notes:
        for q in range(d):
            pp = p + q
            if debut <= pp < debut + pas:
                pose_[(pp - debut, n - 1 - r)] = (f, q > 0)
    b = ''
    for r in range(n):
        for i in range(pas):
            f = pose_.get((i, r))
            fant = None
            if k == 2 and f is None and (n - 1 - r) == (debut + i) % 8:
                fant = c
            teinte = mel(K['eteint'], c, .25) if r in coupes else c
            b += pad(PW2, ph, teinte if f else None, (f[0] * .6 if r in coupes else f[0]) if f else 1,
                     tenu == (i, r) or (i, r) in choisis,
                     lecture == i, i % 4 == 0, bool(f and f[1]), fant, r=8 if min(ph, PW2) >= 40 else 5,
                     plus=f'position: absolute; left: {xp(i)}px; top: {f1(r * (ph + PE2))}px',
                     verrou=(i, r) in verrous)
            if f and f[1]:
                ecart = xp(i) - (xp(i - 1) + PW2)
                b += D(f'position: absolute; left: {xp(i) - ecart}px; top: {f1(r * (ph + PE2) + ph / 2 - 2)}px; '
                       f'width: {ecart}px; height: 4px; background: {mel(K["ecran"], c, .34)}')
    return D(f'position: relative; width: {GW2}px; height: {GH2}px; flex: none', b)


def rouleau2(k, lecture=8):
    """Les quatre mesures d'un coup : 64 pas, les notes en traits."""
    notes, n = notes_de(k)
    c = P[k]['c']
    u = GW2 / 64
    hr = GH2 / n
    b = ''
    for r in range(n):
        tonique = rangees_de(k)[r][2]
        b += rec(0, r * hr + 1, GW2, hr - 2, mel(K['ecran'], K['panneau'], .95 if tonique else .35), 5)
    for i in range(1, 64):
        if i % 16 == 0:
            b += ligne(i * u, 0, i * u, GH2, K['bord'], 1.5)
        elif i % 4 == 0:
            b += ligne(i * u, 2, i * u, GH2 - 2, K['filet'], 1)
    for (p, r, d, f) in notes:
        y = (n - 1 - r) * hr
        teinte = teinte_pad(c, f)
        hn = min(hr - 16, 30)
        b += rec(p * u + 1.5, y + (hr - hn) / 2, d * u - 3, hn, teinte, 5)
        b += rec(p * u + 1.5, y + (hr - hn) / 2, 3.5, hn, mel(teinte, K['blanc'], .5), 1.5)
    xl = lecture * u + u / 2
    b += ligne(xl, 0, xl, GH2, K['vert'], 2)
    return D(f'position: relative; width: {GW2}px; height: {GH2}px; flex: none', svg(GW2, GH2, b))


def noms2(k, accord=0, tenue=None, coupes=()):
    """Les noms des rangées, à gauche de la grille. coupes : les fûts coupés."""
    rr = rangees_de(k, accord)
    n = len(rr)
    ph = (GH2 - (n - 1) * PE2) / n
    t = 14 if ph >= 36 else 12.5
    b = ''
    for r, (court, long_, tonique) in enumerate(rr):
        on = tenue == r
        if P[k]['sorte'] == 'Batterie':
            coupe = r in coupes
            dedans = RANG(7, icone('coupe', K['rouge'], 13) if coupe else '',
                          PILE(0, T(court, 13 + GRAND, 700 if on else 620,
                                    K['discret'] if coupe else (K['blanc'] if on else K['texte'])),
                               T(long_, 10.5 + GRAND, 500, K['discret'] if coupe else K['legende']),
                               plus='align-items: flex-end; line-height: 1.25'))
        elif P[k]['sorte'] in ('Mélodie', 'Arpège'):
            dedans = D('display: flex; align-items: baseline; gap: 1px',
                       T(court, t, 720 if tonique else 560, K['blanc'] if tonique or on else K['second']),
                       T(long_, 10.5, 550, K['legende']))
        else:
            dedans = PILE(0, T(court, 14, 720, K['blanc'] if tonique or on else K['second']),
                          T(long_, 10.5, 500, K['legende']), plus='align-items: flex-end; line-height: 1.25')
        b += D(f'height: {f1(ph)}px; display: flex; align-items: center; justify-content: flex-end', dedans)
    return D(f'width: {TW}px; display: flex; flex-direction: column; gap: {PE2}px; flex: none', b)


def accords2(mesure=0, voir=1):
    """Au-dessus de la grille : l'accord sous lequel on écrit."""
    b = ''
    debut, pas = mesure * 16, 16 * NM
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        if voir == 4 and NM < 4:
            u = GW2 / 64
            x0, x1 = t0 * 4 * u, (t0 + dur) * 4 * u - 4
        else:
            a, z = max(t0 * 4, debut), min((t0 + dur) * 4, debut + pas)
            if z <= a:
                continue
            x0, x1 = xp(a - debut), xp(z - 1 - debut) + PW2
        b += B(f'position: absolute; left: {f1(x0)}px; width: {f1(x1 - x0)}px; top: 0; height: 22px; '
               f'border-radius: 7px; background: {mel(K["facade"], K["rose"], .2)}; display: flex; align-items: center; '
               f'gap: 7px; padding: 0 9px; box-sizing: border-box',
               T(nom, 12, 700, mel(K['rose'], K['blanc'], .5)), T(notes, 11, 500, mel(K['rose'], K['blanc'], .2)))
    return D(f'position: relative; width: {GW2}px; height: 22px', b)


def numeros2(lecture=None, voir=1):
    b = ''
    if voir == 4 and NM < 4:
        u = GW2 / 64
        for i in range(0, 64, 4):
            fort = i % 16 == 0
            t = f'{i // 16 + 1}' if fort else f'{i // 16 + 1}.{i % 16 // 4 + 1}'
            b += D(f'position: absolute; left: {f1(i * u + 3)}px; top: 0; height: 16px; display: flex; '
                   f'align-items: center', T(t, 11, 720 if fort else 500, K['second'] if fort else K['discret']))
        return D(f'position: relative; width: {GW2}px; height: 16px', b)
    for i in range(16 * NM):
        on = i == lecture
        if NM == 1:
            t = str(i + 1)
        elif i % 4 == 0:
            t = f'{i // 16 + 1}' if i % 16 == 0 else f'{i // 16 + 1}.{i % 16 // 4 + 1}'
        else:
            t = '·' if on else ''
        b += D(f'position: absolute; left: {xp(i)}px; width: {PW2}px; top: 0; height: 16px; display: flex; '
               f'align-items: center; justify-content: center',
               T(t, 11, 700 if (on or i % 4 == 0) else 500,
                 K['vert'] if on else (K['second'] if i % 16 == 0 or (NM == 1 and i % 4 == 0) else K['discret'])))
    return D(f'position: relative; width: {GW2}px; height: 16px', b)


def voie2(k, mesure, rangee, sous):
    """Sous la grille d'une grande fenêtre : la force des pas d'une rangée (comptée du bas), une barre par pas.
    rangee None : toutes les notes."""
    notes, n = notes_de(k)
    c = P[k]['c']
    h = 52
    debut, pas = mesure * 16, 16 * NM
    forces = {p - debut: f for (p, r, d, f) in notes if (rangee is None or r == rangee) and debut <= p < debut + pas}
    b = ''
    for i in range(pas):
        b += D(f'position: absolute; left: {xp(i)}px; bottom: 0; width: {PW2}px; height: {h}px; border-radius: 6px; '
               f'background: {K["ecran"]}')
        if i in forces:
            b += D(f'position: absolute; left: {xp(i)}px; bottom: 0; width: {PW2}px; '
                   f'height: {f1(h * forces[i])}px; border-radius: 6px; background: {teinte_pad(c, forces[i])}')
    etiq = D(f'width: {TW}px; flex: none; display: flex; flex-direction: column; align-items: flex-end; '
             f'justify-content: center; line-height: 1.25', T('Force', 13, 650, K['second']),
             T(sous, 11, 500, K['legende']))
    return D('display: flex; gap: 8px', etiq, D(f'position: relative; width: {GW2}px; height: {h}px', b))


def vignette(notes, n, c, w, h, debut=0, pas=64, o=1.):
    """Un motif en petit : ses notes de `debut` à `debut + pas`, sur n rangées. Rend le dedans d'un dessin."""
    hr = (h - 6) / n
    u = w / pas
    b = ''
    for (p, r, d, f) in notes:
        a, z = max(p, debut), min(p + d, debut + pas)
        if z <= a:
            continue
        b += rec((a - debut) * u + .6, 3 + (n - 1 - r) * hr + .3, max((z - a) * u - 1.2, 1.3), max(hr - .6, 1.5), c,
                 .8, o * (1 if f >= 1 else .78 if f > .5 else .55))
    return b


MW, MH = 116, 40           # une mesure, sous la grille


def mesures2(k, mesure=0, lecture=8, voir=1, longueur=4, apc=None):
    """Les mesures du motif, sous la grille : celles qu'on écrit, celle qui joue. apc : la moitié que tiennent
    les pads, 0 ou 1."""
    notes, n = notes_de(k)
    c = P[k]['c']
    montrees = 4 if voir == 4 else NM
    b = ''
    for m in range(4):
        la = m < longueur
        ici = la and mesure <= m < mesure + montrees
        joue = la and (lecture // 16) % max(longueur, 1) == m
        if not la:
            b += B(f'width: {MW}px; height: {MH}px; border-radius: 9px; box-sizing: border-box; '
                   f'border: 1.5px dashed {K["creux"]}; display: flex; align-items: center; justify-content: center; '
                   f'color: {K["discret"]}; flex: none', icone('plus', 'currentColor', 14),
                   nom=f'Ajouter la mesure {m + 1}')
            continue
        dessin = D(f'position: absolute; left: 24px; top: 3px', svg(MW - 28, MH - 6,
                                                                  vignette(notes, n, c, MW - 28, MH - 6, m * 16, 16,
                                                                           1 if ici else .6)))
        avance = ''
        if joue:
            avance = D(f'position: absolute; left: 24px; bottom: 3px; width: {f1((MW - 28) * (lecture % 16 + .5) / 16)}px; '
                       f'height: 2px; border-radius: 1px; background: {K["vert"]}')
        moitie = ''
        if apc is not None and m == mesure and voir != 4:
            moitie = D(f'position: absolute; left: {24 + apc * (MW - 28) / 2 - 2:.1f}px; top: 1px; '
                       f'width: {(MW - 28) / 2 + 4:.1f}px; height: {MH - 2}px; border-radius: 6px; '
                       f'box-shadow: inset 0 0 0 1.5px {K["blanc"]}')
        b += B(f'position: relative; width: {MW}px; height: {MH}px; border-radius: 9px; flex: none; '
               f'background: {mel(K["ecran"], c, .13) if ici else K["ecran"]}; '
               f'box-shadow: inset 0 0 0 1.5px {mel(K["ecran"], c, .75) if ici else K["filet"]}',
               D('position: absolute; left: 8px; top: 0; height: 100%; display: flex; align-items: center',
                 T(str(m + 1), 13, 760 if ici else 600, K['blanc'] if ici else K['legende'])),
               dessin, avance, moitie, nom=f'Mesure {m + 1}', tenu=ici)
    return RANG(6, b)


def tuile2(k, t=32):
    return D(f'width: {t}px; height: {t}px; border-radius: 10px; background: {P[k]["c"]}; display: flex; '
             f'align-items: center; justify-content: center; flex: none', icone(P[k]['ic'], K['encre'], 17, 1.8))


def tete2(k):
    """L'en-tête de la grille : la piste, son son, puis trois outils."""
    c = P[k]['c']
    son = B(f'height: 26px; padding: 0 9px 0 11px; border-radius: 26px; background: {mel(K["panneau"], c, .26)}; '
            f'color: {mel(c, K["blanc"], .35)}; display: flex; align-items: center; gap: 5px; font-size: 12px; '
            f'font-weight: 650; white-space: nowrap; flex: none', P[k]['son'], icone('bas', 'currentColor', 11))
    return D('display: flex; align-items: center; gap: 12px; height: 36px; flex: none',
             tuile2(k), T(P[k]['nom'], 21, 730, K['blanc'], 'letter-spacing: -.015em'), son, RESSORT(),
             RANG(6, bouton('Idées', 'de', None, False, 30, taille=12),
                  bouton('Doubler', 'copier', None, False, 30, taille=12),
                  bouton('', 'corbeille', None, False, 30, nom='Vider le motif')))


def editeur2(k, mesure=0, lecture=8, tenu=None, voir=1, verrous=(), tenue=None, apc=None, coupes=(), choisis=(),
             longueur=4, force=None):
    """La carte du centre : l'en-tête, l'accord, la grille, les numéros, les mesures. force : (rangée comptée
    du bas ou None, son nom), pour la voie de la force d'une grande fenêtre."""
    c = P[k]['c']
    rouleau = voir == 4 and NM < 4
    g = rouleau2(k, lecture) if rouleau else grille2(k, mesure, lecture, tenu, verrous, choisis, coupes)
    if apc is not None and not rouleau:
        n = notes_de(k)[1]
        ph = (GH2 - (n - 1) * PE2) / n
        haut8 = max(n - 8, 0) * (ph + PE2)             # les pads tiennent les huit rangées du bas
        h8 = GH2 - haut8
        w8 = xp(7) + PW2
        g = D(f'position: relative; width: {GW2}px; height: {GH2}px; flex: none', g,
              D(f'position: absolute; left: {xp(apc * 8)}px; top: {f1(haut8)}px; width: {w8}px; height: {f1(h8)}px',
                coins(w8, h8, f'APC · les pads : pas {apc * 8 + 1} à {apc * 8 + 8}', droite=True)))
    acc = accord_au_pas(mesure * 16)
    vide = D(f'width: {TW}px; flex: none')
    melodique = P[k]['sorte'] in ('Mélodie', 'Basse')
    bas = D('display: flex; align-items: center; gap: 8px', vide, mesures2(k, mesure, lecture, voir, longueur, apc),
            RESSORT(),
            RANG(8, T('Notes', 12, 560, K['legende']), segments(['La gamme', 'Toutes'], 0, c, 30, 12))
            if melodique else '',
            RANG(8, T('Voir', 12, 560, K['legende']),
                 segments(['1', '2', '4'], {1: 0, 2: 1, 4: 2}[4 if voir == 4 else NM], c, 30, 12),
                 T('mes.', 12, 560, K['legende'])))
    voie = []
    if VOIE and not rouleau:
        voie = [voie2(k, mesure, *(force or (None, 'chaque note')))]
    corps = D('display: flex; flex-direction: column; gap: 6px; flex: none',
              D('display: flex; gap: 8px', vide, accords2(mesure, voir)),
              D('display: flex; gap: 8px', noms2(k, acc, tenue, coupes), g),
              D('display: flex; gap: 8px', vide, numeros2(lecture, voir)),
              *voie, D('height: 4px'), bas)
    return carte(PILE(12, tete2(k), corps),
                 'padding: 16px 20px 14px 16px; flex: 1; min-width: 0; display: flex; flex-direction: column')


# --- À droite : le son et ses huit macros, puis le pas tenu et le motif -------------------------------

DW = 316                   # la largeur de la colonne de droite


def ligne2(nom, quoi, valeur=''):
    return D('display: flex; align-items: center; gap: 8px; height: 34px',
             T(nom, 12, 560, K['legende'], 'width: 60px; flex: none'), quoi, RESSORT(),
             T(valeur, 12, 620, K['texte']) if valeur else '')


def panneau2(k, pas=None, mini=False, tenue=None, mod=None, son=None):
    """Le son de la piste, comme sur le MiniLab : la molette choisit le son, deux rangées de quatre macros.
    Dessous, le motif ; un pas tenu prend sa place, ou se montre au-dessus de lui dans une grande fenêtre.
    pas : {quoi, ou, force, duree ou repeter, verrous}."""
    c = P[k]['c']
    nom = son or P[k]['son']
    lw, gw = DW - 108, DW - 166          # un choix parmi quelques-uns, une glissière
    cw = (DW - 32) // 4                  # une macro
    tt = 64 if GRAND else 56
    tuile = D(f'width: {tt}px; height: {tt}px; border-radius: 13px; background: {mel(K["panneau"], c, .26)}; '
              f'display: flex; align-items: center; justify-content: center; flex: none',
              forme(FORMES2[nom], tt - 14, tt - 26, c))
    bloc_son = D('position: relative; display: flex; flex-direction: column; gap: 10px; padding: 8px; margin: -8px; '
                 'border-radius: 12px' + (f'; box-shadow: inset 0 0 0 1.5px {K["bord"]}' if mini else ''),
                 D('display: flex; align-items: center; gap: 12px', tuile,
                   PILE(4, RANG(7, T(nom, 18 if GRAND else 16, 700, K['blanc']), puce(P[k]['fam'], None, h=20, taille=10)),
                        T(P[k]['desc'], 12, 500, K['legende']), plus='min-width: 0')),
                 RANG(6, bouton('', 'gauche', None, False, 28, nom='Son précédent'),
                      bouton('', 'droite', None, False, 28, nom='Son suivant'),
                      bouton('Changer', None, c, False, 28, taille=12, plus='flex: 1'),
                      bouton('', 'de', None, False, 28, nom='Varier ce son')),
                 etiquette2('MiniLab · la molette') if mini else '')
    macros = ''
    for i, (n, v) in enumerate(MACROS2[k]):
        macros += molette(n, f'{v}' + FINE + '%', v / 100, c, 62 if GRAND else (56 if DW > 320 else 52), cw,
                          tenu=(tenue == i), mod=(mod[1] if mod and mod[0] == i else None), no=i + 1)
    bloc_macros = D(f'position: relative; display: grid; grid-template-columns: repeat(4, {cw}px); row-gap: '
                    f'12px; padding: 10px 8px 8px; margin: 0 -8px; border-radius: 12px'
                    + (f'; box-shadow: inset 0 0 0 1.5px {K["bord"]}' if mini else ''),
                    macros, etiquette2('MiniLab · les 8 molettes') if mini else '')
    filet = D(f'height: 1px; background: {K["filet"]}; flex: none')
    blocs = [RANG(8, CAP('Le son'), RESSORT(),
                  B(f'height: 24px; padding: 0 8px; border-radius: 7px; display: flex; align-items: center; gap: 5px; '
                    f'color: {K["legende"]}; font-size: 11px; font-weight: 620', icone('reglages', 'currentColor', 13),
                    'Sculpter')),
             bloc_son, bloc_macros]
    if pas:
        rangs = [ligne2('Force', segments(['Doux', 'Moyen', 'Fort'], pas.get('force', 2), c, 30, 12, lw))]
        if 'duree' in pas:
            rangs.append(ligne2('Durée', segments(['1', '2', '3', '4', '6', '8'],
                                                  [1, 2, 3, 4, 6, 8].index(pas['duree']), c, 30, 12, lw)))
        else:
            rangs.append(ligne2('Répéter', segments(['×1', '×2', '×3', '×4'], pas.get('repeter', 0), c, 30, 12, lw)))
        rangs.append(ligne2('Chance', glissiere(1., c, gw), '100' + FINE + '%'))
        for (n, val, v) in pas.get('verrous', ()):
            rangs.append(D('display: flex; align-items: center; gap: 8px; height: 34px',
                           D('width: 60px; flex: none; display: flex; align-items: center; gap: 4px; overflow: hidden',
                             icone('cadenas', K['citron'], 11), T(n, 12, 600, K['citron'])),
                           glissiere(v, K['citron'], gw), RESSORT(), T(val, 12, 620, K['texte'])))
        blocs += [filet, PILE(2, RANG(8, CAP('Le pas'), RESSORT(), T(pas['quoi'], 12, 680, K['blanc']),
                                      T(pas['ou'], 12, 500, K['legende'])), D('height: 2px'), *rangs)]
    if P[k]['sorte'] == 'Arpège':
        motif = [ligne2('Sens', segments(['Monte', 'Desc.', 'A-R', 'Hasard'], 0, c, 30, 11, lw)),
                 ligne2('Octaves', segments(['1', '2', '3', '4'], 1, c, 30, 12, lw))]
    elif P[k]['sorte'] == 'Accords':
        motif = [ligne2('Égrener', glissiere(.3, c, gw), '20' + FINE + 'ms')]
    else:
        motif = []
    motif = ([ligne2('Un pas', segments(['1/8', '1/8 T', '1/16', '1/32'], 2, c, 30, 11, lw))] + motif
             + [ligne2('Swing', glissiere(.04, c, gw), '51' + FINE + '%'),
                ligne2('Humain', glissiere(.12, c, gw), '12' + FINE + '%')])
    if not pas or GRAND:
        blocs += [filet, PILE(2, CAP('Le motif'), D('height: 2px'), *motif)]
    return carte(PILE(14, *blocs),
                 f'width: {DW}px; padding: 16px; flex: none; display: flex; flex-direction: column; overflow: hidden')


def etiquette2(texte, gauche=12):
    """La petite étiquette blanche qui dit quel contrôleur tient cette zone."""
    return D(f'position: absolute; left: {gauche}px; top: -9px; height: 16px; padding: 0 7px; border-radius: 8px; '
             f'background: {K["blanc"]}; color: {K["nuit"]}; font-size: 10px; font-weight: 750; '
             f'letter-spacing: .06em; display: flex; align-items: center; white-space: nowrap; '
             f'text-transform: uppercase', texte)


# --- Dessous : les pistes. Huit places, comme les huit colonnes de l'APC ------------------------------

CW, CH = 150, 112          # une place
CG = 8                     # l'écart entre deux
VW, VH = 94, 28            # le motif en petit


def fader_piste(gain, c, niveau, h=CH - 20, eteint=False, tenu=False, norme=None):
    """Le fader d'une place et son niveau : ce que tient le fader de l'APC sous elle. norme : une valeur de
    0 à 1 à la place d'un gain (un pano, un envoi)."""
    haut = (1 - norme) if norme is not None else place_db(gain)
    y = 2 + (h - 4 - 9) * haut
    b = rec(8, 2, 4, h - 4, K['ecran'], 2)
    b += rec(8, y + 4, 4, max(h - 2 - y - 4, 0), K['eteint'] if eteint else c, 2)
    b += rec(1, y, 18, 9, K['ivoire'], 3, contour=K['blanc'] if tenu else None, e=1.5)
    b += ligne(4.5, y + 4.5, 14.5, y + 4.5, K['ivoire_ombre'], 1.4)
    n = int((h - 4) // 4)
    for i in range(n):
        f = i / (n - 1)
        on = (f <= niveau) and not eteint
        teinte = K['rouge'] if f > .93 else K['citron'] if f > .8 else K['vert']
        b += rec(23, h - 2 - (i + 1) * 4 + 1, 4, 3, teinte if on else K['releve'], 1)
    return svg(27, h, b)


def bouton_ms(lettre, on, c, nom):
    fond = c if on else K['ecran']
    return B(f'width: 23px; height: 20px; border-radius: 6px; background: {fond}; '
             f'color: {K["encre"] if on else K["legende"]}; font-size: 11px; font-weight: 780; display: flex; '
             f'align-items: center; justify-content: center; flex: none'
             f'{"" if on else "; box-shadow: inset 0 0 0 1px " + K["bord"]}', lettre, nom=nom, tenu=on)


def place(k, choisie=False, muette=False, seule=False, tue=False, lecture=8, banque=0, tenu_fader=False):
    """Une piste dans sa place : son numéro, son nom, son son, son motif en petit, couper, écouter seule,
    son fader. tue : une autre est écoutée seule."""
    p = P[k]
    c = p['c']
    eteinte = muette or tue
    notes, n = notes_de(k)
    numero = D(f'width: 18px; height: 18px; border-radius: 6px; background: {K["eteint"] if eteinte else c}; '
               f'color: {K["encre"]}; font-size: 11px; font-weight: 800; display: flex; align-items: center; '
               f'justify-content: center; flex: none', str(k + 1))
    v = rec(0, 0, VW, VH, K['ecran'] if not choisie else mel(K['ecran'], c, .1), 6)
    v += vignette(notes, n, K['eteint'] if eteinte else c, VW, VH, 0, 64, .8 if eteinte else 1)
    for m in range(1, 4):
        v += ligne(m * VW / 4, 3, m * VW / 4, VH - 3, K['filet'])
    v += ligne((lecture + .5) * VW / 64, 1.5, (lecture + .5) * VW / 64, VH - 1.5, K['vert'], 1.5)
    if banque == 0:
        val, fad = nb(VOL2[k], 1), fader_piste(VOL2[k], c, NIV2[k], eteint=eteinte, tenu=tenu_fader)
    elif banque == 1:
        val = pano_court(PANO2[k])
        fad = fader_piste(0, c, NIV2[k], eteint=eteinte, norme=.5 + PANO2[k] / 100)
    else:
        e = (ECHO2 if banque == 2 else REV2)[k]
        val, fad = f'{e}{FINE}%', fader_piste(0, c, NIV2[k], eteint=eteinte, norme=e / 100)
    tete = B('display: flex; flex-direction: column; gap: 3px; align-items: flex-start; width: 100%',
             RANG(7, numero, T(p['nom'], 13, 720 if choisie else 620,
                               K['discret'] if eteinte else (K['blanc'] if choisie else K['texte']))),
             T(p['son'], 11, 500, K['discret'] if eteinte else K['legende'], 'line-height: 13px'),
             D('height: 1px'), svg(VW, VH, v), nom=f'Choisir {p["nom"]}', tenu=choisie)
    bas = RANG(4, bouton_ms('M', muette, K['rouge'], f'Couper {p["nom"]}'),
               bouton_ms('S', seule, K['citron'], f'Écouter {p["nom"]} seule'), RESSORT(),
               T(val, 10.5, 600, K['discret'] if eteinte else K['legende']))
    dessus = ''
    if choisie:
        dessus = D(f'position: absolute; left: 12px; right: 12px; top: 0; height: 3px; border-radius: 0 0 3px 3px; '
                   f'background: {c}')
    return D(f'position: relative; width: {CW}px; height: {CH}px; border-radius: 12px; box-sizing: border-box; '
             f'padding: 10px 8px 10px 10px; display: flex; gap: 8px; flex: none; '
             f'background: {K["releve"] if choisie else K["panneau"]}'
             f'{"; box-shadow: inset 0 0 0 1px " + K["bord"] if choisie else ""}',
             dessus,
             D(f'width: {VW}px; display: flex; flex-direction: column; justify-content: space-between; flex: none',
               tete, bas),
             fad)


def pano_court(v):
    return 'C' if v == 0 else (f'G{FINE}{-v}' if v < 0 else f'D{FINE}{v}')


def place_vide(k, tenue=False):
    """Une place libre : un clic, ou son bouton sur l'APC, et la piste se choisit."""
    return B(f'width: {CW}px; height: {CH}px; border-radius: 12px; box-sizing: border-box; flex: none; '
             f'border: 1.5px dashed {K["blanc"] if tenue else K["creux"]}; display: flex; flex-direction: column; '
             f'align-items: center; justify-content: center; gap: 6px; '
             f'color: {K["blanc"] if tenue else K["discret"]}'
             f'{"; background: " + K["panneau"] if tenue else ""}',
             icone('plus', 'currentColor', 18), T(f'Piste {k + 1}', 11.5, 600, 'currentColor'),
             nom=f'Ajouter la piste {k + 1}')


def place_general():
    h = CH - 20
    b = ''
    y = 2 + (h - 4 - 9) * place_db(0)
    b += rec(8, 2, 4, h - 4, K['ecran'], 2) + rec(8, y + 4, 4, h - 2 - y - 4, K['ivoire'], 2)
    b += rec(1, y, 18, 9, K['ivoire'], 3) + ligne(4.5, y + 4.5, 14.5, y + 4.5, K['ivoire_ombre'], 1.4)
    n = int((h - 4) // 4)
    for (x, niv) in ((24, .78), (30, .72)):
        for i in range(n):
            f = i / (n - 1)
            teinte = K['rouge'] if f > .93 else K['citron'] if f > .8 else K['vert']
            b += rec(x, h - 2 - (i + 1) * 4 + 1, 4, 3, teinte if f <= niv else K['releve'], 1)
    return D(f'flex: 1; min-width: 0; height: {CH}px; border-radius: 12px; box-sizing: border-box; '
             f'padding: 10px 8px 10px 10px; display: flex; gap: 6px; background: {K["panneau"]}',
             D('flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between',
               PILE(3, T('Général', 13, 650, K['texte']), T('crête −0,8', 10.5, 500, K['legende'])),
               T('0,0', 10.5, 600, K['legende'])),
             svg(34, h, b))


FADERS = ['Volumes', 'Panos', 'Écho', 'Réverbe', 'Macros']


def pistes2(choisie=4, muettes=(), seule=None, nb_pistes=6, banque=0, lecture=8, apc=False, vide_tenue=None,
            scene='Refrain', dit=''):
    """La bande des pistes : huit places et le général. On y choisit, on y coupe, on y ajoute."""
    cases = []
    for k in range(8):
        if k < nb_pistes:
            cases.append(place(k, k == choisie, k in muettes, seule == k, seule is not None and seule != k, lecture,
                               banque))
        else:
            cases.append(place_vide(k, vide_tenue == k))
    rangee = D(f'position: relative; display: flex; gap: {CG}px; flex: none', *cases,
               coins(8 * CW + 7 * CG, CH, 'APC · les 8 boutons du bas, les 8 faders', bas=True, marge=5)
               if apc else '')
    tout_rendre = ''
    if muettes or seule is not None:
        tout_rendre = bouton('Tout rendre', None, None, False, 26, taille=11)
    tete = D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none',
             CAP('Les pistes'), T(f'{nb_pistes} sur 8', 11, 500, K['legende']),
             T(dit, 11, 600, K['citron']) if dit else '', tout_rendre, RESSORT(),
             RANG(7, T('Les faders', 11, 560, K['legende']), segments(FADERS, banque, None, 26, 11)),
             D(f'width: 1px; height: 16px; background: {K["filet"]}'),
             B(f'height: 26px; padding: 0 9px; border-radius: 8px; background: {K["releve"]}; display: flex; '
               f'align-items: center; gap: 6px', T('Scène', 11, 560, K['legende']), T(scene, 11.5, 680, K['texte']),
               icone('bas', K['legende'], 11)),
             bouton('Mixage', 'haut', None, False, 26, taille=11))
    return carte(PILE(8, tete, D(f'display: flex; gap: {CG}px', rangee, place_general())),
                 'height: 170px; padding: 12px 14px; flex: none')


# --- La bande dans une grande fenêtre : les tranches du mixage, sans rien déplier ---------------------

def tranche_etroite2(nom, vol, niv, effets, c, w, hf, crete=None, plus=''):
    """Un retour, ou le général, dans la bande : son nom, ses effets, son long fader."""
    return D(f'{"width: " + str(w) + "px; flex: none" if w else "flex: 1; min-width: 0"}; border-radius: 12px; '
             f'box-sizing: border-box; padding: 12px 10px; display: flex; flex-direction: column; gap: 10px; '
             f'background: {K["panneau"]}',
             D('height: 34px; display: flex; align-items: flex-start', T(nom, 13.5 + GRAND, 650, K['texte'])),
             PILE(4, *[effet2(n, c) for n in effets]),
             RESSORT(),
             D('display: flex; justify-content: center; align-items: center; gap: 4px',
               fader(vol, c, hf, 36, niv), niveaux(hf - 12, niv, w=5, crete=crete),
               niveaux(hf - 12, niv * .94, w=5) if crete else ''),
             D('display: flex; justify-content: center; height: 20px; align-items: center',
               T(nb(vol, 1) + (FINE + 'dB' if GRAND else ''), 10.5 + GRAND, 600, K['legende'])))


def tranche_large(k, w, h, choisie=False, muette=False, seule=False, tue=False, lecture=8):
    """Une piste dans la bande d'une grande fenêtre : ce que dit sa place, et sa tranche entière dessous.
    À gauche ses effets, ses envois et son pano ; à droite son long fader."""
    p = P[k]
    c = p['c']
    eteinte = muette or tue
    notes, n = notes_de(k)
    numero = D(f'width: 20px; height: 20px; border-radius: 6px; background: {K["eteint"] if eteinte else c}; '
               f'color: {K["encre"]}; font-size: 12px; font-weight: 800; display: flex; align-items: center; '
               f'justify-content: center; flex: none', str(k + 1))
    vw, vh = w - 20, (56 if h >= 440 else 40)
    v = rec(0, 0, vw, vh, K['ecran'] if not choisie else mel(K['ecran'], c, .1), 7)
    v += vignette(notes, n, K['eteint'] if eteinte else c, vw, vh, 0, 64, .8 if eteinte else 1)
    for m in range(1, 4):
        v += ligne(m * vw / 4, 4, m * vw / 4, vh - 4, K['filet'])
    v += ligne((lecture + .5) * vw / 64, 2, (lecture + .5) * vw / 64, vh - 2, K['vert'], 1.5)
    tete = D('display: flex; align-items: flex-start; gap: 6px; height: 34px',
             B('display: flex; align-items: flex-start; gap: 8px; flex: 1; min-width: 0', numero,
               PILE(2, T(p['nom'], 13.5 + GRAND, 720 if choisie else 620,
                         K['discret'] if eteinte else (K['blanc'] if choisie else K['texte']), 'line-height: 20px'),
                    T(p['son'], 11, 500, K['discret'] if eteinte else K['legende'], 'line-height: 12px')),
               nom=f'Choisir {p["nom"]}', tenu=choisie),
             RANG(4, bouton_ms('M', muette, K['rouge'], f'Couper {p["nom"]}'),
                  bouton_ms('S', seule, K['citron'], f'Écouter {p["nom"]} seule')))
    corps_h = h - 24 - 34 - 10 - vh - 12
    hf = corps_h - 26
    gauche_w = w - 20 - 58 - 10
    chaine = ''.join(effet2(nom, K['eteint'] if eteinte else c) for nom in CHAINES2[k])
    chaine += B(f'height: 24px; border-radius: 7px; border: 1.5px dashed {K["creux"]}; box-sizing: border-box; '
                f'display: flex; align-items: center; justify-content: center; color: {K["discret"]}',
                icone('plus', 'currentColor', 12), nom='Ajouter un effet')
    echo = petite_molette('Écho', f'{ECHO2[k]}{FINE}%', ECHO2[k] / 100, c, eteinte=eteinte)
    rev = petite_molette('Réverbe', f'{REV2[k]}{FINE}%', REV2[k] / 100, c, eteinte=eteinte)
    pano = petite_molette('Pano', pano_court(PANO2[k]), .5 + PANO2[k] / 100, c, centre=True, eteinte=eteinte)
    if gauche_w >= 162:
        molettes_, mh = D('display: flex; justify-content: space-between', echo, rev, pano), 66
    else:
        molettes_, mh = PILE(8, D('display: flex; justify-content: space-between', echo, rev),
                             D('display: flex; justify-content: center', pano)), 140
    # ce qu'elle sonne, quand la bande est assez haute : son spectre, entre son motif et ses effets
    libre = corps_h - 80 - mh - 20
    spectre_ = ''
    if libre >= 70:
        spectre_ = spectre_tranche(k, mel(K['ecran'], K['eteint'] if eteinte else c, .6), gauche_w,
                                   min(libre, 150))
    gauche = D(f'width: {gauche_w}px; flex: none; display: flex; flex-direction: column; gap: 10px',
               spectre_, PILE(4, chaine), RESSORT(), molettes_)
    droite = D('width: 58px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 6px',
               D('display: flex; align-items: center; gap: 5px',
                 fader(VOL2[k], c, hf, 40, NIV2[k], eteinte), niveaux(hf - 12, 0 if eteinte else NIV2[k], w=5)),
               T(nb(VOL2[k], 1) + (FINE + 'dB' if GRAND else ''), 10.5 + GRAND, 600,
                 K['discret'] if eteinte else K['legende']))
    dessus = ''
    if choisie:
        dessus = D(f'position: absolute; left: 12px; right: 12px; top: 0; height: 3px; border-radius: 0 0 3px 3px; '
                   f'background: {c}')
    return D(f'position: relative; width: {w}px; height: {h}px; border-radius: 12px; box-sizing: border-box; '
             f'padding: 12px 10px; display: flex; flex-direction: column; flex: none; '
             f'background: {K["releve"] if choisie else K["panneau"]}'
             f'{"; box-shadow: inset 0 0 0 1px " + K["bord"] if choisie else ""}',
             dessus, tete, D('height: 10px; flex: none'), svg(vw, vh, v), D('height: 12px; flex: none'),
             D(f'display: flex; gap: 10px; height: {corps_h}px', gauche, droite))


def bande_tranches(choisie=4, muettes=(), seule=None, nb_pistes=6, banque=0, lecture=8, apc=False, scene='Refrain',
                   dit=''):
    """La bande des pistes quand la fenêtre a la hauteur : chaque place porte sa tranche. Rien à déplier."""
    h = BANDE - 60
    cases = ''
    for k in range(8):
        if k < nb_pistes:
            cases += tranche_large(k, TMW, h, k == choisie, k in muettes, seule == k,
                                   seule is not None and seule != k, lecture)
        else:
            cases += B(f'width: {TMW}px; height: {h}px; border-radius: 12px; box-sizing: border-box; flex: none; '
                       f'border: 1.5px dashed {K["creux"]}; display: flex; flex-direction: column; gap: 6px; '
                       f'align-items: center; justify-content: center; color: {K["discret"]}',
                       icone('plus', 'currentColor', 18), T(f'Piste {k + 1}', 11.5 + GRAND, 600, 'currentColor'),
                       nom=f'Ajouter la piste {k + 1}')
    rangee = D(f'position: relative; display: flex; gap: {CG}px; flex: none', cases,
               coins(8 * TMW + 7 * CG, h, 'APC · les 8 boutons du bas, les 8 faders', bas=True, marge=5)
               if apc else '')
    hf = h - 24 - 34 - 10 - 24 - 10 - 20 - 10
    reste = D(f'display: flex; gap: {CG}px; flex: 1; min-width: 0',
              D(f'width: 1px; background: {K["filet"]}; flex: none; margin: 6px 0'),
              tranche_etroite2('Écho', -6.2, .3, ['Ruban'], K['ivoire'], RW, hf),
              tranche_etroite2('Réverbe', -9.0, .34, ['Salle'], K['ivoire'], RW, hf),
              tranche_etroite2('Général', 0, .78, ['Limiteur'], K['ivoire'], None, hf, crete=.9))
    tout_rendre = bouton('Tout rendre', None, None, False, 26, taille=11) if (muettes or seule is not None) else ''
    tete = D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none',
             CAP('Les pistes'), T(f'{nb_pistes} sur 8', 11, 500, K['legende']),
             T(dit, 11, 600, K['citron']) if dit else '', tout_rendre, RESSORT(),
             RANG(7, T('Les faders', 11, 560, K['legende']), segments(FADERS, banque, None, 26, 11)),
             D(f'width: 1px; height: 16px; background: {K["filet"]}'),
             B(f'height: 26px; padding: 0 9px; border-radius: 8px; background: {K["releve"]}; display: flex; '
               f'align-items: center; gap: 6px', T('Scène', 11, 560, K['legende']), T(scene, 11.5, 680, K['texte']),
               icone('bas', K['legende'], 11)),
             bouton('Replier', 'bas', None, False, 26, taille=11))
    return carte(PILE(8, tete, D(f'display: flex; gap: {CG}px', rangee, reste)),
                 'padding: 12px 14px 14px; flex: 1; min-height: 0')


# --- Compo : les écrans ---------------------------------------------------------------------------------

def compo(k=4, mesure=0, lecture=8, tenu=None, voir=1, pas=None, tenue=None, muettes=(), seule=None, nb_pistes=6,
          banque=0, reperes=False, par_dessus='', verrous=(), coupes=(), vide_tenue=None, dit='', mod=None,
          macro_tenue=None, choisis=(), taille=(1440, 900), mesures=None, force=None, **b):
    """L'écran de Compo, dans une fenêtre de la taille dite."""
    regler(*taille, mesures)
    apc = 0 if reperes else None
    ed = editeur2(k, mesure, lecture, tenu, voir, verrous, tenue, apc, coupes, choisis, force=force)
    son = panneau2(k, pas, reperes, macro_tenue, mod)
    if FORME == 'places':
        haut = D(f'display: flex; gap: {ECART}px; flex: 1; min-height: 0', ed, son)
        bas = pistes2(k, muettes, seule, nb_pistes, banque, lecture, reperes, vide_tenue, dit=dit)
    else:
        haut = D(f'display: flex; gap: {ECART}px; flex: none; height: {H - 52 - HAUT - MARGE - ECART - BANDE}px',
                 ed, son)
        bas = bande_tranches(k, muettes, seule, nb_pistes, banque, lecture, reperes, dit=dit)
    ecran = fenetre2(haut + bas, par_dessus, **b)
    regler()
    return ecran


def compo_batterie():
    return compo(4)


def compo_melodie():
    """Un pas tenu : à droite, le pas prend la place sous le son."""
    return compo(3, tenu=(8, 1), tenue=1, pas=dict(quoi='A#4', ou='pas 9', force=2, duree=3))


def compo_quatre():
    """La sixième piste, les quatre mesures d'un coup."""
    return compo(5, voir=4, lecture=8)


def compo_couper():
    """Une piste coupée, une autre écoutée seule, un fût coupé : tout se lit dans la bande."""
    return compo(4, muettes=(0,), seule=1, coupes=(3,), dit='Basse seule · Accords coupée')


SORTES = [('Batterie', 'grille', 'Huit fûts, un kit.', K['cyan']),
          ('Basse', 'vague', 'Une note à la fois, sur les accords.', K['bleu']),
          ('Accords', 'clavier', 'Plaque la progression.', K['rose']),
          ('Arpège', 'haut', 'Égrène la progression.', K['vert']),
          ('Mélodie', 'note', 'Des notes libres, dans la gamme.', K['violet'])]


def feuille_piste(choix=4, k=6):
    """Ce qu'ouvre une place libre : la sorte de piste. Une molette et un appui suffisent."""
    tw = 118
    tuiles = ''
    for i, (nom, ic, quoi, c) in enumerate(SORTES):
        on = i == choix
        tuiles += B(f'width: {tw}px; height: 116px; border-radius: 12px; box-sizing: border-box; padding: 12px; '
                    f'display: flex; flex-direction: column; gap: 8px; flex: none; '
                    f'background: {K["releve"] if on else K["panneau"]}'
                    f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 1px" if on else ""}',
                    D(f'width: 30px; height: 30px; border-radius: 9px; background: {c}; display: flex; '
                      f'align-items: center; justify-content: center', icone(ic, K['encre'], 16, 1.8)),
                    T(nom, 14, 720, K['blanc']),
                    T(quoi, 11.5, 500, K['legende'], 'white-space: normal; line-height: 15px'), tenu=on)
    w = 5 * tw + 4 * 8 + 32
    # la place 7 : son milieu, compté depuis la gauche de la fenêtre
    xc = 16 + 14 + k * (CW + CG) + CW / 2
    gauche = xc - w / 2
    bec = svg(22, 11, f'<path d="M0 0h22L11 11z" fill="{K["survol"]}"></path>')
    return D(f'position: absolute; left: {f1(gauche)}px; bottom: {16 + 12 + CH + 14}px; width: {w}px; '
             f'border-radius: 16px; background: {K["survol"]}; padding: 16px; box-sizing: border-box; '
             f'box-shadow: 0 24px 60px rgba(0, 0, 0, .6), inset 0 0 0 1px {K["creux"]}; display: flex; '
             f'flex-direction: column; gap: 12px',
             RANG(8, T('Nouvelle piste', 15, 720, K['blanc']), T(f'place {k + 1}', 12, 500, K['legende']), RESSORT(),
                  T('son premier son', 11.5, 500, K['legende']), puce('Néon', K['cyan'], h=22, taille=11)),
             D('display: flex; gap: 8px', tuiles),
             D(f'position: absolute; left: {f1(w / 2 - 11)}px; bottom: -10px', bec))


def compo_ajouter():
    """Une place libre tenue : la sorte de piste se choisit, la piste arrive avec un son."""
    return compo(4, vide_tenue=6, par_dessus=feuille_piste(0, 6))


def menu_piste(k=5):
    """Le menu d'une place : ce qu'on fait d'une piste entière."""
    p = P[k]
    w = 252
    teintes = [K['rose'], K['bleu'], K['vert'], K['violet'], K['cyan'], AMBRE, K['menthe'], LILAS]

    def rang(ic, t, droite='', c=None):
        return B(f'height: 32px; padding: 0 10px; border-radius: 8px; display: flex; align-items: center; gap: 10px; '
                 f'width: 100%; box-sizing: border-box', icone(ic, c or K['second'], 15),
                 T(t, 13, 600, c or K['texte']), RESSORT(), T(droite, 11.5, 600, K['discret']) if droite else '')
    filet = D(f'height: 1px; background: {K["creux"]}; margin: 5px 2px')
    numero = D(f'width: 18px; height: 18px; border-radius: 6px; background: {p["c"]}; color: {K["encre"]}; '
               f'font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; '
               f'flex: none', str(k + 1))
    nom = D(f'height: 34px; border-radius: 9px; background: {K["ecran"]}; box-shadow: inset 0 0 0 1.5px '
            f'{K["blanc"]}; display: flex; align-items: center; gap: 8px; padding: 0 9px; box-sizing: border-box',
            numero, T(p['nom'], 14, 700, K['blanc']),
            D(f'width: 1.5px; height: 16px; background: {K["blanc"]}; margin-left: -6px'))
    pastilles_ = D('display: flex; justify-content: space-between; padding: 8px 10px 4px',
                   *[B(f'width: 20px; height: 20px; border-radius: 50%; background: {t}'
                       f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 2px" if t == p["c"] else ""}',
                       nom=f'Teinte {i + 1}') for i, t in enumerate(teintes)])
    xc = 16 + 14 + k * (CW + CG) + CW / 2
    bec = svg(22, 11, f'<path d="M0 0h22L11 11z" fill="{K["survol"]}"></path>')
    return D(f'position: absolute; left: {f1(xc - w / 2)}px; bottom: {16 + 12 + CH + 14}px; width: {w}px; '
             f'border-radius: 14px; background: {K["survol"]}; padding: 10px; box-sizing: border-box; '
             f'box-shadow: 0 24px 60px rgba(0, 0, 0, .6), inset 0 0 0 1px {K["creux"]}; display: flex; '
             f'flex-direction: column; gap: 1px',
             nom, pastilles_, filet,
             rang('copier', 'Dupliquer', 'vers la place 7'),
             rang('gauche', 'Déplacer à gauche'),
             rang('droite', 'Déplacer à droite'),
             filet,
             rang('croix', 'Vider le motif'),
             rang('corbeille', 'Retirer la piste', c=K['rouge']),
             D(f'position: absolute; left: {f1(w / 2 - 11)}px; bottom: -10px', bec))


def compo_menu():
    """Un clic droit sur une place : renommer, teinter, dupliquer, déplacer, vider, retirer."""
    return compo(5, voir=4, par_dessus=menu_piste(5))


def compo_reperes():
    """Les deux contrôleurs branchés : les coins blancs disent ce que tient chacun."""
    return compo(3, tenu=(6, 3), tenue=3, reperes=True, apc=True, mini=True, capture=True,
                 pas=dict(quoi='F#4', ou='pas 7', force=2, duree=2, verrous=[('Brill.', '74' + FINE + '%', .74)]),
                 verrous=((6, 3),), mod=(0, .74), macro_tenue=0)


# --- Les grandes fenêtres --------------------------------------------------------------------------------

def compo_grand():
    """Le 27 pouces, 2560 × 1440 : deux mesures en grands pads, le pas tenu et le motif ensemble, la force des
    pas sous la grille, et le mixage dans la bande."""
    return compo(4, tenu=(4, 0), tenue=0, pas=dict(quoi='Kick', ou='pas 5', force=2, repeter=0),
                 taille=(2560, 1440), force=(7, 'Kick'))


def compo_grand_melodie():
    """Le 27 pouces, une mélodie : deux octaves d'un coup, les deux contrôleurs branchés."""
    global OCTAVES
    OCTAVES = 2
    try:
        return compo(3, tenu=(6, 10), tenue=10, reperes=True, apc=True, mini=True, capture=True,
                     pas=dict(quoi='F#4', ou='pas 7', force=2, duree=2,
                              verrous=[('Brill.', '74' + FINE + '%', .74)]),
                     verrous=((6, 10),), mod=(0, .74), macro_tenue=0, taille=(2560, 1440))
    finally:
        OCTAVES = 1


def compo_grand_quatre():
    """Le 27 pouces, quatre mesures au choix : tout le motif en pads."""
    return compo(4, taille=(2560, 1440), mesures=4, force=(7, 'Kick'))


def compo_moyen():
    """1920 × 1080 : deux mesures, et la bande porte déjà les tranches."""
    return compo(4, taille=(1920, 1080))


def mini_ecran(w, h, ech):
    """L'écran de Compo dans une fenêtre de w × h, en petit : ses vraies mesures, à l'échelle."""
    regler(w, h)

    def R(x, y, ww, hh, fond, r=4, plus=''):
        return D(f'position: absolute; left: {f1(x * ech)}px; top: {f1(y * ech)}px; width: {f1(ww * ech)}px; '
                 f'height: {f1(hh * ech)}px; border-radius: {r}px; background: {fond}{"; " + plus if plus else ""}')
    c, cs, cp = K['cyan'], K['violet'], K['bleu']
    y0 = 52 + HAUT
    bande_y = h - MARGE - BANDE
    ed_h = bande_y - ECART - y0
    ed_w = w - 2 * MARGE - ECART - DW
    b = R(0, 0, w, 52, K['nuit'], 0)
    b += R(MARGE, y0, ed_w, ed_h, K['facade'], 6)
    gx, gy = MARGE + 16 + TW + 8, y0 + 16 + 36 + 12 + 22 + 6
    for m in range(NM):
        for t in range(4):
            x = gx + xp(16 * m + 4 * t)
            b += R(x, gy, xp(16 * m + 4 * t + 3) + PW2 - xp(16 * m + 4 * t), GH2, mel(K['ecran'], c, .42), 3)
    if VOIE:
        b += R(gx, gy + GH2 + 28, GW2, 52, mel(K['ecran'], c, .2), 3)
    px = w - MARGE - DW
    b += R(px, y0, DW, ed_h, K['facade'], 6)
    b += R(px + 16, y0 + 40, DW - 32, 250 if GRAND else 215, mel(K['ecran'], cs, .38), 4)
    b += R(MARGE, bande_y, w - 2 * MARGE, BANDE, K['facade'], 6)
    if FORME == 'places':
        for i in range(8):
            b += R(MARGE + 14 + i * (CW + CG), bande_y + 46, CW, CH, mel(K['ecran'], cp, .42 if i < 6 else .14), 3)
    else:
        for i in range(8):
            b += R(MARGE + 14 + i * (TMW + CG), bande_y + 46, TMW, BANDE - 60, mel(K['ecran'], cp, .42 if i < 6 else .14), 3)
    ecran_ = D(f'position: relative; width: {f1(w * ech)}px; height: {f1(h * ech)}px; border-radius: 10px; '
               f'background: {K["ecran"]}; box-shadow: inset 0 0 0 1px {K["bord"]}, 0 16px 40px rgba(0, 0, 0, .4); '
               f'overflow: hidden; flex: none', b)
    dit = (NM, FORME, PW2, PH2)
    regler()
    return ecran_, dit


def tailles():
    """Ce que fait la fenêtre quand elle grandit : la règle, et les trois tailles à l'échelle."""
    ech = .2
    fen = []
    for (nom, w, h, lignes) in (
            ('Le portable', 1440, 900, ['Une mesure à la fois', 'Les pistes en places : le mixage se déplie',
                                        'Le pas tenu prend la place du motif']),
            ('Un écran moyen', 1920, 1080, ['Deux mesures', 'La bande porte les tranches du mixage',
                                           'Un panneau du son plus large']),
            ('Ton 27 pouces', 2560, 1440, ['Deux mesures en grands pads, ou les quatre', 'Le mixage en long, la force '
                                           'des pas sous la grille', 'Le pas tenu et le motif ensemble'])):
        e, (nm, forme_, pw, ph) = mini_ecran(w, h, ech)
        fen.append(PILE(12, e,
                        PILE(3, RANG(9, T(nom, 16, 720, K['blanc']),
                                     T(f'{w} × {h}', 12.5, 600, K['legende'])),
                             *[RANG(7, D(f'width: 4px; height: 4px; border-radius: 50%; background: {K["discret"]}; '
                                         f'flex: none'), T(x, 12.5, 500, K['second'])) for x in lignes]),
                        plus=f'width: {f1(w * ech)}px; flex: none'))
    rangee = D('display: flex; align-items: flex-end; justify-content: space-between; flex: none', *fen)

    def regle_(t, x):
        return D(f'border-radius: 14px; background: {K["panneau"]}; padding: 16px 18px; display: flex; '
                 f'flex-direction: column; gap: 4px', T(t, 14, 700, K['blanc']),
                 T(x, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'))
    regles = D('display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; flex: none',
               regle_('La grille gagne des mesures', 'Une, puis deux, puis quatre : une de plus dès qu’un pad garde '
                      '34 pixels de large. Un pad ne s’étire jamais au-delà de 64.'),
               regle_('La bande prend la hauteur qui reste', 'Des places tant que la fenêtre est basse. Dès qu’elle '
                      'laisse 410 pixels, chaque place porte sa tranche : effets, envois, pano, long fader.'),
               regle_('Le son s’élargit', 'De 316 à 392 pixels : des molettes plus grandes, et le pas tenu au-dessus '
                      'du motif au lieu de le remplacer.'),
               regle_('Rien ne change de place', 'La grille, les pistes dessous, le son à droite, à toutes les '
                      'tailles. Les pads de l’APC tiennent toujours huit pas sur huit rangées : les coins le disent.'),
               regle_('C’est la fenêtre qui compte', 'En plein écran sur le 27 pouces, ou agrandie sous la barre des '
                      'menus : la bande absorbe l’écart. La plus petite fenêtre reste 1180 × 760.'),
               regle_('Tout grossir, si on veut', '⌘ + et ⌘ − grossissent l’interface entière, pour jouer loin de '
                      'l’écran. La mise en page suit, comme dans une fenêtre plus petite.'))
    return D(f'width: {W}px; height: {H}px; box-sizing: border-box; padding: 44px 52px; overflow: hidden; '
             f'background: {K["facade"]}; color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; '
             f'font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; display: flex; '
             f'flex-direction: column; justify-content: space-between',
             PILE(8, D('display: flex; align-items: center; gap: 14px', logo(32),
                       T('Rien ne grossit, tout se déplie.', 38, 780, K['blanc'], 'letter-spacing: -.03em')),
                  T('Du portable au 27 pouces, la même disposition : une fenêtre plus grande montre plus de mesures '
                    'et porte le mixage, sans rien étirer.', 15, 500, K['legende'])),
             rangee, regles)


# --- Les pistes dépliées : le mixage ---------------------------------------------------------------------

CHAINES2 = [['Chorus', 'Écho ruban'], ['Saturation', 'Compresseur'], ['Chorus', 'Grains'], ['Saturation', 'Égaliseur'],
            ['Compresseur', 'Pompe'], ['Distorsion', 'Filtre']]
TIROIR = 132               # une tranche du tiroir, quand la bande est dépliée par-dessus la grille
TMW = 127                  # une tranche de la bande, dans une grande fenêtre : regler() la pose
TMH = 190                  # la course de son fader


def petite_molette(nom, val, v, c, centre=False, eteinte=False):
    return D('display: flex; flex-direction: column; align-items: center; gap: 2px; flex: none; width: 54px',
             couronne(v, c, 36, centre, eteinte, n=13), T(nom, 10.5, 600, K['second'], 'line-height: 13px'),
             T(val, 10.5, 550, K['legende'], 'line-height: 13px'))


def effet2(nom, c):
    return B(f'height: 24px; border-radius: 7px; background: {K["ecran"]}; padding: 0 8px; display: flex; '
             f'align-items: center; gap: 6px; box-shadow: inset 0 0 0 1px {K["filet"]}',
             voyant(c, True, 6), T(nom, 11, 600, K['second']))


def tranche2(k, choisie=False, muette=False):
    """Une piste, dépliée : ses effets, ses envois, son pano, son long fader."""
    p = P[k]
    c = p['c']
    numero = D(f'width: 18px; height: 18px; border-radius: 6px; background: {K["eteint"] if muette else c}; '
               f'color: {K["encre"]}; font-size: 11px; font-weight: 800; display: flex; align-items: center; '
               f'justify-content: center; flex: none', str(k + 1))
    chaine = ''.join(effet2(nom, c) for nom in CHAINES2[k])
    chaine += B(f'height: 24px; border-radius: 7px; border: 1.5px dashed {K["creux"]}; box-sizing: border-box; '
                f'display: flex; align-items: center; justify-content: center; color: {K["discret"]}',
                icone('plus', 'currentColor', 12), nom='Ajouter un effet')
    dessus = ''
    if choisie:
        dessus = D(f'position: absolute; left: 12px; right: 12px; top: 0; height: 3px; border-radius: 0 0 3px 3px; '
                   f'background: {c}')
    return D(f'position: relative; width: {TIROIR}px; border-radius: 12px; box-sizing: border-box; padding: 12px 10px; '
             f'display: flex; flex-direction: column; gap: 10px; flex: none; '
             f'background: {K["releve"] if choisie else K["panneau"]}'
             f'{"; box-shadow: inset 0 0 0 1px " + K["bord"] if choisie else ""}',
             dessus,
             RANG(7, numero, T(p['nom'], 13, 720 if choisie else 620, K['blanc'] if choisie else K['texte'])),
             PILE(4, chaine),
             D('display: flex; justify-content: space-between',
               petite_molette('Écho', f'{ECHO2[k]}{FINE}%', ECHO2[k] / 100, c),
               petite_molette('Réverbe', f'{REV2[k]}{FINE}%', REV2[k] / 100, c)),
             D('display: flex; justify-content: center',
               petite_molette('Pano', pano_court(PANO2[k]), .5 + PANO2[k] / 100, c, centre=True)),
             D('display: flex; justify-content: center; align-items: center; gap: 6px',
               fader(VOL2[k], c, TMH, 40, NIV2[k], muette), niveaux(TMH - 12, NIV2[k], w=5)),
             RANG(4, bouton_ms('M', muette, K['rouge'], f'Couper {p["nom"]}'),
                  bouton_ms('S', False, K['citron'], f'Écouter {p["nom"]} seule'), RESSORT(),
                  T(nb(VOL2[k], 1), 10.5, 600, K['legende'])))


def tranche_etroite(nom, vol, niv, effets, c, w, crete=None):
    """Un retour, ou le général : son nom, ses effets, son long fader."""
    return D(f'width: {w}px; border-radius: 12px; box-sizing: border-box; padding: 12px 8px; display: flex; '
             f'flex-direction: column; gap: 10px; flex: none; background: {K["panneau"]}',
             D('height: 18px; display: flex; align-items: center', T(nom, 13, 650, K['texte'])),
             PILE(4, *[B(f'height: 24px; border-radius: 7px; background: {K["ecran"]}; padding: 0 7px; display: flex; '
                         f'align-items: center; gap: 5px; box-shadow: inset 0 0 0 1px {K["filet"]}',
                         voyant(c, True, 6), T(n, 10.5, 600, K['second'])) for n in effets]),
             RESSORT(),
             D('display: flex; justify-content: center; align-items: center; gap: 4px',
               fader(vol, c, TMH, 34, niv), niveaux(TMH - 12, niv, w=5, crete=crete),
               niveaux(TMH - 12, niv * .94, w=5) if crete else ''),
             D('display: flex; justify-content: center; height: 20px; align-items: center',
               T(nb(vol, 1), 10.5, 600, K['legende'])))


def tiroir_mixage(choisie=4):
    """Les pistes, dépliées : chaque place devient sa tranche ; à droite, les deux retours et le général."""
    tranches = ''.join(tranche2(k, k == choisie) for k in range(6))
    vides = ''.join(B(f'width: {TIROIR}px; border-radius: 12px; box-sizing: border-box; flex: none; '
                      f'border: 1.5px dashed {K["creux"]}; display: flex; flex-direction: column; gap: 6px; '
                      f'align-items: center; justify-content: center; color: {K["discret"]}',
                      icone('plus', 'currentColor', 18), T(f'Piste {k + 1}', 11.5, 600, 'currentColor'),
                      nom=f'Ajouter la piste {k + 1}') for k in (6, 7))
    tete = D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none',
             CAP('Les pistes'), T('6 sur 8', 11, 500, K['legende']), RESSORT(),
             RANG(7, T('Les faders', 11, 560, K['legende']), segments(FADERS, 0, None, 26, 11)),
             D(f'width: 1px; height: 16px; background: {K["filet"]}'),
             B(f'height: 26px; padding: 0 9px; border-radius: 8px; background: {K["releve"]}; display: flex; '
               f'align-items: center; gap: 6px', T('Scène', 11, 560, K['legende']), T('Refrain', 11.5, 680, K['texte']),
               icone('bas', K['legende'], 11)),
             bouton('Replier', 'bas', K['blanc'], False, 26, taille=11))
    retours = (tranche_etroite('Écho', -6.2, .3, ['Ruban'], K['ivoire'], 78)
               + tranche_etroite('Réverbe', -9.0, .34, ['Salle'], K['ivoire'], 78))
    return D(f'position: absolute; left: 16px; right: 16px; bottom: 16px; border-radius: 14px; '
             f'background: {K["facade"]}; padding: 12px 14px 14px; box-sizing: border-box; display: flex; '
             f'flex-direction: column; gap: 8px; box-shadow: 0 -24px 60px rgba(5, 5, 9, .7), '
             f'inset 0 0 0 1px {K["bord"]}',
             tete,
             D(f'display: flex; gap: {CG}px; align-items: stretch', tranches, vides,
               D(f'width: 1px; background: {K["filet"]}; flex: none; margin: 6px 0'), retours,
               D('flex: 1; min-width: 0; display: flex',
                 tranche_etroite('Général', 0, .78, ['Limiteur'], K['ivoire'], 92, crete=.9).replace(
                     f'width: 92px; border-radius: 12px', 'flex: 1; min-width: 0; border-radius: 12px', 1))))


def compo_mixage():
    """La bande des pistes dépliée par-dessus la grille : le mixage, sans changer de lieu."""
    voile_ = D('position: absolute; left: 0; right: 0; top: 52px; bottom: 0; background: rgba(5, 5, 9, .5); '
               'pointer-events: none')
    return compo(4, par_dessus=voile_ + tiroir_mixage(4))


# --- Les contrôleurs en Compo ------------------------------------------------------------------------------

TEINTES_PADS2 = [c for n, c, q in PADS_LIVE]
FADERS_APC = [1 - place_db(v) for v in VOL2] + [0, 0] + [1 - place_db(0)]


def pads_de(k, mesure=0, moitie=0):
    """Ce que montrent les pads de l'APC : huit pas de la piste k, ses rangées."""
    notes, n = notes_de(k)
    c = P[k]['c']
    m = [[(None, 1)] * 8 for _ in range(8)]
    haut = {8: 1, 6: 1, 4: 2}[n]
    bas0 = 8 - n * haut
    for (p, r, d, f) in notes:
        for q in range(d):
            pp = p + q - mesure * 16 - moitie * 8
            if 0 <= pp < 8:
                for hh in range(haut):
                    m[bas0 + (n - 1 - r) * haut + hh][pp] = (c, f if q == 0 else .42)
    return m


def chip(t, c=None, plein=False):
    """Un bouton d'un contrôleur, nommé dans une phrase."""
    fond = (c or K['blanc']) if plein else K['releve']
    encre = K['nuit'] if plein else (c or K['texte'])
    return D(f'height: 22px; min-width: 22px; padding: 0 7px; box-sizing: border-box; border-radius: 6px; '
             f'background: {fond}; color: {encre}; font-size: 11px; font-weight: 720; letter-spacing: .02em; '
             f'display: inline-flex; align-items: center; justify-content: center; flex: none; white-space: nowrap'
             f'{"" if plein else "; box-shadow: inset 0 0 0 1px " + K["bord"]}', t, tag='span')


def fl(nom):
    """Une flèche, dans un bouton nommé."""
    return chip(icone(nom, 'currentColor', 12, 2))


def geste(touches, quoi, detail='', cles=158):
    """Un geste : ce qu'on presse, ce que ça fait. Une liste dans la liste : l'un ou l'autre."""
    plus_ = T('+', 12, 700, K['discret'])
    b = []
    for i, t in enumerate(touches):
        if i:
            b.append(plus_)
        b.append(RANG(3, *t) if isinstance(t, (list, tuple)) else t)
    return D('display: flex; align-items: center; gap: 10px; min-height: 32px',
             D(f'display: flex; align-items: center; gap: 5px; width: {cles}px; flex: none', *b),
             PILE(1, T(quoi, 13, 650, K['blanc'], 'white-space: normal; line-height: 17px'),
                  T(detail, 11.5, 500, K['legende'], 'white-space: normal; line-height: 15px') if detail else '',
                  plus='min-width: 0; flex: 1'))


def groupe(titre, *gestes, w=None):
    return PILE(7, CAP(titre), D(f'height: 1px; background: {K["filet"]}'), *gestes,
                plus=f'{"width: " + str(w) + "px; " if w else ""}flex: none')


def tete_planche(titre, sous, droite=''):
    return D('display: flex; align-items: flex-end; gap: 24px; flex: none',
             PILE(6, T(titre, 32, 760, K['blanc'], 'letter-spacing: -.025em; line-height: 38px'),
                  T(sous, 15, 500, K['legende'])), RESSORT(), droite)


def piste_dite(k):
    return D(f'height: 40px; padding: 0 14px 0 12px; border-radius: 12px; background: {K["panneau"]}; '
             f'display: flex; align-items: center; gap: 9px; flex: none', T('La piste choisie', 12, 560, K['legende']),
             voyant(P[k]['c'], True, 10), T(P[k]['nom'], 14, 700, K['blanc']), T(P[k]['son'], 13, 500, K['legende']))


def planche(dedans, **b):
    """Une planche d'explication, dans la fenêtre de l'app : c'est aussi la page Contrôleurs."""
    return fenetre2(carte(dedans, 'padding: 22px 30px 20px; flex: 1; min-height: 0; display: flex; '
                                  'flex-direction: column'), apc=True, mini=True, **b)


def duo_compo():
    """Le duo en Compo : qui fait quoi, d'un coup d'œil."""
    k = 3
    c = P[k]['c']
    d, w, h, z = apc_dessin(44, pads_de(k, 0, 0), droite=(5, 7), bas=(k,), faders=FADERS_APC)
    rep = (cadre_zone(z['pads'], c) + repere(1, z['pads'][0] - 5, z['pads'][1] - 5, c)
           + cadre_zone(z['bas'], K['rouge'], 4, 7) + repere(2, z['bas'][0] - 5, z['bas'][1] + z['bas'][3] + 4,
                                                           K['rouge'])
           + cadre_zone(z['droite'], K['vert']) + repere(3, z['droite'][0] + z['droite'][2] + 5, z['droite'][1] - 5,
                                                         K['vert'])
           + repere(4, z['shift'][0] + z['shift'][2] + 5, z['shift'][1] + z['shift'][3] + 4, K['blanc'])
           + cadre_zone((z['faders'][0], z['faders'][1], z['general'][0] + z['general'][2] - z['faders'][0],
                         z['faders'][3]), K['ivoire'])
           + repere(5, z['faders'][0] - 5, z['faders'][1] + z['faders'][3] + 5, K['ivoire']))
    apc = pose(d, w, h, rep)
    dm, wm, hm, zm = minilab_dessin(.8, pads=TEINTES_PADS2, molettes=[v / 100 for n, v in MACROS2[k]],
                                    faders=[v for n, v in LIVE], ecran=(P[k]['nom'], P[k]['son']), touches=(4, 8), c=c)
    repm = (cadre_zone(zm['clavier'], c, 4, 8) + repere(1, zm['clavier'][0] + 2, zm['clavier'][1] + 2, c)
            + cadre_zone(zm['molettes'], c, 5, 12) + repere(2, zm['molettes'][0] - 5, zm['molettes'][1] - 5, c)
            + cadre_zone(zm['ecran'], K['blanc'], 5, 9) + repere(3, zm['ecran'][0] - 5, zm['ecran'][1] - 5, K['blanc'])
            + cadre_zone(zm['pads'], K['rouge'], 5, 9) + repere(4, zm['pads'][0] - 5, zm['pads'][1] - 5, K['rouge'])
            + cadre_zone(zm['faders'], K['citron'], 5, 9) + repere(5, zm['faders'][0] + zm['faders'][2] + 5,
                                                                 zm['faders'][1] - 5, K['citron'])
            + repere(6, zm['boutons'][0] - 2, zm['boutons'][1] - 2, K['vert']))
    mini = pose(dm, wm, hm, repm)
    leg_apc = legende([
        (1, c, 'Les pads : la grille', 'Huit pas de la piste choisie, ses huit rangées. Un pad pose ou retire.'),
        (2, K['rouge'], 'En bas : les pistes', 'Un bouton choisit sa piste. Une place libre : une piste de plus.'),
        (3, K['vert'], 'À droite : ce qu’on leur fait', 'Tenu, avec une piste : couper, écouter seule, vider. '
                                                        'Seul : annuler, ●, lire.'),
        (4, K['blanc'], 'Shift', 'Les flèches déplacent la grille. Volume, Pan, Send, Device : ce que règlent '
                                 'les faders.'),
        (5, K['ivoire'], 'Les neuf faders', 'Les volumes des huit pistes, puis le général.'),
    ], 262, 12)
    leg_mini = D('display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 22px',
                 *[legende([x]) for x in [
                     (1, c, 'Le clavier', 'Joue la piste choisie. ● garde ce qui vient d’être joué.'),
                     (2, c, 'Les huit molettes', 'Les huit macros du son.'),
                     (3, K['blanc'], 'La molette et l’écran', 'Tourner : un autre son. Avec Shift : une autre piste.'),
                     (4, K['rouge'], 'Les huit pads', 'A : huit effets à tenir. B : les scènes.'),
                     (5, K['citron'], 'Les quatre faders', 'Filtre, écho, réverbe, distorsion.'),
                     (6, K['vert'], 'Shift + un pad', 'Compo ou Live, stop, lecture, ●, tap.'),
                 ]])
    dessins = D('display: flex; align-items: flex-start; gap: 0; flex: none',
                PILE(10, CAP('APC mini'), apc), D('width: 26px; flex: none'),
                D('padding-top: 30px', leg_apc), RESSORT(),
                PILE(10, CAP('MiniLab 3'), mini, D('height: 4px'), D(f'width: {f1(wm)}px', leg_mini)))

    def ensemble_(touches, titre, texte):
        return D(f'flex: 1 1 0; min-width: 0; border-radius: 14px; background: {K["panneau"]}; padding: 13px 16px; '
                 f'box-sizing: border-box; display: flex; flex-direction: column; gap: 8px',
                 D('display: flex; align-items: center; gap: 5px', *touches),
                 PILE(2, T(titre, 14, 700, K['blanc']),
                      T(texte, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px')))
    plus_ = T('+', 12, 700, K['discret'])
    ens = PILE(10, CAP('Les deux mains'),
               D('display: flex; gap: 12px',
                 ensemble_([chip('un pas', c), plus_, chip('une touche')], 'Tenir un pas, jouer une note',
                           'Le pas prend la note, et sa force.'),
                 ensemble_([chip('un pas', c), plus_, chip('une molette')], 'Tenir un pas, tourner une molette',
                           'Le réglage ne vaut que pour ce pas.'),
                 ensemble_([chip('place libre', K['rouge']), plus_, chip('la molette')], 'Une piste de plus',
                           'Tourner choisit sa sorte, appuyer la crée, tourner encore choisit son son.'),
                 ensemble_([chip('MUTE', K['vert']), plus_, chip('une piste', K['rouge'])], 'Couper, sans changer de mode',
                           'MUTE tenu, les boutons du bas coupent et rendent ; lâché, ils choisissent.')),
               plus='flex: none')
    return planche(PILE(0, tete_planche('L’APC écrit et mène les pistes. Le MiniLab joue et règle le son.',
                                        'Une seule piste est choisie, la même partout : à l’écran, sur les pads, '
                                        'sous les doigts.', piste_dite(k)),
                        D('height: 18px; flex: none'), dessins, D('flex: 1; min-height: 10px'), ens,
                        plus='height: 100%'))


def apc_compo():
    """L'APC mini en Compo : chaque bouton, et les gestes."""
    k = 4
    c = P[k]['c']
    u = 42
    d, w, h, z = apc_dessin(u, pads_de(k, 0, 0), droite=(5, 7), bas=(k,), faders=FADERS_APC)
    dr = ['Effacer', 'Seule', 'Couper', 'Garder ●', 'Choisir', 'Pas', 'Notes', 'Lire, arrêter']
    imprime_d = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL']
    sous = ['Volumes', 'Panos', 'Envois', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +']
    imprime_b = ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►']
    g, ph = round(u * .16), round(u * .6)
    dessus = ''
    for i in range(8):
        y = z['droite'][1] + i * (ph + g)
        dessus += D(f'position: absolute; left: {w + 12}px; top: {y - 2}px; height: {ph + 4}px; display: flex; '
                    f'flex-direction: column; justify-content: center; gap: 0',
                    T(dr[i], 13, 680, K['blanc'], 'line-height: 15px'),
                    T(imprime_d[i], 9.5, 650, K['legende'], 'letter-spacing: .05em; line-height: 12px'))
        x = z['bas'][0] + i * (u + g)
        if i < len(P):
            numero = D(f'width: 18px; height: 18px; border-radius: 6px; background: {P[i]["c"]}; '
                       f'color: {K["encre"]}; font-size: 11px; font-weight: 800; display: flex; align-items: center; '
                       f'justify-content: center', str(i + 1))
        else:
            numero = D(f'width: 18px; height: 18px; border-radius: 6px; box-sizing: border-box; '
                       f'border: 1.5px dashed {K["eteint"]}; color: {K["discret"]}; font-size: 11px; '
                       f'font-weight: 700; display: flex; align-items: center; justify-content: center', str(i + 1))
        dessus += D(f'position: absolute; left: {x - 4}px; top: {h + 10}px; width: {u + 8}px; display: flex; '
                    f'flex-direction: column; align-items: center; gap: 1px',
                    numero, D('height: 9px'), T(sous[i], 10.5, 650, K['second'], 'line-height: 14px'),
                    T(imprime_b[i], 9, 650, K['legende'], 'letter-spacing: .05em; line-height: 12px'))
    dessus += D(f'position: absolute; left: {w + 12}px; top: {z["shift"][1] - 3}px; height: {z["shift"][3] + 6}px; '
                f'display: flex; align-items: center', T('Shift', 13, 680, K['blanc']))
    dessus += D(f'position: absolute; left: {w + 12}px; top: {h + 10}px; display: flex; flex-direction: column; '
                f'gap: 1px', T('les pistes', 11.5, 600, K['legende'], 'line-height: 18px'),
                D('height: 9px'), T('avec Shift', 10.5, 600, K['legende'], 'line-height: 14px'))
    def vue(titre, imprime, quoi, pads_):
        dv, wv, hv, zv = apc_dessin(15, pads_, droite=(), bas=(k,), faders=FADERS_APC)
        return RANG(12, dv, PILE(3, RANG(6, T(titre, 14, 720, K['blanc']), chip(imprime, K['vert'])),
                                 T(quoi, 12, 500, K['legende'], 'white-space: normal; line-height: 16px; '
                                                                'width: 104px')), plus='flex: none')
    vues = D('display: flex; gap: 16px',
             vue('Pas', 'DRUM', 'Huit pas, les huit rangées de la piste.', pads_de(k, 0, 0)),
             vue('Notes', 'NOTE', 'Sans clavier : la gamme, une octave par rangée.', pads_notes(3, ())))
    gauche = PILE(0, RANG(8, CAP('Chaque bouton'), T('son rôle, et ce qui est imprimé dessous', 12, 500,
                                                    K['legende'])),
                  D('height: 14px'), D(f'width: {w + 108}px; height: {h + 72}px', pose(d, w, h, dessus)),
                  D('height: 16px'), CAP('Deux vues pour les pads'), D('height: 10px'), vues,
                  plus='flex: none')
    pi, mu, so, ef = (chip('piste', K['rouge']), chip('MUTE', K['vert']), chip('SOLO', K['vert']),
                      chip('CLIP STOP', K['vert']))
    sh = chip('Shift', K['blanc'], True)
    col1 = PILE(22,
                groupe('Les pistes',
                       geste([pi], 'La choisir', 'La grille, le son, le clavier suivent.'),
                       geste([chip('place libre', K['rouge'])], 'Une piste de plus',
                             'Sa sorte et son son : à la molette.'),
                       geste([mu, pi], 'Couper, rendre', 'MUTE tenu : plusieurs d’un coup.'),
                       geste([so, pi], 'Écouter seule'),
                       geste([sh, mu], 'Couper d’un seul doigt', 'Jusqu’à SELECT. Pareil avec SOLO.'),
                       geste([ef, pi], 'Vider son motif', 'Déjà vide : retirer la piste.')),
                groupe('Les faders',
                       geste([sh, [chip('VOLUME'), chip('PAN')]], 'Volumes, panos'),
                       geste([sh, [chip('SEND'), chip('DEVICE')]], 'Envois, ou les huit macros',
                             'Un fader se reprend au passage.')),
                plus='flex: 1 1 0; min-width: 0')
    col2 = PILE(22,
                groupe('Écrire',
                       geste([chip('pad', c)], 'Poser, retirer un pas'),
                       geste([chip('pad tenu', c), chip('touche')], 'Sa note, et sa force'),
                       geste([chip('pad tenu', c), chip('molette')], 'Un verrou', 'Ne vaut que pour ce pas.'),
                       geste([chip('SELECT', K['vert']), chip('pads', c)], 'Choisir plusieurs pas',
                             'Pour les régler ensemble.'),
                       geste([sh, [fl('gauche'), fl('droite')]], 'La page de huit pas', 'Au bout du motif : le doubler.'),
                       geste([sh, [fl('haut'), fl('bas')]], 'Changer d’octave'),
                       geste([mu, chip('pad', c)], 'Couper un fût', 'Un pad de sa rangée.'),
                       geste([[chip('DRUM', K['vert']), chip('NOTE', K['vert'])]], 'Les pads : pas, ou notes',
                             'Les deux vues, à gauche.')),
                groupe('Tout de suite',
                       geste([ef], 'Annuler', 'Avec Shift : refaire.'),
                       geste([chip('REC ARM', K['vert'])], 'Garder ce qu’on a joué'),
                       geste([chip('STOP ALL', K['vert'])], 'Lire, arrêter')),
                plus='flex: 1 1 0; min-width: 0')
    corps = D('display: flex; gap: 34px; align-items: flex-start; flex: 1; min-height: 0', gauche, col1, col2)
    return planche(PILE(20, tete_planche('L’APC mini : la grille et les pistes',
                                         'Chaque bouton fait ce qui est écrit dessous. Un bouton de droite tenu, '
                                         'une piste pressée : rien ne change de mode.', piste_dite(k)), corps,
                        plus='height: 100%'))


def rang_pads2(titre, noms, teintes, w=72):
    b = ''
    for n, t in zip(noms, teintes):
        b += D(f'width: {w}px; display: flex; flex-direction: column; align-items: center; gap: 5px; flex: none',
               D(f'width: {w - 10}px; height: 28px; border-radius: 7px; background: {t}; '
                 f'box-shadow: inset 0 0 0 2px {mel(t, K["nuit"], .28)}'),
               T(n, 11, 620, K['second']))
    return D('display: flex; align-items: flex-start; gap: 14px',
             T(titre, 12, 650, K['legende'], 'width: 92px; padding-top: 7px; flex: none; white-space: normal; '
                                              'line-height: 15px'), D('display: flex', b))


def minilab_compo():
    """Le MiniLab 3 en Compo : l'instrument, le son, le live."""
    k = 3
    c = P[k]['c']
    d, w, h, z = minilab_dessin(1.08, pads=TEINTES_PADS2, molettes=[v / 100 for n, v in MACROS2[k]],
                                faders=[v for n, v in LIVE], ecran=(P[k]['nom'], P[k]['son']), touches=(4, 8), c=c)
    rep = (repere(1, z['clavier'][0] + 14, z['clavier'][1] + 14, c)
           + repere(2, z['molettes'][0] - 4, z['molettes'][1] - 2, c)
           + repere(3, z['ecran'][0] - 4, z['ecran'][1] - 2, K['blanc'])
           + repere(4, z['pads'][0] - 4, z['pads'][1] - 4, K['rouge'])
           + repere(5, z['faders'][0] + z['faders'][2] + 4, z['faders'][1] - 2, K['citron'])
           + repere(6, z['boutons'][0] - 2, z['boutons'][1] - 2, K['vert']))
    gauche = PILE(14, pose(d, w, h, rep),
                  rang_pads2('Pads A : huit effets à tenir', [n for n, cc, q in PADS_LIVE], TEINTES_PADS2),
                  rang_pads2('Pads B : les scènes', [x[0] for x in SCENES] + ['—', '—'],
                             [mel(K['panneau'], K['vert'], .75 if i == 2 else .3) if i < 6 else K['releve']
                              for i in range(8)]),
                  rang_pads2('Shift + un pad', ['Arp', 'Pads A, B', 'Programme', 'Compo, Live', 'Stop', 'Lecture',
                                                'Garder ●', 'Tap'],
                             [K['releve']] * 3 + [mel(K['panneau'], K['rose'], .8), K['releve'],
                                                  mel(K['panneau'], K['vert'], .8), mel(K['panneau'], K['rouge'], .8),
                                                  K['releve']]),
                  plus='flex: none')
    mol, sh = chip('la molette'), chip('Shift', K['blanc'], True)
    droite = PILE(20,
                  groupe('Jouer',
                         geste([chip('le clavier', c)], 'Joue la piste choisie',
                               'Batterie choisie : huit touches blanches, huit fûts.'),
                         geste([sh, chip('pad 7 ●', K['rouge'])], 'Garder ce qu’on vient de jouer',
                               'Rien à armer avant : la boucle tourne, on joue, puis on garde.'),
                         geste([chip('pad tenu', c), chip('touche')], 'La note d’un pas', 'Le pad est sur l’APC.')),
                  groupe('Le son',
                         geste([chip('8 molettes', c)], 'Les huit macros',
                               'Aucune valeur ne saute quand on change de piste.'),
                         geste([mol], 'Tourner : écouter le son suivant', 'Dans la boucle. Appuyer : le garder.'),
                         geste([sh, mol], 'Une autre piste', 'Son nom et son son sur l’écran.')),
                  groupe('Le live, même en Compo',
                         geste([chip('pads A', K['rouge'])], 'Huit effets, tant qu’on tient',
                               'Plus on appuie, plus c’est fort.'),
                         geste([chip('pads B', K['vert'])], 'Les scènes', 'Qui joue, qui se tait : d’un pad.'),
                         geste([chip('4 faders', K['citron'])], 'Filtre, écho, réverbe, distorsion',
                               'Sur tout le morceau. En bas, ils ne font rien.')),
                  plus='flex: 1; min-width: 0')
    corps = D('display: flex; gap: 44px; align-items: flex-start; flex: 1; min-height: 0', gauche, droite)
    return planche(PILE(22, tete_planche('Le MiniLab 3 : l’instrument',
                                         'Il joue la piste choisie, choisit et règle son son, et tient le live.',
                                         piste_dite(k)), corps, plus='height: 100%'))


# --- La structure : deux modes, et tout se déplie de la piste ----------------------------------------------

def bloc(x, y, w, h, c, nom='', fonce=False, r=8):
    """Une zone d'un petit schéma de l'écran."""
    fond = mel(K['ecran'], c, .5 if fonce else .2)
    return D(f'position: absolute; left: {x}px; top: {y}px; width: {w}px; height: {h}px; border-radius: {r}px; '
             f'background: {fond}; box-shadow: inset 0 0 0 1.5px {mel(K["ecran"], c, .7)}; display: flex; '
             f'align-items: center; justify-content: center; box-sizing: border-box',
             T(nom, 12, 700, mel(c, K['blanc'], .55)) if nom else '')


def schema(w, h, *dedans):
    return D(f'position: relative; width: {w}px; height: {h}px; border-radius: 12px; background: {K["ecran"]}; '
             f'box-shadow: inset 0 0 0 1px {K["bord"]}; flex: none; overflow: hidden',
             D(f'position: absolute; left: 0; right: 0; top: 0; height: 16px; background: {K["nuit"]}; '
               f'box-shadow: inset 0 -1px 0 {K["filet"]}'), *dedans)


def carte_mode(nom, c, quoi, schema_, lignes):
    return D(f'flex: 1 1 0; min-width: 0; border-radius: 16px; background: {K["panneau"]}; padding: 20px 22px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; gap: 16px',
             RANG(12, D(f'height: 28px; padding: 0 14px; border-radius: 28px; background: {c}; color: {K["encre"]}; '
                        f'font-size: 12px; font-weight: 760; letter-spacing: .06em; text-transform: uppercase; '
                        f'display: flex; align-items: center', nom),
                  T(quoi, 14, 600, K['second'])),
             D('display: flex; gap: 22px; align-items: flex-start', schema_,
               PILE(11, *[PILE(2, T(t, 13.5, 700, K['blanc']),
                               T(x, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'))
                          for (t, x) in lignes], plus='flex: 1; min-width: 0')))


def structure():
    sw, sh = 330, 208
    cg, cs, cp, cl = K['cyan'], K['violet'], K['bleu'], K['citron']
    s_compo = schema(sw, sh,
                     bloc(8, 24, 224, 122, cg, 'La grille'),
                     bloc(238, 24, 84, 122, cs, 'Le son'),
                     bloc(8, 152, 314, 48, cp, 'Les pistes'))
    s_live = schema(sw, sh,
                    bloc(8, 24, 224, 122, K['vert'], 'Les scènes'),
                    bloc(238, 24, 84, 122, cl, 'Le live'),
                    bloc(8, 152, 314, 48, cp, 'Les pistes'))
    modes = D('display: flex; gap: 14px; flex: none',
              carte_mode('Compo', K['rose'], 'Écrire, pendant que ça tourne.', s_compo,
                         [('La grille, au centre', 'La piste choisie, une mesure en grand. Les pads de l’APC.'),
                          ('Les pistes, dessous', 'Huit places : choisir, couper, écouter seule, ajouter. Les '
                           'boutons du bas et les faders de l’APC.'),
                          ('Le son, à droite', 'Le choisir, ses huit macros, le pas tenu. Le MiniLab.')]),
              carte_mode('Live', K['rose'], 'Jouer le morceau, scène après scène.', s_live,
                         [('Les scènes, au centre', 'Qui joue dans chaque scène, les lancer. Les pads de l’APC.'),
                          ('Les mêmes pistes, dessous', 'Aux mêmes places : ici, leurs boutons coupent d’un doigt.'),
                          ('Le live, à droite', 'Quatre effets dosés, huit à tenir. Les faders et les pads du '
                           'MiniLab.')]))

    def deplie(c, d_ou, vers, quoi, avant):
        return D(f'flex: 1 1 0; min-width: 0; border-radius: 14px; background: {K["panneau"]}; padding: 18px 20px; '
                 f'box-sizing: border-box; display: flex; flex-direction: column; gap: 8px',
                 RANG(9, D(f'height: 24px; padding: 0 10px; border-radius: 7px; '
                           f'background: {mel(K["ecran"], c, .2)}; box-shadow: inset 0 0 0 1.5px '
                           f'{mel(K["ecran"], c, .7)}; display: flex; align-items: center',
                           T(d_ou, 12, 700, mel(c, K['blanc'], .55))),
                      icone('fleche', K['legende'], 15), T(vers, 15, 720, K['blanc'])),
                 T(quoi, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'),
                 RESSORT(), T(avant, 11.5, 600, K['discret']))
    deplis = D('display: flex; gap: 12px; flex: none',
               deplie(cp, 'Les pistes', 'Le mixage', 'La bande se déplie : chaque place devient sa tranche, avec '
                      'ses effets, ses envois, son pano. Les mêmes colonnes, les mêmes faders.',
                      'avant : le lieu Mixer'),
               deplie(cs, 'Le son', 'Le son en grand', 'Le panneau se déplie : la source, les filtres, le mouvement, '
                      'les effets du son, étage par étage.', 'avant : le lieu Sculpter'),
               deplie(cg, 'La grille', 'Tout le motif', 'Voir une, deux ou quatre mesures, la gamme ou toutes les '
                      'notes : la même grille, sans changer de mode.', 'avant : Simple, Complet'),
               deplie(K['rose'], 'Un accord', 'Les accords', 'La bande d’accords, au-dessus de la grille, ouvre la '
                      'palette de la tonalité.', 'comme aujourd’hui'))

    def change(t, x):
        return D(f'flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 4px',
                 T(t, 13.5, 700, K['blanc']), T(x, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'))
    dessous = D(f'border-radius: 14px; box-shadow: inset 0 0 0 1px {K["bord"]}; padding: 18px 20px; display: flex; '
                f'gap: 28px; flex: none',
                change('Huit pistes, pas cinq', 'Une piste a une sorte, un son, un motif : on en ajoute, on en '
                       'retire. Le format et le moteur en comptent cinq aujourd’hui.'),
                change('Une piste, une colonne', 'Kick, Caisse et Charley ne sont plus des colonnes : un fût se '
                       'coupe dans sa rangée, et la batterie peut se partager en deux pistes.'),
                change('Un seul écran pour écrire', 'Plus de Simple ni de Complet. Un morceau de la DS s’ouvre '
                       'avec ses cinq pistes, aux places 1 à 5.'),
                change('Rien ne se perd', 'Tout ce que font Sculpter et Mixer reste : seul l’endroit où on '
                       'l’ouvre change.'))
    return D(f'width: {W}px; height: {H}px; box-sizing: border-box; padding: 46px 52px; overflow: hidden; '
             f'background: {K["facade"]}; color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; '
             f'font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; display: flex; '
             f'flex-direction: column; gap: 28px',
             PILE(8, D('display: flex; align-items: center; gap: 14px', logo(32),
                       T('Deux modes. Tout part de la piste.', 38, 780, K['blanc'], 'letter-spacing: -.03em')),
                  T('Comme sur la DS : Compo pour écrire, Live pour jouer. Ce qui était un lieu à part se déplie '
                    'de ce qu’on a sous les yeux.', 15, 500, K['legende'])),
             modes,
             PILE(14, T('Ce qui se déplie', 20, 740, K['blanc'], 'letter-spacing: -.015em'), deplis),
             PILE(14, T('Ce que ça change dessous', 20, 740, K['blanc'], 'letter-spacing: -.015em'), dessous))


# --- La toile ----------------------------------------------------------------------------------------------

ECRANS = [
    # (fichier, titre, rang, fabrique), puis sa taille quand ce n'est pas 1440 × 900
    ('Compo', 'Compo : la batterie', 0, compo_batterie),
    ('CompoMelodie', 'Compo : une mélodie, un pas tenu', 0, compo_melodie),
    ('CompoQuatre', 'Compo : la sixième piste, quatre mesures d’un coup', 0, compo_quatre),
    ('CompoCouper', 'Couper, écouter seule', 0, compo_couper),
    ('CompoAjouter', 'Ajouter une piste', 0, compo_ajouter),
    ('CompoMenu', 'Le menu d’une piste', 0, compo_menu),
    ('CompoDuo', 'Le duo en Compo : qui fait quoi', 1, duo_compo),
    ('CompoReperes', 'Compo, les deux contrôleurs branchés', 1, compo_reperes),
    ('CompoApc', 'APC mini : chaque bouton, les gestes', 1, apc_compo),
    ('CompoMinilab', 'MiniLab 3 : l’instrument, le son, le live', 1, minilab_compo),
    ('CompoStructure', 'La structure : deux modes', 2, structure),
    ('CompoMixage', 'Les pistes dépliées : le mixage', 2, compo_mixage),
    ('CompoGrand', 'Compo sur le 27 pouces, 2560 × 1440', 3, compo_grand, (2560, 1440)),
    ('CompoGrandMelodie', 'Sur le 27 pouces : une mélodie, deux octaves, les contrôleurs', 3, compo_grand_melodie,
     (2560, 1440)),
    ('CompoGrandQuatre', 'Sur le 27 pouces : les quatre mesures, au choix', 3, compo_grand_quatre, (2560, 1440)),
    ('CompoMoyen', 'Entre les deux : 1920 × 1080', 3, compo_moyen, (1920, 1080)),
    ('CompoTailles', 'Les tailles : ce qui change, ce qui ne bouge pas', 3, tailles),
]
PAGE = ('compo', 'Compo, repensé')
TITRES = {
    0: 'Compo : la grille au centre, les pistes dessous, le son à droite',
    1: 'Sous les doigts : l’APC écrit et mène les pistes, le MiniLab joue et règle le son',
    2: 'La structure : deux modes, et tout se déplie de la piste',
    3: 'Sur un grand écran : rien ne grossit, tout se déplie',
}
RANGS_Y = {0: 0, 1: 1320, 2: 2640, 3: 3960}


def taille_de(ecran):
    return ecran[4] if len(ecran) > 4 else (1440, 900)


def page():
    """Ce que cette page ajoute à l'index de la toile : ses planches, leur ordre, ses titres."""
    boards, ordre, notes, large = {}, [], {}, {}
    for e in ECRANS:
        nom, titre, rang = e[0], e[1], e[2]
        w, h = taille_de(e)
        x = large.get(rang, 0)
        large[rang] = x + w + 80
        boards[f'{nom}.dc.html'] = {'x': x, 'y': RANGS_Y[rang], 'w': w, 'h': h, 'title': titre, 'page': PAGE[0],
                                    'radius': 12}
        ordre.append(f'{nom}.dc.html')
    for rang, texte in TITRES.items():
        notes[f'{PAGE[0]}{rang + 1}'] = {'x': 0, 'y': RANGS_Y[rang] - 300, 'text': texte, 'kind': 'title1',
                                         'maxW': large.get(rang, 1520) - 80, 'page': PAGE[0]}
    return boards, ordre, notes


def dans_la_toile(index):
    """L'index de la toile avec cette page en tête : rien de ce qu'il contient d'autre n'est retiré ni déplacé."""
    boards, ordre, notes = page()
    index = json.loads(json.dumps(index))
    index['pages'] = [{'id': PAGE[0], 'name': PAGE[1]}] + [p for p in index.get('pages', []) if p['id'] != PAGE[0]]
    for nom in list(index['boards']):
        if index['boards'][nom].get('page') == PAGE[0] and nom not in boards:
            del index['boards'][nom]
    for nom, b in boards.items():
        # une planche déjà sur la toile garde ce que la toile y a écrit de plus
        index['boards'][nom] = {**index['boards'].get(nom, {}), **b}
    index['order'] = [n for n in index['order'] if n in index['boards'] and n not in boards] + ordre
    for nom in list(index['notes']):
        if index['notes'][nom].get('page') == PAGE[0] and nom not in notes:
            del index['notes'][nom]
    for nom, n in notes.items():
        index['notes'][nom] = {**index['notes'].get(nom, {}), **n}
    index['launch'] = {'view': 'canvas', 'page': PAGE[0]}
    return index


TEINTES_DITES = ['rose', 'bleu', 'vert', 'violet', 'cyan', 'ambre']
TAILLES = [(1180, 760), (1440, 900), (1680, 1050), (1920, 1080), (2560, 1345), (2560, 1440)]


def donnees():
    """Le morceau que montrent ces planches, ce que montre chacune, et la mise en page à chaque taille de
    fenêtre : de quoi faire le même projet et la même fenêtre, pour s'y comparer."""
    d = donnees_grille()
    d['quoi'] = ("Le morceau des maquettes de Compo (outils/maquettes_compo.py) : celui des maquettes de la grille, "
                 "avec une sixième piste, ajoutée. Les pas se comptent de 0 ; une force vaut 1 (fort), 0,72 (moyen) "
                 "ou 0,45 (doux) ; une rangée se compte du bas.")
    d['pistes'] = [{'place': k + 1, 'nom': p['nom'], 'sorte': p['sorte'], 'son': p['son'], 'famille': p['fam'],
                    'description': p['desc'], 'teinte': TEINTES_DITES[k], 'volume_db': VOL2[k], 'niveau': NIV2[k],
                    'pano': PANO2[k], 'echo': ECHO2[k], 'reverbe': REV2[k], 'effets': CHAINES2[k],
                    'macros': [{'nom': n, 'valeur': v} for (n, v) in MACROS2[k]]} for k, p in enumerate(P)]
    d['teintes'] = {'ambre': AMBRE, 'places_libres': ['menthe', 'lilas']}
    d['acide'] = {'premiere_note': 'B3', 'rangees': 'les huit notes de la gamme, de bas en haut',
                  'notes': [{'pas': p, 'rangee': r, 'duree': n, 'force': f} for (p, r, n, f) in ACIDE]}
    d['melodie_deux_octaves'] = {'premiere_note': 'B3', 'rangees': 15,
                                 'notes': [{'pas': p, 'rangee': r, 'duree': n, 'force': f}
                                           for (p, r, n, f) in MELODIE2]}
    d['retours'] = [{'nom': 'Écho', 'volume_db': -6.2, 'effets': ['Ruban']},
                    {'nom': 'Réverbe', 'volume_db': -9.0, 'effets': ['Salle']}]
    d['sortes'] = [{'nom': n, 'quoi': q} for (n, ic, q, c) in SORTES]
    tailles = []
    for (w, h) in TAILLES:
        regler(w, h)
        tailles.append({'fenetre': [w, h], 'mesures': NM, 'pad': [PW2, PH2], 'grille': [GW2, GH2],
                        'ecart_pad': PE2, 'ecart_temps': PT2, 'ecart_mesure': PM2, 'noms_des_rangees': TW,
                        'marge': MARGE, 'marge_haut': HAUT, 'ecart': ECART, 'panneau_du_son': DW,
                        'bande': FORME, 'hauteur_bande': BANDE, 'place': [CW, CH], 'tranche': TMW,
                        'voie_de_la_force': VOIE, 'rang_du_haut': h - 52 - HAUT - MARGE - ECART - BANDE})
    regler()
    d['tailles'] = tailles
    d['planches'] = [{'nom': e[0], 'titre': e[1], 'taille': list(taille_de(e))} for e in ECRANS]
    return d


CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def photographier(ecrans):
    """Chaque aperçu en PNG, par Chrome sans fenêtre : pour regarder les écrans avant de les envoyer."""
    photos = os.path.join(SORTIE, 'photos')
    os.makedirs(photos, exist_ok=True)
    profil = os.path.join(SORTIE, 'chrome')
    for (nom, w, h) in ecrans:
        subprocess.run([CHROME, '--headless=new', f'--user-data-dir={profil}', '--hide-scrollbars',
                        '--force-device-scale-factor=1', f'--window-size={w},{h}', '--virtual-time-budget=6000',
                        f'--screenshot={os.path.join(photos, nom + ".png")}',
                        'file://' + os.path.join(SORTIE, 'apercu', nom + '.html')],
                       check=True, capture_output=True)
        print('photo', nom)


if __name__ == '__main__':
    args, toile, k = [], None, 1
    while k < len(sys.argv):
        if sys.argv[k] == '--toile':
            toile, k = sys.argv[k + 1], k + 1
        elif not sys.argv[k].startswith('--'):
            args.append(sys.argv[k])
        k += 1
    faits = []
    for e in ECRANS:
        nom, titre, f = e[0], e[1], e[3]
        if args and nom not in args:
            continue
        w, h = taille_de(e)
        base.ecrire(nom, titre, f(), w, h)
        faits.append((nom, w, h))
        print(nom)
    with open(os.path.join(SORTIE, 'planches.json'), 'w') as fh:
        json.dump([[e[0], *taille_de(e)] for e in ECRANS], fh)
        fh.write('\n')
    with open(os.path.join(SORTIE, 'donnees.json'), 'w') as fh:
        json.dump(donnees(), fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    if toile:
        with open(toile) as fh:
            index = dans_la_toile(json.load(fh))
        with open(os.path.join(SORTIE, 'project', 'canvas.json'), 'w') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1)
        print('canvas.json :', len(index['boards']), 'planches')
    if '--photos' in sys.argv:
        photographier(faits)
