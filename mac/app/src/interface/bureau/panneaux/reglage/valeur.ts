// Ce qu'un réglage dit autour de son nombre (S807) : son unité, les deux bouts de sa course, où il se repose, et ce qu'il
// vaut en musique. Des lois, sans écran. « dit » (../../../bras/sound/montre.ts) ne bouge pas : il se relit comme un nombre.
//
// L'unité n'est celle du registre que si ce qu'on lit est la valeur du registre (estDuRegistre, ../../taper.ts) : une dose de
// MIX ou une macro se lisent autrement, et n'en ont pas, sauf si leur groupe la dit (« unite », groupe.ts).
import { ecrire, reglage, type Reglage } from '../../../../gen/registre';
import { appliquer, auMorceau, avecLesMacros, valeurDe, type Operation, type Projet } from '../../../../modele';
import { noteDeHz } from '../../../../modele/futs/huit';
import { dire, placeDuReglage } from '../../../bras/sound/montre';
import { DIVISIONS } from '../../../bras/sound/mouvement';
import { CYCLES } from '../../../ecrans/modulation/lois';
import { intervalle, UNITES } from '../../../textes/compose-valeurs';
import { enNombre, estDuRegistre, lesBouts } from '../../taper';
import { remise, type Groupe, type Montre } from './groupe';

/** Ce qu'il vaut en musique : des façons de le dire, de la plus claire à la plus courte ; « presque » : à peu près. */
export interface EnMusique {
  readonly dits: readonly string[];
  readonly presque: boolean;
}
export interface Valeur {
  /** Ce qui s'écrit en grand : « dit », sans la lettre que son unité dit déjà. */
  readonly nombre: string;
  /** '' : il n'en a pas. */
  readonly unite: string;
  readonly bornes: readonly [bas: string, haut: string];
  /** Où il se repose, de 0 à 1. */
  readonly repos: number;
  readonly musique: EnMusique | null;
}

// --- L'unité ----------------------------------------------------------------------------------------------------------

/** L'unité de cette valeur du registre, comme elle s'écrit ; '' : elle n'en a pas, ou son nombre est un mot. */
export function uniteDe(r: Reglage, v: number): string {
  // Entre deux voyelles, le registre range le dosage à la place de l'unité. Une molette d'un son va de 0 à 100, et c'est
  // tout : la maquette n'y écrit rien (mac/maquettes/compose/11-une-molette.png).
  if (r.genre === 'choix' || r.ecriture === 'etapes' || r.id === 'macro.valeur') return '';
  return UNITES[ecrire(r, v).unite] ?? '';
}
/** Le nombre et son unité : « 1.3K » et « KHZ » feraient deux fois la même chose. */
export function enDeux(r: Reglage, v: number): readonly [nombre: string, unite: string] {
  const unite = uniteDe(r, v);
  const dit = dire(r, v);
  return [unite === 'KHZ' || unite === 'S' ? dit.replace(/[KS]$/, '') : dit, unite];
}

// --- Ce qu'il vaut en musique -------------------------------------------------------------------------------------------

/** Plus loin que cela d'une division, le dire tromperait : de l'une à la suivante, il y a un quart à un tiers. */
const AUTOUR = 0.12;
/** À moins que cela, c'est elle. */
const JUSTE = 0.005;
/** Plus bas, ce n'est plus une note : un battement, qui se compte en divisions. */
const GRAVE = 16;
const NOMS = reglage('lfo1.division').choix;

/** La division d'un temps au tempo du morceau ; null : aucune n'en est assez proche. */
export function divisionDe(ms: number, tempo: number): EnMusique | null {
  if (!(ms > 0) || !(tempo > 0)) return null;
  const noires = (ms * tempo) / 60_000;
  let [mieux, ecart] = [-1, Infinity];
  for (const k of DIVISIONS) {
    const d = Math.abs((CYCLES[k] ?? Infinity) / noires - 1);
    if (d < ecart) [mieux, ecart] = [k, d];
  }
  const nom = NOMS[mieux];
  return nom === undefined || ecart > AUTOUR ? null : { dits: [nom.toUpperCase()], presque: ecart > JUSTE };
}
/** La note d'une fréquence ; une fréquence trop lente pour en être une, la division de son tour. */
export function noteOuDivision(hz: number, tempo: number): EnMusique | null {
  if (hz < GRAVE) return hz > 0 ? divisionDe(1000 / hz, tempo) : null;
  const n = noteDeHz(hz);
  return n > 127 ? null : { dits: [ecrire(reglage('fut.note'), n).texte], presque: false };
}
export function demiTons(n: number): EnMusique | null {
  const dits = Math.abs(n - Math.round(n)) < 0.05 ? intervalle(Math.round(n)) : [];
  return dits.length === 0 ? null : { dits, presque: false };
}
export function enMusique(r: Reglage, v: number, tempo: number): EnMusique | null {
  if (uniteDe(r, v) === '') return null;
  if (r.unite === 'Hz') return noteOuDivision(v, tempo);
  if (r.unite === 'ms') return divisionDe(v, tempo);
  return r.unite === 'st' ? demiTons(v) : null;
}

// --- Un réglage montré --------------------------------------------------------------------------------------------------

/** Ce que cette opération écrit à cette adresse ; undefined : elle n'y écrit rien. */
function ecritLa(o: Operation, m: Montre): number | undefined {
  if (o.op === 'ensemble') return o.operations.map((x) => ecritLa(x, m)).findLast((v) => v !== undefined);
  const a = m.adresse;
  if (o.op !== 'regler' || o.adresse.id !== a.id || o.adresse.rang !== a.rang || o.adresse.tranche !== a.tranche)
    return undefined;
  return o.valeur ?? reglage(a.id).defaut;
}
function reposDe(g: Groupe, m: Montre, lire: (p: Projet) => Montre | null, duRegistre: boolean): number {
  const o = remise(g, m.projet, m);
  if (o === null) return m.place;
  const v = duRegistre ? ecritLa(o, m) : undefined;
  if (v !== undefined) return placeDuReglage(reglage(m.adresse.id), v);
  return lire(appliquer(m.projet, avecLesMacros(m.projet, o)).projet)?.place ?? m.place;
}

type Autour = Pick<Valeur, 'bornes' | 'repos'>;
/** Ce qui se cherche en essayant le réglage à ses deux bouts ne se cherche qu'une fois par morceau. */
const cherches = new WeakMap<Projet, Map<string, Autour>>();
function autourDe(g: Groupe, m: Montre, duRegistre: boolean): Autour {
  const lire = (p: Projet): Montre | null => g.lire(p).find((x) => x?.id === m.id) ?? null;
  const chercher = (): Autour => ({
    bornes: lesBouts(m.projet, m, lire, !duRegistre),
    repos: reposDe(g, m, lire, duRegistre),
  });
  if (duRegistre) return chercher();
  const l = cherches.get(m.projet) ?? new Map<string, Autour>();
  cherches.set(m.projet, l);
  const cle = `${m.adresse.tranche} ${m.id} ${m.nom}`;
  const la = l.get(cle) ?? chercher();
  l.set(cle, la);
  return la;
}

/** Ce texte dit-il cette valeur du registre, à son arrondi près ? « fois » : mille, quand il compte en secondes ce que le
 * registre compte en millisecondes. */
function ditBien(dit: string, v: number, fois: number): boolean {
  const lu = enNombre(dit);
  if (lu === null) return false;
  const decimales = /\.(\d+)/.exec(dit)?.[1]?.length ?? 0;
  const arrondi = 0.5 * 10 ** -decimales * (/[KS]$/i.test(dit) ? 1000 : 1) * fois;
  return Math.abs(lu * fois - v) <= arrondi * 1.001;
}
/** Le dessin d'un effet arrondit à sa façon, compte parfois en secondes, parfois de 0 à 100. Son nombre est la valeur du
 * registre s'il la dit ici et aux deux bouts de sa course : sinon l'unité viendrait et partirait pendant qu'on tourne. */
function unDessinEnDeux(r: Reglage, v: number, dit: string, [bas, haut]: Valeur['bornes']): readonly [string, string] {
  const fois = [1, 1000].find((k) => ditBien(dit, v, k) && ditBien(bas, r.min, k) && ditBien(haut, r.max, k));
  if (fois === undefined || r.ecriture === 'etapes') return [dit, ''];
  const milliers = fois === 1000 || /[KS]$/i.test(dit);
  const unite = milliers ? ({ ms: 's', Hz: 'kHz' }[r.unite] ?? '') : r.unite;
  return unite === '' ? [dit, ''] : [dit.replace(/[KS]$/i, ''), UNITES[unite] ?? ''];
}

/** Ce que ce réglage dit de plus ; null : un choix, ou ce qui ne ferait rien, n'a que son mot. */
export function valeurMontree(g: Groupe, m: Montre & { readonly unite?: string }): Valeur | null {
  if (m.choix !== null || m.vain) return null;
  const r = reglage(m.adresse.id);
  const v = valeurDe(m.projet, m.adresse);
  const duRegistre = m.unite === undefined && r.portee !== 'effet' && estDuRegistre(m);
  const autour = autourDe(g, m, duRegistre);
  if (m.unite !== undefined) {
    const musique = m.unite === 'st' ? demiTons(Number(m.dit)) : null;
    return { ...autour, nombre: m.dit, unite: UNITES[m.unite] ?? '', musique };
  }
  // Une dose de MIX, la vitesse d'un LFO rapide : ce qu'on lit n'est pas ce qui s'écrit.
  const [nombre, unite] = duRegistre
    ? enDeux(r, v)
    : r.portee === 'effet'
      ? unDessinEnDeux(r, v, m.dit, autour.bornes)
      : [m.dit, ''];
  const sien = duRegistre || unite !== '';
  return { ...autour, nombre, unite, musique: sien ? enMusique(r, v, valeurDe(m.projet, auMorceau('morceau.tempo'))) : null }; // prettier-ignore
}
