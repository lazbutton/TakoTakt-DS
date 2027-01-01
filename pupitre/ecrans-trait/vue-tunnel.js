// LIVE, en images, avec elle : le tunnel. Sa tête dans sa tête dans sa tête, à l'infini ; un cran plus près à chaque kick,
// et la plus petite est déjà la suivante. Chaque profondeur est une piste, la première au fond, la dernière contre la
// vitre : elle s'éclaire quand sa piste joue, et le tunnel compte autant de têtes que de pistes. La basse les écrase,
// la mélodie mène leur regard, elles clignent toutes à la caisse ; au plus fort, le tunnel tourne sur lui-même.
import { borne, grille, lisse, mel } from './toile.js';
import { corps, place, souple, yeux } from './poulpe.js';
import { frappe, note, NOTES, pas, PISTES, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre, à l’infini',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus : autant de têtes', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la vivacité des bonds, la torsion du tunnel', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note de chaque piste : hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick et de caisse, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(11) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(8.6) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, FOND = 1.9, VITRE = 92;
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : les pas de leurs notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]], kit = () => { const l = [...RYTHME[0]].flatMap((c, s) => (c === '.' ? [] : [s])); return l.length ? l : [0]; };
const partie = (i) => (PISTES[i]?.kit ? kit() : PISTES[i] ? NOTES[PISTES[i].nom].map((q) => q.p) : AUTRES[i - 5]);

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], ca = kit ? frappe(1, t) : { age: 99, force: 0 }, serre = borne((nb - 5) / 3);
  // un cran par temps : on y va vite, on n'arrive jamais tout à fait, et le suivant reprend
  const u = mod(p, 4) / 4, cran = kit ? mel(u, 1 - (1 - u) ** 2.4, mel(0.45, 0.9, energie)) : u, S = (VITRE / FOND) ** (1 / nb), ecart = mel(7.2, 8.2, serre);
  const eclats = Array.from({ length: nb }, (_, i) => ((jouent[i] ?? 1) ? Math.exp(-Math.min(...partie(i).map((s) => mod(p - s, 16))) * 0.42) : -0.35)), eclat = (d) => { const a = borne(Math.floor(d), 0, nb - 1), b = borne(a + 1, 0, nb - 1); return mel(eclats[a], eclats[b], borne(d - a)); };
  const b = jouent[1] ? note('BASS', t) : { age: 99, f: 0 }, ecrase = mel(0.03, 0.09, energie) * b.f * Math.sin(Math.min(b.age, 6) * 1.5) * Math.exp(-b.age * 0.6);
  // le regard suit la mélodie, sinon il se promène
  const M = NOTES.MELODY, m = jouent[3] ? note('MELODY', t) : null, i0 = m ? M.findIndex((q) => q.n === m.n) : 0, vise = (n) => (n - 73.5) / 4.5, haut = m ? mel(vise(M[mod(i0 - 1, M.length)].n), vise(m.n), lisse(m.age / 1.2)) : 0.6 * Math.sin((p / 16) * TOUR);
  const FX = 64 + 2 * Math.sin((p / 32) * TOUR) * energie, FY = 32, torsion = mel(0.004, 0.034, energie), penche = mel(0.012, 0.03, energie) * Math.sin((p / 16) * TOUR);
  for (let j = nb; j >= (T.hd ? -3 : -1); j--) {
    const d = j + cran, r = FOND * S ** d, k = r / 11; if (r > 190 || r < (T.hd ? 0.3 : 0.9)) continue;
    const rot = torsion * (d - nb / 2) * Math.sin((p / 32) * TOUR) * 2 + penche, a = eclat(d), g = mel(6.5, 15, borne(a)) * borne((r - (T.hd ? 0.2 : 0.9)) / 1.6) * (a < 0 ? 0.62 : 1), c = 14.5 * k * (1 - ecrase), C = { x: FX - c * Math.sin(rot * TOUR), y: FY + c * Math.cos(rot * TOUR), r, rot, ex: 1 + ecrase, ey: 1 - ecrase };
    // deux bras courts : ils finissent avant la tête d'autour
    const bras = (q) => souple([[q * 3, 0], [q * 3.6, -2.2], [q * 5, -2.6], [q * 6.2, -0.9 + 0.7 * Math.sin((p / 4) * TOUR)]].map(([x, y]) => place(C, x, y)), 5);
    if (r < (T.hd ? 1 : 2.4)) { T.rond(FX, FY, r * 0.9, g); continue; }
    T.trait(T.hd && r > 40 ? souple(corps(C, bras(-1), bras(1)), 2) : corps(C, bras(-1), bras(1)), g);
    if (r > (T.hd ? 2 : 4)) yeux(T, C, { og: ca.age < 1.3 ? 0 : 1, od: ca.age < 1.3 ? 0 : 1, l: borne(grille(1.7 * k), T.hd ? 0.3 : 1, 9), ecart, du: 0.35 * Math.sin((p / 16) * TOUR), dv: 1.6 * haut, n: Math.max(g, 9) });
  }
}
