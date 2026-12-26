// TakoTakt Atelier, la batterie repensée : les écrans. Chaque zone est une fonction de l'état (E) et de la mise en page
// (Z) vers du HTML ; rien ici ne garde d'état ni ne touche à la page.
//
// Au centre, huit lignes qui ne bougent jamais : un fût par ligne, son pad à gauche, ses frappes, son niveau à droite.
// Dessous, la loupe : le fût qu'on vient de toucher, en grand, l'onde de chaque frappe à sa place dans le temps. À
// droite, son son : la carte où on le cherche en glissant, et les huit molettes.

const FE = 48000; // la fréquence des dessins, quand aucune carte son n'est ouverte

// --- La mise en page : celle de l'app (mac/app/src/interface/modes/taille.ts), et ce que la batterie y range -------

const [PE, PT, PM, CG] = [5, 7, 16, 8];
const div = (a, b) => Math.floor(a / b);
const debutDuPas = (i, pw) => i * (pw + PE) + div(i, 4) * PT + div(i, 16) * (PM - PT);

function disposer(w, h, vue = {}) {
  const l = Math.max(Math.floor(w), 1180);
  const ht = Math.max(Math.floor(h), 760);
  const grand = l >= 2400;
  const [marge, ecart, haut] = grand ? [20, 14, 18] : [16, 12, 14];
  const DW = l < 1800 ? 316 : grand ? 392 : 348;
  const noms = grand ? 96 : 84;
  const mesureH = grand ? 44 : 40;
  const largeApp = l - 2 * marge - ecart - DW - 36 - noms - 8;
  const padApp = (n) => Math.trunc(((largeApp - (n - 1) * (PM + PE)) / n - 15 * PE - 3 * PT) / 16);
  const nApp = [4, 2, 1].find((n) => n === 1 || padApp(n) >= 34);
  const sousBarre = ht - 52 - haut - marge;
  const autour = 144 + Math.max(mesureH, 30) + (ht >= 1300 ? 58 : 0);
  const avec = div(sousBarre - ecart - 410 - autour - 7 * PE, 8);
  const tranches = avec >= Math.max(40, 0.75 * Math.min(padApp(nApp), 64));
  const bande = tranches ? sousBarre - ecart - (8 * Math.min(60, avec) + 7 * PE + autour) : 170;
  const rang = sousBarre - ecart - bande;

  const Z = { w: l, h: ht, grand, marge, ecart, DW, tranches, bande, rang };
  Z.centre = { x: marge, y: 52 + haut, w: l - 2 * marge - ecart - DW, h: rang };
  Z.son = { x: l - marge - DW, y: 52 + haut, w: DW, h: rang };
  Z.pistes = { x: marge, y: 52 + haut + rang + ecart, w: l - 2 * marge, h: bande };

  // Le centre : le pad d'un fût, ses pas, son niveau.
  Z.px = grand ? 20 : 16;
  Z.py = grand ? 18 : 14;
  Z.iw = Z.centre.w - 2 * Z.px;
  Z.ih = Z.centre.h - 2 * Z.py;
  Z.TL = grand ? 190 : 156;
  Z.FL = grand ? 84 : 62;
  Z.x0 = Z.TL + 10;
  const large = Z.iw - Z.x0 - 12 - Z.FL;
  const pad = (n) => Math.trunc(((large - (n - 1) * (PM + PE)) / n - 15 * PE - 3 * PT) / 16);
  Z.tiennent = [4, 2, 1].find((n) => n === 1 || pad(n) >= 34);
  Z.nm = Math.min(vue.voir ?? Z.tiennent, 4);
  if (pad(Z.nm) < 18) Z.nm = Z.tiennent;
  Z.pw = Math.min(pad(Z.nm), 64);
  Z.gl = debutDuPas(16 * Z.nm - 1, Z.pw) + Z.pw;
  Z.xf = Z.x0 + Z.gl + 12;
  Z.FL = Z.iw - Z.xf;
  Z.x = (i) => debutDuPas(i, Z.pw);
  Z.tete = 36;
  Z.yl = Z.tete + (grand ? 16 : 12);
  Z.mesureH = mesureH;
  const reste = Z.ih - Z.yl - 6 - 14 - 6 - 12 - mesureH;
  Z.forme = vue.ecran === 'forme';
  Z.lh = Z.forme ? (grand ? 17 : 13) : div(reste * 0.735 - 7 * PE, 8);
  Z.le = Z.forme ? 3 : PE;
  Z.hl = 8 * Z.lh + 7 * Z.le;
  Z.yn = Z.yl + Z.hl + 6;
  Z.yo = Z.yn + 14 + 6;
  Z.ho = reste - Z.hl;
  Z.yb = Z.yo + Z.ho + 12;
  Z.ligne = (f) => Z.yl + f * (Z.lh + Z.le);
  return Z;
}

// --- La barre --------------------------------------------------------------------------------------------------------

const feux = () => D('display: flex; gap: 8px; flex: none', ...['#FF5F57', '#FEBC2E', '#28C840'].map((c) => D(`width: 12px; height: 12px; border-radius: 50%; background: ${c}`)));

function barre(E, Z) {
  const { vue, doc } = E;
  const m = Math.floor(vue.pas / 16);
  const position = `${m + 1}.${(Math.floor(vue.pas / 4) % 4) + 1}.${(vue.pas % 4) + 1}`;
  const lecture = B(`width: 46px; height: 34px; border-radius: 10px; background: ${vue.joue ? K.vert : K.releve}; color: ${vue.joue ? K.encre : K.texte}; display: flex; align-items: center; justify-content: center; flex: none`, { g: 'lire', nom: vue.joue ? 'Stop' : 'Play', aide: 'lire' }, icone(vue.joue ? 'arret' : 'lecture', 'currentColor', 16));
  const prise = B(`width: 34px; height: 34px; border-radius: 10px; background: ${K.releve}; color: ${K.rouge}; display: flex; align-items: center; justify-content: center; flex: none`, { nom: 'Capture', aide: 'prise' }, icone('rec', 'currentColor', 14));
  const manette = (ic, nom, on) => on
    ? D(`height: 26px; padding: 0 8px 0 7px; border-radius: 8px; display: flex; align-items: center; gap: 6px; background: ${K.releve}`, icone(ic, K.blanc, 14), T(nom, 11, 650), D(`width: 6px; height: 6px; border-radius: 50%; background: ${K.vert}`))
    : D(`width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 1px ${K.filet}`, icone(ic, K.eteint, 14));
  const gauche = RANG(14, feux(), RANG(8, logo(20), RANG(5, T('Tekno 170', 15, 650), icone('bas', K.legende, 13))),
    RANG(2, nu('annuler', { g: 'annuler', nom: 'Undo' }, E.passe > 0 ? K.texte : K.eteint), nu('refaire', { g: 'refaire', nom: 'Redo' }, E.futur > 0 ? K.texte : K.eteint)),
    pastilles(['Compo', 'Live'], vue.mode === 'live' ? 1 : 0, K.rose, 30, 'mode'));
  const milieu = RANG(14, RANG(6, lecture, prise),
    D('min-width: 66px; display: flex', `<span id="position" style="font-size: 20px; font-weight: 650; color: ${K.blanc}; font-variant-numeric: tabular-nums; letter-spacing: -.01em">${position}</span>`),
    DA('display: flex; align-items: baseline; gap: 4px; cursor: ns-resize; touch-action: none', { g: 'tempo', aide: 'tempo' }, T(nb(doc.tempo, 1), 20, 700, K.blanc, 'letter-spacing: -.01em'), T('BPM', 10, 650, K.legende)),
    D(`height: 28px; padding: 0 10px; border-radius: 8px; background: ${K.releve}; display: flex; align-items: center; gap: 6px`, T('F minor', 13, 620), icone('bas', K.legende, 12)));
  const aide = vue.aide ? D(`flex: 1 1 0; min-width: 0; display: flex; justify-content: flex-end; overflow: hidden`, `<span id="aide" style="font-size: 11.5px; font-weight: 550; color: ${K.legende}; line-height: 15px; text-align: right; max-width: 250px">${vue.aide}</span>`) : `${RESSORT}<span id="aide"></span>`;
  const droite = RANG(12, D('display: flex; align-items: center; gap: 7px', T('Expert', 12, 620, K.second), D(`width: 27px; height: 16px; border-radius: 16px; background: ${K.creux}; padding: 2px; box-sizing: border-box`, D(`width: 12px; height: 12px; border-radius: 50%; background: ${K.discret}`))),
    D('display: flex; gap: 4px', manette('grille', 'APC', vue.duo), manette('clavier', 'MiniLab', vue.duo)), bouton('Export', { ic: 'sortir', plein: true, h: 32 }));
  return D(`width: ${Z.w}px; height: 52px; display: flex; align-items: center; padding: 0 16px 0 18px; gap: 16px; background: ${K.nuit}; box-shadow: inset 0 -1px 0 ${K.filet}; box-sizing: border-box`,
    D('flex: 1 1 0; min-width: max-content; display: flex', gauche), milieu, D('flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 14px', Z.w < 1360 ? `${RESSORT}<span id="aide" style="display: none"></span>` : aide, droite));
}

// --- Les ondes -------------------------------------------------------------------------------------------------------

/** Le son en colonnes d'un pixel : [le plus bas, le plus haut] de −1 à 1, la crête du son à 1. */
const colonnes = memo((son, fs, msParPx, trop) => {
  const r = rendre(son, fs);
  const x = r.g;
  const n = Math.min(Math.ceil((1000 * x.length) / fs / msParPx), trop);
  const k = 1 / Math.max(r.crete, 1e-6);
  const l = [];
  let vu = 0;
  for (let c = 0; c < n; c++) {
    const [a, b] = [Math.floor((c * msParPx * fs) / 1000), Math.min(x.length, Math.ceil(((c + 1) * msParPx * fs) / 1000) + 1)];
    let [bas, haut] = [1, -1];
    for (let i = a; i < b; i++) {
      if (x[i] < bas) bas = x[i];
      if (x[i] > haut) haut = x[i];
    }
    if (bas > haut) [bas, haut] = [0, 0];
    l.push([bas * k, haut * k]);
    if (Math.max(haut, -bas) * k > 0.012) vu = c + 1;
  }
  return l.slice(0, vu);
}, 240);

/** Le chemin d'une onde posée en x, autour de y, d'une demi-hauteur h ; « au_plus » : là où la frappe d'après la coupe. */
const f10 = (x) => Math.round(x * 10) / 10;
function cheminOnde(cols, x, y, h, au_plus = Infinity) {
  const n = Math.min(cols.length, Math.max(1, Math.floor(au_plus)));
  if (n < 2) return '';
  const haut = [];
  const bas = [];
  for (let c = 0; c < n; c++) {
    haut.push(`${f10(x + c)} ${f10(y - cols[c][1] * h)}`);
    bas.push(`${f10(x + c)} ${f10(y - cols[c][0] * h)}`);
  }
  return `M${haut.join('L')}L${bas.reverse().join('L')}Z`;
}
/** Une forme en petit : l'onde du son dans w × h. */
function petiteForme(son, w, h, c, o = 1) {
  const r = rendre(son, FE);
  const duree = borne(r.duree * 1.5, 45, 700);
  const cols = colonnes(son, FE, duree / w, Math.ceil(w));
  return svg(w, h, `<path d="${cheminOnde(cols, 0, h / 2, h / 2 - 1)}" fill="${c}" stroke="${c}" stroke-width=".8"${o < 1 ? ` opacity="${o}"` : ''}></path>${ligne(cols.length, h / 2, w, h / 2, c, 1, 'stroke-opacity=".35"')}`);
}

/** Un son d'usine en petit. Les 64 se calculent d'avance, un par un, quand la page n'a rien d'autre à faire. */
const traceDUsine = memo((s, w, h) => {
  const son = { p: [[s, 1]], o: RIEN, r: {} };
  const cols = colonnes(son, FE, borne(rendre(son, FE).duree * 1.5, 45, 700) / w, Math.ceil(w));
  return [cheminOnde(cols, 0, h / 2, h / 2 - 1), cols.length];
}, 600);
function formeDUsine(s, w, h, c, o) {
  const [w1, h1] = [Math.round(w), Math.round(h)];
  const [d, n] = traceDUsine(s, w1, h1);
  return svg(w1, h1, `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".8"${o < 1 ? ` opacity="${o}"` : ''}></path>${ligne(n, h1 / 2, w1, h1 / 2, c, 1, 'stroke-opacity=".35"')}`);
}

// --- Le centre : l'en-tête, huit lignes, la loupe, les mesures ------------------------------------------------------

const VOIES = [['vel', 'Velocity'], ['roll', 'Rolls'], ['chance', 'Chance'], ['timing', 'Timing'], ['tune', 'Tune']];

function entete(E, Z) {
  const { doc, vue } = E;
  const e = doc.energie;
  const kit = E.nomDuKit;
  const serre = Z.iw < 900;
  const energie = D('display: flex; align-items: center; gap: 9px; flex: none',
    T('Energy', 12, 620, K.second),
    glissiere(e / 100, e === 50 ? K.discret : K.citron, Z.grand ? 190 : serre ? 84 : 128, { centre: 0.5, a: { g: 'energie', nom: 'Energy', aide: 'energie' } }),
    D('width: 62px; display: flex', e === 50 ? T('as written', 11, 550, K.legende) : B(`height: 22px; padding: 0 9px; border-radius: 7px; background: ${mel(K.panneau, K.citron, 0.24)}; color: ${K.citron}; font-size: 11px; font-weight: 680; display: flex; align-items: center`, { g: 'ecrire', aide: 'ecrire' }, 'Write it')));
  const fill = D('display: flex; align-items: center; gap: 6px; flex: none',
    B(`height: 30px; padding: 0 12px; border-radius: 8px; font-size: 12px; font-weight: 700; display: flex; align-items: center; touch-action: none; background: ${vue.relance ? K.citron : mel(K.panneau, K.citron, 0.2)}; color: ${vue.relance ? K.encre : mel(K.citron, K.blanc, 0.3)}; box-shadow: inset 0 1px 0 ${mel(K.panneau, K.citron, 0.4)}`, { g: 'relance', aide: 'relance' }, 'Fill'),
    serre ? '' : T('every', 11, 550, K.legende),
    segments(['–', '4', '8', '16'], [0, 4, 8, 16].indexOf(doc.fill), { c: K.citron, h: 28, taille: 11.5, g: 'fill', valeurs: [0, 4, 8, 16], serre: 8 }));
  return D(`${abs(0, 0, Z.iw, Z.tete)}; display: flex; align-items: center; gap: 12px`,
    D(`width: 32px; height: 32px; border-radius: 10px; background: ${K.cyan}; display: flex; align-items: center; justify-content: center; flex: none`, icone('grille', K.encre, 17, 1.8)),
    T('Drums', 21, 730, K.blanc, 'letter-spacing: -.015em'),
    B(`height: 28px; padding: 0 9px 0 12px; border-radius: 28px; background: ${mel(K.panneau, K.cyan, vue.ecran === 'kits' ? 0.55 : 0.26)}; color: ${mel(K.cyan, K.blanc, vue.ecran === 'kits' ? 0.8 : 0.35)}; display: flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 680; white-space: nowrap; flex: none`, { g: 'kits', aide: 'kits', tenu: vue.ecran === 'kits' }, kit, icone(vue.ecran === 'kits' ? 'haut' : 'bas', 'currentColor', 12)),
    RESSORT, energie, D(`width: 1px; height: 18px; background: ${K.filet}; flex: none`), fill, RESSORT,
    RANG(6, bouton(serre ? '' : 'Ideas', { ic: 'de', h: 30, taille: 12, a: { g: 'idees', nom: 'Ideas', aide: 'idees' } }), bouton('', { ic: 'corbeille', h: 30, a: { g: 'vider', nom: 'Clear the pattern', aide: 'vider' } })));
}

/** Le pad d'un fût, au bout gauche de sa ligne : son nom, son son, sa forme. Choisi : M et S à la place de la forme. */
function tuile(E, Z, f) {
  const { doc, vue } = E;
  const d = doc.futs[f];
  const c = TEINTES[f];
  const ici = vue.fut === f;
  const mini = Z.forme;
  const tait = E.tait(f);
  const h = Z.lh;
  const fond = ici ? mel(K.panneau, c, 0.24) : K.panneau;
  const encre = tait ? K.discret : ici ? K.blanc : K.texte;
  const nom = PILE(0, T(FUTS[f], mini ? 11 : Z.grand ? 15 : 13.5, ici ? 720 : 640, encre, 'line-height: 1.2'),
    mini || h < 32 ? '' : T(E.nomDe(f), Z.grand ? 11.5 : 10.5, 520, tait ? K.eteint : ici ? mel(c, K.blanc, 0.45) : K.legende, 'line-height: 1.25; max-width: 84px; overflow: hidden; text-overflow: ellipsis'));
  let bout = '';
  if (!mini) {
    if (ici || d.muet || d.seul)
      bout = D('display: flex; gap: 4px; flex: none; position: relative; z-index: 1', boutonMS('M', d.muet, K.rouge, { g: 'muet', f, nom: `Mute ${FUTS[f]}`, aide: 'muet' }), ici || d.seul ? boutonMS('S', d.seul, K.citron, { g: 'seul', f, nom: `Solo ${FUTS[f]}`, aide: 'seul' }) : '');
    else bout = petiteForme(E.sonNu(f), Z.grand ? 74 : 56, Math.max(14, h - 12), c, 0.9);
  } else if (d.muet) bout = icone('coupe', K.rouge, 11);
  return DA(`${abs(0, 0, Z.TL, h)}; border-radius: ${mini ? 5 : 10}px; background: ${fond}; box-shadow: inset 0 1px 0 ${mel(fond, K.blanc, 0.07)}${ici ? `, inset 0 0 0 1.5px ${mel(K.panneau, c, 0.75)}` : ''}; box-sizing: border-box; padding: 0 ${mini ? 8 : 9}px 0 ${mini ? 9 : 12}px; display: flex; align-items: center; gap: 6px; cursor: pointer; touch-action: none; user-select: none; overflow: hidden`,
    { g: 'fut', f, aide: 'fut' }, `<span class="eclat" data-eclat="${f}" style="position: absolute; inset: 0; background: ${c}; opacity: 0; pointer-events: none"></span>`, nom, RESSORT, bout);
}

/** Une case : éteinte, c'est un creux ; allumée, elle prend la teinte de son fût, d'autant plus que la frappe est forte. */
function caseDuPas(Z, h, i, c, { long, tenu, hauteur, coupe }) {
  const pw = Z.pw;
  const r = hauteur >= 30 && pw >= 34 ? 7 : hauteur >= 20 ? 5 : 3;
  const temps = i % 4 === 0;
  const redit = i >= long;
  const teinte = coupe ? mel(K.eteint, c, 0.2) : c;
  const vide = `background: ${temps ? mel(K.ecran, K.panneau, 0.9) : K.ecran}; box-shadow: inset 0 0 0 1px ${redit ? mel(K.ecran, K.filet, 0.6) : K.filet}`;
  let style = vide;
  let dedans = '';
  let dx = 0;
  if (h) {
    const o = redit ? 0.42 : 1;
    const fond = mel(K.ecran, teintePad(teinte, h.v), o * (coupe ? 0.45 : 1));
    if (h.genre === 'retrait') style = `background: ${K.ecran}; box-shadow: inset 0 0 0 1.5px ${mel(K.ecran, teinte, 0.38)}`;
    else if (h.genre === 'ajout' || h.genre === 'relance') {
      const q = h.genre === 'relance' ? K.citron : teinte;
      style = `background: ${mel(K.ecran, q, 0.12)}; box-shadow: inset 0 0 0 1.5px ${mel(K.ecran, q, 0.45)}`;
      const cote = Math.max(6, Math.min(pw, hauteur) * (0.3 + 0.4 * h.v));
      dedans = h.r > 1 ? tranches(h.r, pw - 14, Math.min(cote, hauteur - 10), mel(K.ecran, q, 0.9)) : D(`width: ${f1(cote)}px; height: ${f1(Math.min(cote, hauteur - 8))}px; border-radius: 4px; background: ${mel(K.ecran, q, 0.5 + 0.45 * h.v)}`);
    } else {
      const ombre = redit ? 'none' : `inset 0 1px 0 ${mel(fond, K.blanc, 0.32)}, inset 0 -2px 0 ${mel(fond, K.nuit, 0.22)}`;
      style = `background: ${fond}; box-shadow: ${ombre}`;
      if (h.r > 1) {
        style = `background: ${mel(K.ecran, teinte, 0.2 * o)}; box-shadow: inset 0 0 0 1px ${mel(K.ecran, teinte, 0.35 * o)}`;
        dedans = tranches(h.r, pw - 6, hauteur - 6, fond);
      }
      if (h.c < 1) {
        // La chance se lit comme un pad qui n'est plein que de sa part.
        style = `background: linear-gradient(to top, ${fond} ${Math.round(h.c * 100)}%, ${mel(K.ecran, teinte, 0.2 * o)} ${Math.round(h.c * 100)}%); box-shadow: inset 0 0 0 1.5px ${mel(K.ecran, teinte, 0.6 * o)}`;
      }
      dx = h.t * pw;
      if ((h.k || h.n) && hauteur >= 20) dedans += `<span style="position: absolute; right: 4px; top: 4px; width: 6px; height: 6px; border-radius: 50%; background: ${K.citron}; box-shadow: 0 0 0 1.5px ${fond}"></span>`;
    }
  }
  const sous = dx ? D(`${abs(Z.x(i), 0, pw, hauteur)}; border-radius: ${r}px; ${vide}`) : '';
  return sous + D(`${abs(Z.x(i) + dx, 0, pw, hauteur)}; border-radius: ${r}px; ${style}; display: flex; align-items: center; justify-content: center${tenu ? `; outline: 2px solid ${K.blanc}; outline-offset: 1px; z-index: 2` : ''}`, dedans);
}
const tranches = (n, w, h, c) => D(`display: flex; gap: 2px; width: ${f1(w)}px; height: ${f1(h)}px`, ...Array.from({ length: n }, () => D(`flex: 1 1 0; border-radius: 3px; background: ${c}`)));

function ligneDuFut(E, Z, f) {
  const { doc, vue } = E;
  const d = doc.futs[f];
  const c = TEINTES[f];
  const h = Z.lh;
  const debut = vue.mesure * 16;
  const n = 16 * Z.nm;
  const coupe = E.tait(f);
  let b = '';
  for (let i = 0; i < n; i++) {
    const p = debut + i;
    const tour = Math.floor(p / d.long);
    const hh = auPas(E.jeu, doc, f, p, E.relanceMontree(p));
    b += caseDuPas(Z, hh, i, c, { long: tour > 0 && d.long < 16 * Z.nm && d.long % 16 !== 0 ? 0 : tour > 0 && d.long < n ? d.long : NB_PAS, tenu: vue.pas_tenu === p && vue.fut === f && !Z.forme, hauteur: h, coupe });
  }
  // La fin de la boucle du fût, quand elle tombe dans ce qu'on voit : une poignée, qu'on tire.
  let fin = '';
  const q = d.long - debut;
  if (!Z.forme && q > 0 && q < n) {
    const x = Z.x(q) - (q % 4 === 0 ? (PE + PT) / 2 : PE / 2);
    fin = DA(`${abs(x - 8, -1, 16, h + 2)}; cursor: ew-resize; touch-action: none; z-index: 3`, { g: 'long', f, nom: `${FUTS[f]} loops after ${d.long} steps`, aide: 'long' },
      D(`position: absolute; left: 6.5px; top: 0; width: 3px; height: 100%; border-radius: 2px; background: ${K.blanc}`),
      D(`position: absolute; left: 13px; top: 50%; transform: translateY(-50%); height: 16px; padding: 0 5px; border-radius: 5px; background: ${K.blanc}; color: ${K.nuit}; font-size: 10px; font-weight: 780; display: flex; align-items: center`, String(d.long)));
  }
  const surface = DA(`${abs(Z.x0, 0, Z.gl, h)}; cursor: pointer; touch-action: none`, { g: 'pas', f, aide: 'pas' }, b, fin);
  const y = placeDb(d.niveau);
  const niveau = Z.forme ? '' : DA(`${abs(Z.xf, 0, Z.FL, h)}; display: flex; flex-direction: column; justify-content: center; gap: 3px; cursor: ew-resize; touch-action: none`, { g: 'niveau', f, nom: `${FUTS[f]} level`, aide: 'niveau' },
    glissiere(1 - y, coupe ? K.eteint : c, Z.FL, { poignee: 9, h: 16 }),
    D(`position: relative; height: 3px; border-radius: 2px; background: ${K.releve}; overflow: hidden`, `<span data-niveau="${f}" style="position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: ${K.vert}; transform: scaleX(${vue.joue && !coupe ? [0.72, 0.3, 0.42, 0.55, 0.12, 0.34, 0.26, 0.1][f] : 0}); transform-origin: left"></span>`));
  return D(`${abs(0, Z.ligne(f), Z.iw, h)}`, tuile(E, Z, f), surface, niveau);
}

function numeros(E, Z) {
  let b = '';
  const ici = E.vue.pas - E.vue.mesure * 16;
  for (let i = 0; i < 16 * Z.nm; i++) {
    const on = E.vue.montre_pas && i === ici;
    const temps = i % 4 === 0;
    const m = E.vue.mesure + Math.floor(i / 16) + 1;
    const t = Z.nm === 1 ? String(i + 1) : temps ? (i % 16 === 0 ? String(m) : `${m}.${Math.floor((i % 16) / 4) + 1}`) : '';
    b += D(`${abs(Z.x(i), 0, Z.pw, 14)}; display: flex; align-items: center; justify-content: center`, `<span data-num="${i}" style="font-size: 11px; font-weight: ${temps ? 700 : 500}; color: ${on ? K.vert : temps ? K.second : K.discret}">${t}</span>`);
  }
  return D(abs(Z.x0, Z.yn, Z.gl, 14), b);
}

/** Ce que dit une frappe dans la voie montrée. */
function valeurDeVoie(voie, h, E, f) {
  if (voie === 'vel') return String(Math.round(h.v * 100));
  if (voie === 'roll') return `×${h.r}`;
  if (voie === 'chance') return `${Math.round(h.c * 100)} %`;
  if (voie === 'timing') return h.t === 0 ? '0' : `${h.t > 0 ? '+' : '−'}${Math.round(Math.abs(h.t) * E.msParPas)} ms`;
  const v = E.reglages(f);
  return aUnCorps(v) ? noteDe(v['corps.accord'] * Math.pow(2, h.n / 12)) : h.n > 0 ? `+${h.n}` : String(h.n).replace('-', '−');
}
/** Où est cette valeur dans la hauteur de la loupe, de 0 (en bas) à 1. */
const placeDeVoie = { vel: (h) => 0.5 + h.v / 2, roll: (h) => (h.r - 1) / 3, chance: (h) => h.c, timing: (h) => 0.5 + h.t, tune: (h) => 0.5 + h.n / 24 };

/** L'onde de chaque frappe du fût choisi, à sa place dans le temps : sa force est sa hauteur, son déclin sa longueur. */
function ondesDuFut(E, Z, f, w, h, y0) {
  const { doc, vue } = E;
  const d = doc.futs[f];
  const debut = vue.mesure * 16;
  const n = 16 * Z.nm;
  const pasPx = Z.pw + PE;
  const ms = E.msParPas / pasPx;
  const coups = [];
  for (let i = -8; i < n; i++) {
    const p = debut + i;
    if (p < 0) continue;
    const hh = auPas(E.jeu, doc, f, p, E.relanceMontree(p));
    if (!hh) continue;
    const swing = p % 2 === 1 ? ((2 * doc.swing) / 100 - 1) * pasPx : 0;
    const x = (i < 0 ? i * pasPx - PT : Z.x(i)) + swing + hh.t * pasPx;
    for (let k = 0; k < hh.r; k++) coups.push({ x: x + (k * pasPx) / hh.r, i, h: hh, v: hh.v * (hh.gonfle ? 0.6 + (0.4 * (k + 1)) / hh.r : 1), n: hh.n, kk: k });
  }
  // Ce qui étouffe : la frappe d'après de ce fût, et celle du fût qui le tient (le charley fermé sur l'ouvert).
  const coupures = [];
  if (d.etouffe !== null)
    for (let i = 0; i < n; i++) if (auPas(E.jeu, doc, d.etouffe, debut + i)?.genre !== 'retrait' && auPas(E.jeu, doc, d.etouffe, debut + i) && !E.tait(d.etouffe)) coupures.push(Z.x(i));
  const c = E.tait(f) ? mel(K.eteint, TEINTES[f], 0.3) : TEINTES[f];
  let b = '';
  coups.forEach((a, q) => {
    if (a.h.genre === 'retrait') return;
    const cols = colonnes(E.son(f, a.h), FE, ms, 1400);
    const apres = [coups[q + 1]?.x ?? Infinity, ...coupures.filter((u) => u > a.x + 1), w + 2].reduce((u, v) => Math.min(u, v));
    const o = a.h.genre === 'ajout' ? 0.55 : a.h.c < 1 ? 0.4 + 0.5 * a.h.c : 1;
    const teinte = a.h.genre === 'relance' ? K.citron : c;
    if (a.i < 0 && a.x + Math.min(cols.length, apres - a.x) < 14) return;
    const demi = (h / 2 - 4) * a.v;
    b += `<path d="${cheminOnde(cols, a.x, y0, demi, apres - a.x)}" fill="${teinte}" stroke="${teinte}" stroke-width="1" stroke-linejoin="round"${o < 1 ? ` opacity="${f1(o)}"` : ''}></path>`;
  });
  return { b, coups };
}

function loupe(E, Z) {
  const { doc, vue } = E;
  const f = vue.fut;
  const d = doc.futs[f];
  const c = TEINTES[f];
  const h = Z.ho;
  const debut = vue.mesure * 16;
  const n = 16 * Z.nm;
  const grande = h > 128;
  const lignes = VOIES.map(([v, nom]) => {
    const on = vue.voie === v;
    return B(`height: ${grande ? 21 : 18}px; width: 100%; padding: 0 9px; border-radius: 6px; font-size: ${Z.grand ? 13 : 12}px; font-weight: ${on ? 700 : 560}; color: ${on ? K.blanc : K.legende}; background: ${on ? mel(K.panneau, c, 0.36) : 'transparent'}; display: flex; align-items: center; gap: 7px`, { g: 'voie', v, tenu: on, aide: 'voie' },
      D(`width: 5px; height: 5px; border-radius: 50%; background: ${on ? c : K.creux}`), nom);
  }).join('');
  const gauche = D(`${abs(0, 0, Z.TL, h)}; box-sizing: border-box; padding: ${grande ? 8 : 0}px 8px; border-radius: 12px; background: ${K.panneau}; display: flex; flex-direction: column; justify-content: ${grande ? 'space-between' : 'center'}`,
    grande ? D('display: flex; align-items: baseline; gap: 7px; padding: 0 0 0 9px; height: 19px', T(FUTS[f], Z.grand ? 18 : 15, 740, K.blanc), T(E.nomDe(f), 11, 550, mel(c, K.blanc, 0.4), 'overflow: hidden; text-overflow: ellipsis')) : '', D('display: flex; flex-direction: column', lignes));

  // Les pas en colonnes, l'onde par-dessus, puis la voie qu'on dessine.
  const y0 = (h - 14) / 2 + 1;
  let fonds = '';
  let voie = '';
  let survol = '';
  for (let i = 0; i < n; i++) {
    const p = debut + i;
    const a = auPas(E.jeu, doc, f, p, E.relanceMontree(p));
    const la = a && a.genre !== 'retrait';
    const redit = p >= d.long;
    const x = Z.x(i);
    fonds += rec(x, 0, Z.pw, h, la ? mel(K.ecran, a.genre === 'relance' ? K.citron : c, redit ? 0.09 : 0.17) : i % 4 === 0 ? mel(K.ecran, K.panneau, 0.9) : K.ecran, 7);
    if (a && a.genre === 'retrait') fonds += `<rect x="${f1(x + 1)}" y="1" width="${Z.pw - 2}" height="${h - 2}" rx="6" fill="none" stroke="${mel(K.ecran, c, 0.4)}" stroke-width="1.5" stroke-dasharray="3 4"></rect>`;
    if (!la) continue;
    const tenu = vue.pas_tenu === p;
    const q = placeDeVoie[vue.voie](a);
    const haut = vue.voie === 'vel' ? y0 - a.v * ((h - 14) / 2 - 4) - 1.5 : 5 + (1 - q) * (h - 14 - 10);
    const teinte = tenu ? K.blanc : redit ? K.discret : K.ivoire;
    if (vue.voie === 'timing') voie += ligne(x + Z.pw / 2, 4, x + Z.pw / 2, h - 17, K.creux, 1, 'stroke-dasharray="2 4"') + rec(x + Z.pw / 2 + a.t * Z.pw - 1.5, 4, 3, h - 21, teinte, 1.5);
    else if (vue.voie === 'tune') voie += ligne(x + 3, 5 + 0.5 * (h - 24), x + Z.pw - 3, 5 + 0.5 * (h - 24), K.creux, 1, 'stroke-dasharray="2 4"') + rec(x + 5, haut - 1.5, Z.pw - 10, 3, a.n ? K.citron : teinte, 1.5);
    else voie += rec(x + 5, haut - 1.5, Z.pw - 10, 3, teinte, 1.5);
    voie += mot(x + Z.pw / 2, h - 4, valeurDeVoie(vue.voie, a, E, f), redit ? K.discret : tenu ? K.blanc : K.second, 10, tenu ? 750 : 620, 'middle');
    if (tenu) survol += `<rect x="${f1(x)}" y="1" width="${Z.pw}" height="${h - 2}" rx="7" fill="none" stroke="${K.blanc}" stroke-width="2"></rect>`;
  }
  const { b, coups } = ondesDuFut(E, Z, f, Z.gl, h - 14, y0);
  // La poignée de la queue : là où la première frappe s'éteint. La tirer, c'est « Decay ».
  let queue = '';
  const premiere = coups.find((a) => a.i >= 0 && a.h.genre !== 'retrait' && a.h.r === 1 && !a.h.k);
  if (premiere) {
    const r = rendre(E.son(f, premiere.h), FE);
    const px = (r.duree / E.msParPas) * (Z.pw + PE);
    const suivante = coups.find((a) => a.x > premiere.x + 1)?.x ?? Z.gl;
    const x = premiere.x + borne(px, 14, Math.max(16, suivante - premiere.x - 10));
    const texte = r.duree >= E.msParPas ? `${nb(r.duree / E.msParPas, 1)} steps` : `${Math.round(r.duree)} ms`;
    const place = suivante - x > 62;
    queue = DA(`${abs(x - 9, y0 - 17, 18, 34)}; cursor: ew-resize; touch-action: none; z-index: 3`, { g: 'queue', nom: 'Decay', aide: 'queue' },
      D(`position: absolute; left: 5px; top: 0; width: 8px; height: 34px; border-radius: 4px; background: ${K.ivoire}; box-shadow: 0 0 0 2.5px ${voileDe(K.ecran, 0.8)}`),
      D(`position: absolute; left: 8.500px; top: 11px; width: 1px; height: 12px; background: ${K.ivoire_ombre}; box-shadow: 0 0 0 .3px ${K.ivoire_ombre}`),
      place ? D(`position: absolute; left: 20px; top: 8px; height: 18px; padding: 0 6px; border-radius: 6px; background: ${voileDe(K.ecran, 0.82)}; display: flex; align-items: center`, T(texte, 10.5, 650, K.second)) : '');
  }
  const surface = DA(`${abs(Z.x0, 0, Z.gl, h)}; cursor: ns-resize; touch-action: none; overflow: hidden; border-radius: 7px`, { g: 'onde', aide: 'onde' }, svg(Z.gl, h, fonds + b + voie + survol), queue);
  const outil = (ic, t, a) => B(`flex: 1 1 0; border-radius: 9px; background: ${K.panneau}; color: ${K.second}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 10.5px; font-weight: 640; box-shadow: inset 0 1px 0 ${mel(K.panneau, K.blanc, 0.07)}`, a, icone(ic, 'currentColor', 15), t);
  const droite = D(`${abs(Z.xf, 0, Z.FL, h)}; display: flex; flex-direction: column; gap: 5px`, outil('ouvrir', 'Shape', { g: 'forme', aide: 'forme' }), outil('de', 'Idea', { g: 'idee', aide: 'idee' }), h >= 118 ? outil('corbeille', 'Clear', { g: 'vider_fut', aide: 'vider_fut' }) : '');
  return D(abs(0, Z.yo, Z.iw, h), gauche, surface, droite);
}

function pied(E, Z) {
  const { doc, vue } = E;
  const serre = Z.iw < 900;
  const w = Z.grand ? 150 : serre ? 74 : 100;
  const h = Z.mesureH;
  let b = '';
  for (let m = 0; m < 4; m++) {
    const ici = m >= vue.mesure && m < vue.mesure + Z.nm;
    let pts = '';
    const [dw, dh] = [w - 34, h - 10];
    for (let f = 0; f < 8; f++) {
      if (doc.futs[f].muet) continue;
      for (let i = 0; i < 16; i++) {
        const a = auPas(E.jeu, doc, f, m * 16 + i);
        if (a && a.genre !== 'retrait') pts += rec((i * dw) / 16, (f * dh) / 8, dw / 16 - 1, dh / 8 - 1, TEINTES[f], 0.6, ici ? (a.v > 0.8 ? 1 : 0.65) : 0.4);
      }
    }
    b += B(`position: relative; width: ${w}px; height: ${h}px; border-radius: 9px; flex: none; background: ${ici ? mel(K.ecran, K.cyan, 0.13) : K.ecran}; box-shadow: inset 0 0 0 1.5px ${ici ? mel(K.ecran, K.cyan, 0.75) : K.filet}`, { g: 'mesure', v: m, nom: `Bar ${m + 1}`, tenu: ici, aide: 'mesure' },
      D('position: absolute; left: 8px; top: 0; height: 100%; display: flex; align-items: center', T(String(m + 1), 13, ici ? 760 : 600, ici ? K.blanc : K.legende)),
      D(`position: absolute; left: 25px; top: 5px`, svg(dw, dh, pts)),
      `<span data-avance="${m}" style="position: absolute; left: 25px; bottom: 2px; width: ${dw}px; height: 2px; border-radius: 1px; background: ${K.vert}; transform-origin: left; transform: scaleX(${vue.montre_pas && Math.floor(vue.pas / 16) === m ? f1(((vue.pas % 16) + 0.5) / 16) : 0})"></span>`);
  }
  return D(`${abs(0, Z.yb, Z.iw, h)}; display: flex; align-items: center; gap: 8px`,
    D(`width: ${Z.TL + 2}px; flex: none; display: flex; align-items: center; gap: 8px`, T('Step', 12, 560, K.legende), segments(['1/16', '1/32'], 0, { c: K.cyan, h: 28, taille: 11.5, serre: 9 })),
    RANG(6, b), RESSORT,
    RANG(8, T('Swing', 12, 560, K.legende), glissiere((doc.swing - 50) / 25, K.cyan, Z.grand ? 130 : serre ? 56 : 84, { a: { g: 'swing', nom: 'Swing', aide: 'swing' } }), T(pc(doc.swing), 12, 620, K.texte, 'width: 34px')),
    RANG(8, serre ? '' : T('Show', 12, 560, K.legende), segments(['1', '2', '4'], [1, 2, 4].indexOf(Z.nm), { c: K.cyan, h: 28, g: 'voir', valeurs: [1, 2, 4] }), T('bars', 12, 560, K.legende)));
}

// --- À droite : le son du fût ------------------------------------------------------------------------------------------

const DIT = {
  tune: (v, off) => (aUnCorps(v) ? noteDe(v['corps.accord']) : `${off.tune > 0 ? '+' : ''}${nb(off.tune)} st`),
  tone: (v, off) => (off.tone === 0 ? '0' : `${off.tone > 0 ? '+' : ''}${nb(off.tone)}`),
  drive: (v) => pc(v['couleur.saturation']),
  noise: (v) => pc(v['bruit.niveau']),
  snap: (v) => pc(v['claque.niveau']),
  decay: (v) => `${Math.round(declinDe(v))} ms`,
  width: (v) => pc(v['bruit.stereo']),
  space: (v, off) => pc(off.space),
};
/** Où en est chaque molette sur sa course. */
const COURSE = {
  tune: (v, off) => 0.5 + off.tune / 24,
  tone: (v, off) => 0.5 + off.tone / 200,
  drive: (v) => v['couleur.saturation'] / 100,
  noise: (v) => v['bruit.niveau'] / 100,
  snap: (v) => v['claque.niveau'] / 100,
  decay: (v) => borne(Math.log2(declinDe(v) / 10) / 8),
  width: (v) => v['bruit.stereo'] / 100,
  space: (v, off) => off.space / 100,
};

/** La carte : les sons de cette famille, à la place que donne leur mesure ; ce qu'on entend est entre eux. */
function carteDesSons(E, Z, f, w, h) {
  const d = E.doc.futs[f];
  const c = TEINTES[f];
  const ici = new Map(d.parts);
  const X = (x) => 10 + x * (w - 20);
  const Y = (y) => 10 + (1 - y) * (h - 20);
  const [x, y] = [X(d.xy[0]), Y(d.xy[1])];
  let b = '';
  for (let i = 1; i < 4; i++) b += ligne((i * w) / 4, 8, (i * w) / 4, h - 8, mel(K.ecran, K.filet, 0.7), 1, 'stroke-dasharray="1 5"');
  for (let i = 1; i < 3; i++) b += ligne(8, (i * h) / 3, w - 8, (i * h) / 3, mel(K.ecran, K.filet, 0.7), 1, 'stroke-dasharray="1 5"');
  if (d.parts.length > 1) for (const [i, p] of d.parts) b += ligne(x, y, X(SONS.sons[i].xy[0]), Y(SONS.sons[i].xy[1]), c, 0.8 + 3.2 * p, `stroke-opacity="${f1(0.25 + 0.55 * p)}"`);
  for (const s of SONS_DE[f]) {
    const p = ici.get(s.i);
    b += rond(X(s.xy[0]), Y(s.xy[1]), p === undefined ? 4 : 5.5, p === undefined ? mel(K.ecran, c, 0.5) : mel(c, K.blanc, 0.15));
  }
  // Les noms des sons qui font celui qu'on entend, hors du doigt.
  const poses = [];
  for (const [i, p] of [...d.parts].sort((a, u) => u[1] - a[1]).slice(0, 3)) {
    const s = SONS.sons[i];
    const [sx, sy] = [X(s.xy[0]), Y(s.xy[1])];
    const large = s.n.length * 5.9;
    const sur = (px, py, r, x0, y0) => px + r > x0 && px - r < x0 + large && Math.abs(y0 - py) < r + 4;
    const gene = ([x0, y0]) => (x0 < 3 || x0 + large > w - 3 || y0 < 9 || y0 > h - 7 ? 100 : 0) + (sur(x, y, 11, x0, y0) ? 10 : 0) + (SONS_DE[f].some((q) => sur(X(q.xy[0]), Y(q.xy[1]), 5, x0, y0)) ? 3 : 0) + (y0 > h - 20 && x0 + large > w - 40 ? 2 : 0);
    // À droite du son, à gauche, dessus, dessous : la place qui gêne le moins.
    const essais = [[sx + 10, sy], [sx - 10 - large, sy], [borne(sx - large / 2, 4, w - 4 - large), sy - 17], [borne(sx - large / 2, 4, w - 4 - large), sy + 17]];
    const [tx, tyy] = essais.reduce((m, q) => (gene(q) < gene(m) ? q : m));
    const ty = tyy + 3.5;
    if (poses.some(([px, py, n]) => n === s.n || (Math.abs(py - ty) < 11 && Math.abs(px - tx) < 56))) continue;
    poses.push([tx, ty, s.n]);
    b += mot(tx, ty, s.n, p > 0.4 ? K.blanc : K.second, 10, 640);
  }
  b += rond(x, y, 9.5, voileDe(c, 0.25), K.blanc, 2.2) + rond(x, y, 3, K.blanc);
  const etiq = (t, st) => `<span style="position: absolute; ${st}; font-size: 9.5px; font-weight: 640; letter-spacing: .03em; color: ${K.discret}; pointer-events: none">${t}</span>`;
  return DA(`position: relative; width: ${w}px; height: ${h}px; border-radius: 12px; background: ${K.ecran}; box-shadow: inset 0 0 0 1px ${K.filet}; flex: none; cursor: crosshair; touch-action: none; overflow: hidden`, { g: 'carte', nom: 'Sound map', aide: 'carte' }, svg(w, h, b),
    etiq('bright', 'left: 9px; top: 6px'), etiq('dark, short', 'left: 9px; bottom: 6px'), etiq('long', 'right: 9px; bottom: 6px'));
}

const rangeeDuSon = (nom, quoi, valeur) => D('display: flex; align-items: center; gap: 8px; height: 30px', T(nom, 12, 560, K.legende, 'width: 66px; flex: none'), quoi, RESSORT, T(valeur, 12, 620));

function lesHuit(E, Z, dit, course, lisse, g, mods = {}) {
  const w = (Z.DW - 32) / 4;
  return D(`display: grid; grid-template-columns: repeat(4, ${w}px); row-gap: ${Z.grand ? 16 : Z.son.h < 560 ? 5 : 10}px; padding-top: 2px; flex: none`,
    ...HUIT.map((id, i) => molette(NOMS_HUIT[id], dit(id), borne(course(id)), lisse, { t: Z.grand ? 62 : Z.son.h < 560 ? 44 : 52, w, no: i + 1, centre: id === 'tune' || id === 'tone', mod: mods[id] ?? null, a: { g, m: id, aide: `m_${id}` } })));
}

function panneauDuSon(E, Z) {
  const { doc, vue } = E;
  const w = Z.DW - 32;
  const f = vue.fut;
  const d = doc.futs[f];
  const c = TEINTES[f];
  const surKit = vue.panneau === 'kit';
  const bas_ = Z.son.h < 560;
  const hc = Z.grand ? 200 : bas_ ? 84 : Z.son.h < 625 ? 104 : 138;
  const onglets = segments([FUTS[f], 'Kit'], surKit ? 1 : 0, { c: surKit ? K.cyan : c, h: 30, g: 'panneau', valeurs: ['fut', 'kit'], serre: 13 });
  const tete = D('display: flex; align-items: center; gap: 8px; flex: none; height: 30px', onglets, RESSORT,
    B(`height: 26px; padding: 0 9px; border-radius: 7px; display: flex; align-items: center; gap: 6px; color: ${Z.forme ? K.blanc : K.legende}; background: ${Z.forme ? mel(K.panneau, c, 0.36) : 'transparent'}; font-size: 11.5px; font-weight: 640`, { g: 'forme', aide: 'forme', tenu: Z.forme }, icone('reglages', 'currentColor', 13), 'Shape'));
  if (surKit) return panneauDuKit(E, Z, tete);
  const v = E.reglages(f);
  const p = vue.pas_tenu;
  const h = p === null ? null : doc.motif[f][p % d.long];
  const mods = {};
  const son = E.son(f, h);
  const vv = h ? reglagesDe(son) : v;
  const vus = h ? son.o : d.off;
  const change = { ...(h?.k ?? {}), ...(h?.n ? { tune: 1 } : {}) };
  for (const id of Object.keys(change)) mods[id] = borne(COURSE[id](vv, vus));
  const kit = E.kitDe(f);
  const nom = D('display: flex; align-items: center; gap: 6px; flex: none; height: 40px',
    nu('gauche', { g: 'voisin', v: -1, nom: 'Previous sound', aide: 'voisin' }, K.second),
    D('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; line-height: 1.25', T(E.nomDe(f), 17, 710, K.blanc, 'max-width: 100%; overflow: hidden; text-overflow: ellipsis'), T(E.estUnFichier(f) ? 'your sample' : kit ? `from ${kit}` : 'your mix', 11.5, 520, K.legende)),
    nu('droite', { g: 'voisin', v: 1, nom: 'Next sound', aide: 'voisin' }, K.second));
  const carte = E.estUnFichier(f) ? ondeDuFichier(E, Z, f, w, hc) : carteDesSons(E, Z, f, w, hc);
  const gestes = D('display: flex; gap: 6px; flex: none',
    bouton('Vary', { c, h: 28, taille: 12, plus: 'flex: 1 1 0', a: { g: 'varier', aide: 'varier' } }),
    bouton('Keep', { h: 28, taille: 12, plus: 'flex: 1 1 0', a: { g: 'garder', aide: 'garder' } }));
  let bas;
  if (h) {
    const q = p % 16;
    bas = PILE(0, D('display: flex; align-items: center; gap: 7px; height: 22px', CAP('This hit', K.citron), T(`${Math.floor(p / 16) + 1}.${Math.floor(q / 4) + 1}.${(q % 4) + 1}`, 12, 650, K.blanc), RESSORT, B(`font-size: 11px; font-weight: 640; color: ${K.legende}`, { g: 'lacher', aide: 'lacher' }, 'Done')),
      rangeeDuSon('Velocity', glissiere(h.v, c, w - 128, { a: { g: 'frappe', m: 'v', nom: 'Velocity' } }), String(Math.round(h.v * 100))),
      rangeeDuSon('Rolls', segments(['×1', '×2', '×3', '×4'], h.r - 1, { c, h: 26, taille: 11, large: w - 74, g: 'frappe_r', valeurs: [1, 2, 3, 4] }), ''),
      rangeeDuSon('Chance', glissiere(h.c, c, w - 128, { a: { g: 'frappe', m: 'c', nom: 'Chance' } }), pc(h.c * 100)));
  } else if (f === 0)
    bas = PILE(0, rangeeDuSon('Rumble', glissiere(doc.grondement / 100, c, w - 134, { a: { g: 'doc', m: 'grondement', nom: 'Rumble', aide: 'grondement' } }), pc(doc.grondement)),
      rangeeDuSon('Ducks bass', glissiere(doc.pousse / 100, c, w - 134, { a: { g: 'doc', m: 'pousse', nom: 'Ducks the bass', aide: 'pousse' } }), doc.pousse === 0 ? 'off' : `−${Math.round(doc.pousse * 0.24)} dB`),
      bas_ ? '' : rangeeDuSon('Loops', longueurs(d.long, c, w - 74), ''));
  else
    bas = PILE(0, rangeeDuSon('Pan', glissiere(0.5 + d.pano / 200, c, w - 128, { centre: 0.5, a: { g: 'pano', nom: 'Pan', aide: 'pano' } }), d.pano === 0 ? 'C' : `${d.pano < 0 ? 'L' : 'R'} ${Math.abs(d.pano)}`),
      rangeeDuSon('Choked by', segments(['–', 'Hat', 'Kick', 'Clap'], [null, 2, 0, 4].indexOf(d.etouffe), { c, h: 26, taille: 11, large: w - 74, g: 'etouffe', valeurs: ['', 2, 0, 4] }), ''),
      bas_ ? '' : rangeeDuSon('Loops', longueurs(d.long, c, w - 74), ''));
  return D(`width: ${Z.DW}px; height: ${Z.son.h}px; box-sizing: border-box; padding: ${bas_ ? 10 : 14}px 16px ${bas_ ? 8 : 12}px; border-radius: 14px; background: ${K.facade}; display: flex; flex-direction: column; gap: ${Z.son.h > 680 ? 16 : bas_ ? 7 : 11}px; overflow: hidden`,
    tete, nom, carte, gestes, lesHuit(E, Z, (id) => DIT[id](vv, vus), (id) => COURSE[id](v, d.off), c, 'molette', mods), FILET, bas);
}
const longueurs = (long, c, w) => {
  const l = [8, 12, 16, 32, 64];
  const i = l.indexOf(long);
  return segments(i < 0 ? [String(long), '16', '32', '64'] : l.map(String), i < 0 ? 0 : i, { c, h: 26, taille: 11, large: w, g: 'longueur', valeurs: i < 0 ? [long, 16, 32, 64] : l });
};

function panneauDuKit(E, Z, tete) {
  const { doc } = E;
  const w = Z.DW - 32;
  const kit = SONS.kits[doc.kit];
  const nom = D('display: flex; align-items: center; gap: 6px; flex: none; height: 40px',
    nu('gauche', { g: 'kit_voisin', v: -1, nom: 'Previous kit' }, K.second),
    D('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; line-height: 1.25', T(E.nomDuKit, 17, 710, K.blanc), T(E.nomDuKit === kit.nom ? kit.mots : `started from ${kit.nom}`, 11.5, 520, K.legende)),
    nu('droite', { g: 'kit_voisin', v: 1, nom: 'Next kit' }, K.second));
  const gardes = D(`border-radius: 12px; background: ${K.ecran}; box-shadow: inset 0 0 0 1px ${K.filet}; padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 9px; flex: none`,
    D('display: flex; align-items: center; gap: 6px', icone('epingle', K.legende, 13), T('Stay when the kit changes', 11.5, 600, K.second)),
    D('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px', ...FUTS.map((n, f) => {
      const on = doc.futs[f].garde;
      return B(`height: 34px; border-radius: 8px; background: ${on ? mel(K.panneau, TEINTES[f], 0.5) : K.panneau}; color: ${on ? K.blanc : K.legende}; font-size: 11.5px; font-weight: 650; display: flex; align-items: center; justify-content: center; gap: 4px; box-shadow: inset 0 0 0 1px ${on ? mel(K.panneau, TEINTES[f], 0.8) : K.filet}`, { g: 'garde', f, tenu: on, aide: 'garde' }, on ? icone('epingle', 'currentColor', 11) : '', n);
    })));
  const gestes = D('display: flex; gap: 6px; flex: none',
    bouton('Vary', { c: K.cyan, h: 28, taille: 12, plus: 'flex: 1 1 0', a: { g: 'varier_kit', aide: 'varier_kit' } }),
    bouton('Keep', { h: 28, taille: 12, plus: 'flex: 1 1 0', a: { g: 'garder', aide: 'garder' } }));
  const m = doc.macros;
  const dit = (id) => (id === 'tune' ? `${m.tune > 0 ? '+' : ''}${nb(m.tune)} st` : id === 'decay' ? `×${nb(Math.pow(2, m.decay), 2)}` : `${m[id] > 0 ? '+' : ''}${nb(m[id])}`);
  const course = (id) => (id === 'tune' ? 0.5 + m.tune / 24 : id === 'decay' ? 0.5 + m.decay / 4 : id === 'tone' ? 0.5 + m.tone / 200 : m[id] / 100);
  return D(`width: ${Z.DW}px; height: ${Z.son.h}px; box-sizing: border-box; padding: 14px 16px 12px; border-radius: 14px; background: ${K.facade}; display: flex; flex-direction: column; gap: ${Z.son.h > 680 ? 16 : 12}px; overflow: hidden`,
    tete, nom, gardes, gestes, lesHuit(E, Z, dit, course, K.cyan, 'macro'), FILET,
    PILE(4, rangeeDuSon('Glue', glissiere((doc.colle ?? 20) / 100, K.cyan, w - 128, { a: { g: 'doc', m: 'colle', nom: 'Glue', aide: 'colle' } }), pc(doc.colle ?? 20)),
      T('The same eight knobs, on every drum at once.', 11.5, 520, K.legende, 'white-space: normal; line-height: 16px')));
}

// --- Les kits : huit kits par huit fûts ---------------------------------------------------------------------------------

const tailleDansLesKits = (cw, rh) => [cw - 26, Math.max(12, rh - 27)];
const caseDesKits = (Z) => [(Z.iw - Z.TL - 10 - 7 * 6) / 8, (Z.yb - 12 - (Z.yl + 30) - 7 * 6) / 8];
function lesKits(E, Z) {
  const { doc } = E;
  const [cw, rh] = caseDesKits(Z);
  const y0 = Z.yl + 30;
  let b = '';
  FUTS.forEach((n, f) => {
    const on = doc.futs[f].garde;
    b += B(`${abs(Z.TL + 10 + f * (cw + 6), Z.yl, cw, 26)}; border-radius: 8px; background: ${on ? mel(K.panneau, TEINTES[f], 0.42) : 'transparent'}; display: flex; align-items: center; justify-content: center; gap: 5px; color: ${on ? K.blanc : K.second}; font-size: 12.5px; font-weight: 680`, { g: 'garde', f, tenu: on, aide: 'garde' }, icone('epingle', on ? K.blanc : K.eteint, 12), n);
  });
  SONS.kits.forEach((k, i) => {
    const y = y0 + i * (rh + 6);
    const entier = k.futs.every((s, f) => doc.futs[f].parts.length === 1 && doc.futs[f].parts[0][0] === s);
    b += B(`${abs(0, y, Z.TL, rh)}; border-radius: 10px; background: ${entier ? mel(K.panneau, K.cyan, 0.32) : K.panneau}; box-shadow: inset 0 1px 0 ${mel(K.panneau, K.blanc, 0.07)}; padding: 0 12px; box-sizing: border-box; display: flex; align-items: center; text-align: left`, { g: 'kit', v: i, aide: 'kit', nom: `Take the whole ${k.nom} kit` },
      PILE(1, T(k.nom, 14, 700, K.blanc, 'line-height: 1.2'), T(k.mots, 11, 520, K.legende, 'line-height: 1.25')));
    k.futs.forEach((s, f) => {
      const d = doc.futs[f];
      const on = d.parts.length === 1 && d.parts[0][0] === s;
      const c = TEINTES[f];
      const nom = SONS.sons[s].n;
      b += B(`${abs(Z.TL + 10 + f * (cw + 6), y, cw, rh)}; border-radius: 9px; background: ${on ? mel(K.ecran, c, 0.62) : K.ecran}; box-shadow: ${on ? `inset 0 1px 0 ${mel(c, K.blanc, 0.4)}` : `inset 0 0 0 1px ${K.filet}`}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; overflow: hidden`, { g: 'prendre', f, v: i, aide: 'prendre', nom: `${FUTS[f]} from ${k.nom}`, tenu: on },
        formeDUsine(s, ...tailleDansLesKits(cw, rh), on ? K.blanc : c, on ? 1 : 0.75),
        T(nom, 10.5, 620, on ? K.blanc : K.legende, 'line-height: 12px'));
    });
  });
  return D(abs(0, 0, Z.iw, Z.yb - 6), b);
}

// --- La forme : la frappe en grand, qu'on tire par ses poignées ---------------------------------------------------------

/** L'échelle du grand dessin : combien de pas il montre, pour que le son y tienne. */
function echelleDeForme(E, f) {
  const r = rendre(E.son(f), FE);
  const pas = r.duree / E.msParPas;
  return [0.5, 1, 2, 4, 8, 16].find((n) => pas * 1.25 < n) ?? 16;
}
const NOMS_ONDES = { corps: ['Sine', 'Tri', 'Square'], claque: ['Click', 'Wood', 'Metal', 'Air'], bruit: ['White', 'Pink', 'Metal'], couleur: ['Tube', 'Tape', 'Diode', 'Hard'] };
const COUCHES = [['corps', 'Body', 'onde'], ['claque', 'Snap', 'sorte'], ['bruit', 'Noise', 'sorte'], ['couleur', 'Drive', 'genre']];

function geometrieDeForme(E, Z) {
  const f = E.vue.fut;
  const n = echelleDeForme(E, f);
  const bas = 84;
  const strip = Z.grand ? 92 : 70;
  const w = Z.gl;
  const y = strip + 10;
  const h = Z.ho - strip - 10 - bas - 10;
  const T0 = n * E.msParPas;
  // Le temps s'étale au début, où tout se joue : la moitié du dessin pour le premier quart du son.
  const x = (ms) => Math.pow(borne(ms / T0), 0.55) * w;
  return { f, n, bas, strip, w, y, h, T: T0, x, ms: (px) => T0 * Math.pow(borne(px / w), 1 / 0.55), y0: y + h / 2, demi: h / 2 - 14 };
}
const DEMI_TONS_MAX = 48;

function laForme(E, Z) {
  const G = geometrieDeForme(E, Z);
  const { f, w } = G;
  const { doc } = E;
  const d = doc.futs[f];
  const c = TEINTES[f];
  const v = E.reglages(f);
  const h = Z.ho;
  const corps = v['corps.actif'] >= 0.5 && v['corps.niveau'] > 0;
  const bruit = v['bruit.actif'] >= 0.5 && v['bruit.niveau'] > 0;
  const claque = v['claque.actif'] >= 0.5 && v['claque.niveau'] > 0;
  // La couche qu'on entend d'abord porte la teinte du fût : le corps, ou le bruit d'un charley.
  const duBruit = corps ? K.discret : c;
  // À gauche : ce que tient chaque poignée.
  const liste = E.estUnFichier(f) ? [[c, 'Your sample', 'cut it at the right, bend it with the knobs']] : corps
    ? [[c, 'Pull the wave', 'its length, its bend'], [K.citron, 'Yellow', 'where the pitch starts, how fast it falls'], [K.blanc, 'White', 'the snap: down is louder'], [K.discret, 'Grey', 'the noise: down is louder']]
    : [[c, 'Pull the wave', 'longer, louder'], [K.blanc, 'White', 'the snap: down is louder']];
  const gauche = D(`${abs(0, 0, Z.TL, h)}; box-sizing: border-box; padding: 12px; border-radius: 12px; background: ${K.panneau}; display: flex; flex-direction: column; gap: 12px`,
    PILE(1, T(FUTS[f], 19, 740, K.blanc), T(E.nomDe(f), 11.5, 560, mel(c, K.blanc, 0.4), 'max-width: 130px; overflow: hidden; text-overflow: ellipsis')),
    ...liste.map(([q0, t, q]) => D('display: flex; gap: 8px', D(`width: 9px; height: 9px; border-radius: 50%; margin-top: 3px; flex: none; background: ${q0}`), PILE(0, T(t, 12, 660, K.texte), T(q, 11, 500, K.legende, 'white-space: normal; line-height: 14px')))),
    RESSORT, B(`height: 30px; border-radius: 8px; background: ${K.releve}; color: ${K.texte}; font-size: 12px; font-weight: 640; display: flex; align-items: center; justify-content: center; gap: 6px`, { g: 'forme' }, icone('fermer', 'currentColor', 14), 'Back to the beat'));

  // En haut : ses pas, qui jouent toujours.
  const y1 = (G.strip - 2) / 2;
  let fonds = '';
  const debut = E.vue.mesure * 16;
  for (let i = 0; i < 16 * Z.nm; i++) {
    const a = auPas(E.jeu, doc, f, debut + i, E.relanceMontree(debut + i));
    fonds += rec(Z.x(i), 0, Z.pw, G.strip, a && a.genre !== 'retrait' ? mel(K.ecran, c, 0.17) : i % 4 === 0 ? mel(K.ecran, K.panneau, 0.9) : K.ecran, 6);
  }
  const { b } = ondesDuFut(E, Z, f, Z.gl, G.strip - 6, y1);
  const pas = DA(`${abs(Z.x0, 0, Z.gl, G.strip)}; cursor: ns-resize; touch-action: none; overflow: hidden; border-radius: 6px`, { g: 'onde', aide: 'onde' }, svg(Z.gl, G.strip, fonds + b));

  // Le grand dessin : les couches une à une, la hauteur qui tombe, les pas du morceau derrière.
  const hh = G.h;
  const [y0, demi] = [hh / 2, G.demi];
  const couches = E.couches(f);
  const k = 1 / Math.max(couches.crete, 1e-6);
  const trace = (x, teinte, o, plein) => {
    if (!x) return '';
    const cols = [];
    for (let q = 0; q < w; q++) {
      const [a, z] = [Math.floor((G.ms(q) * FE) / 1000), Math.min(x.length, Math.ceil((G.ms(q + 1) * FE) / 1000) + 1)];
      if (a >= x.length) break;
      let [m, M] = [1, -1];
      for (let i = a; i < z; i++) {
        if (x[i] < m) m = x[i];
        if (x[i] > M) M = x[i];
      }
      if (m > M) [m, M] = [0, 0];
      cols.push([m * k, M * k]);
    }
    return `<path d="${cheminOnde(cols, 0, y0, demi)}" fill="${teinte}" stroke="${teinte}" stroke-width="${plein ? 1.6 : 1}" stroke-linejoin="round" opacity="${o}"></path>`;
  };
  let g = '';
  for (let i = 1; i < G.n; i++) {
    const x = G.x(i * E.msParPas);
    g += ligne(x, 6, x, hh - 6, i % 4 === 0 ? K.bord : K.filet, 1);
    if (i < 4 || i % 2 === 0) g += mot(x + 5, hh - 7, i === 1 ? '1 step' : String(i), K.discret, 10, 550);
  }
  for (const m of [5, 10, 20, 40]) {
    if (m > G.T * 0.6 || G.x(m) < 40) continue;
    g += ligne(G.x(m), hh - 14, G.x(m), hh - 6, K.creux, 1) + mot(G.x(m) + 4, hh - 7, `${m} ms`, K.eteint, 10, 550);
  }
  g += ligne(0, y0, w, y0, K.filet, 1);
  g += trace(couches.bruit, duBruit, corps ? 0.5 : 1) + trace(couches.corps, c, 1, true) + trace(couches.claque, K.blanc, 0.95);
  const poignees = E.poignees(G, v);
  // Le contour du corps : sa force au fil du temps, qu'on tire par son bout.
  if (corps) {
    const pts = [];
    const p = Math.pow(2, 0.015 * v['corps.courbe']);
    for (let x = 0; x <= w; x += 6) {
      const e = Math.exp(-6.9078 * Math.pow(G.ms(x) / v['corps.declin'], p)) * gainDe(v['corps.niveau']) * k;
      if (e < 0.004) break;
      pts.push([x, y0 - e * demi]);
    }
    if (pts.length > 2) g += trait(pts, mel(c, K.blanc, 0.5), 1.4, 'stroke-dasharray="1 5"');
    // La note qui tombe.
    const chute = Math.pow(2, v['corps.chute'] / 12) - 1;
    const pt = [];
    for (let x = 0; x <= w; x += 4) {
      const dt = 12 * Math.log2(1 + chute * Math.exp(-G.ms(x) / Math.max(v['corps.vitesse'], 0.5)));
      pt.push([x, G.yNote(dt)]);
    }
    g += trait(pt, K.citron, 1.8, 'stroke-dasharray="6 5"');
  }
  let dessus = '';
  for (const q of poignees) {
    const gauche_ = q.x > w - 150;
    dessus += DA(`position: absolute; left: ${f1(q.x - 13)}px; top: ${f1(q.y - 13)}px; width: 26px; height: 26px; cursor: ${q.curseur ?? 'move'}; touch-action: none; z-index: 4`, { g: 'poignee', m: q.id, nom: q.nom, aide: `p_${q.id}` },
      D(`position: absolute; left: 6px; top: 6px; width: 14px; height: 14px; box-sizing: border-box; border-radius: 50%; background: ${q.c}; border: 2.5px solid ${K.ecran}; box-shadow: 0 0 0 1.8px ${q.c}`),
      D(`position: absolute; ${gauche_ ? 'right' : 'left'}: 26px; top: ${q.dy ?? 4}px; height: 18px; padding: 0 6px; border-radius: 6px; background: ${voileDe(K.ecran, 0.86)}; display: flex; align-items: center; gap: 5px; pointer-events: none`, T(q.nom, 10.5, 680, q.c === K.discret ? K.second : q.c), T(q.dit, 10.5, 560, K.second)));
  }
  const dessin = DA(`${abs(Z.x0, G.y, w, hh)}; border-radius: 12px; background: ${K.ecran}; box-shadow: inset 0 0 0 1px ${K.filet}; overflow: hidden; touch-action: none`, { aide: 'dessin' }, svg(w, hh, g), dessus);

  // Dessous : de quoi est faite chaque couche.
  const cw = (w - 3 * 8) / 4;
  const presente = { corps, claque, bruit, couleur: v['couleur.saturation'] > 0 };
  const teintes = { corps: c, claque: K.blanc, bruit: duBruit, couleur: K.rouge };
  const cartes = COUCHES.map(([id, nom, choix], i) => {
    const on = presente[id];
    const niveau = id === 'couleur' ? v['couleur.saturation'] : on ? v[`${id}.niveau`] : 0;
    return D(`${abs(Z.x0 + i * (cw + 8), G.y + hh + 10, cw, G.bas)}; border-radius: 11px; background: ${K.panneau}; box-sizing: border-box; padding: 9px 11px; display: flex; flex-direction: column; justify-content: space-between`,
      D('display: flex; align-items: center; gap: 7px', D(`width: 8px; height: 8px; border-radius: 50%; box-sizing: border-box; ${on ? `background: ${teintes[id]}` : `border: 1.5px solid ${K.eteint}`}`), T(nom, 13, 690, on ? K.blanc : K.discret), RESSORT, T(on ? pc(niveau) : 'off', 11.5, 600, on ? K.legende : K.discret)),
      glissiere(niveau / 100, on ? teintes[id] : K.eteint, cw - 22, { h: 14, poignee: 10, a: { g: 'couche', m: id, nom: `${nom} level`, aide: `c_${id}` } }),
      segments(NOMS_ONDES[id], Math.round(v[`${id}.${choix}`]), { c: id === 'claque' || id === 'bruit' ? null : teintes[id], h: 24, taille: Z.grand ? 11 : 10.5, large: cw - 22, g: 'matiere', plus: { m: id } }));
  }).join('');
  const outil = (ic, t, a) => B(`height: ${(G.strip - 5) / 2}px; border-radius: 8px; background: ${K.panneau}; color: ${K.second}; display: flex; align-items: center; justify-content: center; gap: 5px; font-size: 10.5px; font-weight: 640`, a, icone(ic, 'currentColor', 13), t);
  const droite = D(`${abs(Z.xf, 0, Z.FL, h)}; display: flex; flex-direction: column; gap: 5px`, outil('de', 'Vary', { g: 'varier', aide: 'varier' }), outil('coche', 'Keep', { g: 'garder', aide: 'garder' }),
    D('height: 0'), D(`flex: 1 1 0; border-radius: 10px; background: ${K.panneau}; display: flex; flex-direction: column; align-items: center; padding: 10px 0 8px; gap: 6px`, DA('cursor: ns-resize; touch-action: none', { g: 'fader', f, nom: `${FUTS[f]} level`, aide: 'niveau' }, fader(d.niveau, c, h - G.strip - 56, 44)), T(db(d.niveau), 11, 620, K.second)));
  return D(abs(0, Z.yo, Z.iw, h), gauche, pas, dessin, cartes, droite);
}

// --- Dessous : les pistes ------------------------------------------------------------------------------------------------

const PISTES = [
  { nom: 'Chords', son: 'Super scie', c: K.rose, vol: -12.4, niv: 0.42, echo: 18, rev: 34, pano: 0 },
  { nom: 'Bass', son: 'Bitume', c: K.bleu, vol: -6.2, niv: 0.58, echo: 0, rev: 4, pano: 0 },
  { nom: 'Arp', son: 'Vipère', c: K.vert, vol: -14.0, niv: 0.36, echo: 42, rev: 22, pano: -18 },
  { nom: 'Melody', son: 'Rasoir', c: K.violet, vol: -9.6, niv: 0.3, echo: 36, rev: 28, pano: 12 },
  { nom: 'Drums', son: 'Béton', c: K.cyan, vol: -1.0, niv: 0.78, echo: 0, rev: 8, pano: 0 },
];
function motifDePiste(E, k, w, h) {
  let b = '';
  const r = (p, d, y, hh, o) => (b += rec((p * w) / 64, 2 + y * (h - 4), Math.max((d * w) / 64 - 1, 1.2), hh, PISTES[k].c, 0.8, o));
  if (k === 0) for (let m = 0; m < 4; m++) for (const [p, d] of [[2, 1], [5, 1], [10, 2]]) for (let q = 0; q < 3; q++) r(m * 16 + p, d, 0.15 + q * 0.28, 4, 0.9);
  if (k === 1) for (let p = 0; p < 64; p++) if (p % 4 !== 0) r(p, 1, p % 16 === 14 ? 0.35 : 0.72, 3, p % 2 ? 0.55 : 1);
  if (k === 2) for (let p = 0; p < 64; p++) if (p % 16 !== 7) r(p, 1, 0.85 - ((p * 3) % 8) * 0.11, 2.5, 0.9);
  if (k === 3) for (const [p, d, y] of [[0, 3, 0.4], [6, 2, 0.25], [12, 3, 0.55], [16, 6, 0.4], [32, 3, 0.4], [38, 2, 0.15], [44, 3, 0.3], [48, 10, 0.55]]) r(p, d, y, 3, 1);
  if (k === 4)
    for (let f = 0; f < 8; f++) {
      if (E.doc.futs[f].muet) continue;
      for (let p = 0; p < 64; p++) {
        const a = auPas(E.jeu, E.doc, f, p);
        if (a && a.genre !== 'retrait') b += rec((p * w) / 64, 2 + (f * (h - 4)) / 8, w / 64 - 0.6, (h - 4) / 8 - 0.7, K.cyan, 0.5, a.v > 0.8 ? 1 : 0.6);
      }
    }
  return b;
}
const numero = (t, c) => D(`width: 18px; height: 18px; border-radius: 6px; background: ${c}; color: ${K.encre}; font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex: none`, t);

function bandeDesPistes(E, Z) {
  const { doc } = E;
  const w = Z.pistes.w - 28;
  const place = div(w - 8 * CG - 116, 8);
  let b = '';
  PISTES.forEach((p, k) => {
    const ici = k === 4;
    const coupe = k === 1 && doc.basse.muet;
    const son = k === 4 ? E.nomDuKit : p.son;
    const h = 112;
    const hf = h - 20;
    const y = 2 + (hf - 13) * placeDb(p.vol);
    let fd = rec(8, 2, 4, hf - 4, K.ecran, 2) + rec(8, y + 4, 4, Math.max(hf - 6 - y, 0), coupe ? K.eteint : p.c, 2) + rec(1, y, 18, 9, K.ivoire, 3) + ligne(4.5, y + 4.5, 14.5, y + 4.5, K.ivoire_ombre, 1.4);
    const n = Math.floor((hf - 4) / 4);
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1);
      const on = E.vue.joue && !coupe && (k === 4 || k === 1) && q <= p.niv;
      fd += rec(23, hf - 2 - (i + 1) * 4 + 1, 4, 3, on ? (q > 0.93 ? K.rouge : q > 0.8 ? K.citron : K.vert) : K.releve, 1);
    }
    b += D(`position: relative; width: ${place}px; height: ${h}px; border-radius: 12px; box-sizing: border-box; padding: 10px; background: ${ici ? K.releve : K.panneau}; ${ici ? `box-shadow: inset 0 0 0 1px ${K.bord}` : ''}; flex: none; display: flex; gap: 6px`,
      ici ? D(`position: absolute; left: 12px; right: 12px; top: 0; height: 3px; border-radius: 0 0 3px 3px; background: ${p.c}`) : '',
      D('flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: space-between',
        PILE(3, RANG(7, numero(String(k + 1), coupe ? K.eteint : p.c), T(p.nom, 13, ici ? 720 : 640, coupe ? K.discret : ici ? K.blanc : K.texte)), T(son, 11, 520, K.legende)),
        D(`height: 28px; border-radius: 7px; background: ${K.ecran}; overflow: hidden`, svg(place - 56, 28, motifDePiste(E, k, place - 56, 28), coupe ? 'opacity: .35' : '')),
        D('display: flex; align-items: center; gap: 5px', boutonMS('M', coupe, K.rouge, k === 1 ? { g: 'basse', nom: 'Mute Bass', aide: 'basse' } : { nom: `Mute ${p.nom}` }), boutonMS('S', false, K.citron, { nom: `Solo ${p.nom}` }), RESSORT, place < 132 ? '' : T(nb(p.vol, 1), 11, 580, K.legende))),
      D('flex: none', svg(27, hf, fd)));
  });
  for (let k = 5; k < 8; k++)
    b += D(`width: ${place}px; height: 112px; border-radius: 12px; box-sizing: border-box; border: 1.5px dashed ${K.creux}; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; color: ${K.discret}`, icone('plus', 'currentColor', 15), T(`Track ${k + 1}`, 11, 600, K.discret));
  const y = 2 + 79 * placeDb(0);
  let fd = rec(8, 2, 4, 88, K.ecran, 2) + rec(8, y + 4, 4, 86 - y, K.ivoire, 2) + rec(1, y, 18, 9, K.ivoire, 3) + ligne(4.5, y + 4.5, 14.5, y + 4.5, K.ivoire_ombre, 1.4);
  for (const dx of [23, 29]) for (let i = 0; i < 22; i++) fd += rec(dx, 90 - (i + 1) * 4 + 1, 4, 3, E.vue.joue && i / 21 <= 0.76 ? (i / 21 > 0.8 ? K.citron : K.vert) : K.releve, 1);
  b += D(`flex: 1 1 0; height: 112px; border-radius: 12px; box-sizing: border-box; padding: 10px; background: ${K.panneau}; display: flex; justify-content: space-between`, D('display: flex; flex-direction: column; justify-content: space-between', T('Master', 13, 640), T('0.0', 11, 580, K.legende)), svg(34, 92, fd));
  return D(`width: ${Z.pistes.w}px; height: ${Z.pistes.h}px; box-sizing: border-box; border-radius: 14px; background: ${K.facade}; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px`,
    D('display: flex; align-items: center; gap: 10px; height: 26px; flex: none', CAP('Tracks'), T('5 of 8', 11, 500, K.legende), RESSORT, sceneDeLaBande(), bouton('Mixer', { ic: 'haut', c: K.blanc, h: 26, taille: 11, a: { g: 'mixage', aide: 'mixage' } })),
    D(`display: flex; gap: ${CG}px`, b));
}
const sceneDeLaBande = () => D(`height: 26px; padding: 0 9px; border-radius: 8px; background: ${K.releve}; display: flex; align-items: center; gap: 6px`, T('Scene', 11, 560, K.legende), T('Drop', 11.5, 680), icone('bas', K.legende, 11));
