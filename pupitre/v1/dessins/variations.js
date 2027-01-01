// LIVE · ARMS : un bras par piste. Chacun tient sa variation, de A à H, juste au-dessus de sa molette. On en tourne une : la lettre
// demandée prend la place, son cercle se remplit, et elle part quand il est plein, à la mesure. Un bras coupé lâche la sienne.
import { arc, borne, lisse, mel, TOUR } from '../../ecrans-trait/toile.js';
import { bref, finAuCentre, petit, petitAuCentre } from '../../ecrans-trait/lettres.js';
import { regard, souple, tete } from '../../ecrans-trait/poulpe.js';
import { frappe, niveau, pas, secondes } from '../../ecrans-trait/musique.js';

const LETTRES = 'ABCDEFGH', bras = (i) => ({ nom: `ARM ${i + 1}`, choix: [...LETTRES], app: `scene.variation de la piste ${i + 1}, ou ${i + 5}`, clic: 'coupe la piste, la rend' });
export const FICHE = {
  titre: 'LIVE · ARMS', figure: 'un bras par piste, et sa variation', molettes: [0, 1, 2, 3].map(bras),
  donnees: [
    { cle: 'v', quoi: 'la lettre demandée, ou celle qui joue', quand: 'quand elle change' }, { cle: 'joue', quoi: 'la lettre qui joue', quand: 'quand elle change' }, { cle: 'sonne', quoi: 'les pistes qui jouent', quand: 'quand l’une change' },
    { cle: 'lettres', quoi: 'les lettres écrites de chaque piste', quand: 'quand l’une change' }, { cle: 'noms', quoi: 'le nom des quatre pistes', quand: 'quand l’un change' }, { cle: 'fait', quoi: 'la part de la mesure déjà jouée', quand: 'message position' }, { cle: 'premiere', quoi: '0, ou 4 pour les quatre suivantes', quand: 'à elle' },
  ],
  repos: { v: [0, 2, 1, 0], joue: [0, 0, 1, 0], sonne: [1, 1, 1, 0], lettres: ['ABCD', 'ABCD', 'ABCD', 'AB'], noms: ['CHORDS', 'BASS', 'ARP', 'MELODY'], premiere: 0, fait: 0.62, t: secondes(1.3) },
  tourne: { actif: 1 }, boucle: 32,
};
const R = 9.5, Y = 42;
export function dessiner(T, { v, actif, joue, sonne, lettres, noms, premiere = 0, fait }, t) {
  const libre = actif < 0, p = pas(t), k = frappe(0, t), coup = k.force * Math.exp(-k.age * 0.6), C = { x: 64, y: 20.5 + coup * 0.8, r: 8, ey: 1 - 0.03 * coup, ex: 1 + 0.04 * coup, rot: 0 };
  noms.forEach((nom, i) => {
    const X = 16 + i * 32, lui = actif === i; if (!nom) { petitAuCentre(T, X, 39, '-', 4); return; }
    const c = i < 2 ? -1 : 1, loin = i === 0 || i === 3, attend = v[i] !== joue[i], la = sonne[i] || attend, vif = sonne[i] ? niveau(premiere + i, t) : 0, o = Math.sin((p / 16 + i * 0.27) * TOUR);
    // le bras : tendu jusqu'à sa lettre ; coupé, il retombe avant elle
    const E = [C.x + c * 2.6, C.y], M = la ? [X - c * 1.5, Y - R] : [X - c * (loin ? 17 : 9), Y - 12 + o * 1.5];
    T.trait(souple(loin ? [E, [C.x + c * 6, C.y + 3], [C.x + c * 20, 25.5 + o], [mel(C.x + c * 36, M[0], 0.3), la ? 21.5 - o * 0.6 : 24], M] : [E, [C.x + c * 3.6, C.y + 3.6], [C.x + c * (la ? 10 : 7), C.y + 4.4 + o * 0.6], M], 10), (lui ? 15 : mel(la ? 7 : 4, 15, vif)) * (libre || lui ? 1 : 0.65));
    // son cercle : plein quand elle joue ; il se remplit quand on en attend une autre
    const B = arc(X, Y, R), n = libre || lui ? 1 : 0.6; T.cacher(B);
    if (attend) { T.trait(B, 4 * n); T.trait(arc(X, Y, R, R, 0, borne(fait, 0.02, 1)), 15 * n); } else if (sonne[i]) T.trait(B, mel(9, 15, vif) * n, { e: 1 + 0.9 * vif }); else T.trait(B, 5 * n, { tirets: [2.4, 2.6, 0] });
    finAuCentre(T, X, Y - 6, LETTRES[v[i]], 3, (attend ? mel(7, 15, Math.exp(-(p % 4) * 0.6)) : sonne[i] ? 15 : 5) * (libre || lui ? 1 : 0.7));
    // celle qui joue encore ; ou, pendant qu'on tourne, ses voisines
    const L = lettres[i], r = L.indexOf(LETTRES[v[i]]); if (lui) { if (L[r - 1]) petitAuCentre(T, X - 13, Y - 2, L[r - 1], 7); if (L[r + 1]) petitAuCentre(T, X + 14, Y - 2, L[r + 1], 7); } else if (attend) petit(T, X + (i === 3 ? 10 : 11), Y + 6, LETTRES[joue[i]], 9 * n);
    petitAuCentre(T, X, 57, bref(nom, 31), lui ? 15 : (sonne[i] ? 9 : 4) * (libre ? 1 : 0.5));
  });
  const P = tete(C); T.cacher(P); T.trait(P, 15); regard(T, C, 'ouverts', { du: actif >= 0 ? [-1.7, -0.8, 0.8, 1.7][actif] : 0, dv: actif >= 0 ? -1.4 : lisse(coup) * -0.4 });
}
