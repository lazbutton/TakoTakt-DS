// TakoTakt Atelier, la batterie repensée : le Live des fûts, le mixage du kit, un son posé sur une ligne.

// --- Live : huit scènes par huit fûts, l'énergie de chacune -------------------------------------------------------------

const SCENES = [
  { nom: 'Intro', mesures: 8, futs: [0, 0, 1, 0, 0, 0, 1, 0], energie: 36 },
  { nom: 'Build', mesures: 8, futs: [1, 0, 1, 1, 0, 0, 1, 0], energie: 50 },
  { nom: 'Drop', mesures: 16, futs: [1, 1, 1, 1, 1, 1, 1, 0], energie: 50 },
  { nom: 'Break', mesures: 8, futs: [0, 1, 0, 0, 1, 1, 1, 0], energie: 42 },
  { nom: 'Drop 2', mesures: 16, futs: [1, 1, 1, 1, 1, 1, 1, 1], energie: 78 },
  { nom: 'Outro', mesures: 8, futs: [1, 0, 1, 0, 0, 0, 0, 0], energie: 22 },
];
E.doc.scenes = SCENES.map((s) => ({ ...s, futs: [...s.futs] }));

const energieDite = (e) => (e === 50 ? 'as written' : e < 50 ? `−${50 - e}` : `+${e - 50}`);

function lesScenes(E, Z) {
  const { doc, vue } = E;
  const ws = Z.grand ? 320 : 214;
  const we = Z.grand ? 260 : 132;
  const cw = (Z.iw - ws - we - 32 - 7 * 6) / 8;
  const y0 = Z.yl + 34;
  const rh = (Z.ih - y0 - 7 * 7) / 8;
  let b = '';
  FUTS.forEach((n, f) => {
    b += DA(`${abs(f * (cw + 6), Z.yl - 2, cw, 30)}; display: flex; align-items: center; justify-content: center; gap: 6px`, null, D(`width: 8px; height: 8px; border-radius: 50%; background: ${TEINTES[f]}`), T(n, 13, 680, K.texte));
  });
  const xe = 8 * (cw + 6) + 10;
  const xs = xe + we + 16;
  b += D(`${abs(xe, Z.yl - 2, we, 30)}; display: flex; align-items: center`, CAP('Energy')) + D(`${abs(xs, Z.yl - 2, ws, 30)}; display: flex; align-items: center; justify-content: space-between`, CAP('Scenes'), T(`${doc.scenes.length} of 8`, 11, 520, K.legende));
  for (let s = 0; s < 8; s++) {
    const x = doc.scenes[s];
    const y = y0 + s * (rh + 7);
    if (!x) {
      for (let f = 0; f < 8; f++) b += D(`${abs(f * (cw + 6), y, cw, rh)}; border-radius: 9px; background: ${mel(K.facade, K.ecran, 0.4)}`);
      b += D(`${abs(xs, y, ws, rh)}; border-radius: 11px; box-sizing: border-box; box-shadow: inset 0 0 0 1px ${K.filet}; display: flex; align-items: center; gap: 10px; padding: 0 16px; color: ${K.discret}`, icone('plus', 'currentColor', 13), T('Scene', 13, 560, K.discret));
      continue;
    }
    const ici = vue.scene === s;
    const attend = vue.scene_demandee === s;
    x.futs.forEach((la, f) => {
      const c = TEINTES[f];
      const vit = ici ? 1 : 0.55;
      const fond = mel(K.ecran, c, vit);
      b += B(`${abs(f * (cw + 6), y, cw, rh)}; border-radius: 9px; overflow: hidden; ${la ? `background: ${fond}; box-shadow: inset 0 1px 0 ${mel(fond, K.blanc, 0.3)}, inset 0 -2px 0 ${mel(fond, K.nuit, 0.22)}` : `background: ${K.ecran}; box-shadow: inset 0 0 0 1px ${K.filet}`}`, { g: 'case_scene', v: s, f, tenu: !!la, nom: `${FUTS[f]} in ${x.nom}`, aide: 'case_scene' },
        la && ici ? `<span data-pad="${f}" style="position: absolute; inset: 0; background: ${K.blanc}; opacity: 0; pointer-events: none"></span>` : '');
    });
    b += D(`${abs(xe, y, we, rh)}; display: flex; flex-direction: column; justify-content: center; gap: 1px`,
      glissiere(x.energie / 100, x.energie === 50 ? K.discret : K.citron, we, { centre: 0.5, a: { g: 'energie_scene', v: s, nom: `Energy of ${x.nom}`, aide: 'energie' } }), T(energieDite(x.energie), 11, 560, ici ? K.second : K.legende));
    b += B(`${abs(xs, y, ws, rh)}; border-radius: 11px; box-sizing: border-box; padding: 0 14px 0 10px; display: flex; align-items: center; gap: 10px; background: ${ici ? mel(K.panneau, K.vert, 0.3) : attend ? mel(K.panneau, K.citron, 0.24) : K.panneau}; box-shadow: inset 0 0 0 ${ici || attend ? 1.5 : 0}px ${ici ? K.vert : K.citron}`, { g: 'scene', v: s, nom: `Launch ${x.nom}`, aide: 'scene' },
      D(`width: 24px; height: 24px; border-radius: 50%; background: ${ici ? K.vert : K.releve}; color: ${ici ? K.encre : K.second}; display: flex; align-items: center; justify-content: center; flex: none`, icone('lecture', 'currentColor', 11)),
      T(String(s + 1), 12, 620, K.legende), T(x.nom, 14, 690, K.blanc), RESSORT, T(`${x.mesures} bars`, 12, 520, K.legende));
  }
  return D(abs(0, 0, Z.iw, Z.ih),
    D(`${abs(0, 0, Z.iw, Z.tete)}; display: flex; align-items: center; gap: 10px`, bouton('Tracks', { ic: 'gauche', h: 30, taille: 12, a: { g: 'vers_pistes', aide: 'vers_pistes' } }),
      D(`width: 32px; height: 32px; border-radius: 10px; background: ${K.cyan}; display: flex; align-items: center; justify-content: center; flex: none; margin-left: 4px`, icone('grille', K.encre, 17, 1.8)), T('Drums', 21, 730, K.blanc, 'letter-spacing: -.015em'),
      T('who plays in each scene, and how hard', 13, 520, K.legende)), b);
}

function panneauDuLive(E, Z) {
  const { doc, vue } = E;
  const w = Z.DW - 28;
  const s = doc.scenes[vue.scene];
  const suite = doc.scenes[(vue.scene + 1) % doc.scenes.length];
  const h1 = 170;
  const moment = D(`width: ${Z.DW}px; height: ${h1}px; border-radius: 14px; background: ${K.facade}; box-sizing: border-box; padding: 14px 16px; display: flex; flex-direction: column; gap: 9px`,
    CAP('Now'), D('display: flex; align-items: baseline; justify-content: space-between', T(s.nom, 27, 760, K.blanc, 'letter-spacing: -.02em; line-height: 30px'), T(vue.joue ? `bar ${vue.mesure_scene ?? 5} of ${s.mesures}` : 'stopped', 13, 560, K.second)),
    D(`position: relative; height: 5px; border-radius: 3px; background: ${K.releve}; overflow: hidden`, D(`position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; background: ${K.vert}; width: ${vue.joue ? f1(((vue.mesure_scene ?? 5) / s.mesures) * 100) : 0}%`)),
    RESSORT, D('display: flex; align-items: center; gap: 8px', CAP('Next'), RESSORT, T(suite.nom, 14, 690, K.citron), T(`${suite.mesures} bars`, 12, 520, K.legende)));
  const h2 = Z.son.h - h1 - 12;
  const e = doc.energie;
  const hf = Math.max(110, Math.min(h2 - (Z.grand ? 300 : 262), 260));
  // Le fader d'énergie : son milieu est ce qui est écrit.
  const y = 10 + (hf - 20) * (1 - e / 100);
  let fd = rec(33, 8, 5, hf - 16, K.ecran, 2.5) + ligne(12, hf / 2, 26, hf / 2, K.discret, 1.5) + ligne(45, hf / 2, 59, hf / 2, K.discret, 1.5);
  for (const q of [0.25, 0.75]) fd += ligne(18, hf * q, 26, hf * q, K.creux) + ligne(45, hf * q, 53, hf * q, K.creux);
  fd += rec(33, Math.min(y, hf / 2), 5, Math.abs(y - hf / 2), K.citron, 2) + rec(17, y - 10, 37, 20, K.ivoire, 5) + ligne(23, y, 48, y, K.ivoire_ombre, 2);
  const m = doc.macros;
  const quatre = ['tune', 'drive', 'decay', 'space'];
  const kw = (w - 84) / 4;
  const kits = D('display: flex', ...quatre.map((id) => molette(NOMS_HUIT[id], id === 'tune' ? `${m.tune > 0 ? '+' : ''}${nb(m.tune)}` : id === 'decay' ? `×${nb(Math.pow(2, m.decay), 1)}` : `${m[id] > 0 ? '+' : ''}${nb(m[id])}`, id === 'tune' ? 0.5 + m.tune / 24 : id === 'decay' ? 0.5 + m.decay / 4 : m[id] / 100, K.cyan, { t: 44, w: kw, centre: id === 'tune' || id === 'decay', a: { g: 'macro', m: id, aide: `m_${id}` } })));
  const pads = FUTS.map((n, f) => {
    const la = !E.tait(f);
    const c = TEINTES[f];
    const tenu = vue.roulent?.includes(f);
    return DA(`position: relative; height: ${Z.grand ? 74 : 50}px; border-radius: 10px; overflow: hidden; cursor: pointer; touch-action: none; background: ${tenu ? c : mel(K.panneau, c, la ? 0.4 : 0.14)}; box-shadow: inset 0 1px 0 ${mel(K.panneau, c, 0.6)}; display: flex; align-items: center; justify-content: center`, { g: 'rouler', f, nom: `Roll ${n}`, aide: 'rouler' },
      `<span data-pad="${f}" style="position: absolute; inset: 0; background: ${K.blanc}; opacity: 0; pointer-events: none"></span>`, D('position: relative; display: flex; flex-direction: column; align-items: center; line-height: 1.2', T(n, 12.5, 700, tenu ? K.encre : la ? mel(c, K.blanc, 0.6) : K.discret), tenu ? T(vue.cadence ?? '1/16', 10.5, 680, K.encre) : ''));
  });
  const live = D(`width: ${Z.DW}px; height: ${h2}px; border-radius: 14px; background: ${K.facade}; box-sizing: border-box; padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 12px`,
    D('display: flex; align-items: center; justify-content: space-between; height: 28px; flex: none', CAP('Live'), segments(['Song', 'Drums'], 1, { c: K.cyan, h: 28, taille: 12 })),
    D('display: flex; gap: 12px; flex: none',
      D('width: 72px; display: flex; flex-direction: column; align-items: center; gap: 2px; flex: none', DA('cursor: ns-resize; touch-action: none', { g: 'energie_live', nom: 'Energy', aide: 'energie' }, svg(72, hf, fd)), T('Energy', 12, 660), T(energieDite(e), 11, 560, e === 50 ? K.legende : K.citron)),
      D('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: space-between', B(`height: ${hf - 66}px; width: 100%; border-radius: 12px; touch-action: none; background: ${vue.relance ? K.citron : mel(K.panneau, K.citron, 0.24)}; color: ${vue.relance ? K.encre : mel(K.citron, K.blanc, 0.35)}; box-shadow: inset 0 1px 0 ${mel(K.panneau, K.citron, 0.5)}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px`, { g: 'relance', aide: 'relance' }, `<span style="font-size: 19px; font-weight: 760">Fill</span>`, `<span style="font-size: 11px; font-weight: 580; opacity: .8">hold, it lands on the one</span>`), kits)),
    RESSORT,
    D('display: flex; align-items: baseline; gap: 8px; flex: none', T('Roll', 13, 680), T('hold a drum, slide right for faster', 11.5, 520, K.legende)),
    D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; flex: none', ...pads));
  return D('display: flex; flex-direction: column; gap: 12px', moment, live);
}

// --- Les tranches : les pistes, ou les huit fûts du kit --------------------------------------------------------------------

const petite = (nom, val, v, c, centre = false, w = 40, a = {}) =>
  D(`width: ${w}px; display: flex; flex-direction: column; align-items: center; gap: 2px; flex: none`, DA('cursor: ns-resize', a, couronne(v, c, 34, { centre, n: 13 })), T(nom, 10.5, 600, K.second, 'line-height: 13px'), T(val, 10.5, 540, K.legende, 'line-height: 12px'));

function trancheHTML(p, w, h) {
  const large = w > 170;
  const hd = large ? 104 : 56;
  const hf = h - (large ? 150 : 218) - (p.dessin ? hd + 10 : 0);
  const ronds = [petite('Echo', pc(p.echo), p.echo / 100, p.c, false, large ? 56 : 48), petite('Reverb', pc(p.rev), p.rev / 100, p.c, false, large ? 56 : 48)];
  const pano = petite('Pan', p.pano === 0 ? 'C' : `${p.pano < 0 ? 'L' : 'R'} ${Math.abs(p.pano)}`, 0.5 + p.pano / 200, p.c, true, large ? 56 : 48);
  const course = D('display: flex; justify-content: center; align-items: center; gap: 8px', DA(`touch-action: none${p.gF ? '; cursor: ns-resize' : ''}`, p.gF, fader(p.vol, p.c, large ? h - 100 - (p.dessin ? hd + 10 : 0) : hf, 40, { muet: p.muet })), niveaux(large ? h - 116 - (p.dessin ? hd + 10 : 0) : hf - 14, p.muet ? 0 : p.niv));
  return D(`position: relative; width: ${w}px; height: ${h}px; border-radius: 12px; box-sizing: border-box; padding: 12px 11px; background: ${p.ici ? K.releve : K.panneau}; ${p.ici ? `box-shadow: inset 0 0 0 1px ${K.bord}` : ''}; display: flex; flex-direction: column; gap: 10px; flex: none`,
    p.ici ? D(`position: absolute; left: 12px; right: 12px; top: 0; height: 3px; border-radius: 0 0 3px 3px; background: ${p.c}`) : '',
    D('display: flex; align-items: center; gap: 7px; height: 20px', p.no ? numero(p.no, p.muet ? K.eteint : p.c) : '', T(p.nom, 14, 700, p.muet ? K.discret : K.blanc), RESSORT, large ? D('display: flex; gap: 4px', boutonMS('M', p.muet, K.rouge, { nom: `Mute ${p.nom}`, ...p.gM }), boutonMS('S', !!p.seul, K.citron, { nom: `Solo ${p.nom}`, ...p.gS })) : ''),
    p.dessin ? D(`height: ${hd}px; border-radius: 8px; background: ${K.ecran}; display: flex; align-items: center; justify-content: center; flex: none; overflow: hidden`, p.dessin(w - 22, hd)) : '',
    large ? D('flex: 1 1 0; display: flex; justify-content: space-between; min-height: 0', D('display: flex; flex-direction: column; justify-content: flex-end; gap: 12px', ...ronds, pano), course)
      : PILE(8, D('display: flex; justify-content: space-between', ...ronds), D('display: flex; justify-content: center', pano), course),
    D('display: flex; align-items: center; gap: 4px; height: 20px', large ? T(p.son ?? '', 11.5, 540, K.legende) : boutonMS('M', p.muet, K.rouge, { nom: `Mute ${p.nom}`, ...p.gM }) + boutonMS('S', !!p.seul, K.citron, { nom: `Solo ${p.nom}`, ...p.gS }), RESSORT, T(db(p.vol), 11, 600, K.legende)));
}
/** Une tranche étroite : un retour, le bus du kit, le général. */
const trancheEtroite = (nom, vol, niv, w, h, plus = '') =>
  D(`width: ${w}px; height: ${h}px; border-radius: 12px; box-sizing: border-box; padding: 12px 10px; background: ${K.panneau}; display: flex; flex-direction: column; gap: 10px; flex: none`, D('height: 20px; display: flex; align-items: center', T(nom, 14, 700)), plus, RESSORT,
    D('display: flex; justify-content: center; align-items: center; gap: 6px', fader(vol, K.ivoire, h - 86 - (plus ? 190 : 0), 36), niveaux(h - 102 - (plus ? 190 : 0), niv), niveaux(h - 102 - (plus ? 190 : 0), niv * 0.95)), D('height: 20px; display: flex; align-items: center; justify-content: flex-end', T(db(vol), 11, 600, K.legende)));

const futsEnTranches = (E) =>
  FUTS.map((nom, f) => {
    const d = E.doc.futs[f];
    return { nom, son: E.nomDe(f), no: String(f + 1), c: TEINTES[f], vol: d.niveau, niv: E.vue.joue ? [0.78, 0.4, 0.5, 0.56, 0.18, 0.44, 0.34, 0.1][f] : 0, echo: [0, 0, 0, 12, 0, 18, 24, 0][f], rev: d.off.space, pano: d.pano, muet: E.tait(f), seul: d.seul, gM: { g: 'muet', f, aide: 'muet' }, gS: { g: 'seul', f, aide: 'seul' }, gF: { g: 'fader', f, nom: `${nom} level`, aide: 'niveau' }, ici: E.vue.fut === f, dessin: (w, h) => petiteForme(E.sonNu(f), w - 16, h - 12, E.tait(f) ? K.eteint : TEINTES[f]) };
  });

function contenuDesTranches(E, w, h, larges) {
  const kit = E.vue.bande !== 'pistes';
  const [wr, wg] = larges ? [150, 150] : [92, 104];
  const wt = (w - 9 * CG - wr - wg) / 8;
  const l = kit ? futsEnTranches(E) : PISTES.map((p, k) => ({ ...p, nom: p.nom, no: String(k + 1), gM: k === 1 ? { g: 'basse', aide: 'basse' } : null, muet: k === 1 && E.doc.basse.muet, ici: k === 4, niv: E.vue.joue && (k === 4 || (k === 1 && !E.doc.basse.muet)) ? p.niv : 0, dessin: (dw, dh) => svg(dw - 12, dh - 12, motifDePiste(E, k, dw - 12, dh - 12)) }));
  let b = l.map((p) => trancheHTML(p, wt, h)).join('');
  for (let k = l.length; k < 8; k++) b += D(`width: ${wt}px; height: ${h}px; border-radius: 12px; box-sizing: border-box; border: 1.5px dashed ${K.creux}; flex: none; display: flex; flex-direction: column; gap: 6px; align-items: center; justify-content: center; color: ${K.discret}`, icone('plus', 'currentColor', 17), T(`Track ${k + 1}`, 12, 600, K.discret));
  const colle = E.doc.colle ?? 20;
  b += kit
    ? trancheEtroite('Kit', -1, E.vue.joue ? 0.76 : 0, wr, h, D('display: flex; flex-direction: column; align-items: center; gap: 12px', molette('Glue', pc(colle), colle / 100, K.cyan, { t: 48, w: 70, a: { g: 'macro_kit', m: 'colle' } }), molette('Drive', nb(E.doc.macros.drive), E.doc.macros.drive / 100, K.cyan, { t: 48, w: 70, a: { g: 'macro', m: 'drive' } })))
    : trancheEtroite('Reverb', 0, E.vue.joue ? 0.3 : 0, wr, h);
  b += trancheEtroite('Master', 0, E.vue.joue ? 0.8 : 0, wg, h);
  return D(`display: flex; gap: ${CG}px`, b);
}
function bandeEnTranches(E, Z) {
  const kit = E.vue.bande !== 'pistes';
  return D(`width: ${Z.pistes.w}px; height: ${Z.pistes.h}px; box-sizing: border-box; border-radius: 14px; background: ${K.facade}; padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px`,
    D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none', segments(['Tracks', 'Drums'], kit ? 1 : 0, { c: kit ? K.cyan : null, h: 28, taille: 12, g: 'bande', valeurs: ['pistes', 'futs'] }), T(kit ? `the eight drums of ${E.nomDuKit}` : '5 of 8', 11.5, 500, K.legende), RESSORT, sceneDeLaBande(), bouton('Close', { ic: 'bas', c: K.blanc, h: 26, taille: 11 })),
    contenuDesTranches(E, Z.pistes.w - 28, Z.pistes.h - 62, Z.grand));
}
/** Le tiroir du mixage, déplié par-dessus la grille, sur les huit fûts. */
function tiroirDuMixage(E, Z) {
  const h = Math.min(574, Z.h - 82);
  return DA(`position: absolute; left: 0; right: 0; top: 52px; bottom: 0; background: rgba(5, 5, 9, .55)`, { g: 'mixage' }) +
    D(`position: absolute; left: 16px; right: 16px; bottom: 16px; height: ${h}px; border-radius: 14px; background: ${K.facade}; box-sizing: border-box; padding: 12px 14px 14px; box-shadow: 0 -24px 60px rgba(5, 5, 9, .7), inset 0 0 0 1px ${K.bord}; display: flex; flex-direction: column; gap: 10px`,
      D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none', segments(['Tracks', 'Drums'], E.vue.bande === 'pistes' ? 0 : 1, { c: E.vue.bande === 'pistes' ? null : K.cyan, h: 28, taille: 12, g: 'bande', valeurs: ['pistes', 'futs'] }), T(E.vue.bande === 'pistes' ? '5 of 8' : `the eight drums of ${E.nomDuKit}`, 11.5, 500, K.legende), RESSORT, sceneDeLaBande(), bouton('Close', { ic: 'bas', c: K.blanc, h: 26, taille: 11, a: { g: 'mixage' } })),
      contenuDesTranches(E, Z.w - 32 - 28, h - 62, false));
}

// --- Un son posé sur une ligne ---------------------------------------------------------------------------------------------

/** À la place de la carte, quand le fût joue un sample : son onde, son début et sa fin. */
function ondeDuFichier(E, Z, f, w, h) {
  const x = FICHIERS.get(E.doc.futs[f].parts[0][0]);
  const c = TEINTES[f];
  if (!x) return D(`height: ${h}px`);
  const n = x.g.length;
  let haut = [];
  let bas = [];
  const crete = x.g.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-6);
  for (let q = 0; q < w - 16; q++) {
    let [m, M] = [1, -1];
    for (let i = Math.floor((q * n) / (w - 16)); i < ((q + 1) * n) / (w - 16) && i < n; i++) {
      m = Math.min(m, x.g[i]);
      M = Math.max(M, x.g[i]);
    }
    haut.push(`${q + 8} ${f1(h / 2 - (M / crete) * (h / 2 - 16))}`);
    bas.push(`${q + 8} ${f1(h / 2 - (m / crete) * (h / 2 - 16))}`);
  }
  const [xa, xb] = [8 + x.debut * (w - 16), 8 + x.fin * (w - 16)];
  const b = `<path d="M${haut.join('L')}L${bas.reverse().join('L')}Z" fill="${c}" stroke="${c}" stroke-width=".8"></path>` + rec(0, 0, xa, h, K.ecran, 0, 0.72) + rec(xb, 0, w - xb, h, K.ecran, 0, 0.72);
  const borne_ = (px, m, nom) => DA(`position: absolute; left: ${f1(px - 8)}px; top: 0; width: 16px; height: ${h}px; cursor: ew-resize; touch-action: none`, { g: 'borne', m, nom, aide: 'borne' }, D(`position: absolute; left: 7px; top: 0; width: 2px; height: 100%; background: ${K.ivoire}`), D(`position: absolute; left: 3px; top: ${h / 2 - 11}px; width: 10px; height: 22px; border-radius: 4px; background: ${K.ivoire}`));
  return D(`position: relative; width: ${w}px; height: ${h}px; border-radius: 12px; background: ${K.ecran}; box-shadow: inset 0 0 0 1px ${K.filet}; flex: none; overflow: hidden`, svg(w, h, b), borne_(xa, 'debut', 'Start'), borne_(xb, 'fin', 'End'), `<span style="position: absolute; right: 12px; top: 6px; font-size: 10px; font-weight: 640; color: ${K.discret}">${Math.round((1000 * n * (x.fin - x.debut)) / x.fs)} ms</span>`);
}

// --- Les gestes de plus ------------------------------------------------------------------------------------------------------

/** En Live : une scène demandée part au premier temps de la mesure, avec ses fûts et son énergie. */
function poserLaScene(s) {
  const x = E.doc.scenes[s];
  E.vue.scene = s;
  E.vue.scene_demandee = null;
  E.vue.mesure_scene = 1;
  x.futs.forEach((la, f) => (E.doc.futs[f].muet = !la));
  E.doc.energie = x.energie;
}
function surLePas(pas) {
  if (pas % 16 !== 0) return;
  if (E.vue.scene_demandee !== null && E.vue.scene_demandee !== undefined) poserLaScene(E.vue.scene_demandee);
  else E.vue.mesure_scene = ((E.vue.mesure_scene ?? 0) % E.doc.scenes[E.vue.scene].mesures) + 1;
  salir();
}
function gestesDePlus() {
  const mener = (ecrire) => ({ debut(i) { this.bouge(i); }, bouge(i) { ecrire(i); salir(); } });
  Object.assign(GESTES, {
    scene: clic((i) => {
      if (E.vue.joue) E.vue.scene_demandee = E.vue.scene_demandee === +i.d.v ? null : +i.d.v;
      else poserLaScene(+i.d.v);
    }),
    case_scene: clic((i) => {
      const [s, f] = [+i.d.v, +i.d.f];
      E.doc.scenes[s].futs[f] = E.doc.scenes[s].futs[f] ? 0 : 1;
      if (E.vue.scene === s) E.doc.futs[f].muet = !E.doc.scenes[s].futs[f];
    }),
    energie_scene: glisser((q, i) => {
      const e = Math.abs(q - 0.5) < 0.04 ? 50 : Math.round(q * 100);
      E.doc.scenes[+i.d.v].energie = e;
      if (E.vue.scene === +i.d.v) E.doc.energie = e;
    }, () => {}),
    energie_live: mener((i) => {
      const q = borne(1 - (i.y - i.r.y - 10) / (i.r.h - 20));
      E.doc.energie = Math.abs(q - 0.5) < 0.04 ? 50 : Math.round(q * 100);
    }),
    rouler: {
      debut(i) {
        const f = +i.d.f;
        i.f = f;
        E.doc.futs[f].muet = E.doc.futs[f].muet && false;
        E.vue.roulent = [...(E.vue.roulent ?? []), f];
        Son.jouer(f, 0.9);
        Son.roulis.set(f, { n: 1, v: 0.85, depuis: Son.ctx?.currentTime ?? 0 });
      },
      bouge(i) {
        const r = Son.roulis.get(i.f);
        if (r) r.n = [1, 2, 3, 4][Math.round(borne((i.x - i.x0) / 90) * 3)];
        E.vue.cadence = ['1/16', '1/32', '1/48', '1/64'][(r?.n ?? 1) - 1];
        salir();
      },
      fin(i) {
        Son.roulis.delete(i.f);
        E.vue.cadence = '1/16';
        E.vue.roulent = E.vue.roulent.filter((f) => f !== i.f);
        E.doc.futs[i.f].muet = !E.doc.scenes[E.vue.scene].futs[i.f];
      },
    },
    bande: clic((i) => (E.vue.bande = i.d.v)),
    vers_pistes: clic(() => dire('Back to the eight tracks: the Live you already know')),
    macro_kit: {
      debut(i) {
        retenir();
        i.v = E.doc.colle ?? 20;
      },
      bouge(i) {
        E.doc.colle = borne(Math.round(i.v + (i.y0 - i.y) * 0.6), 0, 100);
        salir();
      },
    },
    borne: {
      debut(i) {
        i.surface = rectDe(i.el.parentElement);
      },
      bouge(i) {
        const x = FICHIERS.get(fut().parts[0][0]);
        const q = borne((i.x - i.surface.x - 8) / (i.surface.w - 16));
        if (i.d.m === 'debut') x.debut = Math.min(q, x.fin - 0.02);
        else x.fin = Math.max(q, x.debut + 0.02);
        // Le même nom, d'autres bornes : les rendus d'avant ne valent plus.
        const neuf = `${x.nom}`;
        FICHIERS.set(`${neuf}·${x.debut.toFixed(3)}·${x.fin.toFixed(3)}`, { ...x });
        fut().parts = [[`${neuf}·${x.debut.toFixed(3)}·${x.fin.toFixed(3)}`, 1]];
        entendre();
        salir();
      },
    },
  });
  Object.assign(AIDES, { scene: 'Starts on the next bar.', case_scene: 'This drum plays in this scene, or not.', rouler: 'Hold: it rolls in time. Slide right: 1/32, triplets, 1/64.', vers_pistes: 'Back to the eight tracks.', mixage: 'The mixer, over the grid.', borne: 'Where the sample starts, where it ends.', colle: 'Presses the eight drums together.' });
}
