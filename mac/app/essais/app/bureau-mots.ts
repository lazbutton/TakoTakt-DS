// Le détecteur de mots de la nouvelle fenêtre (S660), comme celui de la maquette (outils/maquettes_bureau/essai.mjs, « mots ») :
// chaque mot que la toile écrit, avec sa place, son lieu et ce qui le coupe. Du code pour la page : « mots() » redessine tout
// et rend ce qui ne va pas ; « cout() », ce que coûte une image, en millisecondes.
import { UNITES } from '../../src/interface/textes/compose-valeurs';
import { ICI } from './bureau';
import { ETALON } from './vitesse';

export interface Releve {
  /** Combien l'interface en a écrit, dessins à part. */
  readonly combien: number;
  /** Un mot coupé par sa zone, ou qui sort de la fenêtre ; deux mots l'un sur l'autre. */
  readonly mots: readonly string[];
  readonly cibles: readonly string[];
  /** Un cadre de survol qui traverse un mot, ou que sa zone coupe. */
  readonly cadres: readonly string[];
  readonly tout: number;
  readonly image: number;
  /** Ce que vaut la machine au même moment (vitesse.ts). */
  readonly etalon: number;
}
/** Les cases d'une grille, et ce qui n'est fait que pour être tiré le long d'une ligne, échappent aux 24 points. */
export const DETECTEUR = `(() => {
  const { ecran } = ${ICI};
  const etalonner = ${ETALON};
  // Une unité va avec son nombre (S807) : juste après lui, plus petite que lui, sur la même ligne de pied. Elle a droit à moins
  // d'air qu'un mot, jamais à moins de deux points ; tout le reste garde la règle.
  const unites = new Set(${JSON.stringify(Object.values(UNITES))});
  const estSonUnite = (a, b, air) =>
    /^[+-]?[\\d.]+$/.test(a.s) && unites.has(b.s) && b.h < 0.75 * a.h && a.zone[0].nom === b.zone[0].nom && Math.abs(a.y + a.h - b.y - b.h) < 1.6 && air >= 2;
  let L = null, zone = null;
  const brancher = () => {
    const T = ecran.toile;
    if (T === null || T.branchee) return;
    T.branchee = true;
    const zoneDe = T.zone.bind(T);
    T.zone = (b, air, faire) => zoneDe(b, air, () => { zone = [b, air]; try { faire(); } finally { zone = null; } });
    // Un dessin muet note ses mots sans les tracer, et ne le dit plus quand il finit : on s'en souvient.
    let muet = false, sans = false;
    Object.defineProperty(T.dalle, 'sansTexte', { get: () => sans, set: (x) => { sans = x; muet ||= x; } });
    const vueDe = T.vueDeDessin.bind(T);
    T.vueDeDessin = (pose) => { const v = vueDe(pose); muet = false; return v; };
    for (const [nom, v] of [['mot', T.crayon], ['dessin', T.dalle]]) {
      const finir = v.finir.bind(v);
      v.finir = () => {
        if (L !== null && zone !== null)
          for (const m of v.textes) {
            const s = String(m.s).trim();
            if (s === '' || (nom === 'dessin' && muet)) continue;
            const z = v.z, x = T.x + v.ox + m.x * z, y = T.y + v.oy + m.y * z;
            // Trois points de blanc finissent chaque mot : ils ne se voient pas.
            L.push({ s, x, y, l: m.l * z - z, h: m.h * z, sorte: nom, zone });
          }
        return finir();
      };
    }
  };
  window.releverLesMots = (sauf) => {
    brancher();
    L = []; ecran.rangees = ''; ecran.image();
    const { L: W, H } = ecran.place, dit = [], T = 0.6;
    // Un panneau posé par-dessus, et qui prend la souris sur tout son fond, cache ce qu'il couvre : ces mots-là ne se voient pas.
    const devant = [...ecran.posees.values()].filter((p) => p.z.dessus === true && p.cibles.some((q) => q.l >= p.z.l - T && q.h >= p.z.h - T)).map((p) => p.z);
    const couvert = (m, z) => m.zone[0].dessus !== true && m.x + m.l / 2 > z.x && m.x + m.l / 2 < z.x + z.l && m.y + m.h / 2 > z.y && m.y + m.h / 2 < z.y + z.h;
    const M = L.filter((m) => !devant.some((z) => couvert(m, z))); L = null;
    for (const m of M) {
      const [b, [g, h, d, z]] = m.zone;
      if (m.x < -T || m.y < -T || m.x + m.l > W + T || m.y + m.h > H + T) dit.push(m.s + ' sort de la fenêtre');
      else if (m.sorte === 'mot' && (m.x < b.x - g - T || m.x + m.l > b.x + b.l + d + T || m.y < b.y - h - T || m.y + m.h > b.y + b.h + z + T)) dit.push(m.s + ' est coupé (' + b.nom + ')');
    }
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const [a, b] = [M[i], M[j]];
      if (a.sorte === 'dessin' && b.sorte === 'dessin') continue;
      // Un dessin repasse parfois sur son propre mot : le même, à la même place.
      if (a.s === b.s && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1) continue;
      if (Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x) > T && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > T) dit.push(a.s + ' × ' + b.s + ' (' + a.zone[0].nom + ')');
    }
    // Côte à côte sur la même ligne, il faut entre deux mots plus d'air qu'une espace, large comme une lettre est haute : sinon ils n'en font qu'un.
    for (let i = 0; i < M.length; i++) for (let j = 0; j < M.length; j++) {
      const [a, b] = [M[i], M[j]];
      if (i === j || a.sorte === 'dessin' || b.sorte === 'dessin') continue;
      const haut = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), air = b.x - (a.x + a.l);
      if (haut > 0.6 * Math.min(a.h, b.h) && air > -T && air < 0.95 * Math.min(a.h, b.h, 7.5) && !estSonUnite(a, b, air)) dit.push(a.s + ' colle à ' + b.s + ' (' + a.zone[0].nom + ', ' + air.toFixed(1) + ')');
    }
    // Le filet du survol entoure ce qui se touche : aucun de ses bords ne passe sur un mot, et sa zone ne le coupe pas.
    const cadres = [];
    for (const p of ecran.posees.values()) for (const q of p.cibles) {
      if (q.nue === true) continue;
      const [g, h, d, z] = p.z.air ?? [0, 0, 0, 0], b = p.z;
      const [x0, y0, x1, y1] = [q.x + 1, q.y + 1, q.x + q.l - 1, q.y + q.h - 1];
      if (x0 < b.x - g - T || y0 < b.y - h - T || x1 > b.x + b.l + d + T || y1 > b.y + b.h + z + T) cadres.push(q.nom + ' : son cadre est coupé (' + b.nom + ')');
      for (const m of M) {
        // Devant un panneau, ce qu'il cache de ce qui est dessous ne se voit pas : ses cadres n'y passent pas.
        if (m.sorte !== 'mot' || (devant.includes(p.z) && m.zone[0] !== p.z && m.zone[0].dessus !== true)) continue;
        const [a0, a1, c0, c1] = [m.x, m.x + m.l, m.y, m.y + m.h];
        const cote = (x) => x > a0 - 1.2 && x < a1 + 1.2 && Math.min(y1, c1) - Math.max(y0, c0) > 1;
        const barre = (y) => y > c0 - 0.4 && y < c1 + 0.4 && Math.min(x1, a1) - Math.max(x0, a0) > 1;
        if (cote(x0) || cote(x1) || barre(y0) || barre(y1)) cadres.push(q.nom + ' : son cadre passe sur ' + m.s);
      }
    }
    const s = ecran.place.s, cibles = [];
    for (const q of ecran.cibles) {
      const [x, y, l, h] = [q.x * s, q.y * s, q.l * s, q.h * s];
      if (x < -0.5 || y < -0.5 || x + l > innerWidth + 0.5 || y + h > innerHeight + 0.5) cibles.push(q.nom + ' sort de la fenêtre');
      else if (Math.min(l, h) < 23.95) cibles.push(q.nom + ' ' + l.toFixed(1) + ' × ' + h.toFixed(1));
    }
    const mesurer = (avant, fois) => { avant(); ecran.image(); let t = []; for (let i = 0; i < fois; i++) { avant(); const de = performance.now(); ecran.image(); t.push(performance.now() - de); } t.sort((a, b) => a - b); return +t[Math.floor(fois / 2)].toFixed(2); };
    const tout = mesurer(() => { ecran.rangees = ''; }, 7), image = Math.min(...Array.from({ length: 3 }, () => mesurer(() => {}, 5)));
    const etalon = Math.min(etalonner(), etalonner(), etalonner());
    return { etalon, combien: M.filter((m) => m.sorte === 'mot').length, mots: [...new Set(dit)], cibles: [...new Set(cibles)], cadres: [...new Set(cadres)], tout, image };
  };
})()`;
