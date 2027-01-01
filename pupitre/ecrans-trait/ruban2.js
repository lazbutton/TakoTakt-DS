// LIVE : le même ruban que ruban.js, pour les quatre autres effets tenus. La coupure le rompt et ses bouts pendent, les
// bits le taillent en escalier, le flanger y fait courir un peigne, les grains l'émiettent en points que le vent emporte.
import { borne, cadre, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, petitAuCentre } from './lettres.js';
import { frappe, niveau, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const tenu = (nom, app) => ({ nom, de: 0, a: 100, app, clic: 'tenue enfoncée et tournée ; lâchée, revient à zéro' });
export const FICHE = {
  titre: 'LIVE · HOLD 2', figure: 'un ruban qui se défait',
  molettes: [tenu('BREAK', 'la coupure'), tenu('BITS', 'les bits'), tenu('FLANGER', 'le flanger'), tenu('GRAINS', 'les grains')],
  donnees: [
    { cle: 'v', quoi: 'la dose des quatre effets tenus ; zéro : lâché', quand: 'à chaque cran, et quand on lâche' },
    { cle: 'niveau', quoi: 'le niveau de la sortie (l’ondulation)', quand: 'à chaque image' },
    { cle: 't', quoi: 'la position du morceau (le peigne, les grains)', quand: 'message position' },
  ],
  repos: { v: [0, 70, 0, 80], t: secondes(6.6) },
  tourne: { actif: 0, v: [85, 0, 70, 0], t: secondes(4.6) },
  calme: { v: [0, 0, 0, 0] }, // l'état où sort la pieuvre cachée : rien de tenu
  boucle: 32,
};
const Y = 21;

export function dessiner(T, { v, actif }, t) {
  const p = pas(t), a = v.map((x) => x / 100), prise = a.map((x) => lisse(x * 6)), libre = actif < 0, coup = Math.exp(-frappe(0, t).age / 1.6);
  const ampleur = 1.2 + 3.4 * niveau(4, t), calme = (x) => prise.reduce((k, q, i) => k * (1 - q * (i === 1 ? 0.2 : 0.75) * lisse(2.6 - Math.abs(x - 16 - i * 32) / 10)), 1);
  const onde = (x) => ampleur * calme(x) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR));
  const rien = a.every((x) => !x), force = a.map((x, i) => (rien ? (libre || actif === i ? 13 : 6) : x ? (libre || actif === i ? 15 : 9) : libre ? 8 : 6));
  const gris = (_, x) => { const u = borne((x - 16) / 32, 0, 3), i = Math.min(2, Math.floor(u)); return mel(force[i], force[i + 1], lisse((u - i - 0.5) * 5 + 0.5)); };
  const droit = (x0, x1) => { const P = []; for (let x = x0; x <= x1; x += 1) P.push([x, Y + onde(x)]); return P; };
  let ligne = []; const poser = () => { if (ligne.length > 1) T.trait(ligne, gris); ligne = []; };

  // BREAK : il se rompt au milieu, et ses deux bouts pendent, de plus en plus bas ; le kick les secoue
  if (a[0]) {
    const k = a[0], bout = (sens) => {
      const P = [], l = mel(6, 15, k); let x = 16 + sens * 16, y = Y + onde(x), g = 0; P.push([x, y]);
      for (let i = 1; i <= 24; i++) { const s = i / 24; g = lisse(s * 1.25) * (0.25 + 1.2 * k) + 0.16 * coup * s * k; x -= (sens * Math.cos(g) * l) / 24; y += (Math.sin(g) * l * 1.05) / 24; P.push([x, y]); }
      return P;
    };
    ligne.push(...bout(-1)); poser(); ligne.push(...bout(1).reverse());
  } else ligne.push(...droit(0, 32));
  // BITS : des marches, de plus en plus larges et de plus en plus hautes
  if (a[1]) {
    const n = Math.round(mel(8, 4, a[1])), l = 32 / n, h = mel(1, 5, a[1]), bosse = (x) => onde(x) + 11 * prise[1] * mel(0.5, 1, a[1]) * Math.sin(((x - 32) / 32 - p / 16) * TOUR);
    for (let k = 0; k < n; k++) { const x0 = Math.round(32 + k * l), x1 = Math.round(32 + (k + 1) * l), y = Y + grille(Math.round(bosse((x0 + x1) / 2) / h) * h); ligne.push([x0, y], [x1, y]); }
  } else ligne.push(...droit(32, 64));
  // FLANGER : un peigne passe d'un bord à l'autre et revient, une mesure à l'aller ; derrière ses dents, le ruban est en mèches
  if (a[2]) {
    const z = 0.5 - 0.5 * Math.cos((p / 32) * TOUR), haut = grille(mel(5, 12, a[2])), X = grille(mel(66, 79, z)), D = 15;
    const ecart = (x) => 3.4 * a[2] * lisse(Math.min(x - 64, 96 - x) / 9);
    for (const c of [-1, 1]) T.trait(droit(64, 96).map(([x, y]) => [x, y + c * ecart(x)]), force[2] * 0.5);
    ligne.push(...droit(64, 96));
    const y0 = Y - haut - 3; T.trait(cadre(X - 1, y0, D + 3, 4, 1), force[2]);
    for (let q = 0; q <= D; q += 3) T.trait([[X + q, y0 + 4], [X + q, Y + (q && q < D ? 5 : 6)]], force[2] * 0.8);
  } else ligne.push(...droit(64, 96));
  // GRAINS : il s'émiette ; ses éclats s'écartent, d'autant plus qu'ils sont loin, à l'endroit et à l'envers
  if (a[3]) {
    const fin3 = Math.round(mel(123, 99, a[3])); ligne.push(...droit(96, fin3)); poser();
    const n = Math.round(mel(5, 34, a[3])), l = 128 - fin3;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.2 + 0.6 * hasard(i, 1)) / n, sens = hasard(i, 5) < 0.3 ? -1 : 1, vie = (((sens * p) / 16 + hasard(i, 3)) % 1 + 1) % 1;
      const x = grille(fin3 + 1 + u * l + (vie - 0.5) * 4), y = grille(Y + onde(fin3 + u * l) + (hasard(i, 2) - 0.5) * mel(3, 34, u * a[3]) * mel(0.6, 1, vie));
      if (x > fin3 && x < 127) T.pt(x, y, force[3] * mel(0.45, 1, Math.sin(vie * Math.PI)) * mel(1, 0.7, u));
    }
  } else ligne.push(...droit(96, 128));
  poser();

  FICHE.molettes.forEach(({ nom }, i) => {
    petitAuCentre(T, 16 + i * 32, 58, nom, rien ? (libre ? 7 : actif === i ? 15 : 3) : a[i] ? (libre || actif === i ? 15 : 8) : libre ? 6 : 3);
    if (a[i]) finAuCentre(T, 16 + i * 32, 42, String(v[i]), 3, libre || actif === i ? 15 : 7);
  });
}

/** La pieuvre cachée : funambule. Elle va d'un bord à l'autre sur le ruban, et le kick la fait vaciller. Il est à elle : dès qu'on tient un effet, elle n'y est plus. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0 || v.some((x) => x)) return;
  const p = pas(t), u = (p / 32) * TOUR, x = 64 - 54 * Math.cos(u), c = Math.sin(u) < 0 ? -1 : 1, onde = (1.2 + 3.4 * niveau(4, t)) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR)), coup = Math.exp(-frappe(0, t).age / 1.4);
  mini(T, x, Y + onde - (1 - lisse(vie)) * 34, { pose: Math.abs(Math.sin(u)) > 0.2 ? 'marche' : 'debout', temps: p / 2, c, du: c * 0.35, rot: 0.03 * coup * Math.sin(p) });
}
