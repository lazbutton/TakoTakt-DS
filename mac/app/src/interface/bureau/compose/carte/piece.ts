// La carte du morceau (S820) : tous les bras par toutes les sections, et la tête de lecture dessus. D'après la maquette
// (outils/maquette_compose/vivant.js, « carte ») ; ses lois sont dans loi.ts, ses gestes dans gestes.svelte.ts.
//
// Cinq zones. Deux au fond, qui ne se refont que si le morceau change : les noms, les cases. Trois devant : ce qui joue et ce
// qui attend (à chaque image), le cadre, qui glisse, et ce qu'on tire.
import { atelier } from '../../../etat/atelier.svelte';
import { ouSuite } from '../../../etat/suite.svelte';
import { estCoupee } from '../../../modes/zones/pistes/gestes';
import { CARTE as T } from '../../../textes/compose-carte';
import { bureau } from '../../etat.svelte';
import { estSeule } from '../../gestes';
import { ambre, corde, FIN, SECTIONS, trace, vers } from '../../mouvement';
import { couleur, peindre, suivre } from '../../mouvement/crayon';
import type { Contexte, Zone } from '../../page';
import type { Boite } from '../../place';
import {
  AMBRE,
  BLANC,
  bouton,
  cadre,
  champ,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  FAIBLE,
  FOND,
  forme,
  grain,
  largeurMot,
  MOT,
  mot,
  plus,
  trait,
} from '../../traits';
import { compose } from '../etat.svelte';
import { lecture } from '../lecture.svelte';
import type { Piece } from '../piece';
import { ligneDeCompose, type PlaceDeCompose } from '../place';
import { carte } from './etat.svelte';
import {
  allonger,
  choisir,
  dupliquer,
  enReste,
  main,
  menerUnNom,
  menerUneCase,
  menuDeLaCase,
  menuDeLaSection,
  nommer,
  quoi,
} from './gestes.svelte';
import { colonnesDeLaCarte, COUPS, coupA, DOUBLE, mesuresTirees, parDeux, type Colonne, type LigneVue } from './loi';
import { surLaCarte } from './tire.svelte';
import { vue } from './vue.svelte';

/** L'air entre la console et la carte (place.ts) : le trait de chaque bras le traverse. */
const GAUCHE = 10;
/** Dans la ligne des noms : le haut des lettres, le trait dessous. */
const [LETTRES, TRAIT] = [4, 15.5] as const;
/** Le triangle de celle qui joue, et l'air après lui. */
const TRIANGLE = 8.7;
/** De combien la cible d'un nom commence avant lui : le filet du survol ne passe pas sur ses lettres. */
const DEBORD = 2.5;
/** En tirets : proposé, pas encore écrit. */
const TIRETS = [2, 2.7] as const;

const lesColonnes = (C: PlaceDeCompose): readonly Colonne[] =>
  colonnesDeLaCarte(vue.mesures, C.carte.l, carte.propose !== null);
/** L'air autour du nombre de mesures, qui se tire au bout d'un nom. */
const AUTOUR = 10.5;
/** De la plus grande à la plus petite : un nom entier, un peu plus petit, plutôt que coupé. */
const TAILLES = [1.5, 1.4, 1.3, 1.2] as const;
interface NomPose {
  readonly dit: string;
  readonly z: number;
  /** La largeur de ce qui se tire, à droite ; 0 : ils ne tiennent pas tous les deux, la largeur de la section dit sa durée. */
  readonly bord: number;
}
function poserLeNom(C: PlaceDeCompose, c: Colonne, nom: string, mesures: number, dx: number): NomPose {
  const bord = Math.max(C.cible, AUTOUR + largeurMot(String(mesures), 1.25));
  const essayer = (place: number): number | undefined => TAILLES.find((z) => largeurMot(nom, z) <= place);
  const avec = c.l - bord - DEBORD - 2 - dx;
  const z = c.l < 2.2 * bord ? undefined : essayer(avec);
  if (z !== undefined) return { dit: nom, z, bord };
  const seul = c.l - DEBORD - 2.4 - dx;
  const entier = essayer(seul);
  if (entier !== undefined) return { dit: nom, z: entier, bord: 0 };
  // Un nom long dans une section longue se coupe avant son nombre ; une section étroite garde trois lettres.
  if (avec > 60) return { dit: coupe(nom, avec, 1.5), z: 1.5, bord };
  const trois = largeurMot(nom.slice(0, 3), 1);
  const petit = Math.min(1.25, Math.max(seul / trois, 1.05));
  return { dit: coupe(nom, seul + 0.01, petit), z: petit, bord: 0 };
}

/** D'où part ce qu'on propose, devant les noms : « FROM VERSE ». Au-dessus de la console il n'y a rien d'autre, et le nom y tient
 * en entier. */
function laSource(X: Contexte, l: number): void {
  const nom = carte.propose?.de?.nom;
  if (nom !== undefined) mot(X.E, l, LETTRES, coupe(T.de(court(nom, 24)), l, 1.5), { z: 1.5, a: 'd', n: CLAIR });
}

// --- Les noms ---------------------------------------------------------------------------------------------------------

function lesNoms(C: PlaceDeCompose, X: Contexte, h: number): void {
  const cols = lesColonnes(C);
  const propose = carte.propose !== null;
  const { attend, joue } = lecture;
  // Une cible fait 24 points, la ligne un peu moins dans une petite fenêtre : elle en dépasse d'autant de chaque côté.
  const H = Math.max(C.cible, h);
  const y = (h - H) / 2;
  vue.tout.sections.forEach((s, k) => {
    const c = cols[k];
    if (c === undefined) return;
    const la = !propose && k === compose.section;
    const temps = !propose && attend?.section === k ? attend.temps : null;
    const ne = propose ? trace(X, 'proposition', k, SECTIONS) : 1;
    const dx = !propose && joue === k && c.w >= 34 ? TRIANGLE : 0;
    const n = poserLeNom(C, c, court(s.nom, 24), s.mesures, dx);
    const source = carte.propose?.de?.rang === k;
    unNom(X, c, n, { la: la || source, temps, dx, mesures: n.bord > 0 ? s.mesures : null, ne });
    const { bord } = n;
    if (propose)
      trait(X.E, [[c.x, TRAIT], [c.x + c.w * ne, TRAIT]], CLAIR, { gras: 0.5, tirets: TIRETS }); // prettier-ignore
    else if (temps === null) corde(X, quoi(k), c.x, c.x + c.w, TRAIT, la ? BLANC : FAIBLE, { gras: la ? 0.8 : 0.45 });
    if (propose) return;
    X.cible(c.x - DEBORD, y, c.l - bord, H, {
      nom: quoi(k),
      curseur: 'grab',
      faire: () => choisir(k),
      double: () => nommer(k),
      glisser: (_d, _v, g) => menerUnNom(k, cols, g),
      lacher: (annule) => main.lacher(annule),
      menu: menuDeLaSection(k, c),
    });
    if (bord > 0)
      X.cible(c.x + c.l - bord - DEBORD, y, bord, H, {
        nom: `mesures ${k}`,
        ...tirerLeBord(k, s.mesures, c),
        molette: (crans, g) => allonger(k, s.mesures + crans, g.numero),
      });
  });
  const dernier = cols.at(-1);
  if (dernier !== undefined) auBout(C, X, dernier.x + dernier.l, y, H);
  // Un nom qu'on écrit passe devant ses voisins.
  const s = bureau.saisie;
  const k = s === null ? -1 : cols.findIndex((_, i) => s.quoi === quoi(i));
  const c = cols[k];
  if (s === null || c === undefined) return;
  const x = Math.min(c.x, C.noms.l - largeurMot(s.texte, 1.5) - 8);
  noir(X, x - 4, 0, Math.max(largeurMot(s.texte, 1.5) + 12, c.l), TRAIT - 1);
  champ(X.E, x, LETTRES, s, 1.5);
}
function noir(X: Contexte, x: number, y: number, l: number, h: number): void {
  peindre(X.E, (c) => {
    c.fillStyle = '#000';
    c.fillRect(x, y, l, h);
  });
}

interface CeQuElleDit {
  readonly la: boolean;
  /** Elle attend la barre : dans tant de temps. */
  readonly temps: number | null;
  /** La place du triangle de celle qui joue ; 0 : il n'y en a pas. */
  readonly dx: number;
  /** null : sa largeur le dit déjà. */
  readonly mesures: number | null;
  readonly ne: number;
}
function unNom(X: Contexte, c: Colonne, { dit, z }: NomPose, { la, temps, dx, mesures, ne }: CeQuElleDit): void {
  if (ne <= 0) return;
  const { E } = X;
  const teinte = temps === null ? null : AMBRE;
  const n = la || teinte !== null ? BLANC : ne < 1 ? MOT : CLAIR;
  const y = LETTRES + 2.5 * (1.5 - z);
  // Trop étroite pour les deux, le compte prend la place du nom.
  if (temps !== null && mesures === null) return void mot(E, c.x, y, String(temps), { z, n, teinte });
  if (dx > 0)
    peindre(E, (p) => {
      p.fillStyle = couleur(null);
      p.beginPath();
      p.moveTo(c.x, LETTRES + 0.6);
      p.lineTo(c.x + 5.4, LETTRES + 3.7);
      p.lineTo(c.x, LETTRES + 6.8);
      p.fill();
    });
  const compte = temps ?? mesures;
  if (compte !== null)
    mot(E, c.x + c.w, LETTRES + 1, String(compte), { z: 1.25, a: 'd', n: teinte === null ? MOT : BLANC, teinte });
  mot(E, c.x + dx, y, dit, { z, n, teinte });
}
const tirerLeBord = (k: number, mesures: number, c: Colonne) => ({
  curseur: 'ew-resize',
  valeur: () => mesures,
  glisser: (_d: number, v0: number, g: { readonly dx: number; readonly numero: number }) =>
    allonger(k, mesuresTirees(v0, g.dx, c.l / mesures), g.numero),
});

/** Après la dernière : une section de plus, et ARRANGE ; ou ce qu'on fait de ce qu'on propose. */
function auBout(C: PlaceDeCompose, X: Contexte, x: number, y: number, H: number): void {
  const { propose, arranger } = carte;
  if (propose !== null) {
    let u = x + 4;
    for (const [s, faire, n] of [
      [T.garder, () => propose.garder(), BLANC],
      [T.rendre, () => propose.rendre(), CLAIR],
    ] as const) {
      const l = largeurMot(s, 1.5) + 8;
      bouton(X, u - 4, y, l, H, s, faire, { n });
      u += l;
    }
    return;
  }
  if (!enReste()) return;
  plus(X.E, x + C.cible / 2, LETTRES + 3.7, CLAIR, 4.4);
  X.cible(x, y, C.cible, H, { nom: 'une section de plus', faire: () => dupliquer() });
  const [u, l] = [x + C.cible + 4, largeurMot(T.arranger, 1.25)];
  if (arranger === null || u + l > C.noms.l + 1) return;
  mot(X.E, u, LETTRES + 1, T.arranger, { z: 1.25, n: CLAIR });
  trait(X.E, [[u, TRAIT - 1], [u + l, TRAIT - 1]], CLAIR, { gras: 0.5, tirets: [1, 2] }); // prettier-ignore
  X.cible(u - 3, y, l + 6, H, { nom: T.arranger, faire: () => arranger() });
}

// --- Les cases --------------------------------------------------------------------------------------------------------

/** Les lignes qu'on voit, chacune à sa hauteur, comptée du haut de la carte ; repliée, celle du bras choisi. */
function lesLignes(C: PlaceDeCompose): { readonly l: LigneVue; readonly i: number; readonly y: number }[] {
  return vue.tout.lignes.flatMap((l, i) => {
    const r = ligneDeCompose(C, i, l.tranche === atelier.piste);
    return r === null ? [] : [{ l, i, y: r.y - C.carte.y }];
  });
}
/** Coupé à la main, ou tu par un autre écouté seul : il pâlit dans toutes les sections. */
const setait = (t: number, seuls: boolean): boolean => estCoupee(t) || (seuls && !estSeule(t));

/** Ce qu'un trait de case compte, d'après son milieu : les coups, et la ligne sous eux. */
const [HAUT, BAS, SOUS] = [4.7, 1.3, 4] as const;
/** Où tombe un coup dans sa case : assez large, les seize ; sinon, deux par deux. */
function lesCoups(c: Colonne): { readonly x: number; readonly pas: number; readonly deux: boolean } {
  const deux = c.w < 30;
  return { x: c.x + (deux ? 1 : 2), pas: Math.min((c.w - (deux ? 1 : 4)) / (deux ? COUPS / 2 : COUPS), 6), deux };
}

function lesCases(C: PlaceDeCompose, X: Contexte): void {
  const cols = lesColonnes(C);
  const propose = carte.propose !== null;
  const nes = cols.map((_, k) => (propose ? trace(X, 'proposition', k, SECTIONS) : 1));
  const { section } = compose;
  const seuls = atelier.places.some(estSeule);
  const k = Math.min(C.r / 24, 1.2);
  for (const { l, i, y } of lesLignes(C)) {
    const choisi = l.tranche === atelier.piste;
    const m = y + C.r / 2;
    const teinte = couleurDuBras(i + 1);
    const tu = setait(l.tranche, seuls);
    const bas = y + C.r - 1;
    corde(X, `rang ${i + 1}`, -GAUCHE, C.carte.l, bas, choisi ? CLAIR : FOND, { gras: choisi ? 0.6 : 0.4, teinte: choisi ? teinte : null }); // prettier-ignore
    peindre(X.E, (p) => {
      p.strokeStyle = couleur(teinte);
      p.lineCap = 'butt';
      for (const [s, c] of cols.entries()) {
        const x = l.cases[s];
        if (x === undefined || x.depart < 0) continue;
        const la = !propose && s === section;
        const fin = c.x + c.w * (nes[s] ?? 1);
        p.globalAlpha = tu ? 0.22 : la ? 1 : 0.55;
        p.lineWidth = la && choisi ? 2 : 1.33;
        if (propose) p.setLineDash([...TIRETS]);
        const avant = cols[s - 1];
        suivre(p, [
          [x.suite && avant !== undefined ? avant.x + avant.w : c.x, m + SOUS * k],
          [fin, m + SOUS * k],
        ]);
        p.stroke();
        p.setLineDash([]);
        const { x: x0, pas, deux } = lesCoups(c);
        const coups = deux ? parDeux(x.coups) : x.coups;
        p.globalAlpha *= 0.9;
        p.lineWidth = deux ? 0.9 : 1.07;
        p.beginPath();
        for (let n = 0; n < COUPS; n++) {
          const u = x0 + n * pas;
          if ((coups & (1 << n)) === 0 || u >= fin) continue;
          p.moveTo(u, m + BAS * k);
          p.lineTo(u, m - HAUT * k);
        }
        p.stroke();
      }
    });
    for (const [s, c] of cols.entries()) {
      if (l.cases[s]?.depart === -1) grain(X.E, c.x + 4, m, FAIBLE, 0.9);
      if (propose) continue;
      X.cible(c.x - 1, y, c.l, C.r, {
        nom: `case ${i + 1}.${s}`,
        faire: () => choisir(s, l.tranche),
        glisser: (_d, _v, g) => menerUneCase(s, l.tranche, cols, C.carte.h, g),
        lacher: (annule) => main.lacher(annule),
        menu: menuDeLaCase(s, l.tranche, c),
      });
    }
  }
  const lignes = C.replie ? 1 : vue.tout.lignes.length;
  if (!propose)
    for (const [s, c] of cols.entries()) {
      const l = Math.max(c.l - c.w, 5);
      X.cible(c.x + c.l - 1 - l, 0, l, lignes * C.r, {
        nom: `bord ${s}`,
        nue: true,
        ...tirerLeBord(s, vue.mesures[s] ?? 1, c),
      });
    }
  laSeparation(C, X, lignes * C.r);
}

/** Ce qui sépare la carte de ce qu'on écrit : deux petits traits au bord, qu'on tire ; deux clics la remettent. */
function laSeparation(C: PlaceDeCompose, X: Contexte, libre: number): void {
  const { l, h } = C.carte;
  const actes = {
    curseur: 'ns-resize',
    valeur: () => C.partage,
    glisser: (_d: number, v0: number, g: { readonly dy: number }) => void (compose.partage = v0 - g.dy),
    double: () => void (compose.partage = 0),
  };
  for (const y of [h - 6, h - 3]) trait(X.E, [[-GAUCHE + 1, y], [-1, y]], MOT, { gras: 0.5 }); // prettier-ignore
  X.cible(-GAUCHE / 2 - C.cible / 2, h - C.cible, C.cible, C.cible, { nom: 'la séparation', nue: true, ...actes });
  // Sous le dernier bras, la ligne vide se tire aussi, d'un bout à l'autre.
  if (h - libre >= C.cible - 0.5) X.cible(C.cible / 2, libre, l - C.cible / 2, h - libre, { nom: 'sous la carte', nue: true, ...actes }); // prettier-ignore
}

// --- Ce qui joue, ce qui attend ------------------------------------------------------------------------------------------

/** La boîte des noms, de la ligne HARMONY et de la carte, l'air de gauche compris. */
const toute = (C: PlaceDeCompose): Boite => ({
  x: C.noms.x - GAUCHE,
  y: C.noms.y,
  l: C.noms.l + GAUCHE,
  h: C.carte.y + C.carte.h - C.noms.y,
});

function laLecture(C: PlaceDeCompose, X: Contexte): void {
  const { joue, attend } = lecture;
  if (joue === null || carte.propose !== null) return;
  const cols = lesColonnes(C);
  const voulue = attend === null ? undefined : cols[attend.section];
  if (voulue !== undefined) ambre(X, GAUCHE + voulue.x, GAUCHE + voulue.x + voulue.w, TRAIT);
  const c = cols[joue];
  if (c === undefined) return;
  const haut = C.carte.y - C.noms.y;
  const lignes = lesLignes(C);
  // Les motifs se comptent du début du morceau, ou de la section quand elles repartent.
  const pas = X.pas - ouSuite().motifs / DOUBLE;
  const seuls = atelier.places.some(estSeule);
  const k = Math.min(C.r / 24, 1.2);
  const { x: x0, pas: ecart, deux } = lesCoups(c);
  peindre(X.E, (p) => {
    p.strokeStyle = couleur(null);
    p.lineWidth = 1.33;
    p.beginPath();
    for (const { l, y } of lignes) {
      const coups = l.cases[joue]?.coups ?? 0;
      const n = coupA(pas, l.phrase);
      if ((coups & (1 << n)) === 0 || setait(l.tranche, seuls)) continue;
      const [u, m] = [GAUCHE + x0 + (deux ? n >> 1 : n) * ecart, haut + y + C.r / 2];
      p.moveTo(u, m + BAS * k);
      p.lineTo(u, m - 1.55 * HAUT * k);
    }
    p.stroke();
    const u = GAUCHE + c.x + lecture.avance * c.w;
    p.globalAlpha = 0.85;
    p.lineWidth = 0.8;
    suivre(p, [
      [u, C.harmonie.y - C.noms.y + 1],
      [u, haut + (lignes.at(-1)?.y ?? 0) + C.r - 4],
    ]);
    p.stroke();
  });
}

// --- La case qu'on écrit ---------------------------------------------------------------------------------------------------

/** Les deux traits qui l'ouvrent sur la grille finissent un peu dans la règle d'accords. */
const DEDANS = 5;
const autourDeLaGrille = (C: PlaceDeCompose): Boite => {
  const x = Math.min(C.grille?.x ?? C.carte.x, C.carte.x - GAUCHE) - 1;
  const fin = Math.max(C.carte.x + C.carte.l, (C.grille?.x ?? 0) + (C.grille?.l ?? 0)) + 1;
  return { x, y: C.carte.y, l: fin - x, h: C.carte.h + (C.grille === null ? 0 : DEDANS) };
};
function laCase(C: PlaceDeCompose, b: Boite, X: Contexte): void {
  if (carte.propose !== null) return;
  const c = lesColonnes(C)[compose.section];
  const lignes = lesLignes(C);
  const ligne = lignes.find((x) => x.l.tranche === atelier.piste);
  if (c === undefined || ligne === undefined) return;
  const air = Math.min(4.7, (c.l - c.w) * 0.6);
  const hc = Math.min(C.r - 1.5, 21);
  const x = vers(X, 'la case, x', C.carte.x - b.x + c.x - air, 0.07);
  const l = vers(X, 'la case, l', c.w + 2 * air, 0.07);
  const y = vers(X, 'la case, y', ligne.y + (C.r - hc) / 2 - 0.5, 0.07);
  // Un réglage encadré ailleurs : c'est lui qu'on a choisi en dernier, et il n'y a qu'un cadre.
  if (bureau.croix === null) cadre(X.E, x, y, l, hc);
  const { grille } = C;
  if (grille === null) return;
  const [haut, bas] = [(lignes.at(-1)?.y ?? 0) + C.r - 0.5, b.h - 0.5];
  const d = (bas - haut) * 0.75;
  peindre(X.E, (p) => {
    p.strokeStyle = couleur(null);
    p.globalAlpha = 0.24;
    p.lineWidth = 0.67;
    p.beginPath();
    for (const [u, v] of [
      [x + 2.7, grille.x - b.x],
      [x + l - 2.7, grille.x + grille.l - b.x],
    ] as const) {
      p.moveTo(u, y + hc);
      p.lineTo(u, haut);
      p.bezierCurveTo(u, haut + d, v, bas - d, v, bas);
    }
    p.stroke();
  });
}

// --- Ce qu'on tire -----------------------------------------------------------------------------------------------------------

function ceQuOnTire(C: PlaceDeCompose, X: Contexte): void {
  const cols = lesColonnes(C);
  const haut = C.carte.y - C.noms.y;
  const lignes = lesLignes(C);
  const fond = haut + (lignes.at(-1)?.y ?? 0) + C.r;
  const m = main.tient;
  if (m?.sorte === 'section') {
    const c = cols[m.la];
    const dernier = cols.at(-1);
    const u = GAUCHE + (c?.x ?? (dernier?.x ?? 0) + (dernier?.l ?? 0)) - 3.5;
    trait(X.E, [[u, 2], [u, fond]], BLANC, { gras: 0.9 }); // prettier-ignore
    etiquette(C, X, GAUCHE + m.x, m.y, (m.alt ? '+ ' : '') + court(vue.tout.sections[m.de]?.nom ?? '', 24));
    return;
  }
  if (m?.sorte === 'case') {
    const c = cols[m.la];
    const ligne = lignes.find((x) => x.l.tranche === m.tranche);
    if (c === undefined || ligne === undefined || m.la === m.de) return;
    const y = haut + ligne.y + C.r / 2;
    const teinte = couleurDuBras(ligne.i + 1);
    noir(X, GAUCHE + c.x - 1, y - C.r / 2 + 1, c.w + 2, C.r - 3);
    forme(X.E, GAUCHE + c.x - 2, y - C.r / 2 + 1, c.w + 4, C.r - 3, MOT);
    const source = ligne.l.cases[m.de];
    if (source === undefined || source.depart < 0) return grain(X.E, GAUCHE + c.x + 4, y, BLANC, 0.9);
    const { x, pas, deux } = lesCoups(c);
    const coups = deux ? parDeux(source.coups) : source.coups;
    trait(X.E, [[GAUCHE + c.x + 1, y + SOUS], [GAUCHE + c.x + c.w - 1, y + SOUS]], BLANC, { gras: FIN, teinte, tirets: TIRETS }); // prettier-ignore
    for (let n = 0; n < COUPS; n++)
      if ((coups & (1 << n)) !== 0)
        trait(X.E, [[GAUCHE + x + n * pas, y + BAS], [GAUCHE + x + n * pas, y - HAUT]], BLANC, { gras: 0.5, teinte }); // prettier-ignore
    return;
  }
  // Un son, un effet, parti d'ailleurs : tout son bras s'éclaire, c'est à lui qu'on le donne.
  const sorte = compose.tire?.sorte;
  if (sorte !== 'son' && sorte !== 'effet') return;
  const ligne = lignes.find((x) => x.l.tranche === carte.vise?.tranche);
  if (ligne === undefined) return;
  const y = haut + ligne.y + C.r / 2 + SOUS;
  const teinte = couleurDuBras(ligne.i + 1);
  for (const c of cols) trait(X.E, [[GAUCHE + c.x, y], [GAUCHE + c.x + c.w, y]], BLANC, { gras: 1.4, teinte }); // prettier-ignore
}
/** Ce qu'on tient, sous la souris. */
function etiquette(C: PlaceDeCompose, X: Contexte, x: number, y: number, s: string): void {
  const l = largeurMot(s, 1.5) + 12;
  const u = Math.min(Math.max(x + 6, 0), C.noms.l + GAUCHE - l);
  const v = Math.max(y + 6, TRAIT + 3);
  noir(X, u, v, l, 15);
  forme(X.E, u, v, l, 15, CLAIR);
  mot(X.E, u + 6, v + 3.8, s, { z: 1.5, n: BLANC });
}

export const piece: Piece = {
  zones(C): readonly Zone[] {
    surLaCarte.suivre(C);
    const [tout, grille] = [toute(C), autourDeLaGrille(C)];
    const devant = { ...C.noms, x: C.console.x, l: C.noms.x - C.console.x - 12 };
    return [
      ...(carte.propose?.de === undefined
        ? []
        : [{ nom: 'carte, d’où', ...devant, dessiner: (X: Contexte, l: number) => laSource(X, l) }]),
      { nom: 'carte, les noms', ...C.noms, air: [DEBORD, 0, 0, 0], dessiner: (X, _l, h) => lesNoms(C, X, h) },
      { nom: 'carte, les cases', ...C.carte, air: [GAUCHE, 0, 0, 0], dessiner: (X) => lesCases(C, X) },
      { nom: 'carte, la case', ...grille, dessus: true, dessiner: (X) => laCase(C, grille, X) },
      { nom: 'carte, la lecture', ...tout, dessus: true, dessiner: (X) => laLecture(C, X) },
      { nom: 'carte, ce qu’on tire', ...tout, air: [0, 0, 0, 4], dessus: true, dessiner: (X) => ceQuOnTire(C, X) },
    ];
  },
  touche(e) {
    if (e.key.toLowerCase() !== 'd' || !e.metaKey || e.shiftKey || e.altKey || e.ctrlKey) return false;
    if (bureau.feuille !== null || bureau.saisie !== null || carte.propose !== null) return false;
    if (!e.repeat) dupliquer();
    return true;
  },
};
