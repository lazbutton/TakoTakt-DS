// SCENES : une ligne par scène, une colonne par bras, et en haut la grande roue, qui dit celle qui vient.
//
// Toucher joue, tenir ouvre. Toucher un nom lance la ligne, toucher une case ce bras seul : à la mesure, et rien n'en va au
// morceau. Tenir un nom ou une case ouvre la feuille de la scène : c'est là, et là seulement, qu'on écrit ce qu'elle dit
// (feuilles/scene/). À l'arrêt, il n'y a rien à lancer : un nom dit d'où l'on partira, une case ouvre la feuille.
//
// Une case allumée est celle d'où le bras joue ; elle peut être sur une autre ligne que la scène qu'on entend. KEEP paraît
// dès que ce qu'on entend n'est plus ce que dit la scène, et l'y écrit.
import { sansCadre } from '../../sound/epure';
import { nomDeLaPiste } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { live } from '../../../etat/live.svelte';
import { estCoupee } from '../../../modes/zones/pistes/gestes';
import { nombreDeScenes } from '../../../modes/zones/scenes/matrice/gestes';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { pageDesScenes } from '../../../pupitre/pages';
import { PAS } from '../../../textes/bras-pas';
import { SCENES as T } from '../../../textes/bras-scenes';
import { couper, estSeule, sEntend } from '../../gestes';
import type { Contexte, Page } from '../../page';
import { ajouter, aRetenir, garder, mesures, ouvrir, plein } from '../../scenes/ecrire.svelte';
import { allumee, ditDe, enAttente, lancer, lancerUn, laScene, quiAttend } from '../../scenes/jeu.svelte';
import {
  barre,
  BLANC,
  CLAIR,
  coupe,
  couleurDuBras,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  plus,
  sous,
} from '../../traits';

/** La ligne des bras ; une scène, quand la place ne manque pas ; et quand elle est large. */
const [TETE, LIGNE, AISE] = [30, 29, 40];
/** Là où commencent les cases, et leur largeur. Jusqu'à six bras, un doigt entier chacune ; au-delà, les noms des scènes se
 * serrent, et huit cases prennent tout ce qui reste. */
const [LARGES, SERRES, COLONNE] = [58, 44, 31];
const casesA = (): number => (atelier.places.length > 6 ? SERRES : LARGES);
const largeur = (): number => Math.min((256 - casesA()) / Math.max(atelier.places.length, 1), COLONNE);

const lignes = (): number => nombreDeScenes() + (plein() ? 0 : 1);

/** Sans le cadre de « NEXT » : le seul cadre de l'écran est celui de ce qu'on a choisi. */
const LA_ROUE = sansCadre('roue');

export const page: Page = {
  besoins: () => ({ page: TETE + lignes() * LIGNE, bande: 46, rail: false }),
  dessiner(X, y, h) {
    tete(X, y);
    const r = Math.min((h - TETE) / lignes(), AISE);
    const n = nombreDeScenes();
    for (const [k, nom] of nomsDesScenes(atelier.projet).entries()) ligne(X, y + TETE + k * r, r, k, nom);
    if (plein()) return;
    const [yy, m] = [y + TETE + n * r, y + TETE + (n + 0.5) * r];
    plus(X.E, 12, m, MOT, 4);
    lib(X.E, 24, m - 4, T.ajouter, { n: FAIBLE });
    X.cible(0, yy, 256, r, { nom: 'une scène de plus', faire: ajouter });
  },
  dessin: () => ({ ...pageDesScenes(laScene(), -1), sien: LA_ROUE }),
  /** La roue touchée fait partir la nacelle qui vient. */
  surLeDessin: () => ({
    nom: 'dessin',
    faire: () => {
      const { suivante } = live.moment;
      if (suivante !== null) lancer(suivante);
    },
  }),
};

function tete(X: Contexte, y: number): void {
  const { E } = X;
  const [CASES, L] = [casesA(), largeur()];
  if (aRetenir(laScene())) {
    mot(E, 6, y + 8, T.garder, { n: BLANC, z: 1.7 });
    X.cible(0, y, CASES, TETE, { nom: T.garder, faire: () => garder(laScene()) });
  }
  const unSeul = atelier.places.some(estSeule);
  for (const [i, t] of atelier.places.entries()) {
    const cx = CASES + (i + 0.5) * L;
    // Barré : coupé, ou tu par un autre écouté seul. Celui que tait une case, ou la scène, s'éteint seulement : on la voit.
    const entend = sEntend(t);
    const nom = coupe(court(nomDeLaPiste(atelier.projet, t)), L - 3, 1.05);
    (!entend && (estCoupee(t) || unSeul) ? barre : mot)(E, cx, y + 9, nom, {
      z: 1.05,
      a: 'c',
      n: entend ? MOT : FAIBLE,
    });
    // Ce qui vient d'ailleurs (STEPS) attend elle aussi : aucune case ne le dit, son nom le dit.
    if (enAttente(t) !== null && quiAttend(t) === null) sous(E, cx - 7, cx + 7, y + 19, { attend: true });
    X.cible(CASES + i * L, y, L, TETE, { nom: `couper ${i + 1}`, faire: () => couper(t) });
  }
}

function ligne(X: Contexte, y: number, r: number, k: number, nom: string): void {
  const { E } = X;
  const [CASES, L] = [casesA(), largeur()];
  const NOM = CASES - 9;
  const m = y + r / 2;
  const la = k === laScene();
  const attend = atelier.demandee === k;
  // Trop serrée pour deux lignes de texte et un trait, elle se tasse.
  const haut = Math.min(r, 30);
  const z = Math.min(haut < 26 ? 1.45 : 1.7, (1.7 * NOM) / largeurMot(nom, 1.7));
  mot(E, 6, m - haut * 0.36, nom, { n: la || attend ? BLANC : CLAIR, z });
  const dure = T.mesures(mesures(k));
  lib(E, 6, m + haut * 0.05, dure, {
    n: la ? MOT : FAIBLE,
    z: Math.min(haut < 26 ? 1.05 : 1.2, NOM / largeurMot(dure, 1)),
  });
  if (la || attend) sous(E, 6, 6 + largeurMot(nom, z), m + haut * 0.42, { n: BLANC, attend });
  X.cible(0, y, CASES, r, { nom: `scène ${k + 1}`, faire: () => lancer(k), long: () => ouvrir(k) });

  for (const [i, t] of atelier.places.entries()) {
    const cx = CASES + (i + 0.5) * L;
    const l = ditDe(k, t);
    // Se taire ne se souligne que si une main l'a voulu : dans la scène qu'on entend, un point suffit.
    const ici = allumee(t) === k && (l !== 'rien' || !la);
    const vient = quiAttend(t) === k;
    if (l === 'rien') grain(E, cx, m, ici || vient ? BLANC : la ? MOT : FAIBLE, ici || vient ? 1.3 : 0.9);
    else
      mot(E, cx, m - 6, PAS.lettres[l] ?? '', {
        a: 'c',
        n: ici || vient ? BLANC : la ? MOT : FAIBLE,
      });
    if (ici || vient) sous(E, cx - 7, cx + 7, m + 9, { n: BLANC, teinte: couleurDuBras(i + 1), attend: vient });
    X.cible(CASES + i * L, y, L, r, {
      nom: `case ${k + 1}.${i + 1}`,
      faire: () => {
        if (!atelier.joue) ouvrir(k, t);
        else lancerUn(k, t);
      },
      long: () => ouvrir(k, t),
    });
  }
}
