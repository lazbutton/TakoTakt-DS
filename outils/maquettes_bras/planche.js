// Des planches : plusieurs iPhone côte à côte, chacun dans un état. `window.planche(liste, colonnes, d)` ; planches.mjs photographie.
import { APPAREIL, composer, donnerSons, neuf, preparer } from './app.js';
import * as Mo from './morceau.js';
import { SONS } from './sons.js';
import { poser } from './etats.js';
await preparer(); donnerSons(SONS); const hote = document.getElementById('p'), DEPART = JSON.stringify(Mo.M);
window.planche = (liste, colonnes, d = 2, taille = null) => {
  hote.replaceChildren(); hote.style.gridTemplateColumns = `repeat(${colonnes}, auto)`; const bilan = [];
  for (const [nom, titre = '', mots = '', sens = 'debout'] of liste) {
    Mo.remettre(JSON.parse(DEPART)); const S = neuf(); poser(S, nom); const T = taille ?? APPAREIL[sens], f = document.createElement('figure'), tel = document.createElement('div'), c = document.createElement('canvas'), R_ = taille ? 0 : 52;
    tel.className = 'tel'; tel.style.cssText = `width:${T.w}px;height:${T.h}px;border-radius:${R_}px`; c.width = T.w * d; c.height = T.h * d; c.style.cssText = `width:${T.w}px;height:${T.h}px;border-radius:${R_}px`; let R; try { R = composer(c.getContext('2d', { alpha: false }), S, { ...T, d }); } catch (x) { bilan.push({ nom, erreur: String(x.stack).slice(0, 400) }); continue; } tel.append(c);
    if (!taille) { const ile = document.createElement('i'), b = document.createElement('i'); ile.className = 'ile'; b.className = 'barre'; ile.style.cssText = sens === 'couche' ? 'left:11px;top:134px;width:37px;height:125px' : 'left:134px;top:11px;width:125px;height:37px'; b.style.cssText = sens === 'couche' ? 'left:306px;bottom:8px;width:240px;height:5px' : 'left:127px;bottom:8px;width:139px;height:5px'; tel.append(ile, b); } f.append(tel);
    if (titre) { const l = document.createElement('figcaption'), g = document.createElement('b'); g.textContent = titre; l.append(g, mots); f.append(l); } hote.append(f);
    bilan.push({ nom, q0: +(R.q0 ?? 1).toFixed(2), petites: R.cibles.filter((q) => !q.piano && !/^(tranche|noms de|volume)/.test(q.nom)).map((q) => [Math.round(q.l), Math.round(q.h), q.nom]).filter(([l, h]) => Math.min(l, h) < 39), dehors: R.cibles.filter((q) => q.x < -8 || q.y < -8 || q.x + q.l > T.w + 8 || q.y + q.h > T.h + 8).map((q) => q.nom) });
  }
  const r = hote.getBoundingClientRect(); return { w: Math.ceil(r.width), h: Math.ceil(r.height), bilan };
};
/** Un seul téléphone, sans cadre : une planche qui fait foi. */
window.seul = (nom, sens) => { Mo.remettre(JSON.parse(DEPART)); const S = neuf(); poser(S, nom); const T = APPAREIL[sens], c = document.createElement('canvas'); c.width = T.w * 2; c.height = T.h * 2; c.style.cssText = `position:fixed;left:0;top:0;width:${T.w}px;height:${T.h}px`; composer(c.getContext('2d', { alpha: false }), S, { ...T, d: 2 }); document.body.replaceChildren(c); return true; };
document.body.classList.add('pret');
