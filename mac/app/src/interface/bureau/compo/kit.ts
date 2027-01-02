// La grille d'un kit : huit fûts, un rond par frappe (futs/frappe.ts). `grille` de la maquette (outils/maquettes_bureau/
// source/compo.js). Ce que fait la souris : souris.ts. Devant elle, les têtes (futs/tetes.ts) ; au-dessus, les temps
// (futs/regle.ts) ; les zones : zones-kit.ts.
//
// Elle montre ce qu'on entend (jeu.svelte.ts). En pointillé, ce que l'énergie ou un fill ajoute, et qui n'est pas écrit ;
// éteint, ce qu'ils font taire. Cliquer un coup en pointillé l'écrit. Un fût plus court que la phrase recommence : ses
// redites se montrent en retrait, et les cliquer touche le pas qu'elles redisent.
import { NOMBRES } from '../../../gen/registre';
import { type FrappeJouee } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { samples } from '../../modes/zones/futs/samples.svelte';
import type { Contexte } from '../page';
import { CLAIR, forme, semis, trait } from '../traits';
import { ecriture } from './etat.svelte';
import { depot, entendus, futsVises } from './futs/commun';
import { dessinerUnCoup } from './futs/frappe';
import { temps } from './futs/regle';
import { cadreDeChoix, finDeLaPhrase, invite, neuves, teinteDuBras, tete, tue } from './grille';
import { jeu } from './jeu.svelte';
import { lue, notes, type Note, type Vue, caseDe, pasDe } from './loi';
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from './souris';

export { depot, futsVises, nomDuFut } from './futs/commun';
export { lesFuts } from './futs/tetes';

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
/** Ce que joue le kit dans ce qu'on montre ; le fil du son le lit aussi (../compose/fil/). */
export function lesCoups(v: Vue): readonly Coup[] {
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
  const p = atelier.essai ?? atelier.projet;
  const piste = p.pistes[v.tranche];

  // Les lignes sont aux temps que numérote la règle : plus claires au début d'une mesure.
  const debuts = temps(v, p);
  for (const t of debuts) trait(E, [[t.k * w, 0], [t.k * w, h]], t.temps === 1 ? 4 : 2, { gras: 0.6 }); // prettier-ignore
  trait(E, [[v.n * w, 0], [v.n * w, h]], 4, { gras: 0.6 }); // prettier-ignore
  const surUnTemps = new Set(debuts.map((t) => t.k));
  const coups = lesCoups(v);
  const pleines = new Set(coups.map((x) => caseDe(x.f, x.k)));
  const fond: Record<'temps' | 'pas' | 'redits', [number, number][]> = { temps: [], pas: [], redits: [] };
  for (let f = 0; f < nb; f++)
    for (let k = 0; k < v.n; k += v.n > 32 ? 2 : 1) {
      if (pleines.has(caseDe(f, k))) continue;
      const redit = pasDe(lue(v, f, k)) !== k;
      fond[redit ? 'redits' : surUnTemps.has(k) ? 'temps' : 'pas'].push([(k + 0.5) * w, (f + 0.5) * r]);
    }
  semis(E, fond.redits, 1.4);
  semis(E, fond.pas, 2.6);
  semis(E, fond.temps, 4);
  const ici = tete(X, v);
  if (ici !== null && ici < v.n) trait(E, [[ici * w, 0], [ici * w, h]], CLAIR, { gras: 0.7 }); // prettier-ignore

  const prises = new Set(ecriture.sel);
  const neuve = neuves(v);
  const teinte = teinteDuBras(v.tranche);
  const oui = entendus(piste);
  // Chaque fût a sa fin, où il se redit.
  for (const [f, lus] of v.longueurs.entries()) finDeLaPhrase(X, v, w, f * r + 1, (f + 1) * r - 1, lus, teinte);
  for (const x of coups) {
    const { note } = x;
    const dit = {
      force: x.force,
      coups: x.coups,
      hasard: (note?.chance ?? 100) < 100 || (note?.condition ?? 0) !== 0,
      propose: x.genre !== 'ecrit' || (note !== undefined && neuve(note)),
    };
    dessinerUnCoup(X, dit, (x.k + 0.5) * w, (x.f + 0.5) * r, w, r, {
      teinte: oui[x.f] === true && !(note !== undefined && tue(X, v, note)) ? teinte : null,
      prise: !x.redit && prises.has(x.c),
      redit: x.redit,
      retire: x.genre === 'retire',
      verrou: note?.verrou === true,
    });
  }
  if (coups.length === 0 && samples.vise === null) invite(X, l, h);
  cadreDeChoix(X, w, r);
  const vises = futsVises();
  const [premier] = vises;
  if (premier !== undefined) forme(E, 1, premier * r + 1, l - 2, vises.length * r - 2, CLAIR, { r: 4, teinte });

  const s: Surface = { v, lignes: nb, haut: 0, bout: 0 };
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
