// Les 128 teintes de l'APC mini mk2, dans l'ordre des vélocités qui les choisissent (Akai, Communications Protocol v1.0,
// p. 4 et 5). Elles ne changent pas. Et de quoi trouver la plus proche d'une teinte de l'app.
const TEINTES =
  '000000 1E1E1E 7F7F7F FFFFFF FF4C4C FF0000 590000 190000 FFBD6C FF5400 591D00 271B00 FFFF4C FFFF00 595900 191900 ' +
  '88FF4C 54FF00 1D5900 142B00 4CFF4C 00FF00 005900 001900 4CFF5E 00FF19 00590D 001902 4CFF88 00FF55 00591D 001F12 ' +
  '4CFFB7 00FF99 005935 001912 4CC3FF 00A9FF 004152 001019 4C88FF 0055FF 001D59 000819 4C4CFF 0000FF 000059 000019 ' +
  '874CFF 5400FF 190064 0F0030 FF4CFF FF00FF 590059 190019 FF4C87 FF0054 59001D 220013 FF1500 993500 795100 436400 ' +
  '033900 005735 00547F 0000FF 00454F 2500CC 7F7F7F 202020 FF0000 BDFF2D AFED06 64FF09 108B00 00FF87 00A9FF 002AFF ' +
  '3F00FF 7A00FF B21A7D 402100 FF4A00 88E106 72FF15 00FF00 3BFF26 59FF71 38FFCC 5B8AFF 3151C6 877FE9 D31DFF FF005D ' +
  'FF7F00 B9B000 90FF00 835D07 392B00 144C10 0D5038 15152A 16205A 693C1C A8000A DE513D D86A1C FFE126 9EE12F 67B50F ' +
  '1E1E30 DCFF6B 80FFBD 9A99FF 8E66FF 404040 757575 E0FFFF A00000 350000 1AD000 074200 B9B000 3F3100 B35F00 4B1502';

export const PALETTE_APC: readonly string[] = TEINTES.split(' ').map((t) => `#${t}`);

export type Rvb = readonly [rouge: number, vert: number, bleu: number];

/** « #F773AD » en trois nombres de 0 à 255. */
export function rvb(teinte: string): Rvb {
  const n = Number.parseInt(teinte.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Une teinte dans OKLab, où une distance est à peu près celle que voit l'œil. */
function versOklab(teinte: string): Rvb {
  const lineaire = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const [r, v, b] = rvb(teinte).map(lineaire) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * v + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * v + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * v + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const PALETTE_VUE = PALETTE_APC.map(versOklab);

/** De combien une teinte de la palette s'éloigne de celle-ci sur un pad : le ton d'abord, la vivacité ensuite, la
 * clarté en dernier (un pad la règle à part). À la seule distance d'OKLab, un pastel de l'app finirait en gris. */
function ecart(a: Rvb, b: Rvb): number {
  const [vive, autre] = [Math.hypot(a[1], a[2]), Math.hypot(b[1], b[2])];
  const angle = Math.abs(Math.atan2(a[2], a[1]) - Math.atan2(b[2], b[1]));
  const ton = Math.min(angle, 2 * Math.PI - angle) * Math.min(vive, 0.15);
  return 16 * ton ** 2 + (vive - autre) ** 2 + (a[0] - b[0]) ** 2;
}

/** La vélocité dont la teinte est la plus proche de celle-ci ; jamais 0, qui éteint. */
export function plusProche(teinte: string): number {
  const a = versOklab(teinte);
  let [mieux, moins] = [1, Infinity];
  PALETTE_VUE.forEach((b, k) => {
    const d = ecart(a, b);
    if (k > 0 && d < moins) [mieux, moins] = [k, d];
  });
  return mieux;
}
