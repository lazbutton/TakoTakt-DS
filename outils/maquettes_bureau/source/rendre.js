// Le morceau en fichier : le même moteur, hors du temps, par tranches pour que la page respire ; puis un WAV. Rien ne part ailleurs : le
// fichier se fait ici et se propose à qui regarde la page.
import * as Mo from './morceau.js';
import { SYNTHE } from './synthe.js';
import { Moteur } from './moteur.js';
import { FICHIERS } from './son.js';

const FREQ = 32768, BLOC = 32;
export const dureeDe = (quoi) => ((quoi === 'loop' ? Mo.longueur() : Mo.M.scenes.reduce((s, x) => s + x.mesures * 16, 0)) * 15) / Mo.M.tempo;
/** Rend les deux voies. `quoi` : 'song' les scènes à la suite, 'loop' la suite d'accords ; `seul` : un bras seul, ou −1. */
export async function rendre(quoi, seul, avance, arret = () => false) {
  const m = new Moteur(new WebAssembly.Module(Uint8Array.from(atob(SYNTHE), (c) => c.charCodeAt(0)))), M = Mo.M, queue = quoi === 'loop' ? 0 : 2.5, N = Math.ceil(((dureeDe(quoi) + queue) * FREQ) / BLOC), g = new Float32Array(N * BLOC), d = new Float32Array(N * BLOC), G = new Float32Array(BLOC), D = new Float32Array(BLOC); for (const son of FICHIERS.values()) m.faire({ son }); for (let i = 0; i < 8; i++) m.faire(Mo.pourLeSon(i, seul)); m.faire(Mo.mixage()); m.faire({ tempo: M.tempo });
  const S = quoi === 'song' ? M.scenes : null; m.faire({ aller: { clips: Object.fromEntries((S ? S[0].clips : M.joue).map((c, i) => [i, c])), scene: 0 } }); m.faire({ joue: true }); m.faire({ depart: 1 });
  if (!S) { const n = Math.ceil((dureeDe('loop') * FREQ) / BLOC); for (let b = 0; b < n; b++) { m.bloc(G, D); if (b % 900 === 0) { avance((b / n) * 0.4); await new Promise((r) => setTimeout(r)); if (arret()) return null; } } }     // un tour pour rien : la queue du dernier entre dans le premier
  let k = 0, fin = S ? S[0].mesures * 16 : Infinity, clos = false; const tout = S ? S.reduce((s, x) => s + x.mesures * 16, 0) : 0;
  for (let b = 0; b < N; b++) { if (S && !clos) { if (k + 1 < S.length && m.pos > fin - 8 && !m.attente) { k++; m.faire({ aller: { scene: k, clips: Object.fromEntries(S[k].clips.map((c, i) => [i, c])) } }); fin += S[k].mesures * 16; } if (m.pos >= tout) { m.faire({ joue: false }); clos = true; } } m.bloc(G, D); g.set(G, b * BLOC); d.set(D, b * BLOC); if (b % 900 === 0) { avance(S ? b / N : 0.4 + (0.6 * b) / N); await new Promise((r) => setTimeout(r)); if (arret()) return null; } }
  return { g, d };
}
/** Un WAV : 16, 24 ou 32 bits à virgule, à 44 100 ou 48 000 Hz. */
export function wav({ g, d }, { bits = 24, hz = 48000 } = {}) {
  const n = Math.floor((g.length * hz) / FREQ), o = bits / 8, B = new DataView(new ArrayBuffer(44 + n * 2 * o)), mot = (p, s) => [...s].forEach((c, i) => B.setUint8(p + i, c.charCodeAt(0))); mot(0, 'RIFF'); B.setUint32(4, 36 + n * 2 * o, true); mot(8, 'WAVEfmt '); B.setUint32(16, 16, true); B.setUint16(20, bits === 32 ? 3 : 1, true); B.setUint16(22, 2, true); B.setUint32(24, hz, true); B.setUint32(28, hz * 2 * o, true); B.setUint16(32, 2 * o, true); B.setUint16(34, bits, true); mot(36, 'data'); B.setUint32(40, n * 2 * o, true);
  const k = FREQ / hz, lire = (T, p) => { const j = Math.floor(p), t = p - j, a = T[j - 1] ?? 0, b = T[j] ?? 0, c = T[j + 1] ?? 0, e = T[j + 2] ?? 0; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a))); }; let p = 44;
  for (let i = 0; i < n; i++) for (const T of [g, d]) { const x = Math.max(-1, Math.min(1, lire(T, i * k))); if (bits === 32) B.setFloat32(p, x, true); else if (bits === 16) B.setInt16(p, Math.round(x * 32767), true); else { const v = Math.round(x * 8388607); B.setUint8(p, v & 255); B.setUint8(p + 1, (v >> 8) & 255); B.setInt8(p + 2, v >> 16); } p += o; }
  return B.buffer;
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** Des fichiers rangés sans être comprimés dans un zip : la page n'a pas le droit de proposer un WAV tout nu. `F` : [nom, octets]. */
export function zip(F) {
  const morceaux = [], tete = [], enc = new TextEncoder(); let ou = 0; for (const [nom, buf] of F) { const o = new Uint8Array(buf), n = enc.encode(nom); let c = 0xffffffff; for (let i = 0; i < o.length; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8); c = (c ^ 0xffffffff) >>> 0; const L = new DataView(new ArrayBuffer(30)), D = new DataView(new ArrayBuffer(46)); L.setUint32(0, 0x04034b50, true); D.setUint32(0, 0x02014b50, true); D.setUint16(4, 20, true); for (const [V, p] of [[L, 4], [D, 6]]) { V.setUint16(p, 20, true); V.setUint16(p + 2, 0x0800, true); V.setUint16(p + 8, 0x5c9c, true); V.setUint32(p + 10, c, true); V.setUint32(p + 14, o.length, true); V.setUint32(p + 18, o.length, true); V.setUint16(p + 22, n.length, true); } D.setUint32(42, ou, true); morceaux.push(L.buffer, n, o); tete.push(D.buffer, n); ou += 30 + n.length + o.length; }
  const long = tete.reduce((s, x) => s + x.byteLength, 0), E = new DataView(new ArrayBuffer(22)); E.setUint32(0, 0x06054b50, true); E.setUint16(8, F.length, true); E.setUint16(10, F.length, true); E.setUint32(12, long, true); E.setUint32(16, ou, true); return new Blob([...morceaux, ...tete, E.buffer], { type: 'application/zip' });
}
