// CHOP, sans écran (S725) : un son entier coupé à ses coups, seize tranches au plus, une par touche. Des fonctions pures.
//
//   auxCoups, aParts     où couper
//   ecrireDecoupe        le .son : une zone par tranche, à la note PREMIERE et aux suivantes
//   lireDecoupe          le son entier et ses coupes, repris d'un tel .son
//   poser                les pas qui rejouent le son dans l'ordre, chaque tranche à l'instant de son coup
//   glisser, ajouter, oter, melanger      ce qu'un doigt en fait, et ce que deviennent les pas
//
// Un long son est serré (modele/serre.ts) : le recouper ne touche pas à son AAC, et « x » reste vide le temps qu'il se déplie.
//
// Deux tranches voisines se croisent sur une milliseconde, et leurs deux parts s'ajoutent au bit près : jouées à la suite, elles
// redonnent le son ; seule, aucune ne claque ; recoupées cent fois, rien ne s'use. Le bout d'une découpe se dit par la dernière
// note de sa dernière zone : la sienne, et non 127 comme dans tout autre son.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  deBase64,
  ecrireSonLab,
  FREQUENCE_VRAIE,
  estSerre,
  lireSonLab,
  PAS_VIDE,
  recouperSerre,
  valeurParmi,
  versBase64,
  type Pas,
  type SampleDePiste,
  type ZoneDuLab,
} from '../../../modele';
import type { Sons } from '../../ecrans/batterie/sample';
import type { Motif } from '../../ecrans/pas/motifs';
import { fluxDeplie, sonDuSample } from '../../etat/serre.svelte';
import { coups } from './onde';

export const TRANCHES_MAX = 16;
/** La touche de la première tranche. */
export const PREMIERE = 48;
/** Ce que deux tranches partagent, en trames : une milliseconde. */
export const CROISE = 33;
/** La plus courte qu'on puisse couper, en trames : quinze millisecondes. */
export const COURTE = 491;
/** Ce que peut porter pas.decalage, en ms. */
const ECART_MAX = 125;

/** Un son entier, à FREQUENCE_VRAIE, et où commence chaque tranche ; la première, toujours à 0. */
export interface Decoupe {
  readonly canaux: 1 | 2;
  readonly trames: number;
  /** En 16 bits, les canaux entrelacés. */
  readonly x: Int16Array;
  readonly coupes: readonly number[];
}
export const msDe = (trames: number): number => (1000 * trames) / FREQUENCE_VRAIE;
export const finDe = (d: Decoupe, i: number): number => d.coupes[i + 1] ?? d.trames;

// --- Le fichier -------------------------------------------------------------------------------------------------

export function enEntiers({ voies }: Sons): Pick<Decoupe, 'canaux' | 'trames' | 'x'> {
  const [g, d] = voies;
  const trames = g?.length ?? 0;
  const mono = d === undefined || (g?.every((v, i) => Math.abs(v - (d[i] ?? 0)) < 1 / 65_536) ?? true);
  const l = mono ? voies.slice(0, 1) : voies.slice(0, 2);
  const x = new Int16Array(trames * l.length);
  for (const [c, v] of l.entries())
    for (let i = 0; i < trames; i++)
      x[i * l.length + c] = Math.min(Math.max(Math.round((v[i] ?? 0) * 32_767), -32_768), 32_767);
  return { canaux: l.length === 2 ? 2 : 1, trames, x };
}

const doux = (u: number): number => u * u * (3 - 2 * u);
/** Ce que prend la tranche qui entre, à la trame i du croisement ; celle qui sort garde le reste. */
const entree = (v: number, i: number): number => Math.round(v * doux((i + 1) / (CROISE + 1)));

/** Ce que dure une tranche dans le fichier, son croisement compris. */
const longueurDe = (d: Decoupe, z: number): number =>
  finDe(d, z) - (d.coupes[z] ?? 0) + (z < d.coupes.length - 1 ? CROISE : 0);
export function ecrireDecoupe(d: Decoupe, nom: string): Uint8Array {
  const { canaux: n, x } = d;
  const zones = d.coupes.map((de, z) => {
    const fin = finDe(d, z);
    const tete = longueurDe(d, z);
    const octets = new Uint8Array(2 * n * tete);
    const v = new DataView(octets.buffer);
    for (let i = 0; i < tete; i++)
      for (let c = 0; c < n; c++) {
        const y = x[(de + i) * n + c] ?? 0;
        const reste = i - (fin - de);
        const w = z > 0 && i < CROISE ? entree(y, i) : reste >= 0 ? y - entree(y, reste) : y;
        v.setInt16(2 * (i * n + c), w, true);
      }
    return { racine: PREMIERE + z, derniere: PREMIERE + z, tete, boucle: 0, octets };
  });
  return ecrireSonLab({ nom, canaux: n, zones });
}

const lues = new WeakMap<SampleDePiste, Decoupe | null>();
const VIDE = new Int16Array();
/** Le même sample, recoupé : le relire tout de suite ne coûte rien. */
export function recouper(s: SampleDePiste, d: Decoupe): SampleDePiste {
  if (estSerre(s.octets)) return recouperSerre(s, PREMIERE, d.coupes.map((_, z) => longueurDe(d, z))); // prettier-ignore
  const neuf: SampleDePiste = { ...s, octets: versBase64(ecrireDecoupe(d, s.nom)) };
  lues.set(neuf, d);
  return neuf;
}
/** null : ce son n'est pas une découpe. */
export function lireDecoupe(s: SampleDePiste | undefined): Decoupe | null {
  if (s === undefined) return null;
  let d = lues.get(s);
  if (d === undefined) lues.set(s, (d = estSerre(s.octets) ? coupee(s) : recoller(deBase64(s.octets))));
  if (d === null || d.x !== VIDE) return d;
  const lu = sonDuSample(s);
  const x = lu === null ? null : fluxDeplie(lu);
  if (x !== null) lues.set(s, (d = { ...d, x }));
  return d;
}
/** Une découpe serrée, sans son onde. */
function coupee(s: SampleDePiste): Decoupe | null {
  const lu = sonDuSample(s);
  const l = lu?.flux?.croise === CROISE ? tranchesDe(lu.zones) : null;
  return lu === null || l === null ? null : { canaux: lu.canaux, ...l, x: VIDE };
}
/** Où commence chaque tranche, et la fin ; null : ces zones ne sont pas celles d'une découpe. */
function tranchesDe(l: readonly ZoneDuLab[]): Pick<Decoupe, 'trames' | 'coupes'> | null {
  if (!l.every((z, i) => z.derniere === PREMIERE + i && z.racine === z.derniere && z.boucle === 0)) return null;
  const coupes: number[] = [];
  let trames = 0;
  for (const [i, z] of l.entries()) {
    coupes.push(trames);
    trames += z.tete - (i < l.length - 1 ? CROISE : 0);
  }
  return { trames, coupes };
}
/** Le rang d'une tranche, de 1 à 16, à la place de sa note ; null : ce n'est pas la note d'une tranche. */
export function rangDeLaNote(s: SampleDePiste | undefined, note: number): number | null {
  const n = lireDecoupe(s)?.coupes.length ?? 0;
  return note >= PREMIERE && note < PREMIERE + n ? note - PREMIERE + 1 : null;
}
export function recoller(octets: Uint8Array): Decoupe | null {
  const lu = lireSonLab(octets);
  const l = lu?.zones ?? [];
  const t = tranchesDe(l);
  if (lu === null || t === null) return null;
  const n = lu.canaux;
  const { coupes, trames } = t;
  const x = new Int16Array(trames * n);
  for (const [i, z] of l.entries()) {
    const v = new DataView(z.octets.buffer, z.octets.byteOffset, z.octets.byteLength);
    const de = (coupes[i] ?? 0) * n;
    for (let k = 0; k < z.tete * n; k++) x[de + k] = (x[de + k] ?? 0) + v.getInt16(2 * k, true);
  }
  return { canaux: n, trames, x, coupes };
}

// --- Où couper --------------------------------------------------------------------------------------------------

const enSons = ({ canaux, trames, x }: Omit<Decoupe, 'coupes'>): Sons => ({
  frequence: FREQUENCE_VRAIE,
  voies: Array.from({ length: canaux }, (_, c) =>
    Float32Array.from({ length: trames }, (__, i) => (x[i * canaux + c] ?? 0) / 32_768),
  ),
});
/** Ce que frappe un coup : son énergie sur ses quarante premières millisecondes. */
const FRAPPE = 1309;
/** À ses coups, les seize plus forts ; « n » pas : ceux qui trouvent chacun le leur à ce tempo. */
export function auxCoups(d: Omit<Decoupe, 'coupes'>, n: number, tempo: number): readonly number[] {
  const { canaux, trames, x } = d;
  const energie = (de: number): number => {
    let e = 0;
    for (let i = de * canaux; i < Math.min(de + FRAPPE, trames) * canaux; i++) e += (x[i] ?? 0) ** 2;
    return e;
  };
  const tous = coups(enSons(d)).filter((c) => c > 0 && c >= COURTE && c <= trames - COURTE);
  const garde = tous
    .map((c) => ({ c, e: energie(c) }))
    .toSorted((a, b) => b.e - a.e)
    .slice(0, TRANCHES_MAX - 1)
    .map((g) => g.c)
    .toSorted((a, b) => a - b);
  const l = [0, ...garde];
  // Un coup sans pas à lui reste dans la tranche d'avant : le son se rejoue quand même en entier.
  const places = new Set(placer(l, trames, n, tempo).map((p) => p.tranche));
  return l.filter((_, i) => i === 0 || places.has(i));
}
export const aParts = (trames: number, n: number): readonly number[] =>
  Array.from({ length: n }, (_, k) => Math.round((k * trames) / n));
export const estAParts = ({ trames, coupes }: Decoupe): boolean =>
  aParts(trames, coupes.length).every((c, i) => Math.abs(c - (coupes[i] ?? 0)) <= 1);
/** Combien de parts égales au prochain EVEN : seize, puis huit, quatre, deux, et l'on recommence. */
export const prochainesParts = (d: Decoupe): number => {
  const max = Math.min(TRANCHES_MAX, Math.max(Math.floor(d.trames / COURTE), 1));
  return estAParts(d) && d.coupes.length > 2 ? Math.min(Math.floor(d.coupes.length / 2), max) : max;
};

// --- Les pas ----------------------------------------------------------------------------------------------------

const lire = (p: Pas | undefined, id: IdReglage): number => valeurParmi(p?.reglages ?? {}, reglage(id));
const joue = (p: Pas | undefined): boolean => lire(p, 'pas.actif') !== 0;
/** Un pas, en ms. */
export const dureeDUnPas = (tempo: number): number => 15_000 / tempo;

interface Placee {
  readonly tranche: number;
  readonly k: number;
  /** En ms. */
  readonly ecart: number;
}
/** Chaque coupe à son pas, le plus près possible, jamais deux au même ; une qui n'en trouve pas n'y est pas. */
export function placer(coupes: readonly number[], trames: number, n: number, tempo: number): readonly Placee[] {
  const ms = dureeDUnPas(tempo);
  // Au mieux des i premières coupes sur les k premiers pas : ce que cela coûte, et ce que devient la dernière.
  const cout = Array.from({ length: coupes.length + 1 }, () => new Float64Array(n + 1));
  const prises = Array.from({ length: coupes.length + 1 }, () => new Uint8Array(n + 1));
  const ecart = (i: number, k: number): number => (((coupes[i] ?? 0) * n) / trames - k) * ms;
  const [LAISSEE, AILLEURS, PRISE] = [0, 1, 2];
  for (let i = 1; i <= coupes.length; i++)
    for (let k = 0; k <= n; k++) {
      let [mieux, quoi] = [(cout[i - 1]?.[k] ?? 0) + 1e6, LAISSEE];
      if (k > 0) {
        const la = cout[i]?.[k - 1] ?? Infinity;
        if (la <= mieux) [mieux, quoi] = [la, AILLEURS];
        const e = ecart(i - 1, k - 1);
        const ici = Math.abs(e) <= ECART_MAX ? (cout[i - 1]?.[k - 1] ?? 0) + (e / ms) ** 2 : Infinity;
        if (ici < mieux) [mieux, quoi] = [ici, PRISE];
      }
      (cout[i] ?? [])[k] = mieux;
      (prises[i] ?? [])[k] = quoi;
    }
  const l: Placee[] = [];
  for (let i = coupes.length, k = n; i > 0;) {
    const quoi = prises[i]?.[k];
    if (quoi === AILLEURS) k--;
    else if (quoi === PRISE) l.push({ tranche: i - 1, k: k - 1, ecart: ecart(--i, --k) });
    else i--;
  }
  return l.reverse();
}
const FORCE = 100;
const arrondi = (ms: number): number => Math.round(ms * 100) / 100;
const laNote = (tranche: number, ecart: number): Pas => ({
  reglages: {
    'pas.actif': 1,
    'pas.note': PREMIERE + tranche,
    'pas.velocite': FORCE,
    ...(arrondi(ecart) === 0 ? {} : { 'pas.decalage': arrondi(ecart) }),
  },
  verrous: {},
});
/** Le son dans l'ordre, sur n pas. */
export function poser(d: Decoupe, n: number, tempo: number): Motif {
  const l: Pas[] = Array.from({ length: n }, () => PAS_VIDE);
  for (const p of placer(d.coupes, d.trames, n, tempo)) l[p.k] = laNote(p.tranche, p.ecart);
  return tenir(d, l, { tempo, n });
}

/** Le tempo du morceau, et combien de pas joue la boucle. */
export interface Cadre {
  readonly tempo: number;
  readonly n: number;
}
/** Jusqu'où tient la note du pas k : la suivante la coupe toujours, et sinon elle va au bout de sa tranche. */
function tenueDe(d: Decoupe, l: Motif, k: number, { tempo, n }: Cadre): number {
  const ms = dureeDUnPas(tempo);
  const t = trancheDuPas(l[k], d.coupes.length);
  const entiere = Math.min(Math.max(Math.ceil(msDe(finDe(d, t) - (d.coupes[t] ?? 0)) / ms), 1), 64);
  const debut = k - (k % n);
  for (let j = 1; j <= Math.min(n, entiere); j++) {
    const q = l[debut + ((k - debut + j) % n)];
    if (!joue(q)) continue;
    const plus = (lire(q, 'pas.decalage') - lire(l[k], 'pas.decalage')) / ms;
    return Math.min(j + Math.max(Math.ceil(plus - 1e-6), 0), 64);
  }
  return entiere;
}
/** Remet les durées ; celles qu'on avait réglées à la main dans « avant » restent. */
export function tenir(d: Decoupe, l: Motif, c: Cadre, avant?: Pick<Recoupe, 'd' | 'pas'>): Motif {
  return l.map((p, k) => {
    if (!joue(p)) return p;
    const ici = avant?.pas[k] === p ? k : (avant?.pas.indexOf(p) ?? -1);
    if (avant !== undefined && ici >= 0 && lire(p, 'pas.duree') !== tenueDe(avant.d, avant.pas, ici, c)) return p;
    const duree = tenueDe(d, l, k, c);
    return duree === lire(p, 'pas.duree') ? p : { ...p, reglages: { ...p.reglages, 'pas.duree': duree } };
  });
}
/** La tranche que joue ce pas ; −1 : aucune. */
export const trancheDuPas = (p: Pas | undefined, combien: number): number =>
  joue(p) ? Math.min(Math.max(lire(p, 'pas.note') - PREMIERE, 0), combien - 1) : -1;
const jouant = (p: Pas, tranche: number, plus: Readonly<Record<string, number>> = {}): Pas => ({
  ...p,
  reglages: { ...p.reglages, 'pas.note': PREMIERE + tranche, ...plus },
});

/** Ce qu'un geste rend : le son recoupé, et les pas d'après. */
export interface Recoupe {
  readonly d: Decoupe;
  readonly pas: Motif;
}
/** Où peut aller cette coupe : entre ses deux voisines. */
export const bornesDe = (d: Decoupe, i: number): readonly [bas: number, haut: number] => [
  (d.coupes[i - 1] ?? 0) + COURTE,
  finDe(d, i) - COURTE,
];
/** Emmène une coupe ; ses pas partent d'autant plus tôt ou plus tard : le coup, lui, ne bouge pas. */
export function glisser(d: Decoupe, pas: Motif, i: number, vers: number, c: Cadre): Recoupe {
  const [bas, haut] = bornesDe(d, i);
  if (i < 1 || i >= d.coupes.length || haut < bas) return { d, pas };
  const la = Math.min(Math.max(Math.round(vers), bas), haut);
  const de = d.coupes[i] ?? 0;
  if (la === de) return { d, pas };
  const l = [...pas];
  const [ms, plus] = [dureeDUnPas(c.tempo), msDe(la - de)];
  for (const [k, p] of pas.entries()) {
    if (trancheDuPas(p, d.coupes.length) !== i) continue;
    const instant = k * ms + lire(p, 'pas.decalage') + plus;
    // Hors de portée de son pas : au plus près, s'il est libre.
    const loin = Math.abs(instant - k * ms) > ECART_MAX;
    const pres = Math.min(Math.max(Math.round(instant / ms), 0), l.length - 1);
    const ou = loin && !joue(l[pres]) ? pres : k;
    const ecart = Math.min(Math.max(instant - ou * ms, -ECART_MAX), ECART_MAX);
    if (ou !== k) l[k] = PAS_VIDE;
    l[ou] = { ...p, reglages: { ...p.reglages, 'pas.decalage': arrondi(ecart) } };
  }
  const apres = { ...d, coupes: d.coupes.with(i, la) };
  return { d: apres, pas: tenir(apres, l, c, { d, pas }) };
}
/** Coupe la tranche i là ; sans place dite, à son coup le plus net après le début, sinon au milieu. null : elle est trop courte,
 * ou il y en a déjà seize. */
export function ajouter(d: Decoupe, pas: Motif, i: number, cadre: Cadre): Recoupe | null {
  const n = d.coupes.length;
  const [de, fin] = [d.coupes[i] ?? 0, finDe(d, i)];
  if (n >= TRANCHES_MAX || fin - de < 2 * COURTE) return null;
  const x = d.x.subarray(de * d.canaux, fin * d.canaux);
  const dedans = coups(enSons({ ...d, trames: fin - de, x })).filter((c) => c >= COURTE && c <= fin - de - COURTE);
  const la = de + (dedans[0] ?? Math.round((fin - de) / 2));
  const l = pas.map((p) => (trancheDuPas(p, n) > i ? jouant(p, trancheDuPas(p, n) + 1) : p));
  const ms = dureeDUnPas(cadre.tempo);
  for (const [k, p] of pas.entries()) {
    if (trancheDuPas(p, n) !== i) continue;
    // La nouvelle suit la sienne, là où elle s'entendait déjà ; un pas pris ne se vole pas.
    const instant = k * ms + lire(p, 'pas.decalage') + msDe(la - de);
    const ou = [Math.round(instant / ms), Math.floor(instant / ms), Math.ceil(instant / ms)].find(
      (j) => j > k && j < l.length && !joue(l[j]) && Math.abs(instant - j * ms) <= ECART_MAX,
    );
    // Une autre tranche a pu la couper avant.
    const coupee = ou === undefined || l.slice(k + 1, ou).some(joue);
    if (!coupee) l[ou] = laNote(i + 1, instant - ou * ms);
  }
  const apres = { ...d, coupes: d.coupes.toSpliced(i + 1, 0, la) };
  return { d: apres, pas: tenir(apres, l, cadre, { d, pas }) };
}
/** Ôte la coupe du début de la tranche i : elle rejoint celle d'avant. */
export function oter(d: Decoupe, pas: Motif, i: number, c: Cadre): Recoupe | null {
  const n = d.coupes.length;
  if (i < 1 || i >= n) return null;
  let avant = -1;
  const l = pas.map((p) => {
    const t = trancheDuPas(p, n);
    if (t < 0) return p;
    // Juste derrière celle qu'elle rejoint, elle en est la suite : son pas se tait.
    const suite = t === i && avant === i - 1;
    avant = t;
    return suite ? PAS_VIDE : t >= i ? jouant(p, t - 1) : p;
  });
  const apres = { ...d, coupes: d.coupes.toSpliced(i, 1) };
  return { d: apres, pas: tenir(apres, l, c, { d, pas }) };
}
/** Les mêmes pas, leurs tranches rebattues : le rythme reste, l'ordre change. « de » : où commence la boucle ; les autres pas
 * ne bougent pas. */
export function melanger(d: Decoupe, pas: Motif, c: Cadre, de = 0, hasard: () => number = Math.random): Motif {
  const combien = d.coupes.length;
  const ou = Array.from({ length: Math.min(c.n, pas.length) }, (_, j) => (de + j) % pas.length).filter((k) => joue(pas[k])); // prettier-ignore
  const avant = ou.map((k) => trancheDuPas(pas[k], combien));
  if (new Set(avant).size < 2) return pas;
  let l = avant;
  for (let essai = 0; essai < 20 && l.every((t, i) => t === avant[i]); essai++)
    l = avant.map((t) => ({ t, h: hasard() })).toSorted((a, b) => a.h - b.h).map((q) => q.t); // prettier-ignore
  const neufs = [...pas];
  for (const [i, k] of ou.entries()) {
    const p = pas[k];
    if (p !== undefined && l[i] !== avant[i]) neufs[k] = jouant(p, l[i] ?? 0);
  }
  return tenir(d, neufs, c, { d, pas });
}
