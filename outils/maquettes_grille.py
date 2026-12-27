#!/usr/bin/env python3
# TakoTakt Atelier, la nouvelle interface (« La grille ») : les maquettes de la
# toile Design. Trois pages : le mode simple, les contrôleurs (APC mini mk2,
# MiniLab 3, BCR32 : sans, un seul, les deux), le mode complet ; puis le système.
#
#   python3 outils/maquettes_grille.py            écrit build/maquettes-grille/
#   python3 outils/maquettes_grille.py --photos   photographie aussi chaque écran (Chrome, sans fenêtre)
#   python3 outils/maquettes_grille.py Composer   seulement les écrans dont le nom commence ainsi
#
# Il écrit build/maquettes-grille/project/ (un .dc.html par écran et canvas.json,
# à envoyer sur la toile), build/maquettes-grille/apercu/ (les mêmes écrans, qui
# s'ouvrent seuls dans un navigateur) et build/maquettes-grille/donnees.json (le
# morceau que montrent les maquettes : l'app s'en fait un projet, pour se comparer
# à elles). Les photos de référence de l'app : make -C mac maquettes-grille.

import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquettes_grille_base import *        # noqa: E402,F401,F403
from maquettes_grille_manettes import *    # noqa: E402,F401,F403

# --- Les sons de la sonothèque que montrent les maquettes (mac/sons/index.json) ----------------
# (nom, description, caractère, vient de la DS, forme)
SOLOS = [
    ('8 bits', 'jeu vidéo, net', 'brillant', 1, [100, 88, 85, 85, 85, 84, 84, 85, 86, 84, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Accordéon', 'musette, vif', 'brillant', 1, [82, 99, 59, 87, 98, 52, 94, 92, 55, 98, 50, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Arcade', 'arpège en une note', 'brillant', 0, [100, 71, 67, 64, 71, 64, 67, 71, 76, 68, 41, 6, 6, 6, 2, 2, 2, 2, 1, 1, 1, 1]),
    ('Banjo', 'pincé, sec', 'bois', 0, [100, 32, 6, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Bugle', 'cuivre, feutré', 'doux', 0, [75, 100, 90, 81, 74, 69, 70, 76, 81, 84, 70, 16, 11, 8, 5, 2, 2, 1, 0, 0, 0, 0]),
    ('Clarinette', 'bois, creuse', 'doux', 1, [100, 94, 94, 94, 94, 94, 94, 94, 94, 94, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Comète', 'large, à traîne', 'brillant', 0, [71, 98, 69, 69, 83, 93, 67, 65, 91, 85, 53, 10, 16, 9, 8, 6, 9, 4, 3, 2, 3, 2]),
    ('Cuivres', 'éclatant, plein', 'brillant', 1, [100, 81, 72, 68, 67, 65, 66, 70, 74, 80, 71, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Flûte', 'souffle, douce', 'doux', 1, [100, 91, 92, 92, 90, 93, 90, 90, 93, 91, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Hautbois', 'anche, nasal', 'bois', 0, [100, 87, 93, 95, 91, 95, 90, 89, 90, 90, 63, 7, 5, 3, 2, 1, 1, 0, 0, 0, 0, 0]),
    ('Kazoo', 'bourdonne, drôle', 'sale', 0, [100, 87, 87, 87, 87, 87, 87, 87, 87, 87, 59, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Larsen', 'fuzz, qui chante', 'sale', 0, [100, 95, 92, 91, 90, 89, 88, 87, 86, 84, 79, 13, 8, 6, 6, 6, 2, 2, 2, 2, 2, 1]),
    ('Lead carré', 'creux, chantant', '', 1, [100, 95, 95, 94, 94, 94, 92, 79, 95, 95, 62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Lead chant', 'lié, chantant', '', 1, [100, 85, 82, 81, 81, 81, 81, 82, 85, 91, 79, 7, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Lead FM', 'acide, nasal', 'metal', 1, [100, 92, 92, 92, 92, 92, 92, 92, 92, 92, 59, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Mélodica', 'anche, d’écolier', '', 0, [100, 89, 93, 89, 89, 86, 88, 85, 77, 80, 52, 7, 4, 5, 2, 2, 2, 2, 1, 1, 1, 1]),
    ('Miel', 'douce, liée', 'doux', 0, [100, 95, 94, 92, 93, 94, 92, 92, 88, 88, 79, 30, 13, 10, 8, 7, 4, 3, 3, 2, 2, 1]),
    ('Ocarina', 'terre, soufflé', 'doux', 0, [95, 98, 94, 96, 97, 98, 100, 100, 97, 96, 76, 12, 8, 8, 10, 9, 4, 4, 4, 4, 3, 1]),
    ('Ondes', 'glissé, humain', 'doux', 0, [69, 93, 100, 98, 94, 97, 93, 95, 93, 94, 79, 13, 11, 9, 6, 4, 3, 2, 1, 1, 1, 0]),
    ('Orgue', 'tenu, rond', 'doux', 1, [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 42, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Rasoir', 'mince, coupant', 'brillant', 0, [100, 67, 57, 53, 55, 54, 54, 55, 57, 56, 37, 4, 5, 5, 1, 1, 1, 1, 0, 0, 0, 0]),
    ('Saxo', 'anche, chaud', '', 0, [72, 59, 63, 67, 73, 75, 80, 92, 99, 100, 75, 4, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Siffleur', 'sifflé, humain', 'doux', 0, [91, 95, 91, 95, 98, 87, 93, 96, 100, 99, 77, 8, 9, 6, 6, 5, 1, 2, 1, 1, 1, 0]),
    ('Stalactite', 'verre, qui goutte', 'metal', 0, [100, 97, 66, 38, 25, 25, 32, 29, 26, 18, 10, 8, 8, 6, 4, 3, 2, 2, 1, 1, 1, 1]),
    ('Sync lead', 'déchirant', 'brillant', 1, [87, 94, 97, 99, 99, 98, 100, 99, 98, 97, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Syrinx', 'souffle, tuyau', 'bois', 0, [73, 98, 100, 98, 96, 95, 95, 91, 93, 92, 81, 20, 15, 14, 12, 8, 7, 5, 3, 2, 2, 1]),
    ('Thérémine', 'glissé, tremblant', 'doux', 1, [99, 90, 100, 88, 99, 89, 99, 89, 100, 89, 89, 11, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ('Tuyau', 'guitare qui parle', 'sale', 0, [97, 79, 90, 96, 100, 98, 94, 87, 73, 63, 41, 4, 4, 4, 1, 1, 1, 1, 0, 0, 0, 0]),
    ('Vièle', 'archet, plaintive', 'bois', 0, [40, 87, 97, 85, 82, 93, 97, 95, 99, 93, 81, 9, 7, 3, 3, 1, 1, 1, 1, 0, 0, 0]),
    ('Violon', 'archet, vibré', 'brillant', 1, [60, 96, 80, 65, 57, 53, 54, 61, 71, 84, 81, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
]
FORMES = {
    'Flûte': SOLOS[8][4], 'Lead chant': SOLOS[13][4],
    'Reese': [100, 89, 90, 89, 91, 78, 82, 66, 65, 53, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    'Chœur': [15, 54, 75, 67, 93, 65, 63, 100, 67, 60, 72, 30, 13, 8, 3, 2, 1, 0, 0, 0, 0, 0],
    'Néon': [76, 39, 16, 0, 12, 21, 0, 10, 0, 0, 91, 41, 16, 1, 12, 19, 0, 6, 9, 3, 76, 39],
}
FAMILLES = [('Nappes', 42), ('Basses', 43), ('Claviers', 38), ('Solos', 42), ('Cloches', 24), ('Percussions', 26),
            ('Bruitages', 14), ('Textures', 16), ('Voix', 12), ('Kits', 8)]


def forme(f, w, h, c, o=1.):
    """La forme d'un son : son enveloppe, en barres autour du milieu."""
    n = len(f)
    pas = w / n
    b = ''
    for k, v in enumerate(f):
        hh = max(1.5, v / 100 * h)
        b += rec(k * pas + pas * .18, (h - hh) / 2, pas * .64, hh, c, min(pas * .32, 1.6), o if v > 2 else o * .45)
    return svg(w, h, b)


# --- La vue d'ensemble : la boucle entière, les cinq pistes sous leurs accords --------------------

LT = 1200            # la largeur du temps : 64 pas, quatre mesures
PAS = LT / 64
TETE = 172           # la colonne des noms


def regle(mesure):
    b = ''
    for k in range(4):
        ici = k == mesure
        b += D(f'position: absolute; left: {k * 300 + 4}px; top: 0; height: 16px; min-width: 16px; padding: 0 5px; '
               f'box-sizing: border-box; border-radius: 8px; display: flex; align-items: center; '
               f'justify-content: center{"; background: " + K["blanc"] if ici else ""}',
               T(str(k + 1), 11, 750 if ici else 600, K['nuit'] if ici else K['discret']))
    return D(f'position: relative; width: {LT}px; height: 16px', b)


def bande_accords(joue=0, choisi=None, h=44):
    b = ''
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        on = i == joue
        fond = mel(K['panneau'], K['rose'], .5 if on else .2)
        cadre = f'; outline: 2px solid {K["blanc"]}; outline-offset: 1px' if i == choisi else ''
        mes = f'{dur // 4} mes.' if dur % 4 == 0 else f'{dur} t.'
        b += B(f'position: absolute; left: {t0 * 75}px; top: 0; width: {dur * 75 - 4}px; height: {h}px; '
               f'border-radius: 10px; background: {fond}; display: flex; align-items: center; gap: 9px; '
               f'padding: 0 12px; box-sizing: border-box{cadre}',
               T(nom, 17, 720, K['blanc'] if on else mel(K['rose'], K['blanc'], .55), 'letter-spacing: -.01em'),
               T(deg, 12, 650, mel(K['rose'], K['blanc'], .25 if on else .1)),
               RESSORT(), T(mes, 11, 600, mel(K['rose'], K['blanc'], .5 if on else .25)))
    return D(f'position: relative; width: {LT}px; height: {h}px', b)


def mini(i, choisie, muette=False, h=30):
    """Une piste en petit : sa grille de 8 rangées sur 64 pas."""
    notes, n = notes_piste(i)
    c = COUL[i]
    hr = (h - 6) / n
    b = rec(0, 0, LT, h, mel(K['ecran'], c, .1) if choisie else K['ecran'], 7)
    for k in range(1, 4):
        b += ligne(k * 300, 3, k * 300, h - 3, K['filet'])
    for (p, r, d, f) in notes:
        y = 3 + (n - 1 - r) * hr
        b += rec(p * PAS + 1.5, y + .5, d * PAS - 3, max(hr - 1, 1.6), c, 1.2,
                 (.35 if muette else 1) * (1 if f >= 1 else .78 if f > .5 else .5))
    return svg(LT, h, b)


def tete_piste(i, choisie, muette=False, h=30):
    c = COUL[i]
    fond = f'background: {K["releve"]}; ' if choisie else ''
    return B(f'width: {TETE}px; height: {h}px; border-radius: 8px; {fond}display: flex; align-items: center; gap: 8px; '
             f'padding: 0 6px 0 9px; box-sizing: border-box; flex: none',
             voyant(c if not muette else K['eteint'], True, 9),
             T(PISTES[i], 13, 680 if choisie else 600, K['blanc'] if choisie else (K['discret'] if muette else K['texte'])),
             T(SONS[i], 11, 500, K['legende'] if not muette else K['discret'],
               'overflow: hidden; text-overflow: ellipsis; min-width: 0'),
             RESSORT(), icone('coupe' if muette else 'son', K['rouge'] if muette else K['discret'], 14),
             tenu=choisie)


def ensemble(piste, mesure=0, lecture=8, accord=None, muettes=(), accord_joue=0, hv=30, ha=44, mesures=1):
    """La boucle entière : la règle, les accords, les cinq pistes ; la mesure qu'on écrit, la lecture."""
    haut = D('display: flex; gap: 12px; align-items: center',
             D(f'width: {TETE}px; flex: none; display: flex; align-items: center; gap: 8px; padding-left: 9px; '
               f'box-sizing: border-box', CAP('La boucle'), T('4 mesures', 11, 500, K['legende'])),
             regle(mesure if mesures == 1 else -1))
    prog = D('display: flex; gap: 12px; align-items: center',
             D(f'width: {TETE}px; flex: none; display: flex; align-items: center; gap: 8px; padding-left: 9px; '
               f'box-sizing: border-box', voyant(K['rose'], True, 9), T('Progression', 13, 600),
               RESSORT(), puce(TONALITE, K['rose'])),
             bande_accords(accord_joue, accord, ha))
    voies = ''
    for i in range(5):
        voies += D('display: flex; gap: 12px; align-items: center',
                   tete_piste(i, i == piste and accord is None, i in muettes, hv),
                   mini(i, i == piste and accord is None, i in muettes, hv))
    # par-dessus le temps : la mesure qu'on écrit, et la lecture
    x0 = 12 + TETE + 12
    loupe = D(f'position: absolute; left: {x0 + mesure * 300 - 3}px; top: 9px; width: {mesures * 300 + 6}px; '
              f'bottom: 9px; '
              f'border-radius: 10px; box-shadow: inset 0 0 0 1.5px rgba(252, 252, 255, .34); '
              f'background: rgba(252, 252, 255, .035); pointer-events: none')
    xl = x0 + lecture * PAS
    tete_l = svg(11, 8, f'<path d="M0 0h11L5.5 8z" fill="{K["vert"]}"></path>')
    lecture_ = D(f'position: absolute; left: {f1(xl - 5.5)}px; top: 10px; bottom: 12px; width: 11px; '
                 f'display: flex; flex-direction: column; align-items: center; pointer-events: none', tete_l,
                 D(f'flex: 1; width: 2px; background: {K["vert"]}; border-radius: 1px'))
    return carte(PILE(0, haut, D('height: 4px'), prog, D('height: 8px'), PILE(4, voies)) + loupe + lecture_,
                 'position: relative; padding: 12px; flex: none')


# --- L'éditeur : la grille de la piste choisie, une mesure en grand -------------------------------

PW, PE, PT = 56, 5, 7          # un pad, l'écart entre deux, ce qu'un temps ajoute
GW = 16 * PW + 15 * PE + 3 * PT     # 992
GH = 8 * 34 + 7 * PE                # 307


def x_pas(k):
    return k * (PW + PE) + (k // 4) * PT


def grille(piste, mesure=0, lecture=None, tenu=None, verrous=(), fantomes=True):
    """La grille de 16 pas d'une mesure : (rangées) × 16 pads. tenu : (pas, rangée depuis le haut)."""
    notes, n = notes_piste(piste)
    c = COUL[piste]
    ph = (GH - (n - 1) * PE) / n
    pose = {}            # (pas dans la mesure, rangée depuis le haut) → (force, queue)
    for (p, r, d, f) in notes:
        for q in range(d):
            pp = p + q
            if mesure * 16 <= pp < mesure * 16 + 16:
                pose[(pp - mesure * 16, n - 1 - r)] = (f, q > 0)
    b = ''
    for r in range(n):
        for k in range(16):
            f = pose.get((k, r))
            fant = None
            if piste == 2 and fantomes and f is None and (n - 1 - r) == (mesure * 16 + k) % 8:
                fant = c
            b += pad(PW, ph, c if f else None, f[0] if f else 1, tenu == (k, r), lecture == k, k % 4 == 0,
                     bool(f and f[1]), fant, plus=f'position: absolute; left: {x_pas(k)}px; top: {f1(r * (ph + PE))}px',
                     verrou=(k, r) in verrous)
            # la liaison d'une note longue : un trait à travers l'écart
            if f and f[1]:
                b += D(f'position: absolute; left: {x_pas(k) - PE - (PT if k % 4 == 0 else 0)}px; '
                       f'top: {f1(r * (ph + PE) + ph / 2 - 2)}px; width: {PE + (PT if k % 4 == 0 else 0)}px; height: 4px; '
                       f'background: {mel(K["ecran"], c, .34)}')
    return D(f'position: relative; width: {GW}px; height: {GH}px; flex: none', b), ph


def noms_rangees(piste, accord=0, tenue=None):
    ph = (GH - (len(rangees(piste, accord)) - 1) * PE) / len(rangees(piste, accord))
    b = ''
    for r, (court, long_, tonique) in enumerate(rangees(piste, accord)):
        on = tenue == r
        if piste == 4:
            dedans = PILE(0, T(court, 12, 680 if on else 600, K['blanc'] if on else K['texte']),
                          T(long_, 10, 500, K['legende']), plus='align-items: flex-end; line-height: 1.25')
        elif piste == 3 or piste == 2:
            dedans = D('display: flex; align-items: baseline; gap: 1px',
                       T(court, 13, 700 if tonique else 560, K['blanc'] if tonique or on else K['second']),
                       T(long_, 10, 550, K['legende']))
        else:
            dedans = PILE(0, T(court, 14, 720, K['blanc'] if tonique or on else K['second']),
                          T(long_, 10, 500, K['legende']), plus='align-items: flex-end; line-height: 1.25')
        b += D(f'height: {f1(ph)}px; display: flex; align-items: center; justify-content: flex-end', dedans)
    return D(f'width: 72px; display: flex; flex-direction: column; gap: {PE}px; flex: none', b)


def sur_accords(mesure):
    """Au-dessus de la grille : l'accord sous lequel on écrit."""
    b = ''
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        a, z = max(t0 * 4, mesure * 16), min((t0 + dur) * 4, mesure * 16 + 16)
        if z <= a:
            continue
        x0, x1 = x_pas(a - mesure * 16), x_pas(z - 1 - mesure * 16) + PW
        b += D(f'position: absolute; left: {x0}px; width: {x1 - x0}px; top: 0; height: 20px; border-radius: 6px; '
               f'background: {mel(K["facade"], K["rose"], .2)}; display: flex; align-items: center; gap: 7px; '
               f'padding: 0 9px; box-sizing: border-box',
               T(nom, 12, 700, mel(K['rose'], K['blanc'], .5)), T(notes, 11, 500, mel(K['rose'], K['blanc'], .2)))
    return D(f'position: relative; width: {GW}px; height: 20px', b)


def numeros(lecture=None):
    b = ''
    for k in range(16):
        on = k == lecture
        b += D(f'position: absolute; left: {x_pas(k)}px; width: {PW}px; top: 0; height: 16px; display: flex; '
               f'align-items: center; justify-content: center',
               T(str(k + 1), 11, 700 if (on or k % 4 == 0) else 500,
                 K['vert'] if on else (K['second'] if k % 4 == 0 else K['discret'])))
    return D(f'position: relative; width: {GW}px; height: 16px', b)


def tuile_piste(i, t=30):
    return D(f'width: {t}px; height: {t}px; border-radius: 9px; background: {COUL[i]}; display: flex; '
             f'align-items: center; justify-content: center; flex: none',
             icone(['clavier', 'vague', 'haut', 'note', 'grille'][i], K['encre'], 16, 1.8))


def ligne_reglage(nom, quoi, valeur=''):
    return D('display: flex; align-items: center; gap: 10px; height: 34px',
             T(nom, 12, 560, K['legende'], 'width: 64px; flex: none'), quoi, RESSORT(),
             T(valeur, 12, 620, K['texte']) if valeur else '')


def panneau_pas(piste, quoi, ou, duree=2):
    """À droite de la grille : le pas choisi, puis le motif. Peu de réglages, tous lisibles."""
    c = COUL[piste]
    lw = 190
    rangs = [ligne_reglage('Force', segments(['Doux', 'Moyen', 'Fort'], 2, c, 30, 12, lw))]
    if piste in (1, 3):
        rangs.append(ligne_reglage('Durée', segments(['1', '2', '3', '4', '6', '8'], duree - 1, c, 30, 12, lw)))
    else:
        rangs.append(ligne_reglage('Répéter', segments(['×1', '×2', '×3', '×4'], 0, c, 30, 12, lw)))
    rangs.append(ligne_reglage('Chance', glissiere(1., c, 138), '100' + FINE + '%'))
    motif = [ligne_reglage('Longueur', segments(['16', '32', '64'], 2, c, 30, 12, 138), 'pas'),
             ligne_reglage('Swing', glissiere(.04, c, 138), '51' + FINE + '%')]
    if piste == 2:
        motif = [ligne_reglage('Sens', segments(['Monte', 'Desc.', 'A-R', 'Hasard'], 0, c, 30, 11, lw)),
                 ligne_reglage('Octaves', segments(['1', '2', '3', '4'], 1, c, 30, 12, lw)),
                 ligne_reglage('Vitesse', segments(['1/8', '1/8 T', '1/16', '1/32'], 2, c, 30, 11, lw))]
    if piste == 0:
        motif = [ligne_reglage('Égrener', glissiere(.3, c, 138), '20' + FINE + 'ms'),
                 ligne_reglage('Longueur', segments(['16', '32', '64'], 0, c, 30, 12, 138), 'pas')]
    return D(f'width: 288px; height: {20 + 6 + GH + 6 + 16}px; flex: none; background: {K["panneau"]}; '
             f'border-radius: 12px; padding: 12px 14px; box-sizing: border-box; display: flex; '
             f'flex-direction: column; gap: 2px',
             RANG(8, CAP('Le pas'), RESSORT(), T(quoi, 12, 650, K['blanc']), T(ou, 12, 500, K['legende'])),
             D('height: 4px'), *rangs,
             D(f'height: 1px; background: {K["filet"]}; margin: 8px 0 6px'),
             CAP('Le motif'), D('height: 4px'), *motif,
             RESSORT(),
             D('display: flex; align-items: center; gap: 6px; flex-wrap: wrap',
               touche('clic'), T('poser', 11, 500, K['legende']), touche('glisser'), T('peindre', 11, 500, K['legende']),
               touche('⌥'), T('force', 11, 500, K['legende'])))


def tete_editeur(piste, mesure, outils=True, droite=''):
    c = COUL[piste]
    mes = RANG(8, T('Mesure', 12, 560, K['legende']), segments(['1', '2', '3', '4'], mesure, c, 30, 13))
    out = ''
    if outils:
        out = RANG(6, bouton('Idées', 'de', None, False, 30, taille=12), bouton('Doubler', 'copier', None, False, 30,
                                                                              taille=12),
                   bouton('', 'corbeille', None, False, 30, nom='Effacer la mesure'))
    return D('display: flex; align-items: center; gap: 12px; height: 34px',
             tuile_piste(piste), T(PISTES[piste], 19, 720, K['blanc'], 'letter-spacing: -.01em'),
             puce(SONS[piste], c, h=24, taille=12), RESSORT(), mes, droite, out)


def voie(nom, valeurs, c, h=18, cadenas=False):
    """Une voie sous la grille : une barre par pas (la force, ou un réglage verrouillé)."""
    b = ''
    for k in range(16):
        v = valeurs.get(k)
        b += D(f'position: absolute; left: {x_pas(k)}px; bottom: 0; width: {PW}px; height: {h}px; border-radius: 4px; '
               f'background: {K["ecran"]}')
        if v is not None:
            b += D(f'position: absolute; left: {x_pas(k)}px; bottom: 0; width: {PW}px; height: {f1(max(3, h * v))}px; '
                   f'border-radius: 4px; background: {c}')
    etiq = D('width: 72px; flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 4px',
             icone('cadenas', c, 11) if cadenas else '', T(nom, 11, 620, c if cadenas else K['second']))
    return D('display: flex; gap: 6px', etiq, D(f'position: relative; width: {GW}px; height: {h}px', b))


def editeur(piste, mesure=0, lecture=8, tenu=None, quoi='', ou='', apc=False, panneau=None, verrous=(),
            tenue=None, droite='', duree=2, voies=None):
    g, ph = grille(piste, mesure, lecture, None if piste == 0 else tenu, verrous)
    if piste == 0 and tenu:
        # un accord plaqué se choisit en entier : le cadre prend toute la colonne
        g = D(f'position: relative; width: {GW}px; height: {GH}px; flex: none', g,
              D(f'position: absolute; left: {x_pas(tenu[0]) - 3}px; top: -3px; width: {PW + 6}px; height: {GH + 6}px; '
                f'border-radius: 10px; box-shadow: inset 0 0 0 2px {K["blanc"]}; pointer-events: none'))
    if apc:
        # ce que montrent les pads de l'APC : 8 colonnes de la mesure, les 8 rangées
        g = D(f'position: relative; width: {GW}px; height: {GH}px; flex: none', g,
              D(f'position: absolute; left: {x_pas(apc[0])}px; top: 0; width: {x_pas(apc[0] + 7) + PW - x_pas(apc[0])}px; '
                f'height: {GH}px', repere_apc(x_pas(apc[0] + 7) + PW - x_pas(apc[0]), GH, apc[1], droite=True)))
    acc = accord_au_pas(mesure * 16)
    corps = D('display: flex; gap: 0; align-items: flex-start',
              D('display: flex; flex-direction: column; gap: 6px; flex: none',
                D('display: flex; gap: 6px', D('width: 72px; flex: none'), sur_accords(mesure)),
                D('display: flex; gap: 6px', noms_rangees(piste, acc, tenue), g),
                *(voies or []),
                D('display: flex; gap: 6px', D('width: 72px; flex: none'), numeros(lecture))),
              D('width: 18px; flex: none'),
              panneau or panneau_pas(piste, quoi, ou, duree))
    return carte(PILE(10, tete_editeur(piste, mesure, droite=droite), corps),
                 'padding: 14px 16px 12px; flex: 1; min-height: 0; display: flex; flex-direction: column')


# --- Le dock : le son de la piste, ses huit macros, sa place dans le mélange ----------------------

PANOS = [0, 0, 0, -12, 0, 0, 8, -20]


def etiquette(texte, gauche=10, c=None):
    """La petite étiquette blanche qui dit quel contrôleur tient cette zone."""
    return D(f'position: absolute; left: {gauche}px; top: -9px; height: 16px; padding: 0 7px; border-radius: 8px; '
             f'background: {c or K["blanc"]}; color: {K["nuit"]}; font-size: 10px; font-weight: 750; '
             f'letter-spacing: .06em; display: flex; align-items: center; white-space: nowrap; '
             f'text-transform: uppercase', texte)


def petit_fader(nom, val, v, c, centre=False, tenu=False):
    """Un fader court : ceux de la tranche, dans le dock (et les quatre du MiniLab)."""
    hh, ww = 44, 46
    y = 2 + (hh - 14) * (1 - v)
    b = rec(ww / 2 - 2, 2, 4, hh - 4, K['ecran'], 2)
    if centre:
        y0, y1 = sorted((2 + (hh - 14) * .5 + 5, y + 5))
        b += rec(ww / 2 - 2, y0, 4, max(y1 - y0, 0), c, 2)
    else:
        b += rec(ww / 2 - 2, y + 5, 4, hh - 2 - y - 5, c, 2)
    b += rec(ww / 2 - 10, y, 20, 10, K['ivoire'], 3, contour=K['blanc'] if tenu else None, e=1.5)
    b += ligne(ww / 2 - 6, y + 5, ww / 2 + 6, y + 5, K['ivoire_ombre'], 1.6)
    return B(f'width: 56px; display: flex; flex-direction: column; align-items: center; gap: 3px; flex: none',
             svg(ww, hh, b), T(nom, 11, 600, K['second'], 'line-height: 13px'),
             T(val, 11, 550, K['legende'], 'line-height: 13px'), nom=nom)


def pano_dit(v):
    return 'C' if v == 0 else (f'G{FINE}{-v}' if v < 0 else f'D{FINE}{v}')


def dock(piste, mini=False, tenue=None, mod=None, son=None):
    """Le son de la piste choisie : le choisir, ses huit macros, sa tranche. mini : le MiniLab est branché."""
    c = COUL[piste]
    nom = son or SONS[piste]
    tuile = D(f'width: 58px; height: 58px; border-radius: 12px; background: {mel(K["panneau"], c, .26)}; '
              f'display: flex; align-items: center; justify-content: center; flex: none',
              forme(FORMES[nom], 44, 30, c))
    bloc_son = D('position: relative; width: 268px; display: flex; align-items: center; gap: 12px; flex: none; '
                 'padding: 8px 6px; border-radius: 12px; box-sizing: border-box'
                 + (f'; box-shadow: inset 0 0 0 1.5px {K["bord"]}' if mini else ''),
                 tuile,
                 PILE(5, RANG(7, T(nom, 16, 700, K['blanc']), puce(FAMILLES_SON[piste], None, h=20, taille=10)),
                      T(DESCRIPTIONS[piste], 12, 500, K['legende']),
                      RANG(5, bouton('', 'gauche', None, False, 26, nom='Son précédent'),
                           bouton('', 'droite', None, False, 26, nom='Son suivant'),
                           bouton('Changer', None, c, False, 26, taille=12),
                           bouton('', 'de', None, False, 26, nom='Varier ce son')), plus='min-width: 0'),
                 etiquette('MiniLab · la molette') if mini else '')
    macros = ''
    for k, (n, v) in enumerate(MACROS[piste]):
        macros += molette(n, f'{v}' + FINE + '%', v / 100, c, 44, 82, tenu=(tenue == k),
                          mod=(mod[1] if mod and mod[0] == k else None), no=k + 1)
    bloc_macros = D(f'position: relative; display: flex; align-items: center; padding: 8px 4px 4px; '
                    f'border-radius: 12px; {"box-shadow: inset 0 0 0 1.5px " + K["bord"] + "; " if mini else ""}'
                    f'flex: none', macros, etiquette('MiniLab · les 8 molettes') if mini else '')
    sep = D(f'width: 1px; height: 64px; background: {K["filet"]}; flex: none')
    v = VOLUMES[piste]
    tranche = D(f'position: relative; display: flex; align-items: center; padding: 8px 4px 4px; border-radius: 12px; '
                f'flex: none',
                petit_fader('Volume', nb(v, 1) + FINE + 'dB', 1 - place_db(v), c),
                petit_fader('Pano', pano_dit(PANOS[piste]), .5 + PANOS[piste] / 100, c, centre=True),
                petit_fader('Écho', f'{ECHOS[piste]}' + FINE + '%', ECHOS[piste] / 100, c),
                petit_fader('Réverbe', f'{REVERBES[piste]}' + FINE + '%', REVERBES[piste] / 100, c))
    coupes = PILE(5, bouton('', 'son', None, False, 26, nom='Couper'), bouton('', 'casque', None, False, 26,
                                                                         nom='Isoler'))
    return carte(D('display: flex; align-items: center; gap: 12px; height: 100%', bloc_son, sep, bloc_macros, sep,
                   tranche, RESSORT(), coupes),
                 'height: 104px; padding: 0 16px 0 10px; flex: none')


# --- Composer, en mode simple ---------------------------------------------------------------------

TENUS = {4: ((4, 0), 'Kick', 'pas 5', 1), 3: ((8, 1), 'A#4', 'pas 9', 3), 1: ((8, 5), 'R · B', 'pas 9', 2),
         2: ((4, 3), 'B5', 'pas 5', 1), 0: ((10, 3), 'Bmaj7', 'pas 11', 4)}


def composer(piste=4, mesure=0, lecture=8, **b):
    tenu, quoi, ou, duree = TENUS[piste]
    return fenetre(ensemble(piste, mesure, lecture)
                   + editeur(piste, mesure, lecture, tenu, quoi, ou, tenue=None if piste == 0 else tenu[1], duree=duree)
                   + dock(piste), position='1.3.1', **b)


# --- Jouer : les scènes sur les huit colonnes, et les faders dessous (le jumeau de l'APC) ---------

CW, CE = 100, 8                  # une colonne, l'écart entre deux
MW = 8 * CW + 7 * CE             # 856
SW = 228                         # la colonne des scènes
SOUS = SONS + MODELES[:3]


def tete_colonne(i, choisie=False, muette=False):
    c = COUL[i]
    fond = f'background: {K["releve"]}; ' if choisie else ''
    return B(f'width: {CW}px; height: 46px; border-radius: 10px; {fond}display: flex; flex-direction: column; '
             f'justify-content: center; gap: 3px; padding: 0 9px; box-sizing: border-box; flex: none',
             RANG(6, voyant(K['eteint'] if muette else c, True, 8),
                  T(COLONNES[i], 13, 680, K['discret'] if muette else K['blanc'])),
             T(SOUS[i], 11, 500, K['legende'], 'padding-left: 14px; overflow: hidden; text-overflow: ellipsis'),
             tenu=choisie)


def lance(k, nom, mes, etat='', avance=0.):
    """Le bouton qui lance une scène : son nom, ses mesures ; celle qui joue, celle qui attend."""
    if etat == 'vide':
        return B(f'width: {SW}px; height: 40px; border-radius: 10px; box-shadow: inset 0 0 0 1px {K["filet"]}; '
                 f'display: flex; align-items: center; gap: 9px; padding: 0 12px; box-sizing: border-box; '
                 f'color: {K["discret"]}', icone('plus', 'currentColor', 14), T('Scène', 13, 560, K['discret']))
    joue, suit = etat == 'joue', etat == 'ensuite'
    fond = mel(K['panneau'], K['vert'], .3) if joue else K['panneau']
    cadre = f'box-shadow: inset 0 0 0 1.5px {K["citron"]}; ' if suit else ''
    rond_ = D(f'width: 24px; height: 24px; border-radius: 50%; background: {K["vert"] if joue else K["releve"]}; '
              f'color: {K["encre"] if joue else K["second"]}; display: flex; align-items: center; '
              f'justify-content: center; flex: none', icone('lecture', 'currentColor', 12))
    trait_ = ''
    if joue:
        trait_ = D(f'position: absolute; left: 10px; right: 10px; bottom: 4px; height: 3px; border-radius: 2px; '
                   f'background: {mel(K["panneau"], K["vert"], .12)}',
                   D(f'width: {f1(avance * 100)}%; height: 3px; border-radius: 2px; background: {K["vert"]}'))
    return B(f'position: relative; width: {SW}px; height: 40px; border-radius: 10px; background: {fond}; {cadre}'
             f'display: flex; align-items: center; gap: 9px; padding: 0 12px 0 8px; box-sizing: border-box',
             rond_, T(str(k + 1), 11, 650, K['legende']), T(nom, 14, 680, K['blanc']), RESSORT(),
             T('ensuite', 11, 650, K['citron']) if suit else '',
             T(f'{mes} mes.', 12, 550, K['second'] if joue else K['legende']), trait_)


def matrice(scene=2, suivante=3, avance=3 / 16, choisie=None, apc=None):
    """Huit scènes en rangées, huit colonnes : un pad allumé, la colonne joue dans la scène."""
    tetes = D(f'display: flex; gap: {CE}px', *[tete_colonne(i, i == choisie) for i in range(8)])
    rangs = ''
    for k in range(8):
        if k < len(SCENES):
            nom, mes, joue = SCENES[k]
            ici = k == scene
            pads = ''.join(pad(CW, 40, COUL[i] if joue[i] else None, 1. if ici else .5, r=9) for i in range(8))
            etat = 'joue' if ici else 'ensuite' if k == suivante else ''
            bande = ''
            if ici:
                bande = D(f'position: absolute; left: -6px; right: -6px; top: -5px; bottom: -5px; border-radius: 13px; '
                          f'background: {mel(K["facade"], K["vert"], .13)}')
            rangs += D('position: relative; display: flex; gap: 16px; align-items: center', bande,
                       D(f'position: relative; display: flex; gap: {CE}px', pads),
                       D('position: relative', lance(k, nom, mes, etat, avance)))
        else:
            pads = ''.join(D(f'width: {CW}px; height: 40px; border-radius: 9px; background: {K["ecran"]}; '
                             f'opacity: .55; flex: none') for i in range(8))
            rangs += D('display: flex; gap: 16px; align-items: center', D(f'display: flex; gap: {CE}px', pads),
                       lance(k, '', 0, 'vide'))
    grille_ = PILE(8, rangs, plus='position: relative')
    if apc:
        grille_ = D('position: relative', grille_,
                    D(f'position: absolute; left: 0; top: 0; width: {MW}px; height: {8 * 40 + 7 * 8}px',
                      repere_apc(MW, 8 * 40 + 7 * 8, apc)))
    return tetes, grille_


def tranche_bas(i, banque=0):
    """Sous une colonne : couper, isoler, puis son fader et son niveau."""
    c = COUL[i]
    boutons = RANG(8, bouton('', 'son', None, False, 28, 'width: 46px', nom='Couper ' + COLONNES[i]),
                   bouton('', 'casque', None, False, 28, 'width: 46px', nom='Isoler ' + COLONNES[i]))
    f = RANG(10, fader(VOLUMES[i], c, 168, 40, NIVEAUX[i]), niveaux(150, NIVEAUX[i]),
             plus='justify-content: center; height: 172px')
    return PILE(8, boutons, f, D('display: flex; justify-content: center',
                                 T(nb(VOLUMES[i], 1), 13, 650), T(FINE + 'dB', 10, 550, K['legende'],
                                                                  'align-self: flex-end; margin-bottom: 1px')),
                plus=f'width: {CW}px; flex: none')


def general_bas():
    f = RANG(8, fader(0., K['ivoire'], 168, 40), niveaux(150, .74, crete=.9), niveaux(150, .7, crete=.86),
             plus='justify-content: center; height: 172px')
    return PILE(8, D('height: 28px; display: flex; align-items: center; justify-content: center',
                     T('Général', 13, 680, K['blanc'])), f,
                D('display: flex; justify-content: center; gap: 8px; align-items: baseline',
                  T('0,0' + FINE + 'dB', 13, 650), T('crête −0,8', 11, 500, K['legende'])),
                plus=f'width: {SW}px; flex: none')


def jouer_gauche(banque=0, apc=None, choisie=None, faders_apc=None, tetes_apc=False):
    tetes, grille_ = matrice(choisie=choisie, apc=apc)
    groupe = D(f'position: absolute; left: {5 * (CW + CE) - 4}px; top: -4px; width: {3 * CW + 2 * CE + 8}px; '
               f'height: 54px; border-radius: 12px; box-shadow: inset 0 0 0 1px {K["filet"]}')
    etiq = D(f'position: absolute; left: {5 * (CW + CE) + 110}px; top: -11px; padding: 0 7px; height: 14px; '
             f'background: {K["facade"]}; display: flex; align-items: center',
             T('la batterie, fût par fût', 10, 600, K['legende']))
    haut = D('position: relative; display: flex; gap: 16px; align-items: center', groupe, etiq, tetes,
             D(f'position: relative; width: {SW}px; height: 46px; display: flex; align-items: center; gap: 8px',
               CAP('Les scènes'), RESSORT(), T('6 sur 8', 11, 500, K['legende']),
               etiquette('APC · à droite, MiniLab · pads B', 0) if tetes_apc else ''))
    banques = D('display: flex; align-items: center; gap: 12px; height: 30px', CAP('Les faders'),
                segments(['Volumes', 'Panos', 'Écho', 'Réverbe', 'Macros'], banque, None, 30, 12),
                T('ce qu’ils règlent, pour les huit colonnes', 11, 500, K['legende']))
    bas = D('position: relative; display: flex; gap: 16px; align-items: flex-end',
            D(f'position: relative; display: flex; gap: {CE}px', *[tranche_bas(i, banque) for i in range(8)]),
            general_bas())
    if faders_apc:
        bas = D('position: relative', bas,
                D(f'position: absolute; left: 0; top: 36px; width: {MW + 16 + SW}px; height: 176px',
                  repere_apc(MW + 16 + SW, 176, faders_apc, droite=True)))
    return carte(PILE(0, haut, D('height: 10px'), grille_, D('flex: 1; min-height: 14px'), banques,
                      D('height: 10px'), bas, plus='height: 100%'),
                 'padding: 18px 16px 14px; flex: none; width: 1132px; height: 100%')


# Le live, sur tout le morceau. Quatre effets continus (les faders du MiniLab), au repos en bas ; huit effets
# à tenir (ses pads, banque A) : tant qu'on tient, et plus on appuie, plus c'est fort. La banque B lance les scènes.
LIVE = [('Filtre', 0.), ('Écho', .38), ('Réverbe', .12), ('Distorsion', 0.)]
PADS_LIVE = [('Break', K['rouge'], 'kick et basse coupés'), ('Roulement', K['cyan'], 'la caisse roule'),
             ('Gel', K['bleu'], 'le son se fige'), ('Hachoir', K['citron'], 'haché en rythme'),
             ('Bits', K['menthe'], 'écrasé, 8 bits'), ('Flanger', K['violet'], 'le jet qui passe'),
             ('Grains', K['rose'], 'en éclats'), ('Infini', K['lilas'], 'l’écho tourne sans fin')]


def fader_droit(v, c, h=150, w=44, tenu=False):
    """Un fader de 0 à 100 % : un effet du live."""
    y = 8 + (h - 16) * (1 - v)
    b = rec(w / 2 - 2, 6, 4, h - 12, K['ecran'], 2)
    if v > 0:
        b += rec(w / 2 - 2, y, 4, h - 6 - y, c, 2)
    for k in range(5):
        yy = 8 + (h - 16) * k / 4
        b += ligne(w / 2 - 13, yy, w / 2 - 8, yy, K['creux'])
    b += rec(w / 2 - 13, y - 8, 26, 16, K['ivoire'], 4, contour=K['blanc'] if tenu else None, e=1.5)
    b += ligne(w / 2 - 8, y, w / 2 + 8, y, K['ivoire_ombre'], 2)
    return svg(w, h, b)


def pad_live(nom, c, quoi, tenu=False, w=56, h=42):
    fond = c if tenu else mel(K['panneau'], c, .3)
    return B(f'height: {h}px; border-radius: 9px; background: {fond}; display: flex; '
             f'align-items: center; justify-content: center; min-width: 0; '
             f'box-shadow: inset 0 1px 0 {mel(fond, K["blanc"], .2)}'
             f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 1px" if tenu else ""}',
             T(nom, 10.5, 700, K['encre'] if tenu else mel(c, K['blanc'], .45), 'letter-spacing: -.02em'),
             nom=f'{nom} : {quoi}', tenu=tenu)


def effets_live(mini=False, h=104, tenu=3):
    cols = ''
    for (nom, v) in LIVE:
        on = v > 0
        cols += PILE(5, D('display: flex; justify-content: center', fader_droit(v, K['citron'], h)),
                     B('display: flex; flex-direction: column; align-items: center; gap: 1px',
                       T(nom, 11.5, 680, K['blanc'] if on else K['second']),
                       T(f'{round(v * 100)}' + FINE + '%' if on else 'au repos', 11, 550,
                         K['citron'] if on else K['legende'])),
                     plus='flex: 1 1 0; min-width: 0; align-items: center')
    pads = D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px',
             *[pad_live(n, c, q, k == tenu) for k, (n, c, q) in enumerate(PADS_LIVE)])
    return carte(D('display: flex; flex-direction: column; gap: 9px',
                   RANG(8, CAP('Le live'), RESSORT(), T('sur tout le morceau', 11, 500, K['legende'])),
                   D('display: flex; gap: 2px', cols),
                   D(f'height: 1px; background: {K["filet"]}; margin: 1px 0'),
                   RANG(8, T('À tenir', 12, 600, K['second']), RESSORT(),
                        T('Hachoir, haché en rythme', 11, 550, K['citron'])),
                   pads)
                 + (etiquette('MiniLab · les faders, les pads A', 14) if mini else ''),
                 'position: relative; padding: 16px 12px 14px'
                 + ('; box-shadow: inset 0 0 0 1.5px ' + K['bord'] if mini else ''), K['facade'])


def jouer_droite(mini=False):
    moment = carte(PILE(0, CAP('En ce moment'), D('height: 8px'),
                        T('Refrain', 30, 740, K['blanc'], 'letter-spacing: -.02em; line-height: 34px'),
                        RANG(6, T('mesure', 13, 500, K['legende']), T('3', 13, 700, K['blanc']),
                             T('sur 16', 13, 500, K['legende'])),
                        D('height: 10px'),
                        D(f'height: 6px; border-radius: 3px; background: {K["releve"]}',
                          D(f'width: 18.75%; height: 6px; border-radius: 3px; background: {K["vert"]}')),
                        D('height: 16px'),
                        RANG(8, CAP('Ensuite'), RESSORT(), T('Pont', 14, 680, K['citron']),
                             T('8 mes.', 12, 500, K['legende'])),
                        D('height: 10px'),
                        bouton('Suivante', 'fleche', K['blanc'], True, 46, 'width: 100%', taille=15),
                        D('height: 10px'),
                        segments(['à la mesure', 'aux 4 mes.', 'à la fin'], 0, None, 30, 11, 232)),
                   'padding: 14px 16px', K['facade'])
    morceau = carte(D('display: flex; align-items: center; gap: 10px; height: 100%',
                      PILE(2, CAP('Le morceau'), T('2 min 19', 18, 720, K['blanc'])),
                      RESSORT(), bouton('Exporter', 'sortir', None, False, 34)),
                    'padding: 12px 16px; flex: 1', K['facade'])
    return PILE(12, moment, effets_live(mini), morceau, plus='flex: 1; min-width: 0')


def jouer(par_dessus='', apc=False, mini=False, **b):
    gauche = jouer_gauche(apc='APC · les pads' if apc else None,
                          faders_apc='APC · les 9 faders' if apc else None, tetes_apc=apc)
    return fenetre(D('display: flex; gap: 12px; flex: 1; min-height: 0', gauche, jouer_droite(mini)),
                   par_dessus, lieu=1, position='3.1.2', apc=apc, mini=mini, **b)


# --- Les accords : la palette de la tonalité -----------------------------------------------------

DEGRES_MAJ = [('I', 'Bmaj7', 'B D# F# A#'), ('ii', 'C#m7', 'C# E G# B'), ('iii', 'D#m7', 'D# F# A# C#'),
              ('IV', 'Emaj7', 'E G# B D#'), ('V', 'F#7', 'F# A# C# E'), ('vi', 'G#m7', 'G# B D# F#'),
              ('vii', 'A#m7b5', 'A# C# E G#')]
DEGRES_MIN = [('i', 'Bm7', 'B D F# A'), ('ii', 'C#m7b5', 'C# E G B'), ('bIII', 'Dmaj7', 'D F# A C#'),
              ('iv', 'Em7', 'E G B D'), ('v', 'F#m7', 'F# A C# E'), ('bVI', 'Gmaj7', 'G B D F#'),
              ('bVII', 'A7', 'A C# E G')]
TW, TH = 118, 84


def tuile_accord(deg, nom, notes, tenu=False, dans=False, no=None):
    c = K['rose']
    fond = c if tenu else (mel(K['panneau'], c, .34) if dans else K['panneau'])
    encre, pale = (K['encre'], K['encre']) if tenu else (K['blanc'], K['legende'])
    return B(f'position: relative; width: {TW}px; height: {TH}px; border-radius: 12px; background: {fond}; '
             f'display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 0 13px; '
             f'box-sizing: border-box; flex: none; box-shadow: inset 0 1px 0 {mel(fond, K["blanc"], .14)}'
             f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 2px" if tenu else ""}',
             T(deg, 12, 700, pale), T(nom, 19, 740, encre, 'letter-spacing: -.01em; line-height: 22px'),
             T(notes, 11, 550, pale), tenu=tenu)


def clavier(w, h, tenues, c, premiere=59, touches=17):
    """Un petit clavier : les notes de l'accord allumées. premiere : la note MIDI de la première blanche."""
    blanches = [n for n in range(premiere, premiere + 40) if n % 12 in (0, 2, 4, 5, 7, 9, 11)][:touches]
    lw = w / touches
    b = ''
    for k, n in enumerate(blanches):
        b += rec(k * lw + .75, 0, lw - 1.5, h, c if n in tenues else K['ivoire'], 2.5)
    for k, n in enumerate(blanches[:-1]):
        if blanches[k + 1] - n == 2:
            b += rec((k + 1) * lw - lw * .3, 0, lw * .6, h * .6, c if n + 1 in tenues else K['nuit'], 2,
                     contour=K['nuit'], e=1)
    return svg(w, h, b)


def editeur_accord(choisi=1, apc=None):
    """La zone de l'éditeur quand on a choisi un accord de la progression : la palette de la tonalité."""
    c = K['rose']
    tete = D('display: flex; align-items: center; gap: 12px; height: 34px',
             D(f'width: 30px; height: 30px; border-radius: 9px; background: {c}; display: flex; align-items: center; '
               f'justify-content: center; flex: none', icone('clavier', K['encre'], 16, 1.8)),
             T('Accord 2 sur 3', 19, 720, K['blanc'], 'letter-spacing: -.01em'),
             puce('mesure 3', c, h=24, taille=12), RESSORT(),
             RANG(8, T('Dure', 12, 560, K['legende']),
                  segments(['2 temps', '1 mesure', '2 mesures', '4 mesures'], 1, c, 30, 12)),
             RANG(6, bouton('Écouter', 'lecture', None, False, 30, taille=12),
                  bouton('', 'gauche', None, False, 30, nom='Avancer l’accord'),
                  bouton('', 'droite', None, False, 30, nom='Reculer l’accord'),
                  bouton('', 'corbeille', None, False, 30, nom='Retirer l’accord')))
    autre = B(f'width: {TW}px; height: {TH}px; border-radius: 12px; box-shadow: inset 0 0 0 1.5px {K["bord"]}; '
              f'display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 0 13px; '
              f'box-sizing: border-box; flex: none', icone('plus', K['second'], 16),
              T('Autre accord', 12, 620, K['second']))
    vide = D(f'width: {TW}px; height: {TH}px; flex: none')
    r1 = D('display: flex; gap: 8px', *[tuile_accord(d, n, nn, dans=(n == 'Bmaj7')) for d, n, nn in DEGRES_MAJ], autre)
    r2 = D('display: flex; gap: 8px', *[tuile_accord(d, n, nn, tenu=(n == 'Bm7'), dans=(n == 'Dmaj7'))
                                        for d, n, nn in DEGRES_MIN], vide)
    palette = PILE(8, RANG(8, CAP('Dans B majeur'), T('les sept accords de la tonalité : ils sonnent toujours juste',
                                                    11, 500, K['legende'])), r1, D('height: 6px'),
                   RANG(8, CAP('Empruntés à B mineur'), T('plus sombres, pour surprendre', 11, 500, K['legende'])),
                   r2, D('height: 6px'),
                   RANG(10, CAP('La progression'), T('glisser pour déplacer, tirer un bord pour allonger', 11, 500,
                                                     K['legende'])),
                   D('display: flex; gap: 8px; align-items: center',
                     *[B(f'height: 36px; padding: 0 14px; border-radius: 10px; '
                         f'background: {K["rose"] if i == choisi else mel(K["panneau"], c, .22)}; display: flex; '
                         f'align-items: center; gap: 8px; flex: none',
                         T(nom, 15, 720, K['encre'] if i == choisi else mel(c, K['blanc'], .5)),
                         T(f'{dur // 4} mes.', 11, 600, K['encre'] if i == choisi else mel(c, K['blanc'], .2)),
                         tenu=(i == choisi))
                       for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS)],
                     bouton('Accord', 'plus', None, False, 36, taille=13)),
                   plus='flex: none')
    if apc:
        palette = D('position: relative', palette)
    lw = 190
    couleur = D(f'width: 288px; height: {20 + 6 + GH + 6 + 16}px; flex: none; background: {K["panneau"]}; '
                f'border-radius: 12px; padding: 12px 14px; box-sizing: border-box; display: flex; '
                f'flex-direction: column; gap: 2px',
                RANG(8, CAP('Sa couleur'), RESSORT(), T('Bm7', 12, 650, K['blanc']), T('B D F# A', 12, 500, K['legende'])),
                D('height: 4px'),
                ligne_reglage('Notes', segments(['3', '7e', '9e', 'sus'], 1, c, 30, 12, lw)),
                ligne_reglage('Renvers.', segments(['0', '1', '2', '3'], 0, c, 30, 12, lw)),
                ligne_reglage('Étalé', segments(['Serré', 'Drop 2', 'Ouvert', '+Basse'], 0, c, 30, 11, lw)),
                ligne_reglage('Octave', segments(['−2', '−1', '0', '+1', '+2'], 2, c, 30, 12, lw)),
                RESSORT(),
                D('display: flex; justify-content: center', clavier(256, 62, (59, 62, 66, 69), c)),
                D('height: 6px'),
                D('display: flex; align-items: center; gap: 6px', touche('clic'), T('écouter et poser', 11, 500, K['legende']),
                  touche('⌥'), T('écouter seulement', 11, 500, K['legende'])))
    corps = D('display: flex; align-items: flex-start', D('width: 22px; flex: none'), palette, RESSORT(), couleur)
    return carte(PILE(10, tete, corps), 'padding: 14px 16px 12px; flex: 1; min-height: 0; display: flex; '
                                        'flex-direction: column')


def composer_accord(**b):
    return fenetre(ensemble(0, 2, 36, accord=1, accord_joue=1) + editeur_accord() + dock(0), position='3.2.1', **b)


# --- Les sons : la feuille où l'on choisit ----------------------------------------------------------

def tuile_son(nom, desc, car, ds, f, c, tenu=False, w=158, h=92):
    fond = mel(K['panneau'], c, .3) if tenu else K['panneau']
    cadre = f'; outline: 2px solid {c}; outline-offset: 1px' if tenu else ''
    etiq = puce('DS', None, h=16, taille=9) if ds else ''
    ecoute = ''
    if tenu:
        ecoute = RANG(4, icone('son', c, 12), T('écoute', 10, 650, c))
    return B(f'position: relative; width: {w}px; height: {h}px; border-radius: 12px; background: {fond}; '
             f'display: flex; flex-direction: column; justify-content: space-between; padding: 10px 12px; '
             f'box-sizing: border-box; flex: none{cadre}',
             D('display: flex; align-items: center; justify-content: space-between; height: 26px',
               forme(f, 74, 24, c if tenu else mel(K['panneau'], c, .85)), ecoute or etiq),
             PILE(1, T(nom, 14, 680, K['blanc']), T(desc, 11, 500, K['legende'])), tenu=tenu)


def feuille_sons(piste=3, choisi='Siffleur'):
    c = COUL[piste]
    fam = ''
    for n, k in FAMILLES:
        on = n == 'Solos'
        fam += B(f'height: 32px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                 f'{"background: " + mel(K["panneau"], c, .3) + "; " if on else ""}justify-content: space-between',
                 T(n, 13, 660 if on else 540, K['blanc'] if on else K['second']),
                 T(str(k), 11, 600, K['second'] if on else K['discret']), tenu=on)
    gauche = PILE(1, B(f'height: 32px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                       f'justify-content: space-between', T('Tous les sons', 13, 540, K['second']),
                       T('265', 11, 600, K['discret'])),
                  fam, D(f'height: 1px; background: {K["filet"]}; margin: 8px 6px'),
                  B(f'height: 32px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                    f'justify-content: space-between', RANG(7, icone('etoile', K['citron'], 14),
                                                             T('Mes sons', 13, 540, K['second'])),
                    T('4', 11, 600, K['discret'])),
                  plus='width: 172px; flex: none')
    cherche = D(f'height: 36px; flex: 1; border-radius: 10px; background: {K["ecran"]}; display: flex; '
                f'align-items: center; gap: 9px; padding: 0 12px; box-shadow: inset 0 0 0 1px {K["filet"]}',
                icone('chercher', K['legende'], 15),
                '<label style="flex: 1; display: flex"><span style="position: absolute; width: 1px; height: 1px; '
                'overflow: hidden; clip-path: inset(50%)">Chercher un son</span>'
                f'<input type="text" placeholder="Chercher un son, un caractère…" style="flex: 1; background: none; '
                f'border: 0; outline: 0; font: inherit; font-size: 13px; color: {K["texte"]}"></label>')
    cars = RANG(6, *[B(f'height: 26px; padding: 0 10px; border-radius: 13px; display: flex; align-items: center; '
                       f'{"background: " + c + "; color: " + K["encre"] if n == "Doux" else "background: " + K["panneau"] + "; color: " + K["second"]}; '
                       f'font-size: 12px; font-weight: 620', n, tenu=(n == 'Doux'))
                     for n in ('Doux', 'Sombre', 'Brillant', 'Large', 'Sale', 'Métal', 'Bois', 'Souffle')])
    doux = [x for x in SOLOS if x[2] == 'doux'] + [x for x in SOLOS if x[2] in ('', 'bois')]
    tuiles = D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px',
               *[tuile_son(n, d, ca, ds, f, c, n == choisi) for (n, d, ca, ds, f) in doux[:16]])
    milieu = PILE(12, RANG(10, cherche), cars, tuiles, plus='flex: none; width: 656px')
    le = [x for x in SOLOS if x[0] == choisi][0]
    macros = ['Souffle', 'Lèvres', 'Vibrato', 'Hésitation', 'Portée', 'Dents', 'Largeur', 'Rue']
    variations = D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px',
                   *[B(f'height: 34px; border-radius: 8px; background: {mel(K["panneau"], c, .5 if k == 2 else .16)}; '
                       f'display: flex; align-items: center; justify-content: center'
                       f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 1px" if k == 2 else ""}',
                       forme([max(4, (v * (37 + 11 * k)) % 97) for v in le[4][:11]], 40, 18,
                             K['blanc'] if k == 2 else c), nom=f'Variation {k + 1}', tenu=(k == 2))
                     for k in range(8)])
    droite = D(f'flex: 1; min-width: 0; background: {K["panneau"]}; border-radius: 14px; padding: 16px; '
               f'box-sizing: border-box; display: flex; flex-direction: column; gap: 0',
               D(f'height: 84px; border-radius: 12px; background: {mel(K["panneau"], c, .22)}; display: flex; '
                 f'align-items: center; justify-content: center', forme(le[4], 190, 54, c)),
               D('height: 12px'),
               RANG(8, T(le[0], 22, 740, K['blanc'], 'letter-spacing: -.01em'), puce('Solos', c, h=22)),
               T(le[1], 13, 500, K['legende'], 'margin-top: 2px'),
               D('height: 14px'), CAP('Ses huit macros'), D('height: 8px'),
               D('display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 10px',
                 *[RANG(7, T(str(k + 1), 10, 650, K['discret'], 'width: 8px'), T(m, 12, 560, K['second']))
                   for k, m in enumerate(macros)]),
               D('height: 14px'), RANG(8, CAP('Varier'), RESSORT(), bouton('Encore', 'de', None, False, 24, taille=11)),
               D('height: 8px'), variations, RESSORT(),
               RANG(8, icone('boucle', K['vert'], 14), T('Tu l’entends dans la boucle, sans le charger', 11, 500,
                                                         K['legende'], 'white-space: normal; line-height: 14px')),
               D('height: 12px'),
               RANG(8, bouton('Annuler', None, None, False, 40, 'flex: 1'),
                    bouton('Choisir', 'coche', c, True, 40, 'flex: 1.4', taille=14)))
    tete = D('display: flex; align-items: center; gap: 12px',
             tuile_piste(piste), T('Un son pour la Mélodie', 20, 720, K['blanc'], 'letter-spacing: -.01em'),
             T('à la place de Lead chant', 13, 500, K['legende']), RESSORT(),
             touche('↑'), touche('↓'), T('écouter', 11, 500, K['legende']), touche('↵', None, 26),
             T('choisir', 11, 500, K['legende']),
             bouton_nu('croix', 'Fermer', K['second'], 30))
    return D(f'width: 1168px; height: 640px; border-radius: 18px; background: {K["facade"]}; '
             f'box-shadow: 0 24px 80px rgba(0, 0, 0, .6), inset 0 0 0 1px {K["bord"]}; padding: 18px 20px 20px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; gap: 16px',
             tete, D('display: flex; gap: 18px; flex: 1; min-height: 0', gauche, milieu, droite),
             role='dialog', aria_label='Choisir un son')


def composer_sons(**b):
    tenu, quoi, ou, duree = TENUS[3]
    return fenetre(ensemble(3, 0, 8) + editeur(3, 0, 8, tenu, quoi, ou, tenue=tenu[1], duree=duree) + dock(3),
                   voile(feuille_sons()), position='1.3.1', **b)


# --- Le départ, et l'export ----------------------------------------------------------------------

RECENTS = [('Démo', '124,0', 'B majeur', 'aujourd’hui', (0, 1, 2, 3, 4)), ('Marée basse', '96,0', 'D mineur', 'hier',
                                                                           (2, 0, 3, 1, 4)),
           ('Acide', '138,0', 'A mineur', '20 déc.', (1, 4, 1, 4, 3)), ('Verger', '104,0', 'G majeur', '18 déc.',
                                                                        (3, 2, 0, 2, 4)),
           ('Petit matin', '88,0', 'F majeur', '17 déc.', (0, 3, 0, 2, 1)), ('Tunnel', '130,0', 'C# mineur', '14 déc.',
                                                                           (4, 1, 4, 1, 2))]


def vignette(ordre, t=44):
    """Un morceau en seize pads : de quoi le reconnaître dans la liste."""
    b = ''
    g = t / 4
    for r in range(4):
        for k in range(4):
            v = (ordre[(r + k) % 5] * 7 + r * 3 + k * 5) % 11
            b += rec(k * g + 1, r * g + 1, g - 2, g - 2, COUL[ordre[(r * 2 + k) % 5]] if v < 6 else K['releve'], 2.5)
    return svg(t, t, b)


def carte_depart(ic, titre, quoi, c=None, plein=False, droite=''):
    fond = c if plein else K['panneau']
    encre, pale = (K['encre'], K['encre']) if plein else (K['blanc'], K['legende'])
    return B(f'height: 92px; border-radius: 16px; background: {fond}; display: flex; align-items: center; gap: 16px; '
             f'padding: 0 20px; box-sizing: border-box; box-shadow: inset 0 1px 0 {mel(fond, K["blanc"], .16)}',
             D(f'width: 48px; height: 48px; border-radius: 13px; '
               f'background: {mel(fond, K["nuit"], .16) if plein else K["releve"]}; display: flex; align-items: center; '
               f'justify-content: center; flex: none', icone(ic, encre if plein else (c or K['blanc']), 22, 1.7)),
             PILE(3, T(titre, 18, 720, encre, 'letter-spacing: -.01em'), T(quoi, 13, 500, pale)), RESSORT(), droite)


def depart():
    tete = D(f'height: 52px; flex: none; display: flex; align-items: center; padding: 0 18px; gap: 14px; '
             f'background: {K["nuit"]}; box-shadow: inset 0 -1px 0 {K["filet"]}; box-sizing: border-box',
             feux(), RANG(8, logo(20), T('TakoTakt Atelier', 15, 650)), RESSORT(),
             pastilles(['Simple', 'Complet'], 0, K['rose']), manettes(True, True), tag='header')
    gauche = PILE(12,
                  T('Un morceau, tout de suite.', 40, 760, K['blanc'], 'letter-spacing: -.03em; line-height: 46px'),
                  T('Des accords, cinq pistes, des scènes. Rien d’autre à apprendre.', 16, 500, K['legende']),
                  D('height: 12px'),
                  carte_depart('plus', 'Nouveau morceau', 'vide, 120 BPM, le kit Néon', K['rose'], True,
                               T('⌘N', 13, 700, K['encre'])),
                  carte_depart('console', 'Reprendre un morceau de la DS', 'la carte R4 est branchée : 13 projets',
                               K['cyan'], False, puce('13', K['cyan'], h=24, taille=12)),
                  carte_depart('dossier', 'Ouvrir un fichier', 'un .atelier ou un .sds', None, False,
                               touche('⌘O')),
                  plus='width: 560px; flex: none')
    lignes = ''
    for k, (nom, tempo, ton, quand, ordre) in enumerate(RECENTS):
        lignes += B(f'height: 64px; border-radius: 13px; {"background: " + K["panneau"] + "; " if k == 0 else ""}'
                    f'display: flex; align-items: center; gap: 14px; padding: 0 14px 0 10px; box-sizing: border-box',
                    vignette(ordre), PILE(2, T(nom, 15, 680, K['blanc']),
                                          T(f'{tempo} BPM · {ton}', 12, 500, K['legende'])),
                    RESSORT(), T(quand, 12, 500, K['legende']),
                    icone('lecture', K['vert'] if k == 0 else K['eteint'], 14))
    droite = carte(PILE(6, RANG(8, CAP('Tes morceaux'), RESSORT(), T('les six derniers', 11, 500, K['legende'])),
                        D('height: 2px'), PILE(2, lignes)),
                   'padding: 18px 14px 12px; flex: 1; min-width: 0', K['facade'], 18)
    pied = D('display: flex; align-items: center; gap: 10px; height: 44px; flex: none',
             icone('usb', K['vert'], 15), T('APC mini et MiniLab 3 branchés', 13, 560, K['second']),
             T('l’APC écrit, le MiniLab joue', 13, 500, K['legende']), RESSORT(),
             T('Espace : écouter le morceau choisi', 12, 500, K['legende']))
    return D(f'position: relative; width: {W}px; height: {H}px; overflow: hidden; background: {K["ecran"]}; '
             f'color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; '
             f'-webkit-font-smoothing: antialiased; display: flex; flex-direction: column',
             tete,
             D('flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 24px 96px 12px; '
               'box-sizing: border-box',
               D('display: flex; gap: 72px; flex: 1; min-height: 0; align-items: center', gauche, droite), pied,
               tag='main'))


def choix_export(titre, quoi, duree, tenu=False):
    c = K['rose']
    rond_ = D(f'width: 18px; height: 18px; border-radius: 50%; box-sizing: border-box; flex: none; '
              f'{"border: 5.5px solid " + c + "; background: " + K["encre"] if tenu else "border: 1.5px solid " + K["eteint"]}')
    return B(f'height: 62px; border-radius: 12px; background: {mel(K["panneau"], c, .2) if tenu else K["panneau"]}; '
             f'display: flex; align-items: center; gap: 13px; padding: 0 16px; box-sizing: border-box'
             f'{"; box-shadow: inset 0 0 0 1.5px " + c if tenu else ""}',
             rond_, PILE(2, T(titre, 15, 680, K['blanc']), T(quoi, 12, 500, K['legende'])), RESSORT(),
             T(duree, 13, 620, K['second']), tenu=tenu)


def feuille_export():
    return D(f'width: 560px; border-radius: 18px; background: {K["facade"]}; '
             f'box-shadow: 0 24px 80px rgba(0, 0, 0, .6), inset 0 0 0 1px {K["bord"]}; padding: 20px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; gap: 10px',
             RANG(10, T('Exporter', 20, 720, K['blanc'], 'letter-spacing: -.01em'), RESSORT(),
                  bouton_nu('croix', 'Fermer', K['second'], 30)),
             choix_export('Le morceau entier', 'les six scènes, dans l’ordre', '2 min 19', True),
             choix_export('La boucle', 'les quatre mesures, toutes pistes', '7,7 s'),
             choix_export('Les pistes, une par fichier', 'cinq fichiers, pour un autre logiciel', '5 × 2 min 19'),
             D(f'height: 1px; background: {K["filet"]}; margin: 6px 0'),
             D('display: flex; align-items: center; gap: 10px; height: 30px', T('Fichier', 12, 560, K['legende'],
                                                                              'width: 64px'),
               segments(['WAV 24 bits', 'WAV 16 bits'], 0, None, 30, 12), segments(['48 kHz', '44,1 kHz'], 0, None, 30,
                                                                                    12)),
             D('display: flex; align-items: center; gap: 10px; height: 30px', T('Dans', 12, 560, K['legende'],
                                                                              'width: 64px'),
               icone('dossier', K['second'], 15), T('Musique › TakoTakt › Démo.wav', 13, 560, K['second']), RESSORT(),
               bouton('Changer', None, None, False, 28, taille=12)),
             D('height: 6px'),
             RANG(8, RESSORT(), bouton('Annuler', None, None, False, 40, 'width: 110px'),
                  bouton('Exporter', 'sortir', K['rose'], True, 40, 'width: 150px', taille=14)),
             role='dialog', aria_label='Exporter')


def jouer_export(**b):
    return jouer(voile(feuille_export()), **b)


# --- Les contrôleurs : le duo APC mini + MiniLab 3, chacun seul, et la BCR32 ----------------------

TEINTES_PADS = [c for n, c, q in PADS_LIVE]


def tete_manettes(i):
    return D('display: flex; align-items: center; gap: 18px; height: 40px; flex: none',
             T('Contrôleurs', 22, 740, K['blanc'], 'letter-spacing: -.01em'),
             segments(['Le duo', 'APC mini', 'MiniLab 3', 'BCR32', 'Réglages'], i, None, 34, 13), RESSORT(),
             bouton('Terminé', None, None, False, 34))


def pose(dessin, w, h, dessus=''):
    return D(f'position: relative; width: {f1(w)}px; height: {f1(h)}px; flex: none', dessin, dessus)


def apc_du_duo(u=44, piste=3):
    d, w, h, z = apc_dessin(u, pads_pas(piste, 0, 0), droite=(0,), bas=(piste,), faders=faders_volumes())
    rep = (cadre_zone(z['pads'], COUL[piste]) + repere(1, z['pads'][0] - 5, z['pads'][1] - 5, COUL[piste])
           + cadre_zone(z['droite'], K['vert']) + repere(2, z['droite'][0] + z['droite'][2] + 5, z['droite'][1] - 5,
                                                         K['vert'])
           + cadre_zone(z['bas'], K['rouge'], 4, 7) + repere(3, z['bas'][0] - 5, z['bas'][1] + z['bas'][3] + 4,
                                                           K['rouge'])
           + repere(4, z['shift'][0] + z['shift'][2] + 5, z['shift'][1] + z['shift'][3] + 4, K['blanc'])
           + cadre_zone((z['faders'][0], z['faders'][1], z['general'][0] + z['general'][2] - z['faders'][0],
                         z['faders'][3]), K['ivoire'])
           + repere(5, z['faders'][0] - 5, z['faders'][1] + z['faders'][3] + 5, K['ivoire']))
    return pose(d, w, h, rep), w, h


def minilab_du_duo(e=.8, piste=3):
    c = COUL[piste]
    d, w, h, z = minilab_dessin(e, pads=TEINTES_PADS, molettes=[v / 100 for n, v in MACROS[piste]],
                                faders=[v for n, v in LIVE], ecran=(PISTES[piste], SONS[piste]), touches=(4, 8),
                                c=c)
    rep = (cadre_zone(z['clavier'], c, 4, 8) + repere(1, z['clavier'][0] + 2, z['clavier'][1] + 2, c)
           + cadre_zone(z['pads'], K['rouge'], 5, 9) + repere(2, z['pads'][0] - 5, z['pads'][1] - 5, K['rouge'])
           + cadre_zone(z['molettes'], c, 5, 12) + repere(3, z['molettes'][0] - 5, z['molettes'][1] - 5, c)
           + cadre_zone(z['faders'], K['citron'], 5, 9) + repere(4, z['faders'][0] + z['faders'][2] + 5,
                                                              z['faders'][1] - 5, K['citron'])
           + cadre_zone(z['ecran'], K['blanc'], 5, 9) + repere(5, z['ecran'][0] - 5, z['ecran'][1] - 5, K['blanc'])
           + repere(6, z['boutons'][0] - 2, z['boutons'][1] - 2, K['vert']))
    return pose(d, w, h, rep), w, h


def ensemble_carte(ic1, ic2, titre, texte):
    def rond_(ic):
        return D(f'width: 34px; height: 34px; border-radius: 10px; background: {K["releve"]}; display: flex; '
                 f'align-items: center; justify-content: center; flex: none', icone(ic, K['blanc'], 17))
    return D(f'flex: 1 1 0; min-width: 0; border-radius: 14px; background: {K["panneau"]}; padding: 14px 16px; '
             f'box-sizing: border-box; display: flex; align-items: center; gap: 14px',
             RANG(5, rond_(ic1), T('+', 14, 700, K['legende']), rond_(ic2)),
             PILE(3, T(titre, 14, 700, K['blanc']),
                  T(texte, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'), plus='min-width: 0'))


def carte_duo():
    apc, wa, ha = apc_du_duo()
    mini, wm, hm = minilab_du_duo()
    leg_apc = legende([
        (1, COUL[3], 'Les pads : la grille', 'En Composer, les pas de la piste choisie. En Jouer, les scènes.'),
        (2, K['vert'], 'À droite', 'La page de huit pas. En Jouer : lancer la scène.'),
        (3, K['rouge'], 'En bas', 'Choisir une des huit colonnes.'),
        (4, K['blanc'], 'Shift', 'Tenu : ce qui est écrit sur les boutons, et l’écran le rappelle.'),
        (5, K['ivoire'], 'Les neuf faders', 'Les volumes des huit colonnes, puis le général.'),
    ], 250)
    leg_mini = D('display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 22px',
                 *[legende([x]) for x in [
                     (1, COUL[3], 'Le clavier', 'Joue la piste choisie.'),
                     (2, K['rouge'], 'Les huit pads', 'A : huit effets à tenir. B : les scènes.'),
                     (3, COUL[3], 'Les huit molettes', 'Les huit macros du son.'),
                     (4, K['citron'], 'Les quatre faders', 'Filtre, écho, réverbe, distorsion.'),
                     (5, K['blanc'], 'La molette et l’écran', 'Tourner : un autre son.'),
                     (6, K['vert'], 'Shift + un pad', 'Stop, lecture, ●, tap.'),
                 ]])
    titre = D('display: flex; align-items: flex-end; gap: 24px',
              PILE(6, T('L’APC écrit. Le MiniLab joue.', 34, 760, K['blanc'], 'letter-spacing: -.025em; line-height: 40px'),
                   T('Une seule piste est choisie, la même partout : à l’écran, sur les pads, sous les doigts.', 15,
                     500, K['legende'])),
              RESSORT(),
              D(f'height: 40px; padding: 0 14px 0 12px; border-radius: 12px; background: {K["panneau"]}; '
                f'display: flex; align-items: center; gap: 9px', T('La piste choisie', 12, 560, K['legende']),
                voyant(COUL[3], True, 10), T('Mélodie', 14, 700, K['blanc']), T('Lead chant', 13, 500, K['legende'])))
    dessins = D('display: flex; align-items: flex-start; gap: 0',
                PILE(10, CAP('APC mini'), apc), D('width: 26px; flex: none'),
                D('padding-top: 30px', leg_apc), RESSORT(),
                PILE(10, CAP('MiniLab 3'), mini, D('height: 4px'), D(f'width: {f1(wm)}px', leg_mini)))
    ensemble_ = PILE(10, CAP('Ensemble'),
                     D('display: flex; gap: 12px',
                       ensemble_carte('grille', 'clavier', 'Tenir un pas, jouer une note',
                                      'Le pas prend la note, et sa force.'),
                       ensemble_carte('grille', 'molette', 'Tenir un pas, tourner une molette',
                                      'Le réglage ne vaut que pour ce pas.'),
                       ensemble_carte('grille', 'lien', 'Choisir une piste sur l’un',
                                      'L’autre suit. Détaché, le clavier garde la sienne.')))
    corps = carte(PILE(0, titre, D('height: 30px; flex: none'), dessins, D('flex: 1; min-height: 14px'), ensemble_,
                       plus='height: 100%'), 'padding: 24px 28px 24px; flex: 1; min-height: 0')
    return fenetre(tete_manettes(0) + corps, lieu=None, apc=True, mini=True)


def composer_duo():
    """Composer avec le duo : un pas tenu sur l'APC, une note jouée au clavier."""
    piste, mesure = 3, 0
    tenu = (6, 3)                       # le pas 7, sur F#4 : la note qu'on vient de jouer
    c = COUL[piste]
    lw = 190
    aide = D(f'border-radius: 10px; background: {K["releve"]}; padding: 10px 12px; display: flex; '
             f'flex-direction: column; gap: 7px',
             RANG(7, puce('APC', K['blanc'], True, 18, taille=10), T('tenir un pas', 12, 600, K['blanc'])),
             RANG(7, puce('MiniLab', K['blanc'], True, 18, taille=10), T('une touche : sa note', 12, 600, K['blanc'])),
             RANG(7, puce('MiniLab', K['blanc'], True, 18, taille=10), T('une molette : un verrou', 12, 600, K['blanc'])))
    panneau = D(f'width: 288px; height: {20 + 6 + GH + 6 + 16}px; flex: none; background: {K["panneau"]}; '
                f'border-radius: 12px; padding: 12px 14px; box-sizing: border-box; display: flex; '
                f'flex-direction: column; gap: 2px',
                RANG(8, CAP('Le pas'), RESSORT(), T('F#4', 12, 650, K['blanc']), T('pas 7', 12, 500, K['legende'])),
                D('height: 4px'),
                ligne_reglage('Force', segments(['Doux', 'Moyen', 'Fort'], 2, c, 30, 12, lw)),
                ligne_reglage('Durée', segments(['1', '2', '3', '4', '6', '8'], 1, c, 30, 12, lw)),
                ligne_reglage('Chance', glissiere(1., c, 138), '100' + FINE + '%'),
                D(f'height: 1px; background: {K["filet"]}; margin: 8px 0 6px'),
                CAP('Le motif'), D('height: 4px'),
                ligne_reglage('Longueur', segments(['16', '32', '64'], 2, c, 30, 12, 138), 'pas'),
                RESSORT(), aide)
    ed = editeur(piste, mesure, 8, tenu, apc=(0, 'APC · les pads : pas 1 à 8'), panneau=panneau, tenue=3)
    return fenetre(ensemble(piste, mesure, 8) + ed + dock(piste, mini=True), position='1.3.1', apc=True, mini=True,
                   capture=True)


def jouer_duo():
    return jouer(apc=True, mini=True)


def mini_apc(titre, comment, pads, droite=(), bas=(), u=20):
    d, w, h, z = apc_dessin(u, pads, droite=droite, bas=bas, faders=faders_volumes())
    return PILE(10, d, PILE(3, T(titre, 15, 720, K['blanc']),
                            T(comment, 12.5, 500, K['legende'], f'white-space: normal; line-height: 17px; '
                                                               f'width: {w}px')), plus='flex: none')


def carte_apc():
    """L'onglet APC mini : seule, et ce que fait Shift. C'est aussi l'aide-mémoire que montre Shift tenu."""
    u = 46
    d, w, h, z = apc_dessin(u, pads_pas(3, 0, 0), droite=(0,), bas=(3,), faders=faders_volumes(), shift=True)
    dr = ['Scènes', 'Isoler', 'Couper', 'Garder ●', 'libre', 'Pas', 'Notes', 'Lire, arrêter']
    imprime_d = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL']
    ba = ['Volumes', 'Panos', 'Envois', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +']
    imprime_b = ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►']
    g, ph = round(u * .16), round(u * .6)
    dessus = ''
    for k in range(8):
        y = z['droite'][1] + k * (ph + g)
        dessus += D(f'position: absolute; left: {w + 12}px; top: {y}px; height: {ph}px; display: flex; '
                    f'flex-direction: column; justify-content: center; gap: 0',
                    T(dr[k], 13, 680, K['blanc'] if dr[k] != 'libre' else K['discret'], 'line-height: 15px'),
                    T(imprime_d[k], 9.5, 650, K['legende'], 'letter-spacing: .05em; line-height: 12px'))
        x = z['bas'][0] + k * (u + g)
        dessus += D(f'position: absolute; left: {x - 6}px; top: {h + 10}px; width: {u + 12}px; display: flex; '
                    f'flex-direction: column; align-items: center; gap: 0',
                    T(ba[k], 11.5, 680, K['blanc'], 'line-height: 15px'),
                    T(imprime_b[k], 9.5, 650, K['legende'], 'letter-spacing: .05em; line-height: 12px'))
    gauche = PILE(0, RANG(8, CAP('Shift tenu'), T('ce que devient chaque bouton, sous son nom imprimé', 12, 500,
                                                 K['legende'])),
                  D('height: 16px'), D(f'width: {w + 110}px; height: {h + 44}px', pose(d, w, h, dessus)),
                  plus='flex: none')
    vues = D('display: flex; gap: 22px',
             mini_apc('Scènes', 'Une rangée par scène, une colonne par piste. Un pad : la piste joue, ou non.',
                      pads_scenes(), droite=(2,), bas=(3,)),
             mini_apc('Pas', 'Huit pas de la piste choisie. Un pad : poser ou retirer la note.',
                      pads_pas(4, 0, 0), droite=(0,), bas=(4,)),
             mini_apc('Notes', 'Sans clavier : la gamme sur les pads, une octave par rangée.',
                      pads_notes(3), droite=(), bas=(3,)))
    droite = PILE(0, RANG(8, CAP('Trois vues pour les pads'), T('les deux premières suivent l’écran', 12, 500,
                                                                K['legende'])),
                  D('height: 16px'), vues, D('height: 26px'),
                  CAP('Seule, sans MiniLab'), D('height: 10px'),
                  legende([(1, K['violet'], 'Jouer des notes', 'Shift + NOTE : les pads deviennent un clavier, dans la '
                                                              'gamme du morceau.'),
                           (2, K['citron'], 'Régler le son', 'Shift + DEVICE : les huit faders deviennent les huit '
                                                             'macros. Shift + VOLUME : ils redeviennent les volumes.'),
                           (3, K['vert'], 'Lire, garder', 'Shift + STOP ALL lit et arrête. Shift + REC ARM garde dans '
                                                          'les pas ce qui est joué.')], 620, 10),
                  plus='flex: 1; min-width: 0')
    titre = PILE(6, T('L’APC mini : la grille', 30, 760, K['blanc'], 'letter-spacing: -.02em; line-height: 36px'),
                 T('Sans Shift, on choisit, on écrit, on lance. Avec Shift, on fait ce qui est écrit sur le bouton.',
                   15, 500, K['legende']))
    corps = carte(PILE(22, titre, D('display: flex; gap: 44px; align-items: flex-start', gauche, droite)),
                  'padding: 24px 28px; flex: 1; min-height: 0')
    return fenetre(tete_manettes(1) + corps, lieu=None, apc=True, mini=True)


def rang_pads(titre, noms, teintes, w=58, clair=False):
    b = ''
    for n, t in zip(noms, teintes):
        b += D(f'width: {w}px; display: flex; flex-direction: column; align-items: center; gap: 5px; flex: none',
               D(f'width: {w - 10}px; height: 30px; border-radius: 7px; background: {t}; '
                 f'box-shadow: inset 0 0 0 2px {mel(t, K["nuit"], .28)}'),
               T(n, 11, 620, K['second']))
    return D('display: flex; align-items: flex-start; gap: 14px',
             T(titre, 12, 650, K['legende'], 'width: 92px; padding-top: 8px; flex: none; white-space: normal; '
                                              'line-height: 15px'), D('display: flex', b))


def carte_minilab():
    c = COUL[3]
    d, w, h, z = minilab_dessin(1.08, pads=TEINTES_PADS, molettes=[v / 100 for n, v in MACROS[3]],
                                faders=[v for n, v in LIVE], ecran=('Mélodie', 'Lead chant'), touches=(4, 8), c=c)
    noms_m = [n for n, v in MACROS[3]]
    droite = PILE(0, legende([
        (1, c, 'Le clavier joue la piste choisie',
         'Avec ●, ce qui est joué s’écrit dans les pas. Batterie choisie : huit touches blanches, huit fûts.'),
        (2, K['rouge'], 'Les huit pads : le live',
         'Banque A : huit effets, tant qu’on tient ; plus on appuie, plus c’est fort. Banque B : les huit scènes.'),
        (3, c, 'Les huit molettes : les macros',
         f'{", ".join(noms_m[:4])}… Elles tournent sans fin : aucune valeur ne saute quand on change de piste.'),
        (4, K['citron'], 'Les quatre faders : le live aussi',
         'Filtre, Écho, Réverbe, Distorsion, sur tout le morceau. En bas, ils ne font rien.'),
        (5, K['blanc'], 'La molette et son écran',
         'Tourner : écouter le son suivant dans la boucle. Appuyer : le garder. Avec Shift : changer de piste.'),
        (6, K['vert'], 'Shift + un pad',
         'Ce qui est écrit dessous. Le pad « boucle » passe de Composer à Jouer.'),
    ], 380, 14), plus='flex: 1; min-width: 0; padding-top: 4px')
    titre = PILE(6, T('Le MiniLab 3 : l’instrument', 30, 760, K['blanc'], 'letter-spacing: -.02em; line-height: 36px'),
                 T('Il joue la piste choisie, règle son son, et tient le live : les effets, les scènes.', 15, 500,
                   K['legende']))
    rep = (repere(1, z['clavier'][0] + 14, z['clavier'][1] + 14, c)
           + repere(2, z['pads'][0] - 4, z['pads'][1] - 4, K['rouge'])
           + repere(3, z['molettes'][0] - 4, z['molettes'][1] - 2, c)
           + repere(4, z['faders'][0] + z['faders'][2] + 4, z['faders'][1] - 2, K['citron'])
           + repere(5, z['ecran'][0] - 4, z['ecran'][1] - 2, K['blanc'])
           + repere(6, z['boutons'][0] - 2, z['boutons'][1] - 2, K['vert']))
    gauche = PILE(14, pose(d, w, h, rep),
                  rang_pads('Pads A : huit effets à tenir', [n for n, c, q in PADS_LIVE], TEINTES_PADS, 72),
                  rang_pads('Pads B : les scènes', [x[0] for x in SCENES] + ['—', '—'],
                            [mel(K['panneau'], K['vert'], .75 if k == 2 else .3) if k < 6 else K['releve']
                             for k in range(8)], 72),
                  rang_pads('Shift + un pad', ['Arp', 'Pads A, B', 'Programme', 'Boucle', 'Stop', 'Lecture',
                                               'Garder ●', 'Tap'],
                            [K['releve']] * 3 + [mel(K['panneau'], K['blanc'], .5), K['releve'],
                                                 mel(K['panneau'], K['vert'], .8), mel(K['panneau'], K['rouge'], .8),
                                                 K['releve']], 72),
                  plus='flex: none')
    corps = carte(PILE(20, titre, D('display: flex; gap: 40px; align-items: flex-start', gauche, droite)),
                  'padding: 24px 28px; flex: 1; min-height: 0')
    return fenetre(tete_manettes(2) + corps, lieu=None, apc=True, mini=True)


def carte_bcr():
    noms, valeurs = banc_son(3)
    d, w, h, z = bcr_dessin(1.22, valeurs, noms, COUL[3], choisi=3, page=0, couche=0)
    rep = (repere(1, z['haut'][0] - 8, z['haut'][1] + 8, COUL[3])
           + repere(2, z['bas'][0] - 8, z['bas'][1] + 10, K['rouge'])
           + repere(3, z['pages'][0] + z['pages'][2] + 6, z['pages'][1] + 2, K['citron'])
           + repere(4, z['molettes'][0] - 6, z['molettes'][1] + 16, COUL[3])
           + repere(5, z['droite'][0] + z['droite'][2] + 6, z['droite'][1] + 4, K['blanc']))
    rangs = D(f'position: absolute; left: {-78}px; top: {f1(z["molettes"][1])}px; width: 70px; '
              f'display: flex; flex-direction: column',
              *[D(f'height: {f1(76 * 1.22)}px; display: flex; align-items: center; justify-content: flex-end',
                  T(n, 12, 650, K['second'])) for n in ('Macros', 'Source', 'Filtre', 'Enveloppe')])
    gauche = D(f'padding-left: 82px; flex: none', pose(d, w, h, rep + rangs))
    droite = PILE(0, legende([
        (1, COUL[3], 'En haut : choisir', 'Les huit colonnes : cinq pistes, puis Kick, Caisse, Charley.'),
        (2, K['rouge'], 'Dessous : couper', 'La même colonne, coupée ou rendue.'),
        (3, K['citron'], 'T1 à T4 : quatre pages', 'L’essentiel, la source, les filtres et les enveloppes, le '
                                                    'mouvement.'),
        (4, COUL[3], '32 molettes : le son en entier', 'Quatre rangées de huit, comme à l’écran dans Sculpter. '
                                                        'Les couronnes montrent les valeurs.'),
        (5, K['blanc'], 'Inst, Mixer, Play', 'Le son, le mixage (volume, pano, écho, réverbe des huit colonnes), '
                                             'la lecture.'),
    ], 340, 14),
                  D('height: 22px'),
                  D(f'border-radius: 12px; background: {K["panneau"]}; padding: 14px 16px; display: flex; '
                    f'flex-direction: column; gap: 6px',
                    RANG(8, voyant(K['eteint'], False, 9), T('Pas branchée', 13, 680, K['blanc'])),
                    T('L’app est prête : au branchement, la BCR32 reprend les macros du MiniLab et ouvre tout le son. '
                      'Rien d’autre ne change de place.', 12.5, 500, K['legende'],
                      'white-space: normal; line-height: 17px')),
                  plus='flex: 1; min-width: 0')
    titre = PILE(6, T('La BCR32 : le son en entier', 30, 760, K['blanc'], 'letter-spacing: -.02em; line-height: 36px'),
                 T('Huit macros, c’est le MiniLab. Trente-deux molettes, c’est tout le son, rangée par rangée.',
                   15, 500, K['legende']))
    corps = carte(PILE(22, titre, D('display: flex; gap: 40px; align-items: flex-start', gauche, droite)),
                  'padding: 24px 28px; flex: 1; min-height: 0')
    return fenetre(tete_manettes(3) + corps, lieu=None, apc=True, mini=True)


def bascule(on, c=None):
    c = c or K['vert']
    return B(f'width: 40px; height: 24px; border-radius: 12px; background: {c if on else K["creux"]}; '
             f'position: relative; flex: none',
             D(f'position: absolute; top: 3px; left: {19 if on else 3}px; width: 18px; height: 18px; '
               f'border-radius: 50%; background: {K["blanc"]}'), nom='Utiliser', tenu=on)


def ligne_manette(ic, nom, role, etat, on, options):
    branche = etat is not None
    return D(f'border-radius: 14px; background: {K["panneau"]}; padding: 16px 18px; display: flex; '
             f'align-items: center; gap: 16px',
             D(f'width: 46px; height: 46px; border-radius: 13px; background: {K["releve"]}; display: flex; '
               f'align-items: center; justify-content: center; flex: none',
               icone(ic, K['blanc'] if branche else K['discret'], 22, 1.7)),
             PILE(4, RANG(9, T(nom, 16, 720, K['blanc'] if branche else K['second']),
                          RANG(5, voyant(K['vert'] if branche else K['eteint'], branche, 8),
                               T(etat or 'pas branchée', 12, 560, K['vert'] if branche else K['legende']))),
                  T(role, 13, 500, K['legende']), plus='width: 330px; flex: none'),
             D('display: flex; align-items: center; gap: 18px; flex: 1; min-width: 0', *options), bascule(on))


def option(nom, quoi):
    return PILE(5, T(nom, 11, 600, K['legende']), quoi, plus='flex: none')


def reglages_manettes():
    lignes = PILE(10,
                  ligne_manette('grille', 'APC mini mk2', 'La grille : les pas, les scènes, les volumes.', 'branchée',
                                True, [option('Les pads suivent l’écran', segments(['Oui', 'Non'], 0, None, 28, 12)),
                                       option('Lumière des pads', glissiere(.75, K['blanc'], 120))]),
                  ligne_manette('clavier', 'MiniLab 3', 'L’instrument : le clavier, les macros, et le live.',
                                'branché', True,
                                [option('Le clavier joue', segments(['la piste choisie', 'toujours la Mélodie'], 0,
                                                                     None, 28, 12)),
                                 option('Hors de la gamme', segments(['Libre', 'Ramené'], 0, None, 28, 12))]),
                  ligne_manette('molette', 'BCR32', 'Le son en entier : trente-deux molettes.', None, False,
                                [T('Reconnue toute seule au branchement.', 12.5, 500, K['legende'])]))
    ensemble_ = D(f'border-radius: 14px; background: {K["panneau"]}; padding: 16px 18px; display: flex; '
                  f'align-items: center; gap: 18px',
                  D(f'width: 46px; height: 46px; border-radius: 13px; background: {K["releve"]}; display: flex; '
                    f'align-items: center; justify-content: center; flex: none', icone('lien', K['vert'], 22, 1.7)),
                  PILE(4, T('Ensemble', 16, 720, K['blanc']),
                       T('Quand plusieurs contrôleurs sont branchés.', 13, 500, K['legende']),
                       plus='width: 330px; flex: none'),
                  segments(['Liés', 'Indépendants'], 0, K['vert'], 34, 13),
                  T('Liés : une piste choisie pour tous. Indépendants : chacun garde la sienne, le clavier peut jouer '
                    'la basse pendant que l’APC écrit la batterie.', 12.5, 500, K['legende'],
                    'white-space: normal; line-height: 17px; flex: 1; min-width: 0'))
    sans = D('display: flex; gap: 12px',
             *[D(f'flex: 1 1 0; border-radius: 14px; box-shadow: inset 0 0 0 1px {K["filet"]}; padding: 14px 16px; '
                 f'display: flex; flex-direction: column; gap: 5px',
                 T(t, 14, 700, K['blanc']), T(x, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'))
               for t, x in (('Sans contrôleur', 'Tout se fait à la souris et au clavier du Mac. Rien ne manque.'),
                            ('Un seul', 'Il garde son rôle. Le reste se fait à l’écran.'),
                            ('Les deux', 'Chacun garde son rôle, et trois gestes s’ajoutent.'),
                            ('Un autre appareil MIDI', 'Clic droit sur un réglage, puis « Apprendre ».'))])
    titre = PILE(6, T('Ce qui est branché', 30, 760, K['blanc'], 'letter-spacing: -.02em; line-height: 36px'),
                 T('Un contrôleur garde toujours le même rôle, qu’il soit seul ou non. Brancher, débrancher : rien '
                   'ne change de place.', 15, 500, K['legende']))
    corps = carte(PILE(18, titre, sans, lignes, ensemble_),
                  'padding: 24px 28px; flex: 1; min-height: 0')
    return fenetre(tete_manettes(4) + corps, lieu=None, apc=True, mini=True)


# --- Le mode complet : Composer en détail, Sculpter, Mixer ----------------------------------------

def composer_complet():
    """Composer, en complet : la boucle entière dans un rouleau de notes, ses voies, tout le pas, tout le motif."""
    piste, c = 3, COUL[3]
    RW, RH, DEMI, BAS = GW, 296, 24, 54            # le rouleau : 64 pas, 24 demi-tons depuis F#3
    hr, pw = RH / DEMI, GW / 64
    gamme = {11, 1, 3, 4, 6, 8, 10}                 # B majeur, en classes de hauteur
    tons = [{11, 3, 6, 10}, {11, 2, 6, 9}, {2, 6, 9}]
    lecture = 8

    def y_note(n):
        return (BAS + DEMI - 1 - n) * hr
    b = ''
    for k in range(DEMI):
        n = BAS + DEMI - 1 - k
        b += rec(0, k * hr, RW, hr - .8, mel(K['ecran'], K['panneau'], .8) if n % 12 in gamme else K['ecran'])
        if n % 12 == 11:
            b += ligne(0, (k + 1) * hr - .4, RW, (k + 1) * hr - .4, K['bord'])
    # sous chaque accord, ses notes : là où la mélodie tombera juste
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        for k in range(DEMI):
            if (BAS + DEMI - 1 - k) % 12 in tons[i]:
                b += rec(t0 * 4 * pw, k * hr, dur * 4 * pw, hr - .8, K['rose'], 0, .1)
    for p in range(0, 65):
        if p % 4 == 0:
            b += ligne(p * pw, 0, p * pw, RH, K['bord'] if p % 16 == 0 else K['filet'], 1.2 if p % 16 == 0 else 1)
    # derrière : la basse et les accords, pour écrire contre eux
    racines = [47, 47, 50]
    ecarts = [{0: 0, 1: 4, 2: 6, 3: 7, 4: 11, 5: 12}, {0: 0, 1: 3, 2: 6, 3: 7, 4: 10, 5: 12},
              {0: 0, 1: 4, 2: 6, 3: 7, 4: 7, 5: 12}]
    for (p, d, n, f) in BASSE:
        i = accord_au_pas(p)
        note = racines[i] + ecarts[i][d]
        while note < BAS:
            note += 12
        b += rec(p * pw + 1, y_note(note) + 1.5, n * pw - 2, hr - 3.6, COUL[1], 2, .34)
    for (p, n, f) in ACC_PAS:
        i = accord_au_pas(p)
        for t in sorted(tons[i]):
            note = 60 + t if 60 + t <= BAS + DEMI - 1 else 48 + t
            b += rec(p * pw + 1, y_note(note) + 2.5, n * pw - 2, hr - 5.6, COUL[0], 1.5, .26)
    # la mélodie
    demi = [0, 2, 4, 5, 7, 9, 11, 12]
    choisies = {8, 12, 14}
    for (p, r, d, f) in MELODIE:
        note = 59 + demi[r]
        on = p in choisies
        b += rec(p * pw + 1, y_note(note) + .8, d * pw - 2, hr - 2.4, c, 3, 1 if f >= 1 else .7,
                 K['blanc'] if on else None, 1.6)
        b += rec(p * pw + 3, y_note(note) + hr / 2 - 1, max(2, d * pw - 9), 1.6, K['nuit'], 1, .28)
    b += (f'<rect x="{f1(7.6 * pw)}" y="{f1(y_note(70) - 5)}" width="{f1(8.8 * pw)}" height="{f1(4 * hr + 10)}" rx="5" '
          f'fill="{K["blanc"]}" fill-opacity=".05" stroke="{K["blanc"]}" stroke-opacity=".7" stroke-dasharray="4 4"></rect>')
    b += ligne(lecture * pw, 0, lecture * pw, RH, K['vert'], 2)
    rouleau = D(f'width: {RW}px; height: {RH}px; border-radius: 8px; overflow: hidden; flex: none', svg(RW, RH, b))
    # le clavier, à gauche
    kb = ''
    for k in range(DEMI):
        n = BAS + DEMI - 1 - k
        noire = n % 12 in (1, 3, 6, 8, 10)
        kb += rec(30 if not noire else 30, k * hr + .4, 42 if not noire else 26, hr - .8,
                  K['nuit'] if noire else K['ivoire'], 2)
        if n % 12 == 11:
            kb += mot(24, k * hr + hr - 2.5, f'B{n // 12 - 1}', K['second'], 10, 650, 'end')
        elif n % 12 == 6:
            kb += mot(24, k * hr + hr - 2.5, 'F#', K['discret'], 9.5, 500, 'end')
    clavier_ = D(f'width: 72px; height: {RH}px; flex: none', svg(72, RH, kb))
    # au-dessus : les accords, sur les quatre mesures
    acc = ''
    for i, (nom, deg, t0, dur, notes) in enumerate(ACCORDS):
        acc += D(f'position: absolute; left: {f1(t0 * 4 * pw)}px; width: {f1(dur * 4 * pw - 3)}px; top: 0; height: 20px; '
                 f'border-radius: 6px; background: {mel(K["facade"], K["rose"], .22)}; display: flex; '
                 f'align-items: center; gap: 7px; padding: 0 9px; box-sizing: border-box',
                 T(nom, 12, 700, mel(K['rose'], K['blanc'], .5)), T(notes, 11, 500, mel(K['rose'], K['blanc'], .2)))
    sur = D(f'position: relative; width: {RW}px; height: 20px', acc)

    # les voies : la force de chaque note, puis ce que les pas verrouillent
    def voie_r(nom, dessin, teinte, cadenas=False, valeur=''):
        etiq = D('width: 72px; height: 26px; flex: none; display: flex; flex-direction: column; align-items: flex-end; '
                 'justify-content: center; gap: 0',
                 RANG(4, icone('cadenas', teinte, 10) if cadenas else '', T(nom, 11, 650, teinte if cadenas else K['second'])),
                 T(valeur, 10, 550, K['legende']) if valeur else '')
        return D('display: flex; gap: 6px', etiq,
                 D(f'width: {RW}px; height: 26px; border-radius: 6px; overflow: hidden; background: {K["ecran"]}; '
                   f'flex: none', svg(RW, 26, dessin)))
    vf = ''
    for (p, r, d, f) in MELODIE:
        hh = 22 * (1 if f >= 1 else .72)
        vf += rec(p * pw + 1, 26 - hh, max(3, pw - 3), hh, c, 1.5, 1 if p not in choisies else 1)
        vf += rec(p * pw + 1, 26 - hh, d * pw - 2, 2, c, 1, .5)
    vc = ''
    for p in range(64):
        v = (.28 + .5 * (p - 32) / 31) if p >= 32 else .28
        v += .06 * math.sin(p * 1.3) if p >= 32 else 0
        vc += rec(p * pw + .5, 26 - 24 * v, pw - 1, 24 * v, K['citron'], 1, .85 if p >= 32 else .22)
    voies = PILE(4, voie_r('Force', vf, c, False, '1 à 127'), voie_r('Coupure', vc, K['citron'], True, '1,9 kHz'))
    reperes = ''
    for t in range(16):
        nom = f'{t // 4 + 1}' if t % 4 == 0 else f'{t // 4 + 1}.{t % 4 + 1}'
        reperes += D(f'position: absolute; left: {f1(t * 4 * pw + 3)}px; top: 0; height: 16px; display: flex; '
                     f'align-items: center', T(nom, 11, 700 if t % 4 == 0 else 500,
                                               K['second'] if t % 4 == 0 else K['discret']))
    numeros_ = D(f'position: relative; width: {RW}px; height: 16px', reperes)
    lw = 190

    def lr(nom, quoi, valeur=''):
        return D('display: flex; align-items: center; gap: 10px; height: 26px',
                 T(nom, 12, 560, K['legende'], 'width: 64px; flex: none'), quoi, RESSORT(),
                 T(valeur, 12, 620, K['texte']) if valeur else '')
    filet = D(f'height: 1px; background: {K["filet"]}; margin: 6px 0 5px')
    hp = 20 + 6 + RH + 4 + 26 + 4 + 26 + 6 + 16
    panneau = D(f'width: 288px; height: {hp}px; flex: none; background: {K["panneau"]}; border-radius: 12px; '
                f'padding: 10px 14px; box-sizing: border-box; display: flex; flex-direction: column; gap: 0',
                RANG(8, CAP('Trois pas'), RESSORT(), T('A#4, G#4, F#4', 12, 650, K['blanc'])),
                D('height: 3px'),
                lr('Force', glissiere(.79, c, 138), '100'),
                lr('Durée', segments(['1', '2', '3', '4', '6', '8'], 1, c, 26, 12, lw)),
                lr('Chance', glissiere(1., c, 138), '100' + FINE + '%'),
                lr('Répéter', segments(['×1', '×2', '×3', '×4'], 0, c, 26, 12, lw)),
                lr('Élan', glissiere(.6, c, 138, centre=.5), '+20' + FINE + '%'),
                lr('Décalage', glissiere(.44, c, 138, centre=.5), '−6' + FINE + 'ms'),
                filet,
                RANG(8, CAP('Leurs verrous', K['citron']), RESSORT(),
                     bouton('Verrouiller', 'cadenas', None, False, 22, taille=11)),
                D('height: 2px'),
                lr('Coupure', glissiere(.42, K['citron'], 138), '1,9' + FINE + 'kHz'),
                lr('Écho', glissiere(.62, K['citron'], 138), '62' + FINE + '%'),
                filet,
                CAP('Le motif'), D('height: 2px'),
                lr('Longueur', segments(['16', '32', '64'], 2, c, 26, 12, 138), 'pas'),
                lr('Un pas', segments(['1/8', '1/8 T', '1/16', '1/32'], 2, c, 26, 11, lw)),
                lr('Swing', glissiere(.04, c, 138), '51' + FINE + '%'),
                lr('Humain', glissiere(.12, c, 138), '12' + FINE + '%'))
    corps = D('display: flex; align-items: flex-start',
              D('display: flex; flex-direction: column; gap: 0; flex: none',
                D('display: flex; gap: 6px; margin-bottom: 6px', D('width: 72px; flex: none'), sur),
                D('display: flex; gap: 6px; margin-bottom: 4px', clavier_, rouleau),
                voies,
                D('display: flex; gap: 6px; margin-top: 6px', D('width: 72px; flex: none'), numeros_)),
              D('width: 18px; flex: none'), panneau)

    def outil(ic, nom, on=False):
        return B(f'width: 30px; height: 26px; border-radius: 7px; display: flex; align-items: center; '
                 f'justify-content: center; {"background: " + mel(K["panneau"], c, .34) + "; color: " + K["blanc"] if on else "color: " + K["legende"]}',
                 icone(ic, 'currentColor', 14), nom=nom, tenu=on)
    outils = D(f'display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: {K["ecran"]}; flex: none',
               outil('main', 'Choisir', True), outil('crayon', 'Écrire'), outil('corbeille', 'Effacer'))
    tete = D('display: flex; align-items: center; gap: 12px; height: 34px',
             tuile_piste(piste), T(PISTES[piste], 19, 720, K['blanc'], 'letter-spacing: -.01em'),
             puce(SONS[piste], c, h=24, taille=12), RESSORT(), outils,
             RANG(7, T('Voir', 12, 560, K['legende']), segments(['1', '2', '4 mes.'], 2, c, 30, 12)),
             RANG(7, T('Derrière', 12, 560, K['legende']),
                  puce('Accords', COUL[0], h=24, taille=11), puce('Basse', COUL[1], h=24, taille=11)),
             RANG(7, T('Notes', 12, 560, K['legende']), segments(['La gamme', 'Toutes'], 1, c, 30, 12)),
             RANG(6, bouton('Idées', 'de', None, False, 30, taille=12), bouton('', 'copier', None, False, 30,
                                                                            nom='Doubler')))
    ed = carte(PILE(10, tete, corps), 'padding: 14px 16px 12px; flex: 1; min-height: 0; display: flex; '
                                      'flex-direction: column')
    return fenetre(ensemble(piste, 0, lecture, hv=22, ha=36, mesures=4) + ed + dock(piste), position='1.3.1',
                   complet=True,
                   apc=True, mini=True)


# ---- Jouer, en complet : le déroulé du morceau, les huit fûts, la scène choisie ----

TEINTES_FUTS = [K['kick'], K['caisse'], K['charley'], '#3E8FA0', '#7FDDE3', '#2A7D8C', '#5BBAC4', '#8FD3D9']
SCENES13 = [(1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0), (1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 0),
            (1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1), (1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 0),
            (1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1), (1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)]
NOMS13 = PISTES + FUTS
COUL13 = COUL[:5] + TEINTES_FUTS
VOL13 = VOLUMES[:5] + [-3., -6.5, -9., -12., -8., -14., -16., -20.]
NIV13 = NIVEAUX[:5] + [.66, .5, .38, .2, .42, .0, .3, .0]


def deroule(w, scene=2, avance=3 / 16):
    """Le morceau d'un bout à l'autre : ses scènes à leur longueur, et où on en est."""
    total = sum(m for n, m, j in SCENES)
    b, x = '', 0.
    for k, (nom, mes, joue) in enumerate(SCENES):
        ww = w * mes / total
        ici = k == scene
        secondes = sum(m for n, m, j in SCENES[:k]) * 4 * 60 / 124
        mini_ = ''.join(D(f'flex: 1; height: 3px; border-radius: 1.5px; '
                          f'background: {COUL[i] if joue[i] else K["releve"]}') for i in range(5))
        b += B(f'position: absolute; left: {f1(x)}px; width: {f1(ww - 4)}px; top: 0; height: 48px; border-radius: 9px; '
               f'background: {mel(K["panneau"], K["vert"], .28) if ici else K["panneau"]}; display: flex; '
               f'flex-direction: column; justify-content: space-between; padding: 7px 10px 8px; box-sizing: border-box',
               RANG(6, T(nom, 12.5, 700, K['blanc']), RESSORT(),
                    T(f'{int(secondes // 60)}:{int(secondes % 60):02d}', 10.5, 550, K['legende'])),
               D('display: flex; gap: 3px', mini_), tenu=ici)
        if ici:
            b += D(f'position: absolute; left: {f1(x + (ww - 4) * avance)}px; top: -3px; width: 2px; height: 54px; '
                   f'border-radius: 1px; background: {K["vert"]}')
        x += ww
    return D(f'position: relative; width: {w}px; height: 48px; flex: none', b)


def jouer_complet():
    cw, ce, sw = 62, 6, 208
    mw = 13 * cw + 12 * ce
    tetes = ''
    for i in range(13):
        tetes += B(f'width: {cw}px; height: 38px; border-radius: 8px; display: flex; flex-direction: column; '
                   f'justify-content: center; align-items: flex-start; gap: 2px; padding: 0 5px; box-sizing: border-box; '
                   f'flex: none{"; margin-left: 8px" if i == 5 else ""}',
                   RANG(4, voyant(COUL13[i], True, 7), T(NOMS13[i], 11, 680, K['blanc'])),
                   T((SONS + MODELES)[i], 9.5, 500, K['legende'], 'padding-left: 11px; max-width: 48px; overflow: hidden; '
                                                                 'text-overflow: ellipsis'))
    rangs = ''
    for k in range(8):
        if k < 6:
            nom, mes, _ = SCENES[k]
            ici = k == 2
            pads = ''.join(pad(cw, 38, COUL13[i] if SCENES13[k][i] else None, 1. if ici else .5, r=8,
                               plus='margin-left: 8px' if i == 5 else '') for i in range(13))
            bande = D(f'position: absolute; left: -6px; right: -6px; top: -4px; bottom: -4px; border-radius: 12px; '
                      f'background: {mel(K["facade"], K["vert"], .13)}') if ici else ''
            etat = 'joue' if ici else 'ensuite' if k == 3 else ''
            rangs += D('position: relative; display: flex; gap: 14px; align-items: center', bande,
                       D(f'position: relative; display: flex; gap: {ce}px', pads),
                       D('position: relative', lance_etroit(k, nom, mes, etat, sw - 8)))
        else:
            pads = ''.join(D(f'width: {cw}px; height: 38px; border-radius: 8px; background: {K["ecran"]}; opacity: .55; '
                             f'flex: none{"; margin-left: 8px" if i == 5 else ""}') for i in range(13))
            rangs += D('display: flex; gap: 14px; align-items: center', D(f'display: flex; gap: {ce}px', pads),
                       lance_etroit(k, '', 0, 'vide', sw - 8))
    bas = ''
    for i in range(13):
        c = COUL13[i]
        muet = NIV13[i] == 0
        bas += PILE(5, D('display: flex; justify-content: center; gap: 3px',
                         bouton_nu('son' if not muet else 'coupe', 'Couper ' + NOMS13[i],
                                   K['rouge'] if muet else K['second'], 22, 13),
                         bouton_nu('casque', 'Isoler ' + NOMS13[i], K['second'], 22, 13)),
                    RANG(5, fader(VOL13[i], c, 150, 30, NIV13[i], muet), niveaux(134, NIV13[i], w=4),
                         plus='justify-content: center'),
                    D('display: flex; justify-content: center', T(nb(VOL13[i], 1), 11.5, 650,
                                                                   K['discret'] if muet else K['texte'])),
                    plus=f'width: {cw}px; flex: none{"; margin-left: 8px" if i == 5 else ""}')
    general = PILE(5, D('height: 22px; display: flex; align-items: center; justify-content: center',
                        T('Général', 12, 680, K['blanc'])),
                   RANG(6, fader(0., K['ivoire'], 150, 34), niveaux(134, .74, w=4, crete=.9),
                        niveaux(134, .7, w=4, crete=.86), plus='justify-content: center'),
                   D('display: flex; justify-content: center; gap: 6px; align-items: baseline',
                     T('0,0', 11.5, 650), T('crête −0,8 dB', 10.5, 500, K['legende'])),
                   plus=f'width: {sw - 8}px; flex: none')
    gauche = carte(PILE(0,
                        RANG(10, CAP('Le déroulé'), T('6 scènes · 72 mesures · 2 min 19', 11, 500, K['legende']),
                             RESSORT(), T('glisser une scène pour la déplacer', 11, 500, K['legende'])),
                        D('height: 8px'), deroule(1100), D('height: 14px'),
                        D('display: flex; gap: 14px; align-items: flex-end',
                          D(f'display: flex; gap: {ce}px', tetes),
                          D(f'width: {sw - 8}px; display: flex; align-items: center; gap: 8px; height: 38px',
                            CAP('Les scènes'), RESSORT(), T('6 sur 8', 11, 500, K['legende']))),
                        D('height: 6px'), PILE(6, rangs), D('flex: 1; min-height: 10px'),
                        D('display: flex; align-items: center; gap: 12px; height: 30px', CAP('Les faders'),
                          segments(['Volumes', 'Panos', 'Écho', 'Réverbe', 'Macros'], 0, None, 30, 12),
                          T('treize colonnes : les cinq pistes, puis les huit fûts', 11, 500, K['legende'])),
                        D('height: 8px'),
                        D('display: flex; gap: 14px; align-items: flex-end', D(f'display: flex; gap: {ce}px', bas),
                          general), plus='height: 100%'),
                   'padding: 14px 16px 12px; flex: none; width: 1132px; height: 100%')
    moment = carte(PILE(0, RANG(8, CAP('En ce moment'), RESSORT(), T('mesure 3 sur 16', 11, 500, K['legende'])),
                        D('height: 6px'),
                        T('Refrain', 26, 740, K['blanc'], 'letter-spacing: -.02em; line-height: 30px'),
                        D('height: 8px'),
                        D(f'height: 5px; border-radius: 3px; background: {K["releve"]}',
                          D(f'width: 18.75%; height: 5px; border-radius: 3px; background: {K["vert"]}')),
                        D('height: 10px'),
                        bouton('Suivante : Pont', 'fleche', K['blanc'], True, 40, 'width: 100%', taille=14)),
                   'padding: 14px 16px', K['facade'])
    c = K['citron']

    def lr(nom, quoi):
        return D('display: flex; align-items: center; gap: 10px; height: 30px',
                 T(nom, 12, 560, K['legende'], 'width: 58px; flex: none'), quoi)
    scene_ = carte(PILE(2, RANG(8, CAP('La scène choisie'), RESSORT(), T('4', 11, 650, K['legende'])),
                        D('height: 4px'),
                        lr('Nom', D(f'flex: 1; height: 28px; border-radius: 8px; background: {K["ecran"]}; display: flex; '
                                    f'align-items: center; padding: 0 10px; box-shadow: inset 0 0 0 1px {K["filet"]}',
                                    T('Pont', 13, 650, K['blanc']))),
                        lr('Mesures', RANG(4, bouton('', 'moins', None, False, 28, nom='Une mesure de moins'),
                                           D('width: 44px; display: flex; justify-content: center', T('8', 14, 700)),
                                           bouton('', 'plus', None, False, 28, nom='Une mesure de plus'))),
                        lr('Elle part', segments(['mesure', '4 mes.', 'fin'], 0, None, 28, 11, 174)),
                        D('height: 6px'),
                        RANG(6, bouton('Garder ici', 'entrer', None, False, 30, 'flex: 1', taille=12),
                             bouton('', 'copier', None, False, 30, nom='Dupliquer la scène'),
                             bouton('', 'corbeille', None, False, 30, nom='Retirer la scène'))),
                   'padding: 14px 16px', K['facade'])
    droite = PILE(12, moment, scene_, effets_live(True, 96), plus='flex: 1; min-width: 0')
    return fenetre(D('display: flex; gap: 12px; flex: 1; min-height: 0', gauche, droite), lieu=1, complet=True,
                   position='3.1.2', apc=True, mini=True)


def lance_etroit(k, nom, mes, etat, w):
    """Le bouton d'une scène, en plus étroit (le mode complet montre treize colonnes)."""
    if etat == 'vide':
        return B(f'width: {w}px; height: 38px; border-radius: 9px; box-shadow: inset 0 0 0 1px {K["filet"]}; '
                 f'display: flex; align-items: center; gap: 8px; padding: 0 10px; box-sizing: border-box; '
                 f'color: {K["discret"]}', icone('plus', 'currentColor', 13), T('Scène', 12, 560, K['discret']))
    joue, suit = etat == 'joue', etat == 'ensuite'
    fond = mel(K['panneau'], K['vert'], .3) if joue else K['panneau']
    cadre = f'box-shadow: inset 0 0 0 1.5px {K["citron"]}; ' if suit else ''
    rond_ = D(f'width: 20px; height: 20px; border-radius: 50%; background: {K["vert"] if joue else K["releve"]}; '
              f'color: {K["encre"] if joue else K["second"]}; display: flex; align-items: center; '
              f'justify-content: center; flex: none', icone('lecture', 'currentColor', 10))
    return B(f'position: relative; width: {w}px; height: 38px; border-radius: 9px; background: {fond}; {cadre}'
             f'display: flex; align-items: center; gap: 7px; padding: 0 10px 0 7px; box-sizing: border-box',
             rond_, T(str(k + 1), 10.5, 650, K['legende']), T(nom, 13, 680, K['blanc']), RESSORT(),
             T('ensuite', 10.5, 650, K['citron']) if suit else '',
             T(f'{mes} mes.', 11, 550, K['second'] if joue else K['legende']))


def cellule(nom, val, unite='', v=None, c=None, centre=None, mod=None, w=132, eteint=False, tenu=False):
    """Un réglage du mode complet : son nom, sa valeur dans son unité, sa jauge."""
    jauge = ''
    if v is not None:
        a, z = (0, v) if centre is None else (min(centre, v), max(centre, v))
        jauge = D(f'position: relative; height: 9px',
                  D(f'position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 2px; '
                    f'background: {K["creux"]}'),
                  D(f'position: absolute; left: {f1(a * 100)}%; width: {f1((z - a) * 100)}%; bottom: 0; height: 3px; '
                    f'border-radius: 2px; background: {K["eteint"] if eteint else c}'),
                  D(f'position: absolute; left: calc({f1(v * 100)}% - 1px); bottom: -1px; width: 2px; height: 7px; '
                    f'border-radius: 1px; background: {K["blanc"]}'),
                  (D(f'position: absolute; left: {f1(mod[0] * 100)}%; width: {f1((mod[1] - mod[0]) * 100)}%; '
                     f'bottom: 6px; height: 2px; border-radius: 1px; background: {K["citron"]}') if mod else ''))
    u = T(unite, 11, 500, K['legende'], 'margin-left: 3px') if unite else ''
    cadre = f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {K["blanc"]}; ' if tenu else ''
    return B(f'width: {w}px; flex: none; display: flex; flex-direction: column; gap: 3px; padding: 9px 11px 10px; '
             f'box-sizing: border-box; border-radius: 9px; {cadre}',
             T(nom, 11, 520, K['legende'], 'line-height: 14px'),
             D('display: flex; align-items: baseline; height: 20px',
               T(val, 15, 640, K['discret'] if eteint else K['texte']), u), jauge, nom=nom)


# ---- Sculpter : les écrans. Chacun dessine ce que règle sa rangée ; leurs lois sont schématiques. ----

EW, EH = 264, 104            # l'écran d'une rangée


def ecran(w, h, dedans, par_dessus=''):
    return D(f'position: relative; width: {w}px; height: {h}px; border-radius: 10px; background: {K["ecran"]}; '
             f'flex: none; overflow: hidden; box-shadow: inset 0 0 0 1px {K["filet"]}', svg(w, h, dedans), par_dessus)


def trame(w, h, n=4):
    b = ligne(8, h / 2, w - 8, h / 2, K['filet'])
    for k in range(1, n):
        b += ligne(w * k / n, 8, w * k / n, h - 8, K['filet'], 1, '2 5')
    return b


def courbe(f, w, h, n=160, mx=10, my=13):
    return [(mx + (w - 2 * mx) * i / (n - 1), h / 2 - (h / 2 - my) * f(i / (n - 1))) for i in range(n)]


ONDES = {
    'sinus': lambda t: math.sin(2 * math.pi * t),
    'tri': lambda t: 2 * abs(2 * ((t + .25) % 1) - 1) - 1,
    'scie': lambda t: 2 * ((t + .5) % 1) - 1,
    'carre': lambda t: .92 if (t % 1) < .5 else -.92,
    'mix': lambda t: (.62 * math.sin(2 * math.pi * t) + .3 * math.sin(4 * math.pi * t + .6)
                      + .16 * math.sin(6 * math.pi * t + 1.1)),
}


def e_onde(c, sorte='sinus', cycles=2, copies=0, w=EW, h=EH):
    f = ONDES[sorte]
    b = trame(w, h)
    for k in range(copies):
        d = (k // 2 + 1) * .03 * (1 if k % 2 else -1)
        b += trait(courbe(lambda t: f(cycles * t + d), w, h), c, 1.3, .3)
    pts = courbe(lambda t: f(cycles * t), w, h)
    return ecran(w, h, b + aire(pts, h / 2, c, .14) + trait(pts, c, 2.2))


def e_table(c, pos=.38, w=EW, h=EH):
    """Une table d'ondes : ses ondes l'une derrière l'autre, celle qu'on entend en clair."""
    b, n = '', 10
    ici = round(pos * (n - 1))
    for k in reversed(range(n)):
        m = k / (n - 1)
        x0, y0 = 14 + k * 5.5, h - 15 - k * 6.2
        pts = [(x0 + (w - 78) * i / 79, y0 - 15 * (math.sin(2 * math.pi * i / 79) * (1 - .5 * m)
                                                    + m * .7 * math.sin(6 * math.pi * i / 79 + m * 2)
                                                    + m * .3 * math.sin(10 * math.pi * i / 79))) for i in range(80)]
        b += trait(pts, K['blanc'] if k == ici else c, 2 if k == ici else 1.1, None if k == ici else .38)
    return ecran(w, h, b)


def e_harmo(c, w=EW, h=EH, n=30):
    b = ''
    for k in range(1, n + 1):
        a = min(1., (1 / k ** .75) * (.55 + .45 * abs(math.sin(k * 1.73))) * 1.25)
        x = 12 + (k - 1) * (w - 24) / n
        b += rec(x, h - 12 - a * (h - 26), (w - 24) / n - 2.2, a * (h - 26), c, 1.4, 1 if k < 9 else .6)
    return ecran(w, h, b)


def e_macros(c, vals, w=EW, h=EH):
    b, pw = '', (w - 28) / 8
    for k, v in enumerate(vals):
        x = 14 + k * pw
        b += rec(x + 3, 12, pw - 6, h - 24, c, 3, .12) + rec(x + 3, h - 12 - v * (h - 24), pw - 6, v * (h - 24), c, 3)
    return ecran(w, h, b)


def _u(f):
    """La place d'une fréquence sur un axe de 20 Hz à 20 kHz, de 0 à 1."""
    return math.log(f / 20) / math.log(1000)


def spectre(w, h, c, n=44, graine=1., o=.2, bas=8):
    b = ''
    for k in range(n):
        u = (k + .5) / n
        a = max(.04, (1 - u) ** 1.2 * (.5 + .5 * abs(math.sin(k * 2.39 * graine + graine))))
        b += rec(10 + k * (w - 20) / n, h - bas - a * (h - bas - 14), (w - 20) / n - 1.6, a * (h - bas - 14), c, 1, o)
    return b


def e_filtre(c, fc=3300., q=1.3, formant=None, w=EW, h=EH, no=1, graduations=True):
    """La réponse d'un filtre passe-bas (ou d'un formant), sur le spectre du son."""
    def y(db):
        return 10 + (18 - max(-42, min(18, db))) / 60 * (h - 20)

    def x(u):
        return 10 + (w - 20) * u
    b = spectre(w, h, c)
    if graduations:
        for f, t in ((100, '100'), (1000, '1k'), (10000, '10k')):
            b += ligne(x(_u(f)), 8, x(_u(f)), h - 8, K['filet'], 1, '2 5') + mot(x(_u(f)) + 3, h - 6, t, K['discret'], 9)
    pts = []
    for i in range(140):
        u = i / 139
        f = 20 * 1000 ** u
        if formant:
            db = -30 + sum(g * math.exp(-((u - _u(ff)) / .045) ** 2) for ff, g in formant)
        else:
            r = f / fc
            db = -20 * math.log10(math.sqrt((1 - r * r) ** 2 + (r / q) ** 2))
        pts.append((x(u), y(db)))
    b += aire(pts, h - 8, c, .13) + trait(pts, c, 2.2)
    if formant:
        px, py = x(_u(formant[0][0])), y(-30 + formant[0][1])
    else:
        px, py = x(_u(fc)), y(20 * math.log10(q))
    b += rond(px, py, 8, K['blanc'], K['nuit'], 1.5) + mot(px, py + 3.4, str(no), K['nuit'], 9.5, 800, 'middle')
    return ecran(w, h, b)


def e_env(c, a=.1, d=.2, s=.72, r=.22, w=EW, h=EH, pointille=False):
    x0, x1, yb, yt = 12, w - 12, h - 14, 14
    ww = x1 - x0
    pts = [(x0, yb), (x0 + a * ww, yt), (x0 + (a + d) * ww, yt + (1 - s) * (yb - yt)),
           (x0 + .72 * ww, yt + (1 - s) * (yb - yt)), (min(x1, x0 + (.72 + r) * ww), yb)]
    b = ligne(x0, yb, x1, yb, K['filet'])
    b += aire(pts, yb, c, .15) + trait(pts, c, 2.2, plus=' stroke-dasharray="5 4"' if pointille else '')
    b += ''.join(rond(px, py, 3.6, K['blanc']) for px, py in pts[1:4])
    for (px, t) in ((pts[1][0], 'A'), (pts[2][0], 'D'), ((pts[2][0] + pts[3][0]) / 2, 'M'), (pts[4][0] - 8, 'R')):
        b += mot(px, h - 4, t, K['discret'], 9, 650, 'middle')
    return ecran(w, h, b)


DESSIN_LFO = [.9, .9, .1, .1, .6, .6, .6, .2, 1., 1., .4, .4, 0., 0., .7, .7]
HASARD_LFO = [.3, .82, .12, .6, .95, .4, .05, .7, .55, .2, .88, .35]


def e_lfo(forme='sinus', cycles=2, w=EW, h=EH, phase=0.):
    b = trame(w, h)
    if forme in ONDES:
        pts = courbe(lambda t: ONDES[forme](cycles * t + phase), w, h)
    else:
        vals = DESSIN_LFO if forme == 'dessin' else HASARD_LFO
        pts = []
        for k, v in enumerate(vals):
            xa, xb = 10 + (w - 20) * k / len(vals), 10 + (w - 20) * (k + 1) / len(vals)
            yy = h - 14 - v * (h - 28)
            pts += [(xa, yy), (xb, yy)]
    b += trait(pts, K['citron'], 2.2)
    xi = 10 + (w - 20) * .36
    return ecran(w, h, b + ligne(xi, 8, xi, h - 8, K['blanc'], 1.2, None, .6))


def mini_fx(sorte, c, w=140, h=30):
    """Le petit dessin d'un effet, dans la chaîne."""
    b = ''
    if sorte in ('Saturation', 'Distorsion', 'Pli', 'Bits'):
        pts = [(6 + (w - 12) * i / 49, h / 2 - (h / 2 - 4) * math.tanh(2.8 * (i / 49 * 2 - 1))) for i in range(50)]
        b = ligne(6, h - 4, w - 6, 4, K['filet'], 1, '2 4') + trait(pts, c, 1.8)
    elif sorte == 'Égaliseur':
        pts = [(6 + (w - 12) * i / 59, h / 2 - 9 * (math.exp(-((i - 12) / 7) ** 2) * .5 - math.exp(-((i - 28) / 6) ** 2) * .8
                                                    + math.exp(-((i - 46) / 7) ** 2))) for i in range(60)]
        b = ligne(6, h / 2, w - 6, h / 2, K['filet']) + trait(pts, c, 1.8)
    elif sorte in ('Chorus', 'Flanger', 'Phaser', 'Vibrato', 'Trémolo', 'Rotatif'):
        for d, o in ((0, 1), (.9, .45)):
            b += trait([(6 + (w - 12) * i / 59, h / 2 - (h / 2 - 5) * math.sin(i / 59 * 4 * math.pi + d))
                        for i in range(60)], c, 1.6, o)
    elif sorte in ('Grains', 'Gel', 'Hachoir'):
        for i in range(22):
            a = .25 + .75 * abs(math.sin(i * 2.1))
            b += rec(8 + i * (w - 16) / 22, h / 2 - a * (h / 2 - 4), 2.6, 2 * a * (h / 2 - 4), c, 1, .9 if i % 3 else .45)
    elif sorte == 'Écho':
        for i in range(6):
            a = .9 * .66 ** i
            b += rec(10 + i * (w - 24) / 6, h - 5 - a * (h - 10), 6, a * (h - 10), c, 1.5, 1 - i * .12)
    elif sorte == 'Réverbe':
        for i in range(40):
            a = math.exp(-i / 13) * (.55 + .45 * math.sin(i * 12.9898) ** 2)
            b += rec(8 + i * (w - 16) / 40, h / 2 - a * (h / 2 - 4), 1.8, 2 * a * (h / 2 - 4), c, 1)
    elif sorte in ('Largeur',):
        for r in (5, 10, 15):
            b += (f'<path d="M{f1(w / 2 - r * 2.2)} {f1(h - 5)}A{f1(r * 2.2)} {f1(r * 1.5)} 0 0 1 {f1(w / 2 + r * 2.2)} '
                  f'{f1(h - 5)}" fill="none" stroke="{c}" stroke-width="1.6" stroke-opacity="{f1(1.1 - r / 15)}"></path>')
    elif sorte in ('Compresseur', 'Limiteur', 'Pompe', 'Porte'):
        b = trait([(8, h - 5), (w * .5, h * .42), (w - 8, h * .26)], c, 1.8) + ligne(8, h - 5, w - 8, 5, K['filet'], 1,
                                                                              '2 4')
    else:
        b = ligne(w / 2 - 6, h / 2, w / 2 + 6, h / 2, K['eteint'], 1.6) + ligne(w / 2, h / 2 - 6, w / 2, h / 2 + 6,
                                                                              K['eteint'], 1.6)
    return svg(w, h, b)


BANDES_EQ = [(120, 2., 'plateau'), (480, -3.5, 'cloche'), (2400, 4.5, 'cloche'), (8000, 2.5, 'plateau')]


def e_eq(c, w, h):
    """L'égaliseur en grand : sa courbe et ses quatre poignées, sur le spectre du son."""
    def x(u):
        return 14 + (w - 28) * u

    def y(db):
        return h / 2 - db / 15 * (h / 2 - 16)

    def gain(f):
        g = 0.
        for k, (fc, db, sorte) in enumerate(BANDES_EQ):
            o = math.log2(f / fc)
            if sorte == 'cloche':
                g += db / (1 + (o * 1.5) ** 2)
            else:
                g += db / (1 + math.exp((o if k == 0 else -o) * 3.2))
        return g
    b = spectre(w, h, c, 96, 1.3, .09, 10)
    for f, t in ((50, '50'), (100, '100'), (200, '200'), (500, '500'), (1000, '1k'), (2000, '2k'), (5000, '5k'),
                 (10000, '10k')):
        b += ligne(x(_u(f)), 10, x(_u(f)), h - 10, K['filet'], 1, '2 5') + mot(x(_u(f)) + 4, h - 8, t, K['discret'], 10)
    for db in (12, 6, 0, -6, -12):
        b += ligne(14, y(db), w - 14, y(db), K['filet'], 1, None if db == 0 else '2 6')
        b += mot(w - 18, y(db) - 4, f'{db:+d}'.replace('-', '−') if db else '0 dB', K['discret'], 10, 500, 'end')
    pts = [(x(i / 219), y(gain(20 * 1000 ** (i / 219)))) for i in range(220)]
    b += aire(pts, y(0), c, .16) + trait(pts, K['blanc'], 2.4)
    for k, (fc, db, sorte) in enumerate(BANDES_EQ):
        px, py = x(_u(fc)), y(gain(fc))
        b += rond(px, py, 10, c if k != 2 else K['blanc'], K['nuit'], 2) + mot(px, py + 4, str(k + 1), K['nuit'], 11, 800,
                                                                             'middle')
    return ecran(w, h, b)


def hit(c, w, h, kick=True, n=150, e=1.8):
    """La forme d'une frappe : un corps qui descend, et son déclin."""
    if kick:
        return trait([(8 + (w - 16) * i / (n - 1), h / 2 - (h / 2 - 5) * math.exp(-i / (n * .3))
                       * math.sin(i * i / (n * 2.6) + i / 2.6)) for i in range(n)], c, e)
    b = ''
    for i in range(int((w - 16) / 3.4)):
        a = math.exp(-i / (w / 3.4 * .22)) * (.5 + .5 * math.sin(i * 12.9898) ** 2)
        b += rec(8 + i * 3.4, h / 2 - a * (h / 2 - 4), 2, 2 * a * (h / 2 - 4), c, 1)
    return b


def e_fut(c, w, h):
    """Un fût en grand : son corps, sa claque, son bruit, et la chute de sa note."""
    b = ''
    for k, t in enumerate(('0', '50 ms', '100 ms', '150 ms', '200 ms', '250 ms', '300 ms')):
        xx = 16 + (w - 32) * k / 6
        b += ligne(xx, 12, xx, h - 20, K['filet'], 1, '2 5') + mot(xx + 4 if k < 6 else xx - 4, h - 7, t, K['discret'], 10,
                                                                    500, 'start' if k < 6 else 'end')
    n = 420
    bruit = ''
    for i in range(0, 150):
        a = math.exp(-i / 34) * (.5 + .5 * math.sin(i * 12.9898) ** 2) * .32
        bruit += rec(16 + (w - 32) * i / n * 1.02, (h - 8) / 2 - a * (h / 2 - 18), 1.6, 2 * a * (h / 2 - 18),
                     mel(K['ecran'], c, .55), .8)
    corps = [(16 + (w - 32) * i / (n - 1), (h - 8) / 2 - (h / 2 - 20) * math.exp(-i / 120) * math.sin(i * i / 2300 + i / 3.3))
             for i in range(n)]
    claque = [(16 + (w - 32) * i / (n - 1), (h - 8) / 2 - (h / 2 - 26) * math.exp(-i / 5) * math.sin(i * 1.7))
              for i in range(40)]
    chute = [(16 + (w - 32) * i / 99, 18 + (h - 46) * (1 - math.exp(-i / 13))) for i in range(100)]
    b += bruit + trait(corps, c, 2.2) + trait(claque, K['blanc'], 1.6)
    b += trait(chute, K['citron'], 1.6, plus=' stroke-dasharray="5 5"')
    b += rond(chute[0][0], chute[0][1], 5, K['citron'], K['nuit']) + rond(chute[22][0], chute[22][1], 4.5, K['nuit'],
                                                                      K['citron'], 2)
    b += mot(chute[0][0] + 12, chute[0][1] + 4, '+18 dt', K['citron'], 11, 650)
    b += mot(w - 20, chute[-1][1] - 7, '52 Hz', K['citron'], 11, 650, 'end')
    return ecran(w, h, b)


# ---- Sculpter : le cadre. En haut, la piste et son son ; puis le fil du son ; les rangées ; ce qui bouge. ----

def rangee(nom, note, ecran_, cels, c, allume=True, tete_w=104):
    """Une rangée : son nom, son écran, ses huit réglages. Sur la BCR32, c'est une rangée de molettes."""
    tete = D(f'width: {tete_w}px; flex: none; display: flex; flex-direction: column; gap: 4px',
             RANG(7, voyant(c if allume else K['eteint'], allume, 9), T(nom, 14, 700, K['blanc'])),
             T(note, 11, 500, K['legende'], 'white-space: normal; line-height: 14px'))
    return D(f'display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px; '
             f'background: {K["panneau"]}', tete, ecran_,
             D('display: flex; flex: 1; min-width: 0; justify-content: space-between', *cels))


def cels(lignes, c, w=120, eteint=False):
    return [cellule(n, t, u, v, c, centre=ce, mod=mo, eteint=eteint, tenu=te, w=w)
            for (n, t, u, v, ce, mo, te) in [(x + (None,) * (7 - len(x))) for x in lignes]]


def mini_scope(sorte, c, w=150, h=28):
    b = ''
    if sorte == 'source':
        b = trait(courbe(lambda t: ONDES['mix'](3 * t), w, h, 90, 2, 3), c, 1.6)
    elif sorte == 'filtres':
        b = trait(courbe(lambda t: .8 * math.sin(6 * math.pi * t) + .12 * math.sin(12 * math.pi * t), w, h, 90, 2, 3), c,
                  1.6)
    elif sorte == 'ampli':
        b = trait(courbe(lambda t: math.sin(40 * math.pi * t) * math.exp(-((t * 2) % 1) * 3.2) * .95, w, h, 200, 2, 3), c,
                  1.3)
    elif sorte == 'effets':
        b = trait(courbe(lambda t: math.sin(40 * math.pi * t) * (math.exp(-((t * 2) % 1) * 3.2) * .8
                                                                   + .28 * math.exp(-(((t * 2) + .5) % 1) * 2.4)), w, h,
                         200, 2, 3), c, 1.3)
    elif sorte == 'sortie':
        for k in range(22):
            b += rec(2 + k * (w - 4) / 22, h / 2 - 5, (w - 4) / 22 - 2, 10,
                     (K['citron'] if k > 17 else K['vert']) if k < 19 else K['releve'], 1.5)
    elif sorte == 'lfo':
        b = trait(courbe(lambda t: math.sin(4 * math.pi * t), w, h, 80, 2, 4), K['citron'], 1.8)
    elif sorte == 'macros':
        for k, v in enumerate((.62, .4, .14, .22, .46, .18, .36, .44)):
            b += rec(2 + k * (w - 4) / 8, h - 2 - v * (h - 4), (w - 4) / 8 - 3, v * (h - 4), c, 1.5)
    return svg(w, h, b)


def etape(nom, detail, sorte, c, on, flex='1 1 0', w=150):
    fond = (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {c if sorte != "lfo" else K["citron"]}' if on
            else f'background: {K["panneau"]}')
    return B(f'flex: {flex}; min-width: 0; height: 62px; border-radius: 10px; padding: 7px 10px 5px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; {fond}',
             RANG(6, CAP(nom, K['blanc'] if on else K['second'], 10.5), RESSORT(),
                  T(detail, 10.5, 520, K['legende'])),
             mini_scope(sorte, c if on else mel(K['panneau'], c, .7), w), tenu=on)


def fil_du_son(piste, page):
    """Le son, d'un étage à l'autre : on le voit passer, et un clic mène à la page de l'étage."""
    c = COUL[piste]
    fleche = icone('droite', K['eteint'], 12)
    sep = D(f'width: 1px; height: 44px; background: {K["filet"]}; flex: none; margin: 0 4px')
    return carte(D('display: flex; align-items: center; gap: 6px',
                   etape('L’essentiel', 'les 8 macros', 'macros', c, page == 0, '0 0 176px', 156), sep,
                   etape('Source', '3 oscillateurs', 'source', c, page == 1), fleche,
                   etape('Filtres', 'en série', 'filtres', c, page == 2), fleche,
                   etape('Ampli', 'ses enveloppes', 'ampli', c, page == 2), fleche,
                   etape('Effets', '7 sur 8', 'effets', c, page == 4), fleche,
                   etape('Sortie', '−12,6 dB', 'sortie', c, False, '0 0 150px', 130), sep,
                   etape('Mouvement', '10 fils', 'lfo', c, page == 3, '0 0 176px', 156)),
                 'padding: 8px; flex: none')


def fil_du_kit(fut=0):
    """La batterie : ses huit fûts, chacun avec sa forme ; on choisit celui qu'on sculpte."""
    c = COUL[4]
    b = B(f'flex: 0 0 132px; height: 62px; border-radius: 10px; padding: 7px 10px 5px; box-sizing: border-box; '
          f'display: flex; flex-direction: column; justify-content: space-between; background: {K["panneau"]}',
          RANG(6, CAP('Le kit', K['second'], 10.5), RESSORT(), T('Néon', 10.5, 520, K['legende'])),
          mini_scope('macros', mel(K['panneau'], c, .7), 112))
    for k in range(8):
        on = k == fut
        fond = (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {c}' if on else f'background: {K["panneau"]}')
        b += B(f'flex: 1 1 0; min-width: 0; height: 62px; border-radius: 10px; padding: 7px 10px 5px; '
               f'box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; {fond}',
               RANG(6, CAP(FUTS[k], K['blanc'] if on else K['second'], 10.5), RESSORT(),
                    T(MODELES[k], 10.5, 520, K['legende'])),
               svg(120, 28, hit(c if on else mel(K['panneau'], c, .7), 120, 28, k in (0, 5), 90, 1.5)), tenu=on)
    return carte(D('display: flex; align-items: center; gap: 6px', b), 'padding: 8px; flex: none')


def tete_sculpter(piste):
    c = COUL[piste]
    pistes = ''
    for i in range(5):
        on = i == piste
        pistes += B(f'height: 36px; padding: 0 12px 0 10px; border-radius: 10px; display: flex; align-items: center; '
                    f'gap: 7px; {"background: " + K["releve"] + "; box-shadow: inset 0 1px 0 " + K["bord"] if on else ""}',
                    voyant(COUL[i], True, 9), T(PISTES[i], 13, 680 if on else 560, K['blanc'] if on else K['second']),
                    T(SONS[i], 12, 500, K['legende']) if on else '', tenu=on)
    son = RANG(6, bouton('', 'gauche', None, False, 32, nom='Son précédent'),
               bouton(SONS[piste], None, None, False, 32, 'min-width: 150px; justify-content: flex-start'),
               bouton('', 'droite', None, False, 32, nom='Son suivant'),
               bouton('Varier', 'de', None, False, 32), bouton('Croiser', 'lien', None, False, 32),
               bouton('Garder', 'entrer', None, False, 32), pastilles(['DS', 'Atelier'], 1, c, 30))
    return D('display: flex; align-items: center; gap: 6px; height: 36px; flex: none', pistes, RESSORT(), son)


def bas_sculpter(piste, fils):
    c = COUL[piste]
    puces = ''
    for (qui, quoi, combien) in fils:
        puces += B(f'height: 30px; padding: 0 11px; border-radius: 9px; background: {K["panneau"]}; display: flex; '
                   f'align-items: center; gap: 7px; flex: none',
                   T(qui, 12, 650, K['citron']), icone('fleche', K['legende'], 12), T(quoi, 12, 620, K['blanc']),
                   T(combien, 12, 550, K['legende']))
    gauche = PILE(8, RANG(8, CAP('Ce qui bouge'), T('glisser une source sur un réglage pour les lier', 11, 500,
                                                    K['legende'])),
                  D('display: flex; gap: 8px; flex-wrap: nowrap; overflow: hidden', puces,
                    bouton('Lier', 'plus', None, False, 30, taille=12)), plus='flex: 1; min-width: 0')
    droite = PILE(6, RANG(8, CAP('Essayer'), RESSORT(), touche('Q'), touche('S'), touche('D'),
                          T('ou le MiniLab', 11, 500, K['legende'])),
                  clavier(430, 40, (64, 68), c, 59, 22), plus='flex: none')
    return carte(D('display: flex; gap: 28px; align-items: center', gauche, droite), 'padding: 12px 16px; flex: none')


def table_fils(c):
    """Les fils : qui fait bouger quoi, et de combien. Une vraie table : on y ajoute, on y retire des lignes."""
    fils = [('LFO 1', 'Coupure 1', '+38 %', .69), ('LFO 1', 'Hauteur', '±34 c', .6),
            ('LFO 2', 'Pano', '45 %', .72), ('LFO 3', 'Position de l’osc. 3', '24 %', .62),
            ('Enveloppe', 'Hauteur', '+7 dt', .58), ('Force', 'Volume', '60 %', .8), ('Force', 'Coupure 1', '31 %', .65),
            ('Suivi', 'Coupure 1', '50 %', .75), ('Macro 1', 'Coupure 1', '+40 %', .7),
            ('Macro 1', 'Réso 1', '+12 %', .56)]

    def th(t, wp, droite=False):
        return (f'<th scope="col" style="width: {wp}%; text-align: {"right" if droite else "left"}; padding: 0 10px 8px; '
                f'font-size: 11px; font-weight: 600; color: {K["legende"]}; border-bottom: 1px solid {K["filet"]}">{t}</th>')
    lignes = ''
    for k, (qui, quoi, combien, v) in enumerate(fils):
        on = k == 0
        fond = f'background: {mel(K["facade"], K["citron"], .1)}; ' if on else ''
        bord = f'border-bottom: 1px solid {K["filet"]}; '
        barre_ = D('display: flex; align-items: center; justify-content: flex-end; gap: 9px',
                   D(f'position: relative; width: 58px; height: 4px; border-radius: 2px; background: {K["creux"]}',
                     D(f'position: absolute; left: 50%; width: {f1((v - .5) * 100)}%; top: 0; height: 4px; '
                       f'border-radius: 2px; background: {K["citron"]}')),
                   T(combien, 12.5, 650, K['blanc'], 'min-width: 46px; text-align: right'))
        lignes += (f'<tr><th scope="row" style="{fond}{bord}padding: 0 10px; height: 39px; font-size: 13px; '
                   f'font-weight: 680; color: {K["citron"]}; text-align: left">{qui}</th>'
                   f'<td style="{fond}{bord}padding: 0 10px; font-size: 13px; font-weight: 560; white-space: nowrap; '
                   f'color: {K["texte"]}">{quoi}</td>'
                   f'<td style="{fond}{bord}padding: 0 10px">{barre_}</td></tr>')
    return (f'<table class="t"><thead><tr>{th("Qui", 24)}{th("Fait bouger", 42)}{th("De combien", 34, True)}</tr>'
            f'</thead><tbody>{lignes}</tbody></table>')


def emplacement(k, nom, c, on=True, tenu=False, dose='100 %'):
    vide = nom is None
    fond = (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {c}' if tenu else
            (f'box-shadow: inset 0 0 0 1px {K["filet"]}' if vide else f'background: {K["panneau"]}'))
    return B(f'flex: 1 1 0; min-width: 0; height: 84px; border-radius: 11px; padding: 9px 11px 8px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; {fond}',
             RANG(6, T(str(k + 1), 10.5, 700, K['discret']),
                  T(nom or 'Libre', 13, 680, K['blanc'] if not vide else K['discret']), RESSORT(),
                  '' if vide else voyant(c if on else K['eteint'], on, 8)),
             mini_fx(nom, c if on else K['eteint'], 138, 26),
             RANG(6, T('Mélange', 10.5, 500, K['legende']), RESSORT(), T(dose, 10.5, 620, K['second'])) if not vide
             else T('un effet parmi 25', 10.5, 500, K['discret']), tenu=tenu)


def rangee_basse(nom, note, cellules, c, tete_w=104):
    tete = D(f'width: {tete_w}px; flex: none; display: flex; flex-direction: column; gap: 3px',
             RANG(7, voyant(c, True, 9), T(nom, 14, 700, K['blanc'])),
             T(note, 11, 500, K['legende'], 'white-space: normal; line-height: 14px'))
    return D(f'display: flex; align-items: center; gap: 12px; padding: 7px 12px; border-radius: 12px; '
             f'background: {K["panneau"]}', tete,
             D('display: flex; flex: 1; min-width: 0; justify-content: space-between', *cellules))


def sculpter(piste=3, page=0):
    c = COUL[piste]
    style_corps = ('padding: 10px; flex: 1; min-height: 0; display: flex; flex-direction: column; '
                   'justify-content: space-between')
    fil = fil_du_son(piste, page)
    fils = [('LFO 1', 'Coupure', '+38 %'), ('Macro 1', 'Coupure', '+40 %'), ('Enveloppe', 'Hauteur', '+7 dt'),
            ('Force', 'Volume', '60 %'), ('LFO 2', 'Pano', '45 %')]
    if piste == 4:
        fil = fil_du_kit(0)
        grand = D('display: flex; flex-direction: column; gap: 8px',
                  RANG(14, CAP('Le Kick', K['blanc']), T('une frappe, de 0 à 300 ms', 11, 500, K['legende']), RESSORT(),
                       RANG(12, RANG(5, voyant(c, True, 8), T('Corps', 11, 600, K['second'])),
                            RANG(5, voyant(K['blanc'], True, 8), T('Claque', 11, 600, K['second'])),
                            RANG(5, voyant(mel(K['ecran'], c, .55), True, 8), T('Bruit', 11, 600, K['second'])),
                            RANG(5, voyant(K['citron'], True, 8), T('Sa note qui chute', 11, 600, K['second']))),
                       segments(['Rond', '808', 'Sec', 'Dur', 'Tonnerre', 'Carton', 'Tôle', 'Cœur'], 0, c, 28, 11)),
                  e_fut(c, 1368, 148))
        w = 152
        corps = carte(PILE(7, grand,
                           rangee_basse('Corps', 'sa note, et sa chute', cels([
                               ('Accord', '52', 'Hz', .3, None, None, True), ('Chute', '+18', 'dt', .68, .5),
                               ('Vitesse', '26', 'ms', .3), ('Déclin', '285', 'ms', .62), ('Courbe', '−40', '%', .3, .5),
                               ('FM', '0', '%', 0.), ('Phase', '0', '°', 0.), ('Niveau', '100', '%', 1.)], c, w), c),
                           rangee_basse('Claque', 'le coup de baguette', cels([
                               ('Hauteur', '2,4', 'kHz', .6), ('Durée', '6', 'ms', .2), ('Coupe-b.', '1,2', 'kHz', .45),
                               ('Dureté', '64', '%', .64), ('Retard', '0', 'ms', 0.), ('Hasard', '12', '%', .12),
                               ('Vélo.', '70', '%', .7), ('Niveau', '24', '%', .24)], c, w), c),
                           rangee_basse('Bruit', 'le souffle, la peau', cels([
                               ('Filtre', 'Bande', '', .4), ('Coupure', '3,1', 'kHz', .66), ('Réso', '20', '%', .2),
                               ('Déclin', '110', 'ms', .42), ('Attaque', '0', 'ms', 0.), ('Éclats', '1', '', .1),
                               ('Stéréo', '60', '%', .6), ('Niveau', '12', '%', .12)], c, w), c),
                           rangee_basse('Couleur', 'la saturation, sa tranche', cels([
                               ('Satur.', '35', '%', .35), ('Écrase', '20', '%', .2), ('Graves', '+3', 'dB', .62, .5),
                               ('Aigus', '0', 'dB', .5, .5), ('Volume', '100', '%', 1.), ('Pano', 'C', '', .5, .5),
                               ('Écho', '0', '%', 0.), ('Réverbe', '8', '%', .08)], c, w), c)), style_corps)
        fils = [('Macro 1', 'Accord des fûts', '±12 %'), ('Force', 'Niveau', '70 %'),
                ('Macro 2', 'Coupure du bruit', '±22 %'), ('Macro 4', 'Chute', '+30 %')]
    elif page == 1:
        corps = carte(PILE(8,
                           rangee('Osc 1', 'Sinus, cinq voix', e_onde(c, 'sinus', 2, 4), cels([
                               ('Onde', 'Sinus', '', .1, None, None, True), ('Demi-tons', '0', '', .5, .5), ('Fin', '0', 'c', .5, .5),
                               ('Phase', 'Libre', '', 0.), ('Torsion', 'Non', '', 0.), ('Unisson', '5', 'voix', .5),
                               ('Écart', '14', 'c', .28), ('Stéréo', '70', '%', .7)], c), c),
                           rangee('Osc 2', 'Triangle, une octave au-dessus', e_onde(c, 'tri', 4), cels([
                               ('Onde', 'Triangle', '', .3), ('Demi-tons', '+12', '', .75, .5), ('Fin', '0', 'c', .5, .5),
                               ('Phase', 'Libre', '', 0.), ('Torsion', 'Non', '', 0.), ('Unisson', 'Non', '', 0.),
                               ('Écart', '0', 'c', 0.), ('Stéréo', '0', '%', 0.)], c), c),
                           rangee('Osc 3', 'Une table : les voyelles', e_table(c, .38), cels([
                               ('Onde', 'Table', '', .9), ('Demi-tons', '0', '', .5, .5), ('Fin', '+4', 'c', .54, .5),
                               ('Position', '38', '%', .38, None, (.26, .5)), ('Torsion', 'Pli', '', .4),
                               ('Quantité', '18', '%', .18), ('Unisson', '3', 'voix', .3), ('Écart', '9', 'c', .18)], c), c),
                           rangee('Mélange', 'ce que chacun pèse', e_harmo(c), cels([
                               ('Osc 1', '88', '%', .88), ('Osc 2', '12', '%', .12), ('Osc 3', '22', '%', .22),
                               ('Sub', '0', '%', 0.), ('Bruit', '14', '%', .14), ('Mode', 'Mix', '', .1),
                               ('Jeu', 'Poly', '', .9), ('Glisse', 'Non', '', 0.)], c), c)), style_corps)
    elif page == 2:
        corps = carte(PILE(8,
                           rangee('Filtre 1', 'passe-bas, 12 dB', e_filtre(c, 3300, 1.15), cels([
                               ('Type', 'Bas 12', '', .1), ('Coupure', '3,3', 'kHz', .74, None, (.55, .86), True),
                               ('Réso', '12', '%', .12), ('Env.', '+7', 'dt', .62, .5), ('Suivi', '50', '%', .5),
                               ('Vélo.', '31', '%', .31), ('Satur.', '0', '%', 0.), ('Vers', 'Filtre 2', '', .5)], c), c),
                           rangee('Filtre 2', 'un formant : une voyelle', e_filtre(c, formant=((730, 28), (1090, 22), (2440, 13)),
                                                                                 no=2), cels([
                               ('Type', 'Formant', '', .8), ('Voyelle', 'A–É', '', .35), ('Réso', '62', '%', .62),
                               ('Env.', '0', 'dt', .5, .5), ('Suivi', '0', '%', 0.), ('Vélo.', '0', '%', 0.),
                               ('Mélange', '40', '%', .4), ('Niveau', '100', '%', 1.)], c), c),
                           rangee('Enveloppe', 'du volume', e_env(c, .1, .2, .87, .2), cels([
                               ('Délai', '0', 'ms', 0.), ('Attaque', '38', 'ms', .3), ('Palier', '0', 'ms', 0.),
                               ('Déclin', '160', 'ms', .45), ('Maintien', '87', '%', .87), ('Relâche', '78', 'ms', .36),
                               ('Courbe', '−60', '%', .2, .5), ('Boucle', 'Non', '', 0.)], c), c),
                           rangee('Enveloppe', 'du filtre', e_env(c, .03, .34, .2, .26, pointille=True), cels([
                               ('Délai', '0', 'ms', 0.), ('Attaque', '4', 'ms', .08), ('Palier', '0', 'ms', 0.),
                               ('Déclin', '420', 'ms', .6), ('Maintien', '20', '%', .2), ('Relâche', '120', 'ms', .42),
                               ('Courbe', '−40', '%', .3, .5), ('Boucle', 'Non', '', 0.)], c), c)), style_corps)
    elif page == 3:
        w, ew = 87, 172
        gauche = carte(PILE(8,
                            rangee('LFO 1', 'libre, lent', e_lfo('sinus', 2, ew), cels([
                                ('Forme', 'Sinus', '', .1, None, None, True), ('Vitesse', '3,8', 'Hz', .52), ('Synchro', 'Non', '', 0.),
                                ('Départ', 'Libre', '', 0.), ('Montée', '240', 'ms', .4), ('Phase', '0', '°', 0.),
                                ('Lissage', '0', '%', 0.), ('Sens', '±', '', .5)], c, w), c, tete_w=84),
                            rangee('LFO 2', 'dessiné, au tempo', e_lfo('dessin', 2, ew), cels([
                                ('Forme', 'Dessin', '', .7), ('Vitesse', '1/8', '', .5), ('Synchro', 'Oui', '', 1.),
                                ('Départ', 'Note', '', 1.), ('Montée', '0', 'ms', 0.), ('Phase', '90', '°', .25),
                                ('Lissage', '12', '%', .12), ('Sens', '+', '', 1.)], c, w), c, tete_w=84),
                            rangee('LFO 3', 'au hasard', e_lfo('hasard', 2, ew), cels([
                                ('Forme', 'Hasard', '', .9), ('Vitesse', '1/16', '', .7), ('Synchro', 'Oui', '', 1.),
                                ('Départ', 'Libre', '', 0.), ('Montée', '0', 'ms', 0.), ('Phase', '0', '°', 0.),
                                ('Lissage', '40', '%', .4), ('Sens', '±', '', .5)], c, w), c, tete_w=84),
                            rangee('Enveloppe', 'une fois par note', e_env(K['citron'], .12, .3, 0., .1, ew), cels([
                                ('Délai', '0', 'ms', 0.), ('Attaque', '38', 'ms', .3), ('Palier', '0', 'ms', 0.),
                                ('Déclin', '160', 'ms', .45), ('Maintien', '0', '%', 0.), ('Relâche', '78', 'ms', .36),
                                ('Courbe', '−60', '%', .2, .5), ('Boucle', 'Non', '', 0.)], c, w), c, tete_w=84)),
                       style_corps)
        droite = carte(PILE(10, RANG(8, CAP('Les fils'), T('dix sur 256', 11, 500, K['legende']), RESSORT(),
                                     bouton('Lier', 'plus', None, False, 28, taille=12)), table_fils(c)),
                       'padding: 14px 12px 6px; width: 372px; flex: none')
        corps = D('display: flex; gap: 10px; flex: 1; min-height: 0', gauche, droite)
    elif page == 4:
        chaine = [('Saturation', True, '100 %'), ('Égaliseur', True, '100 %'), ('Chorus', True, '35 %'),
                  ('Grains', True, '18 %'), ('Écho', True, '24 %'), ('Réverbe', False, '30 %'), ('Largeur', True, '100 %'),
                  (None, False, '')]
        w = 152
        corps = carte(PILE(8,
                           D('display: flex; gap: 8px', *[emplacement(k, n, c, on, k == 1, d)
                                                         for k, (n, on, d) in enumerate(chaine)]),
                           e_eq(c, 1368, 178),
                           rangee_basse('Bandes 1, 2', 'plateau bas, cloche', cels([
                               ('Type', 'Plateau', '', .1), ('Fréq.', '120', 'Hz', _u(120)), ('Gain', '+2', 'dB', .57, .5),
                               ('Largeur', '0,7', '', .35), ('Type', 'Cloche', '', .5), ('Fréq.', '480', 'Hz', _u(480)),
                               ('Gain', '−3,5', 'dB', .38, .5), ('Largeur', '1,4', '', .6)], c, w), c),
                           rangee_basse('Bandes 3, 4', 'cloche, plateau haut', cels([
                               ('Type', 'Cloche', '', .5), ('Fréq.', '2,4', 'kHz', _u(2400), None, None, True),
                               ('Gain', '+4,5', 'dB', .65, .5), ('Largeur', '0,9', '', .45), ('Type', 'Plateau', '', .9),
                               ('Fréq.', '8', 'kHz', _u(8000)), ('Gain', '+2,5', 'dB', .58, .5), ('Largeur', '0,7', '', .35)],
                               c, w), c),
                           rangee_basse('Le reste', 'et sa dose', cels([
                               ('Coupe-bas', '40', 'Hz', _u(40)), ('Sortie', '0', 'dB', .5, .5), ('Mélange', '100', '%', 1.)],
                               c, w) + [D(f'width: {w}px; flex: none')] * 5, c)), style_corps)
        fils = [('LFO 1', 'Mélange du chorus', '20 %'), ('Macro 8', 'Mélange de l’écho', '44 %'),
                ('Macro 1', 'Gain de la bande 3', '+6 dB')]
    else:
        m = MACROS[piste]
        vers = ['Coupure, Réso', 'Satur.', 'Bruit, Bits', 'Réverbe', 'LFO 1', 'Bruit, Aigus', 'Unisson', 'Écho, Réverbe']
        macros_c = []
        for k, (n, v) in enumerate(m):
            macros_c.append(B(f'width: 120px; flex: none; display: flex; flex-direction: column; gap: 2px; '
                              f'padding: 8px 11px 8px; box-sizing: border-box; border-radius: 9px; '
                              + (f'background: {K["releve"]}; box-shadow: inset 0 0 0 1.5px {K["blanc"]}' if k == 0 else ''),
                              RANG(5, T(str(k + 1), 10, 700, K['discret']), T(n, 11, 560, K['second'])),
                              D('display: flex; align-items: baseline; height: 20px', T(str(v), 15, 640),
                                T('%', 11, 500, K['legende'], 'margin-left: 3px')),
                              D(f'position: relative; height: 5px; margin-top: 2px',
                                D(f'position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 2px; '
                                  f'background: {K["creux"]}'),
                                D(f'position: absolute; left: 0; width: {v}%; bottom: 0; height: 3px; border-radius: 2px; '
                                  f'background: {c}')),
                              RANG(4, icone('fleche', K['citron'], 10), T(vers[k], 10, 560, K['citron'])), nom=n))
        corps = carte(PILE(8,
                           rangee('Macros', 'les huit du dock et du MiniLab', e_macros(c, [v / 100 for n, v in m]),
                                  macros_c, c),
                           rangee('Source', 'ce qui fait le son', e_onde(c, 'mix', 2, 2), cels([
                               ('Onde 1', 'Sinus', '', .1), ('Onde 2', 'Triangle', '', .3), ('Demi-tons 2', '+12', '', .75, .5),
                               ('Écart', '14', 'c', .28), ('Mélange', '88 · 12', '', .6), ('Osc 3', '22', '%', .22),
                               ('Bruit', '14', '%', .14), ('Glisse', 'Non', '', 0.)], c), c),
                           rangee('Filtre', 'ce qui le sculpte', e_filtre(c, 3300, 1.15), cels([
                               ('Type', 'Bas 12', '', .1), ('Coupure', '3,3', 'kHz', .74, None, (.55, .86)),
                               ('Réso', '12', '%', .12), ('Env.', '+7', 'dt', .62, .5), ('Suivi', '50', '%', .5),
                               ('Satur.', '0', '%', 0.), ('Filtre 2', 'Formant', '', .8), ('Mélange', '40', '%', .4)], c), c),
                           rangee('Enveloppe', 'sa vie, puis sa tranche', e_env(c, .1, .2, .87, .2), cels([
                               ('Attaque', '38', 'ms', .3), ('Déclin', '160', 'ms', .45), ('Maintien', '87', '%', .87),
                               ('Relâche', '78', 'ms', .36), ('Volume', '−6,0', 'dB', .66), ('Pano', 'G 12', '', .38, .5),
                               ('Écho', '49', '%', .49), ('Réverbe', '30', '%', .3)], c), c)), style_corps)
    return fenetre(tete_sculpter(piste) + fil + corps + bas_sculpter(piste, fils), lieu=2, complet=True,
                   position='1.3.1', apc=True, mini=True)


CHAINES = [['Saturation', 'Chorus', 'Grains'], ['Saturation', 'Égaliseur', 'Compresseur', 'Pompe'],
           ['Filtre', 'Phaser', 'Largeur'], ['Saturation', 'Égaliseur', 'Chorus', 'Grains'],
           ['Égaliseur', 'Compresseur', 'Saturation'], ['Écho', 'Filtre', 'Saturation'], ['Réverbe', 'Égaliseur'],
           ['Égaliseur', 'Compresseur', 'Limiteur']]
NOMS_MIX = PISTES + ['Écho', 'Réverbe', 'Général']
COUL_MIX = COUL[:5] + [K['ivoire'], K['ivoire'], K['rose']]
VOL_MIX = VOLUMES[:5] + [-6.2, -9.0, 0.]
NIV_MIX = NIVEAUX[:5] + [.3, .34, .74]


def spectre_tranche(i, c, w, h, eq=False):
    """Ce qu'on voit en haut d'une tranche : son spectre, et la courbe de son égaliseur s'il en a un."""
    b = ''
    n = 30
    for k in range(n):
        u = (k + .5) / n
        centre = [.42, .16, .55, .6, .3, .5, .45, .4][i]
        a = max(.05, math.exp(-((u - centre) / [.3, .16, .26, .22, .42, .3, .34, .5][i]) ** 2)
                * (.55 + .45 * abs(math.sin(k * 2.39 + i))))
        b += rec(6 + k * (w - 12) / n, h - 6 - a * (h - 14), (w - 12) / n - 1.4, a * (h - 14), c, 1, .75)
    if eq:
        pts = [(6 + (w - 12) * t / 59, h * .46 - 9 * (.5 * math.exp(-((t - 10) / 7) ** 2)
                                                      - .9 * math.exp(-((t - 26) / 6) ** 2)
                                                      + .8 * math.exp(-((t - 46) / 8) ** 2))) for t in range(60)]
        b += trait(pts, K['blanc'], 1.6)
    return D(f'height: {h}px; border-radius: 9px; background: {K["ecran"]}; overflow: hidden; '
             f'box-shadow: inset 0 0 0 1px {K["filet"]}', svg(w, h, b))


def bouton_rond(nom, val, v, c, centre=False):
    return B('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 1px',
             couronne(v, c, 36, centre), T(nom, 10.5, 600, K['second'], 'line-height: 13px'),
             T(val, 10.5, 550, K['legende'], 'line-height: 12px'), nom=nom)


def tranche_mix(i, w=132):
    c = COUL_MIX[i]
    sous = (SONS[i] if i < 5 else ['6/16, retour 50', 'Salle, 1,8 s', 'tout le morceau'][i - 5])
    effets = ''
    for k, e in enumerate(CHAINES[i]):
        eteint = (i == 3 and k == 3)
        effets += B('height: 23px; display: flex; align-items: center; gap: 7px',
                    voyant(c if not eteint else K['eteint'], not eteint, 7),
                    T(e, 12, 560, K['texte'] if not eteint else K['discret']))
    effets += B('height: 23px; display: flex; align-items: center; gap: 7px', icone('plus', K['legende'], 12),
                T('Effet', 12, 520, K['legende']))
    if i < 5:
        quatre = [('Écho', f'{ECHOS[i]}' + FINE + '%', ECHOS[i] / 100, False),
                  ('Réverbe', f'{REVERBES[i]}' + FINE + '%', REVERBES[i] / 100, False),
                  ('Pano', pano_dit(PANOS[i]), .5 + PANOS[i] / 100, True), ('Largeur', '100' + FINE + '%', .5, False)]
    elif i == 5:
        quatre = [('Temps', '6/16', .4, False), ('Retour', '50' + FINE + '%', .5, False), ('Pano', 'C', .5, True),
                  ('Largeur', '100' + FINE + '%', .5, False)]
    elif i == 6:
        quatre = [('Lieu', 'Salle', .3, False), ('Durée', '1,8' + FINE + 's', .35, False), ('Pano', 'C', .5, True),
                  ('Largeur', '120' + FINE + '%', .6, False)]
    else:
        quatre = [('Plafond', '−0,3' + FINE + 'dB', .97, False), ('Largeur', '100' + FINE + '%', .5, False),
                  ('Limiteur', 'oui', 1., False), ('Continu', 'coupé', 1., False)]
    ronds = PILE(8, D('display: flex; gap: 2px', *[bouton_rond(n, t, v, c, ce) for (n, t, v, ce) in quatre[:2]]),
                 D('display: flex; gap: 2px', *[bouton_rond(n, t, v, c, ce) for (n, t, v, ce) in quatre[2:]]))
    f = RANG(8, fader(VOL_MIX[i], c, 316, 40), niveaux(298, NIV_MIX[i], crete=NIV_MIX[i] + .1),
             niveaux(298, NIV_MIX[i] - .04, crete=NIV_MIX[i] + .07) if i == 7 else '', plus='justify-content: center')
    pied = D('display: flex; align-items: center; justify-content: space-between; padding: 0 8px',
             D('display: flex; align-items: baseline', T(nb(VOL_MIX[i], 1), 14, 680), T(FINE + 'dB', 10, 550,
                                                                                      K['legende'])),
             RANG(2, bouton_nu('son', 'Couper ' + NOMS_MIX[i], K['second'], 24, 14),
                  bouton_nu('casque', 'Isoler ' + NOMS_MIX[i], K['second'], 24, 14)))
    return D(f'width: {w}px; flex: none; border-radius: 12px; background: {K["panneau"]}; padding: 12px 6px 10px; '
             f'box-sizing: border-box; display: flex; flex-direction: column; gap: 8px',
             D('padding: 0 6px; display: flex; flex-direction: column; gap: 2px',
               RANG(7, voyant(c, True, 9), T(NOMS_MIX[i], 14, 700, K['blanc'])),
               T(sous, 11, 500, K['legende'], 'padding-left: 16px')),
             spectre_tranche(i, c, w - 12, 76, 'Égaliseur' in CHAINES[i]),
             D(f'padding: 4px 8px; min-height: 124px; border-radius: 9px; background: {K["facade"]}; '
               f'display: flex; flex-direction: column', effets),
             ronds, RESSORT(), f, pied)


def mixer():
    tranches = D('display: flex; gap: 8px; flex: none', *[tranche_mix(i) for i in range(8)])
    # la sortie : l'intensité au fil du morceau, la crête, ce que retient le limiteur
    w, h = 228, 150
    pts = [(w * t / 59, h - 8 - (h - 20) * (.35 + .5 * min(1, t / 14) * (.8 + .2 * math.sin(t * .9))
                                            - (.3 if 34 < t < 42 else 0))) for t in range(60)]
    courbe_ = svg(w, h, aire(pts, h, K['rose'], .18) + trait(pts, K['rose'], 1.8)
                  + ligne(0, 20, w, 20, K['vert'], 1, '3 4') + mot(w - 2, 15, '−14', K['vert'], 9.5, 600, 'end')
                  + ligne(w * .37, 0, w * .37, h, K['blanc'], 1.2, None, .7))
    sortie = carte(PILE(8, RANG(8, CAP('La sortie'), RESSORT(), T('au fil du morceau', 11, 500, K['legende'])),
                        D(f'border-radius: 9px; background: {K["ecran"]}; overflow: hidden; '
                          f'box-shadow: inset 0 0 0 1px {K["filet"]}', courbe_),
                        D('display: flex; align-items: baseline; gap: 7px', T('−14,0', 24, 720, K['blanc']),
                          T('LUFS', 11, 600, K['legende']), RESSORT(), T('crête −0,8 dB', 12, 500, K['legende'])),
                        D('display: flex; align-items: center; gap: 10px; height: 26px',
                          T('Limiteur', 12, 560, K['legende']), segments(['Non', 'Oui'], 1, None, 26, 12),
                          D(f'flex: 1; height: 5px; border-radius: 3px; background: {K["creux"]}; position: relative',
                            D(f'position: absolute; right: 0; width: 22%; height: 5px; border-radius: 3px; '
                              f'background: {K["citron"]}')),
                          T('−2,1', 11.5, 650, K['citron'])),
                        D('display: flex; align-items: center; gap: 10px; height: 26px',
                          T('Largeur', 12, 560, K['legende']),
                          D(f'flex: 1; height: 5px; border-radius: 3px; background: {K["creux"]}; position: relative',
                            D(f'position: absolute; left: 22%; width: 56%; height: 5px; border-radius: 3px; '
                              f'background: {K["vert"]}')),
                          T('mono, sans trou', 11, 500, K['legende'])),
                        RESSORT(),
                        segments(['WAV 24 bits', 'WAV 16 bits'], 0, None, 28, 11, 228),
                        bouton('Exporter le morceau', 'sortir', K['rose'], True, 38, 'width: 100%'),
                        bouton('Exporter les pistes', 'sortir', None, False, 32, 'width: 100%'), plus='height: 100%'),
                   'padding: 14px 16px; flex: 1', K['facade'])
    droite = PILE(12, effets_live(True, 100), sortie, plus='flex: 1; min-width: 0')
    return fenetre(D('display: flex; gap: 12px; flex: 1; min-height: 0',
                     carte(tranches, 'padding: 12px; flex: none; display: flex'), droite),
                   lieu=3, complet=True, position='3.1.2', apc=True, mini=True)


# ---- Les sons, en complet : la carte, varier, croiser ----

def carte_des_sons(c, w, h, choisi='Siffleur'):
    """Tous les sons sur une carte : de sombre à brillant, de bref à tenu. Les voisins se ressemblent."""
    b = ''
    for k in range(1, 4):
        b += ligne(w * k / 4, 10, w * k / 4, h - 22, K['filet'], 1, '2 6') + ligne(12, (h - 22) * k / 4, w - 12,
                                                                                 (h - 22) * k / 4, K['filet'], 1, '2 6')
    teintes = [K['rose'], K['bleu'], K['vert'], K['violet'], K['cyan'], K['citron'], K['menthe'], K['lilas']]
    for k in range(150):
        x = 18 + (w - 36) * ((math.sin(k * 12.9898) * 43758.5453) % 1)
        y = 14 + (h - 50) * ((math.sin(k * 78.233) * 12345.678) % 1)
        b += rond(x, y, 2.6, teintes[k % 8], None, 1, .5)
    cx, cy = w * .62, h * .36
    b += rond(cx, cy, 58, c, None, 1, .1) + rond(cx, cy, 58, 'none', mel(K['ecran'], c, .6), 1.2)
    for (dx, dy, nom) in ((-34, -22, 'Ocarina'), (30, -30, 'Syrinx'), (-40, 26, 'Miel'), (38, 22, 'Ondes'),
                          (4, 44, 'Flûte')):
        b += rond(cx + dx, cy + dy, 4, c) + mot(cx + dx + 8, cy + dy + 4, nom, K['second'], 11, 560)
    b += rond(cx, cy, 7, K['blanc'], c, 3) + mot(cx + 12, cy - 8, choisi, K['blanc'], 13, 720)
    b += mot(14, h - 7, 'bref', K['legende'], 10.5, 600) + mot(w - 14, h - 7, 'tenu', K['legende'], 10.5, 600, 'end')
    b += (f'<text x="12" y="{f1(h - 30)}" fill="{K["legende"]}" font-size="10.5" font-weight="600" '
          f'transform="rotate(-90 12 {f1(h - 30)})">sombre</text>'
          f'<text x="12" y="52" fill="{K["legende"]}" font-size="10.5" font-weight="600" '
          f'transform="rotate(-90 12 52)">brillant</text>')
    return ecran(w, h, b)


def sons_complet(piste=3, choisi='Siffleur'):
    c = COUL[piste]
    fam = ''
    for n, k in FAMILLES:
        on = n == 'Solos'
        fam += B(f'height: 30px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                 f'{"background: " + mel(K["panneau"], c, .3) + "; " if on else ""}justify-content: space-between',
                 T(n, 13, 660 if on else 540, K['blanc'] if on else K['second']),
                 T(str(k), 11, 600, K['second'] if on else K['discret']), tenu=on)
    cars = D('display: flex; gap: 6px; flex-wrap: wrap',
             *[B(f'height: 26px; padding: 0 10px; border-radius: 13px; display: flex; align-items: center; '
                 f'{"background: " + c + "; color: " + K["encre"] if n == "Doux" else "background: " + K["panneau"] + "; color: " + K["second"]}; '
                 f'font-size: 12px; font-weight: 620', n, tenu=(n == 'Doux'))
               for n in ('Doux', 'Sombre', 'Brillant', 'Large', 'Sale', 'Métal', 'Bois', 'Souffle')])
    gauche = carte(PILE(1, B('height: 30px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                             'justify-content: space-between', T('Tous les sons', 13, 540, K['second']),
                             T('265', 11, 600, K['discret'])), fam,
                        D(f'height: 1px; background: {K["filet"]}; margin: 8px 6px'),
                        B('height: 30px; border-radius: 8px; padding: 0 10px; display: flex; align-items: center; '
                          'justify-content: space-between', RANG(7, icone('etoile', K['citron'], 14),
                                                                   T('Mes sons', 13, 540, K['second'])),
                          T('4', 11, 600, K['discret'])),
                        D('height: 14px'), D('padding: 0 6px', CAP('Son caractère')), D('height: 8px'),
                        D('padding: 0 4px', cars)),
                   'padding: 12px 8px; width: 196px; flex: none')
    doux = [x for x in SOLOS if x[2] == 'doux'] + [x for x in SOLOS if x[2] in ('', 'bois', 'brillant')]
    tuiles = D('display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px',
               *[tuile_son(n, d, ca, ds, f, c, n == choisi, w=162, h=88) for (n, d, ca, ds, f) in doux[:21]])
    cherche = D(f'height: 36px; border-radius: 10px; background: {K["ecran"]}; display: flex; '
                f'align-items: center; gap: 9px; padding: 0 12px; box-shadow: inset 0 0 0 1px {K["filet"]}',
                icone('chercher', K['legende'], 15),
                '<label style="flex: 1; display: flex"><span style="position: absolute; width: 1px; height: 1px; '
                'overflow: hidden; clip-path: inset(50%)">Chercher un son</span>'
                f'<input type="text" placeholder="Chercher un son, un caractère…" style="flex: 1; background: none; '
                f'border: 0; outline: 0; font: inherit; font-size: 13px; color: {K["texte"]}"></label>')
    milieu = carte(PILE(10, cherche, tuiles), 'padding: 12px; width: 526px; flex: none')
    le = [x for x in SOLOS if x[0] == choisi][0]
    variations = D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px',
                   *[B(f'height: 40px; border-radius: 8px; background: {mel(K["panneau"], c, .5 if k == 2 else .16)}; '
                       f'display: flex; align-items: center; justify-content: center'
                       f'{"; outline: 2px solid " + K["blanc"] + "; outline-offset: 1px" if k == 2 else ""}',
                       forme([max(4, (v * (37 + 11 * k)) % 97) for v in le[4][:11]], 46, 20,
                             K['blanc'] if k == 2 else c), nom=f'Variation {k + 1}', tenu=(k == 2))
                     for k in range(8)])
    varier = carte(PILE(8, RANG(8, CAP('Varier'), T('huit autour de lui', 11, 500, K['legende']), RESSORT(),
                                bouton('Encore', 'de', None, False, 24, taille=11)), variations,
                        ligne_reglage('Écart', glissiere(.25, c, 110), '25' + FINE + '%')),
                   'padding: 12px 14px; flex: 1; min-width: 0', K['panneau'], 12)
    cw, ch = 262, 132
    px, py = cw * .6, ch * .36
    croix = (ligne(px, 8, px, ch - 8, K['filet']) + ligne(8, py, cw - 8, py, K['filet'])
             + trait([(20, ch - 20), (px * .6, ch * .62), (px, py)], c, 1.6, .7) + rond(px, py, 9, K['blanc'], c, 3)
             + mot(12, 18, 'Siffleur', K['second'], 11, 600) + mot(cw - 12, 18, 'Ocarina', K['second'], 11, 600, 'end')
             + mot(12, ch - 10, 'Flûte', K['second'], 11, 600) + mot(cw - 12, ch - 10, 'Ondes', K['second'], 11, 600, 'end'))
    croiser = carte(PILE(8, RANG(8, CAP('Croiser'), T('quatre sons, un point', 11, 500, K['legende'])),
                         ecran(cw, ch, croix),
                         D('display: flex; justify-content: space-between',
                           *[D('display: flex; align-items: baseline; gap: 3px', T(n, 10.5, 560, K['legende']),
                               T(v, 12, 680, K['blanc'])) for n, v in (('Siff.', '31 %'), ('Ocar.', '42 %'),
                                                                      ('Flûte', '11 %'), ('Ondes', '16 %'))])),
                    'padding: 12px 14px; flex: none', K['panneau'], 12)
    droite = carte(PILE(10,
                        D('display: flex; align-items: center; gap: 12px',
                          D(f'width: 64px; height: 48px; border-radius: 10px; background: {mel(K["panneau"], c, .26)}; '
                            f'display: flex; align-items: center; justify-content: center; flex: none',
                            forme(le[4], 48, 26, c)),
                          PILE(1, RANG(8, T(le[0], 20, 740, K['blanc']), puce('Solos', c, h=20, taille=10)),
                               T(le[1] + ' · tu l’entends dans la boucle', 12, 500, K['legende'])), RESSORT(),
                          bouton('Garder dans mes sons', 'etoile', None, False, 34, taille=12),
                          bouton('Choisir', 'coche', c, True, 34, 'width: 110px', taille=14)),
                        RANG(8, CAP('La carte'), T('265 sons : les voisins se ressemblent', 11, 500, K['legende']),
                             RESSORT(), T('autour de lui', 11, 500, K['legende']), glissiere(.3, c, 90)),
                        carte_des_sons(c, 596, 424, choisi),
                        D('display: flex; gap: 10px', varier, croiser)),
                   'padding: 14px; flex: 1; min-width: 0')
    tete = D('display: flex; align-items: center; gap: 14px; height: 40px; flex: none',
             tuile_piste(piste), T('Les sons', 22, 740, K['blanc'], 'letter-spacing: -.01em'),
             T('pour la Mélodie, à la place de Lead chant', 13, 500, K['legende']), RESSORT(),
             touche('↑'), touche('↓'), T('écouter', 11, 500, K['legende']), touche('↵', None, 26),
             T('choisir', 11, 500, K['legende']), bouton('Fermer', None, None, False, 34))
    return fenetre(tete + D('display: flex; gap: 12px; flex: 1; min-height: 0', gauche, milieu, droite), lieu=None,
                   complet=True, apc=True, mini=True)


# --- Reprendre un morceau de la DS -----------------------------------------------------------------

PROJETS_DS = [('Démo', '124,0', 'B majeur', '6', '21 déc.'), ('Marée basse', '96,0', 'D mineur', '4', '20 déc.'),
              ('Acide', '138,0', 'A mineur', '5', '20 déc.'), ('Verger', '104,0', 'G majeur', '3', '18 déc.'),
              ('Petit matin', '88,0', 'F majeur', '4', '17 déc.'), ('Tunnel', '130,0', 'C# mineur', '6', '14 déc.'),
              ('Phosphore', '126,0', 'F# mineur', '2', '13 déc.'), ('Kermesse', '118,0', 'C majeur', '4', '9 déc.'),
              ('Rond-point', '120,0', 'E mineur', '1', '7 déc.'), ('Nuit blanche', '128,0', 'G mineur', '8', '5 déc.')]
STYLE_TABLE = ('.t { border-collapse: separate; border-spacing: 0; overflow: clip; width: 100% }\n'
               '.t tbody tr:last-child th, .t tbody tr:last-child td { border-bottom: 0 }\n')


def table_projets(choisi=0):
    def th(t, w, droite=False):
        return (f'<th scope="col" style="width: {w}%; text-align: {"right" if droite else "left"}; padding: 0 12px 9px; '
                f'font-size: 11px; font-weight: 600; color: {K["legende"]}; border-bottom: 1px solid {K["filet"]}">'
                f'{t}</th>')
    lignes = ''
    for k, (nom, tempo, ton, scenes, quand) in enumerate(PROJETS_DS):
        on = k == choisi
        fond = f'background: {mel(K["facade"], K["rose"], .2)}; ' if on else ''
        bord = f'border-bottom: 1px solid {K["filet"]}; '

        def td(t, g=500, c=None, droite=False):
            return (f'<td style="{fond}{bord}padding: 0 12px; height: 46px; font-size: 13px; font-weight: {g}; '
                    f'color: {c or K["second"]}; text-align: {"right" if droite else "left"}">{t}</td>')
        lignes += (f'<tr><th scope="row" style="{fond}{bord}padding: 0 12px; height: 46px; font-size: 14px; '
                   f'font-weight: 680; color: {K["blanc"]}; text-align: left">{nom}</th>'
                   + td(tempo, 560) + td(ton) + td(scenes, 500, None, True) + td(quand, 500, K['legende'], True)
                   + '</tr>')
    return (f'<table class="t"><thead><tr>{th("Projet", 34)}{th("Tempo", 16)}{th("Tonalité", 22)}'
            f'{th("Scènes", 12, True)}{th("Modifié", 16, True)}</tr></thead><tbody>{lignes}</tbody></table>')


def importer():
    tete = D('display: flex; align-items: center; gap: 18px; height: 40px; flex: none',
             T('Reprendre un morceau de la DS', 22, 740, K['blanc'], 'letter-spacing: -.01em'),
             segments(['La carte R4', 'Un dossier'], 0, None, 34, 13), RESSORT(),
             RANG(7, icone('cadenas', K['legende'], 13), T('La carte n’est jamais modifiée', 12, 500, K['legende'])),
             bouton('Fermer', None, None, False, 34))
    gauche = carte(PILE(14, RANG(12, D(f'width: 40px; height: 40px; border-radius: 11px; background: {K["releve"]}; '
                                       f'display: flex; align-items: center; justify-content: center',
                                       icone('carte', K['cyan'], 20, 1.7)),
                                 PILE(2, T('Carte de la R4', 16, 700, K['blanc']),
                                      T('takotakt / projets', 12, 500, K['legende'])), RESSORT(),
                                 puce('13 projets', K['cyan'], h=24, taille=12)),
                        table_projets()), 'padding: 18px 16px 8px; width: 640px; flex: none')
    arrivees = ''
    for i in range(5):
        c = COUL[i]
        arrivees += D(f'display: flex; align-items: center; gap: 12px; height: 50px; padding: 0 14px; '
                      f'border-radius: 12px; background: {K["panneau"]}',
                      voyant(c, True, 10), T(PISTES[i], 14, 680, K['blanc'], 'width: 76px'),
                      T(['Flûte', 'd’après Reese', 'd’après Chœur', 'Lead chant', 'Rond, Claire, 808'][i], 13, 500,
                        K['legende'], 'width: 150px'),
                      icone('fleche', K['legende'], 14),
                      forme(FORMES[SONS[i]], 60, 22, c), T(SONS[i], 13, 620, K['blanc']),
                      RESSORT(), puce('poussé' if i < 4 else 'tel quel', c if i < 4 else None, h=22))
    droite = carte(PILE(0,
                        D('display: flex; align-items: flex-end; gap: 14px',
                          PILE(4, T('Démo', 30, 760, K['blanc'], 'letter-spacing: -.02em; line-height: 34px'),
                               T('demo.sds · 124,0 BPM · B majeur · 6 scènes', 13, 500, K['legende'])),
                          RESSORT(), bouton('Écouter', 'lecture', None, False, 38, taille=14)),
                        D('height: 16px'),
                        D('display: flex; gap: 6px', *[D(f'height: 34px; padding: 0 13px; border-radius: 9px; '
                                                         f'background: {mel(K["panneau"], K["rose"], .3)}; display: flex; '
                                                         f'align-items: center; gap: 8px; flex: {dur} 1 0',
                                                         T(nom, 14, 720, mel(K['rose'], K['blanc'], .5)),
                                                         T(f'{dur // 4} mes.', 11, 600, mel(K['rose'], K['blanc'], .2)))
                                                       for (nom, deg, t0, dur, notes) in ACCORDS]),
                        D('height: 18px'),
                        RANG(10, CAP('Ses sons arrivent'), RESSORT(),
                             segments(['Tels quels', 'Poussés'], 1, None, 32, 13)),
                        T('Tels quels : le son exact de la console. Poussés : le même, par le moteur de l’Atelier, plus '
                          'large et plus propre.', 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px; '
                                                                             'margin-top: 6px'),
                        D('height: 12px'), PILE(8, arrivees), RESSORT(),
                        RANG(10, T('Ses accords, ses pas et ses scènes arrivent tels quels.', 13, 500, K['legende']),
                             RESSORT(), bouton('Reprendre ce morceau', 'entrer', K['rose'], True, 44, taille=15)),
                        plus='height: 100%'), 'padding: 22px 22px 20px; flex: 1; min-width: 0')
    return fenetre(tete + D('display: flex; gap: 12px; flex: 1; min-height: 0', gauche, droite), lieu=None,
                   apc=True, mini=True)


# --- Le système : ce que toutes ces maquettes partagent ---------------------------------------------

HS = 1300


def titre_sys(t, sous=''):
    return PILE(4, T(t, 24, 740, K['blanc'], 'letter-spacing: -.015em'),
                T(sous, 14, 500, K['legende']) if sous else '')


def pastille_coul(nom, c, role, w=150):
    return PILE(8, D(f'height: 54px; border-radius: 12px; background: {c}'),
                PILE(2, T(nom, 13, 680, K['blanc']), T(role, 12, 500, K['legende'], 'white-space: normal; '
                                                                                 'line-height: 16px')),
                plus=f'width: {w}px; flex: none')


def systeme():
    huit = D('display: flex; gap: 10px',
             *[D(f'flex: 1 1 0; height: 64px; border-radius: 12px; background: {COUL[i]}; display: flex; '
                 f'flex-direction: column; justify-content: center; padding: 0 14px',
                 T(str(i + 1), 11, 750, K['encre']), T(COLONNES[i], 15, 740, K['encre'])) for i in range(8)])
    comptes = D('display: flex; gap: 10px',
                *[D(f'flex: 1 1 0; border-radius: 12px; background: {K["panneau"]}; padding: 12px 14px; display: flex; '
                    f'align-items: baseline; gap: 8px', T(n, 22, 760, K['blanc']), T(q, 13, 500, K['legende']))
                  for n, q in (('8', 'colonnes'), ('8', 'scènes'), ('8', 'fûts'), ('8', 'macros par son'),
                               ('8', 'rangées de notes'), ('8 × 8', 'pas, sur les pads'), ('4 × 8', 'réglages par page'))])
    lieux_ = D('display: flex; gap: 10px',
               *[D(f'flex: 1 1 0; border-radius: 12px; background: {K["panneau"]}; padding: 14px 16px; display: flex; '
                   f'flex-direction: column; gap: 5px',
                   RANG(8, T(n, 17, 740, K['blanc']), puce(m, None, h=20, taille=10)),
                   T(q, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'),
                   T(av, 11.5, 560, K['discret'], 'white-space: normal; line-height: 16px'))
                 for n, m, q, av in (
                     ('Composer', 'simple', 'La boucle : les accords, les cinq pistes, une grille pour écrire, le son en '
                      'huit macros.', 'avant : Pas, et la grille de l’onglet Son de la batterie'),
                     ('Jouer', 'simple', 'Le morceau : les scènes sur les huit colonnes, les volumes, le live.',
                      'avant : les scènes au bas de Pas, le Mixage'),
                     ('Sculpter', 'complet', 'Le son, rangée par rangée : source, filtres, mouvement, effets.',
                      'avant : Son, Modulation, Effets, Batterie'),
                     ('Mixer', 'complet', 'Huit tranches, leurs chaînes d’effets, la sortie.', 'avant : Mixage'))])
    couleurs = D('display: flex; gap: 14px',
                 pastille_coul('Rose', K['rose'], 'L’accent de l’app, et la piste Accords.'),
                 pastille_coul('Les pistes', COUL[3], 'Chaque piste a sa teinte ; ce qu’elle touche la prend.'),
                 pastille_coul('Citron', K['citron'], 'Le live, ce qui bouge, un verrou.'),
                 pastille_coul('Vert', K['vert'], 'La lecture, ce qui joue.'),
                 pastille_coul('Rouge', K['rouge'], 'Coupé, ou ● : garder ce qu’on joue.'),
                 pastille_coul('Blanc', K['blanc'], 'Ce qu’on tient, et ce que tient un contrôleur.'),
                 pastille_coul('Encre', K['panneau'], 'Les fonds : nuit, écran, façade, panneau.'))
    c = COUL[4]
    etats = D('display: flex; gap: 18px; align-items: flex-end',
              *[PILE(8, pad(56, 34, *a, **k), T(n, 12, 560, K['second']), plus='align-items: center')
                for n, a, k in (('éteint', (None,), {}), ('un temps', (None,), {'temps': True}),
                                ('la lecture y passe', (None,), {'joue': True}), ('doux', (c, P_), {}),
                                ('moyen', (c, M_), {}), ('fort', (c, F), {}), ('la suite d’une note', (c,), {'queue': True}),
                                ('tenu', (c, F, True), {}), ('verrouillé', (c, F), {'verrou': True}),
                                ('où tomberait la note', (None,), {'fantome': c}))])
    elements = D('display: flex; gap: 34px; align-items: center',
                 molette('Brillance', '62' + FINE + '%', .62, COUL[3], 44, 84, no=1),
                 petit_fader('Volume', '−6,0' + FINE + 'dB', .66, COUL[3]),
                 PILE(6, fader_droit(.38, K['citron'], 96), T('Écho', 12, 600, K['second']), plus='align-items: center'),
                 PILE(10, RANG(8, bouton('Exporter', 'sortir', K['rose'], True), bouton('Idées', 'de'),
                               bouton('', 'corbeille', nom='Effacer')),
                      RANG(8, segments(['Doux', 'Moyen', 'Fort'], 2, COUL[3]), pastilles(['Simple', 'Complet'], 0,
                                                                                        K['rose']))),
                 PILE(10, D('position: relative; width: 190px; height: 20px', etiquette('APC · les pads', 0)),
                      D('position: relative; width: 190px; height: 20px', etiquette('MiniLab · les 8 molettes', 0))),
                 D('position: relative; width: 150px; height: 60px; margin-left: 10px',
                   D(f'position: absolute; left: 6px; top: 6px; width: 138px; height: 48px; border-radius: 8px; '
                     f'background: {K["panneau"]}'), repere_apc(138, 48, 'APC', droite=False)))
    regles = D('display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px',
               *[D(f'border-radius: 12px; background: {K["panneau"]}; padding: 14px 16px; display: flex; '
                   f'flex-direction: column; gap: 4px', T(t, 14, 700, K['blanc']),
                   T(x, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'))
                 for t, x in (('Une seule piste est choisie', 'La même à l’écran et sur chaque contrôleur. Tout ce qui '
                               'la touche prend sa teinte.'),
                              ('L’écran et le matériel montrent la même chose', 'Huit colonnes, huit rangées : ce '
                               'qu’il y a sur les pads est ce qu’entourent les coins blancs.'),
                              ('Un contrôleur garde son rôle', 'L’APC écrit, le MiniLab joue, la BCR32 sculpte. Seul '
                               'ou non, rien ne change de place.'),
                              ('Simple n’enlève rien', 'Le mode simple range le détail. Un morceau fait en simple '
                               's’ouvre en complet, et l’inverse.'),
                              ('Des mots courts', 'Un nom, une valeur dans sa vraie unité. Pas de phrase là où un '
                               'mot suffit.'),
                              ('Des cibles larges', 'Un pad fait 56 × 34 au moins, un bouton 26 de haut. Glisser '
                               'peint, un clic pose.'))])
    return D(f'width: {W}px; height: {HS}px; box-sizing: border-box; padding: 52px 60px; overflow: hidden; '
             f'background: {K["facade"]}; color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; '
             f'font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; display: flex; '
             f'flex-direction: column; gap: 34px',
             PILE(14, D('display: flex; align-items: center; gap: 14px', logo(34),
                        T('La grille de 8', 40, 780, K['blanc'], 'letter-spacing: -.03em')),
                  huit, comptes),
             PILE(14, titre_sys('Quatre lieux, deux modes', 'Des verbes, pas des modules. Simple montre les deux '
                                                             'premiers ; Complet, les quatre.'), lieux_),
             PILE(14, titre_sys('Les couleurs disent un rôle'), couleurs),
             PILE(14, titre_sys('Le pad, dans tous ses états'), etats),
             PILE(14, titre_sys('Ce qu’on touche'), elements),
             PILE(14, titre_sys('Six règles'), regles))


# --- La toile -------------------------------------------------------------------------------------

ECRANS = [
    # (fichier, titre, page, rang, fabrique)
    ('Main', 'Composer : la batterie', 'simple', 0, lambda: composer(4)),
    ('ComposerMelodie', 'Composer : la mélodie', 'simple', 0, lambda: composer(3)),
    ('ComposerBasse', 'Composer : la basse suit les accords', 'simple', 0, lambda: composer(1)),
    ('ComposerArpege', 'Composer : l’arpège', 'simple', 0, lambda: composer(2)),
    ('ComposerAccords', 'Composer : la piste des accords', 'simple', 0, lambda: composer(0)),
    ('Accord', 'Choisir un accord dans la tonalité', 'simple', 1, composer_accord),
    ('Sons', 'Choisir un son', 'simple', 1, composer_sons),
    ('Jouer', 'Jouer : les scènes, les faders', 'simple', 1, jouer),
    ('Exporter', 'Exporter', 'simple', 1, jouer_export),
    ('Depart', 'Le départ', 'simple', 1, depart),
    ('Duo', 'Le duo : qui fait quoi', 'controleurs', 0, carte_duo),
    ('ComposerDuo', 'Composer avec le duo', 'controleurs', 0, composer_duo),
    ('JouerDuo', 'Jouer avec le duo', 'controleurs', 0, jouer_duo),
    ('Apc', 'APC mini : seule, et Shift', 'controleurs', 1, carte_apc),
    ('Minilab', 'MiniLab 3 : seul', 'controleurs', 1, carte_minilab),
    ('Bcr', 'BCR32 : quand elle sera là', 'controleurs', 1, carte_bcr),
    ('Manettes', 'Réglages : ce qui est branché', 'controleurs', 1, reglages_manettes),
    ('ComposerComplet', 'Composer, en complet : le rouleau, les voies, les verrous', 'complet', 0, composer_complet),
    ('JouerComplet', 'Jouer, en complet : le déroulé, les huit fûts', 'complet', 0, jouer_complet),
    ('Mixer', 'Mixer : huit tranches, le live, la sortie', 'complet', 0, mixer),
    ('SonsComplet', 'Les sons, en complet : la carte, varier, croiser', 'complet', 0, sons_complet),
    ('Importer', 'Reprendre un morceau de la DS', 'complet', 0, importer),
    ('Sculpter', 'Sculpter : l’essentiel du son', 'complet', 1, lambda: sculpter(3, 0)),
    ('SculpterSource', 'Sculpter : la source', 'complet', 1, lambda: sculpter(3, 1)),
    ('SculpterFiltres', 'Sculpter : les filtres, les enveloppes', 'complet', 1, lambda: sculpter(3, 2)),
    ('SculpterMouvement', 'Sculpter : le mouvement, les fils', 'complet', 1, lambda: sculpter(3, 3)),
    ('SculpterEffets', 'Sculpter : la chaîne d’effets', 'complet', 1, lambda: sculpter(3, 4)),
    ('SculpterFut', 'Sculpter : un fût de la batterie', 'complet', 1, lambda: sculpter(4, 1)),
    ('Systeme', 'La grille de 8 : le système', 'systeme', 0, systeme),
]
PAGES = [('simple', 'Mode simple'), ('controleurs', 'Contrôleurs'), ('complet', 'Mode complet'),
         ('systeme', 'Le système')]
TITRES_RANGS = {
    ('simple', 0): 'Composer : la boucle sous les yeux, une grille pour l’écrire',
    ('simple', 1): 'Les accords, les sons, les scènes, l’export, le départ',
    ('controleurs', 0): 'Le duo : l’APC écrit, le MiniLab joue',
    ('controleurs', 1): 'Chaque contrôleur, seul ; ce qui est branché',
    ('complet', 0): 'Le mode complet : les mêmes lieux, tout le détail',
    ('complet', 1): 'Sculpter : le fil du son, une rangée de huit réglages par étage',
}
CREEE = '2026-12-23T12:00:00Z'       # la naissance de la toile, qu'un renvoi garde
HAUTEURS = {'Systeme': HS}
STYLES = {'Importer': STYLE_TABLE, 'SculpterMouvement': STYLE_TABLE}


def toile():
    boards, ordre, notes = {}, [], {}
    places = {}
    for (nom, titre, page, rang, _) in ECRANS:
        i = places.setdefault((page, rang), 0)
        places[(page, rang)] += 1
        boards[f'{nom}.dc.html'] = {'x': i * (W + 80), 'y': rang * (H + 420), 'w': W, 'h': HAUTEURS.get(nom, H),
                                    'title': titre, 'page': page, 'radius': 12}
        ordre.append(f'{nom}.dc.html')
    for (page, rang), texte in TITRES_RANGS.items():
        n = places.get((page, rang), 1)
        notes[f'{page}{rang + 1}'] = {'x': 0, 'y': rang * (H + 420) - 300, 'text': texte, 'kind': 'title1',
                                      'maxW': n * (W + 80) - 80, 'page': page}
    return {'v': 3, 'createdOnFiles': {'v': 1, 'at': CREEE},
            'title': 'TakoTakt Atelier — la nouvelle interface',
            'launch': {'view': 'canvas', 'page': 'simple'},
            'pages': [{'id': i, 'name': n} for i, n in PAGES],
            'boards': boards, 'order': ordre, 'notes': notes, 'designSystems': []}


CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def donnees():
    """Le morceau que montrent les maquettes, tel que les écrans le dessinent : de quoi en faire un projet."""
    return {
        'quoi': "Le morceau des maquettes de la nouvelle interface (outils/maquettes_grille_base.py). "
                "Les pas se comptent de 0 ; une force vaut 1 (fort), 0,72 (moyen) ou 0,45 (doux).",
        'tempo': TEMPO, 'tonalite': TONALITE, 'gamme': GAMME,
        'accords': [{'nom': n, 'degre': d, 'depart_temps': t, 'duree_temps': l, 'notes': notes.split()}
                    for (n, d, t, l, notes) in ACCORDS],
        'colonnes': COLONNES, 'pistes': PISTES, 'futs': FUTS, 'modeles': MODELES,
        'sons': [{'piste': PISTES[i], 'nom': SONS[i], 'description': DESCRIPTIONS[i], 'famille': FAMILLES_SON[i],
                  'macros': [{'nom': n, 'valeur': v} for (n, v) in MACROS[i]]} for i in range(5)],
        'volumes_db': VOLUMES, 'niveaux': NIVEAUX, 'echos': ECHOS, 'reverbes': REVERBES,
        'batterie': [{'fut': FUTS[i], 'modele': MODELES[i],
                      'frappes': [{'pas': p, 'force': f} for p, f in sorted(BATTERIE[i].items())]}
                     for i in range(8)],
        'melodie': {'premiere_note': 'B3', 'rangees': 'les huit notes de la gamme, de bas en haut',
                    'notes': [{'pas': p, 'rangee': r, 'duree': n, 'force': f} for (p, r, n, f) in MELODIE]},
        'basse': {'degres': DEGRES, 'notes': [{'pas': p, 'degre': DEGRES[d], 'duree': n, 'force': f}
                                              for (p, d, n, f) in BASSE]},
        'arpege': {'sens': 'Monte', 'octaves': 2, 'pas_muets_par_mesure': sorted(ARPEGE_MUETS)},
        'accords_pas': [{'pas': p, 'duree': n, 'force': f} for (p, n, f) in ACC_PAS],
        'scenes': [{'nom': n, 'mesures': m, 'jouent': dict(zip(COLONNES, j))} for (n, m, j) in SCENES],
        'live': {'faders': [{'nom': n, 'dose': v} for (n, v) in LIVE],
                 'pads': [{'nom': p[0], 'quoi': p[2]} for p in PADS_LIVE]},
    }


def photographier(noms):
    """Chaque aperçu en PNG, par Chrome sans fenêtre : pour regarder les écrans avant de les envoyer."""
    photos = os.path.join(SORTIE, 'photos')
    os.makedirs(photos, exist_ok=True)
    profil = os.path.join(SORTIE, 'chrome')
    for nom, w, h in noms:
        subprocess.run([CHROME, '--headless=new', f'--user-data-dir={profil}', '--hide-scrollbars',
                        '--force-device-scale-factor=1', f'--window-size={w},{h}', '--virtual-time-budget=6000',
                        f'--screenshot={os.path.join(photos, nom + ".png")}',
                        'file://' + os.path.join(SORTIE, 'apercu', nom + '.html')],
                       check=True, capture_output=True)
        print('photo', nom)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    faits = []
    for (nom, titre, page, rang, f) in ECRANS:
        if args and not any(nom.startswith(a) for a in args):
            continue
        ecrire(nom, titre, f(), h=HAUTEURS.get(nom, H), style=STYLES.get(nom, ''))
        faits.append((nom, W, HAUTEURS.get(nom, H)))
        print(nom)
    with open(os.path.join(SORTIE, 'project', 'canvas.json'), 'w') as fh:
        json.dump(toile(), fh, ensure_ascii=False, indent=1)
    with open(os.path.join(SORTIE, 'donnees.json'), 'w') as fh:
        json.dump(donnees(), fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    if '--photos' in sys.argv:
        photographier(faits)
