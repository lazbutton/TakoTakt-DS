# Chaque fil arrive-t-il sur la broche voulue ? D'après la place réelle des broches, dans les deux onglets. python3 verifier.py PROJET FILS
import json, math, sys
P, F = sys.argv[1:3]
# la carte vue de face, antenne en haut : J1 à gauche, J3 à droite (guide d'Espressif, v1.1). Dans la boîte : retournée, prises vers le dos : J1 à x = 17,3, J3 à 42,7, la broche 1 vers toi.
J1 = '3V3 3V3 RST 4 5 6 7 15 16 17 18 8 3 46 9 10 11 12 13 14 5V GND'.split(); J3 = 'GND TX RX 1 2 42 41 40 39 38 37 36 35 0 45 48 47 21 20 19 GND GND'.split()
BROCHES = {(r, i): (x, 48.1 - 7.27 - 2.54 * (21 - i)) for r, x in (('J1', 17.3), ('J3', 42.7)) for i in range(22)}
nom = lambda k: (J1 if k[0] == 'J1' else J3)[k[1]] + f' ({k[0]}.{k[1] + 1})'
def pres(x, y): k = min(BROCHES, key=lambda b: math.dist(BROCHES[b], (x, y))); return k, math.dist(BROCHES[k], (x, y))
ENC = [(-51.75, -28), (-17.25, -28), (17.25, -28), (51.75, -28), (-51.75, 14)]; NOM = ['1', '2', '3', '4', 'Tako']
PATTE = {(2.5, 7): 'A', (0, 7): 'masse', (-2.5, 7): 'B', (2.5, -7): 'clic', (-2.5, -7): 'M'}
VOULU = {'1 A': '4', '1 B': '5', '1 clic': '6', '2 A': '7', '2 B': '15', '2 clic': '16', '3 A': '17', '3 B': '18', '3 clic': '8', '4 A': '1', '4 B': '2', '4 clic': '42', 'Tako A': '41', 'Tako B': '40', 'Tako clic': '39', '4 masse': 'GND (J3.1)'}
def patte(x, y): e = min(range(5), key=lambda i: math.dist(ENC[i], (x, y))); p = min(PATTE, key=lambda q: math.dist((ENC[e][0] + q[0], ENC[e][1] + q[1]), (x, y))); return f'{NOM[e]} {PATTE[p]}', math.dist((ENC[e][0] + p[0], ENC[e][1] + p[1]), (x, y))
mm = lambda v: float(str(v).replace(' mm', '')); faux = 0
print('Voir dedans'); T = json.load(open(F + '/tables.json')); val = lambda t, w, i: T[t]['values'][w][i][0]
for w in range(23):
    a, b = [tuple(val(t, w, i) for t in ('FX', 'FY', 'FZ')) for i in (0, 60)]; k, d = pres(b[0], b[1]); e = patte(a[0], a[1]) if not 15 <= w <= 21 else ('écran', 0); v = VOULU.get(e[0]); ok = d < .1 and e[1] < .1 and (v is None or nom(k).startswith(v + ' ') or nom(k) == v); faux += not ok; print(f'  {w:2} {e[0]:10} -> {nom(k):12}', 'ok' if ok else 'FAUX', '' if v else f'depuis y = {a[1]:.1f}')
print('Build it'); B = json.load(open(P + '/build_it.tab.txt')); n = 0
for s in B['steps']:
    for q in s.get('wires', []):
        A, C = (q['from'], q['to']) if isinstance(q['from'][0], list) else ([q['from']], [q['to']])
        for a, c in zip(A, C):
            if not c[0].startswith('prises'): continue
            n += 1; X, Y = 30 - mm(c[1]), 48.1 + mm(c[2]); k, d = pres(X, Y)
            if a[0].startswith('encodeurs'): i = int(a[0][10]); e = patte(ENC[i][0] + mm(a[1]), ENC[i][1] + mm(a[2])); v = VOULU[e[0]]; ok = d < .1 and (nom(k).startswith(v + ' ') or nom(k) == v)
            else: e = (f'écran, x {a[1]} y {a[2]}', 0); ok = d < .1
            faux += not ok; print(f'  {e[0]:28} -> {nom(k):12}', 'ok' if ok else 'FAUX')
print(n, 'fils dans Build it ;', faux, 'faux')
