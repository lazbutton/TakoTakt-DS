// N'écouter qu'une colonne. Une piste a son réglage (tranche.solo) ; un fût n'en a pas : n'écouter que lui, c'est
// écouter seule la batterie et couper ses autres fûts, en une seule annulation. Ce qui était coupé avant se garde avec
// l'état de l'écran, pour revenir tel quel.
//
// Rien n'est cru sur parole : ce qu'on a gardé ne compte que si le projet y répond encore (la batterie écoutée seule,
// tous les autres fûts coupés). Un ⌘Z, un dock, un contrôleur ont pu passer par là.
import { NOMBRES } from '../../../gen/registre';
import { BATTERIE, valeurDe, type Adresse, type Json, type Operation, type Projet } from '../../../modele';

/** Les fûts qu'on écoute seuls, et ce qu'il faut rendre en les quittant : les fûts coupés, la batterie déjà seule. */
export interface FutsIsoles {
  readonly futs: readonly number[];
  readonly coupes: readonly number[];
  readonly seule: boolean;
}
export const AUCUN_FUT: FutsIsoles = { futs: [], coupes: [], seule: false };

const SOLO: Adresse = { tranche: BATTERIE, rang: 0, id: 'tranche.solo' };
const muet = (rang: number): Adresse => ({ tranche: BATTERIE, rang, id: 'fut_jeu.muet' });
const TOUS = Array.from({ length: NOMBRES.futs }, (_, f) => f);

/** Relit ce que l'écran a gardé : cela vient d'un fichier, donc de n'importe où. */
export function lireIsoles(v: Json | undefined): FutsIsoles {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return AUCUN_FUT;
  const o = v as Readonly<Record<string, Json>>;
  const futs = (x: Json | undefined): number[] => (Array.isArray(x) ? TOUS.filter((f) => x.includes(f)) : []);
  return { futs: futs(o['futs']), coupes: futs(o['coupes']), seule: o['seule'] === true };
}
export const ecrireIsoles = (i: FutsIsoles): Json => ({ futs: [...i.futs], coupes: [...i.coupes], seule: i.seule });

/** Ce qui est encore vrai de ce qu'on a gardé. */
export function isolesDe(p: Projet, garde: FutsIsoles): FutsIsoles {
  const tient =
    garde.futs.length > 0 &&
    valeurDe(p, SOLO) !== 0 &&
    TOUS.every((f) => garde.futs.includes(f) || valeurDe(p, muet(f)) !== 0);
  return tient ? garde : AUCUN_FUT;
}

export interface Isolement {
  readonly operation: Operation;
  readonly garde: FutsIsoles;
}
const regler = (adresse: Adresse, oui: boolean): Operation => ({ op: 'regler', adresse, valeur: oui ? 1 : 0 });

/** Rend la batterie comme elle était avant. */
export function rendreLesFuts(avant: FutsIsoles): Isolement {
  return {
    operation: {
      op: 'ensemble',
      nom: 'isoler',
      operations: [regler(SOLO, avant.seule), ...TOUS.map((f) => regler(muet(f), avant.coupes.includes(f)))],
    },
    garde: AUCUN_FUT,
  };
}

/** Le casque d'un fût : il s'ajoute à ceux qu'on écoute seuls, comme une piste ; s'il y est, il en sort. */
export function isolerLeFut(p: Projet, avant: FutsIsoles, fut: number): Isolement {
  const ici = isolesDe(p, avant);
  const futs = ici.futs.includes(fut) ? ici.futs.filter((f) => f !== fut) : [...ici.futs, fut];
  if (futs.length === 0) return rendreLesFuts(ici);
  const garde =
    ici.futs.length > 0
      ? { ...ici, futs }
      : { futs, coupes: TOUS.filter((f) => valeurDe(p, muet(f)) !== 0), seule: valeurDe(p, SOLO) !== 0 };
  return {
    operation: {
      op: 'ensemble',
      nom: 'isoler',
      operations: [regler(SOLO, true), ...TOUS.map((f) => regler(muet(f), !futs.includes(f)))],
    },
    garde,
  };
}
