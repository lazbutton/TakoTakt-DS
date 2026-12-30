// Un son découpé (CHOP, S725) dans SOUND : la tranche qu'on a choisie de chaque bras, et ce que ses gestes écrivent. Les lois
// sont dans ../fichiers/decoupe.ts ; ici, ce qui les lie au morceau. Toucher une tranche, sur le ruban ou sur ses pads, la choisit.
import { reglage } from '../../../gen/registre';
import {
  PAS_PAR_VARIATION,
  PAS_VIDE,
  sampleDeLaPiste,
  valeurDe,
  valeurParmi,
  type Operation,
  type Projet,
} from '../../../modele';
import { versCela, type Motif } from '../../ecrans/pas/motifs';
import { atelier } from '../../etat/atelier.svelte';
import {
  ajouter,
  aParts,
  auxCoups,
  COURTE,
  finDe,
  lireDecoupe,
  melanger,
  oter,
  poser,
  prochainesParts,
  recouper,
  TRANCHES_MAX,
  type Cadre,
  type Decoupe,
  type Recoupe,
} from '../fichiers/decoupe';
import { lireOrigine } from '../fichiers/loi';
import { jouee } from '../pas/jouee';
import { ensemble } from './montre';
import { PAS_A_L_ECRAN } from '../../etendue';

/** Ce que joue ce bras, s'il est découpé. */
export const laDecoupe = (p: Projet, tranche: number): Decoupe | null => lireDecoupe(sampleDeLaPiste(p, tranche));

class Choisie {
  private l = $state.raw<Readonly<Record<number, number>>>({});
  ici(tranche: number): number {
    return this.l[tranche] ?? 0;
  }
  de(tranche: number, d: Decoupe): number {
    return Math.min(this.ici(tranche), d.coupes.length - 1);
  }
  prendre(tranche: number, i: number): void {
    if (this.ici(tranche) !== i) this.l = { ...this.l, [tranche]: Math.max(i, 0) };
  }
}
export const choisie = new Choisie();

const tempoDe = (p: Projet): number => valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' });
export const leCadre = (p: Projet, tranche: number): Cadre => ({
  tempo: tempoDe(p),
  n: valeurParmi(p.pistes[tranche]?.motif ?? {}, reglage('motif.longueur')),
});
/** Le son recoupé et ses pas, d'une seule opération ; null : rien ne change. */
export function enDecoupe(p: Projet, tranche: number, { d, pas }: Recoupe): Operation | null {
  const piste = p.pistes[tranche];
  const s = sampleDeLaPiste(p, tranche);
  if (piste === undefined || s === undefined) return null;
  const memes = lireDecoupe(s)?.coupes.join() === d.coupes.join();
  const lesPas = versCela(tranche, piste.pas, pas);
  return ensemble([
    ...(memes ? [] : [{ op: 'poser_son', tranche, son: { ...piste.son, sample: recouper(s, d) } } as const]),
    ...(lesPas === null ? [] : [lesPas]),
  ]);
}
/** Ces pas autant de fois qu'il en tient : chaque variation rejoue le son. */
export const partout = (pas: Motif): Motif =>
  Array.from({ length: PAS_A_L_ECRAN }, (_, k) => pas[k % pas.length] ?? PAS_VIDE);

// --- Ses gestes -----------------------------------------------------------------------------------------------

export const GESTES = ['ajouter', 'oter', 'parts', 'coups', 'melanger'] as const;
export type Geste = (typeof GESTES)[number];
/** Ce que ferait ce geste, et la tranche où l'on serait ensuite ; null : rien. */
export function leGeste(p: Projet, tranche: number, g: Geste): { readonly o: Operation; readonly i: number } | null {
  const d = laDecoupe(p, tranche);
  const pas = p.pistes[tranche]?.pas;
  if (d === null || pas === undefined) return null;
  const [i, c] = [choisie.de(tranche, d), leCadre(p, tranche)];
  // Sur combien de pas il se rejoue : son origine le dit, quoi qu'on ait fait de la longueur du motif.
  const temps = lireOrigine(p.pistes[tranche]?.son.origine ?? '')?.lecture?.temps;
  const n = temps === undefined ? c.n : Math.min(Math.max(Math.round(4 * temps), 1), PAS_A_L_ECRAN);
  const refait = (coupes: readonly number[]): Recoupe => {
    const neuf = { ...d, coupes };
    return { d: neuf, pas: partout(poser(neuf, n, c.tempo)) };
  };
  const faire = (r: Recoupe | null, vers: number): ReturnType<typeof leGeste> => {
    const o = r === null ? null : enDecoupe(p, tranche, r);
    return o === null ? null : { o, i: vers };
  };
  switch (g) {
    case 'ajouter':
      return faire(ajouter(d, pas, i, c), i + 1);
    case 'oter':
      return faire(oter(d, pas, i, c), i - 1);
    case 'parts':
      return faire(refait(aParts(d.trames, prochainesParts(d))), 0);
    case 'coups':
      // Un long son qui se déplie encore n'a pas de coups à montrer.
      return d.x.length === 0 ? null : faire(refait(auxCoups(d, n, c.tempo)), 0);
    case 'melanger':
      return faire({ d, pas: melanger(d, pas, c, PAS_PAR_VARIATION * jouee(tranche)) }, i);
  }
}
/** Le montre-t-on ? Sans rien calculer : l'écran le demande à chaque image. */
export function sePeut(p: Projet, tranche: number, g: Geste): boolean {
  const d = laDecoupe(p, tranche);
  if (d === null) return false;
  const [i, n] = [choisie.de(tranche, d), d.coupes.length];
  if (g === 'ajouter') return n < TRANCHES_MAX && finDe(d, i) - (d.coupes[i] ?? 0) >= 2 * COURTE;
  return g === 'oter' ? i > 0 : g === 'melanger' ? n > 1 : true;
}
export function faireLeGeste(tranche: number, g: Geste): void {
  const r = leGeste(atelier.projet, tranche, g);
  if (r === null) return;
  atelier.faire(r.o);
  choisie.prendre(tranche, r.i);
}
