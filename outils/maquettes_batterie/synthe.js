// TakoTakt Atelier, la batterie repensée : le son d'un coup, pour la maquette jouable.
//
// C'est mac/moteur/src/batterie/coup.cpp, refait en JavaScript, loi par loi : le corps, la claque et le bruit à deux
// fois la fréquence de la carte (le moteur : huit), la saturation sans repliement du premier ordre, puis l'écrasement,
// les graves, les aigus et le volume. Assez proche pour juger une forme ou un geste, pas pour juger le moteur.
//
//   rendreCoup(reglages, 48000)                        { g, d } : les deux côtés, à la vélocité pleine
//   rendreCoup(reglages, 48000, { seule: 'corps' })    une couche seule, avant la saturation (le dessin)
//
// « reglages » : les identifiants du registre, sans le préfixe « fut_ » (corps.accord, bruit.niveau…), dans leur unité.

const SOIXANTE = 6.907755278982137; // 60 dB par déclin
const FIN_X = 1.25; // une couche s'arrête à −75 dB (le moteur : −100)
const METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
const DEUX_PI = 2 * Math.PI;

const gainDe = (n) => n * n * 1e-4;
const pousseDe = (s) => 16 * s * s * 1e-4;
const sinusT = (x) => Math.sin(DEUX_PI * x);

function carre(p, pas) {
  const bord = (t) => {
    if (t < pas) {
      const u = t / pas;
      return u + u - u * u - 1;
    }
    if (t > 1 - pas) {
      const u = (t - 1) / pas;
      return u * u + u + u + 1;
    }
    return 0;
  };
  const q = p < 0.5 ? p + 0.5 : p - 0.5;
  return (p < 0.5 ? 1 : -1) + bord(p) - bord(q);
}
const triangle = (p) => (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4);

function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

// La saturation et sa primitive, genre par genre : lampe, bande, diode, dure.
const BIAIS = 0.35;
const lnCosh = (x) => {
  const a = Math.abs(x);
  return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2;
};
function courbe(g, x) {
  if (g === 0) return Math.tanh(x + BIAIS) - Math.tanh(BIAIS);
  if (g === 1) return x / Math.sqrt(1 + x * x);
  if (g === 2) return x > 0 ? -Math.expm1(-x) : Math.expm1(0.5 * x) * 2;
  const a = Math.min(1.5, Math.max(-1.5, x));
  return a - a * a * a * (4 / 27);
}
function primitive(g, x) {
  if (g === 0) return lnCosh(x + BIAIS) - x * Math.tanh(BIAIS);
  if (g === 1) return Math.sqrt(1 + x * x);
  if (g === 2) return x > 0 ? x + Math.exp(-x) : 4 * Math.exp(0.5 * x) - 2 * x - 3;
  const a = Math.abs(x);
  const b = Math.min(a, 1.5);
  const c = b * b;
  return 0.5 * c - (c * c) / 27 + (a - b);
}

// Un demi-bande de 23 coefficients : monter à deux fois la fréquence, et en revenir.
const DEMI = (() => {
  const n = 23;
  const c = (n - 1) / 2;
  const h = new Float64Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const x = i - c;
    const w = 0.42 + 0.5 * Math.cos((Math.PI * x) / (c + 1)) + 0.08 * Math.cos((DEUX_PI * x) / (c + 1));
    h[i] = (x === 0 ? 0.5 : Math.sin((Math.PI * x) / 2) / (Math.PI * x)) * w;
    s += h[i];
  }
  return h.map((v) => v / s);
})();
function monter(x) {
  const n = x.length;
  const y = new Float64Array(2 * n);
  const c = 11;
  for (let i = 0; i < 2 * n; i++) {
    let s = 0;
    for (let k = (i + c) & 1; k < 23; k += 2) {
      const j = (i + c - k) >> 1;
      if (j >= 0 && j < n) s += DEMI[k] * x[j];
    }
    y[i] = 2 * s;
  }
  return y;
}
function descendre(x) {
  const n = x.length >> 1;
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < 23; k++) {
      const j = 2 * i + 11 - k;
      if (j >= 0 && j < x.length) s += DEMI[k] * x[j];
    }
    y[i] = s;
  }
  return y;
}

/** Ce que dure ce son, en millisecondes : la plus longue de ses couches, jusqu'à −75 dB. */
function dureeDuCoup(v, plafond = 2000) {
  let d = 20;
  if (v['corps.actif'] >= 0.5 && v['corps.niveau'] > 0) {
    const p = Math.pow(2, 0.015 * v['corps.courbe']);
    const plus = v['corps.second'] > 0 ? Math.max(1, v['corps.second_declin'] / 100) : 1;
    d = Math.max(d, v['corps.declin'] * plus * Math.pow(FIN_X, 1 / p));
  }
  if (v['claque.actif'] >= 0.5 && v['claque.niveau'] > 0) d = Math.max(d, v['claque.retard'] + v['claque.duree'] * FIN_X);
  if (v['bruit.actif'] >= 0.5 && v['bruit.niveau'] > 0)
    d = Math.max(d, (v['bruit.eclats'] - 1) * v['bruit.ecart'] + v['bruit.declin'] * FIN_X);
  return Math.min(d + 6, plafond);
}

function rendreCoup(v, fs, options = {}) {
  const { seule = null, graine = 1 } = options;
  const n = Math.ceil((dureeDuCoup(v) * fs) / 1000);
  const F = 2;
  const fh = fs * F;
  const parMs = fs / 1000;
  const hg = new Float64Array(n * F);
  const large = v['bruit.stereo'] > 0 && v['bruit.actif'] >= 0.5 && v['bruit.niveau'] > 0 && (seule === null || seule === 'bruit');
  const veut = (c) => (seule === null || seule === c) && v[`${c}.actif`] >= 0.5 && v[`${c}.niveau`] > 0;
  const force = Math.sqrt(fs / 32768);

  // --- Le corps : une note qui tombe, un second son, de la FM.
  if (veut('corps')) {
    const onde = Math.round(v['corps.onde']);
    const chute = Math.pow(2, v['corps.chute'] / 12) - 1;
    const niveau = gainDe(v['corps.niveau']);
    const second = 0.01 * v['corps.second'];
    const g1 = Math.min(1, 2 - 2 * second);
    const g2 = Math.min(1, 2 * second);
    const kx = Math.exp(-1 / (Math.max(v['corps.vitesse'], 0.05) * parMs * F));
    const p = Math.pow(2, 0.015 * v['corps.courbe']);
    const dx1 = 1 / (Math.max(v['corps.declin'], 1) * parMs * F);
    const dx2 = 1 / (Math.max((v['corps.declin'] * v['corps.second_declin']) / 100, 1) * parMs * F);
    const forme = (ph) => {
      const q = ph - Math.floor(ph);
      return onde === 0 ? sinusT(q) : onde === 2 ? carre(q, 0.004) : triangle(q);
    };
    let ph1 = v['corps.phase'] / 360;
    let ph2 = 0;
    let exces = 1;
    let x1 = 0;
    let x2 = 0;
    const fm = 0.01 * v['corps.fm'];
    const rapport = v['corps.rapport'];
    const accord = v['corps.accord'] / fh;
    for (let i = 0; i < hg.length; i++) {
      const inc = accord * (1 + chute * exces);
      exces *= kx;
      const y1 = p === 1 ? x1 : Math.pow(x1, p);
      const y2 = p === 1 ? x2 : Math.pow(x2, p);
      if (y1 > FIN_X && (g2 === 0 || y2 > FIN_X)) break;
      const a1 = niveau * g1 * Math.exp(-SOIXANTE * y1);
      let ph = ph1;
      if (fm > 0) ph += fm * 0.8 * Math.exp(-0.7 * SOIXANTE * x2) * sinusT(ph2);
      let y = a1 * forme(ph);
      if (g2 > 0) y += niveau * g2 * Math.exp(-SOIXANTE * y2) * forme(ph2);
      hg[i] += y;
      ph1 += inc;
      ph2 += rapport * inc;
      x1 += dx1;
      x2 += dx2;
    }
  }

  // --- La claque : un clic, du bois, du métal ou du souffle, et son coupe-bas.
  if (veut('claque')) {
    const sorte = Math.round(v['claque.sorte']);
    const durete = 0.01 * v['claque.durete'];
    const duree = Math.max(v['claque.duree'], 1);
    const hauteur = v['claque.hauteur'];
    const niveau = gainDe(v['claque.niveau']);
    const attaque = (1 - durete) * 0.3 * duree * parMs * F;
    const debut = Math.round(v['claque.retard'] * parMs * F);
    const kHaut = Math.exp((-DEUX_PI * v['claque.coupe_bas']) / fh);
    const kBas = 1 - Math.exp((-DEUX_PI * hauteur) / fh);
    const inc = Math.min(hauteur / fh, 0.2);
    const kc = Math.exp(-1 / ((duree * parMs * F) / 12));
    let souffle = null;
    if (sorte === 3) {
      const des = hasard(77);
      const t = new Float64Array(Math.min(n, Math.ceil(duree * FIN_X * parMs) + 8));
      for (let i = 0; i < t.length; i++) t[i] = force * des();
      souffle = monter(t);
    }
    let p1 = 0;
    let p2 = 0;
    let exces = 1;
    let clp = 0;
    let chp = 0;
    const dx = 1 / (duree * parMs * F);
    let x = 0;
    for (let i = debut, k = 0; i < hg.length && x < FIN_X; i++, k++, x += dx) {
      const env = Math.exp(-SOIXANTE * x);
      let y;
      if (sorte === 3) {
        clp += kBas * ((souffle[k] ?? 0) - clp);
        y = 2 * clp;
      } else if (sorte === 0) {
        exces *= kc;
        y = sinusT(p1);
        const f = 3 * durete;
        if (f > 0) y *= (1 + f) / (1 + f * Math.abs(y));
        p1 += Math.min(inc * (1 + 3 * durete * exces), 0.2);
      } else if (sorte === 1) {
        y = (1 - 0.4 * durete) * sinusT(p1) + 1.2 * durete * env * sinusT(p2);
        p1 += inc;
        p2 += Math.min(1.52 * inc, 0.2);
      } else {
        y = sinusT(p1 + (0.15 + 0.85 * durete) * env * sinusT(p2));
        p1 += inc;
        p2 += Math.min(1.4142 * inc, 0.2);
      }
      y *= niveau * env * (attaque > 0 ? Math.min(1, k / attaque) : 1);
      chp = kHaut * chp + (1 - kHaut) * y;
      hg[i] += y - chp;
    }
  }
  const hd = large ? Float64Array.from(hg) : null;

  // --- Le bruit : blanc, rose ou métal, son filtre, ses éclats et sa traîne.
  if (veut('bruit')) {
    const sorte = Math.round(v['bruit.sorte']);
    const genre = Math.round(v['bruit.filtre']);
    const eclats = Math.min(4, Math.max(1, Math.round(v['bruit.eclats'])));
    const ecart = v['bruit.ecart'] * parMs;
    const debutTraine = (eclats - 1) * ecart;
    const attaque = v['bruit.attaque'] * parMs;
    const traine = eclats > 1 ? 0.01 * v['bruit.traine'] : 1;
    const niveau = 10 * gainDe(v['bruit.niveau']);
    const m = Math.min(n, Math.ceil(debutTraine + v['bruit.declin'] * FIN_X * parMs) + 8);
    const env = new Float64Array(m + 1);
    for (let i = 0; i <= m; i++) {
      let e = 0;
      if (eclats > 1) {
        const k = Math.min(Math.floor(i / ecart), eclats - 1);
        const x = (i - k * ecart) / (2.7631 * ecart);
        e = x < FIN_X ? Math.exp(-SOIXANTE * x) : 0;
      }
      if (i >= debutTraine) {
        const x = (i - debutTraine) / (Math.max(v['bruit.declin'], 1) * parMs);
        e += traine * (x < FIN_X ? Math.exp(-SOIXANTE * x) : 0);
      }
      env[i] = niveau * (i < attaque ? (e * i) / attaque : e);
    }
    const q = 0.25 * Math.pow(2, v['bruit.reso'] / 12.5);
    const t = Math.tan(Math.PI * Math.min(v['bruit.coupure'] / fh, 0.45));
    const fk = 1 / q;
    const a1 = 1 / (1 + t * (t + fk));
    const a2 = t * a1;
    const a3 = t * a2;
    const norme = 1 / Math.sqrt(Math.max(1, q));
    const [m0, m1, m2] =
      genre === 0 ? [0, 0, norme] : genre === 1 ? [0, fk, 0] : genre === 2 ? [norme, -norme * fk, -norme] : [1, -fk, 0];
    const mele = 0.01 * v['bruit.mele'];
    const souffler = (cote) => {
      const des = hasard(graine * 101 + cote * 7919 + 13);
      const s = new Float64Array(m);
      for (let i = 0; i < m; i++) s[i] = force * des();
      if (sorte === 1) {
        const etat = new Float64Array(7);
        const pole = Array.from({ length: 7 }, (_, k) => 1 - Math.exp((-DEUX_PI * Math.min(10 * 4 ** k, 0.49 * fs)) / fs));
        const poids = Array.from({ length: 7 }, (_, k) => 1.55 * Math.pow(2, 1.7 - k));
        for (let i = 0; i < m; i++) {
          let y = 0;
          for (let k = 0; k < 7; k++) {
            etat[k] += pole[k] * (s[i] - etat[k]);
            y += poids[k] * etat[k];
          }
          s[i] = y;
        }
      }
      return monter(s);
    };
    const milieu = souffler(0);
    const cote = large ? souffler(1) : null;
    if (sorte === 2) {
      const k = Math.pow(2, v['bruit.accord'] / 12) / fh;
      const ph = new Float64Array(6);
      const fort = (1 - mele) * (5000 / 32768);
      for (let i = 0; i < milieu.length; i++) {
        let pairs = 0;
        let impairs = 0;
        for (let o = 0; o < 6; o++) {
          const inc = METAL[o] * k;
          const y = carre(ph[o], inc);
          if (o % 2 === 0) pairs += y;
          else impairs += y;
          ph[o] += inc;
          if (ph[o] >= 1) ph[o] -= 1;
        }
        milieu[i] = mele * milieu[i] + fort * (pairs + impairs);
        if (cote !== null) cote[i] = mele * cote[i] + fort * (pairs - impairs);
      }
    }
    const st = 0.01 * v['bruit.stereo'] * (Math.PI / 4);
    const cs = large ? Math.cos(st) : 1;
    const sn = large ? Math.sin(st) : 0;
    for (let c = 0; c < (large ? 2 : 1); c++) {
      const vers = c === 0 ? hg : hd;
      const sc = c === 0 ? sn : -sn;
      let ic1 = 0;
      let ic2 = 0;
      for (let j = 0; j < milieu.length && j < vers.length; j++) {
        const x = cote !== null ? cs * milieu[j] + sc * cote[j] : milieu[j];
        const v3 = x - ic2;
        const v1 = a1 * ic1 + a2 * v3;
        const v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        const i = j >> 1;
        const e = j & 1 ? 0.5 * (env[i] + env[i + 1]) : env[i];
        vers[j] += e * (m0 * x + m1 * v1 + m2 * v2);
      }
    }
  }
  if (seule !== null) return { g: Float32Array.from(descendre(hg)), d: null };

  // --- La couleur : la saturation, puis l'écrasement, les graves, les aigus, le volume et le pano.
  const couleur = v['couleur.actif'] >= 0.5;
  if (couleur && v['couleur.saturation'] > 0) {
    const genre = Math.round(v['couleur.genre']);
    const pousse = pousseDe(Math.max(v['couleur.saturation'], 0.1));
    const course = 0.5 * (courbe(genre, pousse) - courbe(genre, -pousse));
    for (const x of hd === null ? [hg] : [hg, hd]) {
      let u1 = pousse * x[0];
      let f1 = primitive(genre, u1);
      for (let j = 0; j < x.length; j++) {
        const u = pousse * x[j];
        const f = primitive(genre, u);
        const du = u - u1;
        x[j] = (Math.abs(du) < 1e-5 ? courbe(genre, 0.5 * (u + u1)) : (f - f1) / du) / course;
        u1 = u;
        f1 = f;
      }
    }
  }
  const g = descendre(hg);
  const d = hd === null ? null : descendre(hd);
  const canaux = d === null ? [g] : [g, d];
  if (couleur) {
    const pole = (hz) => 1 - Math.exp((-DEUX_PI * hz) / fs);
    const [kg, ka, kc] = [pole(120), pole(5000), pole(5)];
    const monte = 1 - Math.exp(-1 / (0.3 * parMs));
    const descend = 1 - Math.exp(-1 / (60 * parMs));
    const gg = Math.pow(10, v['couleur.graves'] / 20) - 1;
    const ga = Math.pow(10, v['couleur.aigus'] / 20) - 1;
    const c5 = Math.min(1, 0.2 * v['couleur.saturation']);
    const ecrase = v['couleur.ecrase'];
    const continu = [0, 0];
    const grave = [0, 0];
    const aigu = [0, 0];
    let suit = 1;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < canaux.length; c++) {
        continu[c] += kc * (c5 * canaux[c][i] - continu[c]);
        canaux[c][i] -= continu[c];
      }
      let k = 1;
      if (ecrase > 0) {
        const fort = Math.max(Math.abs(g[i]), d === null ? 0 : Math.abs(d[i]));
        suit += (fort > suit ? monte : descend) * (fort - suit);
        k = Math.pow(Math.max(suit, 0.01), -0.0075 * ecrase);
      }
      for (let c = 0; c < canaux.length; c++) {
        const x = k * canaux[c][i];
        grave[c] += kg * (x - grave[c]);
        aigu[c] += ka * (x - aigu[c]);
        canaux[c][i] = x + gg * grave[c] + ga * (x - aigu[c]);
      }
    }
  }
  const volume = 0.7 * gainDe(v['couleur.volume']);
  const pano = 0.01 * v['couleur.pano'];
  const fin = Math.min(n, Math.round(4 * parMs)); // la toute fin s'efface en 4 ms
  const sortie = (s, gain) => {
    const r = new Float32Array(n);
    for (let i = 0; i < n; i++) r[i] = s[i] * gain * (i >= n - fin ? (n - i) / fin : 1);
    return r;
  };
  if (d === null && pano === 0) return { g: sortie(g, volume), d: null };
  return { g: sortie(g, volume * (pano > 0 ? 1 - pano : 1)), d: sortie(d ?? g, volume * (pano < 0 ? 1 + pano : 1)) };
}

/** Ce qu'on entend d'un son, en chiffres : son énergie, quand il ne reste que −30 dB d'elle, où est son centre. */
function mesurerCoup(s, fs) {
  const x = s.g;
  const n = x.length;
  let total = 0;
  for (let i = 0; i < n; i++) total += x[i] * x[i];
  let reste = total;
  let i30 = n - 1;
  for (let i = 0; i < n; i++) {
    reste -= x[i] * x[i];
    if (reste < total * 1e-3) {
      i30 = i;
      break;
    }
  }
  // Le centre du spectre : la racine du rapport des énergies de la pente et du son (sans transformée).
  let pente = 0;
  for (let i = 1; i < n; i++) pente += (x[i] - x[i - 1]) ** 2;
  const centre = (fs / Math.PI) * Math.asin(Math.min(1, 0.5 * Math.sqrt(pente / Math.max(total, 1e-12))));
  let crete = 0;
  for (let i = 0; i < n; i++) crete = Math.max(crete, Math.abs(x[i]));
  return { energie: total / fs, duree: (1000 * i30) / fs, centre, crete };
}

if (typeof module !== 'undefined') module.exports = { rendreCoup, mesurerCoup, dureeDuCoup };
