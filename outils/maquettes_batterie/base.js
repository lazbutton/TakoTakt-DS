// TakoTakt Atelier, la batterie repensée : les teintes, les icônes et les éléments de la maquette.
//
// Les teintes et les éléments sont ceux de l'app (outils/maquettes_grille_base.py, mac/app/src/interface/) : le pad, la
// molette à couronne, la glissière, les boutons. Chaque fonction rend du HTML aux styles écrits sur place : la même
// chaîne sert à la maquette jouable et aux planches de la toile.

const K = {
  nuit: '#050509', ecran: '#0A0A11', facade: '#12121A', panneau: '#1A1A24', releve: '#252531', survol: '#30303E',
  filet: '#2B2B38', bord: '#363645', creux: '#3D3D4C', eteint: '#56566A', discret: '#8E8EA6', legende: '#A9A9BC',
  second: '#C6C6D4', texte: '#ECECF4', blanc: '#FCFCFF', ivoire: '#ECECF3', ivoire_ombre: '#BCBCCB',
  rose: '#F773AD', bleu: '#7BA5F7', vert: '#4AC68C', violet: '#C694EF', cyan: '#52CED6', ambre: '#F5A45A',
  citron: '#EFE75A', rouge: '#F75A52', menthe: '#5AE7B5', lilas: '#AD7BFF', encre: '#1B0A12',
};

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const f1 = (x) => {
  const s = (Math.round(x * 100) / 100).toString();
  return s === '-0' ? '0' : s;
};
const hexa = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** De la teinte a vers b, t de 0 à 1. */
const mel = (a, b, t) => {
  const [x, y] = [hexa(a), hexa(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};
const voileDe = (c, o) => `rgba(${hexa(c).join(', ')}, ${o})`;

// Les trois registres d'un kit, dans la teinte de la batterie : le grave tire vers le bleu, l'aigu vers le blanc.
const GRAVE = mel(K.cyan, K.bleu, 0.45);
const MEDIUM = K.cyan;
const AIGU = '#A5EBEF';
const FUTS = ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride'];
const TEINTES = [GRAVE, MEDIUM, AIGU, AIGU, MEDIUM, GRAVE, MEDIUM, AIGU];

// --- Le balisage ---------------------------------------------------------------------------------------------

/** Les attributs : « g » et ce qui suit sont des data-…, « nom » l'étiquette, « tenu » un bouton enfoncé. */
function attributs(a) {
  if (!a) return '';
  let s = '';
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null) continue;
    if (k === 'nom') s += ` aria-label="${esc(v)}"`;
    else if (k === 'tenu') s += ` aria-pressed="${v ? 'true' : 'false'}"`;
    else if (k === 'id') s += ` id="${esc(v)}"`;
    else if (k === 'inerte') s += ' tabindex="-1"';
    else s += ` data-${k}="${esc(v)}"`;
  }
  return s;
}
const D = (style, ...d) => `<div style="${style}">${d.join('')}</div>`;
const DA = (style, a, ...d) => `<div${attributs(a)} style="${style}">${d.join('')}</div>`;
const B = (style, a, ...d) => `<button type="button"${attributs(a)} style="${style}">${d.join('')}</button>`;
const T = (t, taille = 13, g = 500, c = K.texte, plus = '') =>
  `<span style="font-size: ${taille}px; font-weight: ${g}; color: ${c}; white-space: nowrap${plus ? `; ${plus}` : ''}">${t}</span>`;
const CAP = (t, c = K.legende, taille = 11) => T(t, taille, 650, c, 'letter-spacing: .08em; text-transform: uppercase');
const RANG = (ecart, ...d) => D(`display: flex; align-items: center; gap: ${ecart}px`, ...d);
const PILE = (ecart, ...d) => D(`display: flex; flex-direction: column; gap: ${ecart}px`, ...d);
const RESSORT = '<span style="flex: 1 1 0; min-width: 0"></span>';
const FILET = D(`height: 1px; background: ${K.filet}; flex: none`);
const abs = (x, y, w, h) => `position: absolute; left: ${f1(x)}px; top: ${f1(y)}px; width: ${f1(w)}px; height: ${f1(h)}px`;

// --- Le dessin -------------------------------------------------------------------------------------------------

const svg = (w, h, dedans, style = '', titre = null) =>
  `<svg width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}" ${titre ? `role="img" aria-label="${esc(titre)}"` : 'aria-hidden="true"'} style="display: block; flex: none${style ? `; ${style}` : ''}">${dedans}</svg>`;
const rec = (x, y, w, h, c, r = 0, o = null) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${c}"${r ? ` rx="${f1(r)}"` : ''}${o === null ? '' : ` fill-opacity="${o}"`}></rect>`;
const rond = (x, y, r, c, contour = null, e = 1.5, o = null) =>
  `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}"${contour ? ` stroke="${contour}" stroke-width="${e}"` : ''}${o === null ? '' : ` fill-opacity="${o}"`}></circle>`;
const ligne = (x1, y1, x2, y2, c, e = 1, plus = '') =>
  `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${e}" stroke-linecap="round"${plus ? ` ${plus}` : ''}></line>`;
const mot = (x, y, t, c, taille = 11, g = 550, ancre = 'start') =>
  `<text x="${f1(x)}" y="${f1(y)}" fill="${c}" font-size="${taille}" font-weight="${g}"${ancre === 'start' ? '' : ` text-anchor="${ancre}"`}>${esc(t)}</text>`;
const trait = (pts, c, e = 2, plus = '') =>
  `<path d="M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"${plus ? ` ${plus}` : ''}></path>`;

const ICONES = {
  lecture: '<path d="M4.5 2.6v10.8L13 8z" fill="currentColor" stroke="none"></path>',
  arret: '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none"></rect>',
  rec: '<circle cx="8" cy="8" r="4.5" fill="currentColor" stroke="none"></circle>',
  gauche: '<path d="M10 3.5 5.5 8l4.5 4.5"></path>',
  droite: '<path d="M6 3.5 10.5 8 6 12.5"></path>',
  bas: '<path d="M4 6.25 8 10.25l4-4"></path>',
  haut: '<path d="M4 9.75 8 5.75l4 4"></path>',
  plus: '<path d="M8 3.5v9M3.5 8h9"></path>',
  moins: '<path d="M3.5 8h9"></path>',
  croix: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"></path>',
  annuler: '<path d="M5.5 3 2.8 5.8l2.7 2.7M3 5.8h6.2a3.6 3.6 0 0 1 0 7.2H6.5"></path>',
  refaire: '<path d="M10.5 3l2.7 2.8-2.7 2.7M13 5.8H6.8a3.6 3.6 0 0 0 0 7.2h2.7"></path>',
  de: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"></rect><circle cx="5.7" cy="5.7" r="1" fill="currentColor" stroke="none"></circle><circle cx="10.3" cy="10.3" r="1" fill="currentColor" stroke="none"></circle><circle cx="10.3" cy="5.7" r="1" fill="currentColor" stroke="none"></circle><circle cx="5.7" cy="10.3" r="1" fill="currentColor" stroke="none"></circle>',
  sortir: '<path d="M8 9.500v-7M5 5.200 8 2.200l3 3M2.800 10.500v2.700h10.400v-2.700"></path>',
  entrer: '<path d="M8 2.500v7M5 6.800 8 9.800l3-3M2.800 10.500v2.700h10.400v-2.700"></path>',
  coupe: '<path d="M2.500 6.200v3.600h2.300L8 12.600V3.400L4.800 6.200z" fill="currentColor"></path><path d="M10.700 6l3.600 4M14.300 6l-3.600 4"></path>',
  coche: '<path d="M3.500 8.500l3 3 6-7"></path>',
  corbeille: '<path d="M3.500 4.500h9M6.500 4.500V3h3v1.500M4.700 4.500l.6 8.500h5.400l.6-8.500"></path>',
  copier: '<rect x="5.500" y="5.500" width="8" height="8" rx="1.600"></rect><path d="M10.500 5.500V3.800c0-.7-.6-1.300-1.300-1.300H3.800c-.7 0-1.300.6-1.300 1.300v5.400c0 .7.6 1.300 1.300 1.300h1.700"></path>',
  grille: '<rect x="2.500" y="2.500" width="4.600" height="4.600" rx="1.100"></rect><rect x="8.900" y="2.500" width="4.600" height="4.600" rx="1.100"></rect><rect x="2.500" y="8.900" width="4.600" height="4.600" rx="1.100"></rect><rect x="8.900" y="8.900" width="4.600" height="4.600" rx="1.100"></rect>',
  clavier: '<rect x="2" y="3.500" width="12" height="9" rx="1.500"></rect><path d="M6 3.500v9M10 3.500v9"></path>',
  reglages: '<path d="M3 4.500h10M3 11.500h10"></path><circle cx="6" cy="4.500" r="1.700" fill="currentColor"></circle><circle cx="10" cy="11.500" r="1.700" fill="currentColor"></circle>',
  epingle: '<path d="M8 9.800v4M5.300 2.500h5.400l-.8 3.700 1.900 2.200c.3.4 0 1-.5 1H4.700c-.5 0-.8-.6-.5-1l1.900-2.200z"></path>',
  ouvrir: '<path d="M9.500 2.800h3.700v3.700M13 3 9.200 6.800M6.500 13.200H2.800V9.500M3 13l3.800-3.800"></path>',
  fermer: '<path d="M13.200 6.500H9.500V2.800M9.700 6.300 13.200 2.800M2.800 9.500h3.700v3.700M6.300 9.700l-3.500 3.500"></path>',
  vague: '<path d="M1.800 8c1.300-4.500 2.900-4.500 4.200 0s2.900 4.500 4.200 0 2.700-4.500 4 0"></path>',
  carte: '<path d="M4 2.500h5.500L13 6v7.500H4z"></path><path d="M6.500 2.700v2.500M8.700 2.700v2.500"></path>',
  ciseaux: '<circle cx="4.300" cy="4.500" r="1.800"></circle><circle cx="4.300" cy="11.500" r="1.800"></circle><path d="M5.800 5.600 13 11.500M5.800 10.400 13 4.500"></path>',
  cadenas: '<rect x="3.500" y="7" width="9" height="6.500" rx="1.500" fill="currentColor"></rect><path d="M5.500 7V5.200a2.500 2.500 0 0 1 5 0V7"></path>',
};
const icone = (nom, c = 'currentColor', t = 16, e = 1.6) =>
  `<svg width="${t}" height="${t}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block; flex: none; color: ${c}">${ICONES[nom]}</svg>`;
const logo = (t = 20) => {
  let b = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) b += rec(c * 5, r * 5, 4, 4, r === 0 || c === 1 || c === 2 ? K.rose : K.creux, 1.1);
  return `<svg width="${t}" height="${t}" viewBox="0 0 19 19" role="img" aria-label="TakoTakt" style="display: block; flex: none">${b}</svg>`;
};

// --- Les éléments ----------------------------------------------------------------------------------------------

function bouton(t, { ic = null, c = null, plein = false, h = 32, taille = 13, plus = '', a = {}, off = false } = {}) {
  const fond = plein ? (c ?? K.rose) : K.releve;
  const encre = off ? K.eteint : plein ? K.encre : (c ?? K.texte);
  const pad = t ? '0 12px' : `0 ${Math.floor((h - 15) / 2)}px`;
  return B(
    `height: ${h}px; padding: ${pad}; border-radius: 9px; background: ${fond}; color: ${encre}; display: flex; align-items: center; justify-content: center; gap: 7px; flex: none; font-size: ${taille}px; font-weight: 620; white-space: nowrap${plein ? '' : `; box-shadow: inset 0 1px 0 ${K.bord}`}${plus ? `; ${plus}` : ''}`,
    a, ic ? icone(ic, 'currentColor', 15) : '', t,
  );
}
const nu = (ic, a, c = K.legende, t = 28, taille = 16, plus = '') =>
  B(`width: ${t}px; height: ${t}px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: ${c}; flex: none${plus ? `; ${plus}` : ''}`, a, icone(ic, 'currentColor', taille));

/** Un choix parmi quelques-uns, dans un rail. */
function segments(noms, i, { c = null, h = 30, taille = 12, large = null, g = null, fond = K.ecran, valeurs = null, serre = 10, plus = {} } = {}) {
  const b = noms
    .map((n, k) => {
      const ici = k === i;
      const s = ici ? `background: ${c ? mel(K.panneau, c, 0.34) : K.survol}; color: ${K.blanc}` : `color: ${K.legende}`;
      return B(
        `${large ? 'flex: 1 1 0; min-width: 0; ' : ''}height: ${h - 4}px; padding: 0 ${large ? 2 : serre}px; border-radius: 7px; font-size: ${taille}px; font-weight: 620; white-space: nowrap; display: flex; align-items: center; justify-content: center; gap: 5px; ${s}`,
        { g, v: valeurs ? valeurs[k] : k, tenu: ici, ...plus }, n,
      );
    })
    .join('');
  return D(`display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: ${fond}; box-sizing: border-box; ${large ? `width: ${large}px` : ''}; flex: none`, b);
}

const pastilles = (noms, i, c, h, g) =>
  D(`display: flex; padding: 2px; border-radius: ${h}px; flex: none; box-shadow: inset 0 0 0 1.5px ${K.creux}`,
    ...noms.map((n, k) =>
      B(`height: ${h - 4}px; padding: 0 12px; border-radius: ${h}px; font-size: 11px; font-weight: 720; letter-spacing: .05em; text-transform: uppercase; display: flex; align-items: center; ${k === i ? `background: ${c}; color: ${K.encre}` : `color: ${K.legende}`}`,
        { g, v: k, tenu: k === i }, n)));

const teintePad = (c, force = 1) => (force >= 1 ? c : mel(K.ecran, c, 0.28 + 0.72 * force));

/** Une molette et sa couronne de diodes. v de 0 à 1 ; centre : depuis le milieu ; mod : la valeur verrouillée, en citron. */
function couronne(v, c, t = 52, { centre = false, eteinte = false, mod = null, n = 15 } = {}) {
  const r = t / 2;
  const rr = r - 2.6;
  const rc = r - 8.5;
  let b = '';
  const ici = v * (n - 1);
  for (let k = 0; k < n; k++) {
    const a = ((135 + (270 * k) / (n - 1)) * Math.PI) / 180;
    const m = (n - 1) / 2;
    const on = centre ? (m <= k && k <= ici + 0.25) || (ici - 0.25 <= k && k <= m) : k <= ici + 0.25;
    let teinte = on ? (eteinte ? K.eteint : c) : K.creux;
    if (mod !== null && Math.abs(k - mod * (n - 1)) < 0.5) teinte = K.citron;
    b += rond(r + rr * Math.cos(a), r + rr * Math.sin(a), t >= 40 ? 1.7 : 1.35, teinte);
  }
  const w = mod ?? v;
  const a = ((135 + 270 * w) * Math.PI) / 180;
  b += rond(r, r, rc, K.releve, mod !== null ? K.citron : K.bord, 1.5);
  b += ligne(r + (rc - 7.5) * Math.cos(a), r + (rc - 7.5) * Math.sin(a), r + (rc - 2.5) * Math.cos(a), r + (rc - 2.5) * Math.sin(a), eteinte ? K.discret : mod !== null ? K.citron : K.blanc, 2);
  return svg(t, t, b);
}

/** Une molette, son nom et sa valeur. */
const molette = (nom, val, v, c, { t = 52, w = 71, centre = false, mod = null, no = null, a = {} } = {}) =>
  B(`position: relative; width: ${w}px; display: flex; flex-direction: column; align-items: center; gap: 3px; flex: none; cursor: ns-resize; touch-action: none`,
    { nom, ...a },
    no === null ? '' : `<span style="position: absolute; left: 0; top: -2px; font-size: 10px; font-weight: 650; color: ${K.discret}">${no}</span>`,
    couronne(v, c, t, { centre, mod }),
    T(nom, 11, 600, mod !== null ? K.citron : K.second, 'line-height: 13px'),
    T(val, 11, 550, K.legende, 'line-height: 13px'));

/** Une réglette : un rail, ce qui est rempli, la poignée. centre : d'où part ce qui est rempli. */
function glissiere(v, c, w, { h = 18, centre = null, a = {}, poignee = 12, creux = K.creux, rail = 4 } = {}) {
  const [p, q] = centre === null ? [0, v] : [Math.min(centre, v), Math.max(centre, v)];
  return DA(`position: relative; width: ${w}px; height: ${h}px; flex: none; cursor: ew-resize; touch-action: none`, a,
    D(`position: absolute; left: 0; right: 0; top: ${h / 2 - rail / 2}px; height: ${rail}px; border-radius: 2px; background: ${creux}`),
    centre === null ? '' : D(`position: absolute; left: calc(${f1(centre * 100)}% - .5px); top: ${h / 2 - 5}px; width: 1px; height: 10px; background: ${K.discret}`),
    D(`position: absolute; left: ${f1(p * 100)}%; width: ${f1((q - p) * 100)}%; top: ${h / 2 - rail / 2}px; height: ${rail}px; border-radius: 2px; background: ${c}`),
    D(`position: absolute; left: calc(${f1(v * 100)}% - ${poignee / 2}px); top: ${h / 2 - 7}px; width: ${poignee}px; height: 14px; border-radius: 4px; background: ${K.ivoire}; box-shadow: 0 1px 2px ${K.nuit}`));
}

const REPERES_DB = [[6, 0], [0, 0.17], [-6, 0.34], [-12, 0.5], [-24, 0.72], [-48, 0.93], [-90, 1]];
/** Où est un gain sur la course d'un fader, de 0 (en haut) à 1 ; et l'inverse. */
function placeDb(v) {
  for (let i = 0; i + 1 < REPERES_DB.length; i++) {
    const [[a, pa], [b, pb]] = [REPERES_DB[i], REPERES_DB[i + 1]];
    if (v >= b) return borne(pa + ((pb - pa) * (a - v)) / (a - b));
  }
  return 1;
}
function dbDe(p) {
  for (let i = 0; i + 1 < REPERES_DB.length; i++) {
    const [[a, pa], [b, pb]] = [REPERES_DB[i], REPERES_DB[i + 1]];
    if (p <= pb) return a + ((b - a) * (p - pa)) / (pb - pa);
  }
  return -90;
}
const nb = (x, d = 0) => x.toFixed(d).replace('-', '−');
const db = (v) => (v <= -89 ? '−∞' : nb(v, 1));
const pc = (x) => `${Math.round(x)} %`;

/** Un fader debout, sa poignée d'ivoire ; h : sa course. */
function fader(gain, c, h, w = 40, { muet = false } = {}) {
  const y = 8 + (h - 16) * placeDb(gain);
  let b = rec(w / 2 - 2, 6, 4, h - 12, K.ecran, 2) + rec(w / 2 - 2, y, 4, Math.max(h - 6 - y, 0), muet ? K.eteint : c, 2);
  for (const [, p] of REPERES_DB.slice(0, -1)) b += ligne(w / 2 - 12, 8 + (h - 16) * p, w / 2 - 7, 8 + (h - 16) * p, K.creux);
  b += rec(w / 2 - 13, y - 8, 26, 16, K.ivoire, 4) + ligne(w / 2 - 8, y, w / 2 + 8, y, K.ivoire_ombre, 2);
  return svg(w, h, b);
}
/** Une colonne de diodes ; « id » : ce que la lecture fait bouger. */
function niveaux(h, niveau, w = 5, n = Math.floor(h / 5)) {
  let b = '';
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const teinte = f > 0.93 ? K.rouge : f > 0.8 ? K.citron : K.vert;
    b += rec(0, h - (k + 1) * (h / n) + 1, w, h / n - 2, f <= niveau ? teinte : K.releve, 1);
  }
  return svg(w, h, b);
}

const boutonMS = (lettre, on, c, a, w = 23, h = 20) =>
  B(`width: ${w}px; height: ${h}px; border-radius: 6px; background: ${on ? c : K.ecran}; color: ${on ? K.encre : K.legende}; font-size: 11px; font-weight: 780; display: flex; align-items: center; justify-content: center; flex: none${on ? '' : `; box-shadow: inset 0 0 0 1px ${K.bord}`}`, { ...a, tenu: on }, lettre);

const puce = (t, c = null, { h = 22, taille = 11, ic = null, a = null } = {}) => {
  const s = `height: ${h}px; padding: 0 ${h < 26 ? 8 : 10}px; border-radius: ${h}px; background: ${c ? mel(K.panneau, c, 0.26) : K.releve}; color: ${c ? mel(c, K.blanc, 0.35) : K.second}; display: inline-flex; align-items: center; gap: 5px; font-size: ${taille}px; font-weight: 650; white-space: nowrap; flex: none`;
  const d = `${ic ? icone(ic, 'currentColor', 12) : ''}${t}`;
  return a ? B(s, a, d) : `<span style="${s}">${d}</span>`;
};

/** Les quatre coins blancs, autour d'une zone de w × h posée en (0, 0), et leur étiquette. */
function coins(w, h, texte = '', { droite = false, bas = false, m = 6, c = K.blanc } = {}) {
  const t = 16;
  const [ww, hh] = [w + 2 * m, h + 2 * m];
  let b = '';
  for (const [x, y, bx, by] of [[1, 1, 1, 1], [ww - 1, 1, -1, 1], [1, hh - 1, 1, -1], [ww - 1, hh - 1, -1, -1]])
    b += `<path d="M${f1(x)} ${f1(y + by * t)}V${f1(y + by * 5)}Q${f1(x)} ${f1(y)} ${f1(x + bx * 5)} ${f1(y)}H${f1(x + bx * t)}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"></path>`;
  const etiq = texte
    ? D(`position: absolute; ${droite ? 'right' : 'left'}: 22px; ${bas ? 'bottom' : 'top'}: -8px; height: 16px; padding: 0 7px; border-radius: 8px; background: ${c}; color: ${K.nuit}; font-size: 10px; font-weight: 750; letter-spacing: .04em; display: flex; align-items: center; white-space: nowrap`, texte)
    : '';
  return D(`position: absolute; left: ${-m}px; top: ${-m}px; width: ${f1(ww)}px; height: ${f1(hh)}px; pointer-events: none`, svg(ww, hh, b), etiq);
}
