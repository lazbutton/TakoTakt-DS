#!/usr/bin/env python3
# TakoTakt Atelier : les vingt-six kits faits avec les sons de batterie de la fabrique de la DS (source/coeur/fabrique_recettes.h).
#
#   python3 outils/kits_usine.py [Vinyle Salon]   écrit mac/sons/kits/<nom>.json, tous ou ceux-là (les huit premiers kits, écrits à la
#                                                 main, ne bougent pas)
#   puis, dans mac/ :  build/moteur/atelier-moteur --niveler-sons, --recabler-sons (chaque fichier), --mesurer-sons, --mesurer-futs
#
# Un fût d'un kit : un modèle (son nom dans noms_modeles, contrats/reglages/batterie.json), joué en couches pour que les huit
# molettes le mènent, puis ce qui le met à sa place dans ce kit. Les couches sont celles de modeles.json, que le moteur fabrique.
import json, os, sys, unicodedata

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mac')
FUTS = ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride']
MODELES = json.load(open(f'{ICI}/moteur/src/batterie/modeles.json', encoding='utf-8'))['futs']
NOMS = json.load(open(f'{ICI}/contrats/reglages/batterie.json', encoding='utf-8'))['modules'][0]['noms_modeles']

# Ce qu'un fût a partout : la largeur de son bruit, un hasard d'une frappe à l'autre, sa place dans la balance (× son volume).
LARGEUR = {'Snare': 25, 'Hat': 20, 'Open': 45, 'Clap': 55, 'Tom': 15, 'Perc': 20, 'Ride': 50}
BALANCE = {'Kick': 1, 'Snare': 1, 'Hat': 0.95, 'Open': 0.9, 'Clap': 0.86, 'Tom': 0.92, 'Perc': 0.8, 'Ride': 0.74}

def F(modele, volume=1, tune=0, decay=1, **plus):
    """« tune » : demi-tons ; « decay » : × ses déclins ; le reste : des réglages (corps_fm=30 : fut_corps.fm)."""
    return (modele, volume, tune, decay, plus)

def salle(duree, melange, lieu=3, bas=250):
    return {'sorte': 'reverbe', 'reglages': {'reverbe.coupe_bas': bas, 'reverbe.duree': duree, 'reverbe.lieu': lieu, 'reverbe.melange': melange}}
def large(largeur, sous=200):
    return {'sorte': 'largeur', 'reglages': {'largeur.decalage': 7, 'largeur.graves': 1, 'largeur.largeur': largeur, 'largeur.sous': sous}}

# nom, deux mots en anglais, caractères, ses huit fûts (Kick, Snare, Hat, Open, Clap, Tom, Perc, Ride), sa chaîne
KITS = [
    # Les boîtes à rythmes
    ('909', 'house, techno', ['brillant'], [F('909'), F('909'), F('909'), F('909 open'), F('Clap 909'), F('Round', tune=9), F('Rim'), F('Ride', decay=2.2)], [large(35), salle(700, 7)]),
    ('808', 'deep, round', ['sombre', 'doux'], [F('808', decay=1.5), F('808'), F('808'), F('808 open'), F('Clap'), F('808', tune=12), F('Cowbell'), F('Cymbal', decay=1.6)], [large(35), salle(900, 8)]),
    ('707', 'digital, crisp', ['brillant'], [F('707'), F('Digital'), F('Digital'), F('Disco'), F('Clap 909', tune=3), F('Drum'), F('Claves', 0.8), F('Cymbal')], [large(40), salle(600, 8)]),
    ('606', 'thin, silver', ['metal', 'brillant'], [F('606'), F('606'), F('606'), F('808 open', tune=5), F('Fingers'), F('Skin', tune=5), F('Temple', tune=4), F('Splash')], [large(40), salle(500, 6)]),
    ('Salon', 'parlour, polite', ['doux', 'bois'], [F('78', 0.85, decay=1.9), F('78', 0.85, decay=1.7), F('78', decay=1.4), F('Tambourine'), F('Fingers', tune=-3), F('Felt', tune=9), F('Claves', 0.75, tune=-4), F('Guiro')], [large(30), salle(800, 12, 1)]),
    ('Puce', 'chip, bright', ['brillant', 'sale'], [F('8 bit'), F('8 bit'), F('8 bit'), F('Crunch', decay=1.4), F('Crunch', tune=5), F('Electro', tune=9), F('Blaster', tune=7), F('Digital', decay=2)], [large(25), salle(400, 4)]),
    # Le grave, la techno
    ('Trappe', 'heavy, rattling', ['sombre', 'brillant'], [F('Trap', 0.8), F('Trap'), F('Trap'), F('909 open', 0.9), F('Fingers'), F('Sub', tune=7), F('Rimshot', 0.9), F('Cowbell', tune=3)], [large(50), salle(900, 9)]),
    ('Boule', 'club, warm', ['doux', 'brillant'], [F('Club', 0.82), F('Smack'), F('Closed'), F('Disco'), F('Clap 909'), F('Skin'), F('Conga'), F('Shaker')], [large(45), salle(900, 10)]),
    ('Friche', 'raw, wide', ['sombre', 'large'], [F('Hangar', 0.86), F('Rimshot'), F('909', 0.9), F('909 open'), F('Smack'), F('Rumble', tune=5), F('Temple', tune=-5), F('Dome')], [large(55), salle(2200, 14, 3, 300)]),
    ('Tunnel', 'dark, rolling', ['sombre', 'large'], [F('Rumble', 0.85), F('Dub'), F('Needle'), F('Crunch', decay=1.8), F('Audience'), F('Dive', tune=5), F('Blaster', 0.8, tune=-7), F('China')], [large(60), salle(2600, 15, 3, 350)]),
    ('Acidulé', 'squelchy, sharp', ['brillant', 'sale'], [F('Electro'), F('909', tune=2), F('606', tune=2), F('Disco', tune=2), F('Clap'), F('Laser'), F('Cowbell', tune=2), F('Splash', tune=2)], [large(40), salle(700, 8)]),
    ('Usine', 'iron, pounding', ['metal', 'sale'], [F('Factory', 0.86), F('Crunch'), F('Crunch'), F('China', decay=0.8), F('March', 0.9), F('Crushed', tune=7), F('Temple', tune=-9, corps_fm=40), F('Dome', tune=-3)], [large(50), salle(1600, 14)]),
    ('Transe', 'psychedelic, tight', ['brillant'], [F('Psy', 0.88), F('Trap', tune=2), F('Trap', tune=2), F('909 open', 0.95, decay=0.6), F('Clap 909', tune=2), F('Zap', tune=7), F('Blaster', tune=3), F('Crystal')], [large(55), salle(1100, 9)]),
    # Le dur
    ('Terreur', 'gabber, brutal', ['sale', 'sombre'], [F('Gabber', 0.8), F('Gated'), F('Crunch', tune=3), F('909 open'), F('Smack', tune=-2), F('Frenchcore', tune=7), F('Rimshot', tune=3), F('China')], [large(45), salle(1000, 9)]),
    ('Teuf', 'free party, tribal', ['sale', 'brillant'], [F('Tribe', 0.84), F('Tek'), F('Tek'), F('Disco', 0.9), F('Crunch', tune=3), F('Tek', tune=7), F('Blaster'), F('Tek', decay=2)], [large(45), salle(900, 8)]),
    ('Marteau', 'relentless, sharp', ['sale'], [F('Frenchcore', 0.72), F('Tek', tune=2), F('Needle', tune=-3), F('Crunch', decay=1.5), F('Audience'), F('Hardstyle', tune=7), F('Claves', 0.7), F('Splash')], [large(45), salle(900, 9)]),
    ('Stade', 'huge, gated', ['large', 'brillant'], [F('Hardstyle', 0.75), F('Gated'), F('Closed'), F('Open'), F('Audience'), F('Floor'), F('March'), F('Cymbal', decay=2.4)], [large(65), salle(2400, 16)]),
    # Les vraies
    ('Amen', 'chopped, dusty', ['sale'], [F('Digital'), F('Jungle'), F('Closed', tune=3), F('Open', tune=3, decay=0.7), F('Piccolo'), F('Skin', tune=4), F('Bongo'), F('Ride')], [large(35), salle(500, 7)]),
    ('Kingston', 'dub, deep', ['sombre', 'large'], [F('Sub', 0.85), F('Dub', tune=2), F('Pedal'), F('Shaker'), F('Rimshot', tune=-3), F('Boom', tune=9), F('High tom'), F('Dust')], [large(50), salle(2000, 16, 2)]),
    ('Sous-sol', 'jazz, brushed', ['doux', 'bois'], [F('Jazz'), F('Brush'), F('Pedal', tune=3), F('Open', decay=1.2), F('Fingers'), F('Jazz', tune=9), F('Rim', 0.9), F('Dome', 0.9, decay=2.4)], [large(40), salle(1200, 14, 1)]),
    ('Répète', 'live, loud', ['bois', 'brillant'], [F('Rock'), F('Rock'), F('Closed', tune=-2), F('Open', tune=-2), F('Audience', 0.9), F('Drum', tune=3), F('Low tom'), F('Cymbal', tune=-2, decay=2.6)], [large(50), salle(1000, 14, 1)]),
    ('Havane', 'latin, sunny', ['bois', 'doux'], [F('Felt'), F('Piccolo'), F('Maracas'), F('Cabasa'), F('Claves', 0.8), F('Skin', tune=7), F('Conga'), F('Guiro')], [large(45), salle(900, 12, 1)]),
    ('Savane', 'hands, earth', ['bois', 'sombre'], [F('Boom', 0.84), F('Low tom', tune=4), F('Cabasa', tune=3), F('Tambourine', tune=-2), F('High tom', tune=3), F('Floor', tune=3), F('Bongo', tune=-2), F('Agogo')], [large(45), salle(1300, 13, 1)]),
    # Les curieux
    ('Vinyle', 'crackling, slow', ['sale', 'doux'], [F('Box', 0.8, decay=2.2), F('Digital', 0.85, tune=-4, decay=1.5), F('Dust', 0.7), F('Pedal', tune=-3), F('Fingers', tune=-2), F('Felt', tune=5), F('Temple', tune=2), F('Triangle', 0.8)], [large(30), salle(700, 10, 1)]),
    ('Broyeur', 'crushed, broken', ['sale', 'metal'], [F('Crushed'), F('8 bit', tune=-5), F('Digital', tune=4), F('China', tune=5, decay=0.7), F('Crunch', tune=-3), F('Factory', tune=9), F('Blaster', tune=-4), F('Crunch', decay=2.4)], [large(45), salle(800, 8)]),
    ('Verglas', 'glassy, tiny', ['brillant', 'metal'], [F('Minimal'), F('Fingers', tune=3), F('Crystal', decay=0.7), F('Triangle'), F('Temple', tune=9), F('Dive', tune=9), F('Claves', 0.75, tune=3), F('Agogo', tune=5)], [large(60), salle(1800, 15)]),
]

def fichier_de(nom):
    t = unicodedata.normalize('NFD', nom.lower())
    return ''.join(c if c.isalnum() else '_' for c in t if unicodedata.category(c) != 'Mn')

def regler_fut(f, quoi):
    modele, volume, tune, decay, plus = quoi
    r = dict(MODELES[f][NOMS[f].index(modele)])
    if r['fut.modele'] != NOMS[f].index(modele): sys.exit(f'{f} {modele} : modeles.json ne suit pas noms_modeles')
    if r['fut.modele'] < 4 or r['fut.modele'] > 7: r['fut.couches'] = 1
    demi = 2 ** (tune / 12)
    corps, bruit = r.get('fut_corps.actif', 1), 'fut_bruit.niveau' in r and r.get('fut_bruit.actif', 1)
    if tune:
        if corps: r['fut_corps.accord'] = min(2000, r['fut_corps.accord'] * demi)
        if bruit:
            if r.get('fut_bruit.sorte') == 2: r['fut_bruit.accord'] = max(-24, min(24, r.get('fut_bruit.accord', 0) + tune))
            r['fut_bruit.coupure'] = max(20, min(16000, r.get('fut_bruit.coupure', 3100) * demi ** 0.6))
    if decay != 1:
        for k, d in (('fut_corps.declin', 285), ('fut_bruit.declin', 110)): r[k] = r.get(k, d) * decay
    if bruit:
        if f in LARGEUR: r['fut_bruit.stereo'] = LARGEUR[f]
        r['fut_bruit.hasard'] = 60
    r['fut_couleur.volume'] = min(100, r['fut_couleur.volume'] * volume * BALANCE[f])
    for k, v in plus.items(): r['fut_' + k.replace('_', '.', 1)] = v
    if f in ('Hat', 'Open'): r['fut.groupe'] = 1
    return {k: float(f'{v:.5g}') if isinstance(v, float) else v for k, v in sorted(r.items())}

def main():
    vus, seuls = set(), sys.argv[1:]
    for nom, mots, caracteres, futs, effets in KITS:
        for f, q in zip(FUTS, futs): vus.add((f in ('Kick', 'Tom') and 'k' or f in ('Hat', 'Open', 'Ride') and 'h' or 'c', q[0]))
        if seuls and nom not in seuls: continue
        d = {'format': 'takotakt-son', 'version': 1, 'nom': nom, 'famille': 'kits', 'caracteres': caracteres, 'description': mots, 'auteur': 'TakoTakt',
             'note': 60, 'son': {}, 'futs': [{'reglages': regler_fut(f, q)} for f, q in zip(FUTS, futs)], 'effets': effets}
        with open(f'{ICI}/sons/kits/{fichier_de(nom)}.json', 'w', encoding='utf-8') as h: h.write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
    # Chaque son de la fabrique est dans un kit au moins
    for famille, f in (('k', 'Kick'), ('c', 'Snare'), ('h', 'Hat')):
        for n in NOMS[f][10 if f == 'Kick' else 9:]:
            if (famille, n) not in vus: print('dans aucun kit :', f, n)
    print(len(KITS), 'kits', ' '.join(fichier_de(k[0]) for k in KITS))

main()
