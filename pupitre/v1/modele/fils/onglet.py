# L'onglet « Voir dedans » : le couvercle qui s'ouvre, les 23 fils, la chaîne de masse et la nappe, chacun à sa couleur. python3 onglet.py PROJET
import json, sys
P = sys.argv[1]
HAUT = ["couvercle", "facade", "ecran", "encodeurs", "ecrous", "axe_1", "axe_2", "axe_3", "axe_4", "axe_tako", "bouton_1", "bouton_2", "bouton_3", "bouton_4", "bouton_tako", "plaque", "adaptateur"]
E = [(-51.75, -28), (-17.25, -28), (17.25, -28), (51.75, -28), (-51.75, 14)]
COUL = ["blue", "green", "yellow", "purple", "#ff6fb0"]
NOM = ["Molette 1", "Molette 2", "Molette 3", "Molette 4", "Molette Tako"]
PINS = ["4, 5, 6", "7, 15, 16", "17, 18, 8", "1, 2, 42", "41, 40, 39"]
B = 5      # brins par fil, pour qu'il ait son épaisseur
def faisceau(a, n, couleur, r=0.42):
    # a : premier fil ; n : combien. Le rang du fil et celui du brin sortent de u.
    N = n * B; k = f"floor(u * {N - 1} + 0.5)"; w = f"{a} + floor({k} / {B})"; s = f"mod({k}, {B})"; q = f"{r} mm * min(1, {s})"
    return {"lines": N, "color": couleur, "speed": "40 mm/s", "path": [
        f"if(fils > 0.5, FX({w}, t, course) + {q} * cos(90 deg * {s}))",
        f"FY({w}, t, course) + {q} * sin(90 deg * {s}) * 0.7",
        f"FZ({w}, t, course) + {q} * sin(90 deg * {s}) * 0.7"]}
mm = lambda *p: [v if v == 0 else f"{v:g} mm" for v in p]
def prise(e):      # le milieu de ses trois broches, au ras du haut des prises
    r = [4, 7, 10, 4, 7][e]; x = 17.3 if e < 3 else 42.7
    return mm(x, round(48.1 - 60.61 + 2.54 * r, 2), 27.4)
def reperes(e): return [{"at": mm(E[e][0], E[e][1], 53.5), "text": NOM[e], "color": COUL[e], "on": f"encodeurs[{e}]"}, {"at": prise(e), "text": PINS[e], "color": COUL[e]}]
rangs = lambda r, x: mm(x, round(48.1 - 60.61 + 2.54 * r, 2), 27.4)
o = {
 "title": "Voir dedans", "about": "Où va chaque fil, et où passe la nappe", "show": "model", "format": "4.161",
 "headline": "23 fils et une nappe",
 "note": "Un cordon entier de 20 cm par fil, dans l'ordre A, B, clic. Le couvercle se lève tout droit, bascule, puis tient debout derrière.",
 "look": [-0.25, -0.8, 0.78],
 "let": {
  "levee": "if(course <= 40, 1.6 mm * course, 64 mm * (1 - max(0, min(1, ((course - 40) / 60 - 0.25) / 0.75))))",
  "bascule": "max(0, 1.5 deg * (course - 40))"},
 "rows": [
  {"name": "Ouvrir", "slider": "course", "range": [0, 100], "start": 0, "play": True, "value": "{levee as length:0}, {bascule as angle:0}"}]
  + [{"name": NOM[e], "color": COUL[e], "value": PINS[e], "marks": reperes(e), "look": [[-0.35, -0.85, 0.75], [-0.2, -0.85, 0.75], [0.05, -0.85, 0.75], [0.5, -0.8, 0.75], [-0.3, -0.8, 0.8]][e],
      "note": ["Sur la rangée du 3V3, qui regarde le milieu du bac.", "À la suite de la molette 1.", "À la suite de la molette 2.", "Sur l'autre rangée, après TX et RX.", "À la suite de la molette 4. Ce sont les fils les plus longs."][e]} for e in range(5)]
  + [{"name": "Écran", "color": "#f4f4f8", "value": "9 à 13, 3V3, masse", "look": [0.35, -0.85, 0.7],
   "note": "9 D/C, 10 /CS, 11 SDIN, 12 SCLK, 13 /RES. Le 3V3 est la première broche, la masse la dernière : sa voisine est le 5V.",
   "marks": [{"at": rangs(16, 17.3), "text": "9 à 13"}, {"at": rangs(0, 17.3), "text": "3V3", "color": "red"}, {"at": rangs(21, 17.3), "text": "Masse", "color": "gray"}, {"at": mm(0, 2, 48.4), "text": "Adaptateur", "on": "adaptateur"}]},
  {"name": "Masse", "color": "gray", "value": "une chaîne, un fil", "look": [-0.1, -0.9, 0.5],
   "note": "Un pont sous chaque molette, puis de l'une à l'autre, 7 cm à chaque fois : 4, 3, 2, 1, Tako. De la 4 descend le seul fil vers la carte : la broche G au bout, côté antenne.",
   "marks": [{"at": rangs(0, 42.7), "text": "G", "color": "gray"}]},
  {"name": "Nappe", "color": "orange", "value": "10 cm, sans pli", "look": "right", "section": {"axis": "x", "position": 0},
   "note": "De l'écran à l'adaptateur collé derrière lui, en boucle. Elle ne bouge jamais : seuls les fils passent du couvercle au bac."},
  {"name": "Montrer les fils", "slider": "fils", "range": [0, 1], "step": 1, "start": 1, "value": "{23 * fils:0}"},
  {"name": "Boîte fermée", "value": "par transparence", "note": "Ramener « Ouvrir » à 0 : les fils se replient au milieu du bac, la nappe pend derrière l'écran.", "look": [-0.3, -0.7, 0.9], "faint": ["couvercle", "facade", "ecran", "bouton_1", "bouton_2", "bouton_3", "bouton_4", "bouton_tako"]},
 ],
 "moves": [{"parts": HAUT, "turn": "-bascule", "axis": "x", "about": [0, "53 mm", 0]}, {"parts": HAUT, "by": [0, 0, "levee"]}],
 "marks": [{"at": mm(E[e][0], E[e][1], 53.5), "text": NOM[e].replace("Molette ", ""), "color": COUL[e], "on": f"encodeurs[{e}]"} for e in range(5)]
  + [{"at": [0, "NY(0.5, course)", "NZ(0.5, course)"], "text": "Nappe", "color": "orange"}, {"at": mm(30, -18, 11), "text": "Carte"}, {"at": mm(37, 49, 10), "text": "USB", "color": "#ff6fb0"}],
 "flows": [faisceau(3 * e, 3, COUL[e]) for e in range(5)] + [faisceau(15, 5, "#f4f4f8"), faisceau(20, 1, "red"), faisceau(21, 11, "gray"),
  {"lines": 75, "color": "orange", "speed": "40 mm/s", "path": [
   "20 mm * (floor(floor(u * 74 + 0.5) / 3) / 24 - 0.5)", "NY(t, course) + 0.1 mm * (mod(floor(u * 74 + 0.5), 3) - 1)", "NZ(t, course) + 0.15 mm * (mod(floor(u * 74 + 0.5), 3) - 1)"]}],
}
json.dump(o, open(P + '/voir_dedans.tab.txt', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
T = json.load(open('tables.json'))
for k, v in T.items(): v['units'] = [None] * len(v['axes']) + ['length (mm)']
json.dump(T, open('tables-unites.json', 'w'))
