// Le vrai Pupitre, branché en USB : ses molettes mènent celles de la page, et son écran montre celui de la page. Seulement dans
// un navigateur qui ouvre le MIDI à la page (Chrome, la copie de ce Mac) ; ailleurs, le bouton ne se montre pas. Le protocole :
// logiciel/PROTOCOLE.md.
const boutonVrai = document.getElementById('vrai'), COURT = 0.4, TENU = 0.28, vrai = { sortie: null, vu: 0, la: null, quand: 0 };
if (navigator.requestMIDIAccess && (document.featurePolicy?.allowsFeature?.('midi') ?? true)) boutonVrai.hidden = false;
const enfoncees = {}, dernier = [0, 0, 0, 0, 0], mot = (...o) => [0xf0, 0x7d, 0x54, 0x4b, ...o, 0xf7];
/** Vite tournée, une molette va plus loin : vingt crans par tour, il en faudrait cinq pour parcourir un réglage. Pas pour choisir dans une liste, ni pour Tako. */
function elan(i, n) { const t = performance.now(), d = (t - dernier[i]) / Math.abs(n); dernier[i] = t; return large(i) ? n : n * (d < 16 ? 6 : d < 32 ? 4 : d < 60 ? 2 : 1); }
/** Un message de la carte : contrôles 16 à 20, un cran au-dessus ou au-dessous de 64 ; notes 0 à 4, enfoncée ou lâchée ; sa réponse au bonjour. */
function duVrai(d) {
  const [etat, no, valeur] = d, sorte = etat & 0xf0;
  if (etat === 0xf0) { if (d[2] === 0x54 && d[3] === 0x4b && d[4] === 0x41) { if (!vrai.vu) vrai.la = null; vrai.vu = performance.now(); dire(); } return; }
  if (sorte === 0xb0 && no >= 16 && no <= 20) { interrompre(); const i = no - 16, e = enfoncees[i], n = elan(i, valeur - 64); if (e) { e.tourne = true; clearTimeout(e.minuteur); if (!e.tenue) { e.tenue = true; main.tenir(i); } } main.tourner(i, n, !!e); return; }
  if ((sorte !== 0x90 && sorte !== 0x80) || no > 4) return;
  if (sorte === 0x90 && valeur > 0) { interrompre(); if (enfoncees[no]) return; const e = (enfoncees[no] = { debut: heureMur(), tenue: false, tourne: false }); e.minuteur = setTimeout(() => { e.tenue = true; main.tenir(no); }, TENU * 1000); return; }
  const e = enfoncees[no]; delete enfoncees[no]; if (!e) return; clearTimeout(e.minuteur); if (e.tenue) main.lacher(no); if (!e.tourne && heureMur() - e.debut < COURT) { if (e.tenue && no === TAKO) return; main.cliquer(no); }
}
function dire() { boutonVrai.textContent = !vrai.sortie ? 'Pas de Pupitre en USB' : vrai.vu ? 'Le vrai est branché' : 'Le vrai ne répond pas'; }
/** L'image de la page, à chaque fois qu'elle change, trente fois par seconde au plus ; seulement les lignes qui bougent. */
window.auVrai = (g) => {
  const t = performance.now(); if (!vrai.sortie || t - vrai.vu > 3500 || t - vrai.quand < 32) return;
  const m = messageImage(g, vrai.la); if (!m.length) return; try { vrai.sortie.send(m); vrai.la = Uint8Array.from(g); vrai.quand = t; } catch { vrai.sortie = null; }
};
boutonVrai.addEventListener('click', async () => {
  try {
    const acces = await navigator.requestMIDIAccess({ sysex: true }), lui = (p) => /pupitre|circuitpython/i.test(`${p.manufacturer} ${p.name}`);
    const bonjour = () => { try { vrai.sortie?.send(mot(1, 1)); } catch { vrai.sortie = null; } if (vrai.vu && performance.now() - vrai.vu > 4000) { vrai.vu = 0; dire(); } };
    const ecouter = () => { for (const p of acces.inputs.values()) if (lui(p)) p.onmidimessage = (e) => duVrai(e.data); vrai.sortie = [...acces.outputs.values()].find((p) => lui(p) && p.state !== 'disconnected') ?? null; vrai.la = null; dire(); bonjour(); };
    acces.onstatechange = ecouter; ecouter(); clearInterval(vrai.battement); vrai.battement = setInterval(bonjour, 1000);
  } catch { boutonVrai.textContent = 'Le navigateur refuse le MIDI'; }
});
addEventListener('pagehide', () => { try { vrai.sortie?.send(mot(4)); } catch { /* il est déjà parti */ } });
