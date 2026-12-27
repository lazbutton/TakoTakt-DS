#!/usr/bin/env python3
# TakoTakt Atelier : les maquettes de la version Mac (Electron), avant tout
# code. Écrit dans build/maquettes-mac/ :
#   project/        un fichier .dc.html par écran et canvas.json, la toile Design
#   apercu/         les mêmes écrans, à ouvrir dans un navigateur
#
#   python3 outils/maquettes_mac.py [écran…]
#
# Les écrans montrent la démo de la DS : ses accords, ses pas, ses réglages et
# la forme de ses fûts viennent du cœur lui-même (maquettes_mac_faits.c), et les
# courbes se calculent avec les lois de son moteur. Seul ce que l'Atelier ajoute
# est inventé.

import math
import random
import sys

from maquettes_mac_base import *


def cx(h):
    """Des harmoniques en nombres complexes, x = Im Σ C·e^(2πikφ)."""
    return [a * complex(math.cos(p), math.sin(p)) for a, p in h]


def norme(c):
    m = max(abs(sum((z * complex(math.cos(2 * math.pi * k * i / 256), math.sin(2 * math.pi * k * i / 256))).imag
                    for k, z in enumerate(c, 1) if z)) for i in range(256)) or 1
    return [z / m for z in c]


def decaler(c, octave, n=48):
    """La même onde, « octave » fois plus haut dans la suite des harmoniques."""
    r = [0j] * n
    for k, z in enumerate(c, 1):
        if k * octave <= n:
            r[k * octave - 1] = z
    return r


def valeur_c(c, phi):
    return sum((z * complex(math.cos(2 * math.pi * k * phi), math.sin(2 * math.pi * k * phi))).imag
               for k, z in enumerate(c, 1) if abs(z) > 1e-4)


def onde_c(c, n, cycles, phase=0.):
    return [valeur_c(c, phase + cycles * i / (n - 1)) for i in range(n)]


# --- Son : la piste Accords, la Flûte de la démo poussée dans l'Atelier --------

F0 = 440 * 2 ** ((59 - 69) / 12)        # B2, la fondamentale du Bm7 de la démo

FLUTE = dict(
    o1=norme(cx(harmo('sinus'))),
    o2=decaler(norme(cx(harmo('tri'))), 2),
    o3=norme(cx(harmo('voyelle', pos=.38, f0=F0))),
)
FLUTE['mel'] = [.88 * a + .12 * b + .22 * d for a, b, d in zip(FLUTE['o1'], FLUTE['o2'], FLUTE['o3'])]


def filtre_flute(f):
    """Passe-bas à 3,3 kHz (la coupure 95 de la DS), puis 40 % de formants."""
    return reponse(f, 'bas', coupure_hz(95), 2.) * (.6 + .4 * formant(f, .35) * 1.6)


def fil(c, actif=2):
    """Le fil : le son traverse la fenêtre, et l'on voit sa forme à chaque étage."""
    largeurs = [('Oscillateurs', '3', 322), ('Mélange', 'Mix', 164), ('Filtres', 'en série', 186),
                ('Ampli', '', 192), ('Effets', '4', 192), ('Sortie', en_db(crete(0)), 144)]
    ym = 39
    d = ''
    x = 0
    bornes = []
    for i, (_, _, w) in enumerate(largeurs):
        bornes.append((x, x + w))
        x += w
    a, b = bornes[actif]
    d += rec(a + 1, 1, b - a - 2, 98, mel(K['ecran'], c, .13), 8)
    # Les trois oscillateurs, chacun son fil, puis leur rencontre
    ys = [16, 39, 62]
    for i, (o, cyc, t) in enumerate((('o1', 3, 1.), ('o2', 3, .72), ('o3', 3, .5))):
        coul = mel(K['ecran'], c, t)
        pts = [(12, ys[i]), (34, ys[i])]
        amp = 10
        n = 130
        pts += [(34 + 196 * k / (n - 1), ys[i] - amp * v * min(1, k / 8, (n - 1 - k) / 8))
                for k, v in enumerate(onde_c(FLUTE[o], n, cyc))]
        for k in range(1, 15):
            u = k / 14
            s = u * u * (3 - 2 * u)
            pts.append((230 + 84 * u, ys[i] + (ym - ys[i]) * s))
        d += trait(pts, coul, 1.8)
        d += rond(12, ys[i], 2.6, coul)
    # Un seul fil, de la rencontre à la sortie
    x0 = 314
    pts = [(x0, ym)]
    amp = 27

    def passage(xa, xb, ys_, garde=8):
        n = len(ys_)
        for k, v in enumerate(ys_):
            bord = min(1, k / garde, (n - 1 - k) / garde)
            pts.append((xa + (xb - xa) * k / (n - 1), ym - amp * v * bord))
    passage(334, 476, onde_c(norme(FLUTE['mel']), 150, 2.5))
    pts.append((496, ym))
    fil_ = norme([z * filtre_flute(k * F0) for k, z in enumerate(FLUTE['mel'], 1)])
    passage(500, 660, onde_c(fil_, 150, 2.5))
    pts.append((680, ym))
    env = [adsr(t * 620 / 300, 38, 160, .87, 78, 430) for t in range(301)]
    passage(686, 846, [e * .96 * math.sin(2 * math.pi * k / 300 * 26) for k, e in enumerate(env)], 1)
    pts.append((868, ym))
    ech = []
    for t in range(341):
        ms = t * 1500 / 340
        v = sum(g * adsr(ms - r, 38, 160, .87, 90, 210) for r, g in ((0, 1), (363, .5), (726, .27), (1089, .14)))
        ech.append(min(v, 1) * .96 * math.sin(2 * math.pi * t / 340 * 34))
    passage(878, 1042, ech, 1)
    pts += [(1066, ym), (1086, ym)]
    d += trait(pts, c, 1.8)
    # La sortie : deux niveaux
    for r, n in enumerate((15, 14)):
        for k, t in enumerate(teintes_niveau(18, 18)):
            d += rec(1092 + k * 5.2, ym - 9 + r * 11, 3.6, 7, t if k < n else K['releve'], 1)
    noms = ''
    for i, (nom, quoi, w) in enumerate(largeurs):
        ici = i == actif
        noms += (f'<button type="button" style="width: {w}px; flex: none; height: 100px; box-sizing: border-box; '
                 f'padding: 0 0 8px {36 if nom == "Sortie" else 13}px; display: flex; align-items: flex-end; gap: 7px">'
                 f'{cap(nom, K["blanc"] if ici else K["legende"])}'
                 f'{sp(quoi, 11, 500, K["second"] if ici else K["legende"]) if quoi else ""}</button>')
    return (f'<div style="position: relative; height: 100px; flex: none; overflow: hidden; '
            f'{fond_ecran("11px")}">{svg(1200, 100, d, "position: absolute; left: 0; top: 0")}'
            f'<div style="position: absolute; inset: 0; display: flex">{noms}</div></div>')


def ecran_onde(w, h, c, coul, cycles=2., copies=(), haut=34, bas=14):
    """Une onde dans son écran ; « copies » : les voix de l'unisson, décalées."""
    ym, a = (haut + h - bas) / 2, (h - haut - bas) / 2 - 2
    d = ligne(12, ym, w - 12, ym, K['bord'], 1)
    n = 120
    for dec, op in copies:
        d += trait([(12 + (w - 24) * k / (n - 1), ym - a * v) for k, v in enumerate(onde_c(c, n, cycles, dec))],
                   mel(K['ecran'], coul, op), 1.4)
    pts = [(12 + (w - 24) * k / (n - 1), ym - a * v) for k, v in enumerate(onde_c(c, n, cycles))]
    d += aire(pts, ym, coul, .13) + trait(pts, coul, 2.2)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_table(w, h, coul, pos, nom='voyelle', f0=F0, plage=None):
    """Une table d'ondes en relief : ses images de l'avant à l'arrière, celle qu'on entend allumée."""
    d = ''
    n, m = 15, 90
    x0, x1 = 14, w - 78
    ya, dy, dx = h - 24, 3.9, 4.3
    ici = pos * (n - 1)
    for i in range(n - 1, -1, -1):
        c = norme(cx(harmo(nom, 32, i / (n - 1), f0=f0)))
        y = onde_c(c, m, 1.)
        pts = [(x0 + dx * i + (x1 - x0) * k / (m - 1), ya - dy * i - 13 * v) for k, v in enumerate(y)]
        dedans = plage and plage[0] * (n - 1) - .3 <= i <= plage[1] * (n - 1) + .3
        t = .42 if dedans else .24
        d += trait(pts, mel(K['ecran'], coul, t), 1.2)
    y = onde_c(norme(cx(harmo(nom, 32, pos, f0=f0))), m, 1.)
    pts = [(x0 + dx * ici + (x1 - x0) * k / (m - 1), ya - dy * ici - 13 * v) for k, v in enumerate(y)]
    d += trait(pts, coul, 2.4)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_harmoniques(w, h, coul):
    """Les harmoniques du mélange, chacune à la teinte de l'oscillateur qui la donne."""
    d = ''
    n = 30
    x0, pas = 14, (w - 28) / n
    yb = h - 12
    teintes = [coul, mel(K['ecran'], coul, .7), mel(K['ecran'], coul, .46)]
    d += ligne(12, yb + .5, w - 12, yb + .5, K['bord'], 1)
    for k in range(n):
        parts = [abs(g * FLUTE[o][k]) for o, g in (('o1', .88), ('o2', .12), ('o3', .22))]
        tot = sum(parts)
        bruit = 6 + 3 * math.sin(k * 1.7) + 2 * math.sin(k * 4.1)
        haut = max(0, (db(tot) + 54) / 54) * (h - 50)
        d += rec(x0 + k * pas, yb - bruit, pas - 3, bruit, K['releve'], 1)
        y = yb
        for p, t in zip(parts, teintes):
            hh = haut * p / tot if tot else 0
            if hh > .8:
                d += rec(x0 + k * pas, y - hh, pas - 3, hh, t, 1.5)
                y -= hh
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_filtres(w, h, coul):
    """Les deux filtres sur le spectre du son, l'un après l'autre."""
    fa, fb = 60., 16000.
    ytop, ybas = 32, h - 18

    def xf(f):
        return 14 + (w - 28) * math.log(f / fa) / math.log(fb / fa)

    def yd(v):
        return ytop + (ybas - ytop) * min(1, max(0, (17 - v) / 62))
    d = ''
    for f, t in ((100, '100'), (300, '300'), (1000, '1k'), (3000, '3k'), (10000, '10k')):
        d += ligne(xf(f), ytop, xf(f), ybas, K['filet'], 1)
        d += mot(xf(f), h - 6, t, K['legende'], 11, 500, 'middle')
    # Le spectre : les quatre notes du Bm7, leurs harmoniques passées par les filtres
    barres = {}
    for note in (59, 62, 66, 69):
        f0 = 440 * 2 ** ((note - 69) / 12)
        for k, z in enumerate(FLUTE['mel'], 1):
            f = f0 * k
            if f < fb and abs(z) > 1e-4:
                x = round(xf(f) / 3) * 3
                barres[x] = max(barres.get(x, -90), db(z * filtre_flute(f)) + 1)
    for x, v in sorted(barres.items()):
        if v > -44:
            d += rec(x - .75, yd(v), 1.6, ybas - yd(v), mel(K['ecran'], coul, .42))
    n = 170
    fs = [fa * (fb / fa) ** (k / (n - 1)) for k in range(n)]
    un = [(xf(f), yd(db(reponse(f, 'bas', coupure_hz(95), 2.)))) for f in fs]
    tout = [(xf(f), yd(db(filtre_flute(f)))) for f in fs]
    d += trait(un, mel(K['ecran'], coul, .55), 1.4)
    d += aire(tout, ybas, coul, .12) + trait(tout, coul, 2.2)
    # La coupure, et jusqu'où l'enveloppe la pousse
    xc, xe = xf(coupure_hz(95)), xf(coupure_hz(95) * 2 ** (6.75 / 12))
    yc = yd(db(reponse(coupure_hz(95), 'bas', coupure_hz(95), 2.)))
    d += ligne(xc, ytop, xc, ybas, K['blanc'], 1, '2 3')
    d += rec(xc, ybas - 3, xe - xc, 3, K['citron'], 1.5)
    d += rond(xc, yc, 8.500, K['blanc']) + mot(xc, yc + 4, '1', '#1B0A12', 11, 750, 'middle')
    xv = xf(730 * (390 / 730) ** .35)
    yv = yd(db(filtre_flute(730 * (390 / 730) ** .35)))
    d += rond(xv, yv - 0, 8.5, K['ecran'], coul, 1.6) + mot(xv, yv + 4, '2', K['blanc'], 11, 700, 'middle')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0', 'Réponse des filtres sur le spectre du son')


def ecran_enveloppes(w, h, coul):
    """Les enveloppes sur une même échelle de temps ; celle qu'on règle porte ses poignées."""
    x0, x1, yh, yb = 14, w - 14, 40, h - 16
    duree = 620.
    tenue = 430.

    def courbe(*p, **k):
        return [(x0 + (x1 - x0) * i / 150, yb - (yb - yh) * adsr(duree * i / 150, *p, tenue, **k))
                for i in range(151)]
    d = ligne(12, yb + .5, w - 12, yb + .5, K['bord'], 1)
    for t in range(100, 600, 100):
        x = x0 + (x1 - x0) * t / duree
        d += ligne(x, yb - 3, x, yb, K['bord'], 1)
    d += trait(courbe(18, 160, .63, 78), mel(K['ecran'], coul, .5), 1.6)
    d += trait(courbe(260, 300, .3, 120), mel(K['ecran'], K['citron'], .7), 1.6, plus=' stroke-dasharray="1 4"')
    amp = courbe(38, 160, .87, 78)
    d += aire(amp, yb, coul, .16) + trait(amp, coul, 2.2)
    for t, v in ((38, 1.), (198, .87), (tenue, .87), (508, .0)):
        d += rond(x0 + (x1 - x0) * t / duree, yb - (yb - yh) * v, 3.6, K['ecran'], K['blanc'], 1.8)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_lfo(w, h, forme='sinus', cycles=2.):
    ym, a = h / 2 + 10, (h - 58) / 2
    c = cx(harmo(forme))
    d = ligne(12, ym, w - 12, ym, K['bord'], 1)
    n = 140
    pts = [(12 + (w - 24) * k / (n - 1), ym - a * v) for k, v in enumerate(onde_c(c, n, cycles))]
    d += aire(pts, ym, K['citron'], .1) + trait(pts, K['citron'], 2.2)
    k = 47
    d += ligne(pts[k][0], 34, pts[k][0], h - 12, mel(K['ecran'], K['citron'], .4), 1)
    d += rond(*pts[k], 4.5, K['blanc'])
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def onglets_ecran(noms, i, c):
    """De petits onglets dans la ligne de titre d'un écran."""
    b = ''.join(f'<button type="button" aria-pressed="{"true" if k == i else "false"}" '
                f'style="height: 20px; padding: 0 7px; border-radius: 5px; font-size: 12px; font-weight: 600; '
                f'color: {K["blanc"] if k == i else K["legende"]}'
                f'{"; background: " + mel(K["ecran"], c, .3) if k == i else ""}">{n}</button>'
                for k, n in enumerate(noms))
    return f'<div style="position: absolute; right: 8px; top: 8px; display: flex; gap: 1px">{b}</div>'


HE = 118        # l'écran d'un module de la page Son


def page_son():
    c = COUL[0]
    w4 = 292.5
    wf = 595
    u = FINE
    osc1 = module('Osc 1', 'Sinus', ecran_onde(w4, HE, FLUTE['o1'], c, 1.5,
                                              ((-.05, .3), (.045, .3), (-.022, .45), (.02, .45))),
                  rang(cel('Onde', 'Sinus', c=c, segs=(3, 6), premiere=True), cel('Demi-t.', '0', v=.5, centre=.5, c=c),
                       cel('Fin', '0', 'c', v=.5, centre=.5, c=c, mod=(.38, .62, .57)),
                       cel('Phase', 'Libre', c=c, segs=(0, 2)))
                  + rang(cel('Torsion', 'Non', c=c, segs=(0, 6), premiere=True), cel('Unisson', '5', 'voix', v=.27, c=c),
                         cel('Écart', '14', 'c', v=.28, c=c), cel('Stéréo', '70', '%', v=.7, c=c)), HE, c)
    osc2 = module('Osc 2', 'Triangle', ecran_onde(w4, HE, norme(cx(harmo('tri'))), mel(K['ecran'], c, .78), 3),
                  rang(cel('Onde', 'Tri.', c=c, segs=(2, 6), premiere=True),
                       cel('Demi-t.', '+12', v=.75, centre=.5, c=c),
                       cel('Fin', '0', 'c', v=.5, centre=.5, c=c, mod=(.38, .62, .57)),
                       cel('Phase', 'Libre', c=c, segs=(0, 2)))
                  + rang(cel('Torsion', 'Non', c=c, segs=(0, 6), premiere=True), cel('Unisson', 'Non', c=c, v=0),
                         cel('Écart', '0', 'c', v=0, c=c, eteint=True),
                         cel('Stéréo', '0', '%', v=0, c=c, eteint=True)), HE, c)
    osc3 = module('Osc 3', 'Voyelles', ecran_table(w4, HE, c, .38, plage=(.24, .52)),
                  rang(cel('Onde', 'Table', c=c, segs=(5, 6), premiere=True),
                       cel('Demi-t.', '0', v=.5, centre=.5, c=c),
                       cel('Fin', '+4', 'c', v=.54, centre=.5, c=c, mod=(.42, .66, .61)),
                       cel('Position', '38', '%', v=.38, c=c, mod=(.24, .52, .44)))
                  + rang(cel('Torsion', 'Pli', c=c, segs=(2, 6), premiere=True),
                         cel('Quantité', '18', '%', v=.18, c=c),
                         cel('Unisson', '3', 'voix', v=.13, c=c), cel('Écart', '9', 'c', v=.18, c=c)), HE, c)
    melange = module('Mélange', '', ecran_harmoniques(w4, HE, c),
                     rang(cel('Osc 1', '88', '%', v=.88, c=c, premiere=True), cel('Osc 2', '12', '%', v=.12, c=c),
                          cel('Osc 3', '22', '%', v=.22, c=c), cel('Sub', '0', '%', v=0, c=c))
                     + rang(cel('Bruit', '14', '%', v=.14, c=c, mod=(.14, .34, .2), premiere=True),
                            cel('Mode', 'Mix', c=c, segs=(0, 4)), cel('Jeu', 'Poly', c=c, segs=(0, 3)),
                            cel('Glisse', 'Non', v=0, c=c)), HE, c)

    def tete(n, allume=True):
        return (f'<span style="width: 26px; flex: none; display: flex; align-items: center; justify-content: center">'
                f'<span style="width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; '
                f'justify-content: center; font-size: 11px; font-weight: 700; '
                + (f'background: {K["blanc"]}; color: #1B0A12' if n == 1 else
                   f'box-shadow: inset 0 0 0 1.5px {c}; color: {K["blanc"]}') + f'">{n}</span></span>')
    filtres = module('Filtres', '', ecran_filtres(wf, HE, c)
                     + f'<div style="position: absolute; right: 8px; top: 7px">{segments(["Série", "Parallèle"], 0, c, 24)}</div>',
                     rang(tete(1), cel('Type', 'Bas 12', c=c, segs=(0, 8), premiere=True, flex=1.15),
                          cel('Coupure', '3,3', 'kHz', v=.748, c=c, mod=(.748, .8, .775), tenu=True),
                          cel('Réso', '0', '%', v=0, c=c),
                          cel('Env', '+7', 'dt', v=.55, centre=.5, c=c), cel('Suivi', '50', '%', v=.5, c=c),
                          cel('Vélo.', '31', '%', v=.31, c=c), cel('Satur.', '0', '%', v=0, c=c))
                     + rang(tete(2), cel('Type', 'Formant', c=c, segs=(6, 8), premiere=True, flex=1.15),
                            cel('Voyelle', 'A–É', '35' + u + '%', v=.35, c=c, mod=(.35, .7, .5)),
                            cel('Réso', '62', '%', v=.62, c=c), cel('Env', '0', 'dt', v=.5, centre=.5, c=c),
                            cel('Suivi', '0', '%', v=0, c=c), cel('Vélo.', '0', '%', v=0, c=c),
                            cel('Mélange', '40', '%', v=.4, c=c)), HE, c, tenu=True, style='grid-column: span 2')
    env = module('Enveloppes', '', ecran_enveloppes(w4, HE, c) + onglets_ecran(['Ampli', 'Filtre', 'Mod'], 0, c),
                 rang(cel('Délai', '0', 'ms', v=0, c=c, premiere=True), cel('Attaque', '38', 'ms', v=.39, c=c),
                      cel('Palier', '0', 'ms', v=0, c=c), cel('Déclin', '160', 'ms', v=.55, c=c))
                 + rang(cel('Maint.', '87', '%', v=.87, c=c, premiere=True), cel('Relâche', '78', 'ms', v=.47, c=c),
                        cel('Courbe', '−60', '%', v=.2, centre=.5, c=c), cel('Boucle', 'Non', c=c, segs=(0, 2))), HE, c)
    lfo = module('LFO', '', ecran_lfo(w4, HE) + onglets_ecran(['1', '2', '3', '4'], 0, K['citron']),
                 rang(cel('Forme', 'Sinus', c=K['citron'], segs=(4, 6), premiere=True),
                      cel('Vitesse', '3,8', 'Hz', v=.72, c=K['citron']),
                      cel('Synchro', 'Non', c=K['citron'], segs=(0, 2)),
                      cel('Départ', 'Libre', c=K['citron'], segs=(0, 3)))
                 + rang(cel('Montée', '240', 'ms', v=.6, c=K['citron'], premiere=True),
                        cel('Phase', '0', '°', v=0, c=K['citron']),
                        cel('Vers', f'Hauteur <span style="color: {K["citron"]}">±34</span>', 'c', v=.34,
                            c=K['citron'], flex=2.1)), HE, K['citron'])
    corps = (entete('Son', c, 'Flûte', 'modifié', 1) + fil(c)
             + f'<div style="flex: 1; min-height: 0; display: grid; '
               f'grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); '
               f'gap: 10px; padding-top: 10px">{osc1}{osc2}{osc3}{melange}{filtres}{env}{lfo}</div>')
    macros = [('Souffle', 42), ('Brillance', 58), ('Vibrato', 35), ('Voyelle', 38), ('Largeur', 70), ('Attaque', 20),
              ('Grain', 12), ('Espace', 48)]
    return fenetre(corps, 0, dock(macros, (59, 62, 66, 69), c))


# --- Modulation : la Basse, que le LFO 2 fait onduler ---------------------------

# Le dessin du LFO 2 sur une mesure : (pas, valeur), des descentes en 3-3-2
DESSIN = [(0, 0, 1.), (0, 3, .0), (3, 3, .92), (3, 6, .0), (6, 6, .8), (6, 8, .12), (8, 8, 1.), (8, 11, .0),
          (11, 11, .92), (11, 14, .0), (14, 14, .55), (14, 16, .25)]


def lfo_dessine(t):
    """La valeur du dessin au pas t (0 à 16) : chaque segment descend en courbe."""
    t = t % 16
    for (_, a, va), (_, b, vb) in zip(DESSIN[::2], DESSIN[1::2]):
        if a <= t < b:
            u = (t - a) / (b - a)
            return vb + (va - vb) * (1 - u) ** 1.9
    return 0.


def ecran_dessin(w, h, ici=1.4):
    y0, y1 = 38, h - 20
    x0, x1 = 14, w - 14

    def X(t):
        return x0 + (x1 - x0) * t / 16
    d = ''
    for i in range(17):
        d += ligne(X(i), y0 - 4, X(i), y1, K['bord'] if i % 4 == 0 else K['filet'], 1)
    for i in range(4):
        d += mot(X(i * 4) + 4, h - 6, f'3.{i + 1}', K['legende'], 11)
    d += ligne(x0, y1, x1, y1, K['bord'], 1)
    pts = []
    for (_, a, va), (_, b, vb) in zip(DESSIN[::2], DESSIN[1::2]):
        for k in range(17):
            u = k / 16
            pts.append((X(a + (b - a) * u), y1 - (y1 - y0) * (vb + (va - vb) * (1 - u) ** 1.9)))
    d += aire(pts, y1, K['citron'], .13) + trait(pts, K['citron'], 2.2)
    for _, t, v in DESSIN:
        d += rond(X(t), y1 - (y1 - y0) * v, 3.8, K['ecran'], K['blanc'], 1.8)
    d += ligne(X(ici), y0 - 4, X(ici), y1, K['vert'], 1.5)
    d += rond(X(ici), y1 - (y1 - y0) * lfo_dessine(ici), 4.5, K['citron'])
    return svg(w, h, d, 'position: absolute; left: 0; top: 0', 'LFO 2, dessiné sur une mesure')


def ecran_suiveur(w, h):
    """Le kick de la démo (mesure 3), et la courbe que le suiveur en tire."""
    d = ''
    y1 = h - 14
    x0, x1 = 14, w - 14
    kicks = [i - 32 for i, _, _ in faits()['batterie'][0]['pas'] if 32 <= i < 48]
    forme = faits()['formes'][0]['cols']
    ms_pas = 60000 / 124 / 4
    dur = 285.
    for i in range(16):
        d += ligne(x0 + (x1 - x0) * i / 16, y1 - 3, x0 + (x1 - x0) * i / 16, y1, K['bord'], 1)
    ym = (y1 + 34) / 2
    for k in kicks:
        xa = x0 + (x1 - x0) * k / 16
        lw = (x1 - x0) * dur / ms_pas / 16
        haut, bas = [], []
        for j in range(0, 60):
            lo, hi = min(forme[j * 10:j * 10 + 10]), max(forme[j * 10:j * 10 + 10])
            haut.append((xa + lw * j / 60, ym - hi / max(forme) * (y1 - 38) / 2))
            bas.append((xa + lw * j / 60, ym - lo / max(forme) * (y1 - 38) / 2))
        d += f'<path d="{chemin(haut + bas[::-1], True)}" fill="{mel(K["ecran"], K["cyan"], .62)}"></path>'
    pts = []
    n = 220
    for i in range(n + 1):
        t = 16 * i / n
        av = [t - k for k in kicks if k <= t]
        dt = min(av) * ms_pas if av else 1e9
        v = (1 - math.exp(-dt / 6)) * math.exp(-max(0, dt - 40) / 70) if dt < 1e8 else 0
        pts.append((x0 + (x1 - x0) * i / n, y1 - (y1 - 36) * v))
    d += trait(pts, K['citron'], 2)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_lien(w, h, c):
    """Ce que fait le lien choisi : la coupure, entre sa valeur et la plus haute que le LFO lui donne."""
    d = ''
    x0, x1, y0, y1 = 14, w - 14, 42, h - 22
    d += rec(x0, y0, x1 - x0, y1 - y0, K['citron'], 4, .08)
    d += ligne(x0, y0, x1, y0, mel(K['ecran'], K['citron'], .6), 1, '3 3')
    d += ligne(x0, y1, x1, y1, mel(K['ecran'], c, .8), 1, '3 3')
    pts = [(x0 + (x1 - x0) * i / 200, y1 - (y1 - y0) * lfo_dessine(16 * i / 200)) for i in range(201)]
    d += trait(pts, c, 2.2)
    d += mot(x1, y1 + 15, f'98{FINE}Hz', K['second'], 11, 600, 'end')
    d += mot(x0, y1 + 15, 'une mesure', K['legende'], 11)
    d += mot(x1 - 4, y0 + 14, f'810{FINE}Hz', K['citron'], 11, 600, 'end')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def mini_onde(nom, w=30, h=16, c='currentColor'):
    """Une petite onde, pour choisir une forme."""
    P = {'sinus': [(i / 24, math.sin(2 * math.pi * i / 24)) for i in range(25)],
         'tri': [(0, 0), (.25, 1), (.75, -1), (1, 0)],
         'scie': [(0, -1), (1, 1), (1, -1)],
         'descente': [(0, -1), (0, 1), (1, -1)],
         'carre': [(0, -1), (0, 1), (.5, 1), (.5, -1), (1, -1), (1, 1)],
         'escalier': [(0, -1), (.2, -1), (.2, -.4), (.4, -.4), (.4, .2), (.6, .2), (.6, .7), (.8, .7), (.8, 1), (1, 1)],
         'hasard': [(0, .2), (.17, .2), (.17, -.7), (.34, -.7), (.34, .9), (.5, .9), (.5, -.2), (.67, -.2), (.67, .5),
                    (.84, .5), (.84, -.9), (1, -.9)],
         'bruit': [(i / 16, ((i * 7919) % 13 - 6) / 6) for i in range(17)],
         'dessin': [(0, 1), (.2, -.9), (.2, .8), (.42, -.9), (.42, .6), (.6, -.5), (.6, 1), (1, -1)]}[nom]
    pts = [(2 + (w - 4) * x, h / 2 - (h / 2 - 2.5) * y) for x, y in P]
    return (f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" aria-hidden="true" style="display: block; '
            f'flex: none"><path d="{chemin(pts)}" fill="none" stroke="{c}" stroke-width="1.6" '
            f'stroke-linejoin="round" stroke-linecap="round"></path></svg>')


SOURCES = [('Env. filtre', 'env'), ('Env. mod', 'env2'), ('LFO 1', 'sinus'), ('LFO 2', 'dessin'), ('LFO 3', 'hasard'),
           ('Suiveur', 'suiveur'), ('Vélocité', 'velo'), ('Note', 'note'), ('Molette', 'molette'),
           ('Toucher', 'toucher'), ('Hasard', 'bruit')]
DESTINATIONS = [('Osc 1', ['Hauteur', 'Onde', 'Niveau']), ('Osc 2', ['Hauteur', 'Onde', 'Niveau']),
                ('Osc 3', ['Hauteur', 'Position', 'Niveau']), ('Filtre 1', ['Coupure', 'Réso', 'Satur.']),
                ('Filtre 2', ['Coupure', 'Mél.']), ('Ampli', ['Volume', 'Pano'])]
LIENS = {(0, 9): 14, (1, 7): 45, (1, 2): -20, (2, 3): 6, (2, 0): -6, (2, 15): 25, (3, 9): 38, (3, 10): -22, (3, 12): 24,
         (4, 7): 12, (5, 14): -45, (5, 9): -15, (6, 9): 61, (6, 14): 30, (6, 11): 18, (7, 9): 24, (8, 9): 50, (8, 0): 8,
         (9, 6): 10, (10, 3): 3, (10, 0): 3}


def mini_source(sorte):
    c = K['citron']
    if sorte in ('sinus', 'dessin', 'hasard', 'bruit'):
        return mini_onde(sorte, 34, 16, c)
    P = {'env': [(0, -1), (.06, 1), (.5, -.4), (.72, -.4), (1, -1)], 'env2': [(0, -1), (.5, 1), (.75, .1), (1, -1)],
         'suiveur': [(0, -1), (.04, 1), (.24, -1), (.5, -1), (.54, 1), (.74, -1), (1, -1)],
         'velo': [(0, -1), (1, 1)], 'note': [(0, -1), (.2, -1), (.2, -.5), (.4, -.5), (.4, 0), (.6, 0), (.6, .5), (.8, .5),
                                            (.8, 1), (1, 1)],
         'molette': [(0, -1), (.5, -.2), (1, 1)], 'toucher': [(0, -1), (.35, -.8), (.6, .8), (1, .9)]}[sorte]
    pts = [(2 + 30 * x, 8 - 5.5 * y) for x, y in P]
    return (f'<svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true" style="display: block; flex: none">'
            f'<path d="{chemin(pts)}" fill="none" stroke="{c}" stroke-width="1.6" stroke-linejoin="round" '
            f'stroke-linecap="round"></path></svg>')


def grille(c, choix=(3, 9)):
    """La grille des modulations : des pads, comme les pas de la DS. Une ligne par source, une colonne par
    réglage ; un pad allumé dit de combien."""
    lignes = ''
    tete1 = '<span style="width: 142px; flex: none"></span>'
    tete2 = '<span style="width: 142px; flex: none"></span>'
    volet = (f'<div style="position: absolute; left: 12px; top: 12px">'
             f'{segments(["Sources", "Macros"], 0, K["citron"], 28)}</div>')
    k = 0
    for nom, cols in DESTINATIONS:
        tete1 += (f'<span style="flex: {len(cols)} 1 0; min-width: 0; margin-left: 9px; '
                  f'border-bottom: 1px solid {K["bord"]}; padding-bottom: 3px">{cap(nom, c)}</span>')
        for j, col in enumerate(cols):
            ici = k == choix[1]
            tete2 += (f'<span style="flex: 1 1 0; min-width: 0; text-align: center; '
                      f'margin-left: {9 if j == 0 else 4}px">'
                      f'{sp(col, 12, 650 if ici else 500, K["blanc"] if ici else K["legende"])}</span>')
            k += 1
    for i, (nom, sorte) in enumerate(SOURCES):
        ligne_ici = i == choix[0]
        b = (f'<span style="width: 142px; flex: none; display: flex; align-items: center; gap: 9px">'
             f'{mini_source(sorte)}{sp(nom, 13, 650 if ligne_ici else 550, K["blanc"] if ligne_ici else K["texte"])}'
             f'</span>')
        k = 0
        for g, (gn, cols) in enumerate(DESTINATIONS):
            for j, col in enumerate(cols):
                v = LIENS.get((i, k))
                tenu = (i, k) == choix
                croix = ligne_ici or k == choix[1]
                if v is None:
                    dedans = ''
                    fond = mel(K['panneau'], K['blanc'], .085) if croix else mel(K['panneau'], K['ecran'], .55)
                    ombre = ''
                else:
                    w = abs(v) / 2
                    g0 = 50 if v > 0 else 50 - w
                    dedans = (
                        f'<span style="font-size: 12px; line-height: 13px; font-weight: 650; color: '
                        f'{K["citron"]}">{"+" if v > 0 else "−"}{abs(v)}</span>'
                        f'<span style="position: absolute; left: 7px; right: 7px; bottom: 3px; height: 2px; '
                        f'border-radius: 1px; background: {mel(K["panneau"], K["citron"], .3)}"><span '
                        f'style="position: absolute; left: {f1(g0)}%; width: {f1(w)}%; top: 0; height: 2px; '
                        f'border-radius: 1px; background: {K["citron"]}"></span></span>')
                    fond = mel(K['panneau'], K['citron'], .1 + abs(v) / 100 * .24)
                    ombre = ''
                if tenu:
                    ombre = f'; box-shadow: inset 0 0 0 1.5px {K["blanc"]}'
                b += (f'<button type="button" aria-label="{esc(nom)} vers {esc(gn)}, {esc(col)}'
                      f'{" : " + str(v) + " %" if v is not None else ""}" style="position: relative; flex: 1 1 0; '
                      f'min-width: 0; height: 25px; margin-left: {9 if j == 0 else 4}px; border-radius: 5px; '
                      f'background: {fond}{ombre}; display: flex; justify-content: center; padding-top: 4px; '
                      f'box-sizing: border-box">{dedans}</button>')
                k += 1
        lignes += f'<div style="display: flex; align-items: center">{b}</div>'
    return (f'<section aria-label="Grille des modulations" style="position: relative; flex: 1; min-height: 0; '
            f'{fond_facade("11px")}; padding: 10px 14px 12px; box-sizing: border-box; display: flex; '
            f'flex-direction: column; justify-content: space-between">{volet}<div style="display: flex">{tete1}</div>'
            f'<div style="display: flex; align-items: center">{tete2}</div>{lignes}</section>')


def page_modulation():
    c = COUL[1]
    y = K['citron']
    formes = ''
    for i, n in enumerate(['sinus', 'tri', 'scie', 'descente', 'carre', 'escalier', 'hasard', 'dessin']):
        ici = n == 'dessin'
        formes += (f'<button type="button" aria-label="Forme : {n}" style="width: 44px; height: 30px; '
                   f'border-radius: 7px; display: flex; align-items: center; justify-content: center; '
                   f'background: {mel(K["panneau"], y, .24) if ici else K["releve"]}">'
                   f'{mini_onde(n, 30, 16, y if ici else K["second"])}</button>')
    outils = (f'<div style="display: flex; align-items: center; gap: 5px; padding: 8px 9px 7px">{formes}'
              f'<span style="flex: 1"></span>{bouton(f"1/16", "aimant", None, False, 30, grand=12)}'
              f'{bouton("Dessiner", "crayon", None, False, 30, grand=12)}</div>')
    lfo = module('LFO 2', '', ecran_dessin(595, 122) + onglets_ecran(['1', '2', '3', '4'], 1, y),
                 rang(cel('Forme', 'Dessin', c=y, segs=(7, 8), premiere=True), cel('Vitesse', '1', 'mesure', v=.62, c=y),
                      cel('Synchro', 'Oui', c=y, segs=(1, 2)), cel('Départ', 'Mesure', c=y, segs=(2, 3)),
                      cel('Montée', '0', 'ms', v=0, c=y), cel('Lissage', '8', 'ms', v=.23, c=y),
                      cel('Stéréo', '0', '°', v=0, c=y)) + outils, 122, y, style='grid-column: span 2')
    suiveur = module('Suiveur', 'Kick', ecran_suiveur(292.5, 122),
                     rang(cel('Attaque', '2', 'ms', v=.08, c=y, premiere=True), cel('Tient', '40', 'ms', v=.4, c=y),
                          cel('Relâche', '160', 'ms', v=.55, c=y), cel('Seuil', '−18', 'dB', v=.7, c=y))
                     + rang(cel('Vers', f'Volume <span style="color: {y}">−45</span>', '%', v=.275, centre=.5, c=y,
                                premiere=True),
                            cel('Et vers', f'Coupure <span style="color: {y}">−15</span>', '%', v=.425, centre=.5,
                                c=y)), 122, y)
    lien = module('LFO 2 → Coupure', '', ecran_lien(292.5, 122, c),
                  rang(cel('Quantité', '+38', '%', v=.69, centre=.5, c=y, tenu=True, premiere=True),
                       cel('Courbe', 'Expo', c=y, segs=(1, 3)), cel('Sens', 'Haut', c=y, segs=(0, 2)),
                       cel('Via', 'Mac. 1', c=y, segs=(1, 4)))
                  + rang(cel('Minimum', '98', 'Hz', v=.2, c=c, premiere=True), cel('Maximum', '810', 'Hz', v=.53, c=c),
                         cel('Décal.', '0', '%', v=.5, centre=.5, c=y), cel('Lissage', '0', 'ms', v=0, c=y)), 122, c,
                  tenu=True)
    corps = (entete('Modulation', c, 'Reese', 'modifié', 1)
             + f'<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; '
               f'height: 264px; flex: none">{lfo}{suiveur}{lien}</div><div style="height: 10px; flex: none"></div>'
             + grille(c))
    macros = [('Wobble', 64), ('Ouverture', 40), ('Mordant', 34), ('Gras', 47), ('Glisse', 8), ('Claque', 22),
              ('Pompe', 45), ('Largeur', 15)]
    return fenetre(corps, 1, dock(macros, (47,), c))


# --- Effets : la Mélodie, et sa chaîne de huit emplacements ---------------------

def eq_cloche(f, fc, g, q):
    A = 10 ** (g / 40)
    s = 1j * f / fc
    return (s * s + s * A / q + 1) / (s * s + s / (A * q) + 1)


def eq_plateau(f, fc, g, haut):
    A = 10 ** (g / 40)
    s = 1j * f / fc
    r = math.sqrt(A) / .7
    if haut:
        return A * (A * s * s + r * s + 1) / (s * s + r * s + A)
    return A * (s * s + r * s + A) / (A * s * s + r * s + 1)


def fx_saturation(w, h, c):
    xm, ym, a = w / 2, (h + 24) / 2, (h - 46) / 2
    d = ligne(14, ym, w - 14, ym, K['bord']) + ligne(xm, 32, xm, h - 10, K['bord'])
    d += ligne(xm - a, ym + a, xm + a, ym - a, K['creux'], 1, '3 4')
    pts = []
    for i in range(101):
        x = -1 + 2 * i / 100
        y = math.tanh(3.2 * (x + .1)) - math.tanh(.32)
        pts.append((xm + x * (w / 2 - 20), ym - a * y / 1.32))
    d += aire(pts, ym, c, .14) + trait(pts, c, 2.2)
    d += rond(*pts[64], 4.5, K['blanc'])
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_egaliseur(w, h, c):
    y0, y1 = 34, h - 18
    fa, fb = 40., 16000.

    def X(f):
        return 14 + (w - 28) * math.log(f / fa) / math.log(fb / fa)

    def Y(v):
        return (y0 + y1) / 2 - v * (y1 - y0) / 24
    d = ''
    for f, t in ((100, '100'), (1000, '1k'), (10000, '10k')):
        d += ligne(X(f), y0, X(f), y1, K['filet']) + mot(X(f), h - 5, t, K['legende'], 11, 500, 'middle')
    d += ligne(14, Y(0), w - 14, Y(0), K['bord'])
    alea = random.Random(5)
    for i in range(86):
        f = fa * (fb / fa) ** (i / 85)
        n = max(0, 1 - abs(math.log2(f / 1900)) / 3.6) * (20 + alea.random() * 26)
        for k in (1, 3, 5, 7):
            if abs(math.log2(f / (880 * k))) < .055:
                n += 34 / k ** .5
        d += rec(X(f) - 1, y1 - min(n, y1 - y0 - 4), 1.8, min(n, y1 - y0 - 4), mel(K['ecran'], c, .3))
    pts = []
    for i in range(141):
        f = fa * (fb / fa) ** (i / 140)
        r = (eq_plateau(f, 90, -3, False) * eq_cloche(f, 320, -5, 1.1) * eq_cloche(f, 2400, 4, .9)
             * eq_plateau(f, 9000, 6, True))
        pts.append((X(f), Y(db(r))))
    d += aire(pts, Y(0), c, .16) + trait(pts, c, 2.2)
    for k, f in enumerate((90, 320, 2400, 9000)):
        p = min(pts, key=lambda q: abs(q[0] - X(f)))
        ici = k == 2
        d += rond(p[0], p[1], 7.5, K['blanc'] if ici else K['ecran'], None if ici else c, 1.6)
        d += mot(p[0], p[1] + 4, str(k + 1), '#1B0A12' if ici else K['blanc'], 11, 700, 'middle')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_chorus(w, h, c):
    ym, a = (h + 22) / 2, 25
    d = ligne(14, ym, w - 14, ym, K['blanc'], 1.4)
    for k in range(3):
        pts = [(14 + (w - 28) * i / 120, ym - a * math.sin(2 * math.pi * (1.35 * i / 120 + k / 3)))
               for i in range(121)]
        d += trait(pts, mel(K['ecran'], c, (1, .7, .46)[k]), 2)
    x = 14 + (w - 28) * .3
    for k in range(3):
        d += rond(x, ym - a * math.sin(2 * math.pi * (1.35 * .3 + k / 3)), 4, mel(K['ecran'], c, (1, .7, .46)[k]))
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_grains(w, h, c):
    alea = random.Random(11)
    d = ''
    y0, y1 = 38, h - 14
    for r in range(4):
        y = y0 + (y1 - y0) * r / 3
        d += ligne(14, y, w - 14, y, K['filet'])
    for _ in range(46):
        x = 14 + alea.random() * (w - 60)
        r = alea.choice((0, 0, 1, 1, 1, 2, 3))
        y = y0 + (y1 - y0) * r / 3 + alea.uniform(-3.5, 3.5)
        lw = alea.uniform(12, 34)
        v = alea.uniform(.25, 1)
        d += rec(x, y - 3, lw, 6, mel(K['ecran'], c, v), 3)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_echo(w, h, c):
    ym = (h + 22) / 2
    a = (h - 50) / 2
    d = ligne(14, ym, w - 14, ym, K['bord'])
    pas = (w - 60) / 7
    lb = min(11, pas * .6)
    g = 1.
    for k in range(8):
        x = 20 + k * pas
        hh = a * g
        if k == 0:
            d += rec(x, ym - hh, lb, hh * 2, K['blanc'], min(3, lb / 3))
        else:
            d += rec(x, ym - hh if k % 2 else ym + 1, lb, hh - 1, mel(K['ecran'], c, .4 + .6 * g), min(3, lb / 3))
            d += rec(x, ym + 1 if k % 2 else ym - hh * .22, lb, hh * .22, mel(K['ecran'], c, .3), 1.5)
        g *= .72 if k else .86
    d += mot(w - 14, 46, 'G', K['legende'], 11, 600, 'end') + mot(w - 14, h - 11, 'D', K['legende'], 11, 600, 'end')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_reverbe(w, h, c):
    alea = random.Random(3)
    ym, a = (h + 22) / 2, (h - 48) / 2
    d = rec(15, ym - a, 3, 2 * a, K['blanc'], 1.5)
    n = 84
    for i in range(n):
        x = 30 + (w - 46) * i / n
        e = math.exp(-i / n * 3.1) * min(1, .35 + i / 7)
        hh = a * e * (.55 + .45 * alea.random())
        d += rec(x, ym - hh, 2, 2 * hh, mel(K['ecran'], c, .3 + .7 * e), 1)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def fx_largeur(w, h, c):
    alea = random.Random(8)
    xm, yb, a = w / 2, h - 12, h - 48
    d = ''
    for u in (-1, 0, 1):
        d += ligne(xm, yb, xm + u * a * 1.25, yb - a * (.8 if u else 1), K['bord'])
    arc = [(xm + a * 1.45 * math.sin(t / 30 * 1.0), yb - a * math.cos(t / 30 * 1.0)) for t in range(-30, 31)]
    d += trait(arc, K['bord'], 1)
    for _ in range(330):
        m, s = alea.gauss(0, 1), alea.gauss(0, .62)
        r = min(1, math.hypot(m, s) / 2.5)
        t = math.atan2(s, abs(m))
        x, y = xm + r * a * 1.45 * math.sin(t), yb - r * a * math.cos(t)
        d += rond(x, y, 1.2, mel(K['ecran'], c, .35 + .65 * (1 - r)))
    d += mot(16, yb, 'G', K['legende'], 11, 600) + mot(w - 16, yb, 'D', K['legende'], 11, 600, 'end')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


FAMILLES_FX = [
    ('Couleur', ['Saturation', 'Distorsion', 'Pli', 'Bits', 'Anneau', 'Filtre', 'Égaliseur', 'Exciteur']),
    ('Mouvement', ['Chorus', 'Flanger', 'Phaser', 'Trémolo', 'Vibrato', 'Rotatif', 'Hachoir']),
    ('Espace', ['Écho', 'Réverbe', 'Grains', 'Gel', 'Résonateur', 'Largeur']),
    ('Dynamique', ['Compresseur', 'Porte', 'Pompe', 'Limiteur']),
]


def page_effets():
    c = COUL[3]
    w, he = 292.5, 126

    def fx(n, nom, dessin, haut, bas, tenu=False, choix=''):
        prise = (f'<button type="button" aria-label="Déplacer {esc(nom)}" style="position: absolute; right: 7px; '
                 f'top: 9px">{icone("poignee", K["discret"], 18)}</button>')
        m = module(f'{n} · {nom}', '', dessin(w, he, c) + prise
                   + (f'<div style="position: absolute; right: 28px; top: 9px; height: 18px; display: flex; '
                      f'align-items: center">{sp(choix, 12, 550)}</div>' if choix else ''),
                   rang(*haut) + rang(*bas), he, c, tenu=tenu)
        return m

    def C(leg, val, u='', v=None, premiere=False, **k):
        return cel(leg, val, u, v=v, c=c, premiere=premiere, **k)
    satur = fx(1, 'Saturation', fx_saturation,
               (C('Genre', 'Lampe', segs=(0, 5), premiere=True), C('Gain', '+12', 'dB', .5), C('Biais', '10', '%', .1),
                C('Sortie', '−6', 'dB', .38)),
               (C('Graves', '60', 'Hz', .16, True), C('Aigus', '−3', 'dB', .42, centre=.5), C('Qualité', '×4', segs=(2, 4)),
                C('Mélange', '60', '%', .6)))
    egal = fx(2, 'Égaliseur', fx_egaliseur,
              (C('Bande', '3', segs=(2, 4), premiere=True), C('Type', 'Cloche', segs=(1, 5)), C('Fréq.', '2,4', 'kHz', .68),
               C('Gain', '+4', 'dB', .66, centre=.5, tenu=True)),
              (C('Largeur', '1,1', 'oct.', .4, True), C('Coupe-b.', '40', 'Hz', .06), C('Sortie', '0', 'dB', .5, centre=.5),
               C('Mélange', '100', '%', 1)), tenu=True)
    chorus = fx(3, 'Chorus', fx_chorus,
                (C('Voix', '3', segs=(1, 3), premiere=True), C('Vitesse', '0,6', 'Hz', .4, mod=(.4, .62, .5)),
                 C('Profond.', '2,4', 'ms', .48), C('Retard', '12', 'ms', .3)),
                (C('Retour', '15', '%', .15, True), C('Stéréo', '100', '%', 1), C('Coupe-b.', '200', 'Hz', .3),
                 C('Mélange', '35', '%', .35)))
    grains = fx(4, 'Grains', fx_grains,
                (C('Taille', '90', 'ms', .44, True), C('Densité', '24', '/s', .5), C('Position', '40', '%', .4, mod=(.2, .7, .55)),
                 C('Écart', '30', '%', .3)),
                (C('Hauteur', '+12', 'dt', .75, centre=.5, premiere=True), C('Sens', 'Avant', segs=(0, 3)),
                 C('Geler', 'Non', segs=(0, 2)), C('Mélange', '28', '%', .28)))
    echo = fx(5, 'Écho', fx_echo,
              (C('Temps', '6/16', v=.36, premiere=True), C('Retour', '50', '%', .5), C('Croisé', 'Oui', segs=(1, 2)),
               C('Dérive', '4', '%', .04)),
              (C('Coupe-h.', '5,2', 'kHz', .78, True), C('Coupe-b.', '180', 'Hz', .28), C('S’efface', '40', '%', .4),
               C('Mélange', '49', '%', .49)))
    reverbe = fx(6, 'Réverbe', fx_reverbe,
                 (C('Lieu', 'Nef', segs=(4, 6), premiere=True), C('Durée', '4,2', 's', .62, mod=(.62, .8, .7)),
                  C('Taille', '80', '%', .8), C('Avance', '22', 'ms', .22)),
                 (C('Amorti', '55', '%', .55, True), C('Ondul.', '20', '%', .2), C('Coupe-b.', '240', 'Hz', .33),
                  C('Mélange', '30', '%', .3)))
    largeur = fx(7, 'Largeur', fx_largeur,
                 (C('Largeur', '140', '%', .7, True), C('Pivot', '0', '', .5, centre=.5), C('Graves', 'Mono', segs=(1, 2)),
                  C('Sous', '120', 'Hz', .3)),
                 (C('Décalage', '0', 'ms', 0, True), C('Phase', '0', '°', 0), C('Sortie', '0', 'dB', .5, centre=.5),
                  C('Mélange', '100', '%', 1)))
    vide = (f'<button type="button" style="border-radius: 11px; box-sizing: border-box; '
            f'border: 1.5px dashed {K["creux"]}; display: flex; flex-direction: column; align-items: center; '
            f'justify-content: center; gap: 10px"><span style="width: 44px; height: 44px; border-radius: 12px; '
            f'background: {K["releve"]}; display: flex; align-items: center; justify-content: center; '
            f'color: {c}">{icone("plus", c, 20, 1.8)}</span>{sp("Glisse un effet ici", 13, 550, K["legende"])}</button>')
    # Le fil passe d'un écran au suivant, et revient au début de la rangée du dessous
    joints = ''
    for r in range(2):
        for k in range(3 if r == 0 else 3):
            x = (k + 1) * 302.5 - 10
            joints += rec(x - 5, r * 274 + 63 - 1, 20, 2, mel(K['ecran'], c, .8), 1)
    joints += (trait([(1200 - 6, 63), (1200 + 5, 63), (1200 + 5, 269), (-6, 269), (-6, 337), (6, 337)],
                     mel(K['ecran'], c, .8), 2))
    fils = (f'<svg width="1220" height="538" viewBox="-10 0 1220 538" aria-hidden="true" style="position: absolute; '
            f'left: -10px; top: 0; pointer-events: none">{joints}</svg>')
    rayon = ''
    for nom, liste in FAMILLES_FX:
        puces = ''.join(
            f'<button type="button" style="height: 26px; padding: 0 10px; border-radius: 7px; '
            f'background: {K["releve"]}; font-size: 12px; font-weight: 550; white-space: nowrap">{n}</button>'
            for n in liste)
        rayon += (f'<div style="flex: {len(liste) + (1 if len(liste) < 7 else 0)} 1 0; min-width: 0; display: flex; '
                  f'flex-direction: column; gap: 7px">{cap(nom)}<div style="display: flex; flex-wrap: wrap; '
                  f'gap: 5px">{puces}</div></div>')
    corps = (entete('Effets', c, 'Caisse', 'modifié', 1)
             + f'<div style="position: relative; height: 538px; flex: none; display: grid; '
               f'grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); '
               f'gap: 10px">{fils}{satur}{egal}{chorus}{grains}{echo}{reverbe}{largeur}{vide}</div>'
             + f'<div style="flex: 1; min-height: 0; margin-top: 10px; display: flex; gap: 18px; padding: 9px 14px 0; '
               f'{fond_facade("11px")}">{rayon}</div>')
    macros = [('Lointain', 44), ('Grain', 28), ('Chaleur', 60), ('Dérive', 18), ('Brillance', 52), ('Ampleur', 70),
              ('Gel', 0), ('Souffle', 24)]
    return fenetre(corps, 3, dock(macros, (93,), c))


# --- Sonothèque : les sons par familles, la carte, varier et croiser ------------

FAMILLES = [('Nappes', 0, 8, 34), ('Basses', 8, 17, 34), ('Claviers', 17, 27, 28), ('Solos', 27, 39, 30),
            ('Cloches', 39, 45, 18), ('Percussions', 45, 53, 18), ('Bruitages', 53, 57, 10),
            ('Textures', 57, 57, 16), ('Voix', 57, 57, 12)]

# Les nappes de la liste : nom, ce qu'on en dit, et pour les nouvelles leur forme (attaque, tenue, relâche en ms)
NAPPES = [('Aube', 'sombre, se lève', None), ('Brume', 'sombre, large', None), ('Chœur', 'voix, large', None),
          ('Cordes', 'claire, ample', None), ('Givre', 'brillante, métal', (420, 1000, 900)),
          ('Lichen', 'grains, douce', (260, 1000, 600)), ('Marée', 'souffle, lente', (900, 1000, 1200)),
          ('Nef', 'voix, très longue', (600, 1000, 1500)), ('Pad chaud', 'chaude, ronde', None),
          ('Pad FM', 'verre, douce', None), ('Pad PWM', 'chorus d’époque', None),
          ('Satin', 'douce, large', (180, 1000, 400)), ('Super scie', 'large, franche', None),
          ('Verre soufflé', 'aérienne, claire', (320, 1000, 800)), ('Voûte', 'grave, longue', (700, 1000, 1100)),
          ('Zéphyr', 'souffle, légère', (240, 1000, 500))]


def ds(nom):
    return next(p for p in faits()['prereglages'] if p['nom'] == nom)


def forme_son(nom, f, w=74, h=20, c='#FFFFFF'):
    """La forme d'un son sur 2,2 s : mesurée pour ceux de la DS."""
    if f is None:
        v = [x / 100 for x in ds(nom)['forme']]
    else:
        v = [adsr(i * 50, f[0], 400, .8, f[2] * 3, f[1]) for i in range(44)]
    m = max(v)
    b = ''
    for i, x in enumerate(v):
        hh = max(1.2, x / m * (h - 2))
        b += rec(i * w / 44, (h - hh) / 2, w / 44 - .7, hh, c, .5)
    return svg(w, h, b)


def places():
    """Où tombe chaque son de la DS : percuté, tenu ou lent, et du sombre au brillant. À moitié d'après la
    mesure, à moitié d'après le rang, pour étaler les sons qui se ressemblent."""
    P = faits()['prereglages']

    def x(q):
        if q['duree'] < 950:
            return .5 * math.log(max(q['duree'], 14) / 14) / math.log(950 / 14)
        return .53 + .45 * min(1, .75 * math.log1p(q['attaque'] / 12) / math.log1p(70)
                               + .5 * max(0, (q['duree'] - 1000) / 1700) ** .6)

    def y(q):
        return math.log(q['brillance'] / 80) / math.log(9500 / 80)
    r = {}
    for f in (x, y):
        ordre = sorted(P, key=f)
        for i, q in enumerate(ordre):
            r.setdefault(q['nom'], []).append(.5 * f(q) + .5 * i / (len(P) - 1))
    return r


def carte_sons(w, h, c, choisi='Chœur', famille=0):
    """Tous les sons, placés d'après ce qu'on entend. Ceux de la DS sont mesurés."""
    x0, x1, y0, y1 = 36, w - 24, 42, h - 32
    d = ''
    for i in range(1, 6):
        d += ligne(x0 + (x1 - x0) * i / 6, y0, x0 + (x1 - x0) * i / 6, y1, K['filet'])
    for i in range(1, 4):
        d += ligne(x0, y0 + (y1 - y0) * i / 4, x1, y0 + (y1 - y0) * i / 4, K['filet'])
    P = faits()['prereglages']
    ou = places()
    pts = []
    alea = random.Random(21)
    for k, (nom, a, b, total) in enumerate(FAMILLES):
        src = [q['nom'] for q in P[a:b]] if b > a else ['Brume', 'Souffle', 'Chœur', 'Aube', 'Violon']
        for q in P[a:b]:
            pts.append((k, q['nom'], *ou[q['nom']], True))
        for j in range(total - (b - a)):
            x, y = ou[src[j % len(src)]]
            pts.append((k, '', min(1, max(0, x + alea.gauss(0, .07))), min(1, max(0, y + alea.gauss(0, .09))), False))

    def XY(p):
        return x0 + (x1 - x0) * p[2], y1 - (y1 - y0) * p[3]
    ici = next(p for p in pts if p[1] == choisi)
    xi, yi = XY(ici)
    d += rond(xi, yi, 62, mel(K['ecran'], c, .1), mel(K['ecran'], c, .45), 1)
    for p in pts:
        if p[0] != famille:
            d += rond(*XY(p), 2.6 if p[4] else 2, K['discret'] if p[4] else mel(K['ecran'], K['eteint'], .8))
    for p in pts:
        if p[0] == famille and p[1] != choisi:
            d += rond(*XY(p), 4 if p[4] else 3, c if p[4] else mel(K['ecran'], c, .6))
    d += rond(xi, yi, 6.5, K['blanc'])
    # Les noms : d'abord la famille, puis quelques repères ; chacun à la première place libre
    pris = [(XY(p)[0] - 5, XY(p)[1] - 5, XY(p)[0] + 5, XY(p)[1] + 5) for p in pts if p[4] and p[0] == famille]

    def poser(p, taille, g, coul, contour=True):
        x, y = XY(p)
        lw = len(p[1]) * taille * .56
        r = 10 if p[1] == choisi else 8
        for dx, dy, anc in ((r, 4, 'start'), (-r, 4, 'end'), (0, -r - 1, 'middle'), (0, r + 9, 'middle'),
                            (r, -8, 'start'), (-r, 15, 'end'), (r, 15, 'start'), (-r, -8, 'end')):
            xa = x + dx - (0 if anc == 'start' else lw if anc == 'end' else lw / 2)
            bt = (xa - 2, y + dy - taille, xa + lw + 2, y + dy + 3)
            if bt[0] < x0 - 2 or bt[2] > w - 8 or bt[1] < y0 - 8 or bt[3] > y1 + 6:
                continue
            if any(bt[0] < q[2] and bt[2] > q[0] and bt[1] < q[3] and bt[3] > q[1] for q in pris):
                continue
            pris.append(bt)
            t = f' text-anchor="{anc}"' if anc != 'start' else ''
            return (f'<text x="{f1(x + dx)}" y="{f1(y + dy)}" font-size="{taille}" font-weight="{g}"{t} '
                    f'fill="{coul}" stroke="{K["ecran"]}" stroke-width="3.5" paint-order="stroke">{esc(p[1])}</text>')
        return ''
    d += poser(ici, 14, 700, K['blanc'])
    for p in pts:
        if p[4] and p[0] == famille and p[1] != choisi:
            d += poser(p, 11, 600, K['second'])
    for nom in ('Clave', 'Kick', '8 bits', 'Contrebasse', 'Charley', 'Vagues', 'Harpe', 'Basse acide', 'Gong', 'Sub',
                'Laser', 'Violon', 'Marimba'):
        d += poser(next(p for p in pts if p[1] == nom), 11, 500, K['discret'])
    d += mot(x0, h - 11, 'Percuté', K['legende'], 11, 600)
    d += mot((x0 + x1) / 2, h - 11, 'Tenu', K['legende'], 11, 600, 'middle')
    d += mot(x1, h - 11, 'Lent', K['legende'], 11, 600, 'end')
    d += (f'<text transform="translate(22 {f1(y1)}) rotate(-90)" fill="{K["legende"]}" font-size="11" '
          f'font-weight="600">Sombre</text><text transform="translate(22 {f1(y0)}) rotate(-90)" '
          f'fill="{K["legende"]}" font-size="11" font-weight="600" text-anchor="end">Brillant</text>')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0', 'Carte des sons')


def ecran_varier(w, h, c):
    """Huit variations du son, à écouter d'un clic."""
    alea = random.Random(4)
    b = ''
    for i in range(8):
        base = harmo('scie', 20)
        pos = alea.random()
        hs = [(a * (1 + alea.gauss(0, .5)) * (1 / (1 + ((k * 180 - 700 - 900 * pos) / 520) ** 2) + .12),
               p + alea.gauss(0, .7)) for k, (a, p) in enumerate(base, 1)]
        y = onde(hs, 54, 1.5)
        ici = i == 2
        lw, lh = 58, 58
        pts = [(5 + (lw - 10) * k / 53, lh / 2 - 17 * v) for k, v in enumerate(y)]
        fond = mel(K['ecran'], c, .3) if ici else K['panneau']
        b += (f'<button type="button" aria-label="Variation {i + 1}" style="border-radius: 8px; background: {fond}; '
              f'display: flex; align-items: center; justify-content: center'
              f'{"; box-shadow: inset 0 0 0 1.5px " + K["blanc"] if ici else ""}">'
              f'{svg(lw, lh, trait(pts, c if ici else mel(K["panneau"], c, .7), 1.8))}</button>')
    return (f'<div style="position: absolute; left: 10px; right: 10px; top: 34px; bottom: 10px; display: grid; '
            f'grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); '
            f'gap: 5px">{b}</div>')


POINT = (.59, .34)       # la place du point dans Croiser : de gauche à droite, de haut en bas
COINS = ['Chœur', 'Verre', 'Souffle', 'Orgue']


def parts():
    """Ce que pèse chaque coin, d'après la place du point."""
    x, y = POINT
    return [round(100 * v) for v in ((1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y)]


def ecran_croiser(w, h, c):
    """Quatre sons aux coins ; le point les mêle."""
    x0, x1, y0, y1 = 12, w - 12, 34, h - 10
    d = rec(x0, y0, x1 - x0, y1 - y0, K['panneau'], 8)
    d += ligne((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, K['filet']) + ligne(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, K['filet'])
    xp, yp = x0 + (x1 - x0) * POINT[0], y0 + (y1 - y0) * POINT[1]
    trace = [(xp - 96 * (1 - t / 40), yp + 54 * (1 - (t / 40) ** 2) + 6 * math.sin(t / 40 * 6.2832)) for t in range(41)]
    d += trait(trace, mel(K['panneau'], c, .42), 1.6)
    x, y = trace[-1]
    d += ligne(x0, y, x1, y, mel(K['panneau'], c, .3)) + ligne(x, y0, x, y1, mel(K['panneau'], c, .3))
    d += rond(x, y, 8, K['blanc'])
    for nom, xx, yy, a in (('Chœur', x0 + 9, y0 + 17, 'start'), ('Verre', x1 - 9, y0 + 17, 'end'),
                           ('Souffle', x0 + 9, y1 - 9, 'start'), ('Orgue', x1 - 9, y1 - 9, 'end')):
        d += mot(xx, yy, nom, K['texte'], 12, 600, a)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def page_sonotheque():
    c = COUL[2]
    fam = ''
    for i, (nom, a, b, n) in enumerate([('Tous les sons', 0, 0, 200)] + FAMILLES):
        ici = nom == 'Nappes'
        fam += (f'<button type="button" style="height: 32px; padding: 0 10px; border-radius: 7px; display: flex; '
                f'align-items: center; justify-content: space-between'
                f'{"; background: " + mel(K["panneau"], c, .26) if ici else ""}">'
                f'{sp(nom, 13, 620 if ici else 550, K["blanc"] if ici else K["texte"])}'
                f'{sp(str(n), 12, 500, K["second"] if ici else K["legende"])}</button>')

    def puce(t, on=False):
        return (f'<button type="button" style="height: 26px; padding: 0 9px; border-radius: 7px; '
                f'background: {mel(K["panneau"], c, .26) if on else K["releve"]}; font-size: 12px; '
                f'font-weight: 550">{t}</button>')
    gauche = (
        f'<div style="width: 178px; flex: none; {fond_facade("11px")}; padding: 10px; box-sizing: border-box; '
        f'display: flex; flex-direction: column; gap: 1px">{fam}'
        f'<span style="height: 1px; background: {K["filet"]}; margin: 9px 0"></span>'
        f'<div style="padding: 0 2px 7px">{cap("Origine")}</div><div style="display: flex; flex-wrap: wrap; gap: 5px">'
        f'{puce("DS 57", True)}{puce("Atelier 143", True)}{puce("Mes sons 4")}</div>'
        f'<div style="padding: 14px 2px 7px">{cap("Caractère")}</div>'
        f'<div style="display: flex; flex-wrap: wrap; gap: 5px">'
        + ''.join(puce(t) for t in ('Doux', 'Sombre', 'Brillant', 'Large', 'Sale', 'Métal', 'Bois', 'Souffle')) + '</div></div>')
    # La liste : un vrai tableau
    larg = (38, 22, 28, 12)
    tetes = ''.join(f'<th scope="col" style="width: {l}%; text-align: left; padding: 0 0 7px {12 if i == 0 else 6}px; '
                    f'font-size: 11px; font-weight: 600; color: {K["legende"]}; border-bottom: 1px solid '
                    f'{K["filet"]}">{t}</th>' for i, (t, l) in enumerate(zip(('Son', 'Forme', 'Caractère', ''), larg)))
    lignes = ''
    for nom, car, f in NAPPES:
        ici = nom == 'Chœur'
        fond = f'background: {mel(K["panneau"], c, .26)}; ' if ici else ''
        bord = '' if ici else f'border-bottom: 1px solid {mel(K["panneau"], K["filet"], .7)}; '
        ori = (f'<span style="font-size: 11px; font-weight: 700; color: {K["second"]}; padding: 1px 6px; '
               f'border-radius: 5px; box-shadow: inset 0 0 0 1.2px {K["creux"]}">DS</span>' if f is None else '<br>')
        lignes += (
            f'<tr><th scope="row" style="{fond}{bord}height: 33px; padding: 0 0 0 12px; text-align: left; '
            f'font-size: 14px; font-weight: 600; color: {K["blanc"] if ici else K["texte"]}; '
            f'border-radius: {"8px 0 0 8px" if ici else "0"}">{nom}</th>'
            f'<td style="{fond}{bord}padding: 0 6px">{forme_son(nom, f, 78, 18, c if ici else mel(K["panneau"], c, .5))}</td>'
            f'<td style="{fond}{bord}padding: 0 6px; font-size: 12px; color: {K["second"] if ici else K["legende"]}">{car}</td>'
            f'<td style="{fond}{bord}padding: 0 10px 0 0; text-align: right; '
            f'border-radius: {"0 8px 8px 0" if ici else "0"}">{ori}</td></tr>')
    liste = (
        f'<div style="width: 440px; flex: none; {fond_facade("11px")}; padding: 10px 10px 0; box-sizing: border-box; '
        f'display: flex; flex-direction: column; gap: 10px; overflow: hidden">'
        f'<label style="height: 34px; flex: none; border-radius: 8px; background: {K["ecran"]}; display: flex; '
        f'align-items: center; gap: 8px; padding: 0 11px; color: {K["legende"]}">{icone("chercher", K["legende"], 15)}'
        f'<input type="text" placeholder="Chercher un son, un caractère…" aria-label="Chercher un son" '
        f'style="flex: 1; min-width: 0; border: 0; background: none; outline: none; font: inherit; font-size: 13px; '
        f'color: {K["texte"]}"></label>'
        f'<table class="t" style="width: 420px; border-collapse: separate; border-spacing: 0"><thead><tr>{tetes}</tr>'
        f'</thead><tbody>{lignes}</tbody></table></div>')
    wd = 562
    carte = module('Carte', '', carte_sons(wd, 322, c)
                   + f'<div style="position: absolute; right: 12px; top: 9px">{sp("200 sons", 12, 550, K["second"])}</div>',
                   rang(cel('Autour de', 'Chœur', c=c, premiere=True, flex=1.2),
                        cel('Rayon', '20', '%', v=.2, c=c), cel('Montre', 'Nappes', c=c, flex=1.2),
                        cel('Écoute', 'Dans la boucle', c=c, segs=(1, 2), flex=1.9)), 322, c)
    w2 = 276
    varier = module('Varier', '', ecran_varier(w2, 156, c),
                    f'<div style="display: flex; align-items: center">{cel("Écart", "25", "%", v=.25, c=c, premiere=True)}'
                    f'{cel("Garde", "Env.", c=c, segs=(1, 4))}<span style="padding: 0 8px 0 6px">'
                    f'{bouton("Encore", "de", None, False, 32)}</span></div>', 156, c)
    croiser = module('Croiser', '', ecran_croiser(w2, 156, c),
                     rang(*(cel(n, str(v), '%', v=v / 100, c=c, premiere=i == 0) for i, (n, v) in enumerate(zip(COINS, parts())))), 156, c)
    droite = (f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px">{carte}'
              f'<div style="flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); '
              f'gap: 10px">{varier}{croiser}</div></div>')
    corps = (entete('Sonothèque', c, 'Chœur', 'modifié', 1)
             + f'<div style="flex: 1; min-height: 0; display: flex; gap: 10px">{gauche}{liste}{droite}</div>')
    macros = [('Voyelle', 50), ('Air', 20), ('Largeur', 92), ('Brillance', 45), ('Lenteur', 48), ('Battement', 55),
              ('Grain', 8), ('Espace', 30)]
    return fenetre(corps, 2, dock(macros, (74,), c))


# --- Batterie : le kick de la démo, ouvert en trois couches ----------------------

def choix_modele(noms, i, c, neufs=4):
    """Les modèles d'un fût : les quatre de la DS, puis ceux de l'Atelier."""
    b = ''
    for k, n in enumerate(noms):
        if k == neufs:
            b += f'<span style="width: 1px; height: 14px; background: {K["bord"]}; margin: 0 5px"></span>'
        s_ = (f'background: {mel(K["ecran"], c, .34)}; color: {K["blanc"]}' if k == i else f'color: {K["legende"]}')
        b += (f'<button type="button" aria-pressed="{"true" if k == i else "false"}" style="height: 22px; '
              f'padding: 0 9px; border-radius: 6px; font-size: 12px; font-weight: 600; {s_}">{n}</button>')
    return f'<div style="display: flex; align-items: center">{b}</div>'


def forme_du_son(c, h=152):
    """La forme du son, en grand : l'onde du kick telle que le cœur la calcule, sa hauteur qui tombe."""
    y0, y1 = 36, h - 22
    ym = (y0 + y1) / 2
    k = faits()['kick']
    duree = len(k) * 6 / 32768 * 1000
    x0, x1 = 14, 1186
    maxi = 300.

    def X(ms):
        return x0 + (x1 - x0) * ms / maxi
    d = ligne(x0, ym, x1, ym, K['bord'])
    for ms in range(0, 301, 50):
        d += ligne(X(ms), y1 + 2, X(ms), y1 + 6, K['bord'])
        d += mot(X(ms), h - 5, f'{ms}{FINE}ms' if ms else '0', K['legende'], 11, 500,
                 'start' if ms == 0 else 'end' if ms == 300 else 'middle')
    m = max(abs(v) for v in k)
    a = (y1 - y0) / 2
    pts = [(X(i * 6 / 32768 * 1000), ym - a * v / m) for i, v in enumerate(k)]
    d += aire(pts, ym, c, .2) + trait(pts, c, 1.8)
    # La claque et le bruit, que l'Atelier ajoute : les premiers instants
    alea = random.Random(2)
    cl = [(X(i * .22), ym - a * .8 * math.exp(-i / 9) * alea.uniform(-1, 1)) for i in range(40)]
    d += trait(cl, K['blanc'], 1.2)
    br = ''
    for i in range(150):
        ms = i * .9
        hh = a * .3 * math.exp(-ms / 38) * alea.uniform(.4, 1)
        br += rec(X(ms), ym - hh, 1.6, 2 * hh, mel(K['ecran'], c, .42))
    d = d.replace('<path', br + '<path', 1)
    # La hauteur, qui tombe vers l'accord
    ph = [(X(t * 3), y0 + 4 + (y1 - y0 - 8) * (1 - math.exp(-t * 3 / 26))) for t in range(101)]
    d += trait(ph, K['citron'], 1.6, plus=' stroke-dasharray="5 4"')
    d += rond(X(0) + 1, y0 + 4, 4, K['ecran'], K['citron'], 1.8)
    d += mot(X(300), y1 - 10, f'52{FINE}Hz', K['citron'], 11, 600, 'end')
    d += mot(X(9), y0 + 9, f'+18{FINE}dt', K['citron'], 11, 600)
    leg = ''
    for nom, coul in (('Corps', c), ('Claque', K['blanc']), ('Bruit', mel(K['ecran'], c, .5)), ('Hauteur', K['citron'])):
        leg += f'<span style="display: flex; align-items: center; gap: 6px">{voyant(coul)}{sp(nom, 12, 550, K["second"])}</span>'
    return (f'<div style="position: relative; height: {h}px; flex: none; overflow: hidden; {fond_ecran("11px")}">'
            f'{svg(1200, h, d, "position: absolute; left: 0; top: 0", "Forme du son du kick")}'
            f'<div style="position: absolute; left: 12px; right: 8px; top: 7px; height: 22px; display: flex; '
            f'align-items: center; gap: 16px">{cap("Kick", K["blanc"])}{leg}<span style="flex: 1"></span>'
            f'{choix_modele(["Rond", "808", "Sec", "Dur", "Tonnerre", "Carton", "Tôle", "Cœur"], 0, c)}</div></div>')


def ecran_corps(w, h, c):
    x0, x1, y0, y1 = 14, w - 14, 40, h - 16
    d = ligne(x0, y1 + .5, x1, y1 + .5, K['bord'])
    pts = [(x0 + (x1 - x0) * i / 100, y1 - (y1 - y0) * (.12 + .88 * math.exp(-i / 13))) for i in range(101)]
    env = [(x0 + (x1 - x0) * i / 100, y1 - (y1 - y0) * 10 ** (-3 * i / 100 / 1.02)) for i in range(101)]
    d += aire(env, y1, c, .15) + trait(env, c, 2.2)
    d += trait(pts, K['citron'], 1.8, plus=' stroke-dasharray="5 4"')
    for i in (0, 24):
        d += rond(*pts[i], 3.8, K['ecran'], K['blanc'], 1.8)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_claque(w, h, c):
    alea = random.Random(9)
    x0, x1, ym = 14, w - 14, (h + 24) / 2
    d = ligne(x0, ym, x1, ym, K['bord'])
    pts = [(x0 + (x1 - x0) * i / 150, ym - 40 * math.exp(-i / 34) * (math.sin(i * .9 * (1 + 1.2 * math.exp(-i / 30)))
            + .35 * alea.uniform(-1, 1)) * min(1, i / 2)) for i in range(151)]
    d += trait(pts, K['blanc'], 1.8)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_bruit(w, h, c):
    alea = random.Random(6)
    x0, x1, ym = 14, w - 14, (h + 24) / 2
    d = ligne(x0, ym, x1, ym, K['bord'])
    for i in range(88):
        hh = 42 * math.exp(-i / 24) * alea.uniform(.3, 1)
        d += rec(x0 + (x1 - x0) * i / 88, ym - hh, 2, 2 * hh, mel(K['ecran'], c, .62), 1)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def grille_batterie(c, ici=33, choisi=0):
    """Les huit fûts sur quatre mesures : la hauteur dit la vélocité, un pas creux n'est pas toujours joué."""
    B = faits()['batterie']
    pas = [dict((i, (v, p)) for i, v, p in f['pas']) for f in B]
    pas += [{14 + 16 * k: (90, 100) for k in range(4)}, {12: (80, 100), 28: (80, 100), 44: (80, 100), 60: (96, 100), 62: (60, 70)},
            {}, {i: (45 + (i * 37) % 50, 100 if i % 3 else 60) for i in (3, 6, 11, 19, 22, 27, 35, 38, 43, 51, 54, 59)}, {}]
    modeles = ['Rond', 'Claire', '808', 'Long', 'Salle', 'Peau', 'Bois', 'Cloche']
    lignes = ''
    for f, (nom, _) in enumerate(FUTS):
        sel = f == choisi
        cases = ''
        for i in range(64):
            v = pas[f].get(i)
            marge = 12 if i and i % 16 == 0 else 5 if i % 4 == 0 and i else 2 if i else 0
            fond = mel(K['panneau'], K['ecran'], .3 if (i // 4) % 2 else .62)
            if i == ici:
                fond = mel(K['panneau'], K['vert'], .3)
            dedans = ''
            if v:
                hh = round(4 + 13 * v[0] / 127)
                coul = c if sel else mel(K['panneau'], c, .62)
                if v[1] < 100:
                    dedans = (f'<span style="position: absolute; left: 1.5px; right: 1.5px; bottom: 1.5px; '
                              f'height: {hh - 2}px; border-radius: 2px; box-shadow: inset 0 0 0 1.3px {coul}"></span>')
                else:
                    dedans = (f'<span style="position: absolute; left: 1.5px; right: 1.5px; bottom: 1.5px; '
                              f'height: {hh}px; border-radius: 2px; background: {coul}"></span>')
            cases += (f'<span style="position: relative; flex: 1 1 0; min-width: 0; height: 20px; '
                      f'margin-left: {marge}px; border-radius: 3px; background: {fond}">{dedans}</span>')
        lignes += (
            f'<div style="display: flex; align-items: center; height: 23px">'
            f'<button type="button" style="width: 150px; flex: none; height: 23px; margin-right: 8px; padding: 0 10px; '
            f'box-sizing: border-box; border-radius: 6px; display: flex; align-items: center; gap: 7px'
            f'{"; background: " + mel(K["panneau"], c, .28) if sel else ""}">{voyant(c if pas[f] else K["eteint"], bool(pas[f]), 7)}'
            f'{sp(nom, 13, 620, K["blanc"] if sel else K["texte"])}{sp(modeles[f], 12, 500, K["second"] if sel else K["legende"])}</button>'
            f'<div style="flex: 1; display: flex">{cases}</div></div>')
    return (f'<section aria-label="Pas de la batterie" style="flex: 1; min-height: 0; {fond_facade("11px")}; '
            f'padding: 7px 12px 7px 6px; box-sizing: border-box; display: flex; flex-direction: column; '
            f'justify-content: space-between">{lignes}</section>')


def page_batterie():
    c = COUL[4]
    w, he = 292.5, 118

    def C(leg, val, u='', v=None, premiere=False, **k):
        return cel(leg, val, u, v=v, c=k.pop('coul', c), premiere=premiere, **k)
    corps_ = module('Corps', 'Sinus', ecran_corps(w, he, c),
                    rang(C('Accord', '52', 'Hz', .39, True, tenu=True), C('Chute', '+18', 'dt', .38, coul=K['citron']),
                         C('Vitesse', '26', 'ms', .35, coul=K['citron']), C('Déclin', '285', 'ms', .55))
                    + rang(C('Courbe', '−40', '%', .3, True, centre=.5), C('FM', '0', '%', 0), C('Phase', '0', '°', 0),
                           C('Niveau', '100', '%', 1)), he, c, tenu=True)
    claque = module('Claque', 'Clic', ecran_claque(w, he, c),
                    rang(C('Hauteur', '2,4', 'kHz', .6, True), C('Durée', '6', 'ms', .18), C('Coupe-b.', '1,2', 'kHz', .5),
                         C('Dureté', '64', '%', .64))
                    + rang(C('Retard', '0', 'ms', 0, True), C('Hasard', '12', '%', .12), C('Vélo.', '70', '%', .7),
                           C('Niveau', '24', '%', .24)), he, c)
    bruit = module('Bruit', 'Rose', ecran_bruit(w, he, c),
                   rang(C('Filtre', 'Bande', segs=(1, 4), premiere=True), C('Coupure', '3,1', 'kHz', .66),
                        C('Réso', '20', '%', .2), C('Déclin', '110', 'ms', .42))
                   + rang(C('Attaque', '0', 'ms', 0, True), C('Éclats', '1', segs=(0, 4)), C('Stéréo', '60', '%', .6),
                          C('Niveau', '12', '%', .12)), he, c)
    sortie = module('Couleur', 'Lampe', fx_saturation(w, he, c),
                    rang(C('Satur.', '35', '%', .35, True), C('Écrase', '20', '%', .2), C('Graves', '+3', 'dB', .62, centre=.5),
                         C('Aigus', '0', 'dB', .5, centre=.5))
                    + rang(C('Volume', '100', '%', 1, True), C('Pano', '0', '', .5, centre=.5), C('Écho', '0', '%', 0),
                           C('Réverbe', '8', '%', .08)), he, c)
    corps = (entete('Son', c, 'Kick', 'Rond', 1, onglets=ONGLETS)
             + forme_du_son(c)
             + f'<div style="height: 256px; flex: none; display: grid; margin: 10px 0; '
               f'grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px">{corps_}{claque}{bruit}{sortie}</div>'
             + grille_batterie(c))
    macros = [('Poids', 72), ('Claque', 24), ('Longueur', 48), ('Crasse', 35), ('Salle', 8), ('Accord', 39),
              ('Serre', 20), ('Hasard', 12)]
    return fenetre(corps, 4, dock_pads(macros, (0,), c))


# --- Pas : l'Arpège sur quatre mesures, ses verrous et les scènes -----------------

NOMS_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def nom_note(n):
    return f'{NOMS_NOTES[n % 12]}{n // 12 - 2}'


def verrous_coupure():
    """Les verrous de coupure : le filtre s'ouvre sur les mesures 3 et 4, un accent tous les trois pas."""
    return {i: min(1., .4 + .42 * (i - 32) / 31 + (.14 if i % 3 == 2 else 0)) for i in range(32, 64)}


VERROUS_ECHO = {14: .3, 15: .55, 30: .4, 31: .7, 38: .62, 46: .4, 47: .7, 60: .3, 61: .45, 62: .65, 63: .9}


def ecran_pas(w, h, c, ici=33, choisi=38):
    """Le rouleau : quatre mesures de notes sous leurs accords, et les voies de réglages dessous."""
    d_ = faits()
    x0, x1 = 78, w - 14
    lp = (x1 - x0) / 64
    bas, haut = 59, 96
    y0, lh = 80, 7.5
    y1 = y0 + (haut - bas + 1) * lh

    def X(i):
        return x0 + lp * i

    def Y(n):
        return y0 + (haut - n) * lh
    d = ''
    # Les accords, et les lignes de leurs notes qu'ils éclairent
    t = 0
    for a in d_['accords']:
        xa, xb = X(t * 4), X((t + a['duree']) * 4)
        classes = {n % 12 for n in a['notes']}
        for n in range(bas, haut + 1):
            if n % 12 in classes:
                d += rec(xa, Y(n), xb - xa, lh, mel(K['ecran'], K['rose'], .115))
        joue = t * 4 <= ici < (t + a['duree']) * 4
        d += rec(xa + 1, 52, xb - xa - 2, 22, mel(K['ecran'], K['rose'], .5 if joue else .24), 5)
        d += mot(xa + 10, 67, a['nom'], K['blanc'] if joue else K['texte'], 13, 680)
        t += a['duree']
    # La grille
    for i in range(65):
        if i % 4 == 0:
            d += ligne(X(i), 44 if i % 16 == 0 else y0, X(i), h - 10,
                       K['creux'] if i % 16 == 0 else K['filet'], 1)
        if i % 16 == 0 and i < 64:
            d += mot(X(i) + 5, 46, str(i // 16 + 1), K['legende'], 11, 600)
    # Le clavier, debout
    for n in range(bas, haut + 1):
        noire = n % 12 in (1, 3, 6, 8, 10)
        d += rec(46, Y(n) + .5, 17 if noire else 26, lh - 1, '#2C2C3A' if noire else mel(K['ivoire'], K['ecran'], .22), 1)
        if n % 12 == 0:
            d += mot(40, Y(n) + 7.5, nom_note(n), K['legende'], 11, 550, 'end')
    # Le pas choisi : sa colonne
    d += rec(X(choisi), y0, lp, h - 10 - y0, K['blanc'], 0, .07)
    # Les fantômes : les accords et la mélodie, derrière
    for p in (0, 3):
        for x in d_['pistes'][p]['pas']:
            for n in x['notes']:
                if bas <= n <= haut:
                    lw = lp * (15.4 if p == 3 else x['duree']) - 2
                    d += rec(X(x['i']) + 1, Y(n) + .8, lw, lh - 1.6, mel(K['ecran'], COUL[p], .46), 2)
    for x in d_['pistes'][2]['pas']:
        for n in x['notes']:
            coul = K['blanc'] if x['i'] == ici else c
            d += rec(X(x['i']) + 1, Y(n) + .3, lp - 2, lh - .6, coul, 2)
            if x['i'] == choisi:
                d += (f'<rect x="{f1(X(x["i"]) - 1.5)}" y="{f1(Y(n) - 2.2)}" width="{f1(lp + 3)}" '
                      f'height="{f1(lh + 4.4)}" rx="3.5" fill="none" stroke="{K["blanc"]}" stroke-width="1.5"></rect>')
    # Les voies : la vélocité, puis ce que des pas verrouillent
    alea = random.Random(12)
    lt, lv = y1 + 9, 40
    ecart = 8
    verrous = verrous_coupure()
    for v, (nom, val) in enumerate((('Vélocité', '100'), ('Coupure', f'1,9{FINE}kHz'), ('Écho', f'62{FINE}%'))):
        ya = lt + v * (lv + ecart)
        yb = ya + lv
        d += ligne(x0, yb + .5, x1, yb + .5, K['bord'])
        d += mot(12, ya + 15, nom, K['legende'], 11, 550)
        d += mot(12, ya + 32, val, K['texte'], 13, 640)
        for i in range(64):
            if v == 0:
                k = (100 + alea.randint(-12, 12)) / 127 if i != choisi else 100 / 127
                coul = K['blanc'] if i == ici else mel(K['ecran'], c, .8)
            elif v == 1:
                k = verrous.get(i)
                coul = K['citron']
            else:
                k = VERROUS_ECHO.get(i)
                coul = K['citron']
            if k is None:
                r = .3 if v == 1 else 0
                d += rec(X(i) + 2, yb - lv * r - 1, lp - 4, 1.5, K['eteint'])
                continue
            hh = k * (lv - 2)
            if v:
                d += rec(X(i) + 1.5, yb - hh, lp - 3, hh, mel(K['ecran'], coul, .3), 1.5)
                d += rec(X(i) + 1.5, yb - hh, lp - 3, 2.5, K['blanc'] if i == choisi else coul, 1)
            else:
                d += rec(X(i) + 1.5, yb - hh, lp - 3, hh, coul, 1.5)
    # La lecture
    xi = X(ici) + lp * .45
    d += ligne(xi, 44, xi, h - 10, K['vert'], 1.5)
    d += f'<path d="M{f1(xi - 5)} 38h10l-5 7z" fill="{K["vert"]}"></path>'
    return svg(w, h, d, 'position: absolute; left: 0; top: 0', 'Notes de l’arpège sur quatre mesures')


def ecran_un_pas(w, h, c):
    """Le pas choisi, de près : ses trois frappes, de plus en plus fortes."""
    x0, x1, yb = 14, w - 14, h - 22
    d = ligne(x0, yb + .5, x1, yb + .5, K['bord'])
    lp = (x1 - x0) / 3
    for k, v in enumerate((.6, .8, 1.)):
        xa = x0 + lp * k
        pts = [(xa + lp * i / 40, yb - (yb - 40) * v * min(1, i / 4) * (.42 + .58 * math.exp(-max(0, i - 4) / 11))
                * (1 if i < 36 else (40 - i) / 4)) for i in range(41)]
        d += aire(pts, yb, c, .2) + trait(pts, c, 2)
        d += rond(xa + lp * .1, yb - (yb - 40) * v, 3.6, K['ecran'], K['blanc'], 1.8)
    for k in range(4):
        d += ligne(x0 + lp * k, yb + 1, x0 + lp * k, yb + 5, K['creux'])
    d += mot(x0, h - 6, '0', K['legende'], 11) + mot(x1, h - 6, f'121{FINE}ms', K['legende'], 11, 500, 'end')
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def ecran_motif(w, h, c, ici=1):
    """Le motif : les seize pas de l'arpège, montés sur les notes de l'accord."""
    notes = [x['notes'][0] for x in faits()['pistes'][2]['pas'] if 32 <= x['i'] < 48]
    x0, x1, y0, y1 = 14, w - 14, 42, h - 24
    lp = (x1 - x0) / 16
    d = ''
    for n in sorted(set(notes)):
        y = y1 - (y1 - y0) * (n - min(notes)) / (max(notes) - min(notes))
        d += ligne(x0, y, x1, y, K['filet'])
    pts = [(x0 + lp * (i + .5), y1 - (y1 - y0) * (n - min(notes)) / (max(notes) - min(notes)))
           for i, n in enumerate(notes)]
    d += trait(pts[:8], mel(K['ecran'], c, .4), 1.5) + trait(pts[8:], mel(K['ecran'], c, .4), 1.5)
    for i, (x, y) in enumerate(pts):
        d += rec(x - 5.5, y - 5.5, 11, 11, K['blanc'] if i == ici else c, 3)
    for i in range(16):
        d += mot(x0 + lp * (i + .5), h - 7, str(i + 1), K['texte'] if i == ici else K['legende'], 11,
                 650 if i == ici else 500, 'middle') if i % 4 == 0 or i == ici and i % 4 != 1 else ''
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


def scenes(joue=2, mesure=3):
    """Les scènes du set, en pads : ce qu'elles font jouer, et où l'on en est."""
    b = ''
    for i, sc in enumerate(faits()['scenes']):
        on = i == joue
        j = sc['jouent']
        pistes = [bool(j >> p & 1) for p in range(4)] + [bool(j >> 4 & 1)]
        pts = ''.join(voyant(COUL[p], ok, 8) for p, ok in enumerate(pistes))
        n = sc['cycle']
        avance = ''.join(f'<span style="flex: 1; height: 3px; border-radius: 1.5px; background: '
                         f'{K["vert"] if on and k < mesure else K["creux"]}"></span>' for k in range(n))
        fond = (f'background: {mel(K["panneau"], K["vert"], .24)}; box-shadow: inset 0 0 0 1.5px '
                f'{mel(K["panneau"], K["vert"], .7)}' if on else f'background: {K["releve"]}; '
                f'box-shadow: inset 0 1px 0 {K["bord"]}')
        b += (f'<button type="button" aria-label="Scène {i + 1} : {esc(sc["nom"])}" style="flex: {10 + n} 1 0; min-width: 0; '
              f'height: 74px; box-sizing: border-box; padding: 9px 11px 10px; border-radius: 8px; {fond}; display: flex; '
              f'flex-direction: column; justify-content: space-between; text-align: left">'
              f'<span style="display: flex; justify-content: space-between; align-items: baseline">'
              f'{sp(sc["nom"], 14, 640, K["blanc"] if on else K["texte"])}'
              f'{sp(f"{mesure}/{n}" if on else str(n), 12, 550, K["texte"] if on else K["legende"])}</span>'
              f'<span style="display: flex; gap: 5px">{pts}</span>'
              f'<span style="display: flex; gap: 2px">{avance}</span></button>')
    return (f'<div style="padding: 4px 9px 7px; display: flex; flex-direction: column; gap: 8px">'
            f'<div style="display: flex; align-items: center; justify-content: space-between; height: 20px">'
            f'{cap("Scènes")}{sp("en mesures", 11, 500, K["legende"])}</div>'
            f'<div style="display: flex; gap: 6px">{b}'
            f'<button type="button" aria-label="Ajouter une scène" style="width: 40px; height: 74px; flex: none; '
            f'border-radius: 8px; border: 1.5px dashed {K["creux"]}; box-sizing: border-box; display: flex; '
            f'align-items: center; justify-content: center">{icone("plus", K["second"], 16)}</button></div></div>')


def page_pas():
    c = COUL[2]
    y = K['citron']
    wg, he = 897.5, 515

    def fantome(p, on):
        return (f'<button type="button" aria-pressed="{"true" if on else "false"}" style="display: flex; align-items: center; '
                f'gap: 6px; height: 22px">{voyant(COUL[p], on)}'
                f'{sp(PISTES[p], 12, 550, K["texte"] if on else K["legende"])}</button>')
    outils = (f'<div style="position: absolute; right: 12px; top: 7px; height: 22px; display: flex; align-items: center; '
              f'gap: 14px">{sp("Derrière", 12, 500, K["legende"])}{fantome(0, True)}{fantome(1, False)}'
              f'{fantome(3, True)}</div>')
    rouleau = module('Arpège', '', ecran_pas(wg, he, c) + outils, scenes(), he, c, style='height: 100%')
    un_pas = module(f'Pas 3.2.3', '', ecran_un_pas(292.5, 112, c),
                    rang(cel('Note', nom_note(90), v=.83, c=c, premiere=True), cel('Vélocité', '100', v=.79, c=c),
                         cel('Durée', '1', 'pas', v=.06, c=c), cel('Chance', '100', '%', v=1, c=c))
                    + rang(cel('Roulem.', '×3', c=c, segs=(2, 4), premiere=True), cel('Élan', '+20', '%', v=.6, centre=.5, c=c),
                           cel('Décal.', '−6', 'ms', v=.44, centre=.5, c=c), cel('Glisse', 'Non', c=c, segs=(0, 2)))
                    + f'<div style="display: flex; align-items: center">'
                      f'{cel("Coupure", "1,9", "kHz", v=.6, c=y, premiere=True, tenu=True)}'
                      f'{cel("Écho", "62", "%", v=.62, c=y)}<span style="flex: 2; padding: 0 9px; display: flex">'
                      f'{bouton("Verrouiller", "cadenas", None, False, 32, "flex: 1; justify-content: center", grand=12)}'
                      f'</span></div>', 112, c, tenu=True)
    motif_ = module('Motif', '', ecran_motif(292.5, 184, c),
                    rang(cel('Sens', 'Monte', c=c, segs=(0, 6), premiere=True), cel('Octaves', '2', c=c, segs=(1, 4)),
                         cel('Longueur', '16', 'pas', v=.25, c=c), cel('Pas', '1/16', c=c, segs=(3, 5)))
                    + rang(cel('Suit', 'Accords', c=c, segs=(1, 2), premiere=True, flex=1.25),
                           cel('Humain', '12', '%', v=.12, c=c), cel('Swing', '51', '%', v=.02, c=c),
                           cel('Transp.', '0', 'dt', v=.5, centre=.5, c=c)), 184, c, style='flex: 1')
    corps = (entete('Pas', c, 'Chœur', 'modifié', 1)
             + f'<div style="flex: 1; min-height: 0; display: flex; gap: 10px"><div style="width: {wg}px; flex: none">'
               f'{rouleau}</div><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px">'
               f'{un_pas}{motif_}</div></div>')
    macros = [('Voyelle', 50), ('Air', 20), ('Largeur', 92), ('Brillance', 45), ('Lenteur', 48), ('Battement', 55),
              ('Grain', 8), ('Espace', 30)]
    return fenetre(corps, 2, dock(macros, (74,), c))


# --- Mixage : les cinq pistes, les deux retours, le général -----------------------

def ecran_morceau(w, h, ici=33.45):
    """La démo entière, quatre mesures : ce que chaque piste y pèse, joué par le cœur de la DS."""
    q = faits()['seules']
    n = 400
    y0, y1 = 32, h - 8
    ym = (y0 + y1) / 2
    x0, x1 = 14, w - 14
    d = ''
    for m in range(4):
        x = x0 + (x1 - x0) * m / 4
        d += ligne(x, y0 - 4, x, y1 + 2, K['bord'])
    poids = [[(v / 990) ** .62 for v in t['onde']] for t in q]
    total = max(sum(p[i] for p in poids) for i in range(n))
    k = (y1 - y0) / total
    bas = [ym - sum(p[i] for p in poids) * k / 2 for i in range(n)]
    for t, p in enumerate(poids):
        haut = [bas[i] + p[i] * k for i in range(n)]
        pts = [(x0 + (x1 - x0) * i / (n - 1), bas[i]) for i in range(n)]
        fond = [(x0 + (x1 - x0) * i / (n - 1), haut[i]) for i in range(n)]
        d += f'<path d="{chemin(pts + fond[::-1], True)}" fill="{mel(K["ecran"], COUL[t], .82)}"></path>'
        bas = haut
    x = x0 + (x1 - x0) * ici / 64
    d += rec(x, y0 - 4, x1 - x + 1, y1 - y0 + 6, K['ecran'], 0, .52)
    d += ligne(x, y0 - 6, x, y1 + 2, K['vert'], 1.5)
    for m in range(4):
        d += mot(x0 + (x1 - x0) * m / 4 + 6, y1 + 1, str(m + 1), K['second'], 11, 650)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0', 'La démo sur quatre mesures, piste par piste')


def ecran_spectre(w, h, spectres, coul, eq=()):
    """Le spectre d'une tranche, et la courbe de son égaliseur."""
    y0, y1 = 32, h - 7
    x0, x1 = 10, w - 10
    n = 40
    d = ligne(x0, y1 + .5, x1, y1 + .5, K['bord'])
    lb = (x1 - x0) / n
    if len(spectres) == 1:
        for i, v in enumerate(spectres[0]):
            hh = max(1, (y1 - y0) * max(0, 1 + v / 54))
            d += rec(x0 + i * lb, y1 - hh, lb - .8, hh, mel(K['ecran'], coul, .62), .5)
    else:
        for i in range(n):
            parts = [(10 ** ((s[i] + g) / 10), c) for s, g, c in spectres]
            tot = sum(p for p, _ in parts)
            hh = max(1, (y1 - y0) * max(0, 1 + 10 * math.log10(tot + 1e-9) / 54))
            y = y1
            for p, c in parts:
                hp = hh * p / tot
                d += rec(x0 + i * lb, y - hp, lb - .8, hp, mel(K['ecran'], c, .8))
                y -= hp
    if eq:
        pts = []
        for i in range(61):
            f = 40 * 400 ** (i / 60)
            r = 1
            for sorte, fc, g in eq:
                r *= (eq_cloche(f, fc, g, 1.) if sorte == 'cloche' else eq_plateau(f, fc, g, sorte == 'aigus')
                      if sorte in ('aigus', 'graves') else reponse(f, sorte, fc))
            pts.append((x0 + (x1 - x0) * i / 60, max(y0 - 2, min(y1, (y0 + y1) / 2 - 4 - db(r) * 1.7))))
        d += trait(pts, K['blanc'], 1.5)
    return svg(w, h, d, 'position: absolute; left: 0; top: 0')


REPERES_DB = [(6, 0.), (0, .17), (-6, .34), (-12, .5), (-24, .72), (-48, .93), (-90, 1.)]


def place_db(v):
    """Où tombe un niveau sur la course d'un curseur, de haut (0) en bas (1)."""
    v = max(-90, min(6, v))
    for (a, pa), (b, pb) in zip(REPERES_DB, REPERES_DB[1:]):
        if v >= b:
            return pa + (pb - pa) * (a - v) / (a - b)
    return 1.


def curseur(gain, niveaux, h, c, w=121):
    """Le curseur ivoire d'une tranche, sa réglette et son niveau."""
    ht, hb = 13, h - 13
    d = ''
    xf = 52
    for v, p in REPERES_DB[:-1]:
        y = ht + (hb - ht) * p
        d += mot(20, y + 4, f'+{v}' if v > 0 else nb(v), K['texte'] if v == 0 else K['legende'], 11, 600 if v == 0 else 500, 'end')
        d += ligne(26, y, 38, y, K['eteint'] if v == 0 else K['bord'])
        d += ligne(xf + 14, y, xf + 24, y, K['eteint'] if v == 0 else K['bord'])
    d += rec(xf - 3, 4, 6, h - 8, K['ecran'], 3)
    y = ht + (hb - ht) * place_db(gain)
    d += rec(xf - 3, y, 6, h - 4 - y, mel(K['ecran'], c, .75), 3)
    d += rec(xf - 16, y - 12, 32, 24, K['ivoire'], 5) + rec(xf - 16, y + 7, 32, 5, K['ivoire_ombre'], 2.5)
    d += rec(xf - 12, y - 1, 24, 2, '#14141C', 1)
    # Le niveau : deux colonnes de diodes
    n = 44
    pas = (h - 8) / n
    for col, v in enumerate(niveaux):
        for k in range(n):
            pk = (k + .5) / n
            on = pk >= place_db(v)
            t = K['rouge'] if pk < .17 else K['citron'] if pk < .3 else K['vert']
            d += rec(w - 26 + col * 11, 4 + k * pas, 9, pas - 1.4, t if on else K['releve'], 1)
    return svg(w, h, d)


def tranche(nom, c, dessin, he, effets, cellules, gain, niveaux, valeur, w=133, hf=212, large=False):
    """Une tranche du mixage : ce qu'on entend, sa chaîne, ses envois, son curseur."""
    lignes = ''
    for k in range(8):
        e = effets[k] if k < len(effets) else None
        if e:
            lignes += (f'<button type="button" style="height: 19px; display: flex; align-items: center; gap: 7px; '
                       f'padding: 0 9px">{voyant(c, True, 6)}{sp(e, 12, 550, K["texte"])}</button>')
        elif k == len(effets):
            lignes += (f'<button type="button" aria-label="Ajouter un effet à {esc(nom)}" style="height: 19px; '
                       f'display: flex; align-items: center; gap: 5px; padding: 0 9px 0 7px">'
                       f'{icone("plus", K["legende"], 11)}{sp("Effet", 12, 500, K["legende"])}</button>')
        else:
            lignes += '<span style="height: 19px"></span>'
    trait_ = f'<span style="height: 1px; background: {K["filet"]}; margin: 0 9px"></span>'
    pied = (f'<div style="display: flex; align-items: center; justify-content: space-between; padding: 0 9px 5px">'
            f'<span style="font-size: 15px; font-weight: 640">{valeur}<span style="font-size: 11px; font-weight: 500; '
            f'color: {K["legende"]}; margin-left: 3px">dB</span></span><span style="display: flex; gap: 9px">'
            f'<button type="button" aria-label="Couper {esc(nom)}">{icone("son", K["second"], 16, 1.5)}</button>'
            f'<button type="button" aria-label="{esc(nom)} en solo">{icone("casque", K["second"], 16, 1.5)}</button>'
            f'</span></div>')
    facade = (f'<div style="display: flex; flex-direction: column; padding: 5px 0">{lignes}</div>{trait_}'
              f'<div>{cellules}</div>{trait_}'
              f'<div style="padding: 6px 0 0 {6 if not large else 20}px">{curseur(gain, niveaux, hf, c, w - 12 if not large else 159)}</div>{pied}')
    return module(nom, '', dessin, facade, he, c, choix=False, style=f'width: {w}px; flex: none')


def tete_page(titre, c, droite=''):
    """La ligne du haut d'une page qui n'est pas celle d'une piste."""
    return (f'<div style="height: 56px; flex: none; display: flex; align-items: center; gap: 22px">'
            f'<h1 style="position: relative; margin: 0; height: 56px; display: flex; align-items: center; padding: 0 2px; '
            f'font-size: 15px; font-weight: 620; color: {K["blanc"]}">{titre}<span style="position: absolute; left: 0; '
            f'right: 0; bottom: 8px; height: 3px; border-radius: 2px; background: {c}"></span></h1>'
            f'<span style="flex: 1"></span>{droite}</div>')


def page_mixage():
    d = faits()
    q = d['seules']
    neutre = K['second']
    he = 96
    w = 133
    wg = 1200 - 7 * (w + 10)
    vol = [d['pistes'][p]['patch'][29] for p in range(4)]
    gains = [40 * math.log10(v / 127) for v in vol] + [-2.]
    effets = [['Saturation', 'Chorus', 'Écho', 'Réverbe'], ['Saturation', 'Égaliseur', 'Compresseur', 'Pompe'],
              ['Filtre', 'Phaser', 'Largeur'], ['Saturation', 'Égaliseur', 'Chorus', 'Grains', 'Écho', 'Réverbe', 'Largeur'],
              ['Égaliseur', 'Compresseur', 'Saturation']]
    eqs = [(), (('graves', 80, 3), ('cloche', 420, -5)), (('haut', 180, 0), ('aigus', 7000, 3)),
           (('graves', 90, -3), ('cloche', 320, -5), ('cloche', 2400, 4), ('aigus', 9000, 6)),
           (('graves', 70, 3), ('cloche', 500, -4), ('aigus', 8000, 3))]
    envois = [(31, 24), (0, 6), (12, 38), (49, 30), (0, 8)]
    panos = [('0', .5), ('0', .5), ('0', .5), ('G 12', .44), ('0', .5)]
    largeurs = [70, 0, 92, 140, 100]
    b = ''
    for p in range(5):
        c = COUL[p]
        e, r = envois[p]
        cells = (rang(cel('Écho', str(e), '%', v=e / 100, c=c, premiere=True), cel('Réverbe', str(r), '%', v=r / 100, c=c))
                 + rang(cel('Pano', panos[p][0], '', v=panos[p][1], centre=.5, c=c, premiere=True),
                        cel('Largeur', str(largeurs[p]), '%', v=largeurs[p] / 200, c=c)))
        b += tranche(PISTES[p], c, ecran_spectre(w, he, [q[p]['spectre']], c, eqs[p]), he, effets[p], cells, gains[p],
                     (q[p]['ici'], q[p]['ici'] - .8), nb(gains[p], 1), w)
    # Les retours : l'écho et la réverbe de la DS et de l'Atelier, chacun avec sa chaîne
    echo = tranche('Écho', neutre, fx_echo(w, he, neutre), he, ['Écho', 'Filtre', 'Saturation'],
                   rang(cel('Temps', '6/16', v=.36, c=neutre, premiere=True), cel('Retour', '50', '%', v=.5, c=neutre))
                   + rang(cel('Pano', '0', v=.5, centre=.5, c=neutre, premiere=True), cel('Largeur', '100', '%', v=.5, c=neutre)),
                   -6.2, (-24, -21), '−6,2', w)
    reverbe = tranche('Réverbe', neutre, fx_reverbe(w, he, neutre), he, ['Réverbe', 'Égaliseur'],
                      rang(cel('Lieu', 'Salle', c=neutre, segs=(2, 6), premiere=True), cel('Durée', '1,8', 's', v=.45, c=neutre))
                      + rang(cel('Pano', '0', v=.5, centre=.5, c=neutre, premiere=True), cel('Largeur', '120', '%', v=.6, c=neutre)),
                      -9, (-27, -26), '−9,0', w)
    rose = K['rose']
    pics = [t['crete'] for t in q]
    spectres = [(q[p]['spectre'], pics[p] - max(pics), COUL[p]) for p in range(5)]
    general = tranche('Général', rose, ecran_spectre(wg, he, spectres, rose), he, ['Égaliseur', 'Compresseur', 'Limiteur'],
                      rang(cel('Intensité', '−14', 'LUFS', v=.62, c=rose, premiere=True), cel('Crête', nb(crete(), 1), 'dB', v=.93, c=rose))
                      + rang(cel('Plafond', '−0,3', 'dB', v=.97, c=rose, premiere=True), cel('Largeur', '100', '%', v=.5, c=rose)),
                      0, (-8.5, -9.4), '0,0', wg, large=True)
    tete = tete_page('Mixage', rose, pastilles(['DS', 'ATELIER'], 1, rose)
                     + bouton('Exporter les pistes', 'sortir', None, False, 34))
    morceau = (f'<div style="position: relative; height: 104px; flex: none; overflow: hidden; {fond_ecran("11px")}">'
               f'{ecran_morceau(1200, 104)}<div style="position: absolute; left: 12px; right: 12px; top: 8px; height: 18px; '
               f'display: flex; align-items: center; gap: 16px">{cap("Le morceau", K["texte"])}'
               + ''.join(f'<span style="display: flex; align-items: center; gap: 6px">{voyant(COUL[p])}'
                         f'{sp(PISTES[p], 12, 550, K["second"])}</span>' for p in range(5)) + '</div></div>')
    corps = (tete + morceau + f'<div style="flex: 1; min-height: 0; margin-top: 10px; display: flex; gap: 10px">'
             f'{b}{echo}{reverbe}{general}</div>')
    return fenetre(corps, -1, '', actif='mixage')


# --- Importer : la carte de la R4, un projet, et ce qui arrive dans l'Atelier -------

# Des projets d'exemple, sauf la démo : nom, tempo, tonalité, scènes, date, choisi
PROJETS = [('Démo', '124,0', 'B majeur', 6, '21 déc.', True), ('Marée basse', '96,0', 'D mineur', 4, '20 déc.', True),
           ('Acide', '138,0', 'A mineur', 5, '20 déc.', True), ('Verger', '104,0', 'G majeur', 3, '18 déc.', False),
           ('Petit matin', '88,0', 'F majeur', 2, '17 déc.', False), ('Tunnel', '130,0', 'C# mineur', 6, '14 déc.', False),
           ('Phosphore', '126,0', 'F# mineur', 4, '13 déc.', False), ('Kermesse', '118,0', 'C majeur', 3, '9 déc.', False),
           ('Rond-point', '120,0', 'E mineur', 1, '7 déc.', False), ('Nuit blanche', '128,0', 'G mineur', 7, '5 déc.', False),
           ('Essai 3', '120,0', 'C majeur', 1, '2 déc.', False), ('Essai 2', '120,0', 'C majeur', 1, '2 déc.', False),
           ('Essai 1', '120,0', 'C majeur', 1, '1er déc.', False)]


def coche_case(on, c):
    return (f'<span style="width: 16px; height: 16px; flex: none; border-radius: 5px; display: flex; align-items: center; '
            f'justify-content: center; '
            + (f'background: {c}; color: #1B0A12">{icone("coche", "currentColor", 12, 2.2)}' if on else
               f'box-shadow: inset 0 0 0 1.5px {K["eteint"]}">') + '</span>')


def dessin_ds(w=328):
    """Une DS ouverte, en ivoire, qui montre le projet choisi."""
    le = 224                        # la largeur d'un écran
    he = le * 3 // 4
    hc = he + 44                    # la hauteur d'une coque
    x = (w - le) / 2

    def coque(rayon, dedans):
        return (f'<div style="position: relative; width: {w}px; height: {hc}px; border-radius: {rayon}; '
                f'background: {K["ivoire"]}; box-shadow: inset 0 -5px 0 {K["ivoire_ombre"]}">{dedans}</div>')

    def ecran(haut, titre):
        return (f'<div style="position: absolute; left: {x - 8:.0f}px; top: 12px; padding: 8px; border-radius: 6px; '
                f'background: {K["nuit"]}">{capture("pas", le, haut, titre)}</div>')
    gris = '#D3D3DE'
    trous = ''
    for cote in (22, w - 22):
        for i in range(3):
            for j in range(4):
                trous += rond(cote - 8 + i * 8, 72 + j * 8, 1.7, '#8E8E9E')
    haut = ecran(True, 'La DS : les pas de la piste Accords') + svg(w, hc, trous, 'position: absolute; left: 0; top: 0')
    cx_, cy = 22, 92
    croix = (rec(cx_ - 14, cy - 5, 28, 10, gris, 2.5) + rec(cx_ - 5, cy - 14, 10, 28, gris, 2.5))
    bx = w - 22
    boutons = ''.join(rond(bx + dx, cy + dy, 5, gris) for dx, dy in ((0, -10), (0, 10), (-10, 0), (10, 0)))
    boutons += rond(bx - 5, cy + 42, 2.6, gris) + rond(bx + 6, cy + 42, 2.6, gris)
    bas = (ecran(False, 'La DS : la grille des seize pas')
           + svg(w, hc, croix + boutons, 'position: absolute; left: 0; top: 0'))
    charn = (f'<div style="width: {w}px; height: 16px; display: flex; justify-content: center; gap: 3px">'
             f'<span style="width: 48px; background: {K["ivoire_ombre"]}; border-radius: 3px"></span>'
             f'<span style="width: 190px; background: {gris}; border-radius: 3px"></span>'
             f'<span style="width: 48px; background: {K["ivoire_ombre"]}; border-radius: 3px"></span></div>')
    return (f'<div style="width: {w}px; flex: none">{coque("20px 20px 8px 8px", haut)}{charn}'
            f'{coque("8px 8px 20px 20px", bas)}</div>', 2 * hc + 16)


def page_importer():
    d = faits()
    rose = K['rose']
    ha = 780
    la, lb, fosse, lc = 412, 328, 62, 384
    # La carte et ses projets : un vrai tableau
    larg = (36, 17, 25, 22)
    tetes = ''.join(f'<th scope="col" style="width: {l}%; text-align: left; padding: 0 0 7px {8 if i == 0 else 0}px; '
                    f'font-size: 11px; font-weight: 600; color: {K["legende"]}; border-bottom: 1px solid {K["filet"]}">{t}</th>'
                    for i, (t, l) in enumerate(zip(('Projet', 'Tempo', 'Tonalité', 'Modifié'), larg)))
    lignes = ''
    for i, (nom, bpm, ton, _, date, on) in enumerate(PROJETS):
        ici = i == 0
        fond = f'background: {mel(K["panneau"], rose, .22)}; ' if ici else ''
        bord = '' if ici else f'border-bottom: 1px solid {mel(K["panneau"], K["filet"], .7)}; '
        coul = K['texte'] if on else K['second']
        td = f'{fond}{bord}padding: 0; font-size: 13px; color: {K["texte"] if ici else K["legende"]}'
        lignes += (f'<tr><th scope="row" style="{fond}{bord}height: 43px; padding: 0 0 0 8px; text-align: left; '
                   f'font-size: 14px; font-weight: 600; color: {K["blanc"] if ici else coul}; '
                   f'border-radius: {"8px 0 0 8px" if ici else "0"}"><span style="display: flex; align-items: center; gap: 9px">'
                   f'{coche_case(on, rose)}{nom}</span></th>'
                   f'<td style="{td}">{bpm}</td><td style="{td}">{ton}</td>'
                   f'<td style="{td}; border-radius: {"0 8px 8px 0" if ici else "0"}">{date}</td></tr>')
    hs = 82
    carte = (
        f'<svg width="38" height="46" viewBox="0 0 38 46" aria-hidden="true" style="display: block; flex: none">'
        f'<path d="M4 1h22l11 10v31a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="{K["ivoire"]}"></path>'
        + ''.join(rec(6 + 5.4 * i, 5, 3.4, 9, '#C9A94A', 1) for i in range(4))
        + rec(6, 20, 26, 18, K['ecran'], 2) + mot(19, 33, 'R4', K['rose'], 12, 750, 'middle') + '</svg>')
    tete_carte = (f'<div style="position: absolute; inset: 0; padding: 0 16px; display: flex; align-items: center; gap: 14px">'
                  f'{carte}<span style="display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0">'
                  f'{sp("Carte de la R4", 16, 660)}{sp("takotakt / projets", 12, 500, K["legende"])}</span>'
                  f'<span style="display: flex; align-items: center; gap: 7px">{voyant(K["vert"])}'
                  f'{sp(f"{len(PROJETS)} projets", 13, 600)}</span></div>')
    liste = (
        f'<section aria-label="Carte de la R4" style="width: {la}px; flex: none; display: flex; flex-direction: column">'
        f'<div style="position: relative; height: {hs}px; flex: none; overflow: hidden; {fond_ecran()}">{tete_carte}</div>'
        f'{charniere()}<div style="flex: 1; min-height: 0; {fond_facade()}; padding: 12px 12px 12px; box-sizing: border-box; '
        f'display: flex; flex-direction: column; justify-content: space-between">'
        f'<table class="t" style="width: 388px; border-collapse: separate; border-spacing: 0"><thead><tr>{tetes}</tr></thead>'
        f'<tbody>{lignes}</tbody></table>'
        f'<div style="display: flex; align-items: center; justify-content: space-between">'
        f'{sp("3 choisis", 13, 600, K["second"])}<span style="display: flex; gap: 6px">'
        f'{bouton("Tout choisir", None, None, False, 32, grand=12)}{bouton("Autre dossier", "dossier", None, False, 32, grand=12)}'
        f'</span></div></div></section>')
    # La DS
    console, hds = dessin_ds(lb)
    yds = 46
    milieu = (f'<section aria-label="Le projet sur la DS" style="width: {lb}px; flex: none; padding-top: {yds}px; '
              f'box-sizing: border-box; display: flex; flex-direction: column">{console}'
              f'<div style="margin-top: 30px; display: flex; align-items: center; justify-content: space-between">'
              f'<span style="display: flex; flex-direction: column; gap: 3px"><span style="font-size: 26px; line-height: 30px; '
              f'font-weight: 700; letter-spacing: -.01em; color: {K["blanc"]}">Démo</span>'
              f'{sp("demo.sds", 13, 500, K["legende"])}</span>'
              f'{bouton("Écouter", "lecture", None, False, 40)}</div></section>')
    # Ce qui arrive : une ligne par chose reprise, au bout de son fil
    hl, el = 66, 8

    def arrivee(c, titre, detail, droite, badge=False):
        return (f'<div style="height: {hl}px; flex: none; {fond_facade("10px")}; padding: 0 14px 0 16px; '
                f'box-sizing: border-box; display: flex; align-items: center; gap: 12px">'
                f'<span style="display: flex; flex-direction: column; gap: 2px; width: 118px; flex: none">'
                f'{sp(titre, 14, 630)}{sp(detail, 12, 500, K["legende"])}</span>'
                f'<span style="flex: 1; min-width: 0; display: flex; justify-content: flex-end">{droite}</span></div>')

    def pas_piste(p):
        b = ''
        for i, v in enumerate(motif(p)):
            hh = 4 if not v else 7 + round(15 * v / 127)
            b += (f'<span style="width: 9px; height: {hh}px; border-radius: 2px; background: '
                  f'{COUL[p] if v else K["creux"]}; margin-left: {4 if i and i % 4 == 0 else 0}px"></span>')
        return f'<span style="display: flex; align-items: flex-end; gap: 2px; height: 24px">{b}</span>'
    ruban = ''.join(f'<span style="flex: {a["duree"]} 1 0; height: 26px; border-radius: 6px; '
                    f'background: {mel(K["panneau"], rose, .34)}; display: flex; align-items: center; padding: 0 8px; '
                    f'box-sizing: border-box; font-size: 13px; font-weight: 660">{a["nom"]}</span>' for a in d['accords'])
    scenes_ = ''.join(f'<span style="flex: {sc["cycle"]} 1 0; height: 22px; border-radius: 5px; background: {K["creux"]}"></span>'
                      for sc in d['scenes'])
    larges = 'display: flex; gap: 3px; width: 212px'
    n_pas = ['Flûte', 'd’après Reese', 'd’après Chœur', 'd’après Caisse']
    rangs = [(rose, arrivee(rose, 'Progression', 'B majeur', f'<span style="{larges}">{ruban}</span>'))]
    for p in range(4):
        rangs.append((COUL[p], arrivee(COUL[p], PISTES[p], n_pas[p], pas_piste(p))))
    rangs.append((COUL[4], arrivee(COUL[4], 'Batterie', 'Rond, Claire, 808', pas_piste(4))))
    rangs.append((K['second'], arrivee(K['second'], 'Set', '6 scènes', f'<span style="{larges}">{scenes_}</span>')))
    rangs.append((K['second'], arrivee(K['second'], 'Écho', '6/16, retour 50', leds(16, [K['second']] * 6, 10, 10, 3.4, K['creux']))))
    haut_c = 34 + 12
    droite = (f'<section aria-label="Ce qui est repris" style="width: {lc}px; flex: none; display: flex; flex-direction: column">'
              f'<div style="height: 34px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between">'
              f'{sp("Les sons arrivent", 13, 550, K["second"])}{segments(["Tels quels", "Poussés"], 0, rose, 32)}</div>'
              f'<div style="display: flex; flex-direction: column; gap: {el}px">{"".join(r for _, r in rangs)}</div>'
              f'<span style="flex: 1"></span><div style="display: flex; align-items: center; gap: 14px; height: 46px">'
              f'<span style="flex: 1; display: flex; align-items: center; gap: 7px; color: {K["legende"]}">'
              f'{icone("cadenas", K["legende"], 14)}{sp("La carte n’est pas modifiée", 12, 500, K["legende"])}</span>'
              f'{bouton("Importer 3 projets", "garder", rose, True, 46, "padding: 0 18px", grand=14)}</div></section>')
    # Les fils : de la charnière de la DS à chaque ligne
    fils = ''
    xa, xb = 0, fosse
    ya = yds + hds / 2
    for i, (c, _) in enumerate(rangs):
        yb = haut_c + i * (hl + el) + hl / 2
        y0 = ya + (i - 3.5) * 4.2
        pts = []
        for k in range(31):
            u = k / 30
            pts.append((xa + (xb - xa) * u, y0 + (yb - y0) * u * u * (3 - 2 * u)))
        fils += trait(pts, c, 2)
        fils += rond(xb, yb, 4, c)
    fils = (f'<svg width="{fosse + 6}" height="{ha}" viewBox="0 0 {fosse + 6} {ha}" aria-hidden="true" style="position: absolute; '
            f'left: 0; top: 0; overflow: visible">{fils}</svg>')
    corps = (tete_page('Importer de la DS', rose, segments(['Carte R4', 'Dossier'], 0, rose, 32))
             + f'<div style="height: {ha}px; flex: none; display: flex"><div style="display: flex; gap: 14px">{liste}'
               f'{milieu}</div><div style="position: relative; width: {fosse}px; flex: none">{fils}</div>{droite}</div>')
    return fenetre(corps, -1, '', actif='importer')


# --- Le style : le module, la cellule, les couleurs, les textes -------------------

HS = 1672       # la hauteur de la planche


def repere(x, y, n):
    """Un numéro de légende, sur un dessin."""
    return (f'<span style="position: absolute; left: {x}px; top: {y}px; width: 22px; height: 22px; border-radius: 50%; '
            f'background: {K["blanc"]}; color: #14141C; display: flex; align-items: center; justify-content: center; '
            f'font-size: 12px; font-weight: 700">{n}</span>')


def titre_style(t):
    return (f'<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 680; letter-spacing: -.01em; '
            f'color: {K["blanc"]}">{t}</h2>')


def page_style():
    c = K['rose']
    y = K['citron']
    # La DS, puis le même oscillateur dans l'Atelier
    ds_ = (f'<div style="width: 400px; flex: none; display: flex; flex-direction: column; gap: 12px">'
           f'<div style="border-radius: 6px; overflow: hidden">{capture("son", 400, True, "La page Son de la DS, écran du haut")}</div>'
           f'<div style="border-radius: 6px; overflow: hidden">{capture("son", 400, False, "La page Son de la DS, écran du bas")}</div>'
           f'{sp("La DS : on regarde en haut, on règle en bas", 13, 550, K["second"])}</div>')
    e = 2.2
    osc = module('Osc 1', 'Sinus', ecran_onde(292.5, HE, FLUTE['o1'], c, 1.5, ((-.05, .3), (.045, .3), (-.022, .45), (.02, .45))),
                 rang(cel('Onde', 'Sinus', c=c, segs=(3, 6), premiere=True), cel('Demi-t.', '0', v=.5, centre=.5, c=c),
                      cel('Fin', '0', 'c', v=.5, centre=.5, c=c, mod=(.38, .62, .57)), cel('Phase', 'Libre', c=c, segs=(0, 2)))
                 + rang(cel('Torsion', 'Non', c=c, segs=(0, 6), premiere=True), cel('Unisson', '5', 'voix', v=.27, c=c, tenu=True),
                        cel('Écart', '14', 'c', v=.28, c=c), cel('Stéréo', '70', '%', v=.7, c=c)), HE, c)
    lm, hm = 292.5 * e, 264 * e
    grand_module = (f'<div style="position: relative; width: {f1(lm)}px; height: {f1(hm)}px; flex: none">'
                    f'<div style="width: 292.5px; height: 264px; transform: scale({e}); transform-origin: 0 0; display: grid">{osc}</div>'
                    f'{repere(f1(lm - 11), 126, 1)}{repere(f1(lm - 11), 254, 2)}{repere(f1(lm - 11), 332, 3)}{repere(309, 430, 4)}</div>')

    def legende(n, t, u):
        return (f'<div style="display: flex; gap: 12px; align-items: baseline"><span style="font-size: 15px; font-weight: 700; '
                f'width: 14px; flex: none; color: {K["blanc"]}">{n}</span><span style="display: flex; flex-direction: column; gap: 2px">'
                f'{sp(t, 15, 640)}<span style="font-size: 13px; line-height: 18px; color: {K["legende"]}">{u}</span></span></div>')
    legendes = (f'<div style="width: 188px; flex: none; display: flex; flex-direction: column; gap: 26px; padding-top: 122px">'
                f'{legende(1, "L’écran", "La courbe du son. On attrape ses points.")}'
                f'{legende(2, "La charnière", "Elle sépare ce qu’on regarde de ce qu’on règle.")}'
                f'{legende(3, "La façade", "Les cellules, quatre par rangée.")}'
                f'{legende(4, "La cellule tenue", "Cadre blanc : la molette, le clavier et le MIDI la règlent.")}</div>')
    haut = (f'<section style="display: flex; flex-direction: column; gap: 22px">{titre_style("Un module, une petite DS")}'
            f'<div style="display: flex; justify-content: space-between; align-items: flex-start">{ds_}{grand_module}{legendes}'
            f'</div></section>')
    # La cellule et ses états

    def etat(cellule, t):
        return (f'<div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 10px"><div style="{fond_facade("9px")}; '
                f'padding: 5px; box-sizing: border-box; display: flex">{cellule}</div>{sp(t, 12, 550, K["legende"])}</div>')
    etats = ''.join((
        etat(cel('Réso', '34', '%', v=.34, c=c, premiere=True), 'Au repos'),
        etat(cel('Coupure', '3,3', 'kHz', v=.748, c=c, tenu=True), 'Tenue'),
        etat(cel('Position', '38', '%', v=.38, c=c, mod=(.24, .52, .44), premiere=True), 'Modulée'),
        etat(cel('Demi-t.', '+12', 'dt', v=.75, centre=.5, c=c, premiere=True), 'Depuis le centre'),
        etat(cel('Onde', 'Carré', c=c, segs=(1, 6), premiere=True), 'Un choix'),
        etat(cel('Vitesse', '3,8', 'Hz', v=.72, c=y, premiere=True), 'Ce qui module'),
        etat(cel('Écart', '0', 'c', v=0, c=c, eteint=True, premiere=True), 'Sans effet')))
    cellules = (f'<section style="display: flex; flex-direction: column; gap: 20px">{titre_style("La cellule")}'
                f'<div style="display: flex; gap: 22px">{etats}</div></section>')
    # Les couleurs, par rôle

    def teinte(coul, nom, role, h=64):
        return (f'<div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 9px">'
                f'<span style="height: {h}px; border-radius: 10px; background: {coul}"></span>'
                f'<span style="display: flex; flex-direction: column; gap: 2px">{sp(nom, 14, 630)}'
                f'<span style="font-size: 12px; line-height: 16px; color: {K["legende"]}">{role}</span></span></div>')
    pistes_ = ''.join(teinte(COUL[p], PISTES[p], COUL[p]) for p in range(5))
    roles = ''.join((teinte(K['citron'], 'Citron', 'Ce qui fait bouger le son'),
                     teinte(K['blanc'], 'Blanc', 'La main : ce qu’on tient'),
                     teinte(K['ivoire'], 'Ivoire', 'Ce qu’on attrape : touches, curseurs'),
                     teinte(K['vert'], 'Vert', 'La lecture'),
                     teinte(K['rouge'], 'Rouge', 'Coupé, saturé, en prise')))
    fonds = ''.join(f'<span style="flex: 1; height: 52px; background: {K[k]}; box-shadow: inset 0 0 0 1px {K["filet"]}; '
                    f'display: flex; align-items: flex-end; padding: 0 10px 7px; box-sizing: border-box">'
                    f'{sp(n, 12, 550, K["second"])}</span>'
                    for k, n in (('nuit', 'Barre'), ('ecran', 'Écran'), ('facade', 'Fenêtre'), ('panneau', 'Façade'),
                                 ('releve', 'Bouton'), ('bord', 'Filet')))
    couleurs = (f'<section style="display: flex; flex-direction: column; gap: 20px">{titre_style("Les couleurs disent un rôle")}'
                f'<div style="display: flex; gap: 40px"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px">'
                f'{sp("Une par piste : toute la fenêtre la prend", 13, 550, K["second"])}<div style="display: flex; gap: 12px">{pistes_}</div></div>'
                f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px">'
                f'{sp("Les mêmes partout", 13, 550, K["second"])}<div style="display: flex; gap: 12px">{roles}</div></div></div>'
                f'<div style="display: flex; border-radius: 10px; overflow: hidden">{fonds}</div></section>')
    # Les textes, et ce qu'on touche

    def texte(ex, nom):
        return (f'<div style="display: flex; align-items: center; justify-content: space-between; height: 44px; '
                f'border-bottom: 1px solid {K["filet"]}">{ex}{sp(nom, 12, 500, K["legende"])}</div>')
    textes = (f'<div style="width: 470px; flex: none">'
              + texte(f'<span style="font-size: 22px; font-weight: 700; letter-spacing: -.01em; color: {K["blanc"]}">124,0</span>', 'Inter 22, gras : le temps')
              + texte(f'<span style="font-size: 15px; font-weight: 620">3,3<span style="font-size: 11px; font-weight: 500; color: {K["legende"]}; margin-left: 3px">kHz</span></span>', '15 : une valeur, 11 : son unité')
              + texte(sp('Arpège', 14, 620), '14 : une piste, un son')
              + texte(sp('Coupure', 11, 500, K['legende']), '11 : une légende')
              + texte(cap('Oscillateurs', K['texte']), '11 espacé : un titre d’écran') + '</div>')
    pads = ''.join(f'<span style="width: 34px; height: 34px; border-radius: 7px; background: '
                   f'{K["blanc"] if i == 1 else c if on else K["creux"]}; opacity: 1"></span>'
                   for i, on in enumerate((1, 1, 0, 1, 0, 1)))
    outils = (f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 22px">'
              f'<div style="display: flex; align-items: center; gap: 14px">{bouton("Importer", "garder", K["rose"], True, 40)}'
              f'{bouton("Varier", "de", None, False, 40)}{pastilles(["DS", "ATELIER"], 1, c, 32)}'
              f'{segments(["Série", "Parallèle"], 0, c, 32)}</div>'
              f'<div style="display: flex; align-items: center; gap: 28px"><span style="display: flex; gap: 6px">{pads}</span>'
              f'{leds(24, teintes_niveau(21, 24), 7, 12, 3)}</div>'
              f'<div style="display: flex; align-items: center; gap: 28px">{clavier(782, 96, 48, 4, (59, 62, 66, 69), c)}</div></div>')
    bas = (f'<section style="display: flex; flex-direction: column; gap: 14px">{titre_style("Les textes et ce qu’on touche")}'
           f'<div style="display: flex; gap: 60px; align-items: flex-start">{textes}{outils}</div></section>')
    return (f'<div style="width: {W}px; height: {HS}px; box-sizing: border-box; padding: 56px 64px; overflow: hidden; '
            f'background: {K["facade"]}; color: {K["texte"]}; font-family: Inter, system-ui, sans-serif; '
            f'font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; display: flex; flex-direction: column; '
            f'gap: 54px">{haut}{cellules}{couleurs}{bas}</div>')


RANGS = [
    ('L’instrument', [('Main', 'Son : l’instrument en entier', page_son),
                      ('Modulation', 'Modulation : ce qui fait bouger le son', page_modulation),
                      ('Effets', 'Effets : la chaîne d’une piste', page_effets)]),
    ('Les sons', [('Sonotheque', 'Sonothèque : chercher, varier, croiser', page_sonotheque),
                  ('Batterie', 'Batterie : un fût en trois couches', page_batterie)]),
    ('Le morceau', [('Pas', 'Pas : notes, verrous et scènes', page_pas),
                    ('Mixage', 'Mixage : les pistes, les retours, le général', page_mixage),
                    ('Importer', 'Importer : une sauvegarde de la DS', page_importer)]),
]


TABLEAU = ('.t { overflow: clip }\n'
           '.t tbody tr:last-child th, .t tbody tr:last-child td { border-bottom: 0 }\n')
STYLES = {'Sonotheque': TABLEAU, 'Importer': TABLEAU}


CREEE = '2026-12-22T02:14:52Z'       # la naissance de la toile, qu'un renvoi garde


def toile():
    """canvas.json : les écrans par rangées, une page pour eux, une pour le style."""
    boards, ordre, notes = {}, [], {}
    y = 0
    for r, (titre, liste) in enumerate(RANGS):
        for i, (nom, t, _) in enumerate(liste):
            boards[f'{nom}.dc.html'] = {'x': i * (W + 80), 'y': y, 'w': W, 'h': H, 'title': t, 'page': 'ecrans',
                                        'is_interactive': True, 'radius': 12}
            ordre.append(f'{nom}.dc.html')
        notes[f'rang{r + 1}'] = {'x': 0, 'y': y - 300, 'text': titre, 'kind': 'title1',
                                 'maxW': len(liste) * (W + 80) - 80, 'page': 'ecrans'}
        y += H + 420
    boards['Style.dc.html'] = {'x': 0, 'y': 0, 'w': W, 'h': HS, 'title': 'Le style : la DS, reprise et agrandie', 'page': 'style',
                               'is_interactive': True, 'radius': 12}
    ordre.append('Style.dc.html')
    return {
        'v': 3,
        'createdOnFiles': {'v': 1, 'at': CREEE},
        'title': 'TakoTakt Atelier — maquettes de la version Mac',
        'launch': {'view': 'canvas', 'page': 'ecrans'},
        'pages': [{'id': 'ecrans', 'name': 'Écrans'}, {'id': 'style', 'name': 'Le style'}],
        'boards': boards, 'order': ordre, 'notes': notes, 'designSystems': [],
    }


if __name__ == '__main__':
    voulus = sys.argv[1:]
    for _, liste in RANGS:
        for nom, titre, f in liste:
            if not voulus or nom in voulus:
                ecrire(nom, titre, f(), style=STYLES.get(nom, ''))
                print(nom)
    if not voulus or 'Style' in voulus:
        ecrire('Style', 'Le style : la DS, reprise et agrandie', page_style(), h=HS)
        print('Style')
    with open(os.path.join(SORTIE, 'project', 'canvas.json'), 'w') as fh:
        json.dump(toile(), fh, ensure_ascii=False, indent=1)
