// MOVED BY, sans écran : ce qui fait bouger un réglage tout seul. Une source (un LFO, l'enveloppe MOD, le kick, la force
// d'une note) mène un réglage par un fil du modèle, d'une quantité de −100 à 100. Le premier clic pose le fil, assez dosé
// pour s'entendre ; le second l'ôte. Des opérations, rien d'autre.
import { reglage, reglageNomme, type IdReglage, type Reglage } from '../../../gen/registre';
import {
  aUnKit,
  ecrireCible,
  lireCible,
  ouvertureDe,
  valeurDe,
  valeurParmi,
  viseSurLaPiste,
  type Adresse,
  type Fil,
  type Operation,
  type Projet,
} from '../../../modele';
import { doser, mener, quantiteDePose } from '../../ecrans/modulation/lois';
import { liensDe } from '../../etabli/sections/sound/etapes/motion/liens';
import { ensemble, nomDuReglage, placeDuReglage, regler } from '../../bras/sound/montre';
import { SOUND as T } from '../../textes/bureau-sound';
import { etapesDe, groupeDe, nomDeLEffet, pagesDe, type Etape } from './etapes';

export type Source = keyof typeof T.sources;
const D_UN_INSTRUMENT: readonly Source[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4', 'env_mod', 'suiveur', 'velocite'];
/** Un kit n'a ni LFO ni enveloppe à lui : le kick et la force de ses frappes. */
const D_UN_KIT: readonly Source[] = ['suiveur', 'velocite'];
/** Ce que fait KICK, d'office : il creuse, et n'enfle pas. */
const KICK = 'suiveur' satisfies Source;
const LE_KICK = reglage('suiveur.source').choix.indexOf('Kick');

const filsDe = (p: Projet, tranche: number): readonly (Fil | null)[] => p.pistes[tranche]?.son.fils ?? [];
const poser = (tranche: number, rang: number, fil: Fil | null): Operation => ({ op: 'poser_fil', tranche, rang, fil });
const estUnLfo = (source: string): boolean => source.startsWith('lfo');

/** Ce que ce réglage est pour un fil ; null : aucun ne le mène. */
export function cibleDe(p: Projet, a: Adresse): string | null {
  const cible = ecrireCible(a.id, a.rang);
  return viseSurLaPiste(p, a.tranche, cible, 'fil') === null ? null : cible;
}
/** Les sources qu'on peut lui relier. KICK écoute le kick de la batterie : un son dont le suiveur en écoute un autre le
 * garde, et ne le propose pas. */
export function sourcesDe(p: Projet, tranche: number): readonly Source[] {
  const l = aUnKit(p, tranche) ? D_UN_KIT : D_UN_INSTRUMENT;
  const sienne = valeurDe(p, { tranche, rang: 0, id: 'suiveur.source' });
  return sienne === LE_KICK ? l : l.filter((s) => s !== KICK);
}

export interface FilVu {
  readonly rang: number;
  readonly fil: Fil;
}
/** Le fil de cette source à ce réglage ; null : ils ne sont pas reliés. */
export function filVers(p: Projet, tranche: number, source: string, cible: string): FilVu | null {
  const voulue = lireCible(cible);
  const rang = filsDe(p, tranche).findIndex((f) => {
    if (f?.source !== source) return false;
    const c = lireCible(f.cible);
    return c.id === voulue.id && c.rang === voulue.rang;
  });
  const fil = filsDe(p, tranche)[rang];
  return fil ? { rang, fil } : null;
}
export const quantiteDe = (f: Fil): number => valeurParmi(f.reglages, reglage('fil.quantite'));

/** Relie, dosé de quoi s'entendre ; null : la table des fils du son est pleine, ou rien ne mène ce réglage. */
export function relier(p: Projet, tranche: number, source: Source, cible: string, quantite?: number): Operation | null {
  const r = reglageNomme(lireCible(cible).id);
  const fils = filsDe(p, tranche);
  // Après le dernier, pour qu'un fil de plus vienne au bout de la liste ; sinon dans un trou.
  const dernier = fils.findLastIndex((f) => f !== null);
  const libre = dernier + 1 < fils.length ? dernier + 1 : fils.indexOf(null);
  if (r === undefined || libre < 0 || viseSurLaPiste(p, tranche, cible, 'fil') === null) return null;
  const q = quantite ?? quantiteDePose(r) * (source === KICK ? -1 : 1);
  // Un LFO tourne autour de la valeur du réglage ; le reste la pousse d'un seul côté.
  const reglages = { 'fil.quantite': q, 'fil.sens': estUnLfo(source) ? 1 : 0 };
  return poser(tranche, libre, { source, cible, reglages });
}
export const delier = (tranche: number, rangs: readonly number[]): Operation | null =>
  ensemble(rangs.map((rang) => poser(tranche, rang, null)));
export const doserLeLien = (tranche: number, rangs: readonly number[], q: number): Operation | null =>
  ensemble(rangs.map((rang) => regler({ tranche, rang, id: 'fil.quantite' }, q)));

// --- Tirer dose -----------------------------------------------------------------------------------------

/** Cent pour cent d'une hauteur font des octaves : on y vit sous cinq pour cent, et sa course est au cube. */
const fine = (cible: string): boolean => {
  const r = reglageNomme(lireCible(cible).id);
  return r !== undefined && quantiteDePose(r) === 1;
};
/** De −1 à 1 sur la course de la souris, et retour ; « ecrite » : comme elle se lit. */
export const enPlace = (q: number, cible: string): number => (fine(cible) ? Math.cbrt(q / 100) : q / 100);
export function enQuantite(place: number, cible: string): number {
  const x = Math.min(Math.max(place, -1), 1);
  return ecrite((fine(cible) ? x ** 3 : x) * 100);
}
export const ecrite = (q: number): number => (Math.abs(q) < 10 ? Math.round(q * 10) / 10 : Math.round(q)) || 0;

// --- Ce que mène une source -------------------------------------------------------------------------------

export interface Mene {
  readonly cle: string;
  readonly nom: string;
  readonly rangs: readonly number[];
  readonly quantite: number;
  readonly cible: string;
}
/** Une ligne par réglage mené ; un vibrato mène la hauteur des trois oscillateurs, et n'en fait qu'une. */
export function menes(p: Projet, tranche: number, source: Source): readonly Mene[] {
  return liensDe(p, tranche)
    .filter((l) => l.source === source)
    .map((l) => {
      const { cible } = l.fils[0].fil;
      return {
        cle: l.but.cle,
        nom: l.fils.length > 1 ? l.but.nom : nomDuBut(p, tranche, cible),
        rangs: l.fils.map((f) => f.rang),
        quantite: ecrite(quantiteDe(l.fils[0].fil)),
        cible,
      };
    });
}
/** Le nom d'un réglage hors de sa page : « Filter 2 Cutoff », « Echo Feedback ». */
export function nomDuBut(p: Projet, tranche: number, cible: string): string {
  const { id, rang } = lireCible(cible);
  const r = reglageNomme(id);
  if (r === undefined) return id;
  const nom = nomDuReglage(r);
  if (r.portee === 'effet') return `${nomDeLEffet(p, tranche, rang)} ${nom}`;
  const numero = /^(osc|filtre|lfo)(\d)$/.exec(r.prefixe);
  if (numero === null) return nom;
  const module = numero[1] === 'osc' ? 'Osc' : numero[1] === 'filtre' ? 'Filter' : 'LFO';
  return `${module} ${numero[2] ?? ''} ${nom}`;
}

// --- Où il en est ---------------------------------------------------------------------------------------------

/** Où ses fils mènent ce réglage en ce moment, de 0 à 1 sur sa jauge ; « vaut » : ce que vaut une source, null quand le
 * moteur ne le dit pas. null : rien de connu ne le mène. */
export function placeMenee(p: Projet, a: Adresse, vaut: (source: string) => number | null): number | null {
  const cible = cibleDe(p, a);
  if (cible === null) return null;
  const r: Reglage = reglage(a.id);
  const apports = filsDe(p, a.tranche).flatMap((f) => {
    if (f === null || ecrireCible(lireCible(f.cible).id, lireCible(f.cible).rang) !== cible) return [];
    const v = vaut(f.source);
    if (v === null) return [];
    const lu = (id: IdReglage): number => valeurParmi(f.reglages, reglage(id));
    const dose = doser({ quantite: lu('fil.quantite'), courbe: lu('fil.courbe'), sens: lu('fil.sens'), decalage: lu('fil.decalage') }, f.source, v); // prettier-ignore
    return [{ dose, minimum: lu('fil.minimum'), maximum: lu('fil.maximum') }];
  });
  if (apports.length === 0) return null;
  const v = Math.min(Math.max(mener(r, valeurDe(p, a), apports), r.min), r.max);
  return placeDuReglage(r, v);
}

// --- Qui bouge quoi ---------------------------------------------------------------------------------------------

/** Où se règle quelque chose dans la chaîne. */
export interface OuCa {
  readonly etape: Etape;
  readonly page: number;
  /** Le réglage à encadrer. */
  readonly id: string;
}
/** La page qui montre ce réglage, en suivant la chaîne ; null : aucune. */
export function ouSeRegle(p: Projet, a: Adresse): OuCa | null {
  const { tranche, rang } = a;
  for (const etape of etapesDe(p, tranche)) {
    const pages = Math.max(pagesDe(p, tranche, etape, rang).length, 1);
    for (let page = 0; page < pages; page++) {
      const m = groupeDe({ tranche, etape, page, fut: etape === 'fut' ? rang : 0 }, p)
        .lire(p)
        .find((c) => c?.adresse.id === a.id && c.adresse.rang === rang);
      if (m) return { etape, page, id: m.id };
    }
  }
  return null;
}

export interface Bouge {
  readonly cle: string;
  readonly source: string;
  readonly cible: string;
  /** Le même, sans dire de quel module, quand la place manque. */
  readonly court: string;
  /** De combien, signé, comme son réglage l'écrit ; null : tout entier, rien à en dire. */
  readonly combien: number | null;
  /** Ce qu'il faut montrer quand on y va. */
  readonly adresse: Adresse;
}
const A_LA_COUPURE = [
  ['env', 'env_filtre'],
  ['velocite', 'velocite'],
  ['suivi', 'note'],
] as const;
/** Tout ce qui bouge seul dans ce son : ses fils, puis ce qu'un filtre et le volume font de l'enveloppe, de la force et de la
 * note, qui sont des réglages et non des fils. Les huit molettes n'y sont pas : c'est la main qui les mène. */
export function quiBouge(p: Projet, tranche: number): readonly Bouge[] {
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const etapes = etapesDe(p, tranche);
  const allumes = etapes.includes('filtre')
    ? ([1, 2] as const).filter((n) => valeurDe(p, a(`filtre${n}.actif`)) >= 0.5)
    : [];
  // Un seul filtre allumé : « Cutoff » suffit à le nommer.
  const duFiltre = (n: number, nom: string): string => (allumes.length > 1 ? `${nom} ${n}` : nom);
  const fils = liensDe(p, tranche).map((l): Bouge => {
    const { cible } = l.fils[0].fil;
    const { id, rang } = lireCible(cible);
    const r = reglageNomme(id);
    const court = l.fils.length > 1 || r === undefined ? l.but.nom : nomDuReglage(r);
    const n = Number(/^filtre(\d)\./.exec(id)?.[1] ?? 0);
    const seul = allumes.some((x) => x === n);
    return {
      cle: `${l.source} ${l.but.cle}`,
      source: l.source,
      cible: l.fils.length > 1 ? l.but.nom : seul ? duFiltre(n, court) : nomDuBut(p, tranche, cible),
      court,
      combien: ecrite(quantiteDe(l.fils[0].fil)),
      adresse: { tranche, rang, id: id as IdReglage },
    };
  });
  const reglages: Bouge[] = [];
  for (const n of allumes)
    for (const [nom, source] of A_LA_COUPURE) {
      const adresse = a(`filtre${n}.${nom}`);
      const combien = ecrite(valeurDe(p, adresse));
      if (combien === 0) continue;
      // Une voyelle tient lieu de coupure : ce qui l'ouvre garde son nom à elle.
      const court = nomDuReglage(reglage(`filtre${n}.${ouvertureDe(valeurDe(p, a(`filtre${n}.type`)))}`));
      reglages.push({ cle: adresse.id, source, cible: duFiltre(n, court), court, combien, adresse });
    }
  const force = a('ampli.velocite');
  const volume = ecrite(valeurDe(p, force));
  const duVolume = nomDuReglage(reglage('ampli.volume'));
  if (etapes.includes('osc') && volume !== 0)
    reglages.push({
      cle: force.id,
      source: 'velocite',
      cible: duVolume,
      court: duVolume,
      combien: volume === 100 ? null : volume,
      adresse: force,
    });
  return [...fils, ...reglages];
}
