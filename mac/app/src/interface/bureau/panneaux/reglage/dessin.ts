// Le dessin d'un groupe de réglages : celui du réglage qu'on tient. On y prend le réglage sous la souris (un dessin en a
// quatre, de gauche à droite), et on le tire ; un double clic le remet, la molette le tourne. Il bouge avec la lecture :
// il lui faut une zone à lui. Ce que mesure le moteur le fait vivre (vivant.ts).
import type { Projet } from '../../../../modele';
import { bureau } from '../../etat.svelte';
import { poserUnDessin, type OptionsDeDessin } from '../../dessin';
import type { Contexte } from '../../page';
import { COLONNES, dessinDuGroupe, sousLeDessin, type Groupe } from './groupe';
import { remettre, SUR_LE_DESSIN, tirer } from './mener';
import { ceQueDitLeMoteur } from './regard.svelte';
import { rendreVivant } from './vivant';

/** Un dessin du Pupitre, en points de sa dalle. */
export const DALLE = { l: 128, h: 64 } as const;

/** Son coin en (x, y), « z » unités par point. « p » : ce qu'on montre, le morceau ou le son qu'on essaie. */
export function poserLeDessin(
  X: Contexte,
  x: number,
  y: number,
  z: number,
  p: Projet,
  g: Groupe,
  o: OptionsDeDessin = {},
): void {
  const cases = g.lire(p);
  const la = dessinDuGroupe(cases, bureau.croix);
  if (la === null) return;
  const d = rendreVivant(la, cases, X.joue, X.joue ? ceQueDitLeMoteur(la.page.tranche) : null);
  poserUnDessin(X, { ...d.page, ...(d.dessin === undefined ? {} : { sien: d.dessin }) }, x, y, z, o);
  const l = DALLE.l * z;
  X.cible(x, y, l, DALLE.h * z, {
    nom: 'le dessin du réglage',
    nue: true,
    curseur: 'ew-resize',
    molette: true,
    prendre: (a) => {
      const colonne = Math.min(Math.max(Math.floor(((a.x - x) / l) * COLONNES), 0), COLONNES - 1);
      const m = sousLeDessin(cases, bureau.croix, colonne);
      if (m !== null) bureau.croix = m.id;
    },
    glisser: (d_, _, a) => {
      if (bureau.croix !== null) tirer(g, bureau.croix, d_ * SUR_LE_DESSIN, a.numero);
    },
    double: (a) => {
      if (bureau.croix !== null) remettre(g, bureau.croix, a.numero);
    },
  });
}
