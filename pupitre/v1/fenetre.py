#!/usr/bin/env python3
"""La fenêtre et l'écran, seuls sur une page blanche, à l'échelle 1 : python3 fenetre.py  (écrit fenetre-seule.pdf)
Écrit à la main, en points de PDF : rien n'arrondit les cotes. Elles viennent de cotes.mjs."""
import json, subprocess
C = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import('./cotes.mjs').then(c=>console.log(JSON.stringify({f:c.FENETRE,c:c.CIRCUIT})))"]))
F, E = C['f'], C['c']
P = 72 / 25.4
X, Y = 105, 148.5                                       # le milieu de la fenêtre, au milieu d'une A4
o = []
n = lambda v: ('%.4f' % (v * P)).rstrip('0').rstrip('.')
rect = lambda x, y, l, h: o.append(f'{n(x - l / 2)} {n(y - h / 2)} {n(l)} {n(h)} re S')
trait = lambda a, b, c, d: o.append(f'{n(a)} {n(b)} m {n(c)} {n(d)} l S')
def rond(x, y, r):
    k = r * 0.5522847
    o.append(f'{n(x + r)} {n(y)} m {n(x + r)} {n(y + k)} {n(x + k)} {n(y + r)} {n(x)} {n(y + r)} c {n(x - k)} {n(y + r)} {n(x - r)} {n(y + k)} {n(x - r)} {n(y)} c '
             f'{n(x - r)} {n(y - k)} {n(x - k)} {n(y - r)} {n(x)} {n(y - r)} c {n(x + k)} {n(y - r)} {n(x + r)} {n(y - k)} {n(x + r)} {n(y)} c S')
LARGEUR = {'l': 222, 'e': 556, 't': 278, 'r': 333, 'o': 556, 'u': 556, 'é': 556, 'c': 500, 'a': 556, 'n': 556, ' ': 278, '6': 556, '3': 556, '×': 584, 'm': 833, '’': 222}
def texte(x, y, m, corps, gris):
    l = sum(LARGEUR[c] for c in m) / 1000 * corps
    s = ''.join('\\%03o' % b if b > 126 else chr(b) for b in m.encode('cp1252'))
    o.append(f'BT {gris} g /F {n(corps)} Tf {n(x - l / 2)} {n(y)} Td ({s}) Tj ET')

# l'écran, derrière : son circuit et ses quatre trous de vis
o.append(f'0.55 G {n(0.2)} w')
dy = E['y'] - F['y']
rect(X, Y + dy, E['l'], E['p'])
for sx in (-1, 1):
    for sy in (-1, 1):
        rond(X + sx * E['trous'][0] / 2, Y + dy + sy * E['trous'][1] / 2, 1.25)
# le trou, et le milieu de ses côtés
o.append(f'0.898 0.18 0.47 RG {n(0.3)} w')
rect(X, Y, F['l'], F['p'])
for s in (-1, 1):
    trait(X + s * (F['l'] / 2 + 1), Y, X + s * (F['l'] / 2 + 5), Y)
    trait(X, Y + s * (F['p'] / 2 + 1), X, Y + s * (F['p'] / 2 + 5))
texte(X, Y - 0.2, 'le trou', 3.6, 0.45)
texte(X, Y - 5, f"{F['l']} × {F['p']} mm", 3, 0.45)
texte(X, Y + dy + E['p'] / 2 + 1.8, 'l’écran', 3, 0.45)

flux = '\n'.join(o).encode('latin-1')
objets = [b'<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>', b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
          b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.2756 841.8898] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>',
          b'<< /Length %d >>\nstream\n%s\nendstream' % (len(flux), flux), b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
pdf, places = b'%PDF-1.6\n%\xe2\xe3\xcf\xd3\n', []
for i, b in enumerate(objets, 1):
    places.append(len(pdf))
    pdf += b'%d 0 obj\n%s\nendobj\n' % (i, b)
table = len(pdf)
pdf += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objets) + 1) + b''.join(b'%010d 00000 n \n' % p for p in places) + b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objets) + 1, table)
open('fenetre-seule.pdf', 'wb').write(pdf)
print('fenetre-seule.pdf', len(pdf), 'octets')
