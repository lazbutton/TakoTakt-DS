// TakoTakt Atelier, la batterie repensée : les planches de la toile. Chacune pose un état, à sa taille de fenêtre.

const melange = (f, xy) => Object.assign(E.doc.futs[f], { parts: autourDe(f, xy), xy, r: {} });
const duKit = (f, k) => {
  const s = SONS.kits[k].futs[f];
  Object.assign(E.doc.futs[f], { parts: [[s, 1]], xy: SONS.sons[s].xy, r: {} });
};
/** Un son de démonstration, fabriqué : une voix d'homme en une syllabe, pour la planche du sample. */
function uneVoix() {
  const fs = 32000;
  const n = Math.floor(0.46 * fs);
  const g = new Float32Array(n);
  const des = hasard(41);
  const filtres = [[640, 60], [1190, 80], [2400, 130]].map(([f, l]) => ({ r: Math.exp((-Math.PI * l) / fs), c: 2 * Math.cos((2 * Math.PI * f) / fs), y1: 0, y2: 0 }));
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    p += (132 - 60 * t) / fs;
    const pulse = p >= 1 ? ((p -= 1), 1) : 0;
    const souffle = t < 0.05 ? des() * 0.35 * (t / 0.05) : des() * 0.02;
    const e = pulse * Math.min(1, Math.max(0, (t - 0.035) / 0.03)) * Math.exp(-Math.max(0, t - 0.16) * 7) + souffle;
    let s = 0;
    filtres.forEach((q, k) => {
      const y = e + q.r * q.c * q.y1 - q.r * q.r * q.y2;
      q.y2 = q.y1;
      q.y1 = y;
      s += y * [1, 0.7, 0.35][k];
    });
    g[i] = s * 0.12;
  }
  return { nom: 'hey_take_07', g, d: null, fs, debut: 0.02, fin: 0.86 };
}

const joue = (pas, plus = {}) => Object.assign(E.vue, { joue: true, montre_pas: true, pas, ...plus });

const PLANCHES = [
  { nom: 'Drums', titre: 'La batterie : huit lignes, la loupe, le son du fût', regler: () => joue(5, { fut: 0, aide: 'Pull a hit up or down. Sweep to draw.' }) },
  { nom: 'DrumsHat', titre: 'Un charley dans la loupe : force, roulement, chance, avance', regler: () => joue(9, { fut: 2, aide: 'Drag up or down, sweep across the hits.' }) },
  {
    nom: 'DrumsHit',
    titre: 'Une frappe tenue : sa note, son son à elle',
    regler: () => {
      duKit(5, 2);
      const m = E.doc.motif[5];
      m[6] = frappe(0.8, { n: 3 });
      m[8] = frappe(0.6, { n: 5 });
      m[10] = frappe(0.95, { n: 7, k: { decay: 0.8, drive: 34 } });
      m[13] = frappe(0.7, { n: -2 });
      joue(11, { fut: 5, voie: 'tune', pas_tenu: 10, aide: 'The knobs change this hit only.' });
    },
  },
  { nom: 'DrumsEnergy', titre: 'Energy et Fill : le rythme se charge sans rien réécrire', regler: () => ((E.doc.energie = 78), (E.doc.fill = 4), joue(61, { fut: 1, mesure: 3, relance_vue: 3, aide: 'Every 4 bars, a fill leads into the next one.' })) },
  { nom: 'DrumsKits', titre: 'Huit kits par huit fûts : un pad, un son', regler: () => ([[0, 0], [1, 4], [2, 2], [3, 6], [4, 0], [5, 3], [6, 1], [7, 2]].forEach(([f, k]) => duKit(f, k)), (E.doc.futs[0].garde = E.doc.futs[4].garde = true), joue(8, { ecran: 'kits', panneau: 'kit', aide: 'Takes this drum only.' })) },
  { nom: 'DrumsMap', titre: 'La carte : glisser entre les sons', regler: () => (melange(0, [0.735, 0.44]), joue(2, { fut: 0, voie: 'vel', aide: 'Slide: every sound in between is playable.' })) },
  { nom: 'DrumsShape', titre: '« Shape » : la frappe en grand, par ses poignées', regler: () => joue(5, { fut: 0, ecran: 'forme', aide: 'Sideways: length. Up or down: its bend.' }) },
  {
    nom: 'DrumsSample',
    titre: 'Un WAV posé sur une ligne',
    regler: () => {
      const x = uneVoix();
      FICHIERS.set(x.nom, x);
      Object.assign(E.doc.futs[6], { parts: [[x.nom, 1]], long: 32 });
      E.doc.motif[6] = mesures('--#-------#--o--', '--#----o--#--o--');
      E.doc.motif[6][13].n = 5;
      joue(4, { fut: 6, aide: 'Drop a sound on a line: it plays it.' });
    },
    dessus: (E, Z) => {
      const y = Z.centre.y + Z.py + Z.ligne(1);
      return D(`${abs(Z.centre.x + Z.px - 3, y - 3, Z.iw + 6, Z.lh + 6)}; box-sizing: border-box; border: 2px solid ${K.blanc}; border-radius: 12px; background: ${voileDe(K.cyan, 0.86)}; color: ${K.nuit}; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 740`, 'Snare plays this sound') +
        D(`${abs(790, y + 17, 176, 34)}; border-radius: 9px; background: ${K.blanc}; color: ${K.nuit}; box-shadow: 0 10px 26px rgba(0, 0, 0, .55); display: flex; align-items: center; gap: 8px; padding: 0 11px; box-sizing: border-box; font-size: 12.5px; font-weight: 660`, icone('carte', K.nuit, 15), 'snare_metal_12.wav');
    },
  },
  { nom: 'DrumsLive', titre: 'Live : huit scènes par huit fûts, l’énergie, le fill, les roulements', regler: () => ((E.doc.energie = 64), joue(66, { mode: 'live', scene: 2, scene_demandee: 3, mesure_scene: 5, roulent: [1], cadence: '1/32', aide: 'Hold: it rolls in time. Slide right: faster.' })) },
  { nom: 'DrumsMixer', titre: 'Le mixage du kit : une tranche par fût', regler: () => joue(5, { fut: 0 }), dessus: (E, Z) => tiroirDuMixage(E, Z) },
  { nom: 'DrumsDuo', titre: 'Sous les doigts : l’APC mini et le MiniLab', regler: () => joue(5, { fut: 2, duo: true }), dessiner: (E, Z) => plancheDuDuo(E, Z) },
  { nom: 'DrumsGrand', titre: 'Sur le 27 pouces, 2560 × 1440', w: 2560, h: 1440, regler: () => (melange(0, [0.735, 0.44]), joue(21, { fut: 0, duo: true, bande: 'futs' })) },
];

// --- La planche des contrôleurs ----------------------------------------------------------------------------------------------

/** Ce que montrent les pads de l'APC dans chacune de ses vues : écrit pour manettes.py. */
function padsDesPlanches() {
  E.accorder();
  const vide = () => Array.from({ length: 8 }, () => new Array(8).fill(null));
  const pas = vide();
  const jeu = vide();
  const kits = vide();
  const live = vide();
  const choix = [0, 4, 2, 6, 0, 3, 1, 2];
  for (let f = 0; f < 8; f++) {
    for (let i = 0; i < 8; i++) {
      const h = auPas(E.jeu, E.doc, f, i);
      if (h && !E.doc.futs[f].muet) pas[f][i] = [TEINTES[f], h.v];
      jeu[f][i] = [i < 4 ? TEINTES[f] : K.citron, i < 4 ? 0.15 + 0.28 * i : 0.12 + 0.22 * (i - 4)];
      kits[i][f] = choix[f] === i ? [TEINTES[f], 1] : [TEINTES[f], 0.06];
      if (SCENES[i]?.futs[f]) live[i][f] = [TEINTES[f], i === 2 ? 1 : 0.35];
    }
  }
  const db1 = (v) => 1 - placeDb(v);
  const niveaux_ = E.doc.futs.map((d) => db1(d.niveau)).concat(db1(0));
  const pistes_ = PISTES.map((p) => db1(p.vol)).concat([0, 0, 0], db1(0));
  const v = E.reglages(2);
  const o = E.doc.futs[2].off;
  return {
    pas: { pads: pas, droite: [5, 7], bas: [4], faders: pistes_, tenus: [[2, 3]] },
    jeu: { pads: jeu, droite: [6, 7], bas: [4], faders: niveaux_ },
    kits: { pads: kits, droite: [6, 7], bas: [4], faders: niveaux_, shift: true },
    live: { pads: live, droite: [2], bas: [0, 1, 2, 3, 4, 5, 6], faders: niveaux_ },
    minilab: { e: 0.7, pads: [K.rouge, K.cyan, K.bleu, K.citron, K.menthe, K.violet, K.rose, K.lilas], molettes: HUIT.map((id) => borne(COURSE[id](v, o))), faders: [0.08, 0.08, 0.08, 0.08], ecran: ['Hat', E.nomDe(2)], touches: [2], c: TEINTES[2] },
  };
}

const pastille = (n, c, t = 22) => D(`width: ${t}px; height: ${t}px; border-radius: 50%; background: ${c}; color: ${K.nuit}; font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex: none; box-shadow: 0 0 0 2.5px ${K.nuit}`, String(n));
const legende = (n, c, titre, texte) => D('display: flex; gap: 11px', pastille(n, c), D('min-width: 0; display: flex; flex-direction: column; gap: 2px', T(titre, 14, 700, K.blanc, 'line-height: 22px; white-space: normal'), T(texte, 12.5, 500, K.legende, 'white-space: normal; line-height: 17px')));
const touche = (t, c = null) => `<span style="height: 22px; padding: 0 7px; border-radius: 6px; background: ${K.releve}; color: ${c ?? K.texte}; font-size: 11px; font-weight: 720; display: inline-flex; align-items: center; box-shadow: inset 0 0 0 1px ${K.bord}; white-space: nowrap">${t}</span>`;

function plancheDuDuo(E, Z) {
  const M = MANETTES;
  const c = TEINTES[2];
  const cadre = (z, teinte, m = 5) => D(`${abs(z[0] - m, z[1] - m, z[2] + 2 * m, z[3] + 2 * m)}; border-radius: 10px; box-shadow: inset 0 0 0 2px ${teinte}; pointer-events: none`);
  const pose = (n, x, y, teinte) => D(`position: absolute; left: ${f1(x - 11)}px; top: ${f1(y - 11)}px`, pastille(n, teinte));
  const apc = M.pas;
  const z = apc.zones;
  const grand = D(`position: relative; width: ${apc.w}px; height: ${apc.h}px; flex: none`, apc.html, cadre(z.pads, K.cyan), pose(1, z.pads[0] - 5, z.pads[1] - 5, K.cyan), cadre(z.bas, K.rouge, 4), pose(2, z.bas[0] - 5, z.bas[1] + z.bas[3] + 4, K.rouge), cadre([z.faders[0], z.faders[1], z.general[0] + z.general[2] - z.faders[0], z.faders[3]], K.ivoire), pose(3, z.faders[0] - 5, z.faders[1] + z.faders[3] + 5, K.ivoire));
  const mi = M.minilab;
  const zm = mi.zones;
  const mini = D(`position: relative; width: ${f1(mi.w)}px; height: ${f1(mi.h)}px; flex: none`, mi.html, cadre(zm.molettes, c), pose(4, zm.molettes[0] - 5, zm.molettes[1] - 3, c), cadre(zm.ecran, K.blanc), pose(5, zm.ecran[0] - 5, zm.ecran[1] - 3, K.blanc), cadre(zm.bandes, K.citron, 4), pose(6, zm.bandes[0], zm.bandes[1] + zm.bandes[3] + 2, K.citron), cadre(zm.clavier, K.cyan, 4), pose(7, zm.clavier[0] + 2, zm.clavier[1] + 2, K.cyan));
  const vue = (v, titre, touches, texte) => D('display: flex; gap: 14px; align-items: flex-start; flex: 1 1 0; min-width: 0', D(`width: ${v.w}px; height: ${v.zones.bas[1] + v.zones.bas[3] + 8}px; overflow: hidden; border-radius: 8px; flex: none`, v.html), D('min-width: 0; display: flex; flex-direction: column; gap: 6px; padding-top: 2px', T(titre, 15, 720, K.blanc), D('display: flex; gap: 4px; align-items: center', touches), T(texte, 12.5, 500, K.legende, 'white-space: normal; line-height: 17px')));
  const plus_ = T('+', 12, 700, K.discret);
  const carte = (touches, titre, texte) => D(`flex: 1 1 0; min-width: 0; border-radius: 13px; background: ${K.panneau}; padding: 11px 14px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px`, D('display: flex; gap: 5px; align-items: center', touches), T(titre, 13.5, 700, K.blanc), T(texte, 12, 500, K.legende, 'white-space: normal; line-height: 16px'));
  const dedans = D(`width: 100%; height: 100%; box-sizing: border-box; border-radius: 14px; background: ${K.facade}; padding: 20px 28px 20px; display: flex; flex-direction: column; justify-content: space-between`,
    D('display: flex; align-items: flex-end; justify-content: space-between', PILE(5, T('Touch a drum, it is under your ten fingers.', 30, 760, K.blanc, 'letter-spacing: -.025em; line-height: 36px'), T('The last pad you touched says which drum the knobs, the main knob and the keys work on.', 14.5, 500, K.legende)), D(`height: 36px; padding: 0 13px; border-radius: 11px; background: ${K.panneau}; display: flex; align-items: center; gap: 8px`, T('Last touched', 12, 560, K.legende), D(`width: 9px; height: 9px; border-radius: 50%; background: ${c}`), T('Hat', 14, 700, K.blanc), T(E.nomDe(2), 13, 500, K.legende))),
    D('display: flex; gap: 26px; align-items: flex-start', grand,
      D('width: 222px; flex: none; display: flex; flex-direction: column; gap: 14px; padding-top: 2px', legende(1, K.cyan, 'The pads: the eight lines', 'Eight drums, eight steps, as on screen.'), legende(2, K.rouge, 'Track 5 again: the kit', 'The bottom buttons become the eight drums: mute, solo. Once more: back out.'), legende(3, K.ivoire, 'The faders follow', 'One fader, one drum. The ninth: the kit.')),
      D('flex: 1 1 0; min-width: 0; display: flex; gap: 22px; align-items: flex-start', mini,
        D('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 13px; padding-top: 2px', legende(4, c, 'The eight knobs', 'This drum, from Tune to Space. Track 5: the whole kit.'), legende(5, K.blanc, 'The main knob', 'Its next sound. Press: keep it.'), legende(6, K.citron, 'The Mod strip', 'Energy. Middle: as written.'), legende(7, K.cyan, 'The keys', 'The drums, or the note of a held hit.')))),
    D(`display: flex; gap: 22px; border-radius: 13px`, vue(M.jeu, 'Play', touche('NOTE', K.vert), 'A row is a drum. Left half: soft to hard. Right half, held: rolls, 1/16 to 1/64.'), vue(M.kits, 'Pick', touche('Shift') + plus_ + touche('NOTE', K.vert), 'A row is a kit, a column a drum. One pad, one sound, while it plays.'), vue(M.live, 'Live', touche('Track 5', K.rouge) + T('in Live', 12, 560, K.legende), 'A row is a scene, a column a drum. The bottom buttons mute.')),
    D('display: flex; gap: 12px', carte(touche('a pad', K.cyan) + plus_ + touche('a knob', c), 'Only this hit', 'Its decay, its drive: the others keep theirs.'), carte(touche('a pad', K.cyan) + plus_ + touche('a key', K.cyan), 'Its note', 'A tom riff, a kick that follows the bass.'), carte(touche('MUTE', K.vert) + plus_ + touche('a pad', K.cyan), 'Mute its drum', 'Any pad of its line, as today.'), carte(touche('pads A', K.rouge) + touche('pads B', K.vert) + touche('4 faders', K.citron), 'Nothing else moves', 'Effects, scenes, filter, echo, reverb, distortion.')));
  return D(`position: relative; width: ${Z.w}px; height: ${Z.h}px; overflow: hidden; background: ${K.ecran}; color: ${K.texte}; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased`, barre(E, Z), D(abs(16, 66, Z.w - 32, Z.h - 82), dedans));
}
