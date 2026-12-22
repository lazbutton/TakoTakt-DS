#!/usr/bin/env python3
# TakoTakt Atelier : les essais du générateur des contrats. Il copie les contrats dans
# mac/build/essais-contrats/, les abîme un à un, et vérifie que generer.py refuse chaque faute
# (et accepte ce qui est permis).
#
#   python3 mac/contrats/essais.py

import json
import os
import shutil
import subprocess
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
TRAVAIL = os.path.join(ICI, '..', 'build', 'essais-contrats')
GENERER = os.path.join(ICI, 'generer.py')
echecs = []
faits = 0


def copie(nom):
    d = os.path.join(TRAVAIL, f'{nom}-{os.getpid()}')
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    for quoi in ('reglages', 'figes', 'vecteurs'):
        shutil.copytree(os.path.join(ICI, quoi), os.path.join(d, quoi))
    for quoi in ('adresses.json', 'messages.json'):
        shutil.copy(os.path.join(ICI, quoi), d)
    return d


def generer(d, *plus):
    r = subprocess.run([sys.executable, GENERER, '--contrats', d, '--verifier', *plus], capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def changer(d, fichier, f):
    chemin = os.path.join(d, fichier)
    with open(chemin, encoding='utf-8') as h:
        donnees = json.load(h)
    f(donnees)
    with open(chemin, 'w', encoding='utf-8') as h:
        json.dump(donnees, h, ensure_ascii=False)


def essai(nom, abimer, attendu, plus=()):
    """« attendu » : le texte que le refus doit porter ; None : generer.py doit accepter."""
    global faits
    faits += 1
    d = copie(nom)
    abimer(d)
    code, dit = generer(d, *plus)
    if attendu is None:
        if code != 0:
            echecs.append(f'{nom} : refusé alors que c\'est permis ({dit.strip()})')
    elif code == 0:
        echecs.append(f'{nom} : accepté alors que c\'est une faute')
    elif attendu not in dit:
        echecs.append(f'{nom} : refusé, mais sans dire « {attendu} » ({dit.strip()})')
    shutil.rmtree(d, ignore_errors=True)


def osc(f):
    return lambda d: changer(d, 'reglages/osc.json', lambda j: f(j['modules'][0]['reglages']))


def messages(f):
    return lambda d: changer(d, 'messages.json', f)


def copier_reglage(rs, **k):
    rs.append(dict(rs[3], **k))


essai('intact', lambda d: None, None)

# Le texte d'un bout de course
essai('texte du haut', osc(lambda rs: rs[3].update(texte_max='Fond')), None)
essai('texte du haut vide', osc(lambda rs: rs[3].update(texte_max='')), 'texte_max est un texte')
essai('texte du haut d\'un choix', osc(lambda rs: next(r for r in rs if r['genre'] == 'choix').update(texte_max='Non')),
      'texte_max est un texte')
essai('les deux bouts pareils', osc(lambda rs: rs[3].update(texte_min='Non', texte_max='Non')), 'pareils')
essai('note qui n\'est pas un texte', osc(lambda rs: rs[3].update(note=3)), 'une note est un texte')

# Le registre : rien en double
essai('identifiant en double', osc(lambda rs: copier_reglage(rs, n=200)), 'identifiant en double')
essai('rang en double', osc(lambda rs: copier_reglage(rs, id='neuf')), 'en double')
essai('code de module en double',
      lambda d: changer(d, 'reglages/filtre.json', lambda j: j['modules'][1].update(code=16)), 'en double')
essai('préfixe en double',
      lambda d: changer(d, 'reglages/filtre.json', lambda j: j['modules'][1].update(module='melange')), 'déjà dans')

# Ce qui est figé ne disparaît pas et ne change pas de sens
essai('identifiant retiré', osc(lambda rs: rs.pop(4)), 'identifiant retiré')
essai('identifiant renommé', osc(lambda rs: rs[4].update(id='phase_neuve')), 'identifiant retiré')
essai('réglage marqué retiré', osc(lambda rs: rs[3].update(retire=True)), None)
essai('code changé', osc(lambda rs: rs[3].update(n=201)), 'changé de code')
essai('unité changée', osc(lambda rs: rs[3].update(unite='dt')), 'changé d\'unité')
essai('genre changé', osc(lambda rs: rs[9].update(genre='continu')), 'changé de genre')
essai('choix retiré', osc(lambda rs: rs[1]['choix'].pop()), 'perdu des choix')
essai('fichier du registre retiré', lambda d: os.remove(os.path.join(d, 'reglages', 'effets', 'chorus.json')),
      'identifiant retiré')

# Un identifiant nouveau doit être figé
essai('identifiant nouveau pas figé', osc(lambda rs: copier_reglage(rs, n=200, id='neuf')), 'pas encore figé')
essai('identifiant nouveau figé', osc(lambda rs: copier_reglage(rs, n=200, id='neuf')), None, ('--figer',))
essai('choix ajouté pas figé', osc(lambda rs: rs[1]['choix'].append('Neuve')), 'pas encore figé')
essai('choix ajouté figé', osc(lambda rs: rs[1]['choix'].append('Neuve')), None, ('--figer',))

# Un réglage mal écrit
essai('défaut hors bornes', osc(lambda rs: rs[3].update(defaut=500)), 'sort de')
essai('clé inconnue', osc(lambda rs: rs[3].update(unitee='c')), 'clé inconnue')
essai('courbe exp depuis zéro', osc(lambda rs: rs[10].update(courbe='exp')), 'courbe exp')
essai('mot gardé', lambda d: changer(d, 'reglages/macros.json', lambda j: j['modules'][0].update(module='class')),
      'mot du C++')
essai('grille vers un réglage qui ne se module pas',
      lambda d: changer(d, 'adresses.json', lambda j: j['grille']['colonnes'][0].update(id='osc1.onde')),
      'ne se module pas')

# Le protocole
essai('code de message en double', messages(lambda j: j['messages'][3].update(code=1)), 'en double')
essai('message retiré', messages(lambda j: j['messages'].pop(5)), 'message retiré')
essai('message changé', messages(lambda j: j['messages'][5]['champs'][0].update(type='u16')), 'a changé')
essai('type inconnu', messages(lambda j: j['messages'][5]['champs'][0].update(type='u128')), 'inconnu')
essai('message nouveau pas figé',
      messages(lambda j: j['messages'].append({'code': 200, 'nom': 'neuf', 'vers': 'app', 'quoi': '', 'champs': []})),
      'pas encore figé')

# Les vecteurs
essai('écriture qui ne va plus',
      lambda d: changer(d, 'vecteurs/valeurs.json', lambda j: j['valeurs'][0].update(texte='124')), 's\'écrit')
essai('jauge qui ne va plus',
      lambda d: changer(d, 'vecteurs/valeurs.json', lambda j: j['valeurs'][0].update(norme=0.5)), 'jauge')
essai('trame qui ne va plus',
      lambda d: changer(d, 'vecteurs/trames.json', lambda j: j['trames'][0].update(hexa='00')), 's\'écrit')
essai('message sans trame', lambda d: changer(d, 'vecteurs/trames.json', lambda j: j['trames'].pop(0)), 'pas de trame')

shutil.rmtree(TRAVAIL, ignore_errors=True)
for e in echecs:
    print(f'    ÉCHEC {e}')
print(f'contrats : {faits} essais, {len(echecs)} échec{"s" if len(echecs) > 1 else ""}')
sys.exit(1 if echecs else 0)
