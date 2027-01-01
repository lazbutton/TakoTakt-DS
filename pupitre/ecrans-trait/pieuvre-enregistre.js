// UN MOMENT, tant qu'on enregistre : la pieuvre écoute, les yeux clos. Ce qu'on joue part d'elle et court le long de ses bras,
// d'un bord à l'autre de l'écran. En haut, les mesures prises.
import { lisse, mel } from './toile.js';
import { fin, finADroite, petitADroite } from './lettres.js';
import { joindre, tete, yeux } from './poulpe.js';
import { niveau, pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 25, Y = 48;
export const FICHE = {
  titre: 'MOMENT · REC', figure: 'la pieuvre écoute, ses bras sont l’onde',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'mesures', quoi: 'les mesures déjà prises', quand: 'à chaque mesure' }, { cle: 'piste', quoi: 'le rang de la piste enregistrée', quand: 'au début' }, { cle: 'niveaux', quoi: 'son niveau, et celui de la seconde passée', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], mesures: 3, piste: 1, t: secondes(0.05) }, tourne: { mesures: 16, piste: 4, t: secondes(5.2) }, boucle: 16,
};
export function dessiner(T, { mesures, piste }, t) {
  const p = pas(t), temps = p % 4, choc = Math.exp(-temps * 1.1);
  const C = { x: X, y: 43 + choc, r: 13, rot: 0.028 * Math.sin((p / 8) * 2 * Math.PI), ey: 1 - 0.04 * choc };
  // le son s'éloigne d'elle le long des bras : plus loin, plus vieux
  const E = T.hd ? Array.from({ length: 17 }, (_, i) => i - 8) : [-5, -2.5, 0, 2.5, 5], fort = (d) => { let a = 0; for (const e of E) a += niveau(piste, t + secondes(16 - Math.max(0, d + e) / 11)) / E.length; return a; };
  const bras = (s, fin) => { const P = []; for (let d = 3.55; d <= fin; d += T.hd ? 0.5 : 0.75) P.push([X + s * d, mel(C.y, Y + 1, 1 - Math.exp(-(d - 3.55) * 0.9)) - Math.sin((d / 10 - p * 0.5) * 2 * Math.PI) * (1.5 + 12 * fort(d)) * lisse((d - 5) / 8)]); return P; };
  T.trait(joindre(bras(-1, X + 1), tete(C, T.hd ? 30 : 12), bras(1, 128 - X), { k: 1.6, fort: 0.2 }), 15);
  yeux(T, C, { og: 0, od: 0, ecart: 4.8 });
  fin(T, 60, 9, 'REC', 4, 15);
  if (temps < 2.6) T.rond(52, 17, 2, 15);
  finADroite(T, 125, 9, mesures, 4, 15); petitADroite(T, 125, 29, mesures > 1 ? 'BARS' : 'BAR', 7);
}
