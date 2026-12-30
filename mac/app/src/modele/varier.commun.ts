// Ce que Varier et Croiser ont en commun : poser une valeur comme le fichier d'un son l'attend, et savoir ce qui
// s'entend dans un son (un module éteint, ou à zéro, garde des réglages qui ne disent rien de lui).
import { borner, deNorme, reglage, reglageNomme, versNorme, type IdReglage, type Reglage } from '../gen/registre';
import { ouvertureDe, OUVERTURES } from './filtres';
import { estDeLaDs } from './futs/ds';
import { valeurParmi, type Effet, type Fil, type Json, type Reglages } from './projet';
import type { FichierSon } from './sons';

/** Des valeurs qu'on est en train de poser. */
export type Pose = Record<string, Json>;

/** Sept chiffres, comme les écrit le moteur : relire puis réécrire redonne les mêmes octets. */
export const arrondi = (v: number): number => Number(v.toPrecision(7));

/** Pose une valeur dans ses bornes ; à celle par défaut, elle ne s'écrit pas. */
export function poser(ou: Pose, r: Reglage, valeur: number): void {
  const v = borner(r, arrondi(valeur));
  if (v === r.defaut) Reflect.deleteProperty(ou, r.id);
  else ou[r.id] = v;
}

export const lire = (v: Reglages, id: IdReglage): number => valeurParmi(v, reglage(id));

/**
 * La place d'une valeur sur sa jauge, et l'inverse. Une jauge à plancher (un temps, de 1 ms à 10 s) range tout ce qui
 * est dessous au même endroit, et 0,2 ms y reviendrait à 0 : elle se prolonge ici en ligne droite, sous 0, sans saut
 * ni angle. Un son importé de la DS a de ces temps-là.
 */
export function placeDe(r: Reglage, v: number): number {
  return r.plancher > 0 && v < r.plancher ? (v / r.plancher - 1) / Math.log(r.max / r.plancher) : versNorme(r, v);
}
export function aLaPlace(r: Reglage, t: number): number {
  return r.plancher > 0 && t <= 0 ? borner(r, r.plancher * (1 + t * Math.log(r.max / r.plancher))) : deNorme(r, t);
}

export const OSCILLATEURS = ['osc1', 'osc2', 'osc3'] as const;
export const FILTRES = ['filtre1', 'filtre2'] as const;

/** Les réglages de portée « son » (et le suiveur) que portent ces valeurs, connus et pas retirés. */
export const connu = (id: string): Reglage | undefined => {
  const r = reglageNomme(id);
  return r === undefined || r.retire ? undefined : r;
};

/** La macro (1 à 8) qui mène ce fil, en source ou en « via » ; 0 : aucune. */
export function macroDuFil(f: Fil): number {
  const m = /^macro([1-8])$/.exec(f.source);
  if (m !== null) return Number(m[1]);
  const via = lire(f.reglages, 'fil.via');
  return via >= 1 && via <= 8 ? via : 0;
}

/** Une cible qui porte la hauteur d'un son. */
export const estHauteur = (cible: string): boolean =>
  /^(osc[1-3]\.(fin|demi_tons)|fut_corps\.(accord|chute|rapport)|fut_bruit\.accord|anneau\.frequence|(grains|gel)\.hauteur|vibrato\.profondeur)(@\d+)?$/.test(
    cible,
  );
/** Une cible qui porte son niveau. */
export const estNiveau = (cible: string): boolean =>
  /^(ampli\.(volume|pano)|tranche\.(volume|pano)|fut_couleur\.(volume|pano)|\w+\.sortie)(@\d+)?$/.test(cible);

/** Un fût dont le modèle est de la DS se rejoue tel quel, sauf si on le refait par ses couches. */
export const telQuel = (fut: Reglages): boolean => estDeLaDs(lire(fut, 'fut.modele')) && lire(fut, 'fut.couches') === 0;

/** Un effet qui agit : posé et allumé. */
export const agit = (e: Effet | null | undefined): e is Effet =>
  e !== null && e !== undefined && lire(e.reglages, 'emplacement.actif') !== 0;

/** Les modules du son (par leur préfixe) qui s'entendent. Les effets n'y sont pas : leur emplacement le dit. */
export function modulesVivants({ son }: FichierSon): ReadonlySet<string> {
  const v = son.reglages;
  const fils = son.fils.filter((f): f is Fil => f !== null);
  const vise = (id: string): boolean => fils.some((f) => f.cible === id);
  const vivants = new Set(['melange', 'ampli', 'env_ampli']);
  // Synchro, FM, anneau : le second oscillateur compte, même muet.
  const lies = lire(v, 'melange.mode') !== 0;
  for (const o of OSCILLATEURS) {
    if (lire(v, `${o}.actif`) === 0) continue;
    if (lire(v, `melange.${o}`) > 0 || vise(`melange.${o}`) || (lies && o !== 'osc3')) vivants.add(o);
  }
  for (const f of FILTRES) {
    if (lire(v, `${f}.actif`) === 0 || (lire(v, `${f}.melange`) === 0 && !vise(`${f}.melange`))) continue;
    vivants.add(f);
    if (lire(v, `${f}.env`) !== 0 || vise(`${f}.env`)) vivants.add('env_filtre');
  }
  if (vivants.has('filtre2')) vivants.add('filtres');
  for (const f of fils) vivants.add(f.source);
  return vivants;
}

/** Un réglage du son qui ne sert à rien tel que le son est réglé : le bouger ne s'entendrait pas. */
export function sansEffet(v: Reglages, r: Reglage): boolean {
  const de = (court: string): number => lire(v, `${r.prefixe}.${court}` as IdReglage);
  const enBruit = (o: (typeof OSCILLATEURS)[number]): boolean =>
    lire(v, `${o}.onde`) === 4 && lire(v, `melange.${o}`) > 0;
  switch (r.module) {
    case 'osc':
      if (r.court === 'position' || r.court === 'table') return de('onde') !== 5;
      if (r.court === 'quantite') return de('torsion') === 0;
      return (r.court === 'ecart' || r.court === 'stereo') && de('unisson') === 1;
    case 'filtre':
      return OUVERTURES.some((o) => o === r.court) && r.court !== ouvertureDe(de('type'));
    case 'melange':
      if (r.court === 'fm') return de('mode') !== 2;
      if (r.court === 'bruit_sorte') return de('bruit') === 0 && !OSCILLATEURS.some(enBruit);
      if (r.court === 'unisson') return lire(v, 'osc1.unisson') === 1;
      if (r.court === 'glisse_loi') return de('glisse') === 0;
      if (r.court === 'bruit_frequence') return de('bruit') === 0 || de('bruit_sorte') !== 2;
      return r.court === 'sub_onde' && de('sub') === 0;
    case 'lfo':
      if (r.court === 'vitesse' || r.court === 'rapide') return de('synchro') !== 0;
      if (r.court === 'division') return de('synchro') === 0;
      return (r.court === 'montee' || r.court === 'lissage') && de(r.court) === 0;
    default:
      return false;
  }
}
