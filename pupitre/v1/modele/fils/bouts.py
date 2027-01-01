# Les bouts des 32 fils de la V1, boîte fermée, dans les axes de l'assemblage : x y z, porté par le couvercle (1) ou le bac (0), deux fois,
# la longueur, puis le fil d'à côté dans la même nappe (-1 : aucun). Les broches : build/pupitre/v1/cotes.mjs (PINS, COURANT, J1, J3).
import json, sys
L = float(sys.argv[1]) if len(sys.argv) > 1 else 172
J1 = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G']
J3 = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G']
def place(rangee, rang): return (30 - 12.7 if rangee == 'J1' else 30 + 12.7, 48.1 - 60.61 + 2.54 * rang)   # le 0 côté antenne, vers toi
def broche(n): return place('J1', J1.index(n)) if n in J1 else place('J3', J3.index(n))
E = [(-51.75, -28), (-17.25, -28), (17.25, -28), (51.75, -28), (-51.75, 14)]       # molettes 1 à 4, puis Tako
SIG = [('4', '5', '6'), ('7', '15', '16'), ('17', '18', '8'), ('1', '2', '42'), ('41', '40', '39')]
NOM = ['1', '2', '3', '4', 'Tako']
Z = 50.2                                                                          # le bas des pattes
patte = {'A': (2.5, 7), 'masse': (0, 7), 'B': (-2.5, 7), 'clic': (2.5, -7), 'masse du clic': (-2.5, -7)}   # vu de dessous, trois pattes en haut : A à gauche
def au(e, p): return (E[e][0] + patte[p][0], E[e][1] + patte[p][1], Z)
f = []
def prise(p, xy, nom, colle=-1): f.append((nom, p, 1, (*xy, 27.2), 0, L, colle)); return len(f) - 1
def pont(a, b, nom, l): f.append((nom, a, 1, b, 1, l, -1))
for e in range(5):                                                                # 0 à 14 : cinq nappes de trois
    k = -1
    for p, n in zip(('A', 'B', 'clic'), SIG[e]): k = prise(au(e, p), broche(n), f'molette {NOM[e]} {p} {n}', k)
k = -1                                                                            # 15 à 19 : la nappe de cinq de l'écran
for i, (s, n) in enumerate([('D/C', '9'), ('/CS', '10'), ('SDIN', '11'), ('SCLK', '12'), ('/RES', '13')]): k = prise((12.5, -0.8 + 2.2 * i, 50.6), broche(n), f'écran {s} {n}', k)
prise((-12.5, 8, 50.6), place('J1', 0), 'écran 3V3'); prise((-12.5, 5.8, 50.6), place('J1', 21), 'écran masse')     # 20, 21
prise(au(3, 'masse'), place('J3', 0), 'masse des molettes')                       # 22, le dernier fil : il part de la molette 4
for e in range(5): pont(au(e, 'masse'), au(e, 'masse du clic'), f'pont {NOM[e]}', 19)                               # 23 à 27
for a, b in ((3, 2), (2, 1), (1, 0), (0, 4)): pont(au(a, 'masse du clic'), au(b, 'masse du clic'), f'masse {NOM[a]} à {NOM[b]}', 70)   # 28 à 31 : 7 cm entre deux, soudés sur la table
with open('bouts.txt', 'w') as h:
    for nom, a, ha, b, hb, l, k in f: h.write('%.2f %.2f %.2f %d %.2f %.2f %.2f %d %g %d\n' % (*a, ha, *b, hb, l, k))
json.dump([{'nom': x[0], 'de': x[1], 'vers': x[3], 'pont': bool(x[4]), 'l': x[5]} for x in f], open('noms.json', 'w'), ensure_ascii=False)
print(len(f), 'fils')
for i, x in enumerate(f): print(i, x[0], [round(v, 2) for v in x[1]], [round(v, 2) for v in x[3]], x[5])
