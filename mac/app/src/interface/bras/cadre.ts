// Ce qui entoure toute page : la ligne du haut (le morceau, le tempo, où l'on en est), la charnière sous le dessin
// (défaire, refaire, REC, le drapeau du point de retour, COMPO, LIVE), les huit bras, les onglets et la lecture. Aux places de la maquette.
import { auMorceau, nomDeLaPiste } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { briques } from '../etabli/briques.svelte';
import { etabli } from '../etat/etabli.svelte';
import { magasin } from '../etat/magasin.svelte';
import { partieQuiTourne } from '../etabli/boucle.svelte';
import { annulation } from '../etabli/defaire';
import { court } from '../pupitre/ecrans/lettres.js';
import { BRAS } from '../textes/bras-socle';
import { SCENES } from '../textes/bras-scenes';
import { bras, MODES, ONGLETS } from './etat.svelte';
import { ICI } from './ecran.svelte';
import { couper, sEntend } from './gestes';
import { FEUILLE, morceau } from './morceau/etat.svelte';
import type { Contexte } from './page';
import type { Toile } from './toile';
import { rec } from './rec/rec.svelte';
import { fleche, lecture, picto, signe } from './signes';
import {
  BLANC,
  barre,
  CLAIR,
  coupe,
  couleurDuBras,
  deroule,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  plus,
  rond,
  ROUGE,
  sous,
  trait,
} from './traits';
import { sousLeDoigt } from './sousledoigt.svelte';
import { pageDeLOnglet } from './trouver.svelte';

/** Combien un écran a de bras. */
export const BRAS_MAX = 8;
/** Une colonne du rail, et où il commence. */
const [COLONNE, MARGE] = [31, 4];
/** La place d'un nom dans sa colonne. */
const NOM = 29;

export function haut(X: Contexte): void {
  const { E } = X;
  const w = mot(E, 6, 4, coupe(court(atelier.titre, 24), 112, 2), { n: BLANC });
  // Le nom du morceau ouvre sa feuille (morceau/).
  deroule(E, w + 13, 7);
  X.cible(0, -10, Math.max(70, w + 28), 30, { nom: 'le morceau', faire: () => morceau.toucherLeNom() });
  const tempo = BRAS.bpm(String(atelier.valeur(auMorceau('morceau.tempo'))));
  if (X.joue) {
    const p = X.pasEntier;
    lib(E, 250, 6, `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, { n: CLAIR, a: 'd' });
  }
  lib(E, X.joue ? 214 : 250, 6, tempo, { a: 'd' });
}

/** Ce que des doigts tiennent encore s'écrit d'abord : c'est le dernier geste, et c'est lui qu'on défait. */
export function defaire(sens: -1 | 1): void {
  sousLeDoigt.finir();
  if (sens < 0) annulation.defaire();
  else annulation.refaire();
}

/** Le point de retour (S724). Tenir le drapeau le pose ; le toucher y ramène le morceau, en jouant, d'une seule
 * annulation. Sans point, un toucher le pose. */
function poserLePoint(): void {
  sousLeDoigt.finir();
  atelier.poserLePoint();
  dire(BRAS.pointPose);
}
function toucherLePoint(): void {
  sousLeDoigt.finir();
  if (atelier.point === null) return poserLePoint();
  if (atelier.retour === null) return;
  atelier.revenirAuPoint();
  dire(BRAS.pointRendu);
}
const dire = (quoi: string): void => void briques.passer('bocal', { quoi, nom: '' }, 1.2, ICI);

/** Éteint : pas de point. Clair : posé, le morceau n'en a pas bougé. Blanc : un toucher y ramène. */
function drapeau(E: Toile, x: number, m: number): void {
  const pose = atelier.point !== null;
  const n = !pose ? FAIBLE : atelier.retour !== null ? BLANC : CLAIR;
  trait(E, [[x - 4, m + 6], [x - 4, m - 6], [x + 6, m - 3], [x - 4, m]], n); // prettier-ignore
  if (pose) for (const d of [-4.5, -3, -1.5]) trait(E, [[x - 4, m + d], [x + (d === -3 ? 4 : 1), m + d]], n); // prettier-ignore
}

export function charniere(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const sens = [
    [18, 2, -1, annulation.aDefaire, 'défaire', () => defaire(-1)],
    [48, 33, 1, annulation.aRefaire, 'refaire', () => defaire(1)],
  ] as const;
  for (const [x, x0, quel, peut, nom, faire] of sens) {
    fleche(E, x, m, quel, peut ? CLAIR : ETEINT);
    if (peut) X.cible(x0, y, 31, h, { nom, faire });
  }
  if (bras.mode === 'compo') {
    // Un rond plein : il écrit. Vide et rouge : il attend qu'on lise.
    const n = rec.allume ? BLANC : MOT;
    rond(E, 82, m, 5, n, { teinte: rec.allume ? ROUGE : null });
    if (rec.ouverte) grain(E, 82, m, BLANC, 2.6, ROUGE);
    lib(E, 92, m - 4, BRAS.rec, { n });
    X.cible(66, y, 51, h, { nom: 'REC', faire: () => rec.basculer() });
  } else {
    // À la place de REC : rester sur la scène qui joue.
    const oui = partieQuiTourne.tourne;
    signe(E, 'boucle', 82, m, oui ? BLANC : MOT, null);
    lib(E, 94, m - 4, SCENES.boucle, { n: oui ? BLANC : MOT });
    X.cible(66, y, 51, h, { nom: 'LOOP', faire: () => partieQuiTourne.basculer() });
  }
  drapeau(E, 132, m);
  X.cible(117, y, 31, h, { nom: BRAS.point, faire: toucherLePoint, long: poserLePoint });
  for (const [mode, x] of [
    [MODES[0], 176],
    [MODES[1], 230],
  ] as const) {
    // prettier-ignore
    const la = bras.mode === mode;
    const a = bras.aDesPages(mode);
    mot(E, x, m - 5, BRAS.modes[mode], { n: la ? BLANC : a ? FAIBLE : ETEINT, a: 'c' });
    if (a) X.cible(x - 27, y, 53, h, { nom: BRAS.modes[mode], faire: () => bras.passerEn(mode) });
  }
}

/** Un nom coupé garde son numéro : « MELODY » et « MELODY 2 » restent deux bras. */
function nomCoupe(nom: string, l: number, z: number): string {
  const numero = / \d+$/.exec(nom)?.[0] ?? '';
  if (numero === '' || largeurMot(nom, z) <= l) return coupe(nom, l, z);
  return coupe(nom.slice(0, -numero.length), l - largeurMot(numero, z), z) + numero;
}

/** Les huit bras, d'un bord à l'autre. Un toucher choisit ; sur celui qu'on a choisi, il dit ce qu'il est ; tenir coupe. */
export function rail(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2 - 5;
  const { places } = atelier;
  // Une taille pour tous, celle du plus long : six lettres y tiennent entières, au-delà le nom se coupe.
  const noms = places.map((t) => court(nomDeLaPiste(atelier.projet, t)));
  const z = Math.min(1.32, Math.max(0.96, NOM / Math.max(...noms.map((x) => largeurMot(x, 1)), 1)));
  for (let i = 0; i < BRAS_MAX; i++) {
    const x = MARGE + i * COLONNE;
    const cx = x + COLONNE / 2;
    const t = places[i];
    if (t === undefined) {
      if (i > places.length) {
        grain(E, cx, m + 4, ETEINT);
        continue;
      }
      plus(E, cx, m + 4, MOT, 4);
      X.cible(x, y, COLONNE, h, { nom: 'un bras de plus', faire: () => bras.ouvrir('neuf') });
      continue;
    }
    const la = t === atelier.piste && bras.feuille !== 'neuf';
    const entend = sEntend(t);
    const teinte = couleurDuBras(i + 1);
    const nom = nomCoupe(noms[i] ?? '', NOM, z);
    const n = la ? BLANC : entend ? MOT : FAIBLE;
    (entend ? mot : barre)(E, cx, m + 4 - 2.5 * z, nom, { z, a: 'c', n });
    const bas = y + h - 5;
    if (la) sous(E, cx - 11, cx + 11, bas, { n: BLANC, teinte });
    else {
      // Son niveau, sous son nom.
      const l = 10 * Math.max(0.12, X.joue ? X.niveau(t) : 0);
      trait(E, [[cx - l, bas], [cx + l, bas]], entend ? 9 : ETEINT, { teinte: entend ? teinte : null, gras: 0.9 }); // prettier-ignore
    }
    X.cible(x, y, COLONNE, h, {
      nom: `bras ${i + 1}`,
      faire: () => (la && bras.feuille === null ? bras.ouvrir('type') : bras.choisir(t)),
      long: () => couper(t),
    });
  }
}

export function onglets(X: Contexte, y: number, h: number): void {
  const { E } = X;
  for (const [i, onglet] of ONGLETS[bras.mode].entries()) {
    const x = MARGE + i * 49;
    const a = pageDeLOnglet(onglet) !== null;
    const n = onglet === bras.onglet && bras.feuille !== FEUILLE ? BLANC : a ? MOT : ETEINT;
    picto(E, onglet, x + 16.5, y + h / 2 - 13, n);
    lib(E, x + 24.5, y + h / 2 + 4, BRAS.onglets[onglet], { n, a: 'c' });
    if (a) X.cible(x, y, 49, h, { nom: `onglet ${onglet}`, faire: () => bras.aller(onglet) });
  }
  lecture(E, 226, y + h / 2, X.joue);
  X.cible(200, y, 52, h, { nom: 'lecture', faire: lire });
}

/** Lire, arrêter ; le moteur parti, ce que dit la panne. */
export function lire(): void {
  if (magasin.moteur.etat === 'absent') etabli.ouvrir('panne');
  else atelier.basculerLecture();
}
