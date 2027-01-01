'use strict';
// Le son : le synthé de la DS dans le fil du son du navigateur. Rien ne sonne avant qu'on appuie. Une fois lancé, c'est lui
// qui donne l'heure à l'écran, pour que l'image tombe avec le coup.
const boutonSon = document.getElementById('bouton-son'); let sortieSon = null, oreille = null, ouSon = null, ditSon = '', muet = true;
const generalDuSon = () => (muet ? 0 : 1);
window.entendre = () => { if (!oreille) return; const e = { ...pourLeSon(), general: generalDuSon() }, q = JSON.stringify(e); if (q !== ditSon) { ditSon = q; oreille.port.postMessage({ etat: e }); } if (S.coup) { oreille.port.postMessage({ coup: S.coup - 1 }); S.coup = 0; } if (S.jouer) { oreille.port.postMessage({ note: S.jouer }); S.jouer = null; } };
/** L'heure du morceau, telle qu'on l'entend. */
window.horloge = () => { if (!ouSon || !sortieSon || sortieSon.state !== 'running') return undefined; const d = Math.min(0.25, sortieSon.currentTime - ouSon.t - (sortieSon.outputLatency || sortieSon.baseLatency || 0)); return ((ouSon.pos + (ouSon.joue ? (d * D.tempo) / 15 : 0)) * 15) / 140; };
async function ouvrirSon() {
  if (oreille) { if (muet) { muet = false; sortieSon.resume(); boutonSon.setAttribute('aria-pressed', 'true'); } return; } boutonSon.disabled = true;
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* seulement sur Safari */ }
    try { sortieSon = new AudioContext({ sampleRate: 32768, latencyHint: 'interactive' }); } catch { sortieSon = new AudioContext(); } sortieSon.resume();
    const octets = Uint8Array.from(atob(SYNTHE), (c) => c.charCodeAt(0)).buffer, adresse = new URL('oreille.js', document.baseURI), { NOTES, ACCORDS, RYTHME } = M.musique;
    // par son fichier ; sinon en toutes lettres, pour une page ouverte d'un double-clic ou dans un cadre fermé
    const chemins = [() => adresse, () => `data:text/javascript;charset=utf-8,${encodeURIComponent(OREILLE)}`, () => URL.createObjectURL(new Blob([OREILLE], { type: 'text/javascript' }))];
    for (const [k, chemin] of chemins.entries()) { try { await sortieSon.audioWorklet.addModule(chemin()); break; } catch (x) { if (k === chemins.length - 1) throw x; } }
    muet = false; const n = new AudioWorkletNode(sortieSon, 'oreille', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { octets, morceau: { NOTES, ACCORDS, RYTHME, NOMS: PISTES.map((p) => p.nom) }, etat: { ...pourLeSon(), general: 1 }, pos: (S.temps * 140) / 15 } });
    const volume = sortieSon.createGain(); volume.gain.value = /muet/.test(location.hash) ? 0 : 1; n.connect(volume).connect(sortieSon.destination); n.port.onmessage = ({ data }) => { ouSon = data; }; n.onprocessorerror = () => { boutonSon.setAttribute('aria-pressed', 'false'); oreille = ouSon = null; }; oreille = n;
  } catch (x) { console.error('le son ne s’ouvre pas :', x); sortieSon = null; muet = true; }
  boutonSon.disabled = false; boutonSon.setAttribute('aria-pressed', String(!muet));
}
boutonSon.addEventListener('click', async () => { if (!oreille || muet) { await ouvrirSon(); if (!S.joue) lecture(true); } else { muet = true; boutonSon.setAttribute('aria-pressed', 'false'); } });
document.addEventListener('visibilitychange', () => { if (sortieSon) document.hidden ? sortieSon.suspend() : sortieSon.resume(); });
