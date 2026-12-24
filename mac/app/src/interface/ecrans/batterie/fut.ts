// Ce que l'écran Batterie écrit dans le projet, sans rien de Svelte : choisir un modèle, passer un son de la DS
// en couches, poser une frappe. Tout sort en opérations de modele/. Ce que pose un modèle est dans
// modele/kit.ts, tiré de ce que fabrique le moteur (essais/unitaires/batterie-fut.test.ts).
import { borner, FUTS, NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  BATTERIE,
  estUnKit,
  pisteVide,
  entreeDuModele,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
} from '../../../modele';

/** Les trois couches d'un son refait : ce qui change le son de la DS pour de bon. */
export const COUCHES = ['fut_corps', 'fut_claque', 'fut_bruit'] as const;
/** Les modèles de la DS : les quatre premiers. */
export const MODELES_DS = 4;
/** Ce que le choix d'un modèle remet à zéro, sauf ces trois-là (modeles.json le dit). */
const DU_SON = [...COUCHES, 'fut_couleur'];
const GARDES = new Set<string>(['fut_couleur.pano', 'fut_couleur.echo', 'fut_couleur.reverbe']);

const est = (id: string, module: string): boolean => id.startsWith(`${module}.`);

/** Le kit de cette piste ; huit fûts vides, si elle n'y est pas ou n'en est pas un. */
export function kitDe(p: Projet, tranche: number): Piste {
  const piste = p.pistes[tranche];
  return piste !== undefined && estUnKit(tranche, piste) ? piste : pisteVide(BATTERIE);
}
export const nomDuFut = (f: number): string => FUTS[f]?.[0] ?? '';
export const modeleDe = (r: Reglages): number => valeurParmi(r, reglage('fut.modele'));
/** Un son de la DS rejoué avec les entiers de la DS : ses couches ne s'entendent pas. */
export const telQuel = (r: Reglages): boolean =>
  modeleDe(r) < MODELES_DS && valeurParmi(r, reglage('fut.couches')) === 0;
/** Un son de la DS joué sans la couleur : ni saturation, ni écrasement, ni graves, ni aigus, ni volume (S35). */
const sansCouleur = (r: Reglages): boolean => telQuel(r) && valeurParmi(r, reglage('fut.ds_couleur')) === 0;
const eteinte = (r: Reglages): boolean => valeurParmi(r, reglage('fut_couleur.actif')) === 0;
const VOLUME = 'fut_couleur.volume';
/** Ce que saute la couleur éteinte : le volume, le pano et les envois valent toujours. */
const COULEUR = ['genre', 'saturation', 'ecrase', 'graves', 'aigus', 'velocite'].map((c) => `fut_couleur.${c}`);

const DES_COUCHES = [
  'fut_couleur.saturation',
  'fut_couleur.ecrase',
  'fut_couleur.graves',
  'fut_couleur.aigus',
] as const;

/** Le voyant de la couleur : sur un son de la DS tel quel, il faut aussi qu'elle lui soit donnée. */
export const couleurAllumee = (r: Reglages): boolean => !sansCouleur(r) && !eteinte(r);

/** Pourquoi ce réglage de la couleur ne s'entend pas sur ce fût ; null : il s'entend. */
export function couleurMuette(r: Reglages, id: IdReglage): 'telQuel' | 'eteinte' | 'velocite' | null {
  if (id !== VOLUME && !COULEUR.includes(id)) return null;
  // Tel quel, la vélocité a la loi de la DS : elle ne pousse jamais dans la saturation.
  if (id === 'fut_couleur.velocite' && telQuel(r)) return 'velocite';
  if (sansCouleur(r)) return 'telQuel';
  return id !== VOLUME && eteinte(r) ? 'eteinte' : null;
}

/** Le fût a-t-il au moins un réglage de couche à lui ? */
export const couchesEcrites = (r: Reglages): boolean => Object.keys(r).some((id) => COUCHES.some((m) => est(id, m)));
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

const auFut = (tranche: number, f: number, id: IdReglage, valeur: number | null): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: f, id },
  valeur,
});

/** Passe un son de la DS en couches. Ses couches à lui restent ; il n'en a pas : celles du modèle. */
export function passerEnCouches(tranche: number, f: number, r: Reglages): Operation {
  const operations = [auFut(tranche, f, 'fut.couches', 1)];
  if (!couchesEcrites(r))
    for (const [id, v] of enCouches(entreeDuModele(f, modeleDe(r))))
      if (!(id in r)) operations.push(auFut(tranche, f, id as IdReglage, v));
  return { op: 'ensemble', nom: 'couches', operations };
}

/** Allume ou éteint la couleur. Sur un son de la DS tel quel, l'éteindre le rend à la console, à l'octet près. */
export function allumerCouleur(tranche: number, f: number, r: Reglages, allumee: boolean): Operation {
  const operations = telQuel(r) ? [auFut(tranche, f, 'fut.ds_couleur', allumee ? 1 : 0)] : [];
  if (allumee || !telQuel(r)) operations.push(auFut(tranche, f, 'fut_couleur.actif', allumee ? 1 : 0));
  return { op: 'ensemble', nom: 'couleur', operations };
}

/** Ce qu'il faut faire avant de tourner ce réglage de la couleur pour qu'il s'entende sur un son de la DS tel quel ;
 * null : rien. Le volume seul n'emmène pas la saturation des couches : la couleur reste éteinte. */
export function donnerLaCouleur(tranche: number, f: number, r: Reglages, id: IdReglage): Operation | null {
  if (couleurMuette(r, id) !== 'telQuel') return null;
  if (id !== VOLUME) return allumerCouleur(tranche, f, r, true);
  const operations = [auFut(tranche, f, 'fut.ds_couleur', 1)];
  // Comme le fait la mise à niveau des kits (moteur, fabriquer_sons.cpp).
  if (DES_COUCHES.some((c) => valeurParmi(r, reglage(c)) !== 0))
    operations.push(auFut(tranche, f, 'fut_couleur.actif', 0));
  return { op: 'ensemble', nom: 'couleur', operations };
}

/** Revient au son de la DS tel quel : les couches restent, pour y retourner. */
export const revenirTelQuel = (tranche: number, f: number): Operation => auFut(tranche, f, 'fut.couches', 0);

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

export const poserFrappe = (tranche: number, f: number, k: number, p: Pas): Operation => ({
  op: 'poser_pas',
  tranche,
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
