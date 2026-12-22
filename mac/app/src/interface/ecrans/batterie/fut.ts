// Ce que l'écran Batterie écrit dans le projet, sans rien de Svelte : choisir un modèle, passer un son de la DS
// en couches, poser une frappe. Tout sort en opérations de modele/. Ce que pose un modèle est dans
// mac/moteur/src/batterie/modeles.json, fabriqué par le moteur (essais/unitaires/batterie-fut.test.ts).
import { borner, FUTS, NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  BATTERIE,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
} from '../../../modele';
import modeles from '../../../../../moteur/src/batterie/modeles.json';

/** Les trois couches d'un son refait : ce qui change le son de la DS pour de bon. */
export const COUCHES = ['fut_corps', 'fut_claque', 'fut_bruit'] as const;
/** Les modèles de la DS : les quatre premiers. */
export const MODELES_DS = 4;
/** Ce que le choix d'un modèle remet à zéro, sauf ces trois-là (modeles.json le dit). */
const DU_SON = [...COUCHES, 'fut_couleur'];
const GARDES = new Set<string>(['fut_couleur.pano', 'fut_couleur.echo', 'fut_couleur.reverbe']);

const MODELES = modeles.futs as unknown as Readonly<Record<string, readonly Readonly<Record<string, number>>[]>>;

const est = (id: string, module: string): boolean => id.startsWith(`${module}.`);

/** La piste de la batterie : un projet a toujours ses cinq pistes. */
export const batterieDe = (p: Projet): Piste => p.pistes[BATTERIE] as Piste;
export const nomDuFut = (f: number): string => FUTS[f]?.[0] ?? '';
export const modeleDe = (r: Reglages): number => valeurParmi(r, reglage('fut.modele'));
/** Un son de la DS rejoué avec les entiers de la DS : ses couches ne s'entendent pas. */
export const telQuel = (r: Reglages): boolean =>
  modeleDe(r) < MODELES_DS && valeurParmi(r, reglage('fut.couches')) === 0;
/** Le fût a-t-il au moins un réglage de couche à lui ? */
export const couchesEcrites = (r: Reglages): boolean => Object.keys(r).some((id) => COUCHES.some((m) => est(id, m)));
/** Ce que le choix de ce modèle pose sur ce fût. */
export const entreeDuModele = (f: number, modele: number): Readonly<Record<string, number>> =>
  MODELES[nomDuFut(f)]?.[modele] ?? {};

/** Les réglages d'une entrée qui refont le son en couches (ni le modèle, ni les réglages de la DS). */
const enCouches = (e: Readonly<Record<string, number>>): [string, number][] =>
  Object.entries(e).filter(([id]) => !est(id, 'fut'));

/** Ce que montre une cellule. Un son de la DS tel quel qui n'a pas de couches à lui montre celles que le
 * passage en couches poserait : ce qu'on voit est ce qu'on tourne. */
export function valeurMontree(f: number, r: Reglages, id: IdReglage): number {
  const x = reglage(id);
  if (telQuel(r) && !couchesEcrites(r) && COUCHES.some((m) => est(id, m)) && !(id in r)) {
    const v = entreeDuModele(f, modeleDe(r))[id];
    if (v !== undefined) return borner(x, v);
  }
  return valeurParmi(r, x);
}

const auFut = (f: number, id: IdReglage, valeur: number | null): Operation => ({
  op: 'regler',
  adresse: { tranche: BATTERIE, rang: f, id },
  valeur,
});

/** Passe un son de la DS en couches. Ses couches à lui restent ; il n'en a pas : celles du modèle. */
export function passerEnCouches(f: number, r: Reglages): Operation {
  const operations = [auFut(f, 'fut.couches', 1)];
  if (!couchesEcrites(r))
    for (const [id, v] of enCouches(entreeDuModele(f, modeleDe(r))))
      if (!(id in r)) operations.push(auFut(f, id as IdReglage, v));
  return { op: 'ensemble', nom: 'couches', operations };
}

/** Revient au son de la DS tel quel : les couches restent, pour y retourner. */
export const revenirTelQuel = (f: number): Operation => auFut(f, 'fut.couches', 0);

/** Les réglages d'un fût sur qui l'on choisit ce modèle. Le jeu du morceau (muet), sa note, son groupe et ses
 * envois restent ; le son est celui du modèle. */
export function reglagesDuModele(f: number, modele: number, avant: Reglages): Reglages {
  const garde = Object.entries(avant).filter(
    ([id]) => GARDES.has(id) || !(id === 'fut.couches' || id.startsWith('fut.ds_') || DU_SON.some((m) => est(id, m))),
  );
  return { ...Object.fromEntries(garde), ...entreeDuModele(f, modele) };
}

/** La place d'une frappe dans la piste : fût × 64 + pas. */
export const rangFrappe = (f: number, k: number): number => f * NOMBRES.pas + k;

/** La frappe allumée ou éteinte ; sa vélocité, sa chance, ses verrous restent. */
export function frappeAllumee(p: Pas, allumee: boolean): Pas {
  const autres = Object.entries(p.reglages).filter(([id]) => id !== 'frappe.actif');
  const reglages = allumee ? [...autres, ['frappe.actif', 1] as const] : autres;
  return { ...p, reglages: Object.fromEntries(reglages) };
}

export const joue = (p: Pas | undefined): boolean => valeurParmi(p?.reglages ?? {}, reglage('frappe.actif')) !== 0;

export const poserFrappe = (f: number, k: number, p: Pas): Operation => ({
  op: 'poser_pas',
  tranche: BATTERIE,
  rang: rangFrappe(f, k),
  pas: [p],
});

/** Ce que dure un pas de chaque division (motif.division), en doubles croches. */
const DIVISIONS = [4, 2, 4 / 3, 1, 0.5];

/** La colonne de la grille où passe la lecture. La grille a soixante-quatre colonnes : un motif qui y tient un
 * nombre entier de fois les parcourt toutes, un autre reste dans son premier tour. */
export function colonneJouee(pasMorceau: number, division: number, longueur: number): number {
  const t = Math.floor(Math.max(pasMorceau, 0) / (DIVISIONS[division] ?? 1) + 1e-9);
  return t % (NOMBRES.pas % longueur === 0 ? NOMBRES.pas : longueur);
}
