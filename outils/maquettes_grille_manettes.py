# TakoTakt Atelier, la nouvelle interface : les contrôleurs dessinés.
# L'APC mini mk2 (8 × 8 pads RVB, 8 boutons en bas, 8 à droite, Shift, 9 faders),
# le MiniLab 3 (25 touches, 8 pads, 8 molettes, 4 faders, la molette centrale et
# son écran, deux bandes) et la BCR32 (4 × 8 molettes à couronne, 2 × 8 boutons,
# 4 boutons de piste, le bloc de droite). Des schémas, vus de dessus : l'ordre
# et les groupes de leurs commandes, pas leurs mesures exactes.
#
# Chaque dessin rend (le balisage, sa largeur, sa hauteur, ses zones) : une zone
# est un rectangle (x, y, w, h) où poser un repère.

from maquettes_grille_base import *        # noqa: F401,F403

CORPS = '#16161C'
BORD_CORPS = '#2C2C36'
TOUCHE_ETEINTE = '#272730'


def _abs(x, y, w, h, plus='', dedans='', tag='div', **a):
    return D(f'position: absolute; left: {f1(x)}px; top: {f1(y)}px; width: {f1(w)}px; height: {f1(h)}px'
             f'{"; " + plus if plus else ""}', dedans, tag=tag, **a)


def repere(n, x, y, c, t=22):
    """Un numéro posé sur un dessin, que la légende reprend."""
    return D(f'position: absolute; left: {f1(x - t / 2)}px; top: {f1(y - t / 2)}px; width: {t}px; height: {t}px; '
             f'border-radius: 50%; background: {c}; color: {K["nuit"]}; font-size: 12px; font-weight: 800; '
             f'display: flex; align-items: center; justify-content: center; '
             f'box-shadow: 0 0 0 2.5px {K["nuit"]}', str(n))


def cadre_zone(z, c, marge=5, r=10, e=2):
    x, y, w, h = z
    return _abs(x - marge, y - marge, w + 2 * marge, h + 2 * marge,
                f'border-radius: {r}px; box-shadow: inset 0 0 0 {e}px {c}; pointer-events: none')


# --- L'APC mini mk2 -----------------------------------------------------------------------------------

def apc_dessin(u=44, pads=None, droite=(), bas=(), faders=None, tenus=(), shift=False):
    """pads : 8 rangées (de haut en bas) de 8 (teinte ou None, force). droite, bas : les rangs allumés.
    faders : 9 valeurs de 0 à 1. tenus : les pads qu'un doigt tient, (rangée, colonne)."""
    g, ph, p = round(u * .16), round(u * .6), round(u * .44)
    bw, bh, fh = round(u * .54), round(u * .3), round(u * 2.)
    wp, hp = 8 * u + 7 * g, 8 * ph + 7 * g
    x0 = y0 = p
    xr = x0 + wp + round(g * 1.7)
    yb = y0 + hp + round(g * 1.5)
    yf = yb + bh + round(g * 2.4)
    w, h = xr + bw + p, yf + fh + p
    b = ''
    for r in range(8):
        for k in range(8):
            c, f = (pads[r][k] if pads else (None, 1))
            fond = teinte_pad(c, f) if c else TOUCHE_ETEINTE
            ombre = (f'inset 0 1px 0 {mel(fond, K["blanc"], .3)}' if c else f'inset 0 0 0 1px {BORD_CORPS}')
            tenu = f'; outline: 2px solid {K["blanc"]}; outline-offset: 1.5px' if (r, k) in tenus else ''
            b += _abs(x0 + k * (u + g), y0 + r * (ph + g), u, ph,
                      f'border-radius: {max(3, round(u * .13))}px; background: {fond}; box-shadow: {ombre}{tenu}')
        on = r in droite
        b += _abs(xr, y0 + r * (ph + g), bw, ph,
                  f'border-radius: {max(3, round(u * .13))}px; background: {K["vert"] if on else TOUCHE_ETEINTE}; '
                  f'box-shadow: inset 0 0 0 1px {mel(K["vert"], K["blanc"], .3) if on else BORD_CORPS}')
    for k in range(8):
        on = k in bas
        b += _abs(x0 + k * (u + g), yb, u, bh,
                  f'border-radius: {max(3, round(u * .1))}px; background: {K["rouge"] if on else TOUCHE_ETEINTE}; '
                  f'box-shadow: inset 0 0 0 1px {mel(K["rouge"], K["blanc"], .3) if on else BORD_CORPS}')
    b += _abs(xr, yb, bw, bh, f'border-radius: {max(3, round(u * .1))}px; '
                              f'background: {K["blanc"] if shift else "#3A3A46"}; '
                              f'box-shadow: inset 0 0 0 1px {K["blanc"] if shift else "#4A4A58"}')
    faders = faders or [.6] * 9
    cw, chh = round(u * .5), round(u * .3)
    for k in range(9):
        cx = (x0 + k * (u + g) + u / 2) if k < 8 else (xr + bw / 2)
        b += _abs(cx - 2.5, yf, 5, fh, f'border-radius: 3px; background: {K["nuit"]}')
        yc = yf + (fh - chh) * (1 - faders[k])
        b += _abs(cx - cw / 2, yc, cw, chh, f'border-radius: 3px; background: #D9D9E1; '
                                             f'box-shadow: inset 0 -{max(2, chh // 3)}px 0 #A9A9B8')
    zones = {'pads': (x0, y0, wp, hp), 'droite': (xr, y0, bw, hp), 'bas': (x0, yb, wp, bh),
             'shift': (xr, yb, bw, bh), 'faders': (x0, yf, wp, fh), 'general': (xr, yf, bw, fh),
             'tout': (0, 0, w, h)}
    return (D(f'position: relative; width: {w}px; height: {h}px; border-radius: {round(u * .34)}px; '
              f'background: {CORPS}; box-shadow: inset 0 0 0 1.5px {BORD_CORPS}, 0 18px 50px rgba(0, 0, 0, .45); '
              f'flex: none', b), w, h, zones)


def pads_scenes(scene=2):
    """Ce que montrent les pads en vue Scènes : une rangée par scène, une colonne par colonne de l'app."""
    m = []
    for k in range(8):
        if k < len(SCENES):
            joue = SCENES[k][2]
            m.append([(COUL[i] if joue[i] else None, 1. if k == scene else .5) for i in range(8)])
        else:
            m.append([(None, 1)] * 8)
    return m


def pads_pas(piste, mesure=0, moitie=0):
    """Ce que montrent les pads en vue Pas : huit pas de la piste choisie, ses rangées."""
    notes, n = notes_piste(piste)
    c = COUL[piste]
    m = [[(None, 1)] * 8 for _ in range(8)]
    haut = {8: 1, 6: 1, 4: 2}[n]            # un accord plaqué : deux rangées de pads par voix
    bas0 = 8 - n * haut                       # les rangées du haut qui ne servent pas
    for (p, r, d, f) in notes:
        for q in range(d):
            pp = p + q - mesure * 16 - moitie * 8
            if 0 <= pp < 8:
                for hh in range(haut):
                    m[bas0 + (n - 1 - r) * haut + hh][pp] = (c, f if q == 0 else .42)
    return m


def pads_notes(piste=3, tenues=((4, 2), (4, 6))):
    """Ce que montrent les pads en vue Notes : la gamme, une octave par rangée, les toniques plus fortes."""
    c = COUL[piste]
    m = []
    for r in range(8):
        m.append([(K['blanc'], 1) if (r, k) in tenues else (c, 1. if k in (0, 7) else .38) for k in range(8)])
    return m


def faders_volumes():
    return [1 - place_db(v) for v in VOLUMES] + [1 - place_db(0)]


# --- Le MiniLab 3 ---------------------------------------------------------------------------------------

IVOIRE = '#E7E7EE'
IVOIRE_BORD = '#C4C4D0'
SOMBRE = '#2B2B35'


def minilab_dessin(e=1., pads=None, molettes=None, faders=None, ecran=('Mélodie', 'Siffleur'), touches=(),
                   banque='A', shift=False, c=None, molette_tenue=None, pad_tenu=None):
    """e : l'échelle (1 = 620 px de large). pads : 8 teintes (ou None). molettes : 8 valeurs. faders : 4.
    touches : les blanches tenues (0 à 14) ; c : la teinte de la piste choisie."""
    c = c or K['violet']

    def S(v):
        return v * e
    w, h = S(620), S(384)
    b = ''
    # les quatre boutons, puis les deux bandes
    noms = ['Shift', 'Hold', 'Oct −', 'Oct +']
    for k, n in enumerate(noms):
        x, y = S(18 + (k % 2) * 37), S(18 + (k // 2) * 22)
        on = shift and k == 0
        b += _abs(x, y, S(32), S(16), f'border-radius: {S(4)}px; background: {K["blanc"] if on else "#F6F6FA"}; '
                                      f'box-shadow: inset 0 0 0 1px {c if on else IVOIRE_BORD}; display: flex; '
                                      f'align-items: center; justify-content: center; font-size: {f1(S(7.5))}px; '
                                      f'font-weight: 700; color: #555566', n if e >= .9 else '')
    for k in range(2):
        b += _abs(S(18 + k * 37), S(70), S(32), S(58), f'border-radius: {S(5)}px; background: #D2D2DC; '
                                                       f'box-shadow: inset 0 0 0 1px {IVOIRE_BORD}')
        b += _abs(S(18 + k * 37 + 10), S(70 + (29 if k == 0 else 44)), S(12), S(2), 'background: #8A8A9C')
    # l'écran et la molette centrale
    b += _abs(S(104), S(18), S(96), S(36), f'border-radius: {S(5)}px; background: {K["nuit"]}; display: flex; '
                                           f'flex-direction: column; justify-content: center; padding: 0 {f1(S(8))}px; '
                                           f'box-sizing: border-box; gap: {f1(S(1))}px',
              T(ecran[0], f1(S(9)), 600, K['legende'], 'line-height: 1.1') +
              T(ecran[1], f1(S(11.5)), 750, K['blanc'], 'line-height: 1.1'))
    b += _abs(S(128), S(68), S(48), S(48), f'border-radius: 50%; background: {SOMBRE}; '
                                           f'box-shadow: inset 0 0 0 {f1(S(3))}px #3C3C48, 0 {f1(S(2))}px 0 #B4B4C2')
    # les huit molettes
    molettes = molettes or [.5] * 8
    for k in range(8):
        x, y = S(222 + (k % 4) * 52), S(16 + (k // 4) * 54)
        a = math.radians(135 + 270 * molettes[k])
        d = S(38)
        tenu = f', 0 0 0 {f1(S(3))}px {K["blanc"]}' if molette_tenue == k else ''
        b += _abs(x, y, d, d, f'border-radius: 50%; background: {SOMBRE}; box-shadow: 0 {f1(S(2))}px 0 #B4B4C2{tenu}',
                  D(f'position: absolute; left: {f1(d / 2 + (d / 2 - S(9)) * math.cos(a) - S(2))}px; '
                    f'top: {f1(d / 2 + (d / 2 - S(9)) * math.sin(a) - S(2))}px; width: {f1(S(4))}px; '
                    f'height: {f1(S(4))}px; border-radius: 50%; background: {c}'))
    # les quatre faders
    faders = faders or [.6] * 4
    for k in range(4):
        x = S(446 + k * 40)
        b += _abs(x + S(9), S(18), S(6), S(100), f'border-radius: {S(3)}px; background: #B9B9C6')
        b += _abs(x, S(18) + (S(100) - S(18)) * (1 - faders[k]), S(24), S(18),
                  f'border-radius: {S(4)}px; background: {SOMBRE}; box-shadow: inset 0 {f1(S(8))}px 0 #3C3C48')
    # les huit pads, et ce qui est écrit dessous
    dessous = ['Arp', 'Pad', 'Prog', 'Boucle', 'Stop', 'Lecture', 'Enreg.', 'Tap']
    for k in range(8):
        x = S(104 + k * 58)
        t = (pads[k] if pads else None)
        fond = t or '#3A3A46'
        tenu = f'; outline: {f1(S(2.5))}px solid {K["blanc"]}; outline-offset: {f1(S(2))}px' if pad_tenu == k else ''
        b += _abs(x, S(138), S(50), S(42), f'border-radius: {S(7)}px; background: {fond}; '
                                           f'box-shadow: inset 0 0 0 {f1(S(2.5))}px {mel(fond, K["nuit"], .28)}{tenu}')
        if e >= .9:
            b += _abs(x, S(183), S(50), S(10), f'display: flex; justify-content: center; font-size: {f1(S(7.5))}px; '
                                               f'font-weight: 650; color: #555566', dessous[k])
    b += _abs(S(18), S(140), S(69), S(40), f'display: flex; align-items: center; justify-content: center; '
                                           f'font-size: {f1(S(9))}px; font-weight: 750; color: #555566; '
                                           f'letter-spacing: .04em', f'PADS {banque}' if e >= .9 else '')
    # le clavier : quinze blanches, dix noires
    kx, ky, kw, kh = S(16), S(204), S(588) / 15, S(164)
    for k in range(15):
        on = k in touches
        b += _abs(kx + k * kw + S(1), ky, kw - S(2), kh,
                  f'border-radius: 0 0 {S(5)}px {S(5)}px; background: {c if on else "#FBFBFE"}; '
                  f'box-shadow: inset 0 -{f1(S(5))}px 0 {mel(c, K["nuit"], .25) if on else "#D6D6E0"}')
    for k in range(14):
        if k % 7 not in (2, 6):
            b += _abs(kx + (k + 1) * kw - kw * .3, ky, kw * .6, kh * .6,
                      f'border-radius: 0 0 {S(4)}px {S(4)}px; background: #20202A')
    zones = {'boutons': (S(18), S(18), S(69), S(38)), 'bandes': (S(18), S(70), S(69), S(58)),
             'ecran': (S(104), S(18), S(96), S(98)), 'molettes': (S(222), S(16), S(194), S(92)),
             'faders': (S(446), S(18), S(144), S(100)), 'pads': (S(104), S(138), S(456), S(42)),
             'clavier': (kx, ky, S(588), kh), 'tout': (0, 0, w, h)}
    return (D(f'position: relative; width: {f1(w)}px; height: {f1(h)}px; border-radius: {f1(S(16))}px; '
              f'background: {IVOIRE}; box-shadow: inset 0 0 0 1.5px {IVOIRE_BORD}, 0 18px 50px rgba(0, 0, 0, .45); '
              f'flex: none; overflow: hidden', b), w, h, zones)


# --- La BCR32 -------------------------------------------------------------------------------------------

def bcr_dessin(e=1., valeurs=None, noms=None, c=None, choisi=None, coupes=(), page=0, couche=0, eteintes=(),
               tenue=None, lecture=True, mods=None):
    """e : l'échelle (1 = 600 px de large). valeurs : 32 valeurs (ou None : couronne éteinte). noms : 32 noms
    sous les molettes. choisi : le bouton du haut allumé. page : T1 à T4. couche : 0 Son, 1 Mix, 2 Pas."""
    c = c or K['violet']

    def S(v):
        return v * e
    pas_x, d = S(54), S(38)
    w = S(20) + 8 * pas_x + S(118)
    h = S(22) + 2 * S(26) + S(14) + 4 * S(76) + S(6)
    b = ''
    for r in range(2):
        for k in range(8):
            on = (r == 0 and k == choisi) or (r == 1 and k in coupes)
            teinte = (COUL[k] if r == 0 else K['rouge']) if on else TOUCHE_ETEINTE
            b += _abs(S(20) + k * pas_x + S(4), S(22) + r * S(26), S(40), S(17),
                      f'border-radius: {S(4)}px; background: {teinte}; '
                      f'box-shadow: inset 0 0 0 1px {mel(teinte, K["blanc"], .25) if on else BORD_CORPS}')
    xd = S(20) + 8 * pas_x + S(14)
    for k in range(4):
        on = k == page
        b += _abs(xd + (k % 2) * S(46), S(22) + (k // 2) * S(26), S(40), S(17),
                  f'border-radius: {S(4)}px; background: {K["citron"] if on else TOUCHE_ETEINTE}; '
                  f'box-shadow: inset 0 0 0 1px {K["citron"] if on else BORD_CORPS}; display: flex; '
                  f'align-items: center; justify-content: center; font-size: {f1(S(8))}px; font-weight: 750; '
                  f'color: {K["nuit"] if on else K["discret"]}', f'T{k + 1}' if e >= .8 else '')
    y0 = S(22) + 2 * S(26) + S(14)
    valeurs = valeurs or [.5] * 32
    for r in range(4):
        for k in range(8):
            i = r * 8 + k
            v = valeurs[i]
            x, y = S(20) + k * pas_x + (pas_x - d) / 2, y0 + r * S(76)
            ring = couronne(v if v is not None else 0, c, d, eteinte=(v is None or i in eteintes), tenu=(tenue == i),
                            mod=(mods or {}).get(i))
            b += _abs(x, y, d, d, '', ring)
            if noms and e >= .8:
                b += _abs(S(20) + k * pas_x - S(2), y + d + S(2), pas_x + S(4), S(12),
                          f'display: flex; justify-content: center; font-size: {f1(S(8.6))}px; font-weight: 600; '
                          f'color: {K["blanc"] if tenue == i else K["legende"]}; white-space: nowrap', noms[i])
    # le bloc de droite : l'écran, la molette de choix, puis cinq rangées de deux boutons
    b += _abs(xd, y0, S(50), S(30), f'border-radius: {S(4)}px; background: {K["nuit"]}; box-shadow: inset 0 0 0 1px '
                                    f'{BORD_CORPS}; display: flex; align-items: center; justify-content: center; '
                                    f'font-size: {f1(S(9))}px; font-weight: 700; color: {K["citron"]}',
              ['SON', 'MIX', 'PAS'][couche] if e >= .8 else '')
    b += _abs(xd + S(58), y0, S(30), S(30), f'border-radius: 50%; background: #2E2E3A; '
                                            f'box-shadow: inset 0 0 0 {f1(S(2))}px #44445200')
    blocs = ['Edit', 'Exit', 'Store', 'Learn', '◄', '►', 'Inst', 'Mixer', 'Reset', 'Play']
    for k, n in enumerate(blocs):
        on = (n == 'Inst' and couche == 0) or (n == 'Mixer' and couche == 1) or (n == 'Play' and lecture)
        teinte = (K['vert'] if n == 'Play' else K['citron']) if on else TOUCHE_ETEINTE
        b += _abs(xd + (k % 2) * S(46), y0 + S(46) + (k // 2) * S(48), S(40), S(17),
                  f'border-radius: {S(4)}px; background: {teinte}; box-shadow: inset 0 0 0 1px '
                  f'{teinte if on else BORD_CORPS}; display: flex; align-items: center; justify-content: center; '
                  f'font-size: {f1(S(7.6))}px; font-weight: 700; color: {K["nuit"] if on else K["discret"]}',
                  n if e >= .8 else '')
    zones = {'haut': (S(24), S(22), 8 * pas_x - S(8), S(17)), 'bas': (S(24), S(48), 8 * pas_x - S(8), S(17)),
             'pages': (xd, S(22), S(86), S(43)), 'molettes': (S(20), y0, 8 * pas_x, 4 * S(76) - S(10)),
             'rang1': (S(20), y0, 8 * pas_x, S(62)), 'droite': (xd, y0 + S(46), S(86), 4 * S(48) + S(17)),
             'tout': (0, 0, w, h)}
    return (D(f'position: relative; width: {f1(w)}px; height: {f1(h)}px; border-radius: {f1(S(14))}px; '
              f'background: {CORPS}; box-shadow: inset 0 0 0 1.5px {BORD_CORPS}, 0 18px 50px rgba(0, 0, 0, .45); '
              f'flex: none', b), w, h, zones)


# Ce que règlent les 32 molettes de la BCR32, couche Son, page « L'essentiel » : quatre rangées de huit
def banc_son(piste=3):
    macros = [(n, v / 100) for n, v in MACROS[piste]]
    source = [('Onde 1', .42), ('Onde 2', .6), ('Demi-t.', .75), ('Écart', .3), ('Mélange', .6), ('Sub', .2),
              ('Bruit', .05), ('Glisse', .35)]
    filtre = [('Type', .1), ('Coupure', .58), ('Réso', .32), ('Env.', .62), ('Suivi', .5), ('Satur.', .12),
              ('Filtre 2', .5), ('Mél. 1-2', .4)]
    env = [('Attaque', .2), ('Déclin', .45), ('Maintien', .87), ('Relâche', .4), ('Volume', 1 - place_db(VOLUMES[piste])),
           ('Pano', .5), ('Écho', ECHOS[piste] / 100), ('Réverbe', REVERBES[piste] / 100)]
    tout = macros + source + filtre + env
    return [n for n, v in tout], [v for n, v in tout]


def legende(lignes, w=None, ecart=13):
    """La légende d'un dessin : un numéro, un nom, ce que ça fait, en une ligne."""
    b = ''
    for (n, c, titre, texte) in lignes:
        b += D('display: flex; gap: 11px; align-items: flex-start',
               D(f'width: 22px; height: 22px; border-radius: 50%; background: {c}; color: {K["nuit"]}; '
                 f'font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; '
                 f'flex: none', str(n)),
               PILE(2, T(titre, 14, 700, K['blanc'], 'line-height: 22px'),
                    T(texte, 12.5, 500, K['legende'], 'white-space: normal; line-height: 17px'), plus='min-width: 0'))
    return PILE(ecart, b, plus=f'{"width: " + str(w) + "px; " if w else ""}flex: none')
