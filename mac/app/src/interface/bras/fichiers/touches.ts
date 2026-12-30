// KEYS, sans écran (S750) : plusieurs fichiers pour un seul instrument, seize au plus, chacun à sa note. Des fonctions pures.
//
//   noteDuNom        « Piano C3 », « Rhodes_F#2 », « Bb1 » ; null : il n'en dit rien
//   laSerie          les fichiers qui vont avec celui-là : le même nom, à la note près
//   sonDesTouches    leur son : une zone par fichier, qui va jusqu'à mi-chemin de la suivante, toutes au même niveau
import { ecrireSonLab, FREQUENCE_VRAIE, type FichierSon, type ZoneDuLab } from '../../../modele';
import { SampleRefuse, type Sons } from '../../ecrans/batterie/sample';
import { aLaCrete, enPourCent, fiche, SECONDES, UNE_NOTE } from './loi';
import { crete, doser, force, hauteur, refaire, trancher } from './onde';

export const FICHIERS_MAX = 16;
const DEMI_TONS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Une note à part, son octave comprise : ni « Drum808 », ni « Take2 ». */
const NOTE = /(?<![\p{L}\d])([A-G])([#♯]|b|♭|s(?=-?\d))?(-?\d)(?![\p{L}\d])/giu;

/** La dernière note qu'il dit, C3 au do du milieu (60), comme l'app ; null : aucune. */
export function noteDuNom(nom: string): number | null {
  const m = [...nom.matchAll(NOTE)].at(-1);
  if (m === undefined) return null;
  const [, lettre = '', signe = '', octave = ''] = m;
  const plus = signe === '' ? 0 : /[#♯s]/i.test(signe) ? 1 : -1;
  const n = (DEMI_TONS[lettre.toUpperCase()] ?? 0) + plus + 12 * (Number(octave) + 2);
  return n >= 0 && n <= 127 ? n : null;
}

/** Ce qui reste d'un nom sans sa note ; sans note, sans son dernier nombre. */
export function leReste(nom: string): string {
  const m = [...nom.matchAll(NOTE)].at(-1);
  const reste =
    m === undefined ? nom.replace(/\d+(?!.*\d)/u, ' ') : `${nom.slice(0, m.index)} ${nom.slice(m.index + m[0].length)}`;
  return reste.replaceAll(/[\s_-]+/gu, ' ').trim();
}
interface Nomme {
  readonly nom: string;
  readonly chemin: string;
}
const dossierDe = (chemin: string): string => chemin.slice(0, chemin.lastIndexOf('/') + 1);
/** Ceux qui vont avec lui, dans l'ordre de la liste ; plus de seize : il y est, et les autres s'espacent également. */
export function laSerie<T extends Nomme>(x: T, liste: readonly T[]): readonly T[] {
  const [reste, dossier, dit] = [leReste(x.nom).toLowerCase(), dossierDe(x.chemin), noteDuNom(x.nom) !== null];
  const l = liste.filter(
    (y) =>
      y === x ||
      (dossierDe(y.chemin) === dossier &&
        (noteDuNom(y.nom) !== null) === dit &&
        leReste(y.nom).toLowerCase() === reste),
  );
  if (l.length <= FICHIERS_MAX) return l;
  const parNote = dit ? l.toSorted((a, b) => (noteDuNom(a.nom) ?? 0) - (noteDuNom(b.nom) ?? 0)) : l;
  const choisis = Array.from({ length: FICHIERS_MAX }, (_, i) => Math.round((i * (l.length - 1)) / (FICHIERS_MAX - 1)));
  const rang = parNote.indexOf(x);
  const pres = choisis.reduce((m, c, i) => (Math.abs(c - rang) < Math.abs((choisis[m] ?? 0) - rang) ? i : m), 0);
  choisis[pres] = rang;
  return choisis.flatMap((i) => parNote[i] ?? []);
}

/** Un nom qui s'écarte de ce qu'on entend de plus d'un quart de ton se trompe, ou l'on entend mal : c'est lui qu'on croit.
 * En deçà, le fichier est un peu faux, et l'on corrige. */
const FAUX = 0.5;
interface Entendu {
  readonly nom: string;
  readonly lue: number | null;
}
/** Où va chacun, en demi-tons, centièmes compris. */
export function lesNotes(l: readonly Entendu[]): readonly number[] {
  const dites = l.map((x) => noteDuNom(x.nom));
  // Un paquet sur deux écrit C4 le do du milieu : ce qu'on entend de toute la série dit d'où elle compte.
  const octaves = l
    .flatMap(({ lue }, i) => {
      const dite = dites[i] ?? null;
      const d = lue === null || dite === null ? null : (lue - dite) / 12;
      return d !== null && Math.abs(d - Math.round(d)) < FAUX / 12 ? [Math.round(d)] : [];
    })
    .toSorted((a, b) => a - b);
  const plus = 12 * Math.min(Math.max(octaves[octaves.length >> 1] ?? 0, -2), 2);
  const notes = l.map(({ lue }, i) => {
    const dite = dites[i] ?? null;
    if (dite === null) return lue;
    return lue !== null && Math.abs(lue - dite - plus) < FAUX ? lue : dite + plus;
  });
  // Ceux dont on ne sait rien : une touche chacun, au-dessus des autres.
  let libre = Math.round(Math.max(47, ...notes.flatMap((n) => n ?? [])));
  return notes.map((n) => Math.min(Math.max(n ?? ++libre, 0), 127));
}

/** Combien de secondes à chacun, pour que tous tiennent dans « total » : les courts laissent leur place aux longs. */
export function partager(durees: readonly number[], total: number): readonly number[] {
  let [reste, combien] = [total, durees.length];
  const parts = durees.map(() => 0);
  for (const i of durees.map((_, k) => k).toSorted((a, b) => (durees[a] ?? 0) - (durees[b] ?? 0))) {
    parts[i] = Math.min(durees[i] ?? 0, reste / combien--, SECONDES);
    reste -= parts[i] ?? 0;
  }
  return parts;
}
/** Coupé, il s'éteint sur son dernier cinquième, une demi-seconde au plus. */
function eteindre(s: Sons, secondes: number): Sons {
  const n = Math.round(secondes * s.frequence);
  const f = Math.round(Math.min(n / 5, s.frequence / 2));
  const court = trancher(s, 0, n);
  for (const v of court.voies)
    for (let i = 0; i < f; i++) {
      const u = i / f;
      v[n - 1 - i] = (v[n - 1 - i] ?? 0) * u * u * (3 - 2 * u);
    }
  return court;
}
/** Ce qui précède le son s'ôte : toutes les touches répondent aussi vite. */
function sansSilence(s: Sons): Sons {
  const n = s.voies[0]?.length ?? 0;
  const fort = (i: number): number => s.voies.reduce((m, v) => Math.max(m, Math.abs(v[i] ?? 0)), 0);
  const haut = crete(s);
  if (haut < 0.0003) throw new SampleRefuse('vide');
  let [de, a] = [0, n];
  while (fort(de) < 0.004 * haut) de++;
  while (fort(a - 1) < 0.00025 * haut) a--;
  return trancher(s, Math.max(de - Math.round(0.001 * s.frequence), 0), a);
}

/** Le même poids qu'un seul sample de douze secondes en stéréo : plus longs que cela à eux tous, ils passent en mono. */
export function sonDesTouches(
  fichiers: readonly { readonly nom: string; readonly sons: Sons }[],
  nom: string,
): { readonly son: FichierSon; readonly coupe: number | null } {
  if (fichiers.length < 1 || fichiers.length > FICHIERS_MAX) throw new RangeError(`${fichiers.length} files`);
  const entiers = fichiers.map((f) => {
    const court = sansSilence(trancher(f.sons, 0, Math.min(f.sons.voies[0]?.length ?? 0, Math.round((SECONDES + 20) * f.sons.frequence)))); // prettier-ignore
    return { nom: f.nom, sons: refaire(court, FREQUENCE_VRAIE) };
  });
  const notes = lesNotes(entiers.map((f) => ({ nom: f.nom, lue: hauteur(f.sons) })));
  const durees = entiers.map((f) => (f.sons.voies[0]?.length ?? 0) / FREQUENCE_VRAIE);
  const larges = entiers.some((f) => f.sons.voies.length > 1);
  const deux = larges && durees.reduce((n, s) => n + Math.min(s, SECONDES), 0) <= SECONDES;
  const prets = entiers.map(({ sons }) => aLaCrete(deux ? sons : enMono(sons)));
  const parts = partager(durees, deux ? SECONDES : 2 * SECONDES);
  // Chacun descend à la force du plus faible : d'une zone à l'autre, le niveau ne saute pas.
  const bas = Math.min(...prets.map(force));
  const rangs = notes.map((_, i) => i).toSorted((a, b) => (notes[a] ?? 0) - (notes[b] ?? 0));
  const zones: ZoneDuLab[] = [];
  for (const i of rangs) {
    const [f, racine, part] = [prets[i], notes[i] ?? 60, parts[i] ?? 0];
    const avant = zones.at(-1);
    // Deux fois la même note : la première suffit.
    if (f === undefined || (avant !== undefined && Math.round(avant.racine) === Math.round(racine))) continue;
    const octets = enOctets(doser(part < (durees[i] ?? 0) - 1e-6 ? eteindre(f, part) : f, bas - force(f)), deux);
    if (avant !== undefined)
      zones[zones.length - 1] = { ...avant, derniere: Math.floor((Math.round(avant.racine) + Math.round(racine)) / 2) };
    zones.push({ racine, derniere: 127, tete: octets.length / (deux ? 4 : 2), boucle: 0, octets });
  }
  const milieu = zones[zones.length >> 1];
  const coupee = parts.findIndex((p, i) => p < (durees[i] ?? 0) - 0.05);
  return {
    coupe: coupee < 0 ? null : Math.max(Math.round(parts[coupee] ?? 0), 1),
    son: fiche(
      nom,
      Math.round(milieu?.racine ?? 60),
      {
        'env_ampli.attaque': 0,
        // Une touche lâchée s'étouffe, comme celle d'un piano.
        'env_ampli.relache': 300,
        'ampli.volume': enPourCent(UNE_NOTE - bas),
        'ampli.velocite': 50,
      },
      ecrireSonLab({ nom, canaux: deux ? 2 : 1, zones }),
    ),
  };
}
const enMono = ({ frequence, voies }: Sons): Sons => {
  const [g = new Float32Array(), d] = voies;
  return { frequence, voies: [d === undefined ? g : g.map((x, i) => (x + (d[i] ?? 0)) / 2)] };
};
/** Un fichier mono, dans un son en stéréo, est le même des deux côtés. */
function enOctets({ voies }: Sons, deux: boolean): Uint8Array {
  const [g = new Float32Array(), d = g] = voies;
  const l = deux ? [g, d] : [g];
  const n = l[0]?.length ?? 0;
  const o = new Uint8Array(2 * n * l.length);
  const v = new DataView(o.buffer);
  for (const [c, x] of l.entries())
    for (let i = 0; i < n; i++)
      v.setInt16(2 * (i * l.length + c), Math.min(Math.max(Math.round((x[i] ?? 0) * 32_767), -32_768), 32_767), true);
  return o;
}
