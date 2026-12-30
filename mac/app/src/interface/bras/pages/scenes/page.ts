// SCENES : une ligne par scène, une colonne par bras, et en haut la grande roue, qui dit celle qui vient.
//
// Toucher joue, tenir ouvre. Toucher un nom lance la ligne, toucher une case ce bras seul : à la mesure, et rien n'en va au
// morceau. Tenir un nom ou une case ouvre la feuille de la scène : c'est là, et là seulement, qu'on écrit ce qu'elle dit
// (feuilles/scene/). À l'arrêt, il n'y a rien à lancer : un nom dit d'où l'on partira, une case ouvre la feuille.
//
// Quand les scènes ne tiennent pas toutes à 44 points, on en voit autant qu'il en tient (huit au plus) et on feuillette :
// glisser une ligne vers le haut ou le bas, ou toucher « 9–16 » en haut à gauche. La page suit la scène qui joue. Un
// rond, après le nom, dit une scène qui retient du son.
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
import type { Actes, Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { feuillet } from '../../scenes/feuillet.svelte';
import { ajouter, aRetenir, garder, mesures, ouvrir, plein } from '../../scenes/ecrire.svelte';
import { allumee, ditDe, enAttente, lancer, lancerUn, laScene, quiAttend } from '../../scenes/jeu.svelte';
import {
  barre,
  BLANC,
  chevron,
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
  rond,
  sous,
} from '../../traits';

/** La ligne des bras ; une scène, quand la place ne manque pas ; et quand elle est large. */
const [TETE, LIGNE, AISE] = [30, 29, 40];
/** Les scènes qu'une page montre au plus, comme les rangées de l'APC. */
const PAR_PAGE = 8;
/** Là où commencent les cases, et leur largeur. Jusqu'à six bras, un doigt entier chacune ; au-delà, les noms des scènes se
 * serrent, et huit cases prennent tout ce qui reste. */
const [LARGES, SERRES, COLONNE] = [58, 44, 31];
const casesA = (): number => (atelier.places.length > 6 ? SERRES : LARGES);
const largeur = (): number => Math.min((256 - casesA()) / Math.max(atelier.places.length, 1), COLONNE);

const lignes = (): number => nombreDeScenes() + (plein() ? 0 : 1);

/** Sans le cadre de « NEXT » : le seul cadre de l'écran est celui de ce qu'on a choisi. */
const LA_ROUE = sansCadre('roue');

export const page: Page = {
  // Passé huit lignes, ce qu'on joue en bas se serre d'un cran : une neuvième tient alors à 44 points sur un Pro.
  besoins: () => ({
    page: TETE + Math.min(lignes(), PAR_PAGE + 1) * LIGNE,
    bande: lignes() > PAR_PAGE ? 36 : 46,
    rail: false,
  }),
  dessiner(X, y, h) {
    const n = nombreDeScenes();
    const doigt = DOIGT / X.E.s;
    // Tout tient quand chaque ligne garde ses 44 points ; sinon, une page de huit au plus.
    const tiennent = Math.floor((h - TETE) / doigt + 0.02);
    const tout = lignes() <= Math.min(tiennent, PAR_PAGE + 1);
    const t = tout ? lignes() : Math.min(Math.max(tiennent, 4), PAR_PAGE);
    const pages = Math.ceil(lignes() / t);
    const p = Math.min(feuillet.page(Math.floor(laScene() / t)), pages - 1);
    const r = Math.min((h - TETE) / t, AISE);
    tete(X, y, pages > 1 ? { p, pages, t } : null);
    const doigts: Doigts = pages > 1 ? glisserDe(p, pages, Math.floor(laScene() / t)) : {};
    const noms = nomsDesScenes(atelier.projet);
    for (let i = 0; i < t && p * t + i < lignes(); i++) {
      const k = p * t + i;
      const [yy, m] = [y + TETE + i * r, y + TETE + (i + 0.5) * r];
      if (k < n) ligne(X, yy, r, k, noms[k] ?? '', doigts);
      else {
        plus(X.E, 12, m, MOT, 4);
        lib(X.E, 24, m - 4, T.ajouter, { n: FAIBLE });
        X.cible(0, yy, 256, r, { nom: 'une scène de plus', faire: ajouter, ...doigts });
      }
    }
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

/** Ce qu'un doigt fait d'une ligne en la faisant glisser : la page d'après (vers le haut), ou d'avant. */
type Doigts = Partial<Pick<Actes, 'glisser' | 'valeur'>>;
const glisserDe = (p: number, pages: number, suit: number): Doigts => ({
  valeur: () => p,
  glisser(d, v0) {
    const vers = v0 + (d > 20 ? 1 : d < -20 ? -1 : 0);
    feuillet.tourner(Math.min(Math.max(vers, 0), pages - 1), suit);
  },
});

interface Pages {
  readonly p: number;
  readonly pages: number;
  readonly t: number;
}
function tete(X: Contexte, y: number, pages: Pages | null): void {
  const { E } = X;
  const [CASES, L] = [casesA(), largeur()];
  if (!aRetenir(laScene()) && pages !== null) {
    const vers = (pages.p + 1) % pages.pages;
    const [de, a] = [vers * pages.t + 1, Math.min((vers + 1) * pages.t, nombreDeScenes())];
    const dit = de >= a ? String(de) : `${de}–${a}`;
    mot(E, 6, y + 8, dit, { n: CLAIR, z: 1.3 });
    chevron(E, 9 + largeurMot(dit, 1.3), y + 12, 1, CLAIR);
    const suit = Math.floor(laScene() / pages.t);
    X.cible(0, y, CASES, TETE, { nom: 'les autres scènes', faire: () => feuillet.tourner(vers, suit) });
  }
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

function ligne(X: Contexte, y: number, r: number, k: number, nom: string, doigts: Doigts): void {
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
  if (Object.keys(atelier.projet.morceau.scenes[k]?.sons ?? {}).length > 0)
    rond(E, CASES - 6, m + haut * 0.16, 1.7, BLANC);
  X.cible(0, y, CASES, r, { nom: `scène ${k + 1}`, faire: () => lancer(k), long: () => ouvrir(k), ...doigts });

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
      ...doigts,
    });
  }
}
