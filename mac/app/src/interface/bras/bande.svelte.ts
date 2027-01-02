// Ce qu'on joue en bas : les accords de la gamme (sauf sous CHORDS, qui les a déjà), un piano d'une octave et sa tonique,
// ou les huit pads d'un kit, selon ce qu'est le bras choisi. Une page la demande par sa hauteur (besoins().bande) ; elle n'a rien d'autre à en savoir.
//
// Les notes passent par atelier.jeu, comme celles de l'établi : pressées, elles n'attendent pas leur lot ; chacune se
// lâche sur la piste où elle a commencé. La phrase est notée dans « prise » (etabli/bande/prise.svelte.ts).
import { untrack } from 'svelte';

import { FUTS } from '../../gen/registre';
import { estUnKit, estUneBoucle, sorteDe, valeurParmi } from '../../modele';
import { reglage } from '../../gen/registre';
import { nomDeNote } from '../composants/touches';
import { NOIRE as TEMPS, Partition } from '../ecrans/pas/partition';
import { atelier } from '../etat/atelier.svelte';
import { ouSuite } from '../etat/suite.svelte';
import { futs } from '../etat/futs.svelte';
import { notesDe } from '../etat/accords';
import { premiereTouche } from '../etabli/bande/clavier';
import { prise } from '../etabli/bande/prise.svelte';
import { court } from '../pupitre/ecrans/lettres.js';
import { FUTS as NOMS_DES_FUTS } from '../pupitre/lecture';
import { BRAS } from '../textes/bras-socle';
import { accordAu, aUneSeptieme, lesDegres } from './accords';
import { lesTranches } from './boucle/tranches';
import { bras } from './etat.svelte';
import { PREMIERE } from './fichiers/decoupe';
import { lesGestesTenus } from './live/bande';
import type { Contexte } from './page';
import { rec } from './rec/rec.svelte';
import { choisie, laDecoupe } from './sound/decoupe.svelte';
import {
  BLANC,
  CLAIR,
  couleurDuBras,
  FAIBLE,
  FOND,
  forme,
  grain,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  nombre,
  rond,
  sous,
  trait,
} from './traits';

/** Le temps d'une impulsion de la partition, en pas. */
const PAS = 16;
const MARGE = 4;
const LARGE = 248;

/** Joue ces notes ensemble sur cette piste ; rend de quoi les lâcher. */
function jouer(tranche: number, notes: readonly number[], force: number): () => void {
  const fins = notes.map((n) => {
    rec.partir(tranche, n);
    atelier.jeu.jouer(tranche, n, force);
    const finir = prise.noter(tranche, n, force);
    return () => {
      atelier.jeu.relacher(n);
      finir();
    };
  });
  return () => fins.forEach((f) => f());
}

export function dessinerLaBande(X: Contexte, y: number, h: number): void {
  if (bras.mode === 'live') return lesGestesTenus(X, y, h);
  const tranche = atelier.piste;
  const sorte = sorteDe(atelier.projet, tranche);
  if (sorte === null) return;
  const teinte = couleurDuBras(atelier.placeDe(tranche) ?? 1);
  if (estUneBoucle(atelier.projet, tranche)) lesTranches(X, y, h, tranche, teinte);
  else if (atelier.estUnKit(tranche)) pads(X, y, h, tranche, teinte);
  // La page CHORDS a déjà les sept degrés : dessous, le piano.
  else if (sorte === 'accords' && bras.onglet !== 'chords') accords(X, y, h, tranche, teinte);
  else {
    const d = laDecoupe(atelier.projet, tranche);
    if (d === null) piano(X, y, h, tranche, teinte);
    else desTranches(X, y, h, tranche, d.coupes.length, teinte);
  }
}
type Teinte = ReturnType<typeof couleurDuBras>;

// --- Les pads --------------------------------------------------------------------------------------------------

function pads(X: Contexte, y: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const [l, H] = [LARGE / 4, h / 2];
  const joues = frappes(X, tranche);
  for (const [f] of FUTS.entries()) {
    const nom = court(NOMS_DES_FUTS[f] ?? '');
    const [x, yy] = [MARGE + (f % 4) * l, y + Math.floor(f / 4) * H];
    const m = yy + H / 2;
    const on = atelier.jeu.futs.includes(f) || joues.includes(f);
    const la = futs.choisi === f;
    const r = Math.min(9, H / 2 - 4);
    rond(E, x + 14, m, r, on ? BLANC : MOT, { teinte: on ? teinte : null });
    rond(E, x + 14, m, r * 0.45, on ? BLANC : FOND, { teinte: on ? teinte : null });
    lib(E, x + 27, m - 4, nom, { n: on || la ? BLANC : MOT, z: 1.35 });
    if (la) sous(E, x + 27, x + 27 + largeurMot(nom, 1.35), m + 8, { n: BLANC, teinte });
    X.cible(x, yy, l, H, {
      nom: `jouer ${nom}`,
      tenir: (force) => {
        rec.partir(tranche, f);
        atelier.jeu.frapper(tranche, f, force);
        return () => atelier.jeu.lever(f);
      },
    });
  }
}
/** Un son découpé : une touche par tranche, deux rangées de huit ; toucher l'une la choisit dans SOUND. */
function desTranches(X: Contexte, y: number, h: number, tranche: number, n: number, teinte: Teinte): void {
  const { E } = X;
  const [l, H] = [LARGE / 8, h / 2];
  const ici = choisie.ici(tranche);
  for (let i = 0; i < 16; i++) {
    const [x, yy] = [MARGE + (i % 8) * l, y + Math.floor(i / 8) * H];
    const on = atelier.jeu.notes.includes(PREMIERE + i);
    const dite = i < n;
    forme(E, x + 1.5, yy + 1.5, l - 3, H - 3, on ? BLANC : dite ? FOND : 2, { r: 3, teinte: on ? teinte : null });
    if (!dite) continue;
    lib(E, x + l / 2, yy + H / 2 - 4, String(i + 1), { n: on ? 0 : i === ici ? BLANC : MOT, a: 'c' });
    if (i === ici && !on) sous(E, x + 9, x + l - 9, yy + H - 6, { n: BLANC, teinte });
    X.cible(x, yy, l, H, {
      nom: `tranche ${i + 1}`,
      tenir(force) {
        choisie.prendre(tranche, i);
        return jouer(tranche, [PREMIERE + i], force);
      },
    });
  }
}
/** Les fûts que frappe la lecture à ce pas. */
function frappes(X: Contexte, tranche: number): readonly number[] {
  if (!X.joue) return [];
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined) return [];
  const part = new Partition(atelier.projet.morceau, piste, tranche, ouSuite());
  const k = Math.floor((X.pasEntier * TEMPS) / 4 / part.d);
  return piste.futs.flatMap((u, f) =>
    valeurParmi(u.frappes[part.rangDuFut(k, f)]?.reglages ?? {}, reglage('frappe.actif')) === 0 ? [] : [f],
  );
}

// --- Les accords -----------------------------------------------------------------------------------------------

/** Les degrés qu'on tient, de 0 à 6. */
let tenus = $state.raw<readonly number[]>([]);

function accords(X: Contexte, y: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const l = LARGE / 7;
  // L'accord ne change qu'à la mesure : le lire par pas suffit.
  const ici = accordAu(atelier.projet, tranche, X.joue ? X.pasEntier : 0);
  const fond = valeurParmi(ici, reglage('accord.fondamentale'));
  for (const [d, a] of lesDegres(atelier.projet, tranche, aUneSeptieme(ici)).entries()) {
    const x = MARGE + d * l;
    const m = y + h / 2;
    const on = tenus.includes(d);
    const sien = a.fondamentale === fond;
    // « m » reste petit : en capitale, un accord mineur se lirait majeur.
    const nom = a.nom.replace(/dim|aug/, (x) => x.toUpperCase());
    const z = Math.min(1.6, (l - 7) / largeurNombre(nom, 2, 1));
    lib(E, x + l / 2, m - 19, BRAS.degres[d] ?? '', { n: on || sien ? BLANC : FAIBLE, a: 'c' });
    nombre(E, x + l / 2, m + 2 - 4.5 * z, nom, { r: 2, z, n: on || sien ? BLANC : CLAIR, a: 'c' });
    sous(E, x + 5, x + l - 5, y + h - 4, on || (X.joue && sien) ? { n: BLANC, teinte } : {});
    X.cible(x, y, l, h, {
      nom: `jouer le degré ${d + 1}`,
      tenir: (force) => {
        const lacher = jouer(tranche, a.notes, force);
        tenus = [...tenus, d];
        return () => {
          lacher();
          const i = tenus.indexOf(d);
          tenus = tenus.filter((_, k) => k !== i);
        };
      },
    });
  }
}

// --- Le piano --------------------------------------------------------------------------------------------------

const BLANCHES = [0, 2, 4, 5, 7, 9, 11, 12];
/** Une noire, et la blanche dont elle couvre le bord gauche. */
const NOIRES = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]] as const; // prettier-ignore
/** Les blanches qu'aucune noire ne sépare de la précédente : leur bord monte jusqu'en haut. */
const PLEINES = [3, 7];

let depart = { cle: '', note: 48 };
/** Le do d'où partent les touches : choisi en arrivant sur la piste, d'après sa sorte et son motif ; écrire une note ou
 * en jouer ne le déplace pas sous le doigt. */
function premiere(tranche: number): number {
  const sorte = sorteDe(atelier.projet, tranche);
  const cle = `${atelier.fichier?.chemin ?? ''} ${tranche} ${sorte}`;
  if (depart.cle !== cle)
    depart = { cle, note: untrack(() => premiereTouche(atelier.projet, tranche, notesDuMotif(tranche), 8)) };
  return depart.note;
}
function notesDuMotif(tranche: number): number[] {
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined || estUnKit(tranche, piste)) return [];
  return new Partition(atelier.projet.morceau, piste, tranche, { suite: ouSuite().suite })
    .joues(0, PAS * TEMPS)
    .flatMap((x) => [...x.notes]);
}

function piano(X: Contexte, y: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const l = LARGE / 8;
  const H = h - 3;
  const hn = H * 0.6;
  const base = premiere(tranche);
  const { notes } = atelier.jeu;
  const dans = notesDe(accordAu(atelier.projet, tranche, X.joue ? X.pasEntier : 0)).map((n) => n % 12);
  const touche = (n: number, x: number, L: number, haut: number): void =>
    X.cible(x, y, L, haut, { nom: `touche ${nomDeNote(n)}`, tenir: (force) => jouer(tranche, [n], force) });
  forme(E, MARGE, y, LARGE, H, MOT, { r: 4 });
  for (const [i, dt] of BLANCHES.entries()) {
    const n = base + dt;
    const x = MARGE + i * l;
    if (i > 0) trait(E, [[x, PLEINES.includes(i) ? y + 2 : y + hn + 1], [x, y + H - 2]], FAIBLE, { gras: 0.7 }); // prettier-ignore
    if (notes.includes(n)) forme(E, x + 2, y + 2, l - 4, H - 4, BLANC, { r: 3, teinte });
    if (dans.includes(n % 12)) grain(E, x + l / 2, y + H - 9, BLANC, 1.5, teinte);
    // Son nom monte d'un cran quand un point de l'accord prend sa place.
    if (i === 0) lib(E, x + 9, y + H - (dans.includes(n % 12) ? 25 : 14), nomDeNote(n), { n: FAIBLE, a: 'c' });
    touche(n, x, l, h);
  }
  // Une noire se touche un peu plus large qu'elle ne se dessine : au doigt, c'est elle qu'on manque.
  for (const [dt, i] of NOIRES) {
    const n = base + dt;
    const x = MARGE + i * l - 9.5;
    const on = notes.includes(n);
    E.vider(x, y + 1, 19, hn);
    forme(E, x, y, 19, hn, on ? BLANC : MOT, { r: 3, teinte: on ? teinte : null });
    if (dans.includes(n % 12)) grain(E, x + 9.5, y + hn - 7, BLANC, 1.5, teinte);
    touche(n, x - 2, 23, hn);
  }
}
