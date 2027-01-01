// La grille d'un kit : huit fûts, un rond par frappe, large de sa force. `grille` de la maquette
// (outils/maquettes_bureau/source/compo.js). Ce que fait la souris : souris.ts.
//
// Elle montre ce qu'on entend (jeu.svelte.ts). En pointillé, ce que l'énergie ou un fill ajoute, et qui n'est pas écrit ;
// éteint, ce qu'ils font taire. Cliquer un coup en pointillé l'écrit. Un fût plus court que la phrase recommence : ses
// redites se montrent en retrait, et les cliquer touche le pas qu'elles redisent.
import { FUTS, NOMBRES, reglage } from '../../../gen/registre';
import { joueUnSample, valeurParmi, type FrappeJouee, type Piste } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { samples } from '../../modes/zones/futs/samples.svelte';
import { SampleRefuse } from '../../ecrans/batterie/sample';
import { SON_OCTETS_MAX } from '../../../pont/api';
import type { Contexte } from '../page';
import type { Point } from '../souris';
import {
  arc,
  barre,
  BLANC,
  CLAIR,
  coupe,
  court,
  ETEINT,
  FAIBLE,
  FOND,
  forme,
  grain,
  lib,
  MOT,
  semis,
  trait,
  type Teinte,
} from '../traits';
import { entendreUnFut } from './entendre';
import { ecriture } from './etat.svelte';
import { cadreDeChoix, finDeLaPhrase, invite, neuves, teinteDuBras, tete, tue } from './grille';
import { jeu } from './jeu.svelte';
import { lue, notes, type Note, type Vue, caseDe, pasDe } from './loi';
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from './souris';

/** Ce fût s'entend-il ? Coupé, son nom est barré et ses coups s'éteignent. */
function sEntend(piste: Piste | undefined, f: number): boolean {
  if (valeurParmi(piste?.futs[f]?.reglages ?? {}, reglage('fut_jeu.muet')) !== 0) return false;
  return atelier.piste !== BATTERIE || atelier.futsEntendus[f] !== false;
}
const BATTERIE = 4;

// --- Les noms ----------------------------------------------------------------------------------------------------

/** Le nom d'un fût ; celui de son fichier, s'il en joue un. */
export function nomDuFut(piste: Piste | undefined, f: number): string {
  const fut = piste?.futs[f];
  const sien = fut !== undefined && joueUnSample(fut.reglages) ? fut.echantillon?.nom : undefined;
  return court(sien ?? FUTS[f]?.[0] ?? '');
}
export function lesFuts(X: Contexte, l: number, h: number): void {
  const r = h / NOMBRES.futs;
  const piste = atelier.projet.pistes[atelier.piste];
  const vises = futsVises();
  for (let f = 0; f < NOMBRES.futs; f++) {
    const la = f === futs.choisi || vises.includes(f);
    const nom = coupe(nomDuFut(piste, f), l - 4, 1.25);
    const entend = sEntend(piste, f);
    (entend ? lib : barre)(X.E, 0, (f + 0.5) * r - 3.2, nom, { n: la ? BLANC : entend ? MOT : FAIBLE, z: 1.25 });
  }
  const sous = (y: number): number => Math.min(Math.max(Math.floor(y / r), 0), NOMBRES.futs - 1);
  X.cible(-4, 0, l + 4, h, {
    nom: 'fûts',
    nue: true,
    // Cliquer le choisit et le frappe ; glisser passe de l'un à l'autre.
    suivre(_, y, debut) {
      const f = sous(y);
      if (!debut && f === futs.choisi) return;
      futs.choisir(f);
      entendreUnFut(atelier.piste, f);
    },
    // Le bouton droit le coupe, ou le rend.
    droit(g) {
      const adresse = { tranche: atelier.piste, rang: sous(g.y), id: 'fut_jeu.muet' } as const;
      atelier.regler(adresse, atelier.valeur(adresse) === 0 ? 1 : 0);
    },
    ...depot((y) => sous(y)),
  });
}

// --- La grille ------------------------------------------------------------------------------------------------------

/** Ce qui se dessine dans une case. */
interface Coup {
  readonly f: number;
  readonly k: number;
  /** La case écrite qu'il lit. */
  readonly c: number;
  readonly force: number;
  readonly coups: number;
  readonly note: Note | undefined;
  readonly genre: FrappeJouee['genre'];
  readonly redit: boolean;
}
function lesCoups(v: Vue): readonly Coup[] {
  const ecrits = new Map(notes(v).map((x) => [x.c, x]));
  const l: Coup[] = [];
  for (let f = 0; f < NOMBRES.futs; f++)
    for (let k = 0; k < v.n; k++) {
      const c = lue(v, f, k);
      const note = ecrits.get(c);
      const j = jeu.ici === null ? undefined : (jeu.ici.futs[f]?.[k] ?? null);
      if (j === null || (j === undefined && note === undefined)) continue;
      const redit = pasDe(c) !== k;
      if (j !== undefined) l.push({ f, k, c, note, force: j.force, coups: j.coups, genre: j.genre, redit });
      else if (note !== undefined)
        l.push({ f, k, c, note, force: note.velocite, coups: note.roulement, genre: 'ecrit', redit });
    }
  return l;
}

export function grilleDuKit(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const nb = NOMBRES.futs;
  const [w, r] = [l / v.n, h / nb];
  const piste = (atelier.essai ?? atelier.projet).pistes[v.tranche];

  for (let k = 0; k <= v.n; k += 4)
    trait(E, [[k * w, 0], [k * w, h]], k % 16 === 0 ? 4 : 2, { gras: 0.6 }); // prettier-ignore
  const coups = lesCoups(v);
  const pleines = new Set(coups.map((x) => caseDe(x.f, x.k)));
  const fond: Record<'temps' | 'pas' | 'redits', [number, number][]> = { temps: [], pas: [], redits: [] };
  for (let f = 0; f < nb; f++)
    for (let k = 0; k < v.n; k += v.n > 32 ? 2 : 1) {
      if (pleines.has(caseDe(f, k))) continue;
      const redit = pasDe(lue(v, f, k)) !== k;
      fond[redit ? 'redits' : k % 4 === 0 ? 'temps' : 'pas'].push([(k + 0.5) * w, (f + 0.5) * r]);
    }
  semis(E, fond.redits, 1.4);
  semis(E, fond.pas, 2.6);
  semis(E, fond.temps, 4);
  const ici = tete(X, v);
  if (ici !== null && ici < v.n) trait(E, [[ici * w, 0], [ici * w, h]], CLAIR, { gras: 0.7 }); // prettier-ignore

  const prises = new Set(ecriture.sel);
  const neuve = neuves(v);
  const teinte = teinteDuBras(v.tranche);
  const large = Math.min(7.8, r / 2 - 1.6, w / 2 - 0.6);
  const entendus = Array.from({ length: nb }, (_, f) => sEntend(piste, f));
  // Chaque fût a sa fin, où il se redit.
  for (const [f, lus] of v.longueurs.entries()) finDeLaPhrase(X, v, w, f * r + 1, (f + 1) * r - 1, lus, teinte);
  for (const x of coups)
    unCoup(X, x, (x.k + 0.5) * w, (x.f + 0.5) * r, large, {
      teinte: entendus[x.f] === true && !(x.note !== undefined && tue(X, v, x.note)) ? teinte : null,
      prise: !x.redit && prises.has(x.c),
      neuve: x.note !== undefined && neuve(x.note),
    });
  if (coups.length === 0 && samples.vise === null) invite(X, l, h);
  cadreDeChoix(X, w, r);
  const vises = futsVises();
  const [premier] = vises;
  if (premier !== undefined) forme(E, 1, premier * r + 1, l - 2, vises.length * r - 2, CLAIR, { r: 4, teinte });

  const s: Surface = { lignes: nb, haut: 0, bout: 0 };
  const ou = (x: number, y: number): Ici => ({ k: x / w, l: Math.min(Math.max(y / r, 0), nb - 1e-6), force: 0 });
  X.cible(0, 0, l, h, {
    nom: 'grille',
    nue: true,
    curseur: ecriture.choisit ? 'cell' : 'crosshair',
    suivre: (x, y, debut, numero, g) => (debut ? commencer(s, ou(x, y), numero, g) : suivre(ou(x, y), g)),
    lacher,
    droit: (g) => oterSous(s, ou(g.x, g.y), g.numero),
    ...depot((y) => Math.min(Math.max(Math.floor(y / r), 0), nb - 1)),
  });
}

/** Un coup : un rond large de sa force, plein ; il roule : un point par frappe. */
function unCoup(
  { E }: Contexte,
  x: Coup,
  cx: number,
  cy: number,
  large: number,
  { teinte, prise, neuve }: { teinte: Teinte | null; prise: boolean; neuve: boolean },
): void {
  const R = Math.max(1.6, Math.min(2.4 + (x.force / 127) * 5.4, large));
  if (x.genre === 'retire') return trait(E, arc(cx, cy, R), ETEINT, { gras: 0.7 });
  // Rien de ce que l'énergie ou un fill joue n'est écrit : en pointillé, sans cœur.
  const suppose = x.genre !== 'ecrit' || neuve;
  const n = prise ? BLANC : teinte === null ? FAIBLE : x.redit ? FOND + 1 : 7 + (8 * x.force) / 127;
  const t = prise || x.redit ? null : teinte;
  trait(E, arc(cx, cy, R), n, {
    teinte: t,
    gras: prise ? 1.3 : 1,
    tirets: suppose || (x.note?.chance ?? 100) < 100 || (x.note?.condition ?? 0) !== 0 ? [1.6, 1.8] : null,
  });
  if (x.coups > 1 && large > 3.6)
    for (let i = 0; i < x.coups; i++) {
      const e = Math.min(3.2, (2 * R - 3) / Math.max(x.coups - 1, 1));
      grain(E, cx + (i - (x.coups - 1) / 2) * e, cy, x.redit ? n : BLANC, 0.9, t);
    }
  else if (!suppose) grain(E, cx, cy, n, R * 0.45, t);
  if (x.note?.verrou === true && !x.redit) grain(E, cx, cy - R - 2, BLANC, 0.9);
}

// --- Un fichier de son ------------------------------------------------------------------------------------------------

/** Les fûts que prendra ce qu'on tient au-dessus : un par fichier, à partir de celui qu'on vise. */
export function futsVises(): readonly number[] {
  const { vise } = samples;
  if (vise === null) return [];
  return Array.from({ length: Math.min(vise.nombre, NOMBRES.futs - vise.fut) }, (_, i) => vise.fut + i);
}
/** Lâcher un fichier de son sur un fût le lui donne ; plusieurs vont aux suivants (../../modes/zones/futs/samples.svelte.ts). */
export const depot = (futDe: (y: number) => number) =>
  ({
    viser: (p: Point | null, combien: number) => samples.viser(p === null ? null : futDe(p.y), combien),
    deposer: (fichiers: readonly File[], p: Point) =>
      void samples.poser(
        futDe(p.y),
        fichiers.map((x) => ({
          nom: x.name,
          // Trop gros, il ne se lit même pas.
          lire: async () => {
            if (x.size > SON_OCTETS_MAX) throw new SampleRefuse('trop_gros');
            return new Uint8Array(await x.arrayBuffer());
          },
        })),
      ),
  }) as const;
