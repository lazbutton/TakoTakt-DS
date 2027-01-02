// LIVE, à gauche : ce qui vient, en grand ; puis une ligne par scène, une colonne par bras, et la lettre que chacun y joue. Ce qu'on lance ne s'écrit pas au
// morceau ; ce qu'on écrit ne lance rien. Les lois sont celles de l'iPhone (../../bras/scenes/) : une ligne part en entier, une
// case un seul bras, et le moteur dit ce qui attend. La planche : mac/maquettes/bureau/live.png.
//
//   un nom         un clic lance ; deux nomment
//   la scène qui joue     « 3/16 » à la place de ses mesures, et un trait qui avance sous son nom
//   ce qui attend         en tirets d'ambre, qui marchent tant que ça joue
//   un bras        en tête de sa colonne, son nom entier, sur deux lignes s'il le faut
//   une case       en jouant, un clic lance ce bras seul ; à l'arrêt, il écrit la lettre d'après. Le bouton droit écrit toujours
//   BARS           tirer, la molette ; un clic : 4, 8, 16, 32
import { retient } from '../../bras/scenes/son.svelte';
import { feuillet, HUIT, pagesDeHuit, premiereDesHuit } from '../../bras/scenes/feuillet.svelte';
import { auMorceau, nomDeLaPiste } from '../../../modele';
import {
  ajouter,
  allonger,
  aRetenir,
  copier,
  ecrireLaCase,
  garder,
  mesures,
  oter,
  plein,
  sOte,
  ecrite,
} from '../../bras/scenes/ecrire.svelte'; // prettier-ignore
import { allumee, ditDe, enAttente, lancer, lancerUn, laScene, quiAttend } from '../../bras/scenes/jeu.svelte';
import { estEcrite } from '../../bras/pas/ecrite';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { deplacerLaScene, nombreDeScenes, nommerLaScene } from '../../modes/zones/scenes/matrice/gestes';
import { nomsDesScenes } from '../../pupitre/morceau';
import { LIVE as T } from '../../textes/bureau-live';
import { MIX_LIVE } from '../../textes/compose-mix-live';
import { PAS } from '../../textes/bras-pas';
import { estCoupee } from '../../modes/zones/pistes/gestes';
import { bureau } from '../etat.svelte';
import { estSeule } from '../gestes';
import { nomEnEntier } from '../mix/colonnes';
import { ambre } from '../mouvement';
import type { Contexte } from '../page';
import { BRAS_MAX } from '../place';
import {
  AMBRE,
  barre,
  BLANC,
  bouton,
  champ,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  mots,
  nombre,
  plus,
  sous,
  chevron,
  rond,
  trait,
} from '../traits';
import { texteDe } from '../compose/editeur/dire';
import { avantLaScene, avantLeBras } from './attente.svelte';
import { change } from './change.svelte';
import { DEPART, suivante } from './loi';

/** BARS, à la souris : de 1 à 64 mesures, une à une. L'iPhone, lui, ne connaît que ses crans (« allonger »). */
function reglerLesMesures(scene: number, n: number, geste: number): void {
  const v = Math.min(Math.max(Math.round(n), 1), 64);
  if (v !== mesures(scene)) atelier.regler(auMorceau('scene.cycle', scene), v, geste);
}

/** Avant les cases : les noms, les mesures ; après : KEEP. */
export const CASES = 92;
export const APRES = 40;
export const TETE = 24;
const [DIT, DIT_AU_MOINS] = [1.7, 1.1];
/** L'air entre un nom et le nombre d'à côté ; la cible de la durée commence au milieu. */
const ECART = 3.7;
/** Les deux lignes d'un nom de bras en tête de colonne : la dernière toujours à la même hauteur. Entre deux voisins, plus
 * d'air qu'une espace. */
const LIGNES_DE_TETE = [2, 12] as const;
const ENTRE_DEUX = 8;
/** Un nom mis à la taille qui remplit sa place la dépasse parfois d'un milliardième : « coupe » y perdrait une lettre. */
const JEU = 0.01;
export const SCENES = HUIT;
/** La largeur d'une colonne. */
export const colonne = (l: number): number => (l - CASES - APRES) / BRAS_MAX;

/** Le haut de la colonne : ce qui vient. */
export const VIENT = 28;
/** Où finit le nombre des mesures, et le trait qui avance sous la scène qui joue. */
const FIN_DES_NOMS = CASES - 10;
/** Le bas de « ce qui vient » : son trait d'ambre, une zone à lui que la marche des tirets refait seule. */
export const MARCHE = 6;

/** « DROP IN 2 BARS » : la scène qui attend la mesure, lancée à la main ou la suivante du morceau, à la taille qui tient.
 * null : rien ne vient. */
function annonce(l: number): { readonly dit: string; readonly z: number } | null {
  if (!atelier.joue) return null;
  const { moment } = live;
  const [k, n] =
    atelier.demandee !== null
      ? [atelier.demandee, avantLaScene()]
      : moment.quoi === 'morceau' && moment.suivante !== null
        ? [moment.suivante, moment.reste]
        : [null, null];
  if (k === null) return null;
  const nom = court(nomsDesScenes(atelier.projet)[k] ?? '', 24);
  const dit = n === null ? MIX_LIVE.ensuite(nom) : MIX_LIVE.vient(nom, Math.max(n, 1));
  return { dit, z: Math.min(2, l / Math.max(largeurNombre(dit, 2, 1), 1)) };
}
/** La taille de ce qu'on y dit à côté ; ce qu'il lui faut au moins, et l'air avant lui. */
const [Z_CHANGE, AU_MOINS, AVANT] = [1.35, 150, 18] as const;
/** La largeur de l'annonce : elle laisse la place de ce que REC vient de changer, tant qu'on le lit. */
const pourElle = (l: number): number => (change.sections.length === 0 ? l : l - AU_MOINS - AVANT);

export function ceQuiVient(X: Contexte, l: number, h: number): void {
  const a = annonce(pourElle(l));
  if (a !== null) nombre(X.E, 0, 0, a.dit, { z: a.z, teinte: AMBRE });
  const { sections } = change;
  if (sections.length === 0) return;
  const noms = nomsDesScenes(atelier.projet);
  const place = l - (a === null ? 0 : largeurNombre(a.dit, 2, a.z) + AVANT);
  const dit = texteDe(
    { parts: [{ sections, mots: MIX_LIVE.change }], fort: true, rallumer: false },
    (s) => court(noms[s] ?? '', 24),
    (s) => largeurMot(s, Z_CHANGE) <= place,
  );
  lib(X.E, l, h / 2 - 2.5 * Z_CHANGE, coupe(dit, place, Z_CHANGE), { n: BLANC, a: 'd', z: Z_CHANGE });
}
export function sousCeQuiVient(X: Contexte, l: number): void {
  const a = annonce(pourElle(l));
  if (a !== null) ambre(X, 0, largeurNombre(a.dit, 2, a.z), MARCHE / 2);
}

/** Les lignes, la hauteur d'une, et la première des huit qu'on voit. */
const lignes = (h: number): { readonly r: number; readonly de: number } => ({
  r: (h - TETE) / SCENES,
  de: premiereDesHuit(),
});

/** « 3/16 » : la mesure de la scène qu'on entend, tant que ça joue ; null pour les autres. */
function compteDe(k: number): string | null {
  const { moment } = live;
  return atelier.joue && moment.quoi !== 'arret' && moment.scene === k ? `${moment.mesure}/${moment.mesures}` : null;
}
/** Le nombre au bout de la ligne : « 3/16 » sous ce qu'on entend, dans combien de mesures part celle qu'on a lancée, sinon
 * sa durée. */
function leNombre(k: number): { readonly dit: string; readonly sorte: 'compte' | 'dans' | 'duree' } {
  const compte = compteDe(k);
  if (compte !== null) return { dit: compte, sorte: 'compte' };
  const dans = atelier.demandee === k ? avantLaScene() : null;
  return dans === null ? { dit: String(mesures(k)), sorte: 'duree' } : { dit: String(dans), sorte: 'dans' };
}
/** Le nom d'une scène tel qu'il s'écrit à côté de ce nombre, sa longueur, et où commence la cible de la durée : avant le
 * nombre, que ni elle ni celle de la scène ne doivent traverser. Un nom long s'écrit un peu plus petit avant de se couper. */
export function leNom(
  nom: string,
  nombre: string,
): { readonly dit: string; readonly z: number; readonly long: number; readonly duree: number } {
  const duree = Math.min(CASES - 28, FIN_DES_NOMS - largeurMot(nombre, 1.35) - ECART);
  const place = duree - ECART;
  const entier = court(nom, 24);
  const z = Math.min(DIT, Math.max(DIT_AU_MOINS, place / Math.max(largeurMot(entier, 1), 1)));
  const dit = coupe(entier, place + JEU, z);
  return { dit, z, long: Math.min(place, largeurMot(dit, z)), duree };
}

/** Sous ce qui attend la mesure, les tirets d'ambre : sous le nom d'une scène, sous une case, sous la tête d'un bras.
 * Par-dessus, pour que leur marche ne refasse ni les noms ni les cases. */
export function attentes(X: Contexte, l: number, h: number): void {
  const w = colonne(l);
  const { r, de } = lignes(h);
  const fin = Math.min(de + SCENES, nombreDeScenes());
  const sousLaLigne = (k: number): number => TETE + (k - de + 0.5) * r + 8.4;
  for (const [i, t] of atelier.places.entries()) {
    const m = CASES + (i + 0.5) * w;
    const k = quiAttend(t);
    if (k !== null && k >= de && k < fin) ambre(X, m - 8, m + 8, sousLaLigne(k));
    // Ce qui l'attend et que ne dit aucune case (une lettre lancée depuis COMPO).
    else if (k === null && enAttente(t) !== null) ambre(X, m - 8, m + 8, 22);
  }
  const k = atelier.demandee;
  if (k === null || k < de || k >= fin || bureau.saisie?.quoi === `scène ${k}`) return;
  ambre(X, 0, leNom(nomsDesScenes(atelier.projet)[k] ?? '', leNombre(k).dit).long, sousLaLigne(k));
}

/** Les noms, les mesures, ce qui ajoute : la colonne de gauche. Le trait qui avance n'y refait qu'elle. */
export function noms(X: Contexte, _: number, h: number): void {
  const { E } = X;
  const { r, de } = lignes(h);
  lib(E, FIN_DES_NOMS, LIGNES_DE_TETE[1] + 1, T.mesures, { n: FAIBLE, z: 1.2, a: 'd' });
  const pages = pagesDeHuit();
  if (pages > 1) feuilleter(X, de, pages);
  const n = nombreDeScenes();
  const siennes = nomsDesScenes(atelier.projet).slice(de, de + SCENES);
  for (const [i, nom] of siennes.entries()) ligneDuNom(X, TETE + i * r, r, de + i, nom);
  if (plein() || n - de >= SCENES || n < de) return;
  const y = TETE + (n - de) * r;
  plus(E, 6, y + r / 2, MOT, 4);
  lib(E, 18, y + r / 2 - 4, T.ajouter, { n: FAIBLE });
  X.cible(-4, y, CASES - 10, r, { nom: 'une scène de plus', faire: ajouter });
}

/** Les bras en tête, et la case de chacun dans chaque scène. « l » : la largeur de la colonne entière. */
export function grille(Y: Contexte, lz: number, h: number): void {
  // Les cases comptent depuis le bord de la colonne, comme le reste : leurs places sont celles des volumes d'en dessous.
  Y.dans(-CASES, 0, (X) => cases(X, lz + CASES, h));
}
function cases(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const w = colonne(l);
  const { r, de } = lignes(h);
  const noms = atelier.places.map((t) => court(nomDeLaPiste(atelier.projet, t), 24));
  for (const [i, t] of atelier.places.entries()) tete(X, CASES + i * w, w, i, t, noms[i] ?? '');
  const siennes = nombreDeScenes();
  const vues = Math.max(Math.min(siennes - de, SCENES), 0);
  for (let i = 0; i < vues; i++) ligneDesCases(X, TETE + i * r, r, w, de + i);
  for (let k = vues; k < SCENES; k++) {
    const m = TETE + (k + 0.5) * r;
    for (let i = 0; i < BRAS_MAX; i++) grain(E, CASES + (i + 0.5) * w, m, ETEINT, 0.8);
  }
}

/** « 1–8 », « 9–16 » : les autres scènes, en haut à gauche. */
function feuilleter(X: Contexte, de: number, pages: number): void {
  const n = nombreDeScenes();
  const dit = `${de + 1}–${Math.max(Math.min(de + SCENES, n), de + 1)}`;
  mot(X.E, 0, 3, dit, { n: CLAIR, z: 1.35 });
  chevron(X.E, largeurMot(dit, 1.35) + 8, 8, 1, CLAIR);
  X.cible(-4, 0, 56, TETE, {
    nom: 'les autres scènes',
    faire: () => feuillet.tourner((de / SCENES + 1) % pages, Math.floor(laScene() / SCENES)),
  });
}
/** Le tempo de cette scène, et le son qu'elle retient : sa feuille. */
function ouvrirLaScene(k: number): void {
  ecrite.scene = k;
  bureau.ouvrir('scene');
}

function tete(X: Contexte, x: number, w: number, i: number, t: number, nom: string): void {
  const entend = atelier.entendues[t] !== false;
  // Barré : coupé à la main, ou tu par un autre écouté seul. Celui que sa scène tait s'éteint seulement.
  const coupe = !entend && (estCoupee(t) || atelier.places.some(estSeule));
  const n = t === atelier.piste ? BLANC : entend ? MOT : FAIBLE;
  const { lignes, z } = nomEnEntier(nom, w - ENTRE_DEUX);
  for (const [k, ligne] of lignes.entries())
    (coupe ? barre : mot)(X.E, x + w / 2, LIGNES_DE_TETE[k + 2 - lignes.length] ?? 12, ligne, { z, a: 'c', n });
  X.cible(x, 0, w, TETE, { nom: `choisir ${i + 1}`, faire: () => bureau.choisir(t) });
}

export function nommer(k: number): void {
  const nom = nomsDesScenes(atelier.projet)[k] ?? '';
  bureau.nommer(`scène ${k}`, nom, (x) => nommerLaScene(k, x));
}

function ligneDuNom(X: Contexte, y: number, r: number, k: number, nom: string): void {
  const { E } = X;
  const m = y + r / 2;
  const la = k === laScene();
  const attend = atelier.demandee === k;
  // Celle qu'on entend, tant que ça joue : sa mesure, celle du moteur, et un trait qui avance.
  const nombre = leNombre(k);
  const joue = nombre.sorte === 'compte';
  const { dit, z, long, duree } = leNom(nom, nombre.dit);
  const s = bureau.saisie;
  if (s?.quoi === `scène ${k}`) {
    // Le nom glisse sous sa colonne : la place où l'on écrit reste visible.
    const ecrit = largeurMot(s.texte.slice(0, Math.max(s.de, s.a)), DIT);
    champ(E, Math.min(0, FIN_DES_NOMS - ecrit - 4), m - 5, s, DIT);
  } else {
    mot(E, 0, m + 2.5 * (DIT - z) - 6, dit, { n: la || attend ? BLANC : CLAIR, z });
    if (la && !joue && !attend) sous(E, 0, long, m + 8.4, { n: BLANC });
  }
  if (joue && !attend) {
    trait(E, [[0, m + 8.4], [FIN_DES_NOMS, m + 8.4]], ETEINT, { gras: 0.8 }); // prettier-ignore
    const a = FIN_DES_NOMS * live.moment.avance;
    if (a > 0.5) trait(E, [[0, m + 8.4], [a, m + 8.4]], BLANC, { gras: 1.4 }); // prettier-ignore
  }
  X.cible(-4, y, duree + 4, r, {
    nom: `scène ${k + 1}`,
    faire: () => lancer(k),
    double: () => {
      // Le premier des deux clics l'a lancée : on ne voulait que la nommer.
      if (atelier.demandee === k) lancer(k);
      nommer(k);
    },
  });

  if (atelier.places.some((t) => retient(atelier.projet, k, t))) rond(E, CASES - 5, m, 2, BLANC);

  lib(E, FIN_DES_NOMS, m - 3.8, nombre.dit, {
    n: nombre.sorte !== 'duree' ? BLANC : la ? CLAIR : MOT,
    teinte: nombre.sorte === 'dans' ? AMBRE : null,
    z: 1.35,
    a: 'd',
  });
  X.cible(duree, y, CASES - 4 - duree, r, {
    nom: `durée ${k + 1}`,
    curseur: 'ns-resize',
    valeur: () => mesures(k),
    faire: () => allonger(k),
    glisser: (d, v0, g) => reglerLesMesures(k, v0 + d * 0.15, g.numero),
    molette: (crans, g) => reglerLesMesures(k, mesures(k) + crans, g.numero),
  });
}

function ligneDesCases(X: Contexte, y: number, r: number, w: number, k: number): void {
  const m = y + r / 2;
  const la = k === laScene();
  for (let i = 0; i < BRAS_MAX; i++) {
    const cx = CASES + (i + 0.5) * w;
    const t = atelier.places[i];
    if (t === undefined) grain(X.E, cx, m, ETEINT, 0.8);
    else uneCase(X, cx, y, w, r, k, i, t, la);
  }
  if (la && aRetenir(k))
    bouton(X, CASES + BRAS_MAX * w - 2, y, APRES, r, T.garder, () => garder(k), { z: 1.3, n: BLANC, nom: 'garder la scène' }); // prettier-ignore
}

function uneCase(
  X: Contexte,
  cx: number,
  y: number,
  w: number,
  r: number,
  k: number,
  i: number,
  t: number,
  la: boolean,
): void {
  // prettier-ignore
  const { E } = X;
  const m = y + r / 2;
  const dit = ditDe(k, t);
  const piste = atelier.projet.pistes[t];
  // Se taire ne se souligne que si une main l'a voulu : dans la scène qu'on entend, un point suffit.
  const ici = atelier.joue && allumee(t) === k && (dit !== 'rien' || !la);
  const vient = quiAttend(t) === k;
  if (dit === 'rien') grain(E, cx, m, ici || vient ? BLANC : la ? MOT : FAIBLE, ici || vient ? 1.3 : 0.9);
  else {
    const vide = piste !== undefined && !estEcrite(piste, dit);
    mot(E, cx, m - 6, PAS.lettres[dit] ?? '', { a: 'c', n: ici || vient ? BLANC : vide ? 5 : la ? CLAIR : MOT });
  }
  if (ici && !vient) sous(E, cx - 8, cx + 8, m + 8.4, { n: BLANC, teinte: couleurDuBras(i + 1) });
  const dans = vient ? avantLeBras(t) : null;
  if (dans !== null) lib(E, cx + 11, m - 7, String(dans), { n: BLANC, teinte: AMBRE, z: 1.2 });
  const ecrire = (): void => {
    if (piste !== undefined) ecrireLaCase(k, t, suivante(atelier.projet, k, t, dit));
  };
  X.cible(cx - w / 2, y, w, r, {
    nom: `case ${k + 1}.${i + 1}`,
    faire: () => {
      if (atelier.joue) lancerUn(k, t);
      else ecrire();
    },
    droit: ecrire,
  });
}

// --- Ce qu'on fait de la scène, et quand part celle qu'on lance ---------------------------------------------------------

export const ACTES = 24;
export function actes(X: Contexte, l: number): void {
  const k = laScene();
  const n = nombreDeScenes();
  const A = T.actes;
  mots(
    X,
    0,
    0,
    ACTES,
    [
      [A.nommer, () => nommer(k), { nom: 'nommer la scène', la: bureau.saisie?.quoi === `scène ${k}` }],
      [A.copier, plein() ? null : () => copier(k), { nom: 'copier la scène' }],
      [A.monter, k > 0 ? () => bouger(k, k - 1) : null, { nom: 'monter la scène' }],
      [A.descendre, k < n - 1 ? () => bouger(k, k + 1) : null, { nom: 'descendre la scène' }],
      [A.oter, sOte() ? () => oter(k) : null, { nom: 'ôter la scène' }],
      [A.son, () => ouvrirLaScene(k), { nom: 'le son de la scène' }],
    ],
    { ecart: 10, z: 1.35, n: MOT },
  );
  const quand = { tranche: 255, rang: 0, id: 'morceau.depart' } as const;
  const v = atelier.valeur(quand);
  // La fin de la scène vient d'un morceau de la DS, ou de l'ancienne fenêtre : elle se montre quand elle y est.
  const choix: readonly (0 | 1 | 2 | 3)[] = [
    DEPART.mesure,
    DEPART.quatre,
    DEPART.huit,
    ...(v === DEPART.fin ? [DEPART.fin] : []),
  ];
  const large = choix.reduce<number>((s, d) => s + largeurMot(T.departs[d], 1.35) + 12, 0) - 12;
  const x = l - large;
  lib(X.E, x - 14, 8.6, T.part, { n: FAIBLE, z: 1.35, a: 'd' });
  mots(X, x, 0, ACTES, choix.map((d) => [T.departs[d], () => atelier.regler(quand, d), { la: v === d, nom: `départ ${d}` }]), { ecart: 12, z: 1.35, n: MOT }); // prettier-ignore
}
/** À l'arrêt, le morceau repartira de celle qu'on vient de bouger, là où elle est. */
function bouger(de: number, vers: number): void {
  deplacerLaScene(de, vers);
  atelier.partirDe(vers);
}

/** 1 à 8 : lancer la scène de cette ligne. */
export function touche(e: KeyboardEvent): boolean {
  const k = Number(/^Digit([1-8])$/.exec(e.code)?.[1] ?? 0) - 1;
  if (k < 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return false;
  const vue = premiereDesHuit() + k;
  if (vue < nombreDeScenes()) lancer(vue);
  return true;
}
