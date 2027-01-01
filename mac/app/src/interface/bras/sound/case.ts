// Une case : le mot d'un réglage, sa valeur en grand, sa jauge à la teinte du bras. On la touche pour la choisir (le cadre),
// on glisse pour la régler ; un choix déjà pris passe au suivant.
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import type { Contexte } from '../page';
import type { Teinte } from '../toile';
import {
  BLANC,
  cadre,
  coupe,
  ETEINT,
  FAIBLE,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  nombreDansSaCase,
  trait,
} from '../traits';
import { CHOIX_PAR_TRAVERSEE, PAR_TRAVERSEE } from './course';
import type { Lieu } from './groupes';
import { loupe } from './loupe.svelte';
import { avancer, mener } from './mener';
import type { Montre } from './montre';

export const LARGEUR = 62;
/** Ce que prennent le mot, la valeur et la jauge ; le cadre en a un de plus. */
export const HAUTEUR = 39;
/** Le chemin d'un doigt pour toute la course d'un nombre, et pour un choix de plus, en unités. */
const [COURSE, CRAN] = [90, 14];
/** Au-delà, la jauge d'un choix est celle d'un nombre. */
const SEGMENTS = 8;

const ligne = (X: Contexte, a: number, b: number, y: number, n: number, gras: number, teinte: Teinte | null): void =>
  trait(X.E, [[a, y], [b, y]], n, { gras, teinte }); // prettier-ignore

/** « siens » : ce qu'y fait un doigt, quand le réglage n'est pas d'un groupe de SOUND (« lieu » ne sert alors à rien).
 * « large » : une rangée qui en tient plus de quatre les serre. */
export function dessinerUneCase(
  X: Contexte,
  x: number,
  y: number,
  h: number,
  m: Montre,
  lieu: Lieu,
  bras_: Teinte | null,
  siens?: Actes,
  large = LARGEUR,
): void {
  const { E } = X;
  const cx = x + large / 2;
  const y0 = y + (h - HAUTEUR) / 2;
  const la = bras.croix === m.id;
  const encre = m.vain ? FAIBLE : BLANC;
  const teinte = m.vain ? null : bras_;
  if (la) cadre(E, x + 1, y0 - 1, large - 2, HAUTEUR + 1);
  // Serrée, la case donne presque toute sa largeur à ses mots.
  const place = large - (large < LARGEUR ? 4 : 8);
  const nom = coupe(m.nom, place, 1.5);
  lib(E, cx, y0 + 3, nom, { n: la ? BLANC : m.vain ? ETEINT : MOT, a: 'c' });
  if (largeurNombre(m.dit) <= place) nombreDansSaCase(E, cx, y0 + 12, m.dit, large, encre);
  else {
    const z = largeurMot(m.dit) <= place ? 2 : 1.5;
    mot(E, cx, y0 + 17, coupe(m.dit, place, z), { n: encre, a: 'c', z });
  }
  const [a, b, yj] = [x + 9, x + large - 9, y0 + 36];
  if (m.jauge !== undefined) m.jauge(X, a, b, yj, encre, teinte);
  else if (m.choix !== null && m.choix <= SEGMENTS) {
    const l = (b - a) / m.choix;
    for (let i = 0; i < m.choix; i++) {
      const ici = i === m.place;
      ligne(X, a + i * l + 1, a + (i + 1) * l - 1, yj, ici ? encre : ETEINT, ici ? 0.9 : 0.6, ici ? teinte : null);
    }
  } else {
    const t = m.choix === null ? m.place : m.place / (m.choix - 1);
    const [de, v] = [a + (b - a) * m.centre, a + (b - a) * t];
    ligne(X, a, b, yj, ETEINT, 0.6, null);
    if (Math.abs(v - de) > 1) ligne(X, de, v, yj, encre, 0.9, teinte);
    trait(E, [[v, yj - 2], [v, yj + 1]], encre, { gras: 0.9 }); // prettier-ignore
  }
  if (m.vain) return;
  if (siens !== undefined) {
    X.cible(x, y, large, h, siens);
    return;
  }
  // Une case se règle plus vite que le dessin : sur elle, on vise ; sur lui, on cherche.
  const parUnite =
    m.choix === null ? 1 / (m.auPas ?? m.course ?? COURSE) / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE;
  X.cible(x, y, LARGEUR, h, {
    nom: `réglage ${m.id}`,
    faire: () => (la ? avancer(lieu, m.id) : (bras.croix = m.id)),
    valeur: () => m.place,
    glisser(d, _, g) {
      if (bras.croix !== m.id) bras.croix = m.id;
      if (m.enGrand !== undefined) loupe.ici = m.id;
      mener(g.numero, lieu, m.id, d * parUnite);
    },
    lacher: () => void (loupe.ici = null),
  });
}
