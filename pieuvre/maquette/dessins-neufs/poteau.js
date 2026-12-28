// ENSUITE, SOUVENT : un poteau indicateur, à un carrefour. L'accord où l'on est, en grand ; sur le poteau, une flèche par accord
// qui vient souvent après lui. La plus haute est celui qu'on entend le plus souvent ensuite. Celle où est la croix est blanche ;
// au repos, c'est celle de l'accord déjà écrit à la place suivante, et sa pointe bat avec la mesure.
import { fin, largeurFin, largeurPetit, petit } from '../dessins/lettres.js';
import { mini } from '../dessins/poulpe.js';
import { pas, secondes } from '../dessins/musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'CHORDS · NEXT', figure: 'un poteau indicateur',
  molettes: [{ nom: 'NEXT', de: 1, a: 4, app: 'la flèche où est la croix', clic: 'écrit cet accord à la place suivante' }, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'accord', quoi: 'le nom de l’accord où l’on est', quand: 'quand il change' },
    { cle: 'degre', quoi: 'son degré dans la tonalité (I, II, V…) ; vide s’il n’en est pas', quand: 'quand il change' },
    { cle: 'suites', quoi: 'jusqu’à quatre accords qui viennent souvent ensuite, le plus fréquent d’abord : [nom, degré]', quand: 'quand l’accord change' },
    { cle: 'vient', quoi: 'celui des quatre qui est déjà écrit à la place suivante (−1 : aucun)', quand: 'quand la progression change' },
  ],
  repos: { v: [1, 0, 0, 0], accord: 'F#m7', degre: 'I', suites: [['Dmaj7', 'VI'], ['E', 'VII'], ['Bm7', 'IV'], ['A', 'III']], vient: 1, t: secondes(2) },
  tourne: { actif: 0, v: [3, 0, 0, 0] },
  boucle: 32,
};
const MAT = 76, HAUTS = [16, 29, 42, 55], LONGS = [47, 44, 39, 32];

export function dessiner(T, { v, actif, accord, degre, suites, vient }, t) {
  const libre = actif < 0, croix = v[0] - 1, S = suites.slice(0, 4), battue = 0.5 + 0.5 * Math.cos((pas(t) % 4) * Math.PI * 0.5);
  T.trait([[MAT, S.length ? HAUTS[0] - 9 : 30], [MAT, 63]], libre ? 9 : 6);
  T.trait([[MAT - 9, 63], [MAT + 9, 63]], libre ? 5 : 3);
  S.forEach(([nom, deg], k) => {
    const c = k % 2 ? -1 : 1, y = HAUTS[k], bout = MAT + c * LONGS[k], la = libre ? k === vient : k === croix, n = la ? 15 : libre ? [11, 9, 8, 7][k] : k === vient ? 9 : 5, w = largeurFin(nom, 2);
    T.trait([[MAT, y], [bout, y]], n, { e: la ? 1.25 : 1 }); T.trait([[bout - c * 3, y - 3], [bout, y], [bout - c * 3, y + 3]], n * (k === vient ? 0.7 + 0.3 * battue : 1), { e: la ? 1.25 : 1 });
    const x = c > 0 ? MAT + 5 : MAT - 4 - w; fin(T, x, y - 11, nom, 2, n);
    if (deg) petit(T, c > 0 ? x + w + 3 : x - largeurPetit(deg) - 2, y - 10, deg, la ? 9 : libre ? 5 : 3);
  });
  fin(T, 1, 1, accord, 4, libre ? 15 : 9); if (degre) petit(T, 2, 22, `DEGREE ${degre}`, 6);
}

/** La pieuvre cachée : au pied du poteau, elle lève les yeux vers les flèches, et se demande par où aller. */
export function cachette(T, { suites }, t, vie) {
  if (vie <= 0 || suites.length > 3) return;
  mini(T, MAT + 22, 63 + (1 - vie) * 14, { pose: 'debout', r: 3.4, du: -0.5, dv: -0.5, temps: pas(t) / 8 });
}
