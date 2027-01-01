// Quel dessin montre quel réglage de l'app, et avec quelles valeurs. Des lectures du projet, sans écran : on demande
// « pageDe » pour l'adresse qu'on vient de toucher, et elle dit ce qu'il faut donner au dessin tant qu'il se montre.
//
// Un dessin a quatre molettes, dans les unités où il a été dessiné ; leurs bornes et leurs choix sont dans sa fiche
// (ecrans/). Un réglage de l'app s'y range par son nom de choix, ou dans ses bornes. Celui qu'aucune des quatre ne porte
// montre le dessin quand même, sans molette allumée.
import {
  ecrire,
  FUTS as LES_FUTS,
  NOMBRES,
  reglage,
  reglageDeCode,
  type IdReglage,
  type Reglage,
} from '../../gen/registre';
import {
  auMorceau,
  BATTERIE,
  estUnKit,
  lesHuit,
  lesPistes,
  lireCible,
  nomDeLaPiste,
  pasDeLaPiste,
  placeDeLaTranche,
  placeDesHuit,
  sonDuFut,
  sorteDe,
  suitLesHuit,
  tenueDe,
  valeurDe,
  valeurParmi,
  type Adresse,
  type Echantillon,
  type Nommable,
  type Projet,
  futDuRang,
  pasDuRang,
  rangDeFrappe,
} from '../../modele';
import { HUIT_DU_FUT, montrePar, type RangDesHuit } from '../../modele/futs/huit';
import type { Effet as EffetDuLive, Moment } from '../etat/live.svelte';
import { notesDe, progression } from '../etat/accords';
import { echantillonsDuFut } from '../etat/serre.svelte';
import { nomDuSon } from '../etat/vues';
import { gammeDe } from '../ecrans/morceau/gamme';
import { MESURE, Partition } from '../ecrans/pas/partition';
import { bref, court } from './ecrans/lettres.js';
import { ECRANS, type Molette } from './ecrans/tous.js';
import { EFFETS_DESSINES, idDe, type Ou } from './effets';
import { CHOISIE, FUTS, lireLe, mesureDe, NOTES, note, nomsDesScenes, secondes } from './morceau';
import type { Derniere } from './lecture';
import { versNorme } from '../etendue';

/** Ce que le moteur dit en ce moment, et ce qu'on tient. */
export interface Direct {
  /** La montre, en secondes. */
  readonly montre: number;
  readonly pas: number;
  /** Par tranche, de 0 à 1. */
  readonly niveaux: readonly number[];
  /** De combien chaque emplacement baisse le son, en dB, par tranche. */
  readonly baisses: readonly { readonly points: readonly number[] }[];
  readonly entendues: readonly boolean[];
  readonly scene: number;
  readonly suivante: number | null;
  /** Les mesures déjà jouées de la scène, et celles qui restent. */
  readonly faites: number;
  readonly reste: number;
  readonly doses: Readonly<Record<EffetDuLive, number>>;
  /** Ce que la main ajoute à l'énergie de la batterie, de −1 à 1. */
  readonly energie: number;
}
type Valeurs = Readonly<Record<string, unknown>> & { readonly v: readonly number[] };

export interface Page {
  readonly ecran: string;
  /** Celle qu'on touche, de 0 à 3 ; −1 : aucune des quatre. */
  readonly molette: number;
  /** La piste qu'il montre. */
  readonly tranche: number;
  /** Le même sujet, une autre molette : rien ne passe d'un dessin à l'autre. */
  readonly cle: string;
  readonly etat: (p: Projet, d: Direct) => Valeurs;
  /** Le pas qu'il croit lire, s'il ne compte pas comme le morceau. */
  readonly pas?: (p: Projet, d: Direct) => number;
  /** Les noms de ses molettes, quand le son a les siens. */
  readonly noms?: (p: Projet) => readonly string[];
  /** Par molette, le mot d'un choix que le dessin n'a pas (Sujet.dits, dessin.ts). */
  readonly dits?: (p: Projet) => readonly (string | undefined)[];
}

const PAS = 16;
const MOITIE = 50;
/** La place d'une étiquette de molette, en points : six lettres. */
const ETIQUETTE = 25;
const RETOUR_ECHO = 5;
const RETOUR_REVERBE = 6;
const GENERAL = 7;

const net = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9/+#]/g, '');
/** Le rang d'un choix dans ceux d'un dessin, par son nom ; le premier, s'il ne l'a pas. */
export function rangDuChoix(choix: readonly string[], texte: string): number {
  const x = net(texte);
  const i = choix.findIndex((c) => net(c) === x);
  return Math.max(i >= 0 ? i : choix.findIndex((c) => x !== '' && (net(c).startsWith(x) || x.startsWith(net(c)))), 0);
}
/** Une valeur dans la course d'une molette : un entier, si la course compte en entiers. */
export function dansLaCourse(m: Molette | undefined, v: number): number {
  const [de, a] = [m?.de ?? 0, m?.a ?? 100];
  const x = Math.min(Math.max(v, Math.min(de, a)), Math.max(de, a));
  return Number.isInteger(de) && Number.isInteger(a) ? Math.round(x) : Number(x.toPrecision(3));
}
const moletteDe = (ecran: string, i: number): Molette | undefined => ECRANS[ecran]?.FICHE.molettes[i];

/** Ce réglage, comme l'écrit la molette « i » de ce dessin. */
function lire(ecran: string, i: number, o: Ou, r: Reglage, dire?: (v: number, o: Ou) => number): number {
  const m = moletteDe(ecran, i);
  const x = valeurDe(o.p, { tranche: o.tranche, rang: o.rang, id: r.id });
  if (m?.choix !== undefined) return rangDuChoix(m.choix, r.genre === 'choix' ? (r.choix[x] ?? '') : String(x));
  return dansLaCourse(m, dire === undefined ? x : dire(x, o));
}
/** En centièmes de sa course. */
const enCent =
  (r: Reglage) =>
  (x: number): number =>
    versNorme(r, x) * 100;

const nomDe = (p: Projet, tranche: number): string => court(nomDeLaPiste(p, tranche));
const kitDe = (p: Projet, tranche: number): boolean => estUnKit(tranche, p.pistes[tranche]);
/** « piste », comme ce dessin la veut : par son nom, ou par son rang. */
const pisteDe = (ecran: string, p: Projet, tranche: number): string | number =>
  typeof ECRANS[ecran]?.FICHE.repos['piste'] === 'number' ? CHOISIE : nomDe(p, tranche);

const page = (
  ecran: string,
  a: { readonly tranche: number; readonly rang?: number },
  molette: number | undefined,
  etat: Page['etat'],
  plus: Partial<Pick<Page, 'pas' | 'noms'>> = {},
): Page => ({
  ecran,
  molette: molette ?? -1,
  tranche: a.tranche,
  cle: `${ecran} ${a.tranche} ${a.rang ?? ''}`,
  etat,
  ...plus,
});

// --- Le son d'un instrument -----------------------------------------------------------------------

function source(a: Adresse, prefixe: string, molette: number | undefined): Page {
  const o = (p: Projet): Ou => ({ p, tranche: a.tranche, rang: 0 });
  const ids = ['onde', 'unisson', 'ecart'].map((n) => reglage(idDe(prefixe, n)));
  return page('spirographe', a, molette, (p) => ({
    v: [...ids.map((r, i) => lire('spirographe', i, o(p), r)), lire('spirographe', 3, o(p), reglage('melange.sub'))],
    table: valeurDe(p, { tranche: a.tranche, rang: 0, id: idDe(prefixe, 'position') }) / 100,
  }));
}
function table(a: Adresse, prefixe: string, molette: number | undefined): Page {
  const ids = ['table', 'position', 'torsion', 'quantite'].map((n) => reglage(idDe(prefixe, n)));
  return page('kaleidoscope', a, molette, (p, d) => ({
    v: ids.map((r, i) => lire('kaleidoscope', i, { p, tranche: a.tranche, rang: 0 }, r)),
    niveau: d.niveaux[a.tranche] ?? 0,
  }));
}
function filtre(a: Adresse, prefixe: string, molette: number | undefined): Page {
  const coupure = reglage(idDe(prefixe, 'coupure'));
  const [reso, saturation, bruit] = [
    reglage(idDe(prefixe, 'reso')),
    reglage(idDe(prefixe, 'saturation')),
    reglage('melange.bruit'),
  ];
  return page('iris', a, molette, (p) => {
    const o = { p, tranche: a.tranche, rang: 0 };
    return {
      v: [
        lire('iris', 0, o, coupure, enCent(coupure)),
        lire('iris', 1, o, reso),
        lire('iris', 2, o, saturation),
        lire('iris', 3, o, bruit),
      ],
      nom: court(nomDuSon(p, a.tranche)),
      piste: nomDe(p, a.tranche),
    };
  });
}
function enveloppe(a: Adresse, prefixe: string, molette: number | undefined): Page {
  const ids = ['attaque', 'declin', 'maintien', 'relache'].map((n) => reglage(idDe(prefixe, n)));
  return page('montagnes', a, molette, (p) => ({
    v: ids.map((r, i) => lire('montagnes', i, { p, tranche: a.tranche, rang: 0 }, r)),
  }));
}
function voix(a: Adresse, molette: number | undefined): Page {
  const ids = (['melange.jeu', 'melange.glisse', 'ampli.velocite', 'ampli.molette'] as const).map((id) => reglage(id));
  return page('patineur', a, molette, (p) => ({
    v: ids.map((r, i) => lire('patineur', i, { p, tranche: a.tranche, rang: 0 }, r)),
    notes: NOTES[nomDe(p, a.tranche)] ?? NOTES['MELODY'],
  }));
}

/** Ce que vise un fil, chez les dessins. */
function butDe(cible: string): string {
  const { id } = lireCible(cible);
  const [module = '', nom = ''] = id.split('.');
  if (/coupure|frequence/.test(nom)) return 'CUTOFF';
  if (nom === 'reso') return 'RESO';
  if (/demi_tons|fin|hauteur|note|accord/.test(nom)) return 'PITCH';
  if (/position|quantite|table/.test(nom)) return 'WAVE';
  if (nom === 'pano') return 'PAN';
  if (/stereo|largeur|ecart/.test(nom)) return 'WIDTH';
  if (/saturation|gain/.test(nom)) return 'DRIVE';
  if (/declin|longueur|relache|duree/.test(nom)) return 'DECAY';
  if (/bruit/.test(nom) || module === 'fut_bruit') return 'NOISE';
  return 'VOLUME';
}
const SOURCES: Readonly<Record<string, string>> = {
  lfo1: 'LFO 1',
  lfo2: 'LFO 2',
  lfo3: 'LFO 1',
  lfo4: 'LFO 2',
  env_filtre: 'FILT ENV',
  env_mod: 'MOD ENV',
  env_ampli: 'MOD ENV',
  velocite: 'VELOCITY',
  note: 'NOTE',
  molette: 'WHEEL',
  toucher: 'TOUCH',
  hasard: 'RANDOM',
};
function lfo(a: Adresse, prefixe: string, molette: number | undefined): Page {
  const [forme, vitesse, division] = ['forme', 'vitesse', 'division'].map((n) => idDe(prefixe, n));
  return page('bateau', a, molette, (p) => {
    const o = { tranche: a.tranche, rang: 0 };
    const v = (id: typeof forme): number => (id === undefined ? 0 : valeurDe(p, { ...o, id }));
    const cale = v(idDe(prefixe, 'synchro')) === 1;
    const fil = p.pistes[a.tranche]?.son.fils.find((f) => f?.source === prefixe) ?? null;
    // Libre, sa division est la plus proche de sa vitesse : de huit mesures à la triple croche, chacune double l'autre.
    const tempo = valeurDe(p, auMorceau('morceau.tempo'));
    const proche = Math.round(Math.log2((v(vitesse) * 32 * 60) / tempo));
    return {
      v: [
        rangDuChoix(
          moletteDe('bateau', 0)?.choix ?? [],
          forme === undefined ? '' : (reglage(forme).choix[v(forme)] ?? ''),
        ),
        Math.min(Math.max(cale ? v(division) : proche, 0), 8),
        Math.round(Math.abs(fil === null ? 0 : valeurParmi(fil.reglages, reglage('fil.quantite')))),
        rangDuChoix(moletteDe('bateau', 3)?.choix ?? [], fil === null ? '' : butDe(fil.cible)),
      ],
      lfo: Number(prefixe.slice(-1)),
    };
  });
}
export function pageDUnFil(tranche: number, rang: number, molette = -1): Page {
  return page('marionnette', { tranche, rang }, molette, (p) => {
    const f = p.pistes[tranche]?.son.fils[rang] ?? null;
    const v = (id: 'fil.quantite' | 'fil.courbe'): number => (f === null ? 0 : valeurParmi(f.reglages, reglage(id)));
    return {
      v: [
        rangDuChoix(moletteDe('marionnette', 0)?.choix ?? [], SOURCES[f?.source ?? ''] ?? ''),
        rangDuChoix(moletteDe('marionnette', 1)?.choix ?? [], f === null ? '' : butDe(f.cible)),
        Math.round(v('fil.quantite')),
        v('fil.courbe'),
      ],
    };
  });
}

/** Les huit macros d'une piste : deux dessins de quatre. Un son qui a ses propres noms les garde. */
function macro(a: Adresse, p0: Projet): Page {
  const kit = kitDe(p0, a.tranche);
  const de = a.rang < 4 ? 0 : 4;
  const ecran = kit ? (de === 0 ? 'goutte' : 'ronds') : de === 0 ? 'iris' : 'diapason';
  const valeur = (p: Projet, i: number): number =>
    Math.round(valeurDe(p, { tranche: a.tranche, rang: de + i, id: 'macro.valeur' }));
  return page(
    ecran,
    { tranche: a.tranche, rang: de },
    a.rang - de,
    (p) => {
      const v = [0, 1, 2, 3].map((i) => valeur(p, i));
      // L'accord d'un kit va des deux côtés, en demi-tons.
      if (ecran === 'goutte') v[0] = Math.round((((v[0] ?? MOITIE) - MOITIE) * 24) / MOITIE);
      return { v, nom: court(nomDuSon(p, a.tranche)), piste: nomDe(p, a.tranche), fut: 'kit' };
    },
    {
      noms: (p) => {
        const noms = (p.pistes[a.tranche]?.son.macros ?? []).map((m) => m.nom);
        return suitLesHuit(noms, kit) ? [] : noms.slice(de, de + 4).map((n) => bref(n, ETIQUETTE));
      },
    },
  );
}

// --- La batterie ----------------------------------------------------------------------------------

/** Un fût : ses huit molettes, sur deux dessins. */
export function pageDUnFut(tranche: number, fut: number, rang: number): Page {
  const ecran = rang < 4 ? 'goutte' : 'ronds';
  const de = rang < 4 ? 0 : 4;
  return page(ecran, { tranche, rang: fut }, rang < 0 ? -1 : rang - de, (p) => {
    const r = p.pistes[tranche]?.futs[fut]?.reglages ?? {};
    const v = [0, 1, 2, 3].map((i) => Math.round(placeDesHuit(r, (de + i) as RangDesHuit) * 100));
    if (ecran === 'goutte') v[0] = Math.round((((v[0] ?? MOITIE) - MOITIE) * 24) / MOITIE);
    return { v, fut };
  });
}
const enDecibels = (cent: number): number => (cent <= 0 ? -60 : 20 * Math.log10(cent / 100));
export function pageDesFuts(tranche: number, fut: number, molette: number): Page {
  return page('verres', { tranche }, molette, (p) => {
    const r = (f: number): Readonly<Parameters<typeof valeurParmi>[0]> => p.pistes[tranche]?.futs[f]?.reglages ?? {};
    const volume = (f: number): number =>
      dansLaCourse(moletteDe('verres', 2), enDecibels(valeurParmi(r(f), reglage('fut_couleur.volume'))));
    return {
      v: [fut, fut, volume(fut), Math.round(valeurParmi(r(fut), reglage('fut_couleur.pano')))],
      futs: LES_FUTS.map((_, f) => [f, volume(f)]),
      kits: LES_FUTS.map((_, f) => court(sonDuFut(p, tranche, f).nom, 8)),
    };
  });
}

/** Les crêtes d'un sample, de 0 à 1 : ce que coupent les ciseaux. */
const CRETES = 56;
const formes = new WeakMap<Echantillon, readonly number[]>();
function formeDe(e: Echantillon | undefined): readonly number[] | undefined {
  if (e === undefined) return undefined;
  const faite = formes.get(e);
  if (faite !== undefined) return faite;
  const lu = echantillonsDuFut(e);
  if (lu === null) return Array.from({ length: CRETES }, () => 0.03);
  const n = lu.length;
  const forme = Array.from({ length: CRETES }, (_, i) => {
    let haut = 0;
    const [de, a] = [Math.floor((i * n) / CRETES), Math.floor(((i + 1) * n) / CRETES)];
    // Un échantillon sur quelques-uns suffit à dire la crête.
    for (let k = de; k < a; k += Math.max(1, Math.floor((a - de) / 200))) {
      haut = Math.max(haut, Math.abs(lu[k] ?? 0) / 0x8000);
    }
    return haut;
  });
  const fort = Math.max(...forme, 0.01);
  const l = forme.map((x) => Math.max(x / fort, 0.03));
  formes.set(e, l);
  return l;
}
function sample(a: Adresse, molette: number | undefined): Page {
  const ids = (['debut', 'fin', 'sens', 'niveau'] as const).map((n) => reglage(`fut_echantillon.${n}`));
  return page('ciseaux', a, molette, (p) => {
    const forme = formeDe(p.pistes[a.tranche]?.futs[a.rang]?.echantillon);
    return {
      v: ids.map((r, i) => lire('ciseaux', i, { p, tranche: a.tranche, rang: a.rang }, r)),
      lecture: -1,
      ...(forme === undefined ? {} : { forme }),
    };
  });
}

// --- Les pas --------------------------------------------------------------------------------------

/** Le pas d'un instrument : la mesure où il est, avec ses vraies notes. « rang » : sa place dans le motif. */
export function pageDUnPas(tranche: number, rang: number, molette: number, ecran: 'oiseaux' | 'nid' = 'oiseaux'): Page {
  return page(ecran, { tranche, rang: ecran === 'nid' ? rang : -1 }, molette, (p, d) => {
    const piste = p.pistes[tranche];
    const v = (id: Parameters<typeof reglage>[0]): number => valeurDe(p, { tranche, rang, id });
    if (piste === undefined) return { v: [1, 60, 1, 100], notes: [], gamme: gammeDe(p).demiTons };
    const part = new Partition(p.morceau, piste, tranche);
    // Le tour du motif qui joue : sous un autre accord, le même pas sonne autrement.
    const tour = Math.floor((d.pas * 6) / part.d / part.longueur) * part.longueur;
    const mesure = Math.floor(rang / PAS);
    const notesDuPas = part.notes(tour + rang).notes;
    const n = Math.round(notesDuPas.at(-1) ?? v('pas.note'));
    // Sous un pas, une part : 0.4.
    const tenue = tenueDe(piste.pas[rang]?.reglages ?? {});
    if (ecran === 'nid') {
      const suite = [...Array(part.longueur).keys()].map((k) => tour + rang + 1 + k).find((k) => part.joue(k));
      return {
        v: [
          Math.round(v('pas.chance')),
          v('pas.roulement'),
          Math.round(v('pas.decalage')),
          v('pas.glisse') === 0 ? 0 : 1,
        ],
        step: (rang % PAS) + 1,
        n,
        l: tenue,
        suivante: suite === undefined ? n : (part.notes(suite).notes.at(-1) ?? n),
      };
    }
    const debut = tour + mesure * PAS;
    const notes = [...Array(PAS).keys()]
      .filter((s) => mesure * PAS + s < part.longueur && part.joue(debut + s))
      .flatMap((s) => {
        const pas = part.pas(debut + s);
        const l = tenueDe(pas.reglages);
        const f = valeurParmi(pas.reglages, reglage('pas.velocite')) / 127;
        return part.notes(debut + s).notes.map((x) => ({ p: s, n: x, l, f }));
      });
    return {
      v: [
        (rang % PAS) + 1,
        n,
        dansLaCourse(moletteDe('oiseaux', 2), Math.round(tenue * 100) / 100),
        Math.round(v('pas.velocite')),
      ],
      notes,
      mesure: mesure + 1,
      mesures: Math.max(Math.ceil(part.longueur / PAS), 1),
      gamme: gammeDe(p)
        .demiTons.map((x) => (x + gammeDe(p).tonique) % 12)
        .sort((x, y) => x - y),
    };
  });
}
/** Une frappe d'un kit : la mesure où elle est, les huit fûts. */
export function pageDUneFrappe(tranche: number, rang: number, molette: number): Page {
  const [fut, k] = [futDuRang(rang), pasDuRang(rang)];
  return page('vague', { tranche }, molette, (p) => {
    const piste = p.pistes[tranche];
    const mesure = Math.floor(k / PAS);
    const v = (id: 'frappe.velocite' | 'frappe.roulement'): number => valeurDe(p, { tranche, rang, id });
    const frappe = (f: number, s: number): Readonly<Parameters<typeof valeurParmi>[0]> =>
      piste?.futs[f]?.frappes[mesure * PAS + s]?.reglages ?? {};
    const rolls: Record<string, number> = {};
    const motif = LES_FUTS.map((_, f) =>
      [...Array(PAS).keys()]
        .map((s) => {
          const r = frappe(f, s);
          if (valeurParmi(r, reglage('frappe.actif')) === 0) return '.';
          const fois = valeurParmi(r, reglage('frappe.roulement'));
          if (fois > 1) rolls[`${f}-${s}`] = fois;
          return String(Math.max(1, Math.round((valeurParmi(r, reglage('frappe.velocite')) / 127) * 9)));
        })
        .join(''),
    );
    const longueur = piste === undefined ? PAS : valeurParmi(piste.motif, reglage('motif.longueur'));
    return {
      v: [(k % PAS) + 1, fut, Math.round(v('frappe.velocite')), v('frappe.roulement')],
      motif,
      rolls,
      mesure: [mesure, Math.min(Math.max(Math.ceil(longueur / PAS), 1), 4)],
    };
  });
}
/** Le premier pas qui diffère entre deux projets, sur cette piste ; null : aucun. */
export function premierPasChange(avant: Projet, apres: Projet, tranche: number): number | null {
  const [a, b] = [avant.pistes[tranche], apres.pistes[tranche]];
  if (a === undefined || b === undefined || a === b) return null;
  const [x, y] = [pasDeLaPiste(tranche, a), pasDeLaPiste(tranche, b)];
  const i = y.findIndex((pas, k) => pas !== x[k]);
  return i < 0 ? null : i;
}

/** Les trente et une qualités de l'app dans les douze du dessin. */
const QUALITES = [0, 1, 2, 3, 4, 5, 5, 5, 6, 7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 1, 0, 11, 11, 8, 2, 2, 2, 3, 11, 9, 9];
export function pageDUnAccord(rang: number, molette: number): Page {
  const combien = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_accords'));
  const lireUn = (p: Projet, k: number): number[] => {
    const v = (id: 'accord.fondamentale' | 'accord.qualite' | 'accord.renversement'): number =>
      valeurDe(p, auMorceau(id, k));
    return [v('accord.fondamentale'), QUALITES[v('accord.qualite')] ?? 0, v('accord.renversement')];
  };
  return page(
    'flute',
    { tranche: 0 },
    molette,
    (p) => {
      const ici = Math.min(rang, combien(p) - 1);
      const coups = (NOTES['CHORDS'] ?? []).filter((q) => q.f > 0).map((q) => [Math.floor(q.p), q.f]);
      return {
        v: [ici + 1, ...lireUn(p, ici)],
        suite: Array.from({ length: combien(p) }, (_, k) => lireUn(p, k)),
        coups: coups.length === 0 ? [[0, 0]] : coups,
      };
    },
    {
      // Il compte un accord par mesure ; un vrai dure de un à seize temps.
      pas: (p, d) => {
        const durees = Array.from({ length: combien(p) }, (_, k) => 4 * valeurDe(p, auMorceau('accord.duree', k)));
        const total = durees.reduce((s, x) => s + x, 0);
        let reste = total > 0 ? d.pas % total : 0;
        for (const [k, x] of durees.entries()) {
          if (reste < x) return k * PAS + (reste % PAS);
          reste -= x;
        }
        return 0;
      },
    },
  );
}
function arpege(a: Adresse, molette: number | undefined): Page {
  const ids = (['motif.sens', 'motif.octaves', 'motif.division', 'motif.humain'] as const).map((id) => reglage(id));
  return page('grenouille', a, molette, (p, d) => {
    const piste = p.pistes[a.tranche];
    const accord =
      piste === undefined ? null : new Partition(p.morceau, piste, a.tranche).accordA(d.pas * (MESURE / PAS));
    return {
      v: ids.map((r, i) => lire('grenouille', i, { p, tranche: a.tranche, rang: 0 }, r)),
      tenues: accord === null || accord.notes.length === 0 ? notesDe({}) : accord.notes.slice(0, 5),
    };
  });
}
function motif(a: Adresse, molette: number | undefined): Page {
  const ids = (['motif.longueur', 'motif.division', 'motif.swing', 'motif.octave'] as const).map((id) => reglage(id));
  return page('escargot', a, molette, (p) => {
    const piste = p.pistes[a.tranche];
    const kit = kitDe(p, a.tranche);
    const pas = piste === undefined ? [] : kit ? (piste.futs[0]?.frappes ?? []) : piste.pas;
    const [actif, velocite] = kit
      ? (['frappe.actif', 'frappe.velocite'] as const)
      : (['pas.actif', 'pas.velocite'] as const);
    return {
      v: ids.map((r, i) => lire('escargot', i, { p, tranche: a.tranche, rang: 0 }, r)),
      notes: pas.flatMap((x, k) =>
        valeurParmi(x.reglages, reglage(actif)) === 0
          ? []
          : [
              {
                p: k,
                l: kit ? 1 : valeurParmi(x.reglages, reglage('pas.duree')),
                f: valeurParmi(x.reglages, reglage(velocite)) / 127,
              },
            ],
      ),
    };
  });
}
/** Le jeu d'un kit : son énergie, sa relance, et deux de ses macros. */
export function pageDuJeu(tranche: number, molette: number): Page {
  return page('parapluie', { tranche }, molette, (p, d) => {
    const m = (rang: number): number => valeurDe(p, { tranche, rang, id: 'macro.valeur' });
    const energie = valeurDe(p, { tranche, rang: 0, id: 'motif.energie' });
    const main = tranche === BATTERIE ? d.energie * MOITIE : 0;
    return {
      v: [
        dansLaCourse(moletteDe('parapluie', 0), energie + main),
        valeurDe(p, { tranche, rang: 0, id: 'motif.relance' }),
        Math.round(((m(0) - MOITIE) * 24) / MOITIE),
        Math.round(m(5)),
      ],
    };
  });
}

// --- Le mixage ------------------------------------------------------------------------------------

export function pageDuVolume(p0: Projet, tranche: number): Page | null {
  const place = placeDeLaTranche(p0, tranche);
  if (place === null) return pageDuGeneral(tranche === GENERAL ? 0 : tranche === RETOUR_ECHO ? 2 : 3);
  const premiere = place > 4 ? 4 : 0;
  return pageDesBougies(premiere, place - 1 - premiere);
}
/** Quatre bougies, celles des places 1 à 4 ou 5 à 8 ; une place sans piste n'est qu'une ombre. */
export function pageDesBougies(premiere: 0 | 4, molette: number): Page {
  return page('bougies', { tranche: premiere }, molette, (p, d) => {
    const l = lesPistes(p);
    const quatre = [0, 1, 2, 3].map((i) => l[premiere + i]?.tranche);
    return {
      v: quatre.map((t, i) =>
        t === undefined
          ? 0
          : dansLaCourse(moletteDe('bougies', i), valeurDe(p, { tranche: t, rang: 0, id: 'tranche.volume' })),
      ),
      premiere,
      coupees: quatre.map((t) => (t !== undefined && d.entendues[t] === false ? 1 : 0)),
      pistes: l.map((x) => nomDe(p, x.tranche)),
      niveaux: quatre.map((t) => (t === undefined ? 0 : (d.niveaux[t] ?? 0))),
    };
  });
}
function espace(a: Adresse, molette: number): Page {
  const ids = (['pano', 'largeur', 'envoi_echo', 'envoi_reverbe'] as const).map((n) => reglage(`tranche.${n}`));
  return page('phare', a, molette, (p, d) => ({
    v: ids.map((r, i) => lire('phare', i, { p, tranche: a.tranche, rang: 0 }, r)),
    piste: nomDe(p, a.tranche),
    force: d.niveaux[a.tranche] ?? 0,
  }));
}
function pageDuGeneral(molette: number): Page {
  return page('plafond', { tranche: GENERAL }, molette, (p, d) => {
    const volume = (tranche: number): number =>
      dansLaCourse(moletteDe('plafond', 0), valeurDe(p, { tranche, rang: 0, id: 'tranche.volume' }));
    return {
      v: [
        volume(GENERAL),
        Number(valeurDe(p, { tranche: GENERAL, rang: 0, id: 'general.plafond' }).toFixed(1)),
        volume(RETOUR_ECHO),
        volume(RETOUR_REVERBE),
      ],
      niveaux: [GENERAL, RETOUR_ECHO, RETOUR_REVERBE].map((t) => d.niveaux[t] ?? 0),
    };
  });
}
/** Qui joue : un bras par piste. */
export function pageDesPistes(tranche: number, molette: number): Page {
  return page('bras-pistes', { tranche: -1 }, molette, (p, d) => {
    const l = lesPistes(p);
    const ici = Math.max(
      l.findIndex((x) => x.tranche === tranche),
      0,
    );
    const seule = valeurDe(p, { tranche, rang: 0, id: 'tranche.solo' });
    return {
      v: [
        ici,
        dansLaCourse(moletteDe('bras-pistes', 1), valeurDe(p, { tranche, rang: 0, id: 'tranche.volume' })),
        seule,
        8,
      ],
      noms: l.map((x) => nomDe(p, x.tranche)),
      coupees: l.map((x) => (d.entendues[x.tranche] === false ? 1 : 0)),
    };
  });
}

// --- Sous le grand dessin, sur l'iPad ---------------------------------------------------------------

/** Qui joue : un bras sur chaque nom. « tranche » : la piste choisie. */
export function quiJoue(p: Projet, d: Direct, tranche: number, joue: boolean): Readonly<Record<string, unknown>> {
  const l = lesPistes(p).map((x) => x.tranche);
  return {
    noms: l.map((t) => nomDe(p, t)),
    coupees: l.map((t) => (d.entendues[t] === false ? 1 : 0)),
    choisie: l.indexOf(tranche),
    joue: joue ? 1 : 0,
  };
}
/** Où l'on en est : la scène, ce qu'il en reste, celle qui vient. Sans suivante, la scène tourne, ou le morceau finit. */
export const ouOnEnEst = (m: Moment, joue: boolean): Readonly<Record<string, unknown>> => ({
  ici: m.scene,
  avance: m.avance,
  reste: m.reste,
  suit: m.suivante ?? -1,
  sinon: m.quoi === 'boucle' ? 'LOOP' : 'END',
  joue: joue ? 1 : 0,
});

/** Le dernier réglage qu'on a touché, pour l'écran du son. */
export interface Touche {
  readonly adresse: Adresse;
  readonly valeur: number;
}
/** Ce qui se règle sur un son : ni ses notes, ni sa place dans le morceau. */
const PAS_DU_SON = /^(pas|frappe|motif|scene|accord|morceau|arrangement)\./;
/** Une valeur et son unité, avec les seuls signes que ces lettres connaissent. */
const enMots = (r: Reglage, v: number): string => {
  const { texte, unite } = ecrire(r, v);
  return `${texte} ${unite}`.trim();
};
/** Le son choisi et ses huit molettes ; d'un kit, celles du fût choisi, ou du kit quand c'est lui qu'on règle. */
export function leSon(p: Projet, tranche: number, fut: number, t: Touche | null): Readonly<Record<string, unknown>> {
  const ici = t !== null && t.adresse.tranche === tranche && !PAS_DU_SON.test(t.adresse.id) ? t : null;
  const macro = ici?.adresse.id === 'macro.valeur';
  const duFut = kitDe(p, tranche) && !macro;
  const reglages = p.pistes[tranche]?.futs[fut]?.reglages ?? {};
  const huit = Array.from({ length: NOMBRES.macros }, (_, i) =>
    duFut
      ? Math.round(placeDesHuit(reglages, i as RangDesHuit) * 100)
      : Math.round(valeurDe(p, { tranche, rang: i, id: 'macro.valeur' })),
  );
  const noms = lesHuit(kitDe(p, tranche)).map((n, i) =>
    court((duFut ? '' : p.pistes[tranche]?.son.macros[i]?.nom) || n, 8),
  );
  const rangDuFut = ici === null ? -1 : HUIT_DU_FUT.findIndex((id) => id === ici.adresse.id);
  const tenue = ici === null ? -1 : macro ? ici.adresse.rang : duFut && ici.adresse.rang === fut ? rangDuFut : -1;
  const r = ici === null ? null : reglage(ici.adresse.id);
  return {
    nom: duFut ? court(`${nomDuFut(fut)} ${sonDuFut(p, tranche, fut).nom}`) : court(nomDuSon(p, tranche)),
    noms,
    huit,
    tenue,
    quoi: r === null ? '' : tenue >= 0 ? (noms[tenue] ?? '') : court(r.nom),
    // Une des huit se dit comme elle se voit, de 0 à 100 ; un autre réglage, dans son unité.
    combien: r === null || ici === null ? '' : tenue >= 0 ? String(huit[tenue] ?? 0) : enMots(r, ici.valeur),
    place: Math.max((placeDeLaTranche(p, tranche) ?? 1) - 1, 0),
  };
}
/** Les accords, et où l'on en est. « pas » : en doubles croches. */
export function lHarmonie(p: Projet, pas: number, joue: boolean): Readonly<Record<string, unknown>> {
  const suite = progression(p).map((a) => [a.nom, a.duree] as const);
  const total = suite.reduce((s, [, d]) => s + d, 0);
  let reste = total > 0 ? (pas / 4) % total : 0;
  let ici = 0;
  while (ici < suite.length - 1 && reste >= (suite[ici]?.[1] ?? 0)) reste -= suite[ici++]?.[1] ?? 0;
  return { suite, ici, avance: Math.min(reste / Math.max(suite[ici]?.[1] ?? 1, 0.25), 1), joue: joue ? 1 : 0 };
}

// --- Les effets d'une piste -------------------------------------------------------------------------

function pageDUnEffet(a: Adresse, module: string, nom: string): Page | null {
  const e = EFFETS_DESSINES[module];
  if (e === undefined) return null;
  const liens = e.molettes.map((m) =>
    m === null ? null : typeof m === 'string' ? { nom: m, dire: undefined } : { nom: m[0], dire: m[1] },
  );
  const molette = liens.findIndex((l) => l?.nom === nom);
  const noms = e.noms;
  const siens = noms === undefined ? {} : { noms: () => noms };
  const etat: Page['etat'] = (p, d) => {
    const o = { p, tranche: a.tranche, rang: a.rang };
    const v = liens.map((l, i) => (l === null ? 0 : lire(e.ecran, i, o, reglage(idDe(module, l.nom)), l.dire)));
    const fort = d.niveaux[a.tranche] ?? 0;
    const baisse = Math.abs(d.baisses[a.tranche]?.points[a.rang] ?? 0);
    const plus: Record<string, unknown> = { piste: pisteDe(e.ecran, p, a.tranche) };
    switch (module) {
      case 'echo': {
        const cale = valeurDe(p, { ...a, id: 'echo.synchro' }) === 1;
        plus['mot'] = cale ? fraction(valeurDe(p, { ...a, id: 'echo.temps_pas' })) : '';
        // Une note partie à l'instant peut être en avance sur la montre : le galet n'a pas encore touché l'eau.
        plus['age'] = Math.min(Math.max(note(nomDe(p, a.tranche), d.montre).age, 0), 64);
        break;
      }
      case 'chorus':
      case 'flanger':
      case 'phaser':
      case 'tremolo':
        // Elle tourne à la montre, morceau arrêté compris.
        plus['phase'] = d.montre * Math.min(v[module === 'chorus' || module === 'phaser' ? 1 : 0] ?? 1, 5);
        break;
      case 'gel':
        plus['gele'] = valeurDe(p, { ...a, id: 'gel.geler' }) === 1 ? PAS : -1;
        break;
      case 'egaliseur':
        plus['bandes'] = [fort, fort, fort, fort];
        break;
      case 'multibande':
        // Le quatrième arbre est la dose : il s'écrit de 0 à 100.
        Object.assign(plus, {
          bandes: [fort, fort, fort, fort],
          nombres: [undefined, undefined, undefined, Math.round(valeurDe(p, { ...a, id: 'multibande.quantite' }))],
          mot: 'MB',
        });
        break;
      case 'exciteur':
        plus['eclat'] = 0.35 + 0.65 * fort;
        break;
      case 'compresseur':
        Object.assign(plus, { entree: fort, retenu: baisse });
        break;
      case 'limiteur':
        Object.assign(plus, { entree: fort, retenu: Math.min(baisse / 6, 1) });
        break;
      case 'plugin': {
        const nomDuPlugin = p.pistes[a.tranche]?.effets[a.rang]?.plugin?.nom ?? 'PLUGIN';
        Object.assign(plus, { nom: court(nomDuPlugin, 10), noms: ['', '', '', 'MIX'], fort, depuis: 0, film: 0 });
        break;
      }
      default:
        plus['force'] = fort;
    }
    return { v, ...plus };
  };
  return page(e.ecran, a, molette >= 0 ? molette : (e.aussi?.[nom] ?? -1), etat, siens);
}
/** Des doubles croches en fraction de ronde : 6, « 3/8 ». */
function fraction(pas: number): string {
  let [n, d] = [Math.round(pas), PAS];
  while (n % 2 === 0 && d > 1) [n, d] = [n / 2, d / 2];
  return `${n}/${d}`;
}

/** Le lampion de chaque sorte d'effet ; la famille de ceux qu'il ne nomme pas. */
export const LAMPIONS: Readonly<Record<string, number>> = {
  echo: 1,
  grains: 2,
  gel: 2,
  resonateur: 2,
  reverbe: 3,
  largeur: 3,
  chorus: 4,
  rotatif: 4,
  flanger: 5,
  phaser: 6,
  tremolo: 6,
  vibrato: 6,
  hachoir: 6,
  egaliseur: 7,
  exciteur: 7,
  fx_filtre: 8,
  anneau: 8,
  compresseur: 9,
  limiteur: 9,
  multibande: 9,
  porte: 10,
  pompe: 11,
  distorsion: 12,
  saturation: 12,
  pli: 12,
  plugin: 12,
  bits: 13,
};
export function pageDeLaChaine(tranche: number, emplacement: number, molette: number): Page {
  return page('lampions', { tranche }, molette, (p) => {
    const effets = (tranche < 5 || tranche > GENERAL ? p.pistes[tranche] : null)?.effets ?? [];
    const chaine = Array.from({ length: NOMBRES.emplacements }, (_, i) => {
      const e = effets[i];
      if (e === null || e === undefined) return [0, 0, 0, 1];
      const melange = reglageDeMelange(e.sorte);
      const part = melange === null ? 100 : Math.round(valeurParmi(e.reglages, melange));
      return [LAMPIONS[e.sorte] ?? 1, 70, part, valeurDe(p, { tranche, rang: i, id: 'emplacement.actif' })];
    });
    const [sorte = 0, dose = 0, part = 0] = chaine[emplacement] ?? [];
    return { v: [emplacement + 1, sorte, dose, part], chaine, nom: nomDe(p, tranche), piste: CHOISIE };
  });
}
const reglageDeMelange = (module: string): Reglage | null =>
  EFFETS_DESSINES[module] === undefined ? null : reglage(idDe(module, 'melange'));

// --- Le morceau -----------------------------------------------------------------------------------

/** « visee » : la scène qu'on est en train de choisir ; sans rien, celle qui vient. */
export function pageDesScenes(rang: number, molette: number, visee?: number): Page {
  return page('roue', { tranche: 0 }, molette, (p, d) => {
    const v = (id: 'scene.cycle' | 'scene.energie'): number => Math.round(valeurDe(p, auMorceau(id, rang)));
    return {
      v: [
        // Une scène qu'on vient d'ôter peut être encore celle qui suit : le moteur ne le sait qu'à l'image d'après.
        Math.min(visee ?? d.suivante ?? d.scene, nomsDesScenes(p).length - 1),
        valeurDe(p, auMorceau('morceau.depart')),
        v('scene.cycle'),
        v('scene.energie'),
      ],
      noms: nomsDesScenes(p),
      joue: Math.min(d.scene, nomsDesScenes(p).length - 1),
      fait: d.faites,
    };
  });
}
/** Les scènes à la suite : des pierres dans un gué. */
export function pageDeLOrdre(rang: number, molette: number): Page {
  return page('gue', { tranche: 0 }, molette, (p, d) => {
    const noms = nomsDesScenes(p);
    const mesures = (k: number): number => valeurDe(p, auMorceau('scene.cycle', k));
    const ici = Math.min(rang, noms.length - 1);
    return {
      v: [ici + 1, ici + 1, 1, mesures(ici)],
      ordre: noms.map((_, k) => [k + 1, 1, mesures(k)]),
      scenes: noms,
      ici: Math.min(d.scene, noms.length - 1) + 1,
      fois: 0,
      part: d.reste <= 1,
    };
  });
}
const temps = (molette: number): Page =>
  page('metronome', { tranche: 0 }, molette, (p) => ({
    v: (['morceau.tempo', 'morceau.swing', 'morceau.tonique', 'morceau.mode'] as const).map((id, i) =>
      lire('metronome', i, { p, ...auMorceau(id) }, reglage(id)),
    ),
  }));
const horloge = (molette: number): Page =>
  page('coucou', { tranche: 0 }, molette, (p) => {
    const envoi = valeurDe(p, auMorceau('morceau.envoi_horloge'));
    return { v: [valeurDe(p, auMorceau('morceau.horloge')), envoi, 0, envoi], recue: true };
  });
/** Un nom qu'on change : la plume. */
export function pageDUnNom(cible: Nommable, nom: string): Page {
  const quoi = { projet: 0, scene: 1, piste: 2, son: 3, macro: 3 }[cible.quoi];
  const lettres = [...nom.slice(0, 12)];
  const derniere = (lettres.at(-1) ?? ' ').toUpperCase();
  return page('plume', { tranche: 0 }, -1, () => ({
    v: [
      Math.max(lettres.length, 1),
      Math.max((moletteDe('plume', 1)?.choix ?? []).indexOf(derniere), 0),
      /[a-z]/.test(nom) ? 1 : 0,
      quoi,
    ],
    nom:
      court(nom) === ''
        ? ' '
        : nom
            .normalize('NFD')
            .replace(/[^A-Za-z0-9 ]/g, '')
            .slice(0, 12),
  }));
}

/** Ce qu'on tient en jouant : le mobile des quatre faders, les deux rubans des huit pads. */
const DU_LIVE: Readonly<Record<EffetDuLive, readonly [ecran: 'mobile' | 'ruban' | 'ruban2', molette: number]>> = {
  filtre: ['mobile', 0],
  echo: ['mobile', 1],
  reverbe: ['mobile', 2],
  distorsion: ['mobile', 3],
  roulement: ['ruban', 0],
  gel: ['ruban', 1],
  hachoir: ['ruban', 2],
  infini: ['ruban', 3],
  break: ['ruban2', 0],
  bits: ['ruban2', 1],
  flanger: ['ruban2', 2],
  grains: ['ruban2', 3],
};
export function pageDuLive(effet: EffetDuLive): Page {
  const [ecran, molette] = DU_LIVE[effet];
  const quatre = (Object.keys(DU_LIVE) as EffetDuLive[]).filter((e) => DU_LIVE[e][0] === ecran);
  return page(ecran, { tranche: GENERAL }, molette, (p, d) => {
    const v = [0, 0, 0, 0];
    for (const e of quatre) v[DU_LIVE[e][1]] = Math.round((d.doses[e] ?? 0) * 100);
    const noms = nomsDesScenes(p);
    return { v, scene: noms[d.scene] ?? '', suite: noms[d.suivante ?? d.scene] ?? '', reste: Math.max(d.reste, 1) };
  });
}

/** Ce qui entre du dehors (piste.entree) : la prise, et sur son câble le gain et le côté. */
const lEntree = (a: Adresse, molette: number): Page =>
  page('prise', a, molette, (p, d) => {
    const lu = (id: 'piste.entree_gain' | 'piste.entree_cote'): number => {
      const r = reglage(id);
      return 100 * versNorme(r, valeurDe(p, { ...a, id }));
    };
    return {
      v: [lu('piste.entree_gain'), lu('piste.entree_cote'), 50, 50],
      nom: 'INPUT',
      noms: ['GAIN', 'SIDE', '', ''],
      fort: d.niveaux[a.tranche] ?? 0,
      depuis: 0,
      film: 0,
    };
  });

// --- D'une adresse à sa page ----------------------------------------------------------------------

const rang = (nom: string, ...noms: readonly string[]): number => noms.indexOf(nom);

/** Le dessin du réglage de cette adresse ; null : aucun ne le montre (il s'annonce autrement, ou pas du tout). */
export function pageDe(p: Projet, a: Adresse): Page | null {
  const r = reglage(a.id);
  const { module, court: nom, prefixe } = r;
  const kit = kitDe(p, a.tranche);
  switch (module) {
    case 'osc':
      return rang(nom, 'table', 'position', 'torsion', 'quantite') >= 0
        ? table(a, prefixe, rang(nom, 'table', 'position', 'torsion', 'quantite'))
        : source(a, prefixe, rang(nom, 'onde', 'unisson', 'ecart'));
    case 'melange':
      if (/^(jeu|glisse)/.test(nom)) return voix(a, nom === 'jeu' ? 0 : 1);
      if (/^bruit/.test(nom)) return filtre(a, 'filtre1', 3);
      return source(a, 'osc1', nom.startsWith('sub') ? 3 : -1);
    case 'ampli':
      if (nom === 'velocite' || nom === 'molette') return voix(a, nom === 'velocite' ? 2 : 3);
      return nom === 'longueur' ? macro({ ...a, id: 'macro.valeur', rang: 5 }, p) : enveloppe(a, 'env_ampli', -1);
    case 'filtre':
      return filtre(a, prefixe, rang(nom, 'coupure', 'reso', 'saturation'));
    case 'filtres':
      return filtre(a, 'filtre1', -1);
    case 'enveloppe':
      return enveloppe(a, prefixe, rang(nom, 'attaque', 'declin', 'maintien', 'relache'));
    case 'lfo':
      return lfo(a, prefixe, nom === 'forme' ? 0 : /vitesse|synchro|division/.test(nom) ? 1 : -1);
    case 'fil':
      return pageDUnFil(a.tranche, a.rang, nom === 'courbe' ? 3 : nom === 'quantite' ? 2 : -1);
    case 'macro':
      return macro(a, p);
    case 'fut_huit':
      return pageDUnFut(
        a.tranche,
        a.rang,
        rang(nom, 'accord', 'couleur', 'saturation', 'bruit', 'claque', 'declin', 'largeur', 'espace'),
      );
    case 'fut_echantillon':
      return sample(a, rang(nom, 'debut', 'fin', 'sens', 'niveau'));
    case 'fut':
    case 'fut_corps':
    case 'fut_claque':
    case 'fut_bruit':
    case 'fut_couleur': {
      if (nom === 'volume' || nom === 'pano') return pageDesFuts(a.tranche, a.rang, nom === 'volume' ? 2 : 3);
      if (nom === 'modele') return pageDesFuts(a.tranche, a.rang, 1);
      const reglages = p.pistes[a.tranche]?.futs[a.rang]?.reglages ?? {};
      return pageDUnFut(
        a.tranche,
        a.rang,
        [0, 1, 2, 3, 4, 5, 6, 7].findIndex((i) => montrePar(reglages, i as RangDesHuit) === a.id),
      );
    }
    case 'fut_jeu':
      return nom === 'longueur' ? pageDUneFrappe(a.tranche, rangDeFrappe(a.rang, 0), 1) : null;
    case 'tranche':
      if (nom === 'volume') return pageDuVolume(p, a.tranche);
      if (nom === 'muet' || nom === 'solo') return null;
      return placeDeLaTranche(p, a.tranche) === null
        ? null
        : espace(a, rang(nom, 'pano', 'largeur', 'envoi_echo', 'envoi_reverbe'));
    case 'piste':
      return nom.startsWith('entree') ? lEntree(a, rang(nom, 'entree_gain', 'entree_cote')) : null;
    case 'general':
      return pageDuGeneral(nom === 'continu' ? -1 : 1);
    case 'emplacement':
      return pageDeLaChaine(a.tranche, a.rang, 0);
    case 'motif':
      if (nom === 'energie' || nom === 'relance') return pageDuJeu(a.tranche, nom === 'energie' ? 0 : 1);
      if (!kit && (sorteDe(p, a.tranche) === 'arpege' || nom === 'sens' || nom === 'humain') && nom !== 'longueur')
        return arpege(a, rang(nom, 'sens', 'octaves', 'division', 'humain'));
      return motif(a, rang(nom, 'longueur', 'division', 'swing', 'octave'));
    case 'pas':
      return rang(nom, 'chance', 'roulement', 'decalage', 'glisse') >= 0
        ? pageDUnPas(a.tranche, a.rang, rang(nom, 'chance', 'roulement', 'decalage', 'glisse'), 'nid')
        : pageDUnPas(a.tranche, a.rang, nom === 'degre' ? 1 : rang(nom, 'actif', 'note', 'duree', 'velocite'));
    case 'frappe':
      return pageDUneFrappe(
        a.tranche,
        a.rang,
        nom === 'actif' ? 0 : nom === 'velocite' ? 2 : nom === 'roulement' ? 3 : -1,
      );
    case 'accord':
      return pageDUnAccord(a.rang, 1 + rang(nom, 'fondamentale', 'qualite', 'renversement'));
    case 'scene':
      if (nom === 'cycle') return pageDeLOrdre(a.rang, 3);
      return nom === 'energie' ? pageDesScenes(a.rang, 3) : null;
    case 'morceau':
      if (nom === 'horloge' || nom === 'envoi_horloge') return horloge(nom === 'horloge' ? 0 : 1);
      if (nom === 'depart' || nom === 'nb_scenes') return pageDesScenes(0, nom === 'depart' ? 1 : -1);
      if (nom === 'nb_accords' || nom === 'septiemes') return pageDUnAccord(0, -1);
      return temps(rang(nom, 'tempo', 'swing', 'tonique', 'mode'));
    default:
      return pageDUnEffet(a, module, nom);
  }
}
/** La page d'un effet qu'on vient de poser, aucune molette allumée. */
export const pageDeLEffet = (tranche: number, emplacement: number, sorte: string): Page | null =>
  pageDUnEffet({ tranche, rang: emplacement, id: 'emplacement.actif' }, sorte, '');
/** Celle d'un réglage tel qu'il voyage vers le moteur. */
export function pageDuCode(p: Projet, tranche: number, rangDuReglage: number, code: number): Page | null {
  const r = reglageDeCode(code);
  return r === undefined ? null : pageDe(p, { tranche, rang: rangDuReglage, id: r.id });
}
/** Le nom d'un fût, écrit court. */
export const nomDuFut = (fut: number): string => FUTS[fut] ?? '';

// --- Pour l'établi : ce que la mini-fenêtre du Mac ne montre pas ------------------------------------

/** Toutes les pistes d'un coup, elle en chandelier (S440). « decalage » : de combien on vient de les bouger ensemble, en
 * dB ; les volumes du projet l'ont déjà, le dessin l'écrit et le rajoute. */
export function pageDuMixage(tranche: number, molette: number, decalage = 0): Page {
  return page('bras-mixage', { tranche: -1 }, molette, (p, d) => {
    const l = lesPistes(p).map((x) => x.tranche);
    const lu = (t: number, id: 'tranche.volume' | 'tranche.pano'): number => valeurDe(p, { tranche: t, rang: 0, id });
    const volume = (t: number): number => dansLaCourse(moletteDe('bras-mixage', 1), lu(t, 'tranche.volume')) - decalage;
    return {
      v: [Math.max(l.indexOf(tranche), 0), volume(tranche), Math.round(lu(tranche, 'tranche.pano')), decalage],
      noms: l.map((t) => nomDe(p, t)),
      volumes: l.map(volume),
      panos: l.map((t) => lu(t, 'tranche.pano')),
      coupees: l.map((t) => (d.entendues[t] === false ? 1 : 0)),
    };
  });
}

/** Un bras par piste, comme « pageDesPistes », et ce que valent vraiment SOLO et ARMS (S441) : un kit est seul aussi par
 * un de ses fûts ; « bras » : jusqu'à quelle place les pistes jouent. */
export function pageDesBras(tranche: number, molette: number, seule: boolean, bras: number): Page {
  const pistes = pageDesPistes(tranche, molette);
  return {
    ...pistes,
    etat: (p, d) => {
      const e = pistes.etat(p, d);
      return { ...e, v: [e.v[0] ?? 0, e.v[1] ?? 0, seule ? 1 : 0, bras] };
    },
  };
}
/** Un pas où elle a les bras posés : ce que montre la relance que personne ne tient. */
const BRAS_POSES = 10.35;
/** FILL : la relance qu'on tient, ou la prochaine ; « fill » : de 0 à 3. */
export const pageDeLaRelance = (fill: number, tenue: boolean): Page =>
  page('bras-relance', { tranche: BATTERIE }, 0, () => ({ v: [fill + 1, 0, 0, 0] }), {
    pas: (_, d) => (tenue ? d.pas : BRAS_POSES),
  });
/** Une vue du morceau : qui joue, dans quelle scène, avec quelle énergie (celle de la régie). « aurore » veut aussi le
 * spectre, que son écran lui donne. */
export const pageDUneVue = (ecran: string): Page =>
  page(ecran, { tranche: -1 }, -1, (p, d) => {
    const lu = lireLe();
    const jouent = lu?.scenes[d.scene]?.jouent ?? [];
    const nb = Math.max(jouent.length, 1);
    const combien = jouent.reduce((s, x) => s + x, 0) / nb;
    const energie = 0.1 + 0.65 * combien + valeurDe(p, auMorceau('scene.energie', d.scene)) / 100 + d.energie / 4;
    return {
      v: [0, 0, 0, 0],
      nb,
      jouent,
      energie: Math.min(Math.max(energie, 0), 1),
      scenes: [nomsDesScenes(p)[d.scene] ?? ''],
    };
  });

// --- L'établi : choisir un son, et celle qui le joue (S420) -------------------------------------------

/** Où est le son d'une piste dans la carte du ciel : ce qu'en dit la sonothèque, que rien ici ne connaît. */
export interface AuCiel {
  /** Le rang de sa famille, dans l'ordre de FAMILLES (modele/sons.ts), qui est celui du dessin. */
  readonly famille: number;
  /** Son rang dans sa famille. */
  readonly rang: number;
  /** Le numéro de sa variation ; 0 : l'original. */
  readonly variation: number;
  readonly nom: string;
  /** Combien de sons a chaque famille. */
  readonly sons: readonly number[];
}
export function pageDuCiel(tranche: number, ou: (p: Projet) => AuCiel): Page {
  return page('ciel', { tranche }, undefined, (p) => {
    const c = ou(p);
    const volume = valeurDe(p, { tranche, rang: 0, id: 'tranche.volume' });
    return {
      v: [
        c.famille,
        c.rang,
        dansLaCourse(moletteDe('ciel', 2), c.variation),
        dansLaCourse(moletteDe('ciel', 3), volume),
      ],
      nom: court(c.nom),
      piste: nomDe(p, tranche),
      sons: c.sons,
    };
  });
}

/** Les bras posés : elle attend. */
const MUETTES = [
  { p: 0, n: 65, l: 0, f: 0 },
  { p: 8, n: 86, l: 0, f: 0 },
];
/** Au bout de tant de pas, la note jouée à la main est retombée. */
const RETOMBE = 7;
/** Elle joue de cet instrument (« joue-piano »… : etabli/pistes/loi.ts dit lequel) : les notes de la lecture ; à l'arrêt,
 * celle qu'on vient de jouer, puis elle attend. « joue » : la lecture tourne-t-elle ? */
export function pageDeQuiJoue(tranche: number, ecran: string, joue: () => boolean): Page {
  const derniere = (p: Projet, d: Direct): Derniere => note((placeDeLaTranche(p, tranche) ?? 1) - 1, secondes(d.pas));
  const aLaMain = (p: Projet, d: Direct): Derniere | null => {
    const n = derniere(p, d);
    return n.age < RETOMBE ? n : null;
  };
  return page(
    ecran,
    { tranche },
    undefined,
    (p, d) => {
      const n = aLaMain(p, d);
      const une = n === null ? MUETTES : [0, 7].map((x) => ({ p: 0, n: n.n + x, l: 3, f: 0.95 }));
      return {
        v: [0, 0, 0, 0],
        piste: nomDe(p, tranche),
        son: court(nomDuSon(p, tranche)),
        notes: joue() ? mesureDe(tranche) : une,
      };
    },
    { pas: (p, d) => (joue() ? d.pas : (aLaMain(p, d)?.age ?? 0)) },
  );
}

/** Le boulier de SOUND · TUNE (etabli/ecrans/boulier.ts, qui n'est pas au Pupitre) : l'accord et le niveau des trois
 * oscillateurs, et comment ils se mêlent. « osc » : celui qu'on règle, de 0 à 2. */
export function pageDuBoulier(tranche: number, osc: number): Page {
  return page('boulier', { tranche, rang: osc }, undefined, (p) => {
    const v = (id: IdReglage): number => Math.round(valeurDe(p, { tranche, rang: 0, id }));
    const tous = ([1, 2, 3] as const).map((n) => [
      v(`osc${n}.demi_tons`),
      v(`osc${n}.fin`),
      v(`osc${n}.actif`) === 0 ? 0 : v(`melange.osc${n}`),
    ]);
    return { v: [...(tous[osc] ?? [0, 0, 0]), v('melange.mode')], osc, tous };
  });
}

/** Le type que montre la flûte pour une qualité de l'app (trente et une, dans les douze du dessin), et, à l'envers, la
 * première qualité de chaque type : ce qu'écrit l'établi quand on tourne TYPE (S431). */
export const TYPES_DE_LA_FLUTE = 12;
export const typeDeLaQualite = (qualite: number): number => QUALITES[qualite] ?? 0;
export const qualiteDuType = (type: number): number => Math.max(QUALITES.indexOf(type), 0);

// --- L'établi : SONG (S442) ----------------------------------------------------------------------------

/** Les morceaux du dossier sur leur étagère. « v » : le rang du choisi dans la liste rangée, et l'ordre. */
export function pageDesDisques(
  rang: number,
  tri: number,
  morceaux: readonly Readonly<Record<'nom' | 'ton', string> & Record<'tempo' | 'minutes', number>>[],
  ouvert: string,
): Page {
  return page('disques', { tranche: 0 }, -1, () => ({ v: [rang, tri, 0, 0], morceaux, ouvert }));
}
/** La plume à une place de ce nom. « quoi » : le morceau, la scène, la piste, le son. */
export function pageDeLaPlume(nom: string, place: number, petites: boolean, quoi: number): Page {
  const signes = moletteDe('plume', 1)?.choix ?? [];
  const ici = ([...nom][place - 1] ?? ' ').toUpperCase();
  return page('plume', { tranche: 0 }, -1, () => ({
    v: [place, Math.max(signes.indexOf(ici), 0), petites ? 1 : 0, quoi],
    nom,
  }));
}
/** La lumière de la page : BRIGHT, DIM, SLEEP. */
export const pageDeLaLumiere = (clair: number, repos: number, veille: number): Page =>
  page('reverbere', { tranche: 0 }, -1, () => ({ v: [clair, repos, veille, 0] }));
