// Le PDF de la V1, à l'échelle 1 : node gabarit.mjs [sortie.html], puis ./gabarit.sh. 1 la façade ; 2 les cotes ; 3 l'envers ; 4 les
// fils ; 5 et 6 les étapes. Tout vient de cotes.mjs et d'etapes.mjs. --blanche ou --noire (./gabarit.sh --noire) : la façade seule.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ADAPTATEUR as AD, BAC, CADRE, CARTE, CIRCUIT, COURANT, COUVERCLE as C, ECRAN_BROCHES, ENCODEUR, FENETRE as F, J1, J3, LOGO, MOLETTES, NOMS, PIECE, PINS, PLAQUE, RANGEE, SIGNE, SIGNES, TAKO, TROU } from './cotes.mjs';
import { OUTILS, PANNES, PARTIES, PIECES } from './etapes.mjs';
const ici = import.meta.dirname, polices = resolve(ici, '../../outils/polices'), PIEUVRE = readFileSync(resolve(ici, 'pieuvre.svg'), 'utf8').match(/ d="([^"]+)"/)[1];
const ROSE = '#e0387f', ENCRE = '#17171c', GRIS = '#6f6f7a', PALE = '#c9c9d1', PAGES = 6, TOUS = [...MOLETTES.map((x) => [x, RANGEE]), [TAKO.x, TAKO.y]];
const n = (v) => +v.toFixed(3), fr = (v) => String(+v.toFixed(2)).replace('.', ',');
const zone = (cx, cy, sens = 1) => ({ X: (x) => n(cx + sens * x), Y: (y) => n(cy - y) });
const rect = (z, x, y, l, p, st, r = 0) => `<rect x="${n(z.X(x) - l / 2)}" y="${n(z.Y(y) - p / 2)}" width="${n(l)}" height="${n(p)}" rx="${r}" ${st}/>`;
const rond = (z, x, y, d, st) => `<circle cx="${z.X(x)}" cy="${z.Y(y)}" r="${n(d / 2)}" ${st}/>`;
const croix = (z, x, y, t, st) => `<path d="M${n(z.X(x) - t)} ${z.Y(y)}h${2 * t}M${z.X(x)} ${n(z.Y(y) - t)}v${2 * t}" ${st}/>`;
const ligne = (x1, y1, x2, y2, st) => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" ${st}/>`;
const mot = (x, y, t, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${o.t ?? 3.3}" font-weight="${o.g ?? 500}" fill="${o.c ?? ENCRE}" text-anchor="${o.a ?? 'start'}">${t}</text>`;
const COUPE = `fill="none" stroke="${ROSE}" stroke-width="0.25"`, FIN = `fill="none" stroke="${GRIS}" stroke-width="0.15"`, AXE = `fill="none" stroke="${GRIS}" stroke-width="0.12" stroke-dasharray="3 1 0.6 1"`;
const fleche = (x, y, a) => `<path d="M0 0L-1.7 0.5V-0.5Z" fill="${GRIS}" transform="translate(${n(x)} ${n(y)}) rotate(${a})"/>`;
const fond = (x, y, t) => { const l = String(t).length * 1.95 + 1.4; return `<rect x="${n(x - l / 2)}" y="${n(y - 1.9)}" width="${n(l)}" height="3.8" fill="#fff"/>` + mot(x, y + 1.15, t, { t: 3.2, a: 'middle', g: 600 }); };
const coteH = (x1, x2, y, t, dep = null) => (dep === null ? '' : ligne(x1, dep, x1, y + 1.2, FIN) + ligne(x2, dep, x2, y + 1.2, FIN)) + ligne(x1, y, x2, y, FIN) + fleche(x1, y, 180) + fleche(x2, y, 0) + fond((x1 + x2) / 2, y, t);
const coteV = (y1, y2, x, t, dep = null) => (dep === null ? '' : ligne(dep, y1, x + 1.2, y1, FIN) + ligne(dep, y2, x + 1.2, y2, FIN)) + ligne(x, y1, x, y2, FIN) + fleche(x, y1, -90) + fleche(x, y2, 90) + fond(x, (y1 + y2) / 2, t);
const tete = (k, titre, sous) => mot(18, 24.5, titre, { t: 7.4, g: 700 }) + mot(18, 31.4, sous, { t: 3.5, c: GRIS }) + mot(192, 24.5, `${k} / ${PAGES}`, { t: 3.5, c: GRIS, a: 'end' });
const page = (d) => `<section><svg viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg">${d}</svg></section>`;
const etapes = (liste, x, y, pas = 4.7, ecart = 3.4) => { let o = '', yy = y; for (const [k, l] of liste) { o += mot(x, yy, k, { t: 3.4, g: 700, c: ROSE }); l.forEach((s, i) => { o += mot(x + 6, yy + i * pas, s, { t: 3.4, g: i ? 500 : 600 }); }); yy += l.length * pas + ecart; } return o; };
const signe = (z, i, c) => { const s = SIGNE[i], t = `translate(${z.X(MOLETTES[i])} ${z.Y(SIGNES)})`; return (s.trait ? `<path d="${s.trait}" fill="none" stroke="${c}" stroke-width="0.6" stroke-linecap="round" stroke-linejoin="round" transform="${t}"/>` : '') + (s.plein ? `<path d="${s.plein}" fill="${c}" stroke="${c}" stroke-width="0.4" stroke-linejoin="round" transform="${t}"/>` : ''); };
const logo = (z, c) => `<path d="${PIEUVRE}" fill="none" stroke="${c}" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" transform="translate(${n(z.X(LOGO.x) - LOGO.l / 2)} ${n(z.Y(LOGO.y) - LOGO.l / 2)}) scale(${n(LOGO.l / 16)})"/>`;

// La façade noire : elle déborde du couvercle de 4 mm, les repères sont dehors. Le blanc s'arrête un demi-millimètre avant le trait de coupe.
const DEBORDE = 4;
function noire(z) {
  const b = DEBORDE, G = 'fill="none" stroke="#8b8b96" stroke-width="0.12"', CR = `stroke="${ROSE}" stroke-width="0.15"`; let o = rect(z, 0, 0, C.l + 2 * b, C.p + 2 * b, 'fill="#0c0c0f"');
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) o += ligne(z.X((sx * C.l) / 2), z.Y(sy * (C.p / 2 + b + 1)), z.X((sx * C.l) / 2), z.Y(sy * (C.p / 2 + b + 5)), FIN) + ligne(z.X(sx * (C.l / 2 + b + 1)), z.Y((sy * C.p) / 2), z.X(sx * (C.l / 2 + b + 5)), z.Y((sy * C.p) / 2), FIN);
  for (const s of [-1, 1]) o += ligne(z.X(0), z.Y(s * (C.p / 2 + b + 0.6)), z.X(0), z.Y(s * (C.p / 2 + b + 7)), `stroke="${ROSE}" stroke-width="0.3"`) + ligne(z.X(s * (C.l / 2 + b + 0.6)), z.Y(0), z.X(s * (C.l / 2 + b + 7)), z.Y(0), `stroke="${ROSE}" stroke-width="0.3"`);
  o += rect(z, F.x, F.y, F.l - 1, F.p - 1, 'fill="#fff"') + rect(z, F.x, F.y, F.l, F.p, G); for (const [x, y] of TOUS) o += rond(z, x, y, TROU - 1, 'fill="#fff"') + rond(z, x, y, TROU, G) + croix(z, x, y, 2.2, CR);
  for (let i = 0; i < 4; i++) o += signe(z, i, '#fff'); return o + logo(z, '#fff');
}

// --- La façade seule : noire, ou blanche, les signes en noir et le reste au trait. Dessous, hors de la façade, le contour de l'écran : le poser
// dessus dit tout de suite si l'impression est à la bonne taille.
function blanche(z) {
  const b = 1.5, G = 'fill="none" stroke="#b4b4bf" stroke-width="0.12"', T = `stroke="${ROSE}" stroke-width="0.3"`; let o = rect(z, 0, 0, C.l, C.p, G);
  for (const s of [-1, 1]) o += ligne(z.X(0), z.Y(s * (C.p / 2 + b)), z.X(0), z.Y(s * (C.p / 2 + b + 7)), T) + ligne(z.X(s * (C.l / 2 + b)), z.Y(0), z.X(s * (C.l / 2 + b + 7)), z.Y(0), T);
  o += rect(z, F.x, F.y, F.l, F.p, COUPE); for (const [x, y] of TOUS) o += rond(z, x, y, TROU, COUPE) + croix(z, x, y, 2.2, `stroke="${ROSE}" stroke-width="0.15"`);
  for (let i = 0; i < 4; i++) o += signe(z, i, '#0c0c0f'); return o + logo(z, '#0c0c0f');
}
function seule(face) {
  let o = face(zone(105, 98)); const e = zone(105, 222), E = 'fill="none" stroke="#8b8b96" stroke-width="0.2"'; o += rect(e, 0, 0, CIRCUIT.l, CIRCUIT.p, E); for (const sx of [-1, 1]) for (const sy of [-1, 1]) o += rond(e, (sx * CIRCUIT.trous[0]) / 2, (sy * CIRCUIT.trous[1]) / 2, 2.5, E);
  return page(o + mot(105, 221.4, 'Pose ton écran ici.', { t: 3.6, a: 'middle', g: 600, c: GRIS }) + mot(105, 226.4, 'Il remplit le contour : l’impression est bonne.', { t: 3.1, a: 'middle', c: GRIS }));
}

// --- 1. La façade, à coller et à découper
function facade() {
  const cy = 107, z = zone(105, cy); let o = tete(1, 'La façade', 'À coller sur le couvercle, puis à découper à travers. Imprimer à 100 %, sans « ajuster à la page ».');
  o += `<circle cx="${18 + PIECE / 2}" cy="204" r="${PIECE / 2}" fill="none" stroke="${ENCRE}" stroke-width="0.2"/>` + mot(18 + PIECE / 2, 205.6, '2 €', { t: 4.6, g: 700, a: 'middle', c: PALE });
  o += noire(z) + mot(z.X(F.x), z.Y(F.y) - 0.6, 'la fenêtre', { t: 3.2, a: 'middle', c: PALE }) + mot(z.X(F.x), z.Y(F.y) + 3.6, 'l’écran, plus grand, se colle derrière', { t: 2.6, a: 'middle', c: PALE });
  o += etapes([['·', ['L’échelle : ta pièce', 'de 2 € doit remplir', 'exactement ce rond.']]], 50, 200.5);
  o += etapes([['·', ['Marquer au crayon le milieu des quatre', 'côtés du couvercle.']], ['·', ['Couper la feuille en gardant les traits roses.', 'La coller, les traits sur les milieux, puis', 'araser au ras du bord.']], ['·', ['Remplir le couvercle avec des livres,', 'pour couper sur du dur.']]], 18, 228);
  o += etapes([['·', ['La fenêtre : lame neuve, règle en métal,', 'passes légères, des angles vers le milieu.']], ['·', ['Les cinq ronds : piquer le centre, élargir', 'jusqu’à 7 mm. Un crayon fait la taille.']], ['·', ['Passer un feutre noir sur les tranches.']], ['·', ['Avec un film noir, cette feuille ne se colle', 'pas : elle sert de gabarit, au ruban de', 'masquage, et les signes se refont au feutre', 'blanc.']]], 110, 200.5);
  o += mot(18, 283, 'La boîte est mesurée sur tes photos, à 1 mm près : tout part du milieu, l’écart se perd sur les bords.', { t: 2.9, c: GRIS }); return page(o);
}
// --- 2. Les cotes
function cotes() {
  const cy = 118, z = zone(105, cy), av = z.Y(-C.p / 2), dr = z.X(C.l / 2), ga = z.X(-C.l / 2), ar = z.Y(C.p / 2), M = MOLETTES, p = M[1] - M[0]; let o = tete(2, 'Les cotes', 'Pour tracer à la règle sur le couvercle, ou contrôler. Vu de dessus, l’avant en bas.');
  o += rect(z, 0, 0, C.l, C.p, `fill="none" stroke="${ENCRE}" stroke-width="0.35"`) + ligne(z.X(0), ar - 6, z.X(0), av + 6, AXE) + ligne(ga - 6, z.Y(0), dr + 6, z.Y(0), AXE);
  o += rect(z, F.x, F.y, F.l, F.p, COUPE) + mot(z.X(-31), z.Y(F.y + 11.6), 'Fenêtre 66 × 33', { t: 3.3, g: 600 }) + mot(z.X(-31), z.Y(F.y + 7.2), 'milieu à 14 de l’axe', { t: 2.9, c: GRIS });
  for (const [x, y] of TOUS) o += rond(z, x, y, TROU, COUPE) + rond(z, x, y, 15.6, `fill="none" stroke="${PALE}" stroke-width="0.15"`) + croix(z, x, y, 5, FIN); for (let i = 0; i < 4; i++) o += signe(z, i, GRIS);
  o += mot(z.X(TAKO.x), z.Y(TAKO.y) - 10, 'Tako', { t: 3.3, a: 'middle', g: 600 }) + mot(z.X(0) + 2, z.Y(-14), 'cinq trous de Ø 7', { t: 2.9, c: GRIS });
  const y1 = av + 11, y2 = av + 19; for (const x of M) o += ligne(z.X(x), z.Y(RANGEE) + 14.6, z.X(x), y1 + 1.2, FIN); o += ligne(z.X(M[0]), y1, z.X(M[0]), y2 + 1.2, FIN) + ligne(z.X(0), av + 6, z.X(0), y2 + 1.2, FIN);
  for (let i = 0; i < 3; i++) o += coteH(z.X(M[i]), z.X(M[i + 1]), y1, fr(p)); o += coteH(z.X(M[0]), z.X(0), y2, fr(-M[0]));
  o += coteV(z.Y(0), z.Y(RANGEE), dr + 11, String(-RANGEE)) + ligne(z.X(M[3]) + 6, z.Y(RANGEE), dr + 12.2, z.Y(RANGEE), FIN) + ligne(dr + 6, z.Y(0), dr + 12.2, z.Y(0), FIN) + coteV(z.Y(TAKO.y), z.Y(0), dr + 11, String(TAKO.y)) + ligne(z.X(33) + 2, z.Y(TAKO.y), dr + 12.2, z.Y(TAKO.y), FIN);
  o += coteH(ga, dr, ar - 11, String(C.l), ar) + coteV(ar, av, ga - 13, String(C.p), ga);
  o += etapes([['·', ['Tout se mesure depuis les deux axes du couvercle, pas depuis ses bords.', `Ta boîte fait environ ${C.l} × ${C.p} × ${C.h} mm, à 1 mm près.`]], ['·', ['La molette Tako est dans la même colonne que la première, à la hauteur du milieu de l’écran.', 'Entre deux molettes voisines, 34,5 mm : presque tout ce que la boîte permet.']], ['·', ['Les ronds gris sont les boutons, 15,6 mm de large : pose les tiens dessus pour voir la place des doigts.']], ['·', ['Le dos : attendre d’avoir la carte en main. Marquer sa prise USB sur la paroi, puis ouvrir', '14 × 9 mm dans le bac et une encoche de 16 × 13 mm dans le bord du couvercle.']]], 18, 217, 4.7, 3.2);
  return page(o);
}
// --- 3. L'envers du couvercle
function envers() {
  const cy = 108, z = zone(105, cy, -1), SOUS = `fill="#f1f1f4" stroke="${ENCRE}" stroke-width="0.25"`, CACHE = `fill="none" stroke="${GRIS}" stroke-width="0.15" stroke-dasharray="1 0.8"`; let o = tete(3, 'L’envers', 'Couvercle retourné comme une page, l’avant toujours vers toi. À l’échelle 1.');
  o += `<defs><pattern id="h" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V1.6" stroke="${PALE}" stroke-width="0.35"/></pattern></defs>` + rect(z, 0, 0, C.l, C.p, `fill="none" stroke="${ENCRE}" stroke-width="0.35"`);
  const j = 1.5; o += `<path fill-rule="evenodd" fill="url(#h)" d="M${z.X(C.l / 2 - 2)} ${z.Y(C.p / 2 - 2)}H${z.X(-C.l / 2 + 2)}V${z.Y(-C.p / 2 + 2)}H${z.X(C.l / 2 - 2)}ZM${z.X(BAC.l / 2 - 2 - j)} ${z.Y(BAC.p / 2 - 2 - j)}V${z.Y(-BAC.p / 2 + 2 + j)}H${z.X(-BAC.l / 2 + 2 + j)}V${z.Y(BAC.p / 2 - 2 - j)}Z"/>` + mot(105, z.Y(-C.p / 2) + 5.2, 'hachures : la place des parois du bac, à laisser libre', { t: 2.9, a: 'middle', c: GRIS });
  o += rect(z, CIRCUIT.x, CIRCUIT.y, CIRCUIT.l, CIRCUIT.p, SOUS, 0.6) + rect(z, CADRE.x, CADRE.y, CADRE.l, CADRE.p, CACHE) + rect(z, F.x, F.y, F.l, F.p, `fill="#fff" stroke="${ROSE}" stroke-width="0.25"`);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) o += rond(z, (sx * CIRCUIT.trous[0]) / 2, CIRCUIT.y + (sy * CIRCUIT.trous[1]) / 2, 2.5, `fill="#fff" stroke="${GRIS}" stroke-width="0.15"`);
  o += rect(z, 0, CIRCUIT.y + CIRCUIT.prise.y, CIRCUIT.prise.l, CIRCUIT.prise.p, `fill="#fff" stroke="${ENCRE}" stroke-width="0.25"`) + mot(105, z.Y(CIRCUIT.y + CIRCUIT.prise.y) + 1, 'prise de la nappe', { t: 2.6, a: 'middle', c: GRIS });
  o += mot(105, z.Y(24.6), 'Écran', { t: 4, a: 'middle', g: 700 }) + mot(105, z.Y(20.4), 'collé par son cadre, au double-face,', { t: 2.9, a: 'middle', c: GRIS }) + mot(105, z.Y(16.8), 'la vitre au milieu, pas le cadre', { t: 2.9, a: 'middle', c: GRIS });
  o += rect(z, AD.x, AD.y, PLAQUE.l, PLAQUE.p, `fill="#e4e4e9" stroke="${GRIS}" stroke-width="0.2"`) + rect(z, AD.x, AD.y, AD.l, AD.p, `fill="#fff" stroke="${ENCRE}" stroke-width="0.25"`, 0.4) + rect(z, AD.x, AD.y + AD.prise.y, AD.prise.l, AD.prise.p, SOUS) + mot(105, z.Y(AD.y + AD.prise.y) + 1, 'nappe', { t: 2.6, a: 'middle', c: GRIS }) + mot(105, z.Y(AD.y + 1), 'Adaptateur', { t: 3.3, a: 'middle', g: 700 }) + mot(105, z.Y(AD.y - 3), 'sur une plaque', { t: 2.7, a: 'middle', c: GRIS }) + mot(105, z.Y(AD.y - 6.4), 'de carton 30 × 27', { t: 2.7, a: 'middle', c: GRIS });
  // la chaîne des masses : 4, 3, 2, 1, Tako, de patte M en patte M, devant ; entre la 1 et la paroi il n'y a que 2 mm, le fil de Tako passe donc de l'autre côté
  const M = ([x, y]) => [z.X(x) + 2.5, z.Y(y - 7.4) + 1], bas = z.Y(RANGEE) + 14.4, T4 = `fill="none" stroke="${ENCRE}" stroke-width="0.5" stroke-linejoin="round"`, [tx, ty] = M(TOUS[4]), [ux] = M(TOUS[0]), dedans = ux - 11;
  o += `<path d="${[3, 2, 1, 0].map((i, k) => { const [x, y] = M(TOUS[i]); return `${k ? `M${x} ${bas}` : `M${x} ${bas}H${ux}`}M${x} ${y}V${bas}`; }).join('')}M${dedans} ${bas}V${ty + 5}H${tx}V${ty}" ${T4}/>`;
  for (const [i, [x, y]] of TOUS.entries()) {
    o += rect(z, x, y, ENCODEUR.l, ENCODEUR.p, SOUS, 0.5) + rond(z, x, y, TROU, `fill="none" stroke="${ROSE}" stroke-width="0.25"`);
    for (const [d, s, t] of [[-2.5, 1, 'A'], [0, 1, 'M'], [2.5, 1, 'B'], [-2.5, -1, 'clic'], [2.5, -1, 'M']]) o += `<rect x="${n(z.X(x) + d - 0.5)}" y="${n(z.Y(y + s * 7.4) - 1.2)}" width="1" height="2.4" fill="${ENCRE}"/>` + (t === 'M' && s > 0 ? '' : mot(z.X(x) + d * (s > 0 ? 1.35 : 1.2) + (t === 'M' ? 1.3 : t === 'clic' ? -1.2 : 0), z.Y(y + s * 7.4) + (s > 0 ? -1.9 : 3.9), t, { t: 2.6, a: 'middle', g: 600, c: t === 'M' ? GRIS : ENCRE }));
    o += mot(z.X(x), z.Y(y) + 1.2, i === 4 ? 'Tako' : String(i + 1), { t: i === 4 ? 2.6 : 3.6, a: 'middle', g: 700 });
  }
  o += mot(z.X(-C.l / 2) - 1, z.Y(-C.p / 2) + 5.2, 'gauche', { t: 2.9, a: 'end', c: GRIS }) + mot(z.X(C.l / 2) + 1, z.Y(-C.p / 2) + 5.2, 'droite', { t: 2.9, c: GRIS });
  o += etapes([['·', ['Molettes : trois pattes vers l’écran.', 'A et B aux bouts, la masse au milieu. En bas : le clic,', 'et la seconde masse (M). Un pont relie les deux.', 'L’écrou M7 dessus, caché par le bouton.']], ['·', ['Trait noir : la chaîne des masses, de la 4 à Tako.', 'Un seul fil en repart vers la carte.']], ['·', ['A et B échangés : la molette tourne à l’envers.', 'Rien à ressouder : la carte apprend leur sens.']]], 18, 177);
  o += etapes([['·', ['Adaptateur : collé derrière l’écran, sa prise', 'vers l’arrière. Sa plaque se taille dans la', 'plateforme de la boîte.']], ['·', ['Fils : un cordon entier de 20 cm chacun,', 'une seule prise coupée, ce bout soudé.']], ['·', ['Ouvrir : lever le couvercle tout droit de 6 cm,', 'le basculer vers l’arrière, le poser debout', 'derrière la boîte.']]], 112, 177);
  // une molette de près, vue de dessous : ses cinq pattes, ses fils, son pont
  const ex = 58, ey = 259, k = 2.3, P = (d, q) => [ex + d * k, ey + q * k], W = (x, y, dx, dy, t, c = ENCRE) => ligne(x, y, x + dx, y + dy, `stroke="${c}" stroke-width="1" stroke-linecap="round"`) + mot(x + dx + (dx < 0 ? -1.6 : 1.6), y + dy + 1.2, t, { t: 3.6, g: 700, a: dx < 0 ? 'end' : 'start', c });
  o += mot(18, 232, 'Une molette de près, vue de dessous', { t: 4.4, g: 700 }) + `<rect x="${ex - 6.2 * k}" y="${ey - 6.2 * k}" width="${12.4 * k}" height="${12.4 * k}" rx="1" ${SOUS}/>` + rond({ X: (q) => q, Y: (q) => q }, ex, ey, 7 * k, `fill="none" stroke="${ROSE}" stroke-width="0.25"`);
  for (const [d, q] of [[-2.5, -7.3], [0, -7.3], [2.5, -7.3], [-2.5, 7.3], [2.5, 7.3]]) { const [x, y] = P(d, q); o += `<rect x="${n(x - 1)}" y="${n(y - 2.4)}" width="2" height="4.8" fill="${ENCRE}"/>`; }
  o += W(...P(-2.5, -7.3), -15, -2.5, 'A') + W(...P(2.5, -7.3), 15, -2.5, 'B') + W(...P(-2.5, 7.3), -15, 2.5, 'clic') + `<path d="M${P(0, -7.3).join(' ')}v5C${ex} ${ey - 3} ${ex + 5.75} ${ey + 3} ${ex + 5.75} ${n(ey + 7.3 * k)}" fill="none" stroke="${ROSE}" stroke-width="1"/>` + W(...P(2.5, 7.3), 15, 2.5, 'masse, vers la suivante', ROSE);
  o += etapes([['·', ['Trois fils partent vers la carte, dans cet ordre :', 'A, B, clic. Garde-les collés.']], ['·', ['En rose, la masse : la patte du milieu, un pont', 'vers celle du bas, puis la molette suivante.']]], 112, 246);
  return page(o);
}
// --- 4. Les fils, sur la carte telle qu'on la voit dans la boîte : retournée, ses prises vers le dos
function fils() {
  let o = tete(4, 'Les fils', 'La carte comme tu la vois dans la boîte : retournée, broches vers toi, ses deux prises vers le dos.'); const k = 5.9, haut = 60, xg = 88, xd = 122, L1 = [...J1].reverse(), L3 = [...J3].reverse(), Y = (i) => haut + i * k, bas = Y(21);
  o += `<rect x="${xg - 6}" y="${haut - 11}" width="${xd - xg + 12}" height="${bas - haut + 31}" rx="2" fill="#f1f1f4" stroke="${ENCRE}" stroke-width="0.3"/>`;
  for (const [x, t] of [[xg + 8.5, 'UART'], [xd - 8.5, 'USB']]) o += `<rect x="${x - 6}" y="${haut - 14}" width="12" height="9" rx="1.6" fill="${t === 'USB' ? ROSE : '#fff'}" stroke="${ENCRE}" stroke-width="0.25"/>` + mot(x, haut - 8.3, t, { t: 3, a: 'middle', g: 700, c: t === 'USB' ? '#fff' : GRIS });
  o += `<rect x="${xg + 1}" y="${bas + 5}" width="${xd - xg - 2}" height="12" rx="0.8" fill="#fff" stroke="${GRIS}" stroke-width="0.2" stroke-dasharray="1 0.8"/>` + mot((xg + xd) / 2, bas + 10.2, 'antenne, module', { t: 3, a: 'middle', c: GRIS }) + mot((xg + xd) / 2, bas + 14, 'radio dessous', { t: 3, a: 'middle', c: GRIS });
  const pris = new Map(); for (const p of PINS) for (const [b, r] of p.broches) pris.set(`${p.rangee}${b}`, r);
  for (const [liste, x, c, r] of [[L1, xg, -1, 'J1'], [L3, xd, 1, 'J3']]) liste.forEach((b, i) => { const rang = 21 - i, courant = COURANT.find((q) => q.rangee === r && q.rang === rang), la = pris.has(r + b) || courant; o += `<rect x="${x - 1.3}" y="${Y(i) - 1.3}" width="2.6" height="2.6" fill="${la ? ENCRE : '#fff'}" stroke="${ENCRE}" stroke-width="0.25"/>` + mot(x - c * 3.2, Y(i) + 1.15, b, { t: 3.3, g: la ? 700 : 500, c: la ? ENCRE : PALE, a: c < 0 ? 'start' : 'end' }); });
  // une nappe : son accolade, son nom, ce que porte chaque fil
  for (const p of PINS) { const g = p.rangee === 'J1', l = g ? L1 : L3, x = g ? xg : xd, c = g ? -1 : 1, I = p.broches.map(([b]) => l.indexOf(b)), a = Math.min(...I), b = Math.max(...I), xa = x + c * 21; for (const [nom, r] of p.broches) o += ligne(x + c * 1.6, Y(l.indexOf(nom)), xa, Y(l.indexOf(nom)), `stroke="${ENCRE}" stroke-width="0.55"`) + mot(x + c * 11.5, Y(l.indexOf(nom)) - 0.9, r, { t: 3, a: 'middle', g: 600 }); o += ligne(xa, Y(a), xa, Y(b), `stroke="${ROSE}" stroke-width="0.9"`) + mot(xa + c * 3, Y((a + b) / 2) + 0.6, p.quoi, { t: 4.4, g: 700, a: g ? 'end' : 'start' }) + mot(xa + c * 3, Y((a + b) / 2) + 5, `${p.broches.length} fils côte à côte`, { t: 3, c: GRIS, a: g ? 'end' : 'start' }); }
  for (const q of COURANT) { const g = q.rangee === 'J1', x = g ? xg : xd, c = g ? -1 : 1, y = Y(21 - q.rang); o += ligne(x + c * 1.6, y, x + c * 21, y, `stroke="${ROSE}" stroke-width="0.7"`) + mot(x + c * 24, y + 1.2, q.quoi, { t: 3.6, g: 600, a: g ? 'end' : 'start' }); }
  o += mot(xg - 24, Y(1) + 1.2, 'rien sur le 5V, juste à côté', { t: 3, a: 'end', c: ROSE, g: 600 });
  // l'adaptateur de l'écran
  const y0 = 219; o += mot(18, y0, 'L’adaptateur de l’écran, contact par contact', { t: 4.4, g: 700 }) + mot(18, y0 + 5, 'Les dix masses se relient entre elles : un seul fil en part. 4 contacts restent libres.', { t: 3.1, c: GRIS });
  ECRAN_BROCHES.forEach(([k2, nom, ou], i) => { const x = 18 + (i % 10) * 17.4, y = y0 + 12 + Math.floor(i / 10) * 20, m = ou === 'masse', r = ou === 'rien'; o += `<rect x="${x}" y="${y}" width="16.2" height="17" rx="1" fill="${m ? '#e4e4e9' : r ? '#fff' : ENCRE}" stroke="${r ? PALE : ENCRE}" stroke-width="0.2"/>` + mot(x + 1.6, y + 4.6, k2, { t: 3.6, g: 700, c: m || r ? (r ? PALE : ENCRE) : '#fff' }) + mot(x + 14.6, y + 4.4, nom, { t: 2.5, a: 'end', c: m || r ? GRIS : PALE }) + mot(x + 8.1, y + 12.8, ou, { t: r || m ? 3.2 : 5.2, g: 700, a: 'middle', c: m || r ? (r ? PALE : ENCRE) : '#fff' }); });
  o += mot(18, y0 + 57.5, 'En noir : la broche de la carte où va le fil. Avant d’alimenter, vérifier au multimètre que la 1 de l’écran arrive bien à la 1.', { t: 3.1, c: ROSE, g: 600 }); return page(o);
}
// --- 5 et 6. Les étapes, écrites à la suite
const large = (t, k = 3.35) => [...t].reduce((s, c) => s + (/[il.,:;'’|!jtfr() \u00a0]/.test(c) ? 0.3 : /[mwMWÉ%€]/.test(c) ? 0.86 : /[A-Z0-9]/.test(c) ? 0.63 : 0.545), 0) * k;
function couper(t, l, k) { const L = ['']; t = t.replace(/« /g, '«\u00a0').replace(/ ([»:;!?])/g, '\u00a0$1').replace(/(\d) (mm|cm|%|€)/g, '$1\u00a0$2'); for (const m of t.split(' ')) { if (large(`${L.at(-1)} ${m}`, k) > l && L.at(-1)) L.push(m); else L[L.length - 1] = `${L.at(-1)} ${m}`.trim(); } return L; }
function colonne(partie, no, x, y, l) {
  let o = mot(x, y, partie.nom, { t: 5.4, g: 700 }) + mot(x, y + 5.2, partie.mot, { t: 3.2, c: GRIS }), yy = y + 14, k = no;
  for (const e of partie.etapes) { o += mot(x, yy, k++, { t: 4.2, g: 700, c: ROSE }) + mot(x + 8, yy, e.titre, { t: 4, g: 700 }); yy += 5; for (const t of e.texte) for (const s of couper(t, l - 8, 3.2)) { o += mot(x + 8, yy, s, { t: 3.2 }); yy += 4.1; } if (e.ok) { for (const [i, s] of couper(e.ok, l - 13, 3.2).entries()) { if (!i) o += `<path d="M${x + 8.3} ${yy - 1.2}l1.2 1.3 2.2 -2.9" fill="none" stroke="${ROSE}" stroke-width="0.6" stroke-linecap="round" stroke-linejoin="round"/>`; o += mot(x + 13, yy, s, { t: 3.2, g: 600 }); yy += 4.1; } } yy += 2.6; }
  return [o, k, yy];
}
function pannes(y, x, l) { let o = mot(x, y, 'Si ça ne marche pas', { t: 5.4, g: 700 }); y += 7; for (const [q, r] of PANNES) { for (const t of couper(q, l, 3.4)) { o += mot(x, y, t, { t: 3.4, g: 600 }); y += 4.4; } for (const t of couper(r, l, 3.3)) { o += mot(x, y, t, { t: 3.3, c: GRIS }); y += 4.3; } y += 1.8; } return [o, y]; }
function pas1() {
  let o = tete(5, 'Les étapes', 'Vingt, dans l’ordre. La coche dit ce qu’on doit voir avant de passer à la suivante.'); const [a, k, ya] = colonne(PARTIES[0], 1, 18, 45, 84); let y = 45; o += a + mot(112, y, 'Les pièces', { t: 5.4, g: 700 }); y += 7.5;
  for (const [q, m] of PIECES) { for (const t of couper(q, 80, 3.4)) { o += mot(112, y, t, { t: 3.4, g: 600 }); y += 4.4; } if (m) { o += mot(112, y, m, { t: 3.1, c: GRIS }); y += 4.2; } y += 1.2; }
  y += 4; o += mot(112, y, 'Les outils', { t: 5.4, g: 700 }); y += 7; for (const t of couper(`${OUTILS.join(', ')}.`, 80, 3.4)) { o += mot(112, y, t, { t: 3.4 }); y += 4.6; }
  const [b, yb] = pannes(y + 7, 112, 80); return [page(o + b), k, Math.max(ya, yb)];
}
function pas2(k) {
  let o = tete(6, 'La boîte et le montage', 'Suite des étapes.'); const P = PARTIES[2], m = 2, [a, k1, ya] = colonne(PARTIES[1], k, 18, 45, 84), [b, k2, yb] = colonne({ ...P, etapes: P.etapes.slice(0, m) }, k1, 18, ya + 4, 84), [c, , yc] = colonne({ nom: '', mot: '', etapes: P.etapes.slice(m) }, k2, 112, 31, 80);
  o += a + b + c; const y = Math.max(yb, yc) + 5; o += mot(18, y, `Sous les quatre molettes, les signes : Tako tenue enfoncée, un clic fait ${NOMS.join(' ; ')}.`, { t: 3.2, c: GRIS });
  // monté, il joue déjà la maquette
  const z = y + 13, bloc = (x, titre, lignes) => mot(x, z, titre, { t: 5, g: 700 }) + lignes.map((s, i) => mot(x, z + 7 + i * 4.6, s, { t: 3.2 })).join('');
  o += bloc(18, 'Jouer avec, tout de suite', ['Ouvrir v1/sortie/index.html dans Chrome,', 'puis « Brancher le vrai » : tes molettes règlent', 'la maquette, avec le son, et ton écran la montre.']);
  o += bloc(113.7, 'Le réseau de tes appareils', ['Tako, un cran : le pont. Un clic sur la 1 l’allume.', 'Sur la DS ou l’iPhone : « Pupitre », sans mot de passe.', 'La première fois il frappe : la 4 le laisse entrer.']); return [page(o), z + 16.2];
}
const face = process.argv.includes('--blanche') ? blanche : process.argv.includes('--noire') ? noire : null, ou = process.argv.slice(2).find((a) => !a.startsWith('--'));
const [p5, k, y5] = pas1(), [p6, y6] = pas2(k); if (y5 > 291 || y6 > 291) console.log(`!! une page déborde : ${fr(y5)}, ${fr(y6)}`);
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Le Pupitre V1, le montage</title><style>
@font-face{font-family:Inter;font-weight:500;src:url("file://${polices}/Inter-Medium.ttf")}@font-face{font-family:Inter;font-weight:600;src:url("file://${polices}/Inter-SemiBold.ttf")}@font-face{font-family:Inter;font-weight:700;src:url("file://${polices}/Inter-Bold.ttf")}
@page{size:210mm 297mm;margin:0}*{margin:0;padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Inter}section{width:210mm;height:297mm;overflow:hidden;break-after:page}section:last-child{break-after:auto}svg{display:block;width:210mm;height:297mm}
</style>${face ? seule(face) : facade() + cotes() + envers() + fils() + p5 + p6}</html>`;
writeFileSync(ou ?? `${ici}/gabarit.html`, html); console.log(face ? 'la façade seule' : `six pages ; dernières lignes à ${fr(y5)} et ${fr(y6)} mm ; carte ${CARTE.l} × ${CARTE.p}`);
