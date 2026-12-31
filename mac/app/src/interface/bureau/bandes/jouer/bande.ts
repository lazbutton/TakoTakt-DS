// Ce qu'on joue en bas, d'un bord à l'autre, selon ce qu'est le bras : deux octaves d'un piano, les sept accords de la gamme,
// les huit fûts d'un kit, les huit tranches d'une boucle. `jouer` de la maquette (outils/maquettes_bureau/source/compo.js).
// À la souris : tenir joue, plus bas plus fort, glisser passe de l'une à l'autre. Ce que joue un clavier, celui du Mac ou un
// autre, s'y allume de la même façon.
import { FUTS, reglage } from '../../../../gen/registre';
import { valeurParmi, rangEnTour, tourDe } from '../../../../modele';
import { onde } from '../../../bras/boucle/tranches';
import { laForme, quiPasse } from '../../../bras/boucle/cases';
import { jouee, luA } from '../../../bras/pas/jouee';
import { nomDeNote } from '../../../composants/touches';
import { notesDe } from '../../../etat/accords';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { BRAS } from '../../../textes/bras-socle';
import { depot, futsVises, nomDuFut } from '../../compo/kit';
import { ecriture } from '../../compo/etat.svelte';
import { jeu } from '../../compo/jeu.svelte';
import { auPas } from '../../compo/loi';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau } from '../../page';
import {
  BLANC,
  CLAIR,
  coupe,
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
  type Teinte,
} from '../../traits';
import { BLANCHES, lAccordIci, lesSept, quoiJouer, touches } from './touches.svelte';

export const bande: Panneau = {
  zones: (b) => [
    {
      ...b,
      nom: 'ce qu’on joue',
      air: [1, 1, 1, 1],
      dessiner(X, l, h) {
        const tranche = atelier.piste;
        if (atelier.projet.pistes[tranche] === undefined) return;
        PIECES[quoiJouer(tranche)](X, l, h, tranche, couleurDuBras(bureau.place));
      },
    },
  ],
};
type Piece = (X: Contexte, l: number, h: number, tranche: number, teinte: Teinte) => void;
const PIECES: Readonly<Record<ReturnType<typeof quoiJouer>, Piece>> = { futs: lesFuts, tranches: lesTranches, degres: lesAccords, touches: lePiano }; // prettier-ignore

const frapper = (tranche: number, f: number) => (force: number) => {
  atelier.jeu.frapper(tranche, f, force);
  return () => atelier.jeu.lever(f);
};
/** Joue ces notes ensemble ; rend de quoi les lâcher. */
export function tenirLesNotes(tranche: number, notes: readonly number[], force: number): () => void {
  for (const n of notes) atelier.jeu.jouer(tranche, n, force);
  return () => notes.forEach((n) => atelier.jeu.relacher(n));
}

// --- Un kit ----------------------------------------------------------------------------------------------------------

function lesFuts(X: Contexte, l: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const w = l / FUTS.length;
  const m = h / 2;
  const r = Math.min(15, m - 5);
  const piste = atelier.projet.pistes[tranche];
  const joues = X.joue ? lesFrappes(tranche, X.pasEntier) : [];
  const vises = futsVises();
  for (let f = 0; f < FUTS.length; f++) {
    const x = f * w;
    const on = atelier.jeu.futs.includes(f) || joues.includes(f);
    const la = futs.choisi === f;
    const nom = coupe(nomDuFut(piste, f), w - 46, 1.5);
    rond(E, x + 22, m, r, on || vises.includes(f) ? BLANC : MOT, { teinte: on ? teinte : null });
    rond(E, x + 22, m, r * 0.45, on ? BLANC : FOND, { teinte: on ? teinte : null });
    lib(E, x + 42, m - 4, nom, { n: on || la ? BLANC : MOT });
    if (la) sous(E, x + 42, x + 42 + largeurMot(nom, 1.5), m + 9, { n: BLANC, teinte });
    X.cible(x, 0, w, h, { nom: `jouer le fût ${f + 1}`, tenir: frapper(tranche, f), ...depot(() => f) });
  }
}
/** Ce que la lecture frappe à ce pas : ce que montre la grille, énergie et fill compris. */
function lesFrappes(tranche: number, pas: number): readonly number[] {
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined) return [];
  const lu = Math.floor(luA(atelier.projet, tranche, piste, pas));
  const { ici } = jeu;
  const k = rangEnTour(jouee(tranche), lu, tourDe(piste)) ?? 0;
  return piste.futs.flatMap((u, f) => {
    if (ici !== null) {
      const j = ici.futs[f]?.[k];
      return j === undefined || j === null || j.genre === 'retire' ? [] : [f];
    }
    return valeurParmi(u.frappes[lu]?.reglages ?? {}, reglage('frappe.actif')) === 0 ? [] : [f];
  });
}

// --- Une boucle ------------------------------------------------------------------------------------------------------

function lesTranches(X: Contexte, l: number, h: number, tranche: number, teinte: Teinte): void {
  const p = atelier.projet;
  const w = l / FUTS.length;
  const formes = laForme(p, tranche);
  const v = ecriture.vue;
  const choisie = v?.sorte === 'tranche' ? auPas(v, ecriture.case).fut : -1;
  const passe = X.joue ? quiPasse(p, tranche, X.pasEntier) : null;
  for (let f = 0; f < FUTS.length; f++) {
    const x = f * w;
    const on = atelier.jeu.futs.includes(f) || passe?.fut === f;
    onde(X as never, formes[f] ?? [], x + 4, w - 8, h / 2 - 2, h / 2 - 7, on ? BLANC : f % 2 === 0 ? CLAIR : MOT, on ? teinte : null); // prettier-ignore
    if (f > 0) trait(X.E, [[x, 4], [x, h - 6]], FAIBLE, { gras: 0.6 }); // prettier-ignore
    if (choisie === f) sous(X.E, x + 8, x + w - 8, h - 2, { n: BLANC, teinte });
    X.cible(x, 0, w, h, { nom: `jouer la tranche ${f + 1}`, tenir: frapper(tranche, f) });
  }
}

// --- Les accords de la gamme -----------------------------------------------------------------------------------------

/** Ces notes sont-elles celles qu'on tient, à l'octave près ? Un accord joué note à note s'allume aussi. */
function tenues(notes: readonly number[]): boolean {
  const la = new Set(atelier.jeu.notes.map((n) => n % 12));
  const lui = new Set(notes.map((n) => n % 12));
  return la.size === lui.size && [...lui].every((n) => la.has(n));
}
function lesAccords(X: Contexte, l: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const { degres, ici } = lesSept(tranche, X.joue ? X.pasEntier : null);
  const w = l / degres.length;
  const m = h / 2;
  for (const [d, a] of degres.entries()) {
    const x = d * w;
    const on = tenues(a.notes);
    const sien = a.fondamentale === ici;
    // « m » reste petit : en capitale, un accord mineur se lirait majeur.
    const nom = a.nom.replace(/dim|aug/, (s) => s.toUpperCase());
    const z = Math.min(2, (w - 50) / largeurNombre(nom, 2, 1));
    lib(E, x + w / 2 - 22, m - 4, BRAS.degres[d] ?? '', { n: on || sien ? BLANC : FAIBLE, a: 'd' });
    nombre(E, x + w / 2 - 14, m - 4.5 * z, nom, { z, n: on || sien ? BLANC : CLAIR });
    sous(E, x + 8, x + w - 8, h - 5, on || (X.joue && sien) ? { n: BLANC, teinte } : {});
    X.cible(x, 0, w, h, {
      nom: `jouer le degré ${d + 1}`,
      tenir: (force) => tenirLesNotes(tranche, a.notes, force),
    });
  }
}

// --- Le piano --------------------------------------------------------------------------------------------------------

const TONS = [0, 2, 4, 5, 7, 9, 11];
/** Une noire, et la blanche dont elle couvre le bord gauche. */
const NOIRES = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]] as const; // prettier-ignore
/** Ce qu'une noire prend d'une blanche : sa largeur, sa hauteur. */
const [NOIRE_L, NOIRE_H] = [0.6, 0.6] as const;

function lePiano(X: Contexte, l: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const { notes } = atelier.jeu;
  const base = touches.suivre(tranche, notes);
  const w = l / BLANCHES;
  const H = h - 2;
  const hn = H * NOIRE_H;
  const dans = notesDe(lAccordIci(tranche, X.joue ? X.pasEntier : null)).map((n) => n % 12);
  const touche = (n: number, x: number, large: number, haut: number): void => {
    if (n <= 127) X.cible(x, 0, large, haut, { nom: `touche ${nomDeNote(n)}`, tenir: (force) => tenirLesNotes(tranche, [n], force) }); // prettier-ignore
  };
  forme(E, 0, 0, l, H, MOT, { r: 4 });
  for (let i = 0; i < BLANCHES; i++) {
    const n = base + 12 * Math.floor(i / 7) + (TONS[i % 7] ?? 0);
    const x = i * w;
    // Entre si et do, entre mi et fa, aucune noire : le bord monte jusqu'en haut.
    const plein = i % 7 === 0 || i % 7 === 3;
    if (i > 0) trait(E, [[x, plein ? 2 : hn + 1], [x, H - 2]], FAIBLE, { gras: 0.7 }); // prettier-ignore
    if (notes.includes(n)) forme(E, x + 2, 2, w - 4, H - 4, BLANC, { r: 3, teinte });
    if (dans.includes(n % 12)) grain(E, x + w / 2, H - 8, BLANC, 1.6, teinte);
    if (i % 7 === 0 && n <= 127) lib(E, x + 5, H - 13, nomDeNote(n), { n: FAIBLE, z: 1.2 });
    touche(n, x, w, h);
  }
  for (let o = 0; o < 2; o++)
    for (const [dt, i] of NOIRES) {
      const n = base + 12 * o + dt;
      const large = w * NOIRE_L;
      const x = (i + 7 * o) * w - large / 2;
      const on = notes.includes(n);
      E.vider(x, 1, large, hn);
      forme(E, x, 0, large, hn, on ? BLANC : MOT, { r: 3, teinte: on ? teinte : null });
      if (dans.includes(n % 12)) grain(E, x + large / 2, hn - 7, BLANC, 1.6, teinte);
      touche(n, x, large, hn);
    }
}
