// D'un fichier de son à ce que joue un bras, sans écran :
//
//   sonDuFichier      un instrument : le fichier à la place de son premier oscillateur, à la hauteur qu'on y entend
//   futDuFichier      un fût : une minute au plus (futs, « Un sample »)
//   boucleDuFichier   un bras de type LOOP : coupée en huit, au tempo du morceau
//   chopDuFichier     un instrument dont chaque touche joue une tranche du fichier, et les pas qui le rejouent (decoupe.ts)
//   sonDuLab          un son fait au Lab, tel que le moteur l'a relu (contrats/IMPORT.md, « Un son du Lab »)
import { NOMBRES } from '../../../gen/registre';
import {
  deBase64,
  ecrireSonLab,
  FREQUENCE_VRAIE,
  lireSonLab,
  poidsPour,
  SAMPLE_SECONDES_MAX,
  SON_VIDE,
  versBase64,
  type Boucle,
  type Echantillon,
  type Fil,
  type FichierSon,
  type Reglages,
  type Sorte,
} from '../../../modele';
import { SampleRefuse, tailler, type Sons } from '../../ecrans/batterie/sample';
import type { Motif } from '../../ecrans/pas/motifs';
import { auxCoups, ecrireDecoupe, enEntiers, poser, PREMIERE, type Decoupe } from './decoupe';
import { crete, doser, enDb, etirer, force, hauteur, refaire, trancher } from './onde';

/** Ce qu'un instrument garde d'un fichier, en secondes : serré, deux mégaoctets du morceau en stéréo (etat/serre.svelte.ts). */
export const SECONDES = SAMPLE_SECONDES_MAX;
/** La crête où l'on ramène un fichier, et de combien on monte au plus un son enregistré très bas, en dB. */
const [HAUT, MONTE] = [-0.5, 24];
/** Où s'entend une note seule, et une boucle entière, à côté des sons de l'app (−23 LUFS chacun), en dB. */
export const UNE_NOTE = -23.5;
const UNE_BOUCLE = -21;
/** Là où joue chaque type de bras. */
const REGISTRES: Readonly<Record<Sorte, number>> = { accords: 60, basse: 36, arpege: 60, melodie: 72, batterie: 60 };
const DO3 = 60;

/** Un instrument tout neuf qui porte ce son. */
export const fiche = (nom: string, note: number, reglages: Reglages, octets: Uint8Array): FichierSon => ({
  nom,
  famille: 'textures',
  caracteres: [],
  description: '',
  auteur: '',
  note,
  ds: '',
  pousseDe: '',
  son: { ...SON_VIDE, reglages, sample: { nom: nom.slice(0, 80), boucle: 0, envers: 0, octets: versBase64(octets) } },
  futs: null,
  effets: [],
  tranche: {},
});

/** Il se laisse finir quand on lâche la touche : un coup de charley, un stab. En ms. */
const relacher = (ms: number): number => Math.round(Math.min(Math.max(ms / 2, 80), 1500));
/** Le volume d'un son ramené à sa crête : celui des sons de l'app, ou, « telle », celui qu'il avait. */
const leVolume = (avant: Sons, pret: Sons, vise: number, telle: boolean): number =>
  enPourCent(telle ? enDb(crete(avant)) - enDb(crete(pret)) : vise - force(pret));
export const aLaCrete = (s: Sons): Sons => doser(s, Math.min(HAUT - enDb(crete(s)), MONTE));

/** Une table d'ondes, comme les synthés les rangent : des cycles de 2048 trames bout à bout, 256 au plus. */
const [CYCLE, CYCLES_MAX] = [2048, 256];
/** Un fichier n'en est une que si chaque cycle ressemble au suivant : une prise dont la durée tombe juste n'en est pas une. */
function estUneTable({ voies: [x] }: Sons): boolean {
  if (x === undefined || x.length === 0 || x.length % CYCLE !== 0 || x.length > CYCLE * CYCLES_MAX) return false;
  let [pareil, tout] = [0, 0];
  for (let i = CYCLE; i < x.length; i++) {
    const [a, b] = [x[i - CYCLE] ?? 0, x[i] ?? 0];
    pareil += a * b;
    tout += (a * a + b * b) / 2;
  }
  return x.length === CYCLE || pareil > 0.6 * tout;
}
/** Ses cycles restent tels quels, trame pour trame : la hauteur de la touche en vient. Il se lit en table d'ondes. */
function tableDuFichier(sons: Sons, nom: string, note: number): FichierSon {
  const [x = new Float32Array()] = aLaCrete(sons).voies;
  const octets = new Uint8Array(enEntiers({ frequence: FREQUENCE_VRAIE, voies: [x] }).x.buffer);
  const racine = 69 + 12 * Math.log2(FREQUENCE_VRAIE / CYCLE / 440);
  const zone = { racine, derniere: 127, tete: x.length, boucle: 0, octets };
  // Sa force : celle de ses cycles joués au do du milieu, une demi-seconde au moins.
  const fois = Math.max(Math.ceil((64 * CYCLE) / x.length), 1);
  const tenue = Float32Array.from({ length: x.length * fois }, (_, i) => x[(CYCLE * Math.floor(i / CYCLE / fois) + (i % CYCLE)) % x.length] ?? 0); // prettier-ignore
  const reglages = {
    'env_ampli.attaque': 0,
    'env_ampli.relache': 200,
    'ampli.volume': enPourCent(
      UNE_NOTE - force(refaire({ frequence: 261.63 * CYCLE, voies: [tenue] }, FREQUENCE_VRAIE)),
    ),
    'ampli.velocite': 50,
    'nuage.lecture': 2,
  };
  return fiche(nom, note, reglages, ecrireSonLab({ nom, canaux: 1, zones: [zone], cycle: CYCLE }));
}

/** « sorte » : le bras qui le prend. Sa note est la bonne, à l'octave de ce bras : une cloche sur une basse reste une cloche, au
 * lieu de descendre de trois octaves. Un son sans hauteur s'y entend tel quel, au milieu. */
export function sonDuFichier(
  sons: Sons,
  nom: string,
  sorte: Sorte = 'accords',
  telle = false,
): { readonly son: FichierSon; readonly coupe: boolean } {
  if (crete(sons) > 0.0003 && estUneTable(sons))
    return { coupe: false, son: tableDuFichier(sons, nom, REGISTRES[sorte]) };
  // Du silence avant, une minute après : on n'en refait que ce qui peut servir.
  const court = trancher(sons, 0, Math.min(sons.voies[0]?.length ?? 0, Math.round((SECONDES + 20) * sons.frequence)));
  const refait = refaire(court, FREQUENCE_VRAIE);
  const pret = aLaCrete(refait);
  const { son, coupe } = tailler(pret, SECONDES);
  const octets = deBase64(son.octets);
  const trames = octets.length / 2 / son.canaux;
  const lue = hauteur(pret);
  const la = REGISTRES[sorte];
  const racine = lue === null ? la : lue + 12 * Math.round((la - lue) / 12);
  const zone = { racine, derniere: 127, tete: trames, boucle: 0, octets };
  return {
    coupe,
    son: fiche(
      nom,
      Math.round(racine),
      {
        // Le fichier a son attaque à lui.
        'env_ampli.attaque': 0,
        'env_ampli.relache': relacher((1000 * trames) / FREQUENCE_VRAIE),
        'ampli.volume': leVolume(refait, pret, UNE_NOTE, telle),
        'ampli.velocite': 50,
      },
      ecrireSonLab({ nom, canaux: son.canaux, zones: [zone] }),
    ),
  };
}
export const enPourCent = (db: number): number => Math.round(1000 * 10 ** (Math.min(db, 0) / 20)) / 10;

export interface Chop {
  readonly son: FichierSon;
  readonly d: Decoupe;
  /** Les pas qui le rejouent dans l'ordre, sur toute sa durée. */
  readonly pas: Motif;
}
/** Une, deux ou quatre mesures du fichier, à sa vitesse à lui, coupées à ses coups. Les pas, eux, suivent le tempo du morceau :
 * au même tempo, on retrouve le fichier ; plus vite, chaque tranche coupe la précédente. */
export function chopDuFichier(sons: Sons, nom: string, tempo: number, dit: Dit, telle = false): Chop {
  const duree = (sons.voies[0]?.length ?? 0) / sons.frequence;
  if (duree < 0.05) throw new SampleRefuse('vide');
  const m = mesuresDe(duree, tempo, dit);
  let [n, { secondes }] = [m.fois > 1 ? 16 / m.fois : 16 * m.mesures, m];
  while (secondes > SECONDES && n > 1) [n, secondes] = [n / 2, secondes / 2];
  const garde = trancher(sons, 0, Math.round(Math.min(secondes, SECONDES) * sons.frequence));
  if (crete(garde) < 0.0003) throw new SampleRefuse('vide');
  const refait = refaire(garde, FREQUENCE_VRAIE);
  const pret = aLaCrete(refait);
  const entier = enEntiers(pret);
  const d = { ...entier, coupes: auxCoups(entier, n, tempo) };
  return {
    d,
    pas: poser(d, n, tempo),
    son: fiche(
      nom,
      PREMIERE,
      {
        'env_ampli.attaque': 0,
        // Lâchée, une tranche va à son bout ; la suivante la coupe.
        'env_ampli.relache': 1500,
        'melange.jeu': 1,
        'sample.suivi': 0,
        'ampli.volume': leVolume(refait, pret, UNE_BOUCLE, telle),
        'ampli.velocite': 50,
      },
      ecrireDecoupe(d, nom),
    ),
  };
}

export function futDuFichier(sons: Sons, nom: string): { readonly echantillon: Echantillon; readonly coupe: boolean } {
  const { son, coupe } = tailler(sons);
  return { echantillon: { nom, ...son }, coupe };
}

// --- Une boucle ------------------------------------------------------------------------------------------------------

/** Ce qu'un fichier dit de lui-même : son tempo dans son nom, ses temps dans son en-tête (« acid », des boucles vendues en
 * paquets). */
export interface Dit {
  readonly tempo: number | null;
  readonly temps: number | null;
}
export function ceQuIlDit(nom: string, octets: Uint8Array): Dit {
  return { tempo: tempoDuNom(nom), temps: tempsDeLEnTete(octets) };
}
const [LENT, VITE] = [60, 200];
const plausible = (t: number): boolean => t >= LENT && t <= VITE;
/** « break_120bpm », « BPM 128 », « Top Loop 174 Am » : un nombre à part, entre 60 et 200. */
export function tempoDuNom(nom: string): number | null {
  const dit = /(\d{2,3}(?:[.,]\d+)?)[ _-]?bpm/i.exec(nom) ?? /bpm[ _-]?(\d{2,3}(?:[.,]\d+)?)/i.exec(nom);
  const seuls = [...nom.matchAll(/(?<![\p{L}\d.,])(\d{2,3})(?![\p{L}\d.,])/gu)].map((m) => Number(m[1]));
  const t = dit === null ? seuls.findLast(plausible) : Number(dit[1]?.replace(',', '.'));
  return t !== undefined && plausible(t) ? t : null;
}
/** Le nombre de temps que dit un WAV de ses boucles (« acid ») ; null : il n'en dit rien, ou que c'est un coup seul. */
export function tempsDeLEnTete(o: Uint8Array): number | null {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const mot = (i: number): string => String.fromCharCode(...o.subarray(i, i + 4));
  if (o.length < 12 || mot(0) !== 'RIFF' || mot(8) !== 'WAVE') return null;
  for (let i = 12; i + 8 <= o.length;) {
    const taille = v.getUint32(i + 4, true);
    if (mot(i) === 'acid' && taille >= 24 && i + 32 <= o.length) {
      const temps = v.getUint32(i + 20, true);
      return (v.getUint32(i + 8, true) & 1) === 0 && temps > 0 && temps <= 256 ? temps : null;
    }
    i += 8 + taille + (taille % 2);
  }
  return null;
}

/** Comment on lit une boucle, quand on ne s'en remet pas à elle : les temps qu'on compte dans tout son fichier (deux fois plus :
 * elle va deux fois moins vite), et d'où l'on part, en doubles croches. */
export interface Lecture {
  readonly temps: number;
  readonly depart: number;
}
/** Un temps au moins dans tout le fichier, et assez peu pour qu'on y entende encore quelque chose. */
const [PEU, BEAUCOUP] = [1, 256];
/** La même, « fois » plus vite (2 : X2, 0,5 : /2), partie « plus » doubles croches plus tard. Le départ fait le tour du
 * fichier : passé la fin, on est revenu au début. */
export function autrement({ temps, depart }: Lecture, fois: number, plus: number): Lecture {
  const t = Math.min(Math.max(temps / fois, PEU), BEAUCOUP);
  const tour = Math.max(Math.round(t * 4), 1);
  // Plus lente, le même endroit du fichier est deux fois plus loin.
  const d = Math.round((depart * t) / temps) + plus;
  return { temps: t, depart: ((d % tour) + tour) % tour };
}
/** D'où vient un son à soi, dans le morceau (Son.origine) : « fichiers/Loops/Break 174.wav », et comment on le lit quand on en a
 * décidé, « …//16+3 ». Un chemin n'a jamais deux barres de suite. */
const ORIGINE = 'fichiers/';
export const origineDe = (chemin: string, l?: Lecture): string =>
  ORIGINE + chemin + (l === undefined ? '' : `//${l.temps}+${l.depart}`);
export function lireOrigine(origine: string): { readonly chemin: string; readonly lecture: Lecture | null } | null {
  if (!origine.startsWith(ORIGINE)) return null;
  const [chemin = '', dite = ''] = origine.slice(ORIGINE.length).split('//');
  const [temps, depart] = dite.split('+').map(Number);
  const juste = temps !== undefined && depart !== undefined && temps > 0 && Number.isFinite(temps + depart);
  return { chemin, lecture: juste ? { temps, depart } : null };
}

export interface Mesures {
  readonly mesures: 1 | 2 | 4 | 8;
  /** Ce qu'on en garde, en secondes du fichier. */
  readonly secondes: number;
  /** Une boucle de moins d'une mesure se redit autant de fois. */
  readonly fois: number;
}
/** Combien de mesures dure cette boucle. Elle le dit elle-même ; sinon, celles qui la mettent le plus près du tempo du
 * morceau. Trois mesures en font deux, huit en font quatre (« plus » : huit, pour une prise). */
export function mesuresDe(secondes: number, tempo: number, dit: Dit, plus: 4 | 8 = 4): Mesures {
  // Une prise comptée sait ce qu'elle dure, à tout tempo du morceau, et quel que soit son nom.
  if (plus === 8 && dit.temps !== null) return mesuresPour(secondes, dit.temps, plus);
  const parTempo = dit.tempo === null ? null : (secondes * dit.tempo) / 60;
  // Un tempo écrit ne vaut que s'il tombe juste, à un huitième de temps près, ou si la boucle traîne une queue.
  const temps = parTempo !== null && parTempo > 0.9 ? parTempo : dit.temps;
  if (temps !== null && plausible((60 * temps) / secondes)) {
    const juste = Math.abs(temps - Math.round(temps)) < 0.13 ? Math.round(temps) : temps;
    const garde = [32, 16, 8, 4, 2, 1].find((x) => x <= 4 * plus && juste >= x) ?? 1;
    const s = (garde * secondes) / juste;
    return garde < 4
      ? { mesures: 1, secondes: s, fois: 4 / garde }
      : { mesures: (garde / 4) as Mesures['mesures'], secondes: s, fois: 1 };
  }
  const ecart = (x: number): number => Math.abs(Math.log2((60 * x) / secondes / tempo));
  const pres = [1, 2, 4, 8, 16, 32].toSorted((a, b) => ecart(a) - ecart(b))[0] ?? 4;
  if (pres < 4) return { mesures: 1, secondes, fois: 4 / pres };
  if (pres > 16) return { mesures: 4, secondes: secondes / 2, fois: 1 };
  return { mesures: (pres / 4) as 1 | 2 | 4, secondes, fois: 1 };
}

/** Tant de temps dans tout le fichier, quoi qu'il en dise : on en garde quatre mesures au plus ; huit, attrapée. */
export function mesuresPour(secondes: number, temps: number, plus: 4 | 8 = 4): Mesures {
  const juste = Math.abs(temps - Math.round(temps)) < 0.13 ? Math.max(Math.round(temps), 1) : Math.max(temps, 1);
  const garde = [32, 16, 8, 4, 2, 1].find((x) => x <= 4 * plus && juste >= x) ?? 1;
  const s = (garde * secondes) / juste;
  return garde < 4
    ? { mesures: 1, secondes: s, fois: 4 / garde }
    : { mesures: (garde / 4) as Mesures['mesures'], secondes: s, fois: 1 };
}
/** Combien de temps on compte dans tout le fichier, d'après ce qu'on en garde. */
export const tempsDe = (secondes: number, m: Mesures): number =>
  Math.round(((secondes * 4 * m.mesures) / m.fois / m.secondes) * 1e4) / 1e4;

const TRANCHES = NOMBRES.futs;
/** Ce que deux tranches partagent, pour qu'on n'entende pas la couture : la règle du moteur (lien/boucle.h). */
const COUTURE = 0.001;
/** Au-delà de ce poids en base 64, elle passe à 32 kHz : la même règle que lui. */
const POIDS = 1.5e6;
const doux = (x: number): number => x * x * (3 - 2 * x);

/** Ses huit tranches, au tempo du morceau et à sa hauteur à elle : elle s'étire au lieu de monter ou de descendre. « telle » :
 * à son niveau à elle, que rend le gain de ses fûts. */
export function boucleDuFichier(
  sons: Sons,
  nom: string,
  chemin: string,
  tempo: number,
  dit: Dit,
  lecture?: Lecture,
  telle = false,
): Boucle {
  const duree = (sons.voies[0]?.length ?? 0) / sons.frequence;
  if (duree < 0.05) throw new SampleRefuse('vide');
  const plus = telle ? 8 : 4;
  const m = lecture === undefined ? mesuresDe(duree, tempo, dit, plus) : mesuresPour(duree, lecture.temps, plus);
  const depart = lecture === undefined ? 0 : (lecture.depart * duree) / lecture.temps / 4;
  return enTranches(sons, m, tempo, { depart, telle, fichier: { nom, origine: origineDe(chemin, lecture) } });
}
interface EnPlus {
  /** D'où l'on part, en secondes : ce qui dépasse la fin reprend au début. */
  readonly depart?: number;
  readonly fichier?: Boucle['fichier'];
  /** Elle garde le niveau qu'elle a, et celui que lui rend son gain ; rien : elle prend celui d'une boucle de l'app. */
  readonly gain?: number;
  /** Elle s'entend au niveau qu'a le fichier. */
  readonly telle?: boolean;
}
/** À la vélocité 127, un fût rend son sample à cette part de lui-même (batterie::PLEIN du moteur). */
const PLEIN = 0.7;
function enTranches(
  sons: Sons,
  { mesures, secondes, fois }: Mesures,
  tempo: number,
  { depart = 0, fichier, gain, telle = false }: EnPlus,
): Boucle {
  const cible = (mesures * 240) / tempo;
  const [g, d] = sons.voies;
  const mono = d === undefined || (g?.every((x, i) => Math.abs(x - (d[i] ?? 0)) < 1 / 65_536) ?? true);
  const voies = mono ? sons.voies.slice(0, 1) : sons.voies.slice(0, 2);
  // Attrapée, ou une prise : la règle de CATCH, qui laisse le même son à huit mesures qu'à deux.
  const lourde =
    (cible * 48_000 * 2 * voies.length * 4) / 3 > (telle || gain !== undefined ? poidsPour(mesures) : POIDS);
  const frequence = lourde ? 32_000 : Math.min(Math.max(Math.round(sons.frequence), 32_000), 48_000);
  const gardee = tourner(
    { ...sons, voies },
    Math.round(depart * sons.frequence),
    Math.round(secondes * sons.frequence),
  );
  if (crete(gardee) < 0.0003) throw new SampleRefuse('vide');
  const total = Math.round(cible * frequence);
  const une = Math.round(total / fois);
  const tiree = etirer(refaire(gardee, frequence), une);
  // Telle quelle, on ne la baisse que si elle déborde des seize bits ; son gain le lui rend.
  const deborde = HAUT - enDb(crete(tiree));
  const niveau = telle ? Math.min(deborde, 0) : Math.min(UNE_BOUCLE - force(tiree), deborde, MONTE);
  const { voies: l } = gain === undefined ? doser(tiree, niveau) : tiree;
  const c = Math.round(COUTURE * frequence);
  const coupes = Array.from({ length: TRANCHES + 1 }, (_, k) => Math.round((k * total) / TRANCHES));
  const tranches = Array.from({ length: TRANCHES }, (_, k) => {
    const de = coupes[k] ?? 0;
    const trames = (coupes[k + 1] ?? 0) - de + c;
    const octets = new Uint8Array(2 * trames * l.length);
    const v = new DataView(octets.buffer);
    for (let i = 0; i < trames; i++) {
      const reste = trames - i;
      const fondu = i < c ? doux((i + 1) / c) : reste <= c ? 1 - doux(1 - (reste - 1) / c) : 1;
      for (const [w, x] of l.entries()) {
        const y = Math.round((x[(de + i) % une] ?? 0) * fondu * 32_767);
        v.setInt16(2 * (i * l.length + w), Math.min(Math.max(y, -32_768), 32_767), true);
      }
    }
    return versBase64(octets);
  });
  return {
    mesures,
    mesure: 0,
    tempo,
    frequence,
    canaux: l.length === 2 ? 2 : 1,
    gain: gain ?? (telle ? Math.min(-enDb(PLEIN) - niveau, 24) : 0),
    tranches,
    ...(fichier === undefined ? {} : { fichier }),
  };
}
/** « n » trames à partir de là, en tournant dans ce qui fait un compte rond de fois « n » : une queue ne s'y entend pas. */
function tourner(sons: Sons, de: number, n: number): Sons {
  const tout = sons.voies[0]?.length ?? 0;
  if (de === 0) return trancher(sons, 0, n);
  const tour = Math.max(Math.floor((tout + n * 0.02) / n) * n, Math.min(n, tout), 1);
  const la = ((de % tour) + tour) % tour;
  return {
    ...sons,
    voies: sons.voies.map((v) => Float32Array.from({ length: n }, (_, i) => v[(la + i) % tour] ?? 0)),
  };
}

/** Une boucle telle qu'elle est dans le morceau, ses huit tranches recollées. */
export interface Recollee {
  readonly sons: Sons;
  readonly mesures: number;
  readonly gain: number;
}
/** Les huit samples d'un bras LOOP, bout à bout : chacun déborde sur le suivant du temps d'une couture. */
export function recoller(tranches: readonly Echantillon[], mesures: number, gain: number): Recollee | null {
  const [une] = tranches;
  if (une === undefined || tranches.length !== TRANCHES) return null;
  const c = Math.round(COUTURE * une.frequence);
  const lues = tranches.map((t) => {
    const o = deBase64(t.octets);
    return { v: new DataView(o.buffer, o.byteOffset, o.byteLength), trames: Math.floor(o.length / 2 / une.canaux) };
  });
  const total = lues.reduce((n, t) => n + Math.max(t.trames - c, 0), 0);
  if (total < TRANCHES) return null;
  const voies = Array.from({ length: une.canaux }, () => new Float32Array(total));
  let ou = 0;
  for (const { v, trames } of lues) {
    for (let i = 0; i < trames; i++)
      for (const [w, x] of voies.entries()) {
        const k = (ou + i) % total;
        x[k] = (x[k] ?? 0) + v.getInt16(2 * (i * une.canaux + w), true) / 32_768;
      }
    ou += Math.max(trames - c, 0);
  }
  return { sons: { frequence: une.frequence, voies }, mesures, gain };
}
/** La même, plus vite ou moins vite (« fois » : 2, elle fait deux fois plus de chemin), partie plus tard d'autant de doubles
 * croches, ou seulement remise au tempo du morceau. */
export function boucleRefaite({ sons, mesures, gain }: Recollee, tempo: number, fois = 1, depart = 0): Boucle {
  const duree = (sons.voies[0]?.length ?? 0) / sons.frequence;
  const temps = (4 * mesures) / fois;
  return enTranches(sons, mesuresPour(duree, temps, 8), tempo, { depart: (depart * duree) / (4 * mesures) / 4, gain });
}

// --- Un son du Lab ---------------------------------------------------------------------------------------------------

/** Ce que dit le moteur d'un son du Lab : ce que devient son patch dans l'Atelier. */
export interface SonRelu {
  readonly nom: string;
  /** Il porte des échantillons ; sinon, ses oscillateurs jouent. */
  readonly sample: boolean;
  readonly son: { readonly reglages: Reglages; readonly fils: readonly Fil[] };
  readonly tranche: Reglages;
}
/** Lit la réponse du moteur ; null : ce n'est pas celle d'un son du Lab. */
export function lireLeRelu(v: unknown): SonRelu | null {
  const objet = (x: unknown): Readonly<Record<string, unknown>> | null =>
    typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Readonly<Record<string, unknown>>) : null;
  const o = objet(v);
  const [atelier, nom] = [objet(o?.['atelier']), o?.['nom']];
  const [son, tranche] = [objet(atelier?.['son']), objet(atelier?.['tranche'])];
  const [reglages, fils] = [objet(son?.['reglages']), son?.['fils']];
  if (o?.['format'] !== 'takotakt-lab' || typeof nom !== 'string' || reglages === null || tranche === null) return null;
  return {
    nom,
    sample: o['sample'] === 1,
    son: { reglages: reglages as Reglages, fils: Array.isArray(fils) ? (fils as Fil[]) : [] },
    tranche: tranche as Reglages,
  };
}
/** Sa première zone, pour un fût, comme sur la DS ; null : il n'a pas d'échantillons. */
export function futDuLab(nom: string, octets: Uint8Array): Echantillon | null {
  const lu = lireSonLab(octets);
  const zone = lu?.zones[0];
  if (lu === null || zone === undefined) return null;
  const trames = Math.min(zone.octets.length / (2 * lu.canaux), SAMPLE_SECONDES_MAX * lu.frequence);
  return {
    nom,
    frequence: lu.frequence,
    canaux: lu.canaux,
    octets: versBase64(zone.octets.slice(0, Math.floor(trames) * 2 * lu.canaux)),
  };
}
/** « octets » : le fichier, allégé. */
export function sonDuLab(r: SonRelu, octets: Uint8Array): FichierSon {
  const db = r.tranche['tranche.volume'];
  const pano = r.tranche['tranche.pano'];
  const reglages: Reglages = {
    ...r.son.reglages,
    // Le volume d'un bras est au mixage : celui du son va avec lui.
    ...(typeof db === 'number' ? { 'ampli.volume': enPourCent(db) } : {}),
    ...(typeof pano === 'number' ? { 'ampli.pano': pano } : {}),
  };
  const envoi = r.tranche['tranche.envoi_echo'];
  const f = fiche(r.nom, DO3, reglages, octets);
  const { sample, ...sansSample } = f.son;
  return {
    ...f,
    son: {
      ...(r.sample && sample !== undefined ? { ...sansSample, sample } : sansSample),
      fils: Array.from({ length: NOMBRES.fils }, (_, i) => r.son.fils[i] ?? null),
    },
    tranche: typeof envoi === 'number' ? { 'tranche.envoi_echo': envoi } : {},
  };
}
