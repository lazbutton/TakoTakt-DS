// Le son : il s'ouvre au premier geste (le navigateur l'exige), puis c'est lui qui donne l'heure à l'image.
import { SYNTHE } from './synthe.js';
let ctx = null, noeud = null, attente = [], ouvre = null, la = { pos: 0, mesure0: 0, joue: false, t: 0, libre: 0, niveaux: Array(8).fill(0), niv: { echo: 0, reverbe: 0, tout: 0 }, lufs: -99, retenu: 1, colle: 1 }, sur = () => {};
let vues = null; const T = [new Uint8Array(1024), new Uint8Array(1024)];
/** Le spectre du bras qu'on finit : [après ses effets, avant], ou rien tant que le son n'est pas ouvert. */
export const spectres = () => { if (!vues) return null; vues.forEach((A, k) => A.getByteFrequencyData(T[k])); return { S: T, hz: ctx.sampleRate / 2 }; };
/** Le dernier mot du moteur : les niveaux de tout, la force, ce que le plafond retient. */
export const etat = () => la;
export const quandNouvelle = (f) => { sur = f; }, ouvert = () => !!noeud;
export function ouvrir() {
  if (ctx?.state === 'suspended') ctx.resume();
  return (ouvre ??= (async () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* seulement sur Safari */ }
    try { ctx = new AudioContext({ sampleRate: 32768, latencyHint: 'interactive' }); } catch { ctx = new AudioContext(); }
    const adresse = new URL('moteur.js', import.meta.url), octets = Uint8Array.from(atob(SYNTHE), (c) => c.charCodeAt(0)).buffer; ctx.resume();
    try { await ctx.audioWorklet.addModule(adresse); } catch { const b = URL.createObjectURL(new Blob([await (await fetch(adresse)).text()], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(b); URL.revokeObjectURL(b); }
    const n = new AudioWorkletNode(ctx, 'tako', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2], processorOptions: { octets } }), volume = ctx.createGain(); volume.gain.value = /muet/.test(location.search + location.hash) ? 0 : 1; n.connect(volume, 0).connect(ctx.destination); const S = ctx.createChannelSplitter(2); n.connect(S, 1); vues = [0, 1].map((k) => { const A = ctx.createAnalyser(); A.fftSize = 2048; A.smoothingTimeConstant = 0.72; A.minDecibels = -92; A.maxDecibels = -18; S.connect(A, k); return A; }); // « ?muet » : pour les essais
    n.port.onmessage = ({ data }) => { la = data; for (const v of data.nouvelles) sur(v); }; n.onprocessorerror = (x) => { console.error('le son s’est arrêté', x); noeud = null; }; noeud = n; if (attente.length) n.port.postMessage(attente); attente = [];
  })().catch((x) => { console.error('le son ne s’ouvre pas :', x); ouvre = null; }));
}
/** Un fichier qu'on dépose : quatre secondes au plus, à la fréquence du synthé, vers le moteur ; rend ses crêtes. */
export async function deposer(fichier, cle) {
  await ouvrir(); const A = await ctx.decodeAudioData(await fichier.arrayBuffer()), F = 32768, n = Math.min(4 * F, Math.floor(A.duration * F)), lire = (c) => { const x = A.getChannelData(Math.min(c, A.numberOfChannels - 1)), y = new Float32Array(n), k = A.sampleRate / F; let m = 0; for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p); y[i] = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j); m = Math.max(m, Math.abs(y[i])); } return [y, m]; }, [g, a] = lire(0), [d, b] = lire(1), m = Math.max(a, b) || 1; for (let i = 0; i < n; i++) { g[i] /= m; d[i] /= m; } const son = { cle, n, g, d }; FICHIERS.set(cle, son); dire({ son }); return n / F;
}
export const FICHIERS = new Map();
export function dire(...q) { if (!q.length) return; if (noeud) noeud.port.postMessage(q); else { attente.push(...q); if (attente.length > 400) attente.splice(0, attente.length - 400); } }
/** Où en est le morceau, tel qu'on l'entend, en doubles croches. */
export function ou(tempo) { if (!noeud || !la.joue) return { ...la, p: 0 }; const d = Math.min(0.25, ctx.currentTime - la.t - (ctx.outputLatency || ctx.baseLatency || 0)); return { ...la, p: Math.max(0, la.pos + (d * tempo) / 15) }; }
