// Les liens d'un son, tels que MOTION les montre : une source mène un but, plus ou moins. Le morceau, lui, n'a que des
// fils, un par réglage visé : un vibrato en a trois (la hauteur de chaque oscillateur). Un lien réunit donc les fils
// d'une même source vers un même but, et se règle d'un bloc. Des calculs sans écran, qui rendent des opérations du
// modèle ; gestes.ts les fait. Essayé dans essais/unitaires/etabli-motion.test.ts.
//
// Les fils des huit molettes d'un son (macro1 à macro8) n'en sont pas : BODY les règle déjà. Un but que l'écran ne
// propose pas (la FM, le réglage d'un effet) se lit, se dose et se retire ; il ne se choisit que sur le Mac.
import { reglage, reglageNomme, SOURCES } from '../../../../../../gen/registre';
import {
  lireCible,
  ouvertureDe,
  valeurDe,
  valeurParmi,
  viseSurLaPiste,
  type Fil,
  type Operation,
  type Projet,
  type Reglages,
} from '../../../../../../modele';
import type { IdReglage } from '../../../../../../gen/registre';
import { quantiteDePose } from '../../../../../ecrans/modulation/lois';
import { MOTION } from '../../../../../textes/etabli-motion';

/** Quatre liens par son ; ce qu'un son d'usine a de plus reste dans le morceau, intact, sans se montrer. */
export const LIENS = 4;

// --- Ce que mène un lien ----------------------------------------------------------------------------

/** Les buts qu'on choisit, dans l'ordre où la marionnette les range. */
export const BUTS = Object.keys(MOTION.buts) as readonly NomDeBut[];
export type NomDeBut = keyof typeof MOTION.buts;

/** Un but : sa clé (deux fils de la même clé, venus de la même source, sont le même lien), son nom, et son rang chez la
 * marionnette (le membre qu'il tire). */
export interface But {
  readonly cle: string;
  readonly nom: string;
  readonly dessin: number;
}
/** Un but que la marionnette n'a pas tire le même membre que le volume. */
const AUTRE = BUTS.indexOf('volume');
const but = (cle: NomDeBut): But => ({ cle, nom: MOTION.buts[cle], dessin: BUTS.indexOf(cle) });

const PAR_REGLAGE: Readonly<Partial<Record<string, NomDeBut>>> = {
  'ampli.volume': 'volume',
  'ampli.pano': 'pano',
  'ampli.longueur': 'longueur',
  'melange.bruit': 'bruit',
};
const PAR_MODULE: Readonly<Record<string, Readonly<Partial<Record<string, NomDeBut>>>>> = {
  osc: { fin: 'hauteur', quantite: 'onde', position: 'onde', stereo: 'largeur' },
  filtre: { coupure: 'coupure', voyelle: 'coupure', bouche: 'coupure', reso: 'reso', saturation: 'mordant' },
};
/** Ce que vise cette cible, pour l'écran. */
export function butDe(cible: string): But {
  const r = reglageNomme(lireCible(cible).id);
  const connu = r === undefined ? undefined : (PAR_REGLAGE[r.id] ?? PAR_MODULE[r.module]?.[r.court]);
  if (r === undefined || connu === undefined) return { cle: cible, nom: r?.nom ?? cible, dessin: AUTRE };
  // Un filtre qui parle n'a pas de coupure : ce qui l'ouvre tire le même membre, sous son nom.
  return /^(voyelle|bouche)$/.test(r.court) ? { ...but(connu), nom: r.nom } : but(connu);
}

const OSCILLATEURS = ['osc1', 'osc2', 'osc3'] as const;
/** L'onde « Table » d'un oscillateur (osc.onde) : sa position se balaie ; sinon, c'est sa torsion. */
const TABLE = reglage('osc1.onde').choix.indexOf('Table');

/** Les réglages que mène un lien vers ce but, dans ce son ; aucun : il n'y ferait rien (une onde sans table ni torsion,
 * la largeur d'une voix seule), et l'écran ne le propose pas. */
export function ciblesDe(p: Projet, tranche: number, cle: NomDeBut): readonly string[] {
  const v = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  const filtre = v('filtre1.actif') === 0 && v('filtre2.actif') !== 0 ? 'filtre2' : 'filtre1';
  const cibles = ((): readonly string[] => {
    switch (cle) {
      case 'coupure':
        return [`${filtre}.${ouvertureDe(v(`${filtre}.type`))}`];
      case 'reso':
        return [`${filtre}.reso`];
      case 'mordant':
        return [`${filtre}.saturation`];
      case 'hauteur':
        return OSCILLATEURS.map((o) => `${o}.fin`);
      case 'onde':
        return OSCILLATEURS.flatMap((o) =>
          v(`${o}.onde`) === TABLE ? [`${o}.position`] : v(`${o}.torsion`) !== 0 ? [`${o}.quantite`] : [],
        );
      case 'largeur':
        return OSCILLATEURS.filter((o) => v(`${o}.unisson`) > 1).map((o) => `${o}.stereo`);
      case 'volume':
      case 'pano':
      case 'longueur':
        return [`ampli.${cle}`];
      case 'bruit':
        return ['melange.bruit'];
    }
  })();
  return cibles.filter((c) => viseSurLaPiste(p, tranche, c, 'fil') !== null);
}

// --- D'où il part -----------------------------------------------------------------------------------

export const LFOS = ['lfo1', 'lfo2', 'lfo3', 'lfo4'] as const;
export type Lfo = (typeof LFOS)[number];
/** Les sources qu'on choisit, et le rang de chacune chez la marionnette. Elle n'a que deux LFO : les deux autres bougent
 * comme le premier, sous leur nom. */
const RANGS: Readonly<Record<string, number>> = {
  lfo1: 0,
  lfo2: 0,
  lfo3: 0,
  lfo4: 0,
  env_filtre: 2,
  env_mod: 3,
  velocite: 4,
  note: 5,
  molette: 6,
  toucher: 7,
  hasard: 8,
};
export const DEPARTS: readonly string[] = Object.keys(RANGS);
/** Le rang d'une source chez la marionnette ; celles qu'on ne choisit pas : l'enveloppe du volume, comme une autre
 * enveloppe ; le suiveur, que le moteur dit, comme un LFO. */
export const rangDeLaSource = (source: string): number => RANGS[source] ?? (source === 'env_ampli' ? 3 : 0);
export const nomDeLaSource = (source: string): string =>
  MOTION.sources[source] ?? SOURCES.find((s) => s.id === source)?.nom ?? source;
const estUnLfo = (source: string): boolean => /^lfo\d$/.test(source);

// --- Les liens d'un son -----------------------------------------------------------------------------

export interface FilPose {
  /** Sa place dans la table des fils de la piste. */
  readonly rang: number;
  readonly fil: Fil;
}
export interface Lien {
  readonly source: string;
  readonly but: But;
  readonly fils: readonly [FilPose, ...FilPose[]];
}

/** Tous les liens de cette piste, dans l'ordre de la table ; les quatre premiers se montrent. */
export function liensDe(p: Projet, tranche: number): readonly Lien[] {
  const par = new Map<string, { source: string; but: But; fils: [FilPose, ...FilPose[]] }>();
  (p.pistes[tranche]?.son.fils ?? []).forEach((fil, rang) => {
    if (fil === null || fil.source.startsWith('macro')) return;
    const b = butDe(fil.cible);
    const cle = `${fil.source} ${b.cle}`;
    const l = par.get(cle);
    if (l === undefined) par.set(cle, { source: fil.source, but: b, fils: [{ rang, fil }] });
    else l.fils.push({ rang, fil });
  });
  return [...par.values()];
}
/** Ce qu'emmène cette source : son premier lien, montré ou non ; null : rien. */
export const lienDe = (liens: readonly Lien[], source: string): Lien | null =>
  liens.find((l) => l.source === source) ?? null;

const quantiteDuFil = (f: Fil): number => valeurParmi(f.reglages, reglage('fil.quantite'));
/** Sa quantité : celle de son premier fil. */
export const quantiteDe = (l: Lien): number => quantiteDuFil(l.fils[0].fil);
export const courbeDe = (l: Lien): number => valeurParmi(l.fils[0].fil.reglages, reglage('fil.courbe'));
/** Une quantité comme on l'écrit : un vibrato tient sous l'unité, et se dit au dixième. */
export const ecrite = (q: number): number => (Math.abs(q) < 10 ? Math.round(q * 10) / 10 : Math.round(q)) || 0;

/** Ce fil mène-t-il une hauteur ? Cent pour cent y font des octaves : un centième s'entend déjà, et se dose au dixième. */
const auDixieme = (cible: string): boolean => {
  const r = reglageNomme(lireCible(cible).id);
  return r !== undefined && quantiteDePose(r) === 1;
};
/** Une quantité tournée d'autant de crans : un par un ; pour une hauteur, d'un dixième jusqu'à 5. */
export function doser(cible: string, q: number, crans: number): number {
  const pas = auDixieme(cible) && Math.abs(q) + (Math.sign(q) === Math.sign(crans) ? 0.05 : -0.05) < 5 ? 0.1 : 1;
  return Math.min(Math.max(Math.round((q + crans * pas) * 10) / 10, -100), 100);
}
/** La même sans son signe, pour DEPTH : elle va de 0 à 100, et un lien qui tire à l'envers le reste. */
export function creuser(cible: string, q: number, crans: number): number {
  const v = Math.max(doser(cible, Math.abs(q), crans), 0);
  return q < 0 ? -v || 0 : v;
}

// --- Les opérations ---------------------------------------------------------------------------------

/** « combien » places libres : après le dernier fil, pour qu'un lien de plus soit le dernier, puis dans les trous. */
function placesLibres(p: Projet, tranche: number, combien: number, sauf: readonly number[] = []): number[] {
  const fils = p.pistes[tranche]?.son.fils ?? [];
  const dernier = fils.findLastIndex((f) => f !== null);
  const libres = fils.flatMap((f, i) => (f === null && !sauf.includes(i) ? [i] : []));
  return [...libres.filter((i) => i > dernier), ...libres.filter((i) => i < dernier)].slice(0, combien);
}
const poser = (tranche: number, rang: number, fil: Fil | null): Operation => ({ op: 'poser_fil', tranche, rang, fil });

/** Ce qu'il faut pour s'entendre, quand on ne l'a pas dosé. */
const dose = (cible: string): number => {
  const r = reglageNomme(lireCible(cible).id);
  return r === undefined ? 0 : quantiteDePose(r);
};
/** Un LFO tourne autour de la valeur du réglage ; le reste la pousse d'un seul côté. */
const sensDe = (source: string): number => (estUnLfo(source) ? 1 : 0);

/** Les buts où cette source peut aller sans en doubler un autre lien. « garde » : celui où elle est déjà. */
const butsLibres = (p: Projet, tranche: number, source: string, garde: string | null): readonly NomDeBut[] => {
  const pris = liensDe(p, tranche).filter((l) => l.source === source && l.but.cle !== garde);
  return BUTS.filter((b) => !pris.some((l) => l.but.cle === b) && ciblesDe(p, tranche, b).length > 0);
};
/** Celui qu'on trouve « crans » plus loin, en faisant le tour ; parti d'ailleurs : le premier, ou le dernier. */
export function plusLoin<T>(liste: readonly T[], ici: T | null, crans: number): T | null {
  const i = ici === null ? -1 : liste.indexOf(ici);
  const vers = i < 0 ? (crans > 0 ? crans - 1 : crans) : i + crans;
  return liste[((vers % liste.length) + liste.length) % liste.length] ?? null;
}

/** Un lien de plus ; null : les quatre sont pris (ou plus aucune place). « but » : le premier libre, sans rien. */
export function creer(
  p: Projet,
  tranche: number,
  source: string,
  voulu: NomDeBut | null = null,
  quantite?: number,
): readonly Operation[] | null {
  const cle = voulu ?? butsLibres(p, tranche, source, null)[0];
  if (cle === undefined || liensDe(p, tranche).length >= LIENS) return null;
  const cibles = ciblesDe(p, tranche, cle);
  const rangs = placesLibres(p, tranche, cibles.length);
  if (cibles.length === 0 || rangs.length < cibles.length) return null;
  return cibles.map((cible, i) => {
    const reglages: Reglages = { 'fil.quantite': quantite ?? dose(cible), 'fil.sens': sensDe(source) };
    return poser(tranche, rangs[i] ?? 0, { source, cible, reglages });
  });
}

/** Le même lien, parti d'une autre source : celle d'après qui ne double pas un autre lien. */
export function changerDeSource(p: Projet, tranche: number, l: Lien, crans: number): readonly Operation[] | null {
  const autres = liensDe(p, tranche).filter((x) => x.but.cle === l.but.cle && x.source !== l.source);
  const source = plusLoin(
    DEPARTS.filter((s) => !autres.some((x) => x.source === s)),
    l.source,
    crans,
  );
  if (source === null || source === l.source) return null;
  return l.fils.map(({ rang, fil }) => {
    const change = estUnLfo(source) !== estUnLfo(fil.source);
    const reglages = change ? { ...fil.reglages, 'fil.sens': sensDe(source) } : fil.reglages;
    return poser(tranche, rang, { ...fil, source, reglages });
  });
}

/** Le but d'après. */
export function butSuivant(p: Projet, tranche: number, source: string, l: Lien | null, crans: number): NomDeBut | null {
  const ici = BUTS.find((b) => b === l?.but.cle) ?? null;
  return plusLoin(butsLibres(p, tranche, source, l?.but.cle ?? null), ici, crans);
}
/**
 * Le même lien, vers un autre but : il garde sa place, sa source, sa courbe. « depart » : le lien tel qu'il était quand
 * on a commencé à tourner ; sa quantité se garde tant qu'elle veut dire la même chose, une hauteur n'en ayant pas la
 * mesure : passer par PITCH et revenir la rend.
 */
export function changerDeBut(
  p: Projet,
  tranche: number,
  l: Lien,
  vers: NomDeBut,
  depart: Lien = l,
): readonly Operation[] {
  const cibles = ciblesDe(p, tranche, vers);
  const siens = l.fils.map((f) => f.rang);
  const rangs = [...siens, ...placesLibres(p, tranche, Math.max(cibles.length - siens.length, 0))];
  const modele = depart.fils[0].fil;
  // Ses bornes et ce qu'il porte d'inconnu étaient à l'autre réglage.
  const gardes = Object.fromEntries(
    Object.entries(modele.reglages).filter(([id]) => id !== 'fil.minimum' && id !== 'fil.maximum'),
  );
  return rangs.flatMap((rang, i) => {
    const cible = cibles[i];
    if (cible === undefined) return siens.includes(rang) ? [poser(tranche, rang, null)] : [];
    const memeMesure = auDixieme(cible) === auDixieme(modele.cible);
    const reglages = { ...gardes, 'fil.quantite': memeMesure ? quantiteDuFil(modele) : dose(cible) };
    return [poser(tranche, rang, { source: l.source, cible, reglages })];
  });
}
