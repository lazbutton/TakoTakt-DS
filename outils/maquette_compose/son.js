// Le son de la maquette : assez pour entendre ce qu'on écrit et voir l'écran y répondre. Ce n'est pas le moteur de
// l'Atelier : cinq petites voix de Web Audio (un kit, une basse, une nappe, un arpège, une mélodie), un écho commun.
// Rien ne sonne avant un geste : le navigateur l'exige, et « ouvrir » se fait au premier clic.
"use strict";

const Son = (() => {
  let ac = null, entree, echo, blanc = null, regard = null;
  const voies = [], court = new Float32Array(256);
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function ouvrir() {
    if (ac) { if (ac.state === "suspended") ac.resume().catch(() => {}); return ac; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch (e) { ac = null; return null; } // le navigateur peut refuser : la maquette reste muette
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.16;
    const maitre = ac.createGain();
    maitre.gain.value = 0.7;
    entree = ac.createGain();
    entree.connect(comp); comp.connect(maitre); maitre.connect(ac.destination);
    regard = ac.createAnalyser(); regard.fftSize = 512; maitre.connect(regard); // ce qui sort, pour le montrer
    echo = ac.createDelay(1.5);
    echo.delayTime.value = 0.363;
    const retour = ac.createGain(), sombre = ac.createBiquadFilter(), sortie = ac.createGain();
    retour.gain.value = 0.38; sombre.type = "lowpass"; sombre.frequency.value = 2600; sortie.gain.value = 0.55;
    echo.connect(sombre); sombre.connect(retour); retour.connect(echo); sombre.connect(sortie); sortie.connect(entree);
    for (let i = 0; i < 8; i++) {
      // e : où arrivent les notes du bras ; g : son volume. L'œil (an) regarde avant le volume : on voit le son
      // d'un bras même quand on l'a baissé.
      const e = ac.createGain(), g = ac.createGain(), envoi = ac.createGain(), an = ac.createAnalyser();
      envoi.gain.value = 0; an.fftSize = 2048; an.smoothingTimeConstant = 0.72;
      e.connect(g); e.connect(an); g.connect(entree); g.connect(envoi); envoi.connect(echo);
      voies.push({ e, g, envoi, an });
    }
    const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0);
    let graine = 22222;
    for (let i = 0; i < n; i++) { graine = (graine * 1664525 + 1013904223) >>> 0; d[i] = graine / 2147483648 - 1; }
    blanc = b;
    return ac;
  }
  /** Le volume d'un bras, en décibels ; coupé, il se tait. L'envoi vers l'écho est sa molette SPACE. */
  function regler(i, db, muet, espace, temps) {
    if (!ac || !voies[i]) return;
    const t = ac.currentTime;
    voies[i].g.gain.setTargetAtTime(muet ? 0 : Math.pow(10, db / 20), t, 0.015);
    voies[i].envoi.gain.setTargetAtTime(espace / 100 * 0.7, t, 0.03);
    if (temps) echo.delayTime.setTargetAtTime(temps, t, 0.05);
  }
  const tordre = (() => {
    const cache = new Map();
    return (k) => {
      const cle = Math.round(k / 5);
      if (!cache.has(cle)) { const c = new Float32Array(512), a = 1 + cle * 0.9; for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; c[i] = Math.tanh(x * a) / Math.tanh(a); } cache.set(cle, c); }
      return cache.get(cle);
    };
  })();

  /** Une note d'un instrument. m : ses molettes (cutoff, reso, drive, decay…, de 0 à 100). Rend de quoi la lâcher avant sa fin. */
  function note(i, sorte, midi, t, duree, vel, m) {
    if (!ac) return () => {};
    const f = hz(midi), v = vel / 100;
    const S = { basse: ["sawtooth", "square", 0.5, 0.004, 0.22, 0.55, 5], nappe: ["sawtooth", "sawtooth", 1.006, 0.03, 0.5, 0.2, 1.5], arpege: ["square", "triangle", 2, 0.002, 0.11, 0.3, 4], melodie: ["triangle", "sawtooth", 1.003, 0.004, 0.24, 0.34, 3] }[sorte];
    const filtre = ac.createBiquadFilter(), ampli = ac.createGain(), forme = ac.createWaveShaper();
    const coupe = 70 * Math.pow(2, m.cutoff / 100 * 7.2);
    const tenue = duree + 0.02, fin = t + tenue + S[4] * (0.4 + m.decay / 50);
    filtre.type = "lowpass";
    filtre.Q.value = 0.7 + m.reso / 100 * 13;
    filtre.frequency.setValueAtTime(Math.min(16000, coupe * S[6]), t);
    filtre.frequency.exponentialRampToValueAtTime(Math.max(60, coupe), t + S[4] * (0.5 + m.decay / 60));
    forme.curve = tordre(m.drive);
    ampli.gain.setValueAtTime(0.0001, t);
    ampli.gain.exponentialRampToValueAtTime(S[5] * (0.35 + 0.65 * v), t + S[3]);
    ampli.gain.setTargetAtTime(S[5] * (0.35 + 0.65 * v) * 0.7, t + S[3], 0.08);
    ampli.gain.setTargetAtTime(0.0001, t + tenue, S[4] * (0.25 + m.decay / 100) / 3);
    const ondes = [];
    [[S[0], 1, 1], [S[1], S[2], 0.6]].forEach(([onde, rapport, niveau]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = onde;
      o.frequency.value = f * rapport;
      if (m.vibrato > 0) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = f * rapport * m.vibrato / 2500; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(fin); }
      g.gain.value = niveau;
      o.connect(g); g.connect(filtre);
      o.start(t); o.stop(fin);
      ondes.push(o);
    });
    filtre.connect(forme); forme.connect(ampli); ampli.connect(voies[i].e);
    return () => {
      const la = Math.max(ac.currentTime, t + 0.03), queue = S[4] * (0.25 + m.decay / 100) / 3;
      if (la >= t + tenue) return; // elle finit d'elle-même
      ampli.gain.cancelScheduledValues(la);
      ampli.gain.setValueAtTime(Math.max(0.0001, ampli.gain.value), la);
      ampli.gain.setTargetAtTime(0.0001, la, queue);
      ondes.forEach((o) => { try { o.stop(la + queue * 8); } catch (e) { /* déjà finie */ } });
    };
  }
  /** Un coup de kit : 0 kick, 1 snare, 2 hat, 3 open. */
  function coup(i, fut, t, vel, m) {
    if (!ac) return;
    const v = vel / 100, sortie = voies[i].e, ton = Math.pow(2, (m.cutoff - 50) / 100);
    const souffle = (duree, type, freq, q, niveau) => {
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = blanc; s.loop = true;
      fl.type = type; fl.frequency.value = freq * ton; fl.Q.value = q;
      g.gain.setValueAtTime(niveau * v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree * (0.5 + m.decay / 100));
      s.connect(fl); fl.connect(g); g.connect(sortie);
      s.start(t, Math.random() * 0.5); s.stop(t + duree * 1.6 + 0.05);
    };
    if (fut === 0) {
      const o = ac.createOscillator(), g = ac.createGain(), forme = ac.createWaveShaper();
      o.frequency.setValueAtTime(170 * ton, t);
      o.frequency.exponentialRampToValueAtTime(46 * ton, t + 0.09);
      g.gain.setValueAtTime(1.1 * v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22 + m.decay / 260);
      forme.curve = tordre(m.drive + 15);
      o.connect(forme); forme.connect(g); g.connect(sortie);
      o.start(t); o.stop(t + 0.7);
      souffle(0.012, "highpass", 2500, 0.7, 0.35);
    } else if (fut === 1) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(240 * ton, t);
      o.frequency.exponentialRampToValueAtTime(170 * ton, t + 0.06);
      g.gain.setValueAtTime(0.45 * v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(sortie);
      o.start(t); o.stop(t + 0.2);
      souffle(0.16, "bandpass", 2200, 0.8, 0.7);
    } else souffle(fut === 2 ? 0.04 : 0.24, "highpass", 7600, 0.9, fut === 2 ? 0.32 : 0.28);
  }
  const crete = (an) => { an.getFloatTimeDomainData(court); let c = 0; for (let k = 0; k < court.length; k++) { const a = Math.abs(court[k]); if (a > c) c = a; } return c; };
  return {
    ouvrir, regler, note, coup,
    temps: () => (ac ? ac.currentTime : 0),
    pret: () => !!ac && ac.state === "running",
    existe: () => !!ac,
    /** L'onde d'un bras, avant son volume, dans le tampon donné. Faux tant que rien ne sonne. */
    onde: (i, tampon) => { if (!ac || !voies[i]) return false; voies[i].an.getFloatTimeDomainData(tampon); return true; },
    /** Son spectre, en décibels. */
    spectre: (i, tampon) => { if (!ac || !voies[i]) return false; voies[i].an.getFloatFrequencyData(tampon); return true; },
    /** La crête d'un bras (avant son volume) et celle de la sortie, de 0 à 1. */
    niveau: (i) => (ac && voies[i] ? crete(voies[i].an) : 0),
    sortie: () => (ac && regard ? crete(regard) : 0),
    frequence: () => (ac ? ac.sampleRate : 48000),
  };
})();
