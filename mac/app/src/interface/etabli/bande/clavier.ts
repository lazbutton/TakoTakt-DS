// Les touches de la bande : où elles sont, laquelle est sous le doigt, avec quelle force, et par quel do elles commencent.
// Des fonctions pures, en points de l'écran.
import { sorteDe, type Projet } from '../../../modele';
import { touchesDe, type Touche } from '../../modes/tiroirs/son/sculpter/clavier';
import type { Sous } from './doigts';

/** Aucune cible plus étroite sous un doigt (mac/PLAN-IPHONE.md, « Les règles de l'écran »). */
export const CIBLE = 44;

/** Combien de touches blanches : autant qu'il en tient à 44 points ; sur un écran large, comme la maquette. */
export function nombreDeBlanches(largeur: number): number {
  const tiennent = Math.max(Math.floor(largeur / CIBLE), 1);
  return Math.min(tiennent, largeur > 1500 ? 29 : 22);
}

/** Une touche noire se dessine sur 0,58 blanche ; elle se touche sur 0,72 : au doigt, c'est elle qu'on manque. */
export const NOIRE = { dessin: 0.58, doigt: 0.72, haut: 0.6 } as const;
/** Pour quitter une touche, le doigt en sort d'autant de points : un doigt posé sur le bord ne tremble pas entre deux. */
export const LISIERE = 4;

/** Les touches depuis ce do : les blanches, puis les noires, qui passent devant. */
export function touches(premiere: number, largeur: number, hauteur: number): readonly Touche[] {
  const n = nombreDeBlanches(largeur);
  const unite = largeur / n;
  return touchesDe(premiere, largeur, hauteur, n).map((t) => {
    if (!t.noire) return t;
    const l = unite * NOIRE.doigt;
    return { ...t, x: t.x + t.l / 2 - l / 2, l, h: hauteur * NOIRE.haut };
  });
}

/** Plus bas sur la touche, plus fort : la même loi que le clavier et les pads du Mac (composants/touches.ts). */
export const forceDe = (y: number, hauteur: number): number =>
  Math.round(Math.min(Math.max(30 + (97 * y) / (hauteur * 0.9), 1), 127));

/** Le haut des touches est celui de la bande : on n'en sort pas par là. */
const dans = (t: Touche, x: number, y: number, marge: number): boolean =>
  x >= t.x - marge && x < t.x + t.l + marge && y < t.h + marge;

/**
 * La touche sous ce point, les noires d'abord. « tient » : la note que ce doigt tient déjà, qu'il garde tant qu'il n'en
 * est pas franchement sorti. Un doigt parti au-dessus ou au-dessous de la bande reste sur sa touche ; parti à gauche ou à
 * droite, sur la dernière.
 */
export function sousLeDoigt(
  l: readonly Touche[],
  largeur: number,
  hauteur: number,
  x: number,
  y: number,
  tient: number | null = null,
): Sous | null {
  const X = Math.min(Math.max(x, 0), largeur - 0.01);
  const Y = Math.min(Math.max(y, 0), hauteur - 0.01);
  const la = l.findLast((t) => dans(t, X, Y, 0));
  const garde = tient === null ? undefined : l.find((t) => t.note === tient && dans(t, X, Y, LISIERE));
  // Une noire est posée sur sa blanche : on quitte la blanche en entrant franchement dans la noire.
  const reste = garde !== undefined && (garde.noire || la?.noire !== true || !dans(la, X, Y, -LISIERE));
  const t = reste ? garde : la;
  return t === undefined ? null : { cible: t.note, force: forceDe(Y, t.h) };
}

/** Le do d'où partent les touches d'une piste : celui de la maquette ; deux octaves plus bas pour une basse. */
const DEPART = 48;
const DEPART_DE_LA_BASSE = 24;

/**
 * Par quel do commencer : celui de sa sorte ; si le motif de la piste sort de ces touches, celui, le plus proche, qui le
 * montre. Une basse écrite deux octaves plus haut se joue donc là où on l'entend.
 */
export function premiereTouche(p: Projet, tranche: number, notesDuMotif: readonly number[], blanches: number): number {
  let premiere = sorteDe(p, tranche) === 'basse' ? DEPART_DE_LA_BASSE : DEPART;
  if (notesDuMotif.length === 0) return premiere;
  const bas = Math.min(...notesDuMotif);
  const haut = Math.max(...notesDuMotif);
  const demiTons = [0, 2, 4, 5, 7, 9, 11];
  const etendue = 12 * Math.floor((blanches - 1) / 7) + (demiTons[(blanches - 1) % 7] ?? 0);
  while (haut > premiere + etendue && premiere + 12 + etendue <= 127) premiere += 12;
  while (bas < premiere && premiere >= 12) premiere -= 12;
  return premiere;
}
