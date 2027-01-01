// Une image du Pupitre en peu d'octets, tous sous 128 : elle voyage telle quelle dans un message MIDI, et la carte garde ses
// films de la même façon. Des suites de points du même gris, ligne après ligne (le décodeur : pupitre/src/coeur/ecran.c).
//   gris de 1 à 15, une suite de 1 à 8 points : gris × 8 + (n − 1)
//   noir, de 1 à 4 points : n − 1 ; de 5 à 516 : 4 + (n − 5) / 128, puis (n − 5) % 128
export function suites(g, de = 0, a = g.length) {
  const o = [];
  for (let i = de; i < a;) {
    const v = g[i]; let j = i + 1; const max = Math.min(a, i + (v ? 8 : 516)); while (j < max && g[j] === v) j++;
    const n = j - i; i = j;
    if (v) o.push(v * 8 + n - 1); else if (n < 5) o.push(n - 1); else o.push(4 + ((n - 5) >> 7), (n - 5) & 127);
  }
  return o;
}
/** Les lignes qui changent d'une image à l'autre : [la première, combien] ; [0, 0] si rien ne bouge. */
export function change(g, avant, l = 128) {
  const h = g.length / l, pareil = (y) => { for (let x = y * l; x < (y + 1) * l; x++) if (g[x] !== avant[x]) return false; return true; };
  let a = 0; while (a < h && pareil(a)) a++; if (a === h) return [0, 0]; let b = h - 1; while (pareil(b)) b--; return [a, b - a + 1];
}
/** Le message qui pose une image sur l'écran ; `avant` : celle qui y est, pour n'envoyer que ce qui change. Vide si rien ne change. */
export function messageImage(g, avant = null) {
  const [y, h] = avant ? change(g, avant) : [0, 64]; return h ? [0xf0, 0x7d, 0x54, 0x4b, 2, y, h - 1, ...suites(g, y * 128, (y + h) * 128), 0xf7] : [];
}
