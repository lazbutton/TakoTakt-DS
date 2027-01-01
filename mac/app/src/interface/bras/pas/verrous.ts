// Tenir un pas, et tourner le dessin : le réglage n'est qu'à lui. Ce qu'on tourne est le dernier réglage choisi dans SOUND,
// ou la coupure du filtre ; on le lit et on le montre sur un morceau où le son de la piste porte déjà les verrous de ce pas.
//
//   glisser le dessin      verrouille ce réglage dans ce pas ; un pas vide se pose du même geste
//   le toucher             sur une autre molette : c'est elle qu'on tourne ; sur la sienne : le pas la rend, elle suit de
//                          nouveau le son de la piste
import { reglage } from '../../../gen/registre';
import {
  appliquer,
  ecrireCible,
  joueUneMachine,
  lireCible,
  valeurDe,
  type Adresse,
  type Operation,
  type Projet,
  futDuRang,
  pasDuRang,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { bras } from '../etat.svelte';
import type { DessinDuHaut } from '../page';
import { sound } from '../sound/etat.svelte';
import { casesDe, sousLeDessin } from '../sound/groupes';
import { enHaut } from '../sound/haut';
import { dessinDe, montrer, type Montre } from '../sound/montre';
import { epure } from '../sound/epure';
import type { Suite } from './doigt';
import { mener, type Meneur } from './mener';

/** Les verrous d'un pas : la cible, sa valeur. Pour un kit, « pas » est le rang d'une frappe (rangDeFrappe). */
export function verrousDe(p: Projet, tranche: number, pas: number): Readonly<Record<string, number>> {
  const piste = p.pistes[tranche];
  if (piste === undefined) return {};
  const x = piste.futs.length > 0 ? piste.futs[futDuRang(pas)]?.frappes[pasDuRang(pas)] : piste.pas[pas];
  return (x?.verrous ?? {}) as Readonly<Record<string, number>>;
}

let faits: { readonly de: Projet; readonly cle: string; readonly vers: Projet } | null = null;
/** Le morceau où le son de cette piste est celui que ce pas entend. */
export function entendu(p: Projet, tranche: number, pas: number): Projet {
  const cle = `${tranche} ${pas}`;
  if (faits?.de === p && faits.cle === cle) return faits.vers;
  const operations = Object.entries(verrousDe(p, tranche, pas)).map(([cible, valeur]): Operation => {
    const { id, rang } = lireCible(cible);
    return { op: 'regler', adresse: { tranche, rang, id: id as Adresse['id'] }, valeur };
  });
  let vers = p;
  try {
    if (operations.length > 0) vers = appliquer(p, { op: 'ensemble', nom: 'verrous', operations }).projet;
  } catch {
    // Un verrou qui ne vise plus rien (un effet venu d'une autre version) : le son de la piste, tel quel.
  }
  faits = { de: p, cle, vers };
  return vers;
}
const cibleDe = (a: Adresse): string => ecrireCible(a.id, a.rang);
const verrouillable = (m: Montre): boolean => reglage(m.adresse.id).seVerrouille;

/** Le réglage que tourne le dessin quand on tient ce pas. */
export function leReglage(p: Projet, tranche: number, pas: number, id: string | null = bras.duSon): Montre {
  const q = entendu(p, tranche, pas);
  const m = casesDe(q, { ...sound.lieu, tranche }).find((c) => c?.id === id) ?? null;
  if (m !== null && !m.vain && verrouillable(m)) return m;
  // Une machine n'entend que les molettes : la première, à la place de la coupure.
  const molette = joueUneMachine(q, tranche)
    ? casesDe(q, { ...sound.lieu, tranche, groupe: 'main', page: 0 })[0]
    : null;
  if (molette) return molette;
  const coupure = { tranche, rang: 0, id: 'filtre1.coupure' } as const;
  // La case de FILTER sait déjà écrire ses hertz.
  const cases = casesDe(q, { ...sound.lieu, tranche, groupe: 'filtre', page: 0 });
  const d = dessinDe(q, coupure);
  return (
    cases.find((c) => c?.adresse.id === coupure.id) ??
    montrer(q, coupure, { dessin: { ...d, dessin: epure(d.page.ecran) } })
  );
}

/** Ce qu'une case écrirait au son, écrit dans ce pas. Revenu d'où il était parti, un réglage qui n'y était pas s'en va. */
export function enVerrous(o: Operation, tranche: number, pas: number, avant: Projet): Operation[] {
  if (o.op === 'ensemble') return o.operations.flatMap((x) => enVerrous(x, tranche, pas, avant));
  if (o.op !== 'regler' || !reglage(o.adresse.id).seVerrouille) return [];
  const cible = cibleDe(o.adresse);
  const deja = cible in verrousDe(avant, tranche, pas);
  const valeur = o.valeur ?? reglage(o.adresse.id).defaut;
  const rendu = !deja && valeur === valeurDe(avant, o.adresse);
  return [{ op: 'verrouiller', tranche, pas, cible, valeur: rendu ? null : valeur }];
}
/** Pose ce pas s'il est vide, sans rien changer à ce qu'il porte. */
export function lePoser(p: Projet, tranche: number, pas: number): Operation[] {
  const a = { tranche, rang: pas, id: 'pas.actif' } as const;
  return valeurDe(p, a) === 0 ? [{ op: 'regler', adresse: a, valeur: 1 }] : [];
}

/** Le dessin du haut quand on tient ce pas. */
export function dessinTenu(tranche: number, pas: number): DessinDuHaut {
  const p = atelier.projet;
  const q = entendu(p, tranche, pas);
  const page = enHaut(leReglage(p, tranche, pas).dessin);
  const { noms, dits } = page;
  return {
    ...page,
    cle: `${page.cle} pas ${pas}`,
    etat: (_, d) => page.etat(q, d),
    ...(noms === undefined ? {} : { noms: () => noms(q) }),
    ...(dits === undefined ? {} : { dits: () => dits(q) }),
  };
}
/** Le doigt sur ce dessin : il reste à ce pas jusqu'à ce qu'il se lève, même si l'autre doigt l'a lâché. */
export function suiteTenue(tranche: number, pas: number): Suite {
  const avant = atelier.projet;
  const id = leReglage(avant, tranche, pas).id;
  const meneur: Meneur = {
    lire: (x) => leReglage(atelier.projet, tranche, pas, x),
    ecrire(o, _, numero) {
      const operations = [...lePoser(atelier.projet, tranche, pas), ...enVerrous(o, tranche, pas, avant)];
      if (operations.length > 0) atelier.faire({ op: 'ensemble', nom: 'verrouiller', operations }, numero);
    },
  };
  return {
    glisser: (traversees, numero) => mener(meneur, numero, id, traversees),
    toucher(molette) {
      const p = atelier.projet;
      const m = leReglage(p, tranche, pas, id);
      const q = entendu(p, tranche, pas);
      const autre = sousLeDessin(casesDe(q, { ...sound.lieu, tranche }), m.dessin, molette);
      if (autre !== null && autre.id !== m.id) {
        if (!autre.vain && verrouillable(autre)) bras.duSon = autre.id;
        return;
      }
      const cible = cibleDe(m.adresse);
      if (cible in verrousDe(p, tranche, pas)) atelier.faire({ op: 'verrouiller', tranche, pas, cible, valeur: null });
    },
  };
}
