// Prendre un son pour un fût, ou un kit en gardant des fûts ; retrouver d'où vient le son de chacun ; le varier. Des
// opérations de modele/operations.ts : chacune s'annule d'un coup.
import { FUTS, NOMS_MODELES, reglage, reglageNomme } from '../../gen/registre';
import { entreeDuModele } from '../kit';
import { chargerSon, type Operation } from '../operations';
import { valeurParmi, VIDE, type Echantillon, type Projet, type Reglages, type SonDuFut } from '../projet';
import type { FichierSon } from '../sons';
import { varierDesReglages } from '../varier';
import { telQuel } from '../varier.commun';
import { ecartSurLaCarte, sonsDuFut, type SonDeFut } from './carte';
import { estLaColle, placeAuBout } from './effets';
import { joueUnSample } from './huit';

/** Ce qui est au morceau et non au son d'un fût : le jeu, la note, le groupe, le pano, les envois. */
const AU_MORCEAU = new Set(['fut.note', 'fut.groupe', 'fut_couleur.pano', 'fut_couleur.echo', 'fut_couleur.reverbe']);
const estAuMorceau = (id: string): boolean => AU_MORCEAU.has(id) || id.startsWith('fut_jeu.');
const estUneMolette = (id: string): boolean => id.startsWith('fut_huit.');
const garder = (r: Reglages, oui: (id: string) => boolean): Reglages =>
  Object.fromEntries(Object.entries(r).filter(([id]) => oui(id)));

/** Les réglages du fût qui prend ce son. Ce qui est au morceau reste ; ses huit molettes reviennent au repos, sauf si on
 * les garde (glisser sur la carte). */
export function reglagesPris(avant: Reglages, son: Reglages, garderLesHuit = false): Reglages {
  return {
    ...garder(son, (id) => !estAuMorceau(id) && !estUneMolette(id)),
    ...garder(avant, (id) => estAuMorceau(id) || (garderLesHuit && estUneMolette(id))),
  };
}

const marque = ({ nom, sorte, de, x, y }: SonDuFut): SonDuFut => ({
  nom,
  sorte,
  de,
  ...(x === undefined || y === undefined ? {} : { x, y }),
});

/** Ce fût prend ce son, et lui seul. */
export const prendreUnFut = (
  p: Projet,
  tranche: number,
  f: number,
  son: SonDuFut & { readonly reglages: Reglages; readonly echantillon?: Echantillon },
  { garderLesHuit = false } = {},
): Operation => ({
  op: 'poser_fut',
  tranche,
  fut: f,
  reglages: reglagesPris(p.pistes[tranche]?.futs[f]?.reglages ?? VIDE, son.reglages, garderLesHuit),
  son: marque(son),
  ...(son.echantillon === undefined ? {} : { echantillon: son.echantillon }),
});

// --- D'où il vient ------------------------------------------------------------------------------------------

/** Son niveau ne fait pas son nom : le baisser n'en fait pas un autre son. */
const NIVEAUX = ['fut_couleur.volume', 'fut.ds_volume'] as const;
const memeNiveau = (a: Reglages, b: Reglages): boolean =>
  NIVEAUX.every((id) => valeurParmi(a, reglage(id)) === valeurParmi(b, reglage(id)));
/** Ce qui fait le son d'un fût, écrit toujours pareil. */
const signature = (r: Reglages): string =>
  JSON.stringify(
    Object.entries(r)
      .filter(
        ([id, v]) =>
          !estAuMorceau(id) && !estUneMolette(id) && !NIVEAUX.some((n) => n === id) && v !== reglageNomme(id)?.defaut,
      )
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
const signatures = new Map<number, readonly { readonly cle: string; readonly son: SonDeFut }[]>();
function usineDe(f: number, cle: string): readonly SonDeFut[] {
  let l = signatures.get(f);
  if (l === undefined) signatures.set(f, (l = sonsDuFut(f).map((son) => ({ cle: signature(son.reglages), son }))));
  return l.flatMap((x) => (x.cle === cle ? [x.son] : []));
}

/** Le nom du son d'un fût et d'où il vient, avec sa place sur la carte : ce que dit le morceau, sinon ce que disent ses
 * réglages, sinon son modèle (sans place). Quand deux kits ont le même, celui de la piste. */
export function sonDuFut(p: Projet, tranche: number, f: number): SonDuFut {
  const piste = p.pistes[tranche];
  const fut = piste?.futs[f];
  if (fut?.son !== undefined) return fut.son;
  const r = fut?.reglages ?? VIDE;
  // Un kit gardé, repris en entier, ne nomme pas ses fûts : un sample porte son nom à lui.
  if (fut?.echantillon !== undefined && joueUnSample(r)) return { nom: fut.echantillon.nom, sorte: 'sample', de: '' };
  const l = usineDe(f, signature(r));
  const un = l.find((s) => s.de === piste?.son.nom) ?? l.find((s) => memeNiveau(s.reglages, r)) ?? l[0];
  if (un !== undefined) return marque(un);
  const m = valeurParmi(r, reglage('fut.modele'));
  return { nom: NOMS_MODELES[FUTS[f]?.[0] ?? '']?.[m] ?? '', sorte: 'modele', de: '' };
}

/** Sa place sur la carte. Un son d'usine est où elle le met aujourd'hui : elle se refait quand il en vient d'autres, et le
 * morceau garde la place qu'il avait. Tout autre, la sienne, sinon celle du son d'usine de son modèle. */
export function placeDuFut(p: Projet, tranche: number, f: number): { readonly x: number; readonly y: number } {
  const { x, y, nom, sorte, de } = sonDuFut(p, tranche, f);
  const usine = sonsDuFut(f).find((s) => s.nom === nom && s.sorte === sorte && s.de === de);
  if (usine !== undefined) return { x: usine.x, y: usine.y };
  if (x !== undefined && y !== undefined) return { x, y };
  return sonsDuFut(f).find((s) => s.nom === nom) ?? { x: 0.5, y: 0.5 };
}

/** Les fûts qui ne viennent pas du kit chargé : pris ailleurs, mêlés, à soi. « Béton + 1 ». */
export const futsDAilleurs = (p: Projet, tranche: number): readonly number[] => {
  const piste = p.pistes[tranche];
  return (piste?.futs ?? []).flatMap((fut, f) =>
    fut.son !== undefined && !(fut.son.sorte === 'kit' && fut.son.de === piste?.son.nom) ? [f] : [],
  );
};

/** Le son d'à côté sur la carte, de gauche à droite : ce que font ‹ et ›. On fait le tour. */
export function sonVoisin(
  p: Projet,
  tranche: number,
  f: number,
  sens: 1 | -1,
  miens: readonly SonDeFut[] = [],
): SonDeFut {
  const l = [...sonsDuFut(f), ...miens].sort((a, b) => a.x - b.x || a.y - b.y);
  const ici = placeDuFut(p, tranche, f);
  const i = l.reduce((m, s, k) => (ecartSurLaCarte(s, ici) < ecartSurLaCarte(l[m] ?? s, ici) ? k : m), 0);
  const la = l[(i + sens + l.length) % l.length];
  if (la === undefined) throw new RangeError(`aucun son pour le fût ${f}`);
  return la;
}

// --- Un kit --------------------------------------------------------------------------------------------------

/** La piste prend ce kit. Les fûts épinglés gardent leur son tel qu'il est, molettes comprises ; la colle reste aussi, que
 * les effets du nouveau kit effaceraient. */
export function prendreUnKit(
  p: Projet,
  tranche: number,
  id: string,
  kit: FichierSon,
  epingles: readonly number[] = [],
): Operation {
  const piste = p.pistes[tranche];
  const futs = kit.futs?.map((r, f) => (epingles.includes(f) ? (piste?.futs[f]?.reglages ?? r) : r)) ?? null;
  const echantillons = kit.echantillons?.map((e, f) => (epingles.includes(f) ? null : e));
  const charger = chargerSon(p, tranche, id, { ...kit, futs, ...(echantillons === undefined ? {} : { echantillons }) });
  const operations = charger.operations.map((o): Operation =>
    o.op === 'poser_son' && epingles.length > 0
      ? { ...o, sons: futs?.map((_, f) => (epingles.includes(f) ? sonDuFut(p, tranche, f) : null)) ?? [] }
      : o,
  );
  const colle = piste?.effets.find(estLaColle);
  const place = colle === undefined ? null : placeAuBout(kit.effets);
  if (colle !== undefined && place !== null)
    operations.push({ op: 'poser_effet', tranche, emplacement: place, effet: colle });
  return { ...charger, operations };
}

// --- Varier --------------------------------------------------------------------------------------------------

/** Ces réglages, en couches : un son de la DS joué tel quel n'a rien d'autre à varier. */
function refaits(f: number, r: Reglages): Reglages {
  if (!telQuel(r)) return r;
  const couches = garder(entreeDuModele(f, valeurParmi(r, reglage('fut.modele'))), (id) => !id.startsWith('fut.'));
  return { ...couches, ...r, 'fut.couches': 1 };
}

/** Le même fût, un peu autre : sa matière et ses durées, dans BORNES_DES_FUTS ; sa hauteur, son niveau et ses molettes ne
 * bougent pas. La même graine rend la même variation : partir toujours du son d'origine, avec une graine de plus. */
export const varierUnFut = (f: number, reglages: Reglages, graine: number): Reglages =>
  varierDesReglages(refaits(f, reglages), graine);
