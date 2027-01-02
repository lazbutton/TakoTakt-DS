// La carte du tour en six gestes et son trait, devant tout (../page.ts, « dessus »). Où il en est : etat.svelte.ts ; ce
// qu'il vise et où la carte se pose : loi.ts. La carte n'a pas le cadre de ce qu'on choisit : le fond plein et le filet
// gris d'une bulle ; ce qu'elle montre a un trait, pas un cadre.
import { atelier } from '../../etat/atelier.svelte';
import { TOUR } from '../../textes/compose-tour';
import { enLignes } from '../aide/loi';
import { trace } from '../mouvement';
import type { Panneau, Zone } from '../page';
import { CIBLE, type Boite, type Place } from '../place';
import { BLANC, bouton, CLAIR, FOND, forme, grain, largeurMot, lib, MOT, trait } from '../traits';
import { tour, TRAIT } from './etat.svelte';
import { ETAPES, leTrait, poserLaCarte, SUR_MIX, type Vise } from './loi';

/** La carte : sa largeur, son air, ses lettres, le rang d'une ligne ; ce qu'elle laisse jusqu'à ce qu'elle montre. */
const [LARGE, AIR, TITRE, Z, RANG, ECART] = [232, 12, 2, 1.35, 12, 34] as const;
const mesure = (s: string): number => largeurMot(s, Z);
/** Selon ce qu'elle montre, la même étape a d'autres mots. */
const AILLEURS: Readonly<Record<string, string>> = {
  'section 1': TOUR.surLaCarte,
  [SUR_MIX]: TOUR.surMix,
  exporter: TOUR.surLaFeuille,
};

/** Ce que dit la carte à ce rang, d'après ce qu'elle montre. */
function mots(rang: number, vise: Vise | null): { readonly titre: string; readonly lignes: readonly string[] } {
  const etape = ETAPES[rang];
  const { titre, dit } = etape === undefined ? TOUR.fin : TOUR.etapes[etape];
  const phrase = (vise !== null && AILLEURS[vise.nom]) || dit;
  return { titre: titre.toUpperCase(), lignes: enLignes(phrase.toUpperCase(), LARGE - 2 * AIR, mesure) };
}

function laCarte(rang: number, boite: Boite, lignes: readonly string[], titre: string): Zone {
  const fin = ETAPES[rang] === undefined;
  return {
    ...boite,
    nom: 'tour, sa carte',
    dessiner(X, l, h) {
      const E = X.E;
      E.vider(0, 0, l, h);
      forme(E, 0.75, 0.75, l - 1.5, h - 1.5, FOND, { r: 6 });
      // Ce qui est sous elle ne se touche pas.
      X.cible(0, 0, l, h, { nom: 'le tour', nue: true, curseur: 'default', prendre: () => undefined });
      // Six points : ceux qui sont faits, celui où l'on est.
      for (let i = 0; i < ETAPES.length; i++)
        grain(E, AIR + 3 + i * 9, AIR + 2, i <= rang ? BLANC : FOND, i === rang ? 2.6 : 1.6);
      if (!fin) lib(E, l - AIR, AIR - 1, TOUR.rang(rang + 1, ETAPES.length), { n: MOT, a: 'd' });
      lib(E, AIR, AIR + 13, titre, { n: BLANC, z: TITRE });
      for (const [i, s] of lignes.entries()) lib(E, AIR, AIR + 31 + i * RANG, s, { n: CLAIR, z: Z });
      const r = CIBLE / X.place.s;
      const y = h - r - 4;
      if (!fin) {
        lib(E, AIR, y + r / 2 - 3, TOUR.exemple.toUpperCase(), { n: MOT });
        const w = largeurMot(TOUR.passer.toUpperCase(), 1.5) + 2 * AIR;
        bouton(X, l - w, y, w - 4, r, TOUR.passer.toUpperCase(), () => tour.sauter(), { nom: 'skip the tour' });
        return;
      }
      // L'export finit avant que le nôtre revienne : changer de morceau le couperait.
      const attend = atelier.exporte;
      const s = (attend ? TOUR.exporte : TOUR.revenir).toUpperCase();
      bouton(X, AIR, y, l - 2 * AIR, r, s, attend ? null : () => tour.finir(), { n: BLANC, nom: 'back to my song' });
    },
  };
}

/** Le trait, de la carte à ce qu'elle montre ; il se dessine quand la cible change. */
function leMontre(carte: Boite, q: Vise): Zone {
  const [de, a] = leTrait(carte, q);
  const air = 6;
  const boite = {
    x: Math.min(de.x, a.x) - air,
    y: Math.min(de.y, a.y) - air,
    l: Math.abs(a.x - de.x) + 2 * air,
    h: Math.abs(a.y - de.y) + 2 * air,
  };
  return {
    ...boite,
    nom: 'tour, son trait',
    dessiner(X) {
      const t = trace(X, TRAIT);
      const d = [de.x - boite.x, de.y - boite.y] as const;
      const f = [d[0] + (a.x - de.x) * t, d[1] + (a.y - de.y) * t] as const;
      trait(X.E, [[...d], [...f]], BLANC, { gras: 1.1 });
      if (t >= 1) grain(X.E, f[0], f[1], BLANC, 2.6);
    },
  };
}

function laPlace(vise: Vise | null, P: Place, h: number): Boite {
  const fenetre = { L: P.L, H: P.H, barre: P.barre.y + P.barre.h };
  if (vise !== null) return poserLaCarte(vise, fenetre, LARGE, h, ECART, vise.nom === 'exporter');
  // Rien à montrer (le dernier mot, ou ce qu'on attend n'est pas là) : au milieu.
  return { x: (P.L - LARGE) / 2, y: (P.H - h) / 2, l: LARGE, h };
}

export const dessus: Panneau = {
  zones(_, P) {
    // La fenêtre est là : c'est le moment du premier lancement. Hors du calcul des zones : rien ne s'y écrit.
    if (typeof window !== 'undefined') {
      // Comme « bureauOuvert » : de quoi savoir, dans un essai, où en est le tour.
      (window as Window & { leTour?: typeof tour }).leTour = tour;
      queueMicrotask(() => tour.auLancement());
    }
    const rang = tour.etape;
    if (rang === null) return [];
    const vise = tour.vise;
    const { titre, lignes } = mots(rang, vise);
    const h = AIR + 31 + lignes.length * RANG + 6 + CIBLE / P.s + 4;
    const carte = laPlace(vise, P, h);
    const zone = laCarte(rang, carte, lignes, titre);
    return vise === null ? [zone] : [leMontre(carte, vise), zone];
  },
};
