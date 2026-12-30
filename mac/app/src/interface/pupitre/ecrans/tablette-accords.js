// LA TABLETTE : L'HARMONIE. L'accord qui joue, en grand ; celui qui vient, dans son cadre, et dans combien de temps. Dessous, la
// suite entière : un accord long y prend plus de place. La pieuvre la parcourt.
import { borne, cadre, mel } from './toile.js';
import { fin, finADroite, largeurFin, largeurPetit, petit, petitADroite } from './lettres.js';
import { mini } from './poulpe.js';
import { pas, secondes } from '../morceau';

const RIEN = { nom: '' }, G = 2, D = 126, SOL = 53;
export const FICHE = {
  titre: 'TABLET · CHORDS', figure: 'la pieuvre marche sur les accords',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'suite', quoi: 'les accords : leur nom et leur durée, en temps', quand: 'quand l’un change' },
    { cle: 'ici', quoi: 'le rang de celui qui joue', quand: 'quand il change' },
    { cle: 'avance', quoi: 'où l’on en est dans l’accord, de 0 à 1', quand: 'message position' },
    { cle: 'joue', quoi: '1 : le morceau joue', quand: 'quand cela change' },
  ],
  repos: { v: [0, 0, 0, 0], suite: [['F#m7', 4], ['Dmaj7', 4], ['A', 4], ['E', 4]], ici: 1, avance: 0.4, joue: 1, t: secondes(6.4) },
  tourne: { suite: [['Cm', 8], ['G#', 4], ['D#', 2], ['A#', 2]], ici: 2, avance: 0.6, joue: 0, t: secondes(1) }, boucle: 16,
};

/** Un accord en petites capitales, dont le « m » reste petit : Cm n'est pas CM. */
const enMorceaux = (s) => String(s).replace(/maj/g, 'MAJ').split(/(m)/).filter(Boolean), largeurDe = (s) => enMorceaux(s).reduce((l, x) => l + (x === 'm' ? 5 : largeurPetit(x)) + 1, -1);
function ecrire(T, x, y, s, n) { for (const m of enMorceaux(s)) { if (m === 'm') { T.trait([[x, y + 4], [x, y + 1.7]], n, { e: 0.94 }); for (const u of [0, 2]) T.trait([[x + u, y + 2.6], [x + u + 0.5, y + 1.8], [x + u + 1.4, y + 1.8], [x + u + 2, y + 2.6], [x + u + 2, y + 4]], n, { e: 0.94 }); x += 6; } else { petit(T, x, y, m, n); x += largeurPetit(m) + 1; } } }

export function dessiner(T, { suite, ici, avance, joue }, t) {
  const N = suite.length; if (!N) return; const k = Math.min(ici, N - 1), total = suite.reduce((s, [, d]) => s + d, 0) || 1, bords = [G]; for (const [, d] of suite) bords.push(bords[bords.length - 1] + ((D - G) * d) / total);
  const p = pas(t), [nom, duree] = suite[k], r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= 74) ?? 2, reste = Math.max(1, Math.ceil(duree * (1 - avance) - 0.001));
  fin(T, 1, 2, nom.replace(/maj/g, 'MAJ'), r, 15);
  if (N > 1) {
    const mot = suite[(k + 1) % N][0]; const l = largeurDe(mot) + 6; T.trait(cadre(126 - l, 1, l, 9), reste === 1 && joue ? 15 : 7); ecrire(T, 129 - l, 3, mot, reste === 1 && joue ? 15 : 11);
    finADroite(T, 126, 14, String(reste), 2, 12); petitADroite(T, 123 - largeurFin(String(reste), 2), 18, reste > 1 ? 'BEATS' : 'BEAT', 7);
  }
  // la suite, au sol
  for (let i = 0; i < N; i++) {
    const [a, b] = [bords[i] + 0.8, bords[i + 1] - 0.8], x = mel(bords[i], bords[i + 1], borne(avance)), m = suite[i][0];
    if (i === k) { T.trait([[a, SOL], [Math.max(a, x), SOL]], 5); T.trait([[Math.min(Math.max(a, x), b), SOL], [b, SOL]], 15); } else T.trait([[a, SOL], [b, SOL]], i === (k + 1) % N ? 11 : 6);
    if (largeurDe(m) <= b - a + 1) ecrire(T, Math.round((a + b - largeurDe(m)) / 2) + 0.5, SOL + 4, m, i === k ? 15 : i === (k + 1) % N ? 10 : 6);
  }
  mini(T, borne(mel(bords[k], bords[k + 1], borne(avance)), 8, 119), SOL - 1, { r: 4.7, pose: !joue ? 'debout' : 'marche', temps: p / 4, du: joue ? 0.35 : 0 });
}
