// STEP BY STEP : le réglage choisi, pas après pas, sur la phrase qu'on entend. On le peint : chaque note qu'on traverse
// prend la hauteur de la souris ; le bouton droit lui rend celle du son. Une note qui a la sienne se voit à la teinte du bras.
// Un réglage qui ne va pas aux pas laisse la place à la force des notes.
import { ecrireCible, viseSurLaPiste, VIDE } from '../../../modele';
import { montrer } from '../../bras/sound/montre';
import { nouveauGeste } from '../../composants/gestes';
import { futs } from '../../etat/futs.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { ecriture } from '../compo/etat.svelte';
import {
  courseDUnFut,
  courseDUnLfo,
  deQui,
  ditEn,
  enPart,
  hauteurDe,
  peindre,
  sien,
  valeurEn,
  type Peint,
} from './peindre';
import { tete } from '../compo/grille';
import { nomDuFut } from '../compo/kit';
import { auPas, futDe, idsDe, type Note, type Vue } from '../compo/loi';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { nomme } from '../panneaux/reglage/groupe';
import { BLANC, bouton, couleurDuBras, ETEINT, FAIBLE, grain, lib, MOT, rond, trait } from '../traits';
import { montre, son } from './etat.svelte';

/** Son titre ; ce qui reste sous les notes pour les pas. */
export const TITRE = 24;
const PIED = 7;

export function quoiPeindre(v: Vue): Peint {
  const p = montre();
  const m = nomme(son.groupe, p, bureau.croix);
  if (m !== null && !m.vain) {
    const { id, rang } = m.adresse;
    const cible = ecrireCible(id, rang);
    if (viseSurLaPiste(p, v.tranche, cible, 'verrou') !== null) {
      const course =
        courseDUnFut(id, p.pistes[v.tranche]?.futs[rang]?.reglages ?? VIDE) ??
        courseDUnLfo(id, p.pistes[v.tranche]?.son.reglages ?? VIDE);
      if (course !== undefined) return { nom: m.nom.toUpperCase(), id, choix: null, cible, base: m.place, course };
      const x = montrer(p, m.adresse, { dessin: m.dessin });
      return { nom: m.nom.toUpperCase(), id, choix: x.choix, cible, base: enPart(x.place, x.choix) };
    }
  }
  return { nom: T.force, id: idsDe(v.sorte).velocite, choix: null, cible: null, base: 0 };
}
/** Les notes du bras ; d'un kit, celles du fût choisi. */
const lesNotes = (v: Vue): readonly Note[] =>
  v.sorte === 'kit' ? ecriture.notes.filter((x) => futDe(x.c) === futs.choisi) : ecriture.notes;
/** Combien de pas on montre : un fût a sa longueur à lui. */
const pasMontres = (v: Vue): number =>
  Math.max(v.sorte === 'kit' ? Math.min(v.longueurs[futs.choisi] ?? v.n, v.n) : v.n, 1);

/** Le dernier pas peint du geste : la souris va plus vite que les images, et ne saute aucune note. */
let dernier: number | null = null;

export function titreDuRuban(X: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  if (v === null) return;
  const x = quoiPeindre(v);
  const m = h / 2 - 3.5;
  const qui = v.sorte === 'kit' ? `${deQui(x, nomDuFut(montre().pistes[v.tranche], futs.choisi))} ` : '';
  const titre = `${qui}${x.nom}`;
  const w = lib(X.E, 0, m, titre, { n: BLANC });
  lib(X.E, w + 8, m, T.pasAPas, { n: FAIBLE });
  // Ce qu'on est en train de peindre, tant qu'on peint.
  if (son.peint !== null) return void lib(X.E, l, m, son.peint, { n: BLANC, a: 'd' });
  const { cible } = x;
  if (cible === null || !lesNotes(v).some((n) => sien(x, auPas(v, n.c).p) !== undefined)) return;
  bouton(X, l - 60, 0, 60, h, T.effacer, () => {
    const ici = ecriture.relire(v);
    if (ici === null) return;
    const toutes = lesNotes(ici).map((n) => n.c);
    ecriture.ecrire(ici, peindre(ici, x, toutes, null), nouveauGeste());
  }, { a: 'd', n: MOT }); // prettier-ignore
}

export function leRuban(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const x = quoiPeindre(v);
  const teinte = couleurDuBras(bureau.place);
  const n = pasMontres(v);
  const w = l / n;
  const sol = h - PIED;
  const haut = sol - 5;
  const y = (part: number): number => sol - 2 - part * haut;
  const ici = tete(X, v);
  for (let k = 0; k < n; k++)
    if (n <= 32 || k % 2 === 0 || k === ici) grain(E, (k + 0.5) * w, sol + 4, k === ici ? BLANC : k % 4 === 0 ? 5 : ETEINT, k === ici ? 1.4 : 0.8); // prettier-ignore
  if (x.cible !== null) trait(E, [[0, y(x.base)], [l, y(x.base)]], ETEINT, { gras: 0.6, tirets: [1.5, 4] }); // prettier-ignore
  const notes = lesNotes(v);
  for (const note of notes) {
    if (note.k >= n) continue;
    const { p } = auPas(v, note.c);
    const propre = x.cible === null || sien(x, p) !== undefined;
    const [x1, x2] = [note.k * w + 1.5, Math.max((note.k + note.duree) * w - 1.5, note.k * w + 4)];
    const m = y(hauteurDe(x, p));
    trait(E, [[x1, sol], [x1, m], [x2, m], [x2, sol]], propre ? BLANC : FAIBLE, { teinte: propre ? teinte : null, gras: propre ? 1.05 : 0.7 }); // prettier-ignore
    if (x.cible !== null && propre) rond(E, (x1 + x2) / 2, Math.max(m - 4, 1.5), 1.6, BLANC);
  }
  const pasSous = (u: number): number => Math.min(Math.max(Math.floor(u / w), 0), n - 1);
  const sous = (k: number): Note | undefined => notes.findLast((q) => k >= q.k && k < q.k + q.duree);
  X.cible(0, 0, l, h, {
    nom: 'pas à pas',
    nue: true,
    curseur: 'crosshair',
    suivre: (u, t, debut, numero) => {
      const [k, moi] = [pasSous(u), ecriture.relire(v)];
      const de = debut ? k : (dernier ?? k);
      dernier = k;
      if (moi === null) return;
      const la = new Set<number>();
      for (let i = Math.min(de, k); i <= Math.max(de, k); i++) {
        const note = sous(i);
        if (note !== undefined) la.add(note.c);
      }
      if (la.size === 0) return;
      const part = Math.min(Math.max((sol - 2 - t) / haut, 0), 1);
      son.peint = ditEn(x, part);
      son.preparer(numero);
      const prete = ecriture.relire(v) ?? moi;
      // Un fût qui vient de passer en couches n'a plus la même course.
      const y = quoiPeindre(prete);
      ecriture.ecrire(prete, peindre(prete, y, [...la], valeurEn(y, part)), numero);
    },
    lacher: () => {
      dernier = null;
      son.peint = null;
    },
    droit: (g) => {
      const note = sous(pasSous(g.x));
      const moi = ecriture.relire(v);
      if (note !== undefined && moi !== null) ecriture.ecrire(moi, peindre(moi, x, [note.c], null), g.numero);
    },
  });
}
