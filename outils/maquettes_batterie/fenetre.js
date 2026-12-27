// TakoTakt Atelier, la batterie repensée : la fenêtre entière, en une chaîne de HTML. La maquette jouable la pose zone par
// zone ; une planche la prend d'un bloc.

const zone = (id, x, y, w, h, dedans) => `<div id="z-${id}" style="${abs(x, y, w, h)}">${dedans}</div>`;

/** Les zones du centre, chacune à part : une ligne qui change ne redessine pas les autres. */
function zonesDuCentre(E, Z) {
  if (E.vue.ecran === 'kits') return [['tete', entete(E, Z)], ['kits', lesKits(E, Z)], ['pied', pied(E, Z)]];
  const l = [['tete', entete(E, Z)]];
  for (let f = 0; f < 8; f++) l.push([`l${f}`, ligneDuFut(E, Z, f)]);
  l.push(['num', numeros(E, Z)], ['loupe', Z.forme ? laForme(E, Z) : loupe(E, Z)], ['pied', pied(E, Z)]);
  return l;
}
/** La lecture, par-dessus le centre : la colonne qui joue, et le trait qui passe dans la loupe. */
function lectureHTML(E, Z) {
  const i = E.vue.pas - E.vue.mesure * 16;
  if (!E.vue.montre_pas || i < 0 || i >= 16 * Z.nm || E.vue.ecran === 'kits') return '';
  const x = Z.x0 + Z.x(i);
  return D(`${abs(x - 1, Z.yl - 2, Z.pw + 2, Z.hl + 4)}; border-radius: 8px; background: rgba(252, 252, 255, .07); pointer-events: none`) + D(`${abs(x + Z.pw * 0.45, Z.yo, 2, Z.forme ? geometrieDeForme(E, Z).strip : Z.ho)}; border-radius: 1px; background: ${K.vert}; pointer-events: none`);
}
const boite = (p, dedans, id) => `<div style="${abs(p.x, p.y, p.w, p.h)}; isolation: isolate">${dedans}</div>`;

function carteDuCentre(E, Z) {
  return D(`${abs(0, 0, Z.centre.w, Z.centre.h)}; border-radius: 14px; background: ${K.facade}`) +
    D(`${abs(Z.px, Z.py, Z.iw, Z.ih)}`, ...zonesDuCentre(E, Z).map(([id, h]) => `<div data-zone="${id}">${h}</div>`), lectureHTML(E, Z));
}

/** Toute la fenêtre. par_dessus : ce qui se pose devant. */
function fenetre(E, Z, par_dessus = '') {
  const live = E.vue.mode === 'live';
  return D(`position: relative; width: ${Z.w}px; height: ${Z.h}px; overflow: hidden; background: ${K.ecran}; color: ${K.texte}; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; user-select: none`,
    barre(E, Z), boite(Z.centre, live ? D(`${abs(0, 0, Z.centre.w, Z.centre.h)}; border-radius: 14px; background: ${K.facade}`) + D(abs(Z.px, Z.py, Z.iw, Z.ih), lesScenes(E, Z)) : carteDuCentre(E, Z), 'centre'), boite(Z.son, live ? panneauDuLive(E, Z) : panneauDuSon(E, Z), 'son'), boite(Z.pistes, Z.tranches ? bandeEnTranches(E, Z) : bandeDesPistes(E, Z), 'pistes'), par_dessus);
}
const STYLE = `body{margin:0;background:${K.ecran}}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:inherit}a{color:${K.texte}}a:hover{color:${K.blanc}}`;
