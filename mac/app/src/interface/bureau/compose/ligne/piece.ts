// La ligne, entre la règle d'accords et la grille : le bras et la section, IDEA, VARY, le dé, combien de mesures, PATTERN, SELECT,
// la corbeille. Les lettres n'y sont plus : on écrit dans une section, et son motif est le sien. Quand l'app propose, elle ne
// dit plus que cela : ce que c'est, KEEP, ANOTHER, BACK, et où cela change aussi.
//
// PATTERN s'ouvre sur place, sous son mot, par-dessus le haut de la grille : le son du bras reste à droite.
import { capture } from '../../../bras/boucle/capture.svelte';
import { oreille } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { BOUCLE } from '../../../textes/bras-boucle';
import { GRILLE } from '../../../textes/bureau-grille';
import { HARMONIE } from '../../../textes/bureau-harmonie';
import { CARTE } from '../../../textes/compose-carte';
import { LIGNE as T } from '../../../textes/compose-ligne';
import { MELANGER, motMelanger } from '../../boucle/attraper.svelte';
import { coller, longueur, mesures, seColle, vider } from '../../compo/actes';
import { ecriture } from '../../compo/etat.svelte';
import { desNotes } from '../../compo/ligne';
import { enMesures, MESURES } from '../../compo/loi';
import { bureau } from '../../etat.svelte';
import { IDEE, idee, ligneDIdee, motIdee } from '../../harmonie/idee';
import { contour, ouvrir } from '../../mouvement';
import type { Contexte, Zone } from '../../page';
import { leMotif } from '../../panneaux/motif/motif';
import { poserLEtalement } from '../../panneaux/motif/etaler';
import { LARGEUR, poserLesLignes, RANG } from '../../panneaux/reglage/ligne';
import {
  BLANC,
  choix,
  CLAIR,
  corbeille,
  coupe,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mots,
  pave,
  sous,
  trait,
  type OptionsDeBouton,
} from '../../traits';
import { partout } from '../partout.svelte';
import type { Piece } from '../piece';
import { NOMS } from '../place';
import { arrangement } from './arranger.svelte';
import { dit } from './dit.svelte';
import { ROULE, tirage, type Tirage } from './tirage.svelte';
import { ouvert, vue } from './vue.svelte';

/** Un des chiffres des mesures, la corbeille, le dé. */
const [CHIFFRE, CORBEILLE, DE] = [20, 24, 24] as const;
/** Ce qu'il faut tirer sur les mesures pour un pas de plus, en unités. */
const PAR_PAS = 4;
/** Ce que prend tout ce qui suit le titre ; PASTE en plus. Sans cette place (la banque est ouverte), la ligne se serre : le bras
 * sans sa section, pas de BARS. */
const [APRES_LE_TITRE, COLLER] = [412, 50] as const;

// --- La ligne ----------------------------------------------------------------------------------------------------------

function laLigne(X: Contexte, l: number, h: number): void {
  if (vue.bras === null) return;
  const serre = l < NOMS + largeurMot(titreDe(false), 1.5) + APRES_LE_TITRE + (seColle() ? COLLER : 0);
  const u = serre ? 0 : NOMS;
  const { garde } = vue;
  if (arrangement.tient !== null) return lArrangement(X, u, l, h);
  if (tirage.tient !== null) return leTirage(X, u, l, h, tirage.tient);
  if (idee.tient) return X.dans(u, 0, (Y) => ligneDIdee(Y, l - u, h));
  if (ecriture.actions || garde !== null) return X.dans(u, 0, (Y) => desNotes(Y, h, garde));
  let x = u + leTitre(X, u, h, serre) + (serre ? 12 : 20);
  if (ouvert.quoi === 'de') return lesDes(X, x, l, h);
  x = lesPropositions(X, x, h);
  // Sur une boucle, le mot BARS cède sa place à ce que CATCH change.
  x = lesMesures(X, x + (serre ? 2 : 10), h, serre || vue.sorte === 'tranche');
  const fin = serre && dit.mot !== null ? x : lesMots(X, x + (serre ? 10 : 22), h, serre);
  corbeille(X.E, l - CORBEILLE / 2, h / 2, vue.plein ? CLAIR : ETEINT);
  if (vue.plein)
    X.cible(l - CORBEILLE, 0, CORBEILLE, h, {
      nom: 'vider',
      faire: () => vider(`${vue.bras ?? ''} · ${vue.section}`.toUpperCase()),
    });
  passant(X, fin + (serre ? 8 : 20), l - CORBEILLE - (serre ? 4 : 8), h);
}

/** PATTERN, SELECT, PASTE ; rend où ils finissent. */
function lesMots(X: Contexte, x: number, h: number, serre: boolean): number {
  return mots(
    X,
    x,
    0,
    h,
    [
      [HARMONIE.motif, () => basculerLeMotif(), { la: ouvert.quoi === 'motif' }],
      [GRILLE.choisir, () => (ecriture.choisit = !ecriture.choisit), { la: ecriture.choisit }],
      ...(seColle() ? ([[GRILLE.coller, coller]] as const) : []),
    ],
    { ecart: serre ? 10 : 20, teinte: couleurDuBras(vue.place) },
  );
}

function titreDe(serre: boolean): string {
  const bras = coupe((vue.bras ?? '').toUpperCase(), serre ? 44 : 84, 1.5);
  return serre ? bras : `${bras} · ${coupe(vue.section.toUpperCase(), 84, 1.5)}`;
}
/** Le bras et la section, à la teinte du bras ; rend ce qu'il prend. */
function leTitre(X: Contexte, x: number, h: number, serre: boolean): number {
  return lib(X.E, x, h / 2 - 3.5, titreDe(serre), { n: BLANC, teinte: couleurDuBras(vue.place) });
}

/** IDEA, VARY et le dé, leur pointillé dessous : ils proposent, ils n'écrivent pas. Une boucle ne s'invente pas : SHUFFLE, et
 * CATCH. */
function lesPropositions(X: Contexte, x0: number, h: number): number {
  let x = x0;
  if (vue.sorte === 'tranche') {
    motMelanger(X, x, h);
    x += MELANGER + 4;
    x = pointille(X, x, h, BOUCLE.attraper, attraper, capture.ecoute) + 4;
  } else {
    motIdee(X, x, h);
    x = pointille(X, x + IDEE + 4, h, T.varier, () => {
      ecriture.lacher();
      tirage.demander('vary');
    });
  }
  leDe(X, x + DE / 2, h / 2, CLAIR, 5);
  X.cible(x, 0, DE, h, { nom: T.de, faire: () => ouvert.basculer('de') });
  return x + DE;
}
/** La boucle change partout : la ligne le dit déjà, sauf serrée ; on le redit en le faisant. */
function attraper(): void {
  if (partout.la) dit.dire(T.partout);
  capture.demander(atelier.piste);
}
/** Un mot qui propose ; rend où il finit. « attend » : il attend la mesure. */
function pointille(X: Contexte, x: number, h: number, s: string, faire: () => void, attend = false): number {
  const [w, m] = [largeurMot(s, 1.5), h / 2 - 5];
  lib(X.E, x + 6, m + 1.5, s, { n: CLAIR });
  if (attend) sous(X.E, x + 6, x + 6 + w, m + 13, { attend: true });
  else trait(X.E, [[x + 6, m + 13], [x + 6 + w, m + 13]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
  const l = Math.max(w + 12, DE);
  // Le panneau d'une boucle a son CATCH aussi : une cible a un nom à elle.
  X.cible(x, 0, l, h, { nom: s === BOUCLE.attraper ? `la ligne, ${s}` : s, faire });
  return x + l;
}

function lesMesures(X: Contexte, x0: number, h: number, serre: boolean): number {
  const { lus } = vue;
  const [m, la, teinte] = [h / 2 - 5, enMesures(lus), couleurDuBras(vue.place)];
  let x = x0;
  // Ni une, ni deux, ni quatre, ni huit : ses pas se lisent sous elles.
  if (la === null) lib(X.E, x + (MESURES.length * CHIFFRE) / 2, m + 12, GRILLE.pas(lus), { n: BLANC, a: 'c', z: 1.15 });
  for (const n of MESURES) {
    choix(X.E, x + CHIFFRE / 2, m, String(n), n === la, { z: 2, teinte });
    X.cible(x, 0, CHIFFRE, h, {
      nom: `${n} mesures`,
      curseur: 'ew-resize',
      molette: true,
      faire: () => mesures(n),
      valeur: () => lus,
      glisser: (d, v0, g) => longueur(v0 + d / PAR_PAS, g.numero),
    });
    x += CHIFFRE;
  }
  return serre ? x : x + 4 + lib(X.E, x + 4, m + 1.5, GRILLE.mesures, { n: FAIBLE });
}

/** Au bout de la ligne : pourquoi rien n'est venu, ce qu'attend CATCH ; sinon, ce qui ne serait pas qu'à cette section. */
function passant(X: Contexte, x: number, a: number, h: number): void {
  const boucle = vue.sorte === 'tranche';
  const demande = dit.mot ?? (boucle ? capture.mot : null);
  if (demande !== null) {
    // Plus petit plutôt que coupé.
    const z = largeurMot(demande, 1.25) <= a - x ? 1.25 : 1.1;
    lib(X.E, a, h / 2 - 3, coupe(demande, a - x, z), { n: MOT, a: 'd', z });
    return;
  }
  const s = !partout.la ? null : ouvert.quoi === 'motif' ? T.partout : boucle ? T.attraper : null;
  // Entier ou rien : coupé, il dirait autre chose. PATTERN le dit chez lui, et CATCH quand on le touche.
  const z = s === null ? undefined : [1.25, 1.1].find((t) => largeurMot(s, t) <= a - x);
  if (s !== null && z !== undefined) lib(X.E, a, h / 2 - 3, s, { n: MOT, a: 'd', z });
}

// --- Le dé -------------------------------------------------------------------------------------------------------------

/** Ses points, sur trois colonnes et trois rangs. */
const POINTS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [[-1, -1], [1, 1]], // prettier-ignore
  [[-1, -1], [0, 0], [1, 1]], // prettier-ignore
  [[-1, -1], [1, -1], [-1, 1], [1, 1]], // prettier-ignore
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], // prettier-ignore
  [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], // prettier-ignore
];
const ROTE = 6;
/** Le dé, autour de (x, y) ; lancé, il change de face jusqu'à la sienne. */
function leDe(X: Contexte, x: number, y: number, gris: number, face: number): void {
  const age = X.age('dé', ROULE);
  const montree = age === null ? face : 1 + ((face + ROTE - Math.ceil((age / ROULE) * ROTE)) % POINTS.length);
  trait(X.E, pave(x - 5.5, y - 5.5, 11, 11, 2.5), gris, { gras: 0.8 });
  for (const [a, b] of POINTS[montree - 1] ?? []) grain(X.E, x + a * 2.8, y + b * 2.8, gris, 0.9);
}

/** Ses quatre mots, à la place du reste de la ligne : chacun jette. */
function lesDes(X: Contexte, x: number, l: number, h: number): void {
  leDe(X, x + DE / 2, h / 2, BLANC, 5);
  X.cible(x, 0, DE, h, { nom: T.de, faire: () => ouvert.fermer() });
  const fin = mots(
    X,
    x + DE + 12,
    0,
    h,
    [
      ...oreille.DES.map((sorte): readonly [string, (() => void) | null] => [
        T.des[sorte],
        // Une boucle attrapée a ses tranches : elle n'a pas de rythme à tirer.
        sorte === 'rythme' && vue.sorte === 'tranche' ? null : () => jeter(sorte),
      ]),
      [T.fermer, () => ouvert.fermer(), { n: MOT }],
    ],
    { ecart: 20 },
  );
  passant(X, fin + 16, l - 8, h);
}
function jeter(sorte: oreille.SorteDeDe): void {
  ecriture.lacher();
  tirage.demander(sorte);
}

// --- Ce qui attend -----------------------------------------------------------------------------------------------------

/** VARY ou le dé, et ce qu'on en fait. */
function leTirage(X: Contexte, x0: number, l: number, h: number, la: Tirage | null): void {
  if (la === null) return;
  const de = la.sorte !== 'vary';
  if (de) leDe(X, x0 + DE / 2, h / 2, BLANC, oreille.faceDuDe(la.graine));
  const x = x0 + (de ? DE + 6 : 0);
  const w = lib(X.E, x, h / 2 - 3.5, la.sorte === 'vary' ? T.varier : T.des[la.sorte], { n: CLAIR });
  const garder: OptionsDeBouton = { n: BLANC };
  const fin = mots(
    X,
    x + w + 24,
    0,
    h,
    [
      [T.garder, () => tirage.garder(), garder],
      [T.autre, () => tirage.autre()],
      [T.revenir, () => tirage.revenir()],
    ],
    { ecart: 24, z: 1.7 },
  );
  const noms = vue.noms.split('\n');
  // Une chaîne d'effets est au bras : elle s'entend partout où il joue.
  const s = la.avec.length === 0 ? null : la.sorte === 'effets' ? T.partout : T.avec(la.avec.map((k) => (noms[k] ?? '').toUpperCase())); // prettier-ignore
  const mot = dit.mot ?? s;
  if (mot !== null) lib(X.E, l - 4, h / 2 - 3, coupe(mot, l - fin - 24, 1.25), { n: MOT, a: 'd', z: 1.25 });
}

/** ARRANGE se garde et se rend sur la carte ; ici, ce qu'elle ne dit pas : le roulement. */
function lArrangement(X: Contexte, x: number, l: number, h: number): void {
  const forme = arrangement.tient;
  if (forme === null) return;
  const { roulement } = forme;
  const s = roulement === 'kit' ? T.sansKit : roulement === 'place' ? T.sansPlace : T.roule;
  const source = coupe(CARTE.de((arrangement.source ?? '').toUpperCase()), 120, 1.5);
  const de = lib(X.E, x, h / 2 - 3.5, source, { n: BLANC });
  const w = lib(X.E, x + de + 20, h / 2 - 3.5, s, { n: CLAIR });
  const fin = x + de + 20 + w + 24;
  // Serrée, la ligne laisse ce que la carte dit déjà.
  if (fin + largeurMot(T.arranger, 1.25) <= l) lib(X.E, fin, h / 2 - 3, T.arranger, { n: MOT, z: 1.25 });
}

// --- PATTERN, sur place ------------------------------------------------------------------------------------------------

/** Sous ses deux rangs, une ligne pour dire de qui ils sont. */
const PIED = 12;
const [BORD, HAUT] = [10, 2 * RANG + 8 + PIED] as const;
const LARGE = 4 * LARGEUR + 2 * BORD;
function basculerLeMotif(): void {
  ouvert.basculer('motif');
  if (ouvert.quoi !== null) ouvrir('ligne, le motif');
}
function leMotifSurPlace(X: Contexte, l: number, h: number): void {
  X.E.vider(0, 0, l, h);
  // Ce qu'il y a dessous ne se touche pas au travers.
  X.cible(0, 0, l, h, { nom: 'le motif', nue: true });
  contour(X, 'ligne, le motif', 0.5, 0.5, l - 1, h - 1, FAIBLE);
  const [g, teinte] = [leMotif(atelier.piste), couleurDuBras(vue.place)];
  poserLesLignes(X, BORD, 4, g.lire(atelier.essai ?? atelier.projet), g, { teinte });
  poserLEtalement(X, BORD + 2 * LARGEUR, 4 + RANG, teinte);
  // (HITS et OVER, à droite, n'écrivent que le motif de la section : la ligne est sous les autres.)
  if (partout.la) lib(X.E, BORD + 8, h - PIED - 1, T.partout, { n: MOT, z: 1.25 });
}

// --- La pièce ----------------------------------------------------------------------------------------------------------

/** Rien d'écrit dans un champ, aucune feuille par-dessus. */
const libre = (): boolean => bureau.saisie === null && bureau.feuille === null;

export const piece: Piece = {
  zones(C) {
    const { ligne } = C;
    if (ligne === null) return [];
    // (Toujours la même fonction : une neuve ferait refaire la ligne à chaque rangement.)
    const zones: Zone[] = [{ nom: 'la ligne', ...ligne, dessiner: laLigne }];
    if (ouvert.quoi === 'motif')
      zones.push({
        nom: 'la ligne, le motif',
        x: ligne.x + NOMS,
        y: ligne.y + ligne.h,
        l: Math.min(LARGE, ligne.l - NOMS),
        h: Math.min(HAUT, C.editeur?.h ?? HAUT),
        dessus: true,
        dessiner: leMotifSurPlace,
      });
    return zones;
  },
  touche(e) {
    if (!libre() || e.metaKey || e.ctrlKey || e.altKey) return false;
    const attend = arrangement.tient ?? tirage.tient;
    if (e.key === 'Escape') {
      if (arrangement.tient !== null) arrangement.rendre();
      else if (tirage.tient !== null) tirage.revenir();
      else if (idee.tient) idee.revenir();
      // Le cadre d'un réglage d'abord : la fenêtre s'en charge.
      else return bureau.croix === null && ouvert.fermer();
      return true;
    }
    if (e.key !== 'Enter' || e.repeat || attend === null || bureau.croix !== null) return false;
    if (arrangement.tient !== null) arrangement.garder();
    else tirage.garder();
    return true;
  },
};
