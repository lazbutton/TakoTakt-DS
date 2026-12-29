#!/usr/bin/env python3
# TakoTakt Atelier : le générateur des contrats. Python sans dépendance.
#
#   python3 mac/contrats/generer.py            vérifie tout, puis fabrique le C++ (mac/moteur/gen/)
#                                              et le TypeScript (mac/app/src/gen/)
#   python3 mac/contrats/generer.py --verifier vérifie seulement
#   python3 mac/contrats/generer.py --figer    note les identifiants nouveaux dans figes/
#
# Il lit le registre des réglages (reglages/), les adresses (adresses.json), le
# protocole (messages.json) et les vecteurs (vecteurs/), et refuse :
# - un identifiant ou un code en double ;
# - un identifiant figé (figes/) qui a disparu, changé de code, de genre ou
#   d'unité, ou perdu des choix : un identifiant ne change jamais de sens, un
#   réglage de trop reste, marqué "retire" ;
# - un identifiant nouveau pas encore figé (--figer le note) ;
# - un vecteur que ce fichier n'écrit pas comme prévu.
#
# Ce fichier porte aussi la référence de l'écriture d'une valeur (« 3.3 kHz »)
# et de sa place sur une jauge : le C++ et le TypeScript fabriqués en sont la
# copie, et les vecteurs vérifient que les trois disent pareil.

import argparse
import json
import math
import os
import re
import struct
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
FINE = '\u202f'         # l'espace fine insécable, entre une valeur et son unité
MOINS = '\u2212'
NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

GENRES = ['continu', 'entier', 'choix', 'bascule']
COURBES = ['lin', 'exp', 'puis', 'points']
ECRITURES = ['nombre', 'frequence', 'duree', 'pano', 'note', 'fraction', 'fois', 'etapes', 'choix', 'bascule']
CLES_REGLAGE = {'n', 'id', 'nom', 'nom_long', 'genre', 'unite', 'min', 'max', 'defaut', 'defauts', 'courbe', 'exposant',
                'plancher', 'points', 'centre', 'decimales', 'signe', 'texte_min', 'texte_max', 'choix', 'etapes', 'diviseur',
                'ecriture', 'se_module', 'se_verrouille', 'se_lisse', 'etendue_mod', 'synchro', 'ds', 'note', 'retire'}
CLES_MODULE = {'module', 'nom', 'portee', 'code', 'instances', 'reglages', 'famille', 'facade', 'pages', 'note',
               'noms_modeles', 'futs'}
SCALAIRES = {'u8': ('B', 1), 'u16': ('H', 2), 'u32': ('I', 4), 'i8': ('b', 1), 'i16': ('h', 2), 'i32': ('i', 4),
             'f32': ('f', 4), 'f64': ('d', 8)}
NOM_SIMPLE = re.compile(r'^[a-z][a-z0-9_]*$')
RESERVES = {'type', 'l', 'e', 'v', 'm', 'corps'}     # les noms que le code fabriqué prend déjà
# Les mots que le C++ ou le TypeScript gardent pour eux : aucun nom des contrats ne peut en être un.
MOTS_GARDES = set('''alignas alignof and auto bool break case catch char class concept const continue default delete do
double else enum explicit export extern false float for friend goto if import inline int long module mutable namespace
new not nullptr operator or private protected public register return short signed sizeof static struct switch template
this throw true try typedef typename union unsigned using virtual void volatile while xor var let function in of with
yield await async typeof instanceof null undefined package interface implements super extends debugger finally
arguments eval'''.split())


class Erreur(Exception):
    pass


def refuser(condition, texte):
    if not condition:
        raise Erreur(texte)


def libre(nom, ou):
    refuser(nom not in MOTS_GARDES, f'{ou} : « {nom} » est un mot du C++ ou du TypeScript, il faut un autre nom')


# Un nom gardé par le C++ y prend un trait de plus : « break » s'écrit break_.
def en_cpp(nom):
    return nom + '_' if nom in MOTS_GARDES else nom


def lire_json(chemin):
    try:
        with open(chemin, encoding='utf-8') as f:
            return json.load(f, object_pairs_hook=sans_double)
    except json.JSONDecodeError as e:
        raise Erreur(f'{chemin} : {e}')


def sans_double(paires):
    d = {}
    for k, v in paires:
        refuser(k not in d, f'la clé « {k} » est écrite deux fois dans un même objet')
        d[k] = v
    return d


# --- Le registre -----------------------------------------------------------------

def lire_registre(contrats):
    """Tous les réglages, à plat (un par instance de module), triés par code, et les modules."""
    adresses = lire_json(os.path.join(contrats, 'adresses.json'))
    portees = {p['id']: p for p in adresses['portees']}
    racine = os.path.join(contrats, 'reglages')
    fichiers = []
    for dossier, _, noms in os.walk(racine):
        for nom in noms:
            if nom.endswith('.json'):
                fichiers.append(os.path.relpath(os.path.join(dossier, nom), racine))
    fichiers.sort()
    refuser(fichiers, f'aucun fichier dans {racine}')
    reglages, modules = [], []
    codes_modules, prefixes, noms_modules = {}, {}, {}
    for fichier in fichiers:
        ou = f'reglages/{fichier}'
        donnees = lire_json(os.path.join(racine, fichier))
        refuser(isinstance(donnees.get('modules'), list) and donnees['modules'], f'{ou} : pas de modules')
        for m in donnees['modules']:
            inconnues = set(m) - CLES_MODULE
            refuser(not inconnues, f'{ou} : clé de module inconnue {sorted(inconnues)}')
            nom_m = m.get('module', '')
            refuser(NOM_SIMPLE.match(nom_m or ''), f'{ou} : nom de module « {nom_m} »')
            libre(nom_m, ou)
            refuser(nom_m not in noms_modules, f'{ou} : le module « {nom_m} » est déjà dans {noms_modules.get(nom_m)}')
            noms_modules[nom_m] = ou
            refuser(m.get('portee') in portees, f'{ou} : portée inconnue « {m.get("portee")} » du module {nom_m}')
            if 'instances' in m:
                refuser('code' not in m, f'{ou} : {nom_m} a des instances et un code')
                instances = m['instances']
            else:
                instances = [{'prefixe': nom_m, 'code': m.get('code'), 'nom': m.get('nom', nom_m)}]
            for i in instances:
                refuser(NOM_SIMPLE.match(i.get('prefixe', '')), f'{ou} : préfixe « {i.get("prefixe")} »')
                libre(i['prefixe'], ou)
                refuser(isinstance(i.get('code'), int) and 1 <= i['code'] <= 255,
                        f'{ou} : le code de {i["prefixe"]} doit aller de 1 à 255')
                refuser(i['code'] not in codes_modules,
                        f'{ou} : code de module {i["code"]} en double ({i["prefixe"]} et {codes_modules.get(i["code"])})')
                refuser(i['prefixe'] not in prefixes, f'{ou} : préfixe « {i["prefixe"]} » en double')
                codes_modules[i['code']] = i['prefixe']
                prefixes[i['prefixe']] = ou
            rangs, ids = {}, {}
            for r in m.get('reglages', []):
                inconnues = set(r) - CLES_REGLAGE
                refuser(not inconnues, f'{ou} : clé inconnue {sorted(inconnues)} dans {nom_m}.{r.get("id")}')
                refuser(NOM_SIMPLE.match(r.get('id', '')), f'{ou} : identifiant « {r.get("id")} » dans {nom_m}')
                refuser(isinstance(r.get('n'), int) and 0 <= r['n'] <= 255, f'{ou} : {nom_m}.{r["id"]} : n de 0 à 255')
                refuser(r['n'] not in rangs, f'{ou} : rang {r["n"]} en double dans {nom_m} '
                                             f'({r["id"]} et {rangs.get(r["n"])})')
                refuser(r['id'] not in ids, f'{ou} : identifiant en double : {nom_m}.{r["id"]}')
                rangs[r['n']] = r['id']
                ids[r['id']] = r
            for r in m.get('reglages', []):
                for i in instances:
                    reglages.append(a_plat(r, m, i, ids, ou, fichier))
            verifier_facade(m, ids, ou)
            modules.append(dict(m, instances=instances, fichier=fichier,
                                ids=[r['id'] for r in m.get('reglages', [])]))
    reglages.sort(key=lambda r: r['code'])
    par_id = {}
    for r in reglages:
        refuser(r['id'] not in par_id, f'identifiant en double : {r["id"]}')
        par_id[r['id']] = r
    verifier_adresses(adresses, par_id)
    return reglages, modules, adresses


def a_plat(r, m, inst, ids, ou, fichier):
    """Un réglage d'une instance, avec toutes ses valeurs par défaut."""
    qui = f'{inst["prefixe"]}.{r["id"]}'
    genre = r.get('genre')
    refuser(genre in GENRES, f'{ou} : {qui} : genre « {genre} »')
    for bout in ('texte_min', 'texte_max'):
        refuser(bout not in r or (isinstance(r[bout], str) and r[bout] and genre in ('continu', 'entier')),
                f'{ou} : {qui} : {bout} est un texte, pour un réglage continu ou entier')
    refuser('texte_min' not in r or r['texte_min'] != r.get('texte_max'),
            f'{ou} : {qui} : texte_min et texte_max pareils : on ne saurait plus lequel relire')
    refuser(isinstance(r.get('note', ''), str), f'{ou} : {qui} : une note est un texte')
    choix = r.get('choix', [])
    if genre == 'choix':
        refuser(choix and all(isinstance(c, str) and c for c in choix), f'{ou} : {qui} : choix vides')
        mn, mx = 0, len(choix) - 1
        refuser('min' not in r and 'max' not in r, f'{ou} : {qui} : un choix n\'a ni min ni max')
    elif genre == 'bascule':
        mn, mx = 0, 1
        refuser('min' not in r and 'max' not in r, f'{ou} : {qui} : une bascule n\'a ni min ni max')
    else:
        refuser(not choix, f'{ou} : {qui} : des choix sans le genre choix')
        refuser(nombre_fini(r.get('min')) and nombre_fini(r.get('max')), f'{ou} : {qui} : min et max')
        mn, mx = r['min'], r['max']
        refuser(mn < mx, f'{ou} : {qui} : min doit être sous max')
    defaut = r.get('defauts', {}).get(inst['prefixe'], r.get('defaut'))
    refuser(nombre_fini(defaut), f'{ou} : {qui} : pas de valeur par défaut')
    refuser(mn <= defaut <= mx, f'{ou} : {qui} : la valeur par défaut {defaut} sort de {mn}…{mx}')
    if genre != 'continu':
        refuser(all(float(v).is_integer() for v in (mn, mx, defaut)), f'{ou} : {qui} : des entiers attendus')
    for p in r.get('defauts', {}):
        refuser(p in [i['prefixe'] for i in m.get('instances', [])], f'{ou} : {qui} : defauts pour « {p} » inconnu')
    courbe = r.get('courbe', 'lin')
    refuser(courbe in COURBES, f'{ou} : {qui} : courbe « {courbe} »')
    plancher = r.get('plancher', 0)
    exposant = r.get('exposant', 1)
    points = r.get('points', [])
    if courbe == 'exp':
        bas = plancher if plancher > 0 else mn
        refuser(bas > 0 and mx > bas, f'{ou} : {qui} : une courbe exp part d\'un min ou d\'un plancher au-dessus de 0')
        refuser(plancher == 0 or mn < plancher, f'{ou} : {qui} : le plancher doit être au-dessus du min')
    else:
        refuser('plancher' not in r, f'{ou} : {qui} : un plancher sans courbe exp')
    if courbe == 'puis':
        refuser(nombre_fini(r.get('exposant')) and exposant > 0, f'{ou} : {qui} : une courbe puis veut un exposant')
    if courbe == 'points':
        refuser(len(points) >= 2 and all(len(p) == 2 for p in points), f'{ou} : {qui} : au moins deux points')
        refuser(points[0] == [0, mn] and points[-1] == [1, mx], f'{ou} : {qui} : les points vont de [0, min] à [1, max]')
        refuser(all(a[0] < b[0] and a[1] < b[1] for a, b in zip(points, points[1:])),
                f'{ou} : {qui} : les points doivent monter')
    else:
        refuser(not points, f'{ou} : {qui} : des points sans courbe points')
    ecriture = r.get('ecriture', {'choix': 'choix', 'bascule': 'bascule'}.get(genre, 'nombre'))
    refuser(ecriture in ECRITURES, f'{ou} : {qui} : écriture « {ecriture} »')
    refuser((ecriture == 'choix') == (genre == 'choix') and (ecriture == 'bascule') == (genre == 'bascule'),
            f'{ou} : {qui} : l\'écriture « {ecriture} » ne va pas au genre {genre}')
    unite = r.get('unite', '')
    if ecriture == 'frequence':
        refuser(unite == 'Hz', f'{ou} : {qui} : une fréquence est en Hz')
    if ecriture == 'duree':
        refuser(unite == 'ms', f'{ou} : {qui} : une durée est en ms')
    etapes = r.get('etapes', [])
    refuser((ecriture == 'etapes') == (len(etapes) >= 2), f'{ou} : {qui} : l\'écriture etapes veut au moins deux étapes')
    diviseur = r.get('diviseur', 0)
    refuser((ecriture == 'fraction') == (diviseur > 0), f'{ou} : {qui} : l\'écriture fraction veut un diviseur')
    decimales = r.get('decimales')
    refuser(decimales is None or (isinstance(decimales, int) and 0 <= decimales <= 3), f'{ou} : {qui} : décimales de 0 à 3')
    centre = r.get('centre')
    refuser(centre is None or mn <= centre <= mx, f'{ou} : {qui} : centre hors de la course')
    synchro = r.get('synchro')
    if synchro is not None:
        refuser(len(synchro) == 2 and all(s in ids for s in synchro), f'{ou} : {qui} : synchro nomme deux réglages du module')
        refuser(ids[synchro[0]].get('genre') == 'bascule', f'{ou} : {qui} : synchro commence par une bascule')
    code = inst['code'] * 256 + r['n']
    return {
        'code': code, 'id': qui, 'module': m['module'], 'prefixe': inst['prefixe'], 'court': r['id'], 'n': r['n'],
        'code_module': inst['code'], 'nom': r.get('nom', ''), 'nom_long': r.get('nom_long', r.get('nom', '')),
        'genre': genre, 'unite': unite, 'ecriture': ecriture, 'min': float(mn), 'max': float(mx),
        'defaut': float(defaut), 'courbe': courbe, 'exposant': float(exposant), 'plancher': float(plancher),
        'points': [[float(a), float(b)] for a, b in points], 'centre': None if centre is None else float(centre),
        'decimales': decimales, 'signe': bool(r.get('signe', False)), 'texte_min': r.get('texte_min'),
        'texte_max': r.get('texte_max'), 'note': r.get('note'), 'choix': list(choix) if genre == 'choix' else list(etapes), 'diviseur': diviseur,
        'se_module': bool(r.get('se_module', False)), 'se_verrouille': bool(r.get('se_verrouille', False)),
        'se_lisse': bool(r.get('se_lisse', genre == 'continu')),
        'etendue_mod': None if r.get('etendue_mod') is None else float(r['etendue_mod']),
        'synchro': None if synchro is None else [f'{inst["prefixe"]}.{s}' for s in synchro],
        'portee': m['portee'], 'retire': bool(r.get('retire', False)), 'famille': m.get('famille'),
        'ds': r.get('ds'), 'fichier': fichier,
    }


def nombre_fini(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def verifier_facade(m, ids, ou):
    """La façade d'un module : huit cases, un réglage ou le choix d'une page (« @bande »)."""
    pages = m.get('pages', {})
    for case in m.get('facade', []):
        if case.startswith('@'):
            refuser(case[1:] in pages, f'{ou} : la façade de {m["module"]} nomme la page « {case} » inconnue')
            continue
        noms = [case]
        for p, d in pages.items():
            noms = [n.replace('{' + p + '}', str(k + 1)) for n in noms for k in range(d['nombre'])]
        for n in noms:
            refuser(n in ids, f'{ou} : la façade de {m["module"]} nomme « {n} » inconnu')


def verifier_adresses(adresses, par_id):
    for nom in adresses['nombres']:
        libre(nom, 'adresses.json')
    for cle in ('tranches', 'portees', 'sources', 'molettes', 'sondes'):
        ns = [x['n'] for x in adresses[cle]]
        noms = [x['id'] for x in adresses[cle]]
        for nom in noms:
            refuser(NOM_SIMPLE.match(nom), f'adresses.json : nom « {nom} » dans {cle}')
            libre(nom, 'adresses.json')
        refuser(len(set(ns)) == len(ns), f'adresses.json : un numéro en double dans {cle}')
        refuser(len(set(noms)) == len(noms), f'adresses.json : un nom en double dans {cle}')
    # Les gestes du live : l'app les nomme par leur id, « break » compris, que le C++ garde pour lui (en_cpp).
    gestes = adresses['gestes']
    refuser([g['n'] for g in gestes] == list(range(len(gestes))), 'adresses.json : les gestes se numérotent de 0 en 0, dans l\'ordre')
    refuser(all(NOM_SIMPLE.match(g['id']) for g in gestes) and len({g['id'] for g in gestes}) == len(gestes),
            'adresses.json : un geste mal nommé, ou deux du même nom')
    refuser([p['n'] for p in adresses['portees']] == list(range(len(adresses['portees']))),
            'adresses.json : les portées se numérotent de 0 en 0, dans l\'ordre')
    portees = {p['id']: p for p in adresses['portees']}
    for x in adresses['au_dela']:
        p = portees.get(x['portee'])
        refuser(p is not None and set(x['tranches']) <= set(p['tranches']) and x['rang'] == p['rangs'],
                f'adresses.json : au_dela : le rang {x["rang"]} ne suit pas ceux de la portée « {x["portee"]} »')
        refuser(any(r['module'] == x['module'] and r['portee'] == x['portee'] for r in par_id.values()),
                f'adresses.json : au_dela : pas de module « {x["module"]} » dans la portée « {x["portee"]} »')
    sources = {s['id'] for s in adresses['sources']}
    for ligne in adresses['grille']['lignes']:
        refuser(ligne in sources, f'adresses.json : la grille nomme la source « {ligne} » inconnue')
    for col in adresses['grille']['colonnes']:
        r = par_id.get(col['id'])
        refuser(r is not None, f'adresses.json : la grille nomme « {col["id"]} » inconnu')
        refuser(r['se_module'], f'adresses.json : la grille vise {col["id"]}, qui ne se module pas')


# --- La valeur : ses bornes, sa place sur la jauge, son écriture ----------------------
# (la référence : le C++ et le TypeScript fabriqués plus bas disent la même chose)

def arrondi(x):
    return math.floor(x + 0.5)


def borner(r, v):
    if v != v:
        return r['defaut']
    v = min(max(v, r['min']), r['max'])
    return float(arrondi(v)) if r['genre'] != 'continu' else v


def de_norme(r, t):
    """De la place sur la jauge (0 à 1) à la valeur."""
    t = min(max(t, 0.0), 1.0) if t == t else 0.0
    mn, mx = r['min'], r['max']
    if r['courbe'] == 'exp':
        bas = r['plancher'] if r['plancher'] > 0 else mn
        v = mn if t <= 0 else bas * math.pow(mx / bas, t)
    elif r['courbe'] == 'puis':
        v = mn + (mx - mn) * math.pow(t, r['exposant'])
    elif r['courbe'] == 'points':
        p = r['points']
        v = mx
        for (ta, va), (tb, vb) in zip(p, p[1:]):
            if t <= tb:
                v = va + (vb - va) * (t - ta) / (tb - ta)
                break
    else:
        v = mn + (mx - mn) * t
    return borner(r, v)


def vers_norme(r, v):
    """De la valeur à sa place sur la jauge (0 à 1)."""
    mn, mx = r['min'], r['max']
    v = min(max(v, mn), mx) if v == v else r['defaut']
    if r['courbe'] == 'exp':
        bas = r['plancher'] if r['plancher'] > 0 else mn
        return 0.0 if v <= bas else math.log(v / bas) / math.log(mx / bas)
    if r['courbe'] == 'puis':
        return math.pow((v - mn) / (mx - mn), 1.0 / r['exposant'])
    if r['courbe'] == 'points':
        p = r['points']
        for (ta, va), (tb, vb) in zip(p, p[1:]):
            if v <= vb:
                return ta + (tb - ta) * (v - va) / (vb - va)
        return 1.0
    return (v - mn) / (mx - mn)


# Les unités comme l'écran les écrit. Le contrat garde les siennes (les fichiers figés les
# retiennent) ; seule l'écriture change, avec le singulier quand un entier vaut 1.
UNITES_ECRITES = {'dt': 'st', 'voix': 'voices', 'mesures': 'bars', 'temps': 'beats', 'pas': 'steps'}
SINGULIERS = {'voices': 'voice', 'bars': 'bar', 'beats': 'beat', 'steps': 'step'}


def unite_ecrite(unite):
    return UNITES_ECRITES.get(unite, unite)


def chiffres(a, decimales):
    """Un nombre positif, le point pour les décimales ; et s'il s'écrit zéro."""
    if decimales is None:
        q = math.floor(a * 100 + 0.5)
        if q < 100:         # sous 1 : deux décimales, sans zéro au bout
            return ('0' if q == 0 else f'0.{q // 10}' if q % 10 == 0 else f'0.{q // 10}{q % 10}'), q == 0
        q = math.floor(a * 10 + 0.5)
        if q < 100:
            return (str(q // 10) if q % 10 == 0 else f'{q // 10}.{q % 10}'), q == 0
        q = math.floor(a + 0.5)
        return str(q), q == 0
    p = 10 ** decimales
    q = math.floor(a * p + 0.5)
    s = str(q // p)
    if decimales:
        s += '.' + str(q % p).zfill(decimales)
    return s, q == 0


def nombre(r, v, decimales):
    s, nul = chiffres(abs(v), decimales)
    if nul:
        return s
    if v < 0:
        return MOINS + s
    return '+' + s if r['signe'] else s


def ecrire(r, v):
    """La valeur comme l'écran l'écrit : (texte, unité). « 3.3 » et « kHz », « +12 » et « st »."""
    if v != v:
        v = r['defaut']
    e = r['ecriture']
    if e == 'bascule':
        return ('On' if v >= 0.5 else 'Off'), ''
    if e == 'choix':
        i = int(min(max(arrondi(v), 0), len(r['choix']) - 1))
        return r['choix'][i], ''
    if r['genre'] == 'entier':
        v = float(arrondi(v))
    if r['texte_min'] is not None and v <= r['min']:
        return r['texte_min'], ''
    if r['texte_max'] is not None and v >= r['max']:
        return r['texte_max'], ''
    dec = 0 if r['genre'] == 'entier' else r['decimales']
    if e == 'frequence' or e == 'duree':
        if math.floor(abs(v) + 0.5) >= 1000:
            return nombre(r, v / 1000, dec), ('kHz' if e == 'frequence' else 's')
        return nombre(r, v, dec), unite_ecrite(r['unite'])
    if e == 'pano':
        w = int(arrondi(v))
        return ('0' if w == 0 else f'L {-w}' if w < 0 else f'R {w}'), ''
    if e == 'note':
        n = int(min(max(arrondi(v), 0), 127))
        return f'{NOTES[n % 12]}{n // 12 - 2}', ''
    if e == 'fraction':
        return f'{int(arrondi(v))}/{r["diviseur"]}', ''
    if e == 'fois':
        return f'×{int(arrondi(v))}', ''
    if e == 'etapes':
        n = len(r['choix'])
        t = min(max((v - r['min']) / (r['max'] - r['min']), 0.0), 1.0)
        i = int(min(math.floor(t * (n - 1)), n - 2))
        return f'{r["choix"][i]}–{r["choix"][i + 1]}', nombre(r, v, dec) + FINE + unite_ecrite(r['unite'])
    unite = unite_ecrite(r['unite'])
    if r['genre'] == 'entier' and v == 1:
        unite = SINGULIERS.get(unite, unite)
    return nombre(r, v, dec), unite


# --- Ce qui est figé -------------------------------------------------------------------

def empreinte(r):
    return {'code': r['code'], 'genre': r['genre'], 'unite': r['unite'],
            'choix': len(r['choix']) if r['genre'] == 'choix' else 0}


def verifier_figes(contrats, reglages, messages, figer):
    """Un identifiant figé ne disparaît pas et ne change pas ; un nouveau doit être figé."""
    dossier = os.path.join(contrats, 'figes')
    par_fichier = {}
    for r in reglages:
        par_fichier.setdefault(r['fichier'], {})[r['id']] = empreinte(r)
    connus = set()
    if os.path.isdir(dossier):
        for d, _, noms in os.walk(dossier):
            for nom in noms:
                if nom.endswith('.json'):
                    connus.add(os.path.relpath(os.path.join(d, nom), dossier))
    connus.discard('messages.json')
    nouveaux = []
    for fichier in sorted(connus | set(par_fichier)):
        chemin = os.path.join(dossier, fichier)
        fige = lire_json(chemin)['reglages'] if os.path.exists(chemin) else {}
        ici = par_fichier.get(fichier, {})
        for nom, avant in fige.items():
            refuser(nom in ici, f'identifiant retiré : {nom} (figé dans figes/{fichier}). Un réglage de trop '
                                f'reste dans le registre, marqué "retire": true.')
            apres = ici[nom]
            for cle, quoi in (('code', 'de code'), ('genre', 'de genre'), ('unite', 'd\'unité')):
                refuser(apres[cle] == avant[cle], f'{nom} a changé {quoi} ({avant[cle]} → {apres[cle]}) : '
                                                  f'un identifiant ne change jamais de sens')
            refuser(apres['choix'] >= avant['choix'], f'{nom} a perdu des choix ({avant["choix"]} → {apres["choix"]}) : '
                                                      f'un choix de trop reste, on ajoute à la fin')
        ajoutes = [nom for nom in ici if nom not in fige]
        ajoutes += [f'{nom} (des choix en plus)' for nom in fige if ici[nom] != fige[nom]]
        if ajoutes:
            if figer:
                os.makedirs(os.path.dirname(chemin), exist_ok=True)
                lignes = [f'    {json.dumps(n)}: {json.dumps(e)}' for n, e in sorted(ici.items(), key=lambda x: x[1]['code'])]
                with open(chemin, 'w', encoding='utf-8') as f:
                    f.write('{\n  "reglages": {\n' + ',\n'.join(lignes) + '\n  }\n}\n')
            nouveaux += ajoutes
    # Les messages : un code garde son nom et ses champs
    chemin = os.path.join(dossier, 'messages.json')
    fige = lire_json(chemin)['messages'] if os.path.exists(chemin) else {}
    ici = {str(m['code']): f'{m["nom"]}({",".join(c["type"] for c in m["champs"])})' for m in messages['messages']}
    for code, avant in fige.items():
        refuser(code in ici, f'message retiré : le code {code}, {avant} (figé dans figes/messages.json)')
        refuser(ici[code] == avant, f'le message de code {code} a changé ({avant} → {ici[code]}) : '
                                    f'un message qui change prend un nouveau code')
    ajoutes = [f'message {ici[c]}' for c in ici if c not in fige]
    if ajoutes and figer:
        os.makedirs(dossier, exist_ok=True)
        lignes = [f'    {json.dumps(c)}: {json.dumps(s)}' for c, s in sorted(ici.items(), key=lambda x: int(x[0]))]
        with open(chemin, 'w', encoding='utf-8') as f:
            f.write('{\n  "messages": {\n' + ',\n'.join(lignes) + '\n  }\n}\n')
    nouveaux += ajoutes
    refuser(figer or not nouveaux,
            f'{len(nouveaux)} identifiant(s) pas encore figé(s) : {", ".join(nouveaux[:6])}'
            f'{"…" if len(nouveaux) > 6 else ""}. Lance : python3 mac/contrats/generer.py --figer '
            f'(ou make -C mac figer), puis committe figes/.')
    return nouveaux


# --- Le protocole ------------------------------------------------------------------------

def lire_messages(contrats):
    p = lire_json(os.path.join(contrats, 'messages.json'))
    structures = {}
    for s in p['structures']:
        refuser(re.match(r'^[A-Z][A-Za-z0-9]*$', s['nom']), f'messages.json : nom de structure « {s["nom"]} »')
        refuser(s['nom'] not in structures, f'messages.json : structure « {s["nom"]} » en double')
        structures[s['nom']] = s
    p['par_structure'] = structures

    def type_connu(t, dans_structure):
        liste = t.endswith('[]')
        base = t[:-2] if liste else t
        if base in SCALAIRES or base == 'chaine':
            return True
        if base == 'octets':
            return not liste
        return base in structures and liste and not dans_structure
    for s in p['structures']:
        noms = [c['nom'] for c in s['champs']]
        refuser(len(set(noms)) == len(noms), f'messages.json : champ en double dans {s["nom"]}')
        for c in s['champs']:
            refuser(NOM_SIMPLE.match(c['nom']) and c['nom'] not in RESERVES, f'messages.json : champ « {c["nom"]} » de {s["nom"]}')
            refuser(type_connu(c['type'], True), f'messages.json : type « {c["type"]} » inconnu dans {s["nom"]}')
            libre(c['nom'], 'messages.json')
    codes, noms_m = {}, {}
    for m in p['messages']:
        refuser(NOM_SIMPLE.match(m.get('nom', '')), f'messages.json : nom de message « {m.get("nom")} »')
        refuser(isinstance(m.get('code'), int) and 1 <= m['code'] <= 65535, f'messages.json : code de {m["nom"]}')
        refuser(m['code'] not in codes, f'messages.json : code de message {m["code"]} en double '
                                        f'({m["nom"]} et {codes.get(m["code"])})')
        refuser(m['nom'] not in noms_m, f'messages.json : message « {m["nom"]} » en double')
        refuser(camel(m['nom']) not in structures, f'messages.json : le message {m["nom"]} porte le nom d\'une structure')
        refuser(m.get('vers') in ('moteur', 'app'), f'messages.json : {m["nom"]} va vers « {m.get("vers")} »')
        codes[m['code']] = m['nom']
        noms_m[m['nom']] = m
        noms = [c['nom'] for c in m['champs']]
        refuser(len(set(noms)) == len(noms), f'messages.json : champ en double dans {m["nom"]}')
        for c in m['champs']:
            refuser(NOM_SIMPLE.match(c['nom']) and c['nom'] not in RESERVES,
                    f'messages.json : champ « {c["nom"]} » de {m["nom"]}')
            refuser(type_connu(c['type'], False), f'messages.json : type « {c["type"]} » inconnu dans {m["nom"]}')
            libre(c['nom'], 'messages.json')
    p['par_nom'] = noms_m
    ce = [e['code'] for e in p['erreurs']]
    refuser(len(set(ce)) == len(ce), 'messages.json : code d\'erreur en double')
    for e in p['erreurs']:
        refuser(NOM_SIMPLE.match(e['id']), f'messages.json : nom d\'erreur « {e["id"]} »')
        libre(e['id'], 'messages.json')
    return p


def coder_champ(p, t, v):
    if t.endswith('[]'):
        refuser(isinstance(v, list) and len(v) <= 65535, f'une liste attendue pour {t}')
        return struct.pack('<H', len(v)) + b''.join(coder_champ(p, t[:-2], x) for x in v)
    if t in SCALAIRES:
        return struct.pack('<' + SCALAIRES[t][0], v)
    if t == 'chaine':
        o = v.encode('utf-8')
        refuser(len(o) <= 65535, 'chaîne trop longue')
        return struct.pack('<H', len(o)) + o
    if t == 'octets':
        o = bytes.fromhex(v)
        return struct.pack('<I', len(o)) + o
    return b''.join(coder_champ(p, c['type'], v[c['nom']]) for c in p['par_structure'][t]['champs'])


def coder(p, message):
    """Un message (un dictionnaire, « type » : son nom) en une trame entière."""
    m = p['par_nom'][message['type']]
    attendus = {c['nom'] for c in m['champs']} | {'type'}
    refuser(set(message) == attendus, f'{message["type"]} : champs {sorted(set(message) ^ attendus)} en trop ou manquants')
    corps = struct.pack('<H', m['code']) + b''.join(coder_champ(p, c['type'], message[c['nom']]) for c in m['champs'])
    return struct.pack('<I', len(corps)) + corps


def decoder_champ(p, t, o, i):
    if t.endswith('[]'):
        n, = struct.unpack_from('<H', o, i)
        i += 2
        liste = []
        for _ in range(n):
            v, i = decoder_champ(p, t[:-2], o, i)
            liste.append(v)
        return liste, i
    if t in SCALAIRES:
        f, n = SCALAIRES[t]
        return struct.unpack_from('<' + f, o, i)[0], i + n
    if t == 'chaine':
        n, = struct.unpack_from('<H', o, i)
        refuser(i + 2 + n <= len(o), 'chaîne tronquée')
        return o[i + 2:i + 2 + n].decode('utf-8'), i + 2 + n
    if t == 'octets':
        n, = struct.unpack_from('<I', o, i)
        refuser(i + 4 + n <= len(o), 'octets tronqués')
        return o[i + 4:i + 4 + n].hex(), i + 4 + n
    d = {}
    for c in p['par_structure'][t]['champs']:
        d[c['nom']], i = decoder_champ(p, c['type'], o, i)
    return d, i


def decoder(p, trame):
    n, code = struct.unpack_from('<IH', trame, 0)
    refuser(n == len(trame) - 4, 'la longueur de la trame ne va pas')
    m = next(x for x in p['messages'] if x['code'] == code)
    d, i = {'type': m['nom']}, 6
    for c in m['champs']:
        d[c['nom']], i = decoder_champ(p, c['type'], trame, i)
    refuser(i == len(trame), 'des octets en trop')
    return d


# --- Les vecteurs --------------------------------------------------------------------------

def verifier_vecteurs(contrats, reglages, messages):
    par_id = {r['id']: r for r in reglages}
    v = lire_json(os.path.join(contrats, 'vecteurs', 'valeurs.json'))['valeurs']
    for x in v:
        r = par_id.get(x['id'])
        refuser(r is not None, f'vecteurs/valeurs.json : « {x["id"]} » inconnu')
        texte, unite = ecrire(r, x['valeur'])
        refuser((texte, unite) == (x['texte'], x['unite']),
                f'vecteurs/valeurs.json : {x["id"]} = {x["valeur"]} s\'écrit « {texte} » « {unite} », '
                f'le vecteur attend « {x["texte"]} » « {x["unite"]} »')
        if r['genre'] == 'choix':
            continue        # la place d'un choix bouge quand on en ajoute un : seule son écriture est promise
        refuser(abs(vers_norme(r, x['valeur']) - x['norme']) < 1e-9,
                f'vecteurs/valeurs.json : {x["id"]} = {x["valeur"]} est à {vers_norme(r, x["valeur"])!r} de sa jauge, '
                f'le vecteur attend {x["norme"]!r}')
        refuser(abs(de_norme(r, x['norme']) - x['retour']) <= 1e-9 * max(1.0, abs(x['retour'])),
                f'vecteurs/valeurs.json : {x["id"]} à {x["norme"]} de sa jauge vaut {de_norme(r, x["norme"])!r}, '
                f'le vecteur attend {x["retour"]!r}')
    t = lire_json(os.path.join(contrats, 'vecteurs', 'trames.json'))['trames']
    vus = set()
    for x in t:
        nom = x['message']['type']
        refuser(nom in messages['par_nom'], f'vecteurs/trames.json : message « {nom} » inconnu')
        vus.add(nom)
        trame = coder(messages, x['message'])
        refuser(trame.hex() == x['hexa'], f'vecteurs/trames.json : « {x["nom"]} » s\'écrit {trame.hex()}, '
                                          f'le vecteur attend {x["hexa"]}')
        refuser(coder(messages, decoder(messages, bytes.fromhex(x['hexa']))) == trame,
                f'vecteurs/trames.json : « {x["nom"]} » ne se relit pas à l\'identique')
    manquent = [m['nom'] for m in messages['messages'] if m['nom'] not in vus]
    refuser(not manquent, f'vecteurs/trames.json : pas de trame pour {", ".join(manquent)}')
    return v, t


# --- Le C++ fabriqué ----------------------------------------------------------------------------

ENTETE = 'Fabriqué par mac/contrats/generer.py : ne pas modifier. La source : mac/contrats/.'


def cpp_chaine(s):
    """Une chaîne C++, l'UTF-8 en octets."""
    if s is None:
        return 'nullptr'
    r = '"'
    for o in s.encode('utf-8'):
        c = chr(o)
        if c in '"\\':
            r += '\\' + c
        elif 32 <= o < 127 and c != '?':
            r += c
        else:
            r += f'\\{o:03o}'
    return r + '"'


def cpp_nombre(x):
    s = repr(float(x))
    return s


def cpp_nom(s):
    return s.replace('.', '_')


def camel(s):
    return ''.join(p[:1].upper() + p[1:] for p in s.split('_'))


def cpp_registre(reglages, modules, adresses):
    h = [f'// {ENTETE}', '// Le registre des réglages : identifiants, bornes, courbes, écriture.', '#pragma once', '',
         '#include <cstddef>', '#include <cstdint>', '#include <string_view>', '',
         'namespace atelier::reg {', '',
         f'enum class Genre : std::uint8_t {{ {", ".join(GENRES)} }};',
         f'enum class Courbe : std::uint8_t {{ {", ".join(COURBES)} }};',
         f'enum class Ecriture : std::uint8_t {{ {", ".join(ECRITURES)} }};',
         f'enum class Portee : std::uint8_t {{ {", ".join(p["id"] + " = " + str(p["n"]) for p in adresses["portees"])} }};',
         '',
         '// Un réglage. Sa valeur est dans son unité ; « code » est ce qui voyage dans le protocole.',
         'struct Reglage {',
         '    std::uint16_t code;', '    const char* id;', '    const char* nom;', '    const char* nom_long;',
         '    const char* unite;', '    const char* texte_min;      // ce qui s\'écrit au minimum, ou nullptr',
         '    const char* texte_max;      // au maximum',
         '    Genre genre;', '    Courbe courbe;', '    Ecriture ecriture;', '    Portee portee;',
         '    double min, max, defaut;', '    double exposant, plancher;',
         '    double centre;              // d\'où part la jauge, si a_centre',
         '    double etendue_mod;         // ce que valent 100 % de modulation ; 0 : toute la course',
         '    const double* points;       // courbe points : nb_points paires (place, valeur)',
         '    const char* const* choix;   // les noms des choix, ou des étapes',
         '    std::uint16_t nb_points, nb_choix, diviseur;',
         '    std::int8_t decimales;      // −1 : selon la grandeur',
         '    bool a_centre, signe, se_module, se_verrouille, se_lisse, retire;',
         '};', '',
         f'inline constexpr std::size_t NB_REGLAGES = {len(reglages)};',
         '// Triés par code.', 'extern const Reglage REGLAGES[NB_REGLAGES];', '',
         '// Les codes, par nom : id::filtre1_coupure.', 'namespace id {']
    for r in reglages:
        h.append(f'inline constexpr std::uint16_t {cpp_nom(r["id"])} = {r["code"]};')
    h += ['}  // namespace id', '', '// Le code de chaque module (le haut du code d\'un réglage ; la sorte d\'un effet).',
          'namespace code_module {']
    for m in modules:
        for i in m['instances']:
            h.append(f'inline constexpr std::uint8_t {i["prefixe"]} = {i["code"]};')
    h += ['}  // namespace code_module', '']
    effets = [i['code'] for m in modules if m.get('famille') for i in m['instances']]
    h += [f'inline constexpr std::size_t NB_EFFETS = {len(effets)};',
          f'inline constexpr std::uint8_t EFFETS[NB_EFFETS] = {{ {", ".join(map(str, effets))} }};', '']
    h += ['// Les tranches, les nombres, les sources de modulation (adresses.json).', 'namespace tranche {']
    for t in adresses['tranches']:
        h.append(f'inline constexpr std::uint8_t {t["id"]} = {t["n"]};')
    h += [f'inline constexpr std::uint8_t morceau = {adresses["tranche_morceau"]};',
          f'inline constexpr std::size_t NOMBRE = {len(adresses["tranches"])};', '}  // namespace tranche', '',
          'namespace nb {']
    for k, v in adresses['nombres'].items():
        h.append(f'inline constexpr std::size_t {k} = {v};')
    h += ['}  // namespace nb', '', 'namespace source {']
    for s in adresses['sources']:
        h.append(f'inline constexpr std::uint8_t {s["id"]} = {s["n"]};')
    h += [f'inline constexpr std::uint8_t aucune = {adresses["source_aucune"]};', '}  // namespace source', '',
          'namespace molette {']
    for s in adresses['molettes']:
        h.append(f'inline constexpr std::uint8_t {s["id"]} = {s["n"]};')
    h += ['}  // namespace molette', '', 'namespace sonde {']
    for s in adresses['sondes']:
        h.append(f'inline constexpr std::uint8_t {s["id"]} = {s["n"]};')
    h += [f'inline constexpr std::size_t NOMBRE = {len(adresses["sondes"])};', '}  // namespace sonde', '',
          '// Les gestes du live (le message live_dose).', 'namespace geste {']
    for g in adresses['gestes']:
        h.append(f'inline constexpr std::uint8_t {en_cpp(g["id"])} = {g["n"]};')
    h += [f'inline constexpr std::size_t NOMBRE = {len(adresses["gestes"])};', '}  // namespace geste', '',
          '// Le réglage de ce code, ou nullptr. Sans attente : le fil du son peut l\'appeler.',
          'const Reglage* trouver(std::uint16_t code) noexcept [[clang::nonblocking]];',
          '// Le réglage de ce nom (« filtre1.coupure »), ou nullptr. Lent : pas pour le fil du son.',
          'const Reglage* trouver(std::string_view id) noexcept;',
          '// La valeur ramenée dans ses bornes (arrondie pour un entier, un choix, une bascule).',
          'double borner(const Reglage& r, double v) noexcept [[clang::nonblocking]];',
          '// De la place sur la jauge (0 à 1) à la valeur, et retour.',
          'double de_norme(const Reglage& r, double t) noexcept [[clang::nonblocking]];',
          'double vers_norme(const Reglage& r, double v) noexcept [[clang::nonblocking]];',
          '// La tranche et le rang vont-ils à la portée de ce réglage ?',
          'bool adresse_valide(const Reglage& r, std::uint8_t tranche, std::uint16_t rang) noexcept [[clang::nonblocking]];',
          '',
          '// La valeur comme l\'écran l\'écrit, en UTF-8 : « 3.3 » et « kHz », « +12 » et « st ».',
          'struct Ecrit {', '    char texte[48];', '    char unite[24];', '};',
          'Ecrit ecrire(const Reglage& r, double v) noexcept;', '', '}  // namespace atelier::reg', '']

    c = [f'// {ENTETE}', '#include "registre_gen.h"', '', '#include <cmath>', '#include <cstdio>', '#include <cstring>', '',
         'namespace atelier::reg {', '', 'namespace {', '']
    for r in reglages:
        if r['choix']:
            c.append(f'const char* const CHOIX_{r["code"]}[] = {{ {", ".join(cpp_chaine(x) for x in r["choix"])} }};')
        if r['points']:
            c.append(f'const double POINTS_{r["code"]}[] = {{ '
                     f'{", ".join(cpp_nombre(a) + ", " + cpp_nombre(b) for a, b in r["points"])} }};')
    c += ['', '}  // namespace', '', 'const Reglage REGLAGES[NB_REGLAGES] = {']
    for r in reglages:
        b = lambda x: 'true' if x else 'false'
        c.append('    { %d, %s, %s, %s, %s, %s, %s, Genre::%s, Courbe::%s, Ecriture::%s, Portee::%s, %s, %s, %s, %s, %s, %s, %s, '
                 '%s, %s, %d, %d, %d, %d, %s, %s, %s, %s, %s, %s },' % (
                     r['code'], cpp_chaine(r['id']), cpp_chaine(r['nom']), cpp_chaine(r['nom_long']),
                     cpp_chaine(unite_ecrite(r['unite'])), cpp_chaine(r['texte_min']), cpp_chaine(r['texte_max']), r['genre'], r['courbe'], r['ecriture'],
                     r['portee'], cpp_nombre(r['min']), cpp_nombre(r['max']), cpp_nombre(r['defaut']),
                     cpp_nombre(r['exposant']), cpp_nombre(r['plancher']),
                     cpp_nombre(r['centre'] if r['centre'] is not None else 0),
                     cpp_nombre(r['etendue_mod'] or 0),
                     f'POINTS_{r["code"]}' if r['points'] else 'nullptr',
                     f'CHOIX_{r["code"]}' if r['choix'] else 'nullptr',
                     len(r['points']), len(r['choix']), r['diviseur'],
                     -1 if r['decimales'] is None else r['decimales'],
                     b(r['centre'] is not None), b(r['signe']), b(r['se_module']), b(r['se_verrouille']),
                     b(r['se_lisse']), b(r['retire'])))
    c += ['};', '', 'namespace {', '', 'struct PorteeInfo {', '    std::uint16_t tranches;   // un bit par tranche',
          '    bool morceau;', '    std::uint16_t rangs;', '};', 'const PorteeInfo PORTEES[] = {']
    for p in sorted(adresses['portees'], key=lambda x: x['n']):
        bits = sum(1 << t for t in p['tranches'] if t < 16)
        c.append(f'    {{ {bits}, {"true" if adresses["tranche_morceau"] in p["tranches"] else "false"}, {p["rangs"]} }},'
                 f'   // {p["id"]}')
    c += ['};', '', '// Un rang de plus, à un seul module (adresses.json, « au_dela »).', 'struct AuDela {', '    Portee portee;', '    std::uint16_t rang;',
          '    std::uint8_t module;', '    std::uint16_t tranches;', '};', 'const AuDela AU_DELA[] = {']
    codes = {r['module']: r['code'] >> 8 for r in reglages}
    for x in adresses['au_dela']:
        c.append(f'    {{Portee::{x["portee"]}, {x["rang"]}, {codes[x["module"]]}, {sum(1 << t for t in x["tranches"])}}},')
    c += ['};', '', CPP_VALEUR, '}  // namespace atelier::reg', '']
    return '\n'.join(h), '\n'.join(c).replace('@MORCEAU@', str(adresses['tranche_morceau']))


CPP_VALEUR = r'''double arrondi(double x) noexcept [[clang::nonblocking]] { return std::floor(x + 0.5); }

// Un nombre positif, le point pour les décimales, à la fin de « s » ; rend vrai s'il s'écrit zéro.
bool chiffres(char* s, std::size_t n, double a, int decimales) noexcept {
    std::size_t l = std::strlen(s);
    if (decimales < 0) {
        long long q = static_cast<long long>(std::floor(a * 100 + 0.5));
        if (q < 100) {      // sous 1 : deux décimales, sans zéro au bout
            if (q == 0) std::snprintf(s + l, n - l, "0");
            else if (q % 10 == 0) std::snprintf(s + l, n - l, "0.%lld", q / 10);
            else std::snprintf(s + l, n - l, "0.%lld%lld", q / 10, q % 10);
            return q == 0;
        }
        q = static_cast<long long>(std::floor(a * 10 + 0.5));
        if (q < 100) {
            if (q % 10 == 0) std::snprintf(s + l, n - l, "%lld", q / 10);
            else std::snprintf(s + l, n - l, "%lld.%lld", q / 10, q % 10);
            return q == 0;
        }
        q = static_cast<long long>(std::floor(a + 0.5));
        std::snprintf(s + l, n - l, "%lld", q);
        return q == 0;
    }
    long long p = 1;
    for (int i = 0; i < decimales; i++) p *= 10;
    long long q = static_cast<long long>(std::floor(a * static_cast<double>(p) + 0.5));
    if (decimales > 0) std::snprintf(s + l, n - l, "%lld.%0*lld", q / p, decimales, q % p);
    else std::snprintf(s + l, n - l, "%lld", q / p);
    return q == 0;
}

void nombre(char* s, std::size_t n, const Reglage& r, double v, int decimales) noexcept {
    char c[40] = "";
    bool nul = chiffres(c, sizeof c, std::fabs(v), decimales);
    const char* signe = nul ? "" : (v < 0 ? "\xe2\x88\x92" : (r.signe ? "+" : ""));
    std::size_t l = std::strlen(s);
    std::snprintf(s + l, n - l, "%s%s", signe, c);
}

const char* const NOTES[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };

// L'unité d'un entier qui vaut 1.
const char* singulier(const char* u) noexcept {
    static const char* const S[][2] = { { "voices", "voice" }, { "bars", "bar" }, { "beats", "beat" }, { "steps", "step" } };
    for (const auto& s : S)
        if (std::strcmp(u, s[0]) == 0) return s[1];
    return u;
}

}  // namespace

const Reglage* trouver(std::uint16_t code) noexcept [[clang::nonblocking]] {
    std::size_t a = 0, b = NB_REGLAGES;
    while (a < b) {
        std::size_t m = (a + b) / 2;
        if (REGLAGES[m].code < code) a = m + 1;
        else b = m;
    }
    return a < NB_REGLAGES && REGLAGES[a].code == code ? &REGLAGES[a] : nullptr;
}

const Reglage* trouver(std::string_view id) noexcept {
    for (const Reglage& r : REGLAGES)
        if (id == r.id) return &r;
    return nullptr;
}

double borner(const Reglage& r, double v) noexcept [[clang::nonblocking]] {
    if (v != v) return r.defaut;
    v = v < r.min ? r.min : (v > r.max ? r.max : v);
    return r.genre != Genre::continu ? arrondi(v) : v;
}

double de_norme(const Reglage& r, double t) noexcept [[clang::nonblocking]] {
    t = t == t ? (t < 0 ? 0 : (t > 1 ? 1 : t)) : 0;
    double v;
    switch (r.courbe) {
        case Courbe::exp: {
            double bas = r.plancher > 0 ? r.plancher : r.min;
            v = t <= 0 ? r.min : bas * std::pow(r.max / bas, t);
            break;
        }
        case Courbe::puis:
            v = r.min + (r.max - r.min) * std::pow(t, r.exposant);
            break;
        case Courbe::points: {
            v = r.max;
            for (std::uint16_t i = 0; i + 1 < r.nb_points; i++) {
                double ta = r.points[2 * i], va = r.points[2 * i + 1];
                double tb = r.points[2 * i + 2], vb = r.points[2 * i + 3];
                if (t <= tb) {
                    v = va + (vb - va) * (t - ta) / (tb - ta);
                    break;
                }
            }
            break;
        }
        default:
            v = r.min + (r.max - r.min) * t;
    }
    return borner(r, v);
}

double vers_norme(const Reglage& r, double v) noexcept [[clang::nonblocking]] {
    v = v == v ? (v < r.min ? r.min : (v > r.max ? r.max : v)) : r.defaut;
    switch (r.courbe) {
        case Courbe::exp: {
            double bas = r.plancher > 0 ? r.plancher : r.min;
            return v <= bas ? 0 : std::log(v / bas) / std::log(r.max / bas);
        }
        case Courbe::puis:
            return std::pow((v - r.min) / (r.max - r.min), 1.0 / r.exposant);
        case Courbe::points:
            for (std::uint16_t i = 0; i + 1 < r.nb_points; i++) {
                double ta = r.points[2 * i], va = r.points[2 * i + 1];
                double tb = r.points[2 * i + 2], vb = r.points[2 * i + 3];
                if (v <= vb) return ta + (tb - ta) * (v - va) / (vb - va);
            }
            return 1;
        default:
            return (v - r.min) / (r.max - r.min);
    }
}

bool adresse_valide(const Reglage& r, std::uint8_t tranche, std::uint16_t rang) noexcept [[clang::nonblocking]] {
    const PorteeInfo& p = PORTEES[static_cast<std::size_t>(r.portee)];
    bool ici = tranche == @MORCEAU@ ? p.morceau : (tranche < 16 && ((p.tranches >> tranche) & 1) != 0);
    if (ici && rang < p.rangs) return true;
    for (const AuDela& x : AU_DELA)
        if (r.portee == x.portee && rang == x.rang && (r.code >> 8) == x.module && tranche < 16 && ((x.tranches >> tranche) & 1) != 0) return true;
    return false;
}

Ecrit ecrire(const Reglage& r, double v) noexcept {
    Ecrit e{};
    if (v != v) v = r.defaut;
    auto texte = [&e](const char* s) { std::snprintf(e.texte, sizeof e.texte, "%s", s); };
    auto unite = [&e](const char* s) { std::snprintf(e.unite, sizeof e.unite, "%s", s); };
    if (r.ecriture == Ecriture::bascule) {
        texte(v >= 0.5 ? "On" : "Off");
        return e;
    }
    if (r.ecriture == Ecriture::choix) {
        double i = arrondi(v);
        i = i < 0 ? 0 : (i > r.nb_choix - 1 ? r.nb_choix - 1 : i);
        texte(r.choix[static_cast<std::size_t>(i)]);
        return e;
    }
    if (r.genre == Genre::entier) v = arrondi(v);
    if (r.texte_min != nullptr && v <= r.min) {
        texte(r.texte_min);
        return e;
    }
    if (r.texte_max != nullptr && v >= r.max) {
        texte(r.texte_max);
        return e;
    }
    int dec = r.genre == Genre::entier ? 0 : r.decimales;
    switch (r.ecriture) {
        case Ecriture::frequence:
        case Ecriture::duree:
            if (std::floor(std::fabs(v) + 0.5) >= 1000) {
                nombre(e.texte, sizeof e.texte, r, v / 1000, dec);
                unite(r.ecriture == Ecriture::frequence ? "kHz" : "s");
            } else {
                nombre(e.texte, sizeof e.texte, r, v, dec);
                unite(r.unite);
            }
            return e;
        case Ecriture::pano: {
            long long w = static_cast<long long>(arrondi(v));
            if (w == 0) texte("0");
            else std::snprintf(e.texte, sizeof e.texte, "%s %lld", w < 0 ? "L" : "R", w < 0 ? -w : w);
            return e;
        }
        case Ecriture::note: {
            double n = arrondi(v);
            int i = static_cast<int>(n < 0 ? 0 : (n > 127 ? 127 : n));
            std::snprintf(e.texte, sizeof e.texte, "%s%d", NOTES[i % 12], i / 12 - 2);
            return e;
        }
        case Ecriture::fraction:
            std::snprintf(e.texte, sizeof e.texte, "%lld/%d", static_cast<long long>(arrondi(v)), static_cast<int>(r.diviseur));
            return e;
        case Ecriture::fois:
            std::snprintf(e.texte, sizeof e.texte, "\xc3\x97%lld", static_cast<long long>(arrondi(v)));
            return e;
        case Ecriture::etapes: {
            double t = (v - r.min) / (r.max - r.min);
            t = t < 0 ? 0 : (t > 1 ? 1 : t);
            double i = std::floor(t * (r.nb_choix - 1));
            if (i > r.nb_choix - 2) i = r.nb_choix - 2;
            std::size_t k = static_cast<std::size_t>(i);
            std::snprintf(e.texte, sizeof e.texte, "%s\xe2\x80\x93%s", r.choix[k], r.choix[k + 1]);
            nombre(e.unite, sizeof e.unite, r, v, dec);
            std::size_t l = std::strlen(e.unite);
            std::snprintf(e.unite + l, sizeof e.unite - l, "\xe2\x80\xaf%s", r.unite);
            return e;
        }
        default:
            nombre(e.texte, sizeof e.texte, r, v, dec);
            unite(r.genre == Genre::entier && v == 1 ? singulier(r.unite) : r.unite);
            return e;
    }
}
'''


CPP_TYPES = {'u8': 'std::uint8_t', 'u16': 'std::uint16_t', 'u32': 'std::uint32_t', 'i8': 'std::int8_t',
             'i16': 'std::int16_t', 'i32': 'std::int32_t', 'f32': 'float', 'f64': 'double', 'chaine': 'std::string',
             'octets': 'Octets'}


def cpp_type(t):
    if t.endswith('[]'):
        return f'std::vector<{cpp_type(t[:-2])}>'
    return CPP_TYPES.get(t, t)


def cpp_protocole(p):
    h = [f'// {ENTETE}', '// Le protocole entre l\'app et le moteur : les messages, leur écriture en trames, leur lecture.',
         '#pragma once', '', '#include <cstddef>', '#include <cstdint>', '#include <span>', '#include <string>',
         '#include <variant>', '#include <vector>', '', 'namespace atelier::msg {', '',
         f'inline constexpr std::uint16_t VERSION = {p["version"]};',
         f'inline constexpr std::uint32_t TRAME_MAX = {p["trame_max"]};', '', 'namespace erreur {']
    for e in p['erreurs']:
        h.append(f'inline constexpr std::uint16_t {e["id"]} = {e["code"]};   // {e["quoi"]}')
    h += ['}  // namespace erreur', '', '// Des octets tels quels (un fichier).', 'struct Octets {',
          '    std::vector<std::uint8_t> octets;', '    bool operator==(const Octets&) const = default;', '};', '']
    for s in p['structures']:
        h.append(f'// {s["quoi"]}')
        h.append(f'struct {s["nom"]} {{')
        for c in s['champs']:
            h.append(f'    {cpp_type(c["type"])} {c["nom"]}{{}};')
        h += [f'    bool operator==(const {s["nom"]}&) const = default;', '};', '']
    for m in p['messages']:
        h.append(f'// {m["quoi"]}')
        h.append(f'struct {camel(m["nom"])} {{')
        h.append(f'    static constexpr std::uint16_t CODE = {m["code"]};')
        for c in m['champs']:
            h.append(f'    {cpp_type(c["type"])} {c["nom"]}{{}};' + (f'   // {c["quoi"]}' if c.get('quoi') else ''))
        h += [f'    bool operator==(const {camel(m["nom"])}&) const = default;', '};', '']
    h += ['// Un message reçu ; std::monostate : rien de lisible.',
          'using Message = std::variant<std::monostate, ' + ', '.join(camel(m['nom']) for m in p['messages']) + '>;', '',
          '// Écrit la trame entière (sa longueur comprise) à la fin de « sortie ».']
    for m in p['messages']:
        h.append(f'void coder(const {camel(m["nom"])}& m, std::vector<std::uint8_t>& sortie);')
    h += ['',
          'enum class Lu { ok, inconnu, illisible };',
          '// Lit le corps d\'une trame (le code puis les champs, sans la longueur). « code » est rempli dès',
          '// qu\'il y a deux octets : un code inconnu se saute et se note, il ne casse rien.',
          'Lu decoder(std::span<const std::uint8_t> corps, Message& m, std::uint16_t& code);',
          '// Le nom d\'un message, ou « ? ».',
          'const char* nom_du_code(std::uint16_t code) noexcept;', '',
          '// Découpe en trames ce qui arrive de la prise, par morceaux de toute taille.',
          'class Decoupeur {', 'public:', '    void ajouter(std::span<const std::uint8_t> octets);',
          '    // Le corps de la trame suivante, s\'il est arrivé en entier.',
          '    bool suivante(std::vector<std::uint8_t>& corps);',
          '    // Une longueur impossible est arrivée : la prise est à fermer.',
          '    bool casse() const noexcept { return casse_; }', '', 'private:',
          '    std::vector<std::uint8_t> tampon_;', '    std::size_t debut_ = 0;', '    bool casse_ = false;', '};', '',
          '}  // namespace atelier::msg', '']

    c = [f'// {ENTETE}', '#include "protocole_gen.h"', '', '#include <cstring>', '', 'namespace atelier::msg {', '',
         'namespace {', '',
         CPP_OCTETS.replace('@STRUCTURES@', ''.join(
             f'void ecrire(std::vector<std::uint8_t>& o, const {s["nom"]}& v);\nbool lire(Lecteur& l, {s["nom"]}& v);\n'
             for s in p['structures'])).replace('\nvoid ecrire(', '\n[[maybe_unused]] void ecrire(')
         .replace('\nbool lire(', '\n[[maybe_unused]] bool lire(')]
    for s in p['structures']:
        c.append(f'void ecrire(std::vector<std::uint8_t>& o, const {s["nom"]}& v) {{')
        for ch in s['champs']:
            c.append(f'    ecrire(o, v.{ch["nom"]});')
        c += ['}', f'bool lire(Lecteur& l, {s["nom"]}& v) {{',
              '    return ' + ' && '.join(f'lire(l, v.{ch["nom"]})' for ch in s['champs']) + ';', '}', '']
    c += ['}  // namespace', '']
    for m in p['messages']:
        n = camel(m['nom'])
        c.append(f'void coder(const {n}& m, std::vector<std::uint8_t>& sortie) {{')
        c.append('    std::size_t debut = entete(sortie, m.CODE);')
        if not m['champs']:
            c.append('    (void)m;')
        for ch in m['champs']:
            c.append(f'    ecrire(sortie, m.{ch["nom"]});')
        c += ['    fermer(sortie, debut);', '}', '']
    c += ['Lu decoder(std::span<const std::uint8_t> corps, Message& m, std::uint16_t& code) {',
          '    m = std::monostate{};', '    code = 0;', '    Lecteur l{corps, 0};',
          '    if (!lire(l, code)) return Lu::illisible;', '    switch (code) {']
    for m in p['messages']:
        n = camel(m['nom'])
        c.append(f'        case {n}::CODE: {{')
        c.append(f'            {n} v;')
        if m['champs']:
            c.append('            if (!(' + ' && '.join(f'lire(l, v.{ch["nom"]})' for ch in m['champs']) +
                     ')) return Lu::illisible;')
        c += ['            m = std::move(v);', '            return Lu::ok;', '        }']
    c += ['        default:', '            return Lu::inconnu;', '    }', '}', '',
          'const char* nom_du_code(std::uint16_t code) noexcept {', '    switch (code) {']
    for m in p['messages']:
        c.append(f'        case {m["code"]}: return "{m["nom"]}";')
    c += ['        default: return "?";', '    }', '}', '', CPP_DECOUPEUR, '}  // namespace atelier::msg', '']
    return '\n'.join(h), '\n'.join(c)


CPP_OCTETS = r'''struct Lecteur {
    std::span<const std::uint8_t> o;
    std::size_t i;
};

template <typename T>
void brut(std::vector<std::uint8_t>& o, T v) {
    std::uint8_t b[sizeof(T)];
    std::memcpy(b, &v, sizeof(T));    // le Mac est petit-boutiste, comme le protocole
    o.insert(o.end(), b, b + sizeof(T));
}
template <typename T>
bool brut(Lecteur& l, T& v) {
    if (l.o.size() - l.i < sizeof(T)) return false;
    std::memcpy(&v, l.o.data() + l.i, sizeof(T));
    l.i += sizeof(T);
    return true;
}

void ecrire(std::vector<std::uint8_t>& o, std::uint8_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, std::uint16_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, std::uint32_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, std::int8_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, std::int16_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, std::int32_t v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, float v) { brut(o, v); }
void ecrire(std::vector<std::uint8_t>& o, double v) { brut(o, v); }
bool lire(Lecteur& l, std::uint8_t& v) { return brut(l, v); }
bool lire(Lecteur& l, std::uint16_t& v) { return brut(l, v); }
bool lire(Lecteur& l, std::uint32_t& v) { return brut(l, v); }
bool lire(Lecteur& l, std::int8_t& v) { return brut(l, v); }
bool lire(Lecteur& l, std::int16_t& v) { return brut(l, v); }
bool lire(Lecteur& l, std::int32_t& v) { return brut(l, v); }
bool lire(Lecteur& l, float& v) { return brut(l, v); }
bool lire(Lecteur& l, double& v) { return brut(l, v); }

// Une chaîne ou une liste trop longue pour son compteur est coupée : elle reste lisible.
void ecrire(std::vector<std::uint8_t>& o, const std::string& v) {
    std::size_t n = v.size() > 65535 ? 65535 : v.size();
    brut(o, static_cast<std::uint16_t>(n));
    o.insert(o.end(), v.begin(), v.begin() + static_cast<std::ptrdiff_t>(n));
}
bool lire(Lecteur& l, std::string& v) {
    std::uint16_t n = 0;
    if (!brut(l, n) || l.o.size() - l.i < n) return false;
    v.assign(reinterpret_cast<const char*>(l.o.data() + l.i), n);
    l.i += n;
    return true;
}

void ecrire(std::vector<std::uint8_t>& o, const Octets& v) {
    brut(o, static_cast<std::uint32_t>(v.octets.size()));
    o.insert(o.end(), v.octets.begin(), v.octets.end());
}
bool lire(Lecteur& l, Octets& v) {
    std::uint32_t n = 0;
    if (!brut(l, n) || l.o.size() - l.i < n) return false;
    v.octets.assign(l.o.begin() + static_cast<std::ptrdiff_t>(l.i), l.o.begin() + static_cast<std::ptrdiff_t>(l.i + n));
    l.i += n;
    return true;
}

@STRUCTURES@
template <typename T>
void ecrire(std::vector<std::uint8_t>& o, const std::vector<T>& v) {
    std::size_t n = v.size() > 65535 ? 65535 : v.size();
    brut(o, static_cast<std::uint16_t>(n));
    for (std::size_t i = 0; i < n; i++) ecrire(o, v[i]);
}
template <typename T>
bool lire(Lecteur& l, std::vector<T>& v) {
    std::uint16_t n = 0;
    if (!brut(l, n)) return false;
    v.clear();
    for (std::uint16_t i = 0; i < n; i++) {
        T x{};
        if (!lire(l, x)) return false;
        v.push_back(std::move(x));
    }
    return true;
}

std::size_t entete(std::vector<std::uint8_t>& o, std::uint16_t code) {
    std::size_t debut = o.size();
    brut(o, static_cast<std::uint32_t>(0));
    brut(o, code);
    return debut;
}
void fermer(std::vector<std::uint8_t>& o, std::size_t debut) {
    std::uint32_t n = static_cast<std::uint32_t>(o.size() - debut - 4);
    std::memcpy(o.data() + debut, &n, 4);
}
'''

CPP_DECOUPEUR = r'''void Decoupeur::ajouter(std::span<const std::uint8_t> octets) {
    // Ce qui est lu s'en va, même si une trame est toujours en cours : un flot sans pause ne remplit pas la mémoire.
    if (debut_ >= 1 << 16) {
        tampon_.erase(tampon_.begin(), tampon_.begin() + static_cast<std::ptrdiff_t>(debut_));
        debut_ = 0;
    }
    tampon_.insert(tampon_.end(), octets.begin(), octets.end());
}

bool Decoupeur::suivante(std::vector<std::uint8_t>& corps) {
    if (casse_ || tampon_.size() - debut_ < 4) return false;
    std::uint32_t n = 0;
    std::memcpy(&n, tampon_.data() + debut_, 4);
    if (n < 2 || n > TRAME_MAX) {
        casse_ = true;
        return false;
    }
    if (tampon_.size() - debut_ - 4 < n) return false;
    auto d = tampon_.begin() + static_cast<std::ptrdiff_t>(debut_ + 4);
    corps.assign(d, d + static_cast<std::ptrdiff_t>(n));
    debut_ += 4 + n;
    if (debut_ == tampon_.size()) {
        tampon_.clear();
        debut_ = 0;
    }
    return true;
}
'''


def cpp_valeur_message(p, t, v):
    """Une valeur d'un vecteur, écrite en C++."""
    if t.endswith('[]'):
        return cpp_type(t) + '{' + ', '.join(cpp_valeur_message(p, t[:-2], x) for x in v) + '}'
    if t == 'chaine':
        return f'std::string({cpp_chaine(v)}, {len(v.encode("utf-8"))})'
    if t == 'octets':
        return 'Octets{{' + ', '.join(str(o) for o in bytes.fromhex(v)) + '}}'
    if t == 'f32':
        return f'{cpp_nombre(v)}f'
    if t == 'f64':
        return cpp_nombre(v)
    if t in SCALAIRES:
        return f'static_cast<{CPP_TYPES[t]}>({v})'
    s = p['par_structure'][t]
    return t + '{' + ', '.join(cpp_valeur_message(p, c['type'], v[c['nom']]) for c in s['champs']) + '}'


def cpp_vecteurs(p, valeurs, trames):
    c = [f'// {ENTETE}', '// Les vecteurs de mac/contrats/vecteurs/, pour les essais du moteur.',
         '#include "vecteurs_gen.h"', '', '#include <string>', '#include <variant>', '#include <vector>', '',
         'namespace atelier::essais {', '', 'using namespace atelier::msg;', '',
         'const VecteurValeur VECTEURS_VALEURS[] = {']
    for x in valeurs:
        c.append(f'    {{ {cpp_chaine(x["id"])}, {cpp_nombre(x["valeur"])}, {cpp_chaine(x["texte"])}, '
                 f'{cpp_chaine(x["unite"])}, {cpp_nombre(x["norme"])}, {cpp_nombre(x["retour"])} }},')
    c += ['};', f'const std::size_t NB_VECTEURS_VALEURS = {len(valeurs)};', '',
          f'const std::size_t NB_VECTEURS_TRAMES = {len(trames)};', '',
          'std::size_t verifier_trames(void (*echec)(const char* nom, const char* quoi)) {', '    std::size_t faits = 0;']
    for x in trames:
        m = p['par_nom'][x['message']['type']]
        n = camel(m['nom'])
        octets = ', '.join(str(o) for o in bytes.fromhex(x['hexa']))
        c += ['    {', f'        const char* nom = {cpp_chaine(x["nom"])};',
              f'        const std::vector<std::uint8_t> attendu{{{octets}}};', f'        msg::{n} m;']
        for ch in m['champs']:
            c.append(f'        m.{ch["nom"]} = {cpp_valeur_message(p, ch["type"], x["message"][ch["nom"]])};')
        c += ['        std::vector<std::uint8_t> ecrit;', '        msg::coder(m, ecrit);',
              '        if (ecrit != attendu) echec(nom, "ne s\'écrit pas comme le vecteur");',
              '        msg::Message lu;', '        std::uint16_t code = 0;',
              '        if (msg::decoder(std::span<const std::uint8_t>(attendu).subspan(4), lu, code) != msg::Lu::ok)',
              '            echec(nom, "ne se relit pas");',
              f'        else if (!std::holds_alternative<msg::{n}>(lu) || !(std::get<msg::{n}>(lu) == m))',
              '            echec(nom, "se relit autrement");', '        else {',
              '            std::vector<std::uint8_t> encore;', f'            msg::coder(std::get<msg::{n}>(lu), encore);',
              '            if (encore != attendu) echec(nom, "relu puis réécrit, diffère");', '        }',
              '        faits++;', '    }']
    c += ['    return faits;', '}', '', '}  // namespace atelier::essais', '']
    h = [f'// {ENTETE}', '#pragma once', '', '#include <cstddef>', '', '#include "protocole_gen.h"', '',
         'namespace atelier::essais {', '',
         '// Une valeur, son écriture attendue, sa place sur la jauge et ce que cette place redonne.',
         'struct VecteurValeur {', '    const char* id;', '    double valeur;', '    const char* texte;',
         '    const char* unite;', '    double norme;', '    double retour;', '};',
         'extern const VecteurValeur VECTEURS_VALEURS[];', 'extern const std::size_t NB_VECTEURS_VALEURS;',
         'extern const std::size_t NB_VECTEURS_TRAMES;', '',
         '// Écrit chaque trame des vecteurs, la relit, la réécrit ; rend leur nombre.',
         'std::size_t verifier_trames(void (*echec)(const char* nom, const char* quoi));', '',
         '}  // namespace atelier::essais', '']
    return '\n'.join(h), '\n'.join(c)


# --- Le TypeScript fabriqué -------------------------------------------------------------------------

def ts(x):
    return json.dumps(x, ensure_ascii=False)


def ts_registre(reglages, modules, adresses):
    s = [f'// {ENTETE}', '// Le registre des réglages : identifiants, bornes, courbes, écriture.', '',
         f'export type Genre = {" | ".join(ts(g) for g in GENRES)};',
         f'export type Courbe = {" | ".join(ts(g) for g in COURBES)};',
         f'export type Ecriture = {" | ".join(ts(g) for g in ECRITURES)};',
         f'export type IdPortee = {" | ".join(ts(p["id"]) for p in adresses["portees"])};',
         f'export type IdTranche = {" | ".join(ts(p["id"]) for p in adresses["tranches"])};',
         f'export type IdSource = {" | ".join(ts(p["id"]) for p in adresses["sources"])};', '',
         'export type IdReglage =']
    s += [f'  | {ts(r["id"])}' for r in reglages]
    s[-1] += ';'
    s += ['', TS_TYPES, '', 'export const REGLAGES: readonly Reglage[] = [']
    for r in reglages:
        d = {'code': r['code'], 'id': r['id'], 'module': r['module'], 'prefixe': r['prefixe'], 'court': r['court'],
             'codeModule': r['code_module'], 'nom': r['nom'], 'nomLong': r['nom_long'], 'genre': r['genre'],
             'unite': unite_ecrite(r['unite']), 'ecriture': r['ecriture'], 'min': r['min'], 'max': r['max'], 'defaut': r['defaut'],
             'courbe': r['courbe'], 'exposant': r['exposant'], 'plancher': r['plancher'], 'points': r['points'],
             'centre': r['centre'], 'decimales': r['decimales'], 'signe': r['signe'], 'texteMin': r['texte_min'],
             'texteMax': r['texte_max'], 'note': r['note'], 'choix': r['choix'], 'diviseur': r['diviseur'], 'seModule': r['se_module'],
             'seVerrouille': r['se_verrouille'], 'seLisse': r['se_lisse'], 'etendueMod': r['etendue_mod'],
             'synchro': r['synchro'], 'portee': r['portee'], 'retire': r['retire'], 'famille': r['famille']}
        s.append(f'  {ts(d)},')
    s += ['];', '', 'export const MODULES: readonly Module[] = [']
    for m in modules:
        d = {'module': m['module'], 'nom': m.get('nom', m['module']), 'portee': m['portee'],
             'famille': m.get('famille'),
             'instances': [{'prefixe': i['prefixe'], 'code': i['code'], 'nom': i['nom']} for i in m['instances']],
             'reglages': m['ids'], 'facade': m.get('facade', [x for x in m['ids']][:8]),
             'pages': m.get('pages', {})}
        s.append(f'  {ts(d)},')
    s += ['];', '',
          f'export const TRANCHES: readonly Tranche[] = {ts([dict(n=t["n"], id=t["id"], nom=t["nom"], sorte=t["sorte"], teinte=t["teinte"]) for t in adresses["tranches"]])};',
          f'export const TRANCHE_MORCEAU = {adresses["tranche_morceau"]};',
          f'export const NOMBRES = {ts(adresses["nombres"])} as const;',
          f'export const PORTEES: readonly Portee[] = {ts([dict(n=p["n"], id=p["id"], tranches=p["tranches"], rangs=p["rangs"]) for p in adresses["portees"]])};',
          '',
          '/** Un rang de plus, à un seul module (adresses.json, « au_dela »). */',
          f'export const AU_DELA: readonly AuDela[] = {ts([dict(portee=x["portee"], rang=x["rang"], module=x["module"], tranches=x["tranches"]) for x in adresses["au_dela"]])};',
          f'export const SOURCES: readonly Source[] = {ts([dict(n=x["n"], id=x["id"], nom=x["nom"]) for x in adresses["sources"]])};',
          f'export const SOURCE_AUCUNE = {adresses["source_aucune"]};',
          f'export const GRILLE: Grille = {ts(dict(lignes=adresses["grille"]["lignes"], colonnes=adresses["grille"]["colonnes"]))};',
          f'export const MOLETTES = {ts([dict(n=x["n"], id=x["id"], nom=x["nom"]) for x in adresses["molettes"]])} as const;',
          f'export const SONDES = {ts([dict(n=x["n"], id=x["id"], nom=x["nom"]) for x in adresses["sondes"]])} as const;',
          '/** Les gestes du live : « n » voyage dans live_dose. */',
          f'export const GESTES = {ts([dict(n=x["n"], id=x["id"], nom=x["nom"]) for x in adresses["gestes"]])} as const;']
    fut = next((m for m in modules if m['module'] == 'fut'), None)
    if fut is not None:
        s += [f'export const FUTS: readonly (readonly [string, number])[] = {ts(fut.get("futs", []))};',
              f'export const NOMS_MODELES: Readonly<Record<string, readonly string[]>> = {ts(fut.get("noms_modeles", {}))};']
    s += ['', TS_VALEUR]
    return '\n'.join(s)


TS_TYPES = '''/** Un réglage. Sa valeur est dans son unité ; « code » est ce qui voyage dans le protocole. */
export interface Reglage {
  readonly code: number;
  readonly id: IdReglage;
  readonly module: string;
  readonly prefixe: string;
  /** Son nom dans son module, sans le préfixe. */
  readonly court: string;
  readonly codeModule: number;
  /** La légende de sa cellule. */
  readonly nom: string;
  readonly nomLong: string;
  readonly genre: Genre;
  readonly unite: string;
  readonly ecriture: Ecriture;
  readonly min: number;
  readonly max: number;
  readonly defaut: number;
  readonly courbe: Courbe;
  readonly exposant: number;
  readonly plancher: number;
  readonly points: readonly (readonly [number, number])[];
  /** D'où part la jauge, ou null : du minimum. */
  readonly centre: number | null;
  /** null : selon la grandeur. */
  readonly decimales: number | null;
  readonly signe: boolean;
  /** Ce qui s'écrit au minimum (« Off »), ou null. */
  readonly texteMin: string | null;
  /** Ce qui s'écrit au maximum (« Off » : un coupe-haut ouvert), ou null. */
  readonly texteMax: string | null;
  /** Ce qu'il faut en savoir, ou null. « No effect: … » : le moteur ne le suit pas encore. */
  readonly note: string | null;
  /** Les noms des choix, ou des étapes. */
  readonly choix: readonly string[];
  readonly diviseur: number;
  readonly seModule: boolean;
  readonly seVerrouille: boolean;
  readonly seLisse: boolean;
  /** Ce que valent 100 % de modulation, ou null : toute la course. */
  readonly etendueMod: number | null;
  /** La bascule et le réglage qui le remplacent quand il se cale sur le tempo, ou null. */
  readonly synchro: readonly string[] | null;
  readonly portee: IdPortee;
  readonly retire: boolean;
  /** La famille de son effet, ou null. */
  readonly famille: string | null;
}

export interface Module {
  readonly module: string;
  readonly nom: string;
  readonly portee: IdPortee;
  readonly famille: string | null;
  readonly instances: readonly { readonly prefixe: string; readonly code: number; readonly nom: string }[];
  /** Les noms courts de ses réglages. */
  readonly reglages: readonly string[];
  /** Les huit cases de sa façade : un nom court, ou « @page » pour le choix d'une page. */
  readonly facade: readonly string[];
  readonly pages: Readonly<Record<string, { readonly nom: string; readonly nombre: number }>>;
}

export interface Tranche {
  readonly n: number;
  readonly id: IdTranche;
  readonly nom: string;
  readonly sorte: string;
  readonly teinte: string;
}

export interface Portee {
  readonly n: number;
  readonly id: IdPortee;
  readonly tranches: readonly number[];
  readonly rangs: number;
}

export interface AuDela {
  readonly portee: IdPortee;
  readonly rang: number;
  readonly module: string;
  readonly tranches: readonly number[];
}

export interface Source {
  readonly n: number;
  readonly id: IdSource;
  readonly nom: string;
}

export interface Grille {
  readonly lignes: readonly string[];
  readonly colonnes: readonly { readonly groupe: string; readonly nom: string; readonly id: string }[];
}

/** Une valeur comme l'écran l'écrit : « 3.3 » et « kHz ». */
export interface Ecrit {
  readonly texte: string;
  readonly unite: string;
}'''

TS_VALEUR = '''const PAR_ID = new Map<string, Reglage>(REGLAGES.map((r) => [r.id, r]));
const PAR_CODE = new Map<number, Reglage>(REGLAGES.map((r) => [r.code, r]));
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
/** L'espace fine insécable, entre une valeur et son unité. */
export const FINE = '\\u202f';
const MOINS = '\\u2212';

/** Le réglage de ce nom. */
export function reglage(id: IdReglage): Reglage {
  const r = PAR_ID.get(id);
  if (r === undefined) throw new Error(`réglage inconnu : ${id}`);
  return r;
}

/** Le réglage de ce nom, s'il existe (un nom lu dans un fichier). */
export function reglageNomme(id: string): Reglage | undefined {
  return PAR_ID.get(id);
}

/** Le réglage de ce code, s'il existe. */
export function reglageDeCode(code: number): Reglage | undefined {
  return PAR_CODE.get(code);
}

function arrondi(x: number): number {
  return Math.floor(x + 0.5);
}

/** La valeur ramenée dans ses bornes (arrondie pour un entier, un choix, une bascule). */
export function borner(r: Reglage, v: number): number {
  if (Number.isNaN(v)) return r.defaut;
  v = Math.min(Math.max(v, r.min), r.max);
  return r.genre !== 'continu' ? arrondi(v) : v;
}

/** De la place sur la jauge (0 à 1) à la valeur. */
export function deNorme(r: Reglage, t: number): number {
  t = Number.isNaN(t) ? 0 : Math.min(Math.max(t, 0), 1);
  let v: number;
  if (r.courbe === 'exp') {
    const bas = r.plancher > 0 ? r.plancher : r.min;
    v = t <= 0 ? r.min : bas * Math.pow(r.max / bas, t);
  } else if (r.courbe === 'puis') {
    v = r.min + (r.max - r.min) * Math.pow(t, r.exposant);
  } else if (r.courbe === 'points') {
    v = r.max;
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      if (a === undefined || b === undefined) break;
      const [ta, va] = a;
      const [tb, vb] = b;
      if (t <= tb) {
        v = va + ((vb - va) * (t - ta)) / (tb - ta);
        break;
      }
    }
  } else {
    v = r.min + (r.max - r.min) * t;
  }
  return borner(r, v);
}

/** De la valeur à sa place sur la jauge (0 à 1). */
export function versNorme(r: Reglage, v: number): number {
  v = Number.isNaN(v) ? r.defaut : Math.min(Math.max(v, r.min), r.max);
  if (r.courbe === 'exp') {
    const bas = r.plancher > 0 ? r.plancher : r.min;
    return v <= bas ? 0 : Math.log(v / bas) / Math.log(r.max / bas);
  }
  if (r.courbe === 'puis') return Math.pow((v - r.min) / (r.max - r.min), 1 / r.exposant);
  if (r.courbe === 'points') {
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      if (a === undefined || b === undefined) break;
      const [ta, va] = a;
      const [tb, vb] = b;
      if (v <= vb) return ta + ((tb - ta) * (v - va)) / (vb - va);
    }
    return 1;
  }
  return (v - r.min) / (r.max - r.min);
}

/** La tranche et le rang vont-ils à la portée de ce réglage ? */
export function adresseValide(r: Reglage, tranche: number, rang: number): boolean {
  const p = PORTEES.find((x) => x.id === r.portee);
  if (p === undefined || !p.tranches.includes(tranche) || !Number.isInteger(rang) || rang < 0) return false;
  if (rang < p.rangs) return true;
  return AU_DELA.some(
    (x) => x.portee === r.portee && x.rang === rang && x.module === r.module && x.tranches.includes(tranche),
  );
}

function chiffres(a: number, decimales: number | null): [string, boolean] {
  if (decimales === null) {
    let q = Math.floor(a * 100 + 0.5);
    if (q < 100) {
      // sous 1 : deux décimales, sans zéro au bout
      const d = Math.floor(q / 10);
      return [q === 0 ? '0' : q % 10 === 0 ? `0.${d}` : `0.${d}${q % 10}`, q === 0];
    }
    q = Math.floor(a * 10 + 0.5);
    if (q < 100) return [q % 10 === 0 ? String(q / 10) : `${Math.floor(q / 10)}.${q % 10}`, q === 0];
    q = Math.floor(a + 0.5);
    return [String(q), q === 0];
  }
  const p = 10 ** decimales;
  const q = Math.floor(a * p + 0.5);
  let s = String(Math.floor(q / p));
  if (decimales > 0) s += '.' + String(q % p).padStart(decimales, '0');
  return [s, q === 0];
}

function nombre(r: Reglage, v: number, decimales: number | null): string {
  const [s, nul] = chiffres(Math.abs(v), decimales);
  if (nul) return s;
  if (v < 0) return MOINS + s;
  return r.signe ? '+' + s : s;
}

/** L'unité d'un entier qui vaut 1. */
const SINGULIERS: Readonly<Record<string, string>> = { voices: 'voice', bars: 'bar', beats: 'beat', steps: 'step' };

/** La valeur comme l'écran l'écrit : « 3.3 » et « kHz », « +12 » et « st ». */
export function ecrire(r: Reglage, v: number): Ecrit {
  if (Number.isNaN(v)) v = r.defaut;
  const e = r.ecriture;
  if (e === 'bascule') return { texte: v >= 0.5 ? 'On' : 'Off', unite: '' };
  if (e === 'choix') {
    const i = Math.min(Math.max(arrondi(v), 0), r.choix.length - 1);
    return { texte: r.choix[i] ?? '', unite: '' };
  }
  if (r.genre === 'entier') v = arrondi(v);
  if (r.texteMin !== null && v <= r.min) return { texte: r.texteMin, unite: '' };
  if (r.texteMax !== null && v >= r.max) return { texte: r.texteMax, unite: '' };
  const dec = r.genre === 'entier' ? 0 : r.decimales;
  if (e === 'frequence' || e === 'duree') {
    if (Math.floor(Math.abs(v) + 0.5) >= 1000) {
      return { texte: nombre(r, v / 1000, dec), unite: e === 'frequence' ? 'kHz' : 's' };
    }
    return { texte: nombre(r, v, dec), unite: r.unite };
  }
  if (e === 'pano') {
    const w = arrondi(v);
    return { texte: w === 0 ? '0' : w < 0 ? `L ${-w}` : `R ${w}`, unite: '' };
  }
  if (e === 'note') {
    const n = Math.min(Math.max(arrondi(v), 0), 127);
    return { texte: `${NOTES[n % 12] ?? ''}${Math.floor(n / 12) - 2}`, unite: '' };
  }
  if (e === 'fraction') return { texte: `${arrondi(v)}/${r.diviseur}`, unite: '' };
  if (e === 'fois') return { texte: `×${arrondi(v)}`, unite: '' };
  if (e === 'etapes') {
    const n = r.choix.length;
    const t = Math.min(Math.max((v - r.min) / (r.max - r.min), 0), 1);
    const i = Math.min(Math.floor(t * (n - 1)), n - 2);
    return { texte: `${r.choix[i] ?? ''}–${r.choix[i + 1] ?? ''}`, unite: nombre(r, v, dec) + FINE + r.unite };
  }
  const unite = r.genre === 'entier' && v === 1 ? (SINGULIERS[r.unite] ?? r.unite) : r.unite;
  return { texte: nombre(r, v, dec), unite };
}

/** La valeur et son unité sur une ligne : « 3.3 kHz ». */
export function ecrireEnLigne(r: Reglage, v: number): string {
  const e = ecrire(r, v);
  return e.unite === '' ? e.texte : e.texte + FINE + e.unite;
}
'''

TS_SCALAIRES = {'u8': ('Uint8', 1), 'u16': ('Uint16', 2), 'u32': ('Uint32', 4), 'i8': ('Int8', 1), 'i16': ('Int16', 2),
                'i32': ('Int32', 4), 'f32': ('Float32', 4), 'f64': ('Float64', 8)}


def ts_type(t):
    if t.endswith('[]'):
        return f'{ts_type(t[:-2])}[]'
    if t in SCALAIRES:
        return 'number'
    if t == 'chaine':
        return 'string'
    if t == 'octets':
        return 'Uint8Array'
    return t


def ts_ecrire(t, v):
    if t.endswith('[]'):
        return f'e.liste({v}, (x) => {ts_ecrire(t[:-2], "x")})'
    if t in SCALAIRES:
        return f'e.{t}({v})'
    if t == 'chaine':
        return f'e.chaine({v})'
    if t == 'octets':
        return f'e.octets({v})'
    return f'ecrire{t}(e, {v})'


def ts_lire(t):
    if t.endswith('[]'):
        return f'l.liste(() => {ts_lire(t[:-2])})'
    if t in SCALAIRES or t in ('chaine', 'octets'):
        return f'l.{t}()'
    return f'lire{t}(l)'


def ts_protocole(p):
    s = [f'// {ENTETE}', '// Le protocole entre l\'app et le moteur : les messages, leur écriture en trames, leur lecture.', '',
         f'export const VERSION_PROTOCOLE = {p["version"]};', f'export const TRAME_MAX = {p["trame_max"]};', '',
         'export const ERREURS = {']
    for e in p['erreurs']:
        s.append(f'  /** {e["quoi"]} */')
        s.append(f'  {e["id"]}: {e["code"]},')
    s += ['} as const;', '']
    for st in p['structures']:
        s.append(f'/** {st["quoi"]} */')
        s.append(f'export interface {st["nom"]} {{')
        for c in st['champs']:
            s.append(f'  {c["nom"]}: {ts_type(c["type"])};')
        s += ['}', '']
    for m in p['messages']:
        s.append(f'/** {m["quoi"]} */')
        s.append(f'export interface Msg{camel(m["nom"])} {{')
        s.append(f'  type: {ts(m["nom"])};')
        for c in m['champs']:
            if c.get('quoi'):
                s.append(f'  /** {c["quoi"]} */')
            s.append(f'  {c["nom"]}: {ts_type(c["type"])};')
        s += ['}', '']
    for vers, nom in (('moteur', 'MessageVersMoteur'), ('app', 'MessageVersApp')):
        s.append(f'export type {nom} =')
        s += [f'  | Msg{camel(m["nom"])}' for m in p['messages'] if m['vers'] == vers]
        s[-1] += ';'
        s.append('')
    s += ['export type Message = MessageVersMoteur | MessageVersApp;',
          'export type NomMessage = Message[\'type\'];', '',
          'export const CODES: Readonly<Record<NomMessage, number>> = {']
    s += [f'  {m["nom"]}: {m["code"]},' for m in p['messages']]
    s += ['};', '', TS_OCTETS, '']
    for st in p['structures']:
        s.append(f'function ecrire{st["nom"]}(e: Ecrivain, v: {st["nom"]}): void {{')
        s += [f'  {ts_ecrire(c["type"], "v." + c["nom"])};' for c in st['champs']]
        s += ['}', f'function lire{st["nom"]}(l: Lecteur): {st["nom"]} {{']
        s += [f'  const {c["nom"]} = {ts_lire(c["type"])};' for c in st['champs']]
        s += [f'  return {{ {", ".join(c["nom"] for c in st["champs"])} }};', '}', '']
    s += ['/** Un message en une trame entière, sa longueur comprise. */',
          'export function coder(m: Message): Uint8Array {', '  const e = new Ecrivain();', '  e.u32(0);',
          '  e.u16(CODES[m.type]);', '  switch (m.type) {']
    for m in p['messages']:
        s.append(f'    case {ts(m["nom"])}:')
        s += [f'      {ts_ecrire(c["type"], "m." + c["nom"])};' for c in m['champs']]
        s.append('      break;')
    s += ['  }', '  return e.fermer();', '}', '',
          '/** Un message dont le moteur ou l\'app ne connaît pas le code : il se saute et se note. */',
          'export interface MsgInconnu {', '  type: \'inconnu\';', '  code: number;', '}', '',
          '/**', ' * Lit le corps d\'une trame (le code puis les champs, sans la longueur).',
          ' * Lève ErreurProtocole si les champs ne tiennent pas dans le corps.', ' */',
          'export function decoder(corps: Uint8Array): Message | MsgInconnu {', '  const l = new Lecteur(corps);',
          '  const code = l.u16();', '  switch (code) {']
    for m in p['messages']:
        s.append(f'    case {m["code"]}: {{')
        s += [f'      const {c["nom"]} = {ts_lire(c["type"])};' for c in m['champs']]
        s.append(f'      return {{ {", ".join(["type: " + ts(m["nom"])] + [c["nom"] for c in m["champs"]])} }};')
        s.append('    }')
    s += ['    default:', '      return { type: \'inconnu\', code };', '  }', '}', '', TS_DECOUPEUR]
    return '\n'.join(s)


TS_OCTETS = '''/** Une trame illisible. */
export class ErreurProtocole extends Error {}

class Ecrivain {
  private o: Uint8Array = new Uint8Array(256);
  private v = new DataView(this.o.buffer);
  private n = 0;

  // Prendre la place d'abord, puis écrire : `place` peut remplacer le tampon, et `this.v.setX(this.place(n), …)`
  // lirait `this.v` avant, donc l'ancien.
  private place(k: number): number {
    if (this.n + k > this.o.length) {
      const plus = new Uint8Array(Math.max(this.o.length * 2, this.n + k));
      plus.set(this.o);
      this.o = plus;
      this.v = new DataView(plus.buffer);
    }
    const i = this.n;
    this.n += k;
    return i;
  }
  u8(x: number): void {
    const i = this.place(1);
    this.v.setUint8(i, x);
  }
  u16(x: number): void {
    const i = this.place(2);
    this.v.setUint16(i, x, true);
  }
  u32(x: number): void {
    const i = this.place(4);
    this.v.setUint32(i, x, true);
  }
  i8(x: number): void {
    const i = this.place(1);
    this.v.setInt8(i, x);
  }
  i16(x: number): void {
    const i = this.place(2);
    this.v.setInt16(i, x, true);
  }
  i32(x: number): void {
    const i = this.place(4);
    this.v.setInt32(i, x, true);
  }
  f32(x: number): void {
    const i = this.place(4);
    this.v.setFloat32(i, x, true);
  }
  f64(x: number): void {
    const i = this.place(8);
    this.v.setFloat64(i, x, true);
  }
  chaine(x: string): void {
    const o = new TextEncoder().encode(x);
    if (o.length > 65535) throw new ErreurProtocole('chaîne trop longue');
    this.u16(o.length);
    const i = this.place(o.length);
    this.o.set(o, i);
  }
  octets(x: Uint8Array): void {
    this.u32(x.length);
    const i = this.place(x.length);
    this.o.set(x, i);
  }
  liste<T>(x: readonly T[], un: (v: T) => void): void {
    if (x.length > 65535) throw new ErreurProtocole('liste trop longue');
    this.u16(x.length);
    for (const v of x) un(v);
  }
  fermer(): Uint8Array {
    if (this.n - 4 > TRAME_MAX) throw new ErreurProtocole('trame trop longue');
    this.v.setUint32(0, this.n - 4, true);
    return this.o.slice(0, this.n);
  }
}

class Lecteur {
  private readonly v: DataView;
  private i = 0;

  constructor(private readonly o: Uint8Array) {
    this.v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  }
  private place(k: number): number {
    if (this.i + k > this.o.length) throw new ErreurProtocole('trame tronquée');
    const i = this.i;
    this.i += k;
    return i;
  }
  u8(): number {
    return this.v.getUint8(this.place(1));
  }
  u16(): number {
    return this.v.getUint16(this.place(2), true);
  }
  u32(): number {
    return this.v.getUint32(this.place(4), true);
  }
  i8(): number {
    return this.v.getInt8(this.place(1));
  }
  i16(): number {
    return this.v.getInt16(this.place(2), true);
  }
  i32(): number {
    return this.v.getInt32(this.place(4), true);
  }
  f32(): number {
    return this.v.getFloat32(this.place(4), true);
  }
  f64(): number {
    return this.v.getFloat64(this.place(8), true);
  }
  chaine(): string {
    const n = this.u16();
    const i = this.place(n);
    return new TextDecoder().decode(this.o.subarray(i, i + n));
  }
  octets(): Uint8Array {
    const n = this.u32();
    const i = this.place(n);
    return this.o.slice(i, i + n);
  }
  liste<T>(un: () => T): T[] {
    const n = this.u16();
    const x: T[] = [];
    for (let k = 0; k < n; k++) x.push(un());
    return x;
  }
}'''

TS_DECOUPEUR = '''/** Découpe en trames ce qui arrive de la prise, par morceaux de toute taille. */
export class Decoupeur {
  private tampon: Uint8Array = new Uint8Array(0);

  /** Ajoute ce qui arrive ; rend le corps de chaque trame complète. Lève ErreurProtocole sur une longueur impossible. */
  ajouter(octets: Uint8Array): Uint8Array[] {
    if (this.tampon.length === 0) {
      this.tampon = octets;
    } else {
      const tout = new Uint8Array(this.tampon.length + octets.length);
      tout.set(this.tampon);
      tout.set(octets, this.tampon.length);
      this.tampon = tout;
    }
    const corps: Uint8Array[] = [];
    let i = 0;
    while (this.tampon.length - i >= 4) {
      const n = new DataView(this.tampon.buffer, this.tampon.byteOffset + i, 4).getUint32(0, true);
      if (n < 2 || n > TRAME_MAX) throw new ErreurProtocole(`longueur de trame impossible : ${n}`);
      if (this.tampon.length - i - 4 < n) break;
      corps.push(this.tampon.slice(i + 4, i + 4 + n));
      i += 4 + n;
    }
    this.tampon = this.tampon.slice(i);
    return corps;
  }
}
'''


# --- Tout --------------------------------------------------------------------------------------------

def ecrire_si_change(chemin, texte):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    if os.path.exists(chemin):
        with open(chemin, encoding='utf-8') as f:
            if f.read() == texte:
                return
    with open(chemin, 'w', encoding='utf-8') as f:
        f.write(texte)


def principal():
    a = argparse.ArgumentParser(description='Vérifie les contrats de TakoTakt Atelier et fabrique le C++ et le TypeScript.')
    a.add_argument('--contrats', default=ICI, help='le dossier des contrats (pour les essais du générateur)')
    a.add_argument('--cpp', default=os.path.join(ICI, '..', 'moteur', 'gen'), help='où écrire le C++')
    a.add_argument('--ts', default=os.path.join(ICI, '..', 'app', 'src', 'gen'), help='où écrire le TypeScript')
    a.add_argument('--verifier', action='store_true', help='vérifie sans rien fabriquer')
    a.add_argument('--figer', action='store_true', help='note les identifiants nouveaux dans figes/')
    a.add_argument('--compter', action='store_true', help='dit combien de réglages et de messages')
    o = a.parse_args()
    try:
        reglages, modules, adresses = lire_registre(o.contrats)
        messages = lire_messages(o.contrats)
        nouveaux = verifier_figes(o.contrats, reglages, messages, o.figer)
        valeurs, trames = verifier_vecteurs(o.contrats, reglages, messages)
    except Erreur as e:
        print(f'generer.py : {e}', file=sys.stderr)
        return 1
    if o.figer and nouveaux:
        print(f'generer.py : {len(nouveaux)} identifiant(s) figé(s)')
    if o.compter or o.verifier:
        print(f'generer.py : {len(reglages)} réglages dans {len(modules)} modules, {len(messages["messages"])} messages, '
              f'{len(valeurs)} valeurs et {len(trames)} trames vérifiées')
    if o.verifier:
        return 0
    h, c = cpp_registre(reglages, modules, adresses)
    ecrire_si_change(os.path.join(o.cpp, 'registre_gen.h'), h)
    ecrire_si_change(os.path.join(o.cpp, 'registre_gen.cpp'), c)
    h, c = cpp_protocole(messages)
    ecrire_si_change(os.path.join(o.cpp, 'protocole_gen.h'), h)
    ecrire_si_change(os.path.join(o.cpp, 'protocole_gen.cpp'), c)
    h, c = cpp_vecteurs(messages, valeurs, trames)
    ecrire_si_change(os.path.join(o.cpp, 'vecteurs_gen.h'), h)
    ecrire_si_change(os.path.join(o.cpp, 'vecteurs_gen.cpp'), c)
    ecrire_si_change(os.path.join(o.ts, 'registre.ts'), ts_registre(reglages, modules, adresses))
    ecrire_si_change(os.path.join(o.ts, 'protocole.ts'), ts_protocole(messages))
    return 0


if __name__ == '__main__':
    sys.exit(principal())
