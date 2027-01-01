// UN SON, la suite : un diapason couché, frappé à chaque note. Chaque réglage est sur sa part de l'objet, juste au-dessus
// de sa molette : le vibrato au bout des branches, la durée dans leur longueur, la largeur au coude qui les écarte,
// l'espace au pied, d'où partent les ondes.
import { arc, borne, cadre, mel, grille } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { note, secondes } from './musique.js';
import { mini } from './poulpe.js';

const macro = (nom, n) => ({ nom, de: 0, a: 100, app: `macro ${n} de la piste choisie`, clic: 'revient à la valeur du son' });
export const FICHE = {
  titre: 'SOUND · BODY', figure: 'un diapason',
  molettes: [macro('VIBRATO', 5), macro('DECAY', 6), macro('WIDTH', 7), macro('SPACE', 8)],
  donnees: [
    { cle: 'nom', quoi: 'le nom du son', quand: 'quand il change' },
    { cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' },
    { cle: 't', quoi: 'les notes de la piste et leur force (chacune frappe le diapason)', quand: 'message note_jouee' },
  ],
  repos: { v: [64, 72, 55, 70], nom: 'ACID', piste: 'BASS', t: secondes(8.45) },
  tourne: { actif: 0, v: [100, 72, 55, 70] },
  boucle: 32,
};
const Y = 36, COUDE = 75, PIED = 94;

export function dessiner(T, { v, actif, nom, piste }, t) {
  const libre = actif < 0, [vib, duree, large, espace] = v.map((x) => x / 100), q = note(piste, t), gris = (i) => (libre || actif === i ? 15 : 6);
  const w = grille(mel(2, 6, large)), bout = grille(mel(57, 3, duree)), A = vib * 6 * (0.7 + 0.3 * q.f * Math.exp(-q.age * mel(0.7, 0.1, duree)));
  // une branche plie de plus en plus vers son bout : `d`, son écart au bout. Posée ligne par ligne, elle reste nette
  const haut = (x, d) => { const h = w + d * ((COUDE - x) / (COUDE - bout)) ** 1.4, e = Math.floor(h); if (T.hd) return h; return e + borne((h - e - 0.5) * 4 + 0.5); }, ecart = (age) => Math.max(1 - w, A * Math.cos((age / 4) * 2 * Math.PI));
  const vus = [ecart(q.age)], branche = (d, n) => {
    if (T.hd) { // une seule courbe, arrêtée avant de rejoindre sa voisine
      const H = [], l = COUDE - bout; for (let i = 0; i <= 60; i++) { const x = bout + (l * i) / 60, h = haut(x, d); if (vus.some((z) => z !== d && Math.abs(haut(x, z) - h) < 1.5)) break; H.push([x, h]); }
      if (H.length > 2) for (const s of [-1, 1]) T.trait(H.map(([x, h]) => [x, Y + s * h]), (u) => n((u * (H[H.length - 1][0] - bout)) / l)); return;
    }
    for (let x = bout; x < COUDE; x++) { const h = haut(x, d); if (vus.some((z) => z !== d && Math.abs(haut(x, z) - h) < 1.9)) break; const e = Math.floor(h), g = n((x - bout) / (COUDE - bout)); for (const s of [-1, 1]) { T.pt(x, Y + s * e, g * (1 - h + e) ** 0.8); T.pt(x, Y + s * (e + 1), g * (h - e) ** 0.8); } }
  };
  // là où elles viennent de passer, de plus en plus sombre ; deux traits qui se rejoignent s'arrêtent avant
  for (let k = 1, G = [10, 7, 5, 4]; k <= 16 && G.length; k++) { const d = ecart(q.age - k * 0.25); if (vus.some((z) => Math.abs(haut(bout, z) - haut(bout, d)) < 2.9)) continue; vus.unshift(d); const n = G.shift() * (actif === 0 ? 1.3 : libre ? 1 : 0.5); branche(d, (u) => mel(n, 3, borne(u * 1.6))); }
  const vif = vus.pop(); vus.length = 0;
  branche(vif, actif === 0 ? (u) => mel(15, 6, borne(u * 1.6)) : actif === 2 ? (u) => mel(6, 15, borne(u * 2 - 1)) : () => gris(1));
  T.trait(arc(COUDE, Y, w, w, 0, 0.5), actif === 1 ? 15 : gris(2));
  T.trait([[COUDE + w, Y], [PIED - 2, Y]], gris(3)); T.rond(PIED, Y, 2, gris(3));
  // l'espace : les ondes quittent le pied, à chaque note
  const m = espace * 5;
  for (let k = 1; k <= Math.ceil(m); k++) {
    const r = 2 + k * 6, a = Math.min(0.1, Math.asin(Math.min(1, 11 / r)) / 2 / Math.PI), passe = q.f * Math.exp(-((q.age * 1.3 - k + 0.6) ** 2)), n = borne(m - k + 1) * borne(11 - 1.5 * k + 7 * passe, 0, 15) * (libre ? 1 : actif === 3 ? 1.5 : 0.5);
    if (n > 2.5) T.trait(arc(PIED, Y, r, r, 0.25 - a, 0.25 + a), Math.min(15, n));
  }
  // le diapason passe entre les mots et leurs nombres
  FICHE.molettes.forEach((m, i) => { const x = 16 + 32 * i; petitAuCentre(T, x, 18, m.nom, grisMot(actif, i)); finAuCentre(T, x, 51, String(Math.round(v[i])), 3, grisNombre(actif, i)); });
  const l = largeurPetit(piste) + 6, r = largeurFin(nom, 3, 2) > 124 - l ? 2 : 3;
  fin(T, 1, 1, nom, r, libre ? 15 : 8, 2); T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, piste, 7);
}

/** La pieuvre cachée : elle sort de derrière le manche, et chaque note la fait trembler des pieds à la tête. */
export function cachette(T, { v, piste }, t, vie) {
  if (vie <= 0) return; const q = note(piste, t), tremble = 1.7 * q.f * Math.exp(-q.age * mel(0.9, 0.25, v[1] / 100)), x = 86 + tremble * Math.sin(q.age * 11);
  T.fenetre(0, 24, 127, 35); mini(T, x, 36 + 14 * (1 - vie), { r: 3.3, cache: false, humeur: tremble > 0.5 ? 'clos' : 'ouverts', rot: 0.02 * tremble * Math.sin(q.age * 11) }); T.fenetre();
}
