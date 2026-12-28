// La souris sur la grille et sur la bande : un geste, un seul numéro, un seul « défaire ».
//
//   du vide          pose ; en tirant, allonge
//   une note         la choisit ; en tirant, la pousse avec toutes celles qui sont prises ; par son bout droit, les allonge
//   la même encore   l'ôte
//   ⇧, ou SELECT     tire un rectangle qui prend des notes ; un clic en ajoute ou en retire une
//   le bouton droit  ôte
//
// Sur la bande, tirer vers le haut ou le bas règle la force ; sur la grille, la hauteur.
//
// Le geste repart à chaque mouvement du motif où il a commencé (loi.ts).
import type { Geste } from '../souris';
import { entendre } from './entendre';
import { ecriture } from './etat.svelte';
import {
  allonger,
  dedans,
  hauteurDeLaLigne,
  idsDe,
  oter,
  poser,
  pousser,
  regler,
  sous,
  type Motif,
  type Note,
  type Vue,
} from './loi';

/** Où est la souris : en pas et en lignes, avec leurs fractions ; sur la bande, « force » de 0 à 1. */
export interface Ici {
  readonly k: number;
  readonly l: number;
  readonly force: number;
}
/** La surface : ce qu'elle a de lignes (1 : une bande), sa première ; le bout droit d'une note, en pas. */
export interface Surface {
  readonly lignes: number;
  readonly haut: number;
  readonly bout: number;
}
type Quoi = 'cadre' | 'pousser' | 'allonger' | 'choisir' | 'forcer' | 'rien';
interface Prise {
  quoi: Quoi;
  readonly v: Vue;
  readonly s: Surface;
  readonly numero: number;
  readonly de: Ici;
  /** Les pas pris en commençant ; la note sous la souris. */
  readonly ks: readonly number[];
  readonly note: Note | null;
  /** Elle était déjà prise, et seule. */
  readonly deja: boolean;
  bouge: boolean;
  dl: number;
}
let prise: Prise | null = null;
/** De combien il faut tirer un pavé de la bande, en unités, avant de savoir dans quel sens. */
const DECIDE = 4;

const surLaBande = (v: Vue): boolean => v.sorte === 'accord' || v.sorte === 'tranche';
const trouver = (v: Vue, s: Surface, ou: Ici): Note | null => sous(v, ou.k, s.haut, surLaBande(v) ? null : ou.l);

export function commencer(s: Surface, ou: Ici, numero: number, g: Geste): void {
  const v = ecriture.vue;
  prise = null;
  if (v === null) return;
  const k = Math.min(Math.max(Math.floor(ou.k), 0), v.n - 1);
  const note = trouver(v, s, ou);
  const avant = ecriture.sel;
  const commun = { v, s, numero, de: ou, note, bouge: false, dl: 0 };
  if (g.maj || ecriture.choisit) {
    prise = { ...commun, quoi: 'cadre', ks: avant, deja: false };
    return;
  }
  if (note !== null) {
    const deja = avant.includes(note.k);
    if (!deja) ecriture.prendre([note.k]);
    ecriture.toucher(note.k);
    const bout = v.sorte !== 'tranche' && ou.k > note.k + note.duree - s.bout;
    prise = {
      ...commun,
      quoi: bout ? 'allonger' : surLaBande(v) ? 'choisir' : 'pousser',
      ks: deja ? avant : [note.k],
      deja: deja && avant.length === 1,
    };
    entendre(v, note.k);
    return;
  }
  // Cliquer à côté de celles qu'on a prises les lâche, et n'écrit rien.
  if (avant.length > 1) {
    ecriture.lacher();
    return;
  }
  const hauteur =
    v.sorte === 'tranche' ? Math.floor(k / v.tenue) % 8 : hauteurDeLaLigne(v, s.haut, Math.floor(ou.l)); // prettier-ignore
  const motif = surLaBande(v) ? poser(v, k, hauteur, Math.max(Math.round(ou.force * 127), 20)) : poser(v, k, hauteur);
  const pose = { ...v, motif };
  ecriture.ecrire(v, motif, numero);
  ecriture.prendre([k]);
  ecriture.toucher(k);
  // Le reste du geste repart d'elle.
  prise = { ...commun, v: pose, quoi: v.sorte === 'tranche' ? 'rien' : 'allonger', ks: [k], deja: false, bouge: true };
  entendre(pose, k);
}

export function suivre(ou: Ici, g: Geste): void {
  const p = prise;
  if (p === null) return;
  const { v, ks, de, numero } = p;
  const dk = Math.floor(ou.k) - Math.floor(de.k);
  const ecrire = (motif: Motif): void => {
    p.bouge = true;
    ecriture.ecrire(v, motif, numero);
  };
  switch (p.quoi) {
    case 'cadre':
      p.bouge ||= Math.hypot(g.dx, g.dy) > DECIDE;
      if (p.bouge) encadrer(p, ou);
      return;
    case 'allonger':
      if (dk !== 0 || p.bouge) ecrire(allonger(v, ks, dk));
      return;
    case 'choisir':
      if (Math.hypot(g.dx, g.dy) < DECIDE) return;
      p.quoi = Math.abs(g.dx) > Math.abs(g.dy) ? 'pousser' : 'forcer';
      return suivre(ou, g);
    case 'forcer':
      return ecrire(regler(v, ks, idsDe(v.sorte).velocite, Math.round((ou.force - de.force) * 127)));
    case 'pousser': {
      const dl = surLaBande(v) ? 0 : Math.floor(de.l) - Math.floor(ou.l);
      if (dk === 0 && dl === 0 && !p.bouge) return;
      const motif = pousser(v, ks, dk, dl);
      if (motif === null) return;
      ecrire(motif);
      const la = ks.map((k) => k + dk);
      ecriture.prendre(la, ks.length > 1);
      const [k] = la;
      if (k === undefined) return;
      ecriture.toucher(k);
      if (dl !== p.dl && p.note !== null) entendre({ ...v, motif }, p.note.k + dk);
      p.dl = dl;
    }
  }
}
function encadrer({ v, s, de, ks }: Prise, ou: Ici): void {
  const [k0, k1] = [Math.max(Math.min(de.k, ou.k), 0), Math.min(Math.max(de.k, ou.k), v.n)];
  const [l0, l1] = [Math.max(Math.min(de.l, ou.l), 0), Math.min(Math.max(de.l, ou.l), s.lignes)];
  ecriture.cadre = { k0, k1, l0, l1 };
  const lignes = surLaBande(v) ? null : ([Math.floor(l0), Math.ceil(l1) - 1] as const);
  // ⇧ ajoute à ce qu'on avait pris ; SELECT repart de rien.
  const avant = ecriture.choisit ? [] : ks;
  ecriture.prendre([...avant, ...dedans(v, s.haut, [Math.floor(k0), Math.ceil(k1) - 1], lignes)], true);
}

export function lacher(annule: boolean): void {
  const p = prise;
  prise = null;
  if (p === null) return;
  if (p.quoi === 'cadre') {
    ecriture.cadre = null;
    if (p.bouge) ecriture.choisit = false;
    else if (!annule) choisirUne(p);
    return;
  }
  if (annule || p.bouge || p.note === null) return;
  if (p.deja) {
    ecriture.ecrire(p.v, oter(p.v, p.ks), p.numero);
    ecriture.prendre([]);
  } else if (p.ks.length > 1) ecriture.prendre([p.note.k]);
}
/** ⇧ clic : une note de plus, ou de moins ; dans le vide, on colle là. */
function choisirUne({ note, ks, de }: Prise): void {
  if (note === null) {
    ecriture.prendre([]);
    ecriture.toucher(Math.max(Math.floor(de.k), 0));
  } else ecriture.prendre(ks.includes(note.k) ? ks.filter((k) => k !== note.k) : [...ks, note.k], true);
}

/** Le bouton droit ôte celle qui est dessous. */
export function oterSous(s: Surface, ou: Ici, numero: number): void {
  const v = ecriture.vue;
  const note = v === null ? null : trouver(v, s, ou);
  if (v !== null && note !== null) ecriture.ecrire(v, oter(v, [note.k]), numero);
}
