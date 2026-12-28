// LIVE · HOLD, SUR LA DS : le ruban de `ruban.js` et de `ruban2.js`, pour les quatre gestes qu'on tient sur la DS. Le filtre
// le pince là où est le stylet et l'emmène ; la coupure le rompt, ses bouts pendent ; le roulement l'enroule en boucles ;
// l'écho le noue en huit. Lâché, il se détend. Les formes sont celles des deux rubans, recopiées.
import { bezier, borne, lisse, mel, TOUR } from '../dessins/toile.js';
import { petitAuCentre } from '../dessins/lettres.js';
import { mini } from '../dessins/poulpe.js';
import { frappe, niveau, pas, secondes } from '../dessins/musique.js';

const tenu = (nom, app) => ({ nom, de: 0, a: 100, app, clic: 'tenu ; lâché, revient à zéro' });
export const FICHE = {
  titre: 'LIVE · HOLD (DS)', figure: 'un ruban',
  molettes: [tenu('FILTER', 'le filtre, au stylet'), tenu('BREAK', 'la coupure (Y)'), tenu('ROLL', 'le roulement (X)'), tenu('ECHO', 'l’écho tenu (B)')],
  donnees: [
    { cle: 'v', quoi: 'ce qu’on tient : 0, lâché ; 100, tenu', quand: 'quand on appuie et quand on lâche' },
    { cle: 'xy', quoi: 'où est le stylet sur le pavé du filtre : de −1 à 1, sombre ou clair, en bas ou en haut', quand: 'à chaque image, tant qu’on le tient' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], xy: [0, 0], t: secondes(6.6) },
  tourne: { actif: 0, v: [100, 0, 100, 0], xy: [0.5, 0.7], t: secondes(4.6) },
  autres: [{ v: [0, 100, 0, 100] }, { v: [100, 100, 100, 100], xy: [-0.7, -0.6] }],
  boucle: 32,
};
const Y = 24;

export function dessiner(T, { v, actif, xy = [0, 0] }, t) {
  const p = pas(t), a = v.map((x) => x / 100), prise = a.map((x) => lisse(x * 6)), libre = actif < 0, coup = Math.exp(-frappe(0, t).age / 1.6);
  const ampleur = 1.2 + 3.4 * niveau(4, t), calme = (x) => prise.reduce((k, q, i) => k * (1 - q * lisse(2.6 - Math.abs(x - 16 - i * 32) / 10)), 1);
  const onde = (x) => ampleur * calme(x) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR));
  const rien = a.every((x) => !x), force = a.map((x, i) => (rien ? (libre || actif === i ? 13 : 6) : x ? (libre || actif === i ? 15 : 9) : libre ? 8 : 6));
  const gris = (_, x) => { const u = borne((x - 16) / 32, 0, 3), i = Math.min(2, Math.floor(u)); return mel(force[i], force[i + 1], lisse((u - i - 0.5) * 5 + 0.5)); };
  const droit = (x0, x1) => { const P = []; for (let x = x0; x <= x1; x += 1) P.push([x, Y + onde(x)]); return P; };
  let ligne = []; const poser = () => { if (ligne.length > 1) T.trait(ligne, gris); ligne = []; };

  // FILTER : le stylet le pince et l'emmène, à gauche ou à droite, vers le haut ou vers le bas
  if (a[0]) {
    const cx = 16 + 11 * borne(xy[0], -1, 1), haut = 15 * borne(xy[1], -1, 1), doigt = [cx, Y - haut];
    for (let x = 0; x <= 32; x += 0.5) { const d = (x - cx) / 6; ligne.push([x, Y + onde(x) - haut * Math.exp(-d * d)]); }
    poser(); T.rond(doigt[0], doigt[1] - Math.sign(haut || 1) * 2.6, 1.5, force[0]);
  } else ligne.push(...droit(0, 32));
  // BREAK : il se rompt au milieu, et ses deux bouts pendent ; le kick les secoue
  if (a[1]) {
    const k = 0.85, bout = (sens) => {
      const P = [], l = mel(6, 15, k); let x = 48 + sens * 16, y = Y + onde(x), g = 0; P.push([x, y]);
      for (let i = 1; i <= 24; i++) { const s = i / 24; g = lisse(s * 1.25) * (0.25 + 1.2 * k) + 0.16 * coup * s * k; x -= (sens * Math.cos(g) * l) / 24; y += (Math.sin(g) * l * 1.05) / 24; P.push([x, y]); }
      return P;
    };
    ligne.push(...bout(-1)); poser(); ligne.push(...bout(1).reverse());
  } else ligne.push(...droit(32, 64));
  // ROLL : des boucles, qui tournent avec la mesure
  if (a[2]) {
    const n = 2.6, k0 = 1, ry = 12 * k0, rx = (15.5 / n) * k0;
    for (let i = 0; i <= 400; i++) { const s = i / 400, x = 64 + 32 * s, k = lisse(Math.min(s, 1 - s) * 6), w = (s * n - p / 8) * TOUR; ligne.push([x - k * rx * Math.sin(w), Y + onde(x) - k * ry * Math.cos(w)]); }
  } else ligne.push(...droit(64, a[3] ? 87 : 96));
  // ECHO : un huit couché, où la lumière tourne sans fin
  if (a[3]) {
    const A = 13, B = 10, c = 113, huit = (w) => [c + A * Math.sin(w), Y - B * Math.sin(2 * w)], z = TOUR / 8, e = huit(-z), s = huit(z), x0 = a[2] ? 96 : 87;
    ligne.push(...bezier([x0, Y + onde(x0)], [x0 + 6, Y + onde(x0)], [e[0] - 7, e[1]], e)); poser();
    T.trait(Array.from({ length: 121 }, (_, i) => huit(-z + (i / 120) * TOUR)), (u) => force[3] * mel(0.5, 1, (((u - p / 16) % 1) + 1) % 1));
    ligne.push(...bezier(s, [s[0] + 3, s[1]], [127, s[1] + 1], [130, s[1] + 3]));
  } else ligne.push(...droit(96, 128));
  poser();

  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32 - (i === 3 ? 1 : 0), 55, nom, rien ? (libre ? 7 : actif === i ? 15 : 3) : a[i] ? (libre || actif === i ? 15 : 8) : libre ? 6 : 3));
}

/** La pieuvre cachée, comme sur le ruban : elle tombe du ciel sur une part que personne ne tient, s'y couche, et s'endort, bercée par l'onde. */
export function cachette(T, { v }, t, vie) {
  const i = [1, 2, 0, 3].find((q) => !v[q]); if (vie <= 0 || i === undefined) return;
  const p = pas(t), prise = v.map((x) => lisse((x / 100) * 6)), calme = (x) => prise.reduce((k, q, j) => k * (1 - q * lisse(2.6 - Math.abs(x - 16 - j * 32) / 10)), 1), onde = (x) => (1.2 + 3.4 * niveau(4, t)) * calme(x) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR));
  const x = 16 + i * 32, y = Y + (onde(x - 4) + onde(x) + onde(x + 4)) / 3 - 1.4, tombe = borne(vie / 0.7);
  mini(T, x, y - 28 * (1 - tombe ** 2), { pose: vie < 0.85 ? 'debout' : 'dort', r: 4, temps: p / 8, rot: (onde(x + 4) - onde(x - 4)) * 0.012 });
}
