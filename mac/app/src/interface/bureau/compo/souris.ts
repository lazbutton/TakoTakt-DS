// La souris sur la grille et sur la bande : un geste, un seul numéro, un seul « défaire ».
//
//   du vide          pose ; en tirant, allonge
//   une note         la choisit ; en tirant, la pousse avec toutes celles qui sont prises ; par son bout droit, les allonge
//   ⌥ une note       en tirant, la copie, avec toutes celles qui sont prises (COMPOSE)
//   la même encore   l'ôte
//   ⇧, ou SELECT     tire un rectangle qui prend des notes ; un clic en ajoute ou en retire une
//   le bouton droit  ôte
//
// Sur un kit, cliquer une frappe l'ôte tout de suite, et tirer règle ou pousse : vers le bas l'adoucit, de côté la pousse ;
// du vide, de côté, on en pose à chaque pas traversé. Sur la bande, tirer vers le haut ou le bas règle la force ; sur la grille, la hauteur.
//
// Le geste repart à chaque mouvement du motif où il a commencé (loi.ts).
import type { Geste } from '../souris';
import { futs } from '../../etat/futs.svelte';
import { deposer } from './actes';
import { entendre } from './entendre';
import { ecriture } from './etat.svelte';
import {
  allonger,
  auPas,
  caseDe,
  copierVers,
  dedans,
  futDe,
  hauteurDeLaLigne,
  idsDe,
  joue,
  lue,
  oter,
  pasDe,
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
/** La surface : la phrase qu'on y a dessinée ; ce qu'elle a de lignes (1 : une bande), sa première ; le bout droit d'une note, en
 * pas. */
export interface Surface {
  readonly v: Vue;
  readonly lignes: number;
  readonly haut: number;
  readonly bout: number;
}
type Quoi = 'cadre' | 'pousser' | 'allonger' | 'choisir' | 'forcer' | 'poser' | 'rien';
interface Prise {
  quoi: Quoi;
  readonly v: Vue;
  readonly s: Surface;
  readonly numero: number;
  readonly de: Ici;
  /** Les cases prises en commençant ; la note sous la souris. */
  readonly cs: readonly number[];
  readonly note: Note | null;
  /** Elle était déjà prise, et seule. */
  readonly deja: boolean;
  /** ⌥ : celles d'où l'on part restent. */
  readonly copie: boolean;
  bouge: boolean;
  dl: number;
}
let prise: Prise | null = null;
/** De combien il faut tirer un pavé de la bande ou un coup d'un kit, en unités, avant de savoir dans quel sens. */
const DECIDE = 4;
/** Ce qu'une note courte laisse toujours à gauche de son bout, en pas : de quoi la pousser. */
const POIGNEE = 0.25;
/** Ce qu'une unité tirée vers le bas ôte à la force d'un coup, une ligne d'un kit étant basse. */
const DOUCEUR = 1.6;

const surLaBande = (v: Vue): boolean => v.sorte === 'accord' || v.sorte === 'tranche';
/** Sur un kit, une redite d'un fût court est le pas qu'elle redit. */
const auPasLu = (v: Vue, ou: Ici): number =>
  v.sorte === 'kit' ? pasDe(lue(v, Math.floor(ou.l), Math.min(Math.max(Math.floor(ou.k), 0), v.n - 1))) : ou.k;
const trouver = (v: Vue, s: Surface, ou: Ici): Note | null =>
  sous(v, auPasLu(v, ou), s.haut, surLaBande(v) ? null : ou.l);

export function commencer(s: Surface, ou: Ici, numero: number, g: Geste): void {
  const v = ecriture.relire(s.v);
  prise = null;
  deposer();
  if (v === null) return;
  const kit = v.sorte === 'kit';
  const f = kit ? Math.floor(ou.l) : 0;
  const k = Math.min(Math.max(Math.floor(auPasLu(v, ou)), 0), v.n - 1);
  const c = caseDe(f, k);
  const note = trouver(v, s, ou);
  const avant = ecriture.prisesDans(v);
  const copie = g.alt && v.section !== null;
  const commun = { v, s, numero, de: ou, note, copie, bouge: false, dl: 0 };
  if (g.maj || ecriture.choisit) {
    prise = { ...commun, quoi: 'cadre', cs: avant, deja: false };
    return;
  }
  if (kit && futs.choisi !== f) futs.choisir(f);
  if (note !== null) {
    const deja = avant.includes(note.c);
    if (!deja) ecriture.prendre(kit ? [] : [note.c], false, v);
    ecriture.toucher(note.c);
    const bout = !copie && v.sorte !== 'tranche' && !kit && ou.k > note.k + Math.max(note.duree - s.bout, POIGNEE);
    prise = {
      ...commun,
      quoi: bout ? 'allonger' : surLaBande(v) || kit ? 'choisir' : 'pousser',
      cs: deja ? avant : [note.c],
      deja: kit || (deja && avant.length === 1),
    };
    // Sur un kit, un clic l'ôte : on ne la fait pas entendre pour cela.
    if (!kit) entendre(v, note.c);
    return;
  }
  // Cliquer à côté de celles qu'on a prises les lâche, et n'écrit rien.
  if (avant.length > 1) {
    ecriture.lacher();
    return;
  }
  const hauteur =
    v.sorte === 'tranche' ? Math.floor(k / v.tenue) % 8 : hauteurDeLaLigne(v, s.haut, Math.floor(ou.l)); // prettier-ignore
  const motif = surLaBande(v) ? poser(v, c, hauteur, Math.max(Math.round(ou.force * 127), 20)) : poser(v, c, hauteur);
  const pose = { ...v, motif };
  ecriture.ecrire(v, motif, numero);
  ecriture.prendre(kit ? [] : [c], false, v);
  ecriture.toucher(c);
  // Le reste du geste repart d'elle.
  const quoi = v.sorte === 'tranche' ? 'rien' : kit ? 'choisir' : 'allonger';
  prise = { ...commun, v: pose, quoi, cs: [c], deja: false, bouge: true };
  entendre(pose, c);
}

export function suivre(ou: Ici, g: Geste): void {
  const p = prise;
  if (p === null) return;
  const { v, cs, de, numero } = p;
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
      // Une note qu'on vient de poser ne se raccourcit pas : on n'a pas pris son bout.
      if (p.note === null) ecrire(allonger(v, cs, dk));
      else if (p.bouge || dk !== 0 || Math.abs(g.dx) > DECIDE) ecrire(allonger(v, cs, dk, ou.k - de.k));
      return;
    case 'choisir':
      if (Math.hypot(g.dx, g.dy) < DECIDE) return;
      // Un coup qu'on vient de poser sur un kit en pose d'autres, de côté ; un coup écrit se pousse.
      p.quoi = Math.abs(g.dx) <= Math.abs(g.dy) ? 'forcer' : p.note === null ? 'poser' : 'pousser';
      return suivre(ou, g);
    case 'poser':
      return poserJusque(p, ou);
    case 'forcer':
      return ecrire(regler(v, cs, idsDe(v.sorte).velocite, v.sorte === 'kit' ? Math.round(-g.dy * DOUCEUR) : Math.round((ou.force - de.force) * 127))); // prettier-ignore
    case 'pousser': {
      const dl = surLaBande(v) || v.sorte === 'kit' ? 0 : Math.floor(de.l) - Math.floor(ou.l);
      if (dk === 0 && dl === 0 && !p.bouge) return;
      const motif = (p.copie ? copierVers : pousser)(v, cs, dk, dl);
      if (motif === null) return;
      ecrire(motif);
      const la = cs.map((c) => c + dk);
      if (v.sorte !== 'kit' || cs.length > 1) ecriture.prendre(la, cs.length > 1, v);
      const [premiere] = la;
      if (premiere === undefined) return;
      ecriture.toucher(premiere);
      if (dl !== p.dl && p.note !== null) entendre({ ...v, motif }, p.note.c + dk);
      p.dl = dl;
    }
  }
}
/** Sur un kit, à chaque pas vide traversé depuis le départ, sur le fût d'où l'on est parti ; revenir les reprend. */
function poserJusque({ v, cs, de, numero }: Prise, ou: Ici): void {
  const [c] = cs;
  if (c === undefined) return;
  const f = futDe(c);
  const [a, b] = [de.k, ou.k].map((x) => Math.min(Math.max(Math.floor(x), 0), v.n - 1)).toSorted((x, y) => x - y);
  let ici = v;
  for (let k = a ?? 0; k <= (b ?? 0); k++) {
    const la = lue(v, f, k);
    if (!joue(ici, auPas(ici, la))) ici = { ...ici, motif: poser(ici, la, f) };
  }
  ecriture.ecrire(v, ici.motif, numero);
  const derniere = lue(v, f, Math.min(Math.max(Math.floor(ou.k), 0), v.n - 1));
  if (derniere === ecriture.case) return;
  ecriture.toucher(derniere);
  entendre(ici, derniere);
}
function encadrer({ v, s, de, cs }: Prise, ou: Ici): void {
  const [k0, k1] = [Math.max(Math.min(de.k, ou.k), 0), Math.min(Math.max(de.k, ou.k), v.n)];
  const [l0, l1] = [Math.max(Math.min(de.l, ou.l), 0), Math.min(Math.max(de.l, ou.l), s.lignes)];
  ecriture.cadre = { k0, k1, l0, l1 };
  const lignes = surLaBande(v) ? null : ([Math.floor(l0), Math.ceil(l1) - 1] as const);
  // ⇧ ajoute à ce qu'on avait pris ; SELECT repart de rien.
  const avant = ecriture.choisit ? [] : cs;
  ecriture.prendre([...avant, ...dedans(v, s.haut, [Math.floor(k0), Math.ceil(k1) - 1], lignes)], true, v);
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
    // Sur un kit, celle qu'on clique, prise ou non.
    ecriture.ecrire(p.v, oter(p.v, p.v.sorte === 'kit' ? [p.note.c] : p.cs), p.numero);
    ecriture.prendre([], false, p.v);
  } else if (p.cs.length > 1) ecriture.prendre([p.note.c], false, p.v);
}
/** ⇧ clic : une note de plus, ou de moins ; dans le vide, on colle là. */
function choisirUne({ v, note, cs, de }: Prise): void {
  if (note === null) {
    ecriture.prendre([], false, v);
    ecriture.toucher(caseDe(v.sorte === 'kit' ? Math.floor(de.l) : 0, Math.max(Math.floor(de.k), 0)));
  } else ecriture.prendre(cs.includes(note.c) ? cs.filter((c) => c !== note.c) : [...cs, note.c], true, v);
}

/** Le bouton droit ôte celle qui est dessous. */
export function oterSous(s: Surface, ou: Ici, numero: number): void {
  const v = ecriture.relire(s.v);
  const note = v === null ? null : trouver(v, s, ou);
  if (v !== null && note !== null) ecriture.ecrire(v, oter(v, [note.c]), numero);
}
