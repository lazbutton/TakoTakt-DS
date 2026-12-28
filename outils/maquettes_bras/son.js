// Le son : il s'ouvre au premier geste (le navigateur l'exige), puis c'est lui qui donne l'heure à l'image.
import { SYNTHE } from './synthe.js';
let ctx = null, noeud = null, attente = [], ouvre = null, la = { pos: 0, mesure0: 0, joue: false, t: 0, niveaux: Array(8).fill(0) }, sur = () => {};
export const quandNouvelle = (f) => { sur = f; }, ouvert = () => !!noeud;
export function ouvrir() {
  if (ctx?.state === 'suspended') ctx.resume();
  return (ouvre ??= (async () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* seulement sur Safari */ }
    try { ctx = new AudioContext({ sampleRate: 32768, latencyHint: 'interactive' }); } catch { ctx = new AudioContext(); }
    const adresse = new URL('moteur.js', import.meta.url), octets = Uint8Array.from(atob(SYNTHE), (c) => c.charCodeAt(0)).buffer; ctx.resume();
    try { await ctx.audioWorklet.addModule(adresse); } catch { const b = URL.createObjectURL(new Blob([await (await fetch(adresse)).text()], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(b); URL.revokeObjectURL(b); }
    const n = new AudioWorkletNode(ctx, 'tako', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { octets } }), volume = ctx.createGain(); volume.gain.value = /muet/.test(location.search + location.hash) ? 0 : 1; n.connect(volume).connect(ctx.destination); // « ?muet » : pour les essais
    n.port.onmessage = ({ data }) => { la = data; for (const v of data.nouvelles) sur(v); }; n.onprocessorerror = (x) => { console.error('le son s’est arrêté', x); noeud = null; }; noeud = n; if (attente.length) n.port.postMessage(attente); attente = [];
  })().catch((x) => { console.error('le son ne s’ouvre pas :', x); ouvre = null; }));
}
export function dire(...q) { if (!q.length) return; if (noeud) noeud.port.postMessage(q); else { attente.push(...q); if (attente.length > 400) attente.splice(0, attente.length - 400); } }
/** Où en est le morceau, tel qu'on l'entend, en doubles croches. */
export function ou(tempo) { if (!noeud || !la.joue) return { ...la, p: 0 }; const d = Math.min(0.25, ctx.currentTime - la.t - (ctx.outputLatency || ctx.baseLatency || 0)); return { ...la, p: Math.max(0, la.pos + (d * tempo) / 15) }; }
