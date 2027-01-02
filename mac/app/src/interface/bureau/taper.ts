// Taper une valeur : un clic sur le nombre d'un réglage, ou Entrée sur celui qui est encadré, ouvre un champ à sa place, avec
// son unité et ses bornes ; Entrée l'écrit, Échap le laisse, un clic ailleurs l'écrit. Ce qui ne se comprend pas ne change rien, ce qui dépasse s'arrête au bout.
//
// Une cible qui a « taper » (souris.ts) est celle du réglage encadré : clavier.ts l'appelle. Un nombre se tape ; un choix,
// non : un clic passe au suivant.
//
// Ce qu'on tape est ce qu'on lit. Le plus souvent, c'est la valeur du registre, et sa loi la relit
// (../composants/saisie.ts). Une dose de MIX, la profondeur d'un LFO, la molette d'un fût se lisent autrement : on cherche
// alors sur sa course l'endroit où le réglage dirait ce nombre.
import { ecrire, reglage, type IdReglage, type Reglage } from '../../gen/registre';
import { appliquer, avecLesMacros, valeurDe, type Operation, type Projet } from '../../modele';
import { dire, placeDuReglage, regler, type Montre } from '../bras/sound/montre';
import { nouveauGeste } from '../composants/gestes';
import { lireSaisie } from '../composants/saisie';
import { atelier } from '../etat/atelier.svelte';
import { TAPER } from '../textes/bureau-taper';
import { bureau } from './etat.svelte';
import type { Groupe } from './panneaux/reglage/groupe';
import { champ, coupe, largeurMot, lib, MOT, mot } from './traits';
import type { Toile } from '../bras/toile';

/** Ce que montre le champ : le nombre, son unité à côté, ses bornes dessous. */
export interface ACeMoment {
  readonly texte: string;
  readonly unite: string;
  readonly bornes: string;
}
/** Assez pour « -12.5 kHz ». */
const LETTRES = 10;

// --- Sans écran ------------------------------------------------------------------------------------------------------

const net = (s: string): string => s.replaceAll('−', '-').replaceAll('–', '-').replace(/\s/g, ' ');
/** Un nombre tel qu'une case l'écrit : « +12 », « 1.3K », « 0.35S » (en millisecondes). null : ce n'en est pas un. */
export function enNombre(s: string, sans = 1): number | null {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(k|khz|s|hz|ms|%)?$/.exec(net(s).replace(/ /g, '').replace(',', '.').toLowerCase()); // prettier-ignore
  if (m === null) return null;
  const u = m[2];
  return Number(m[1]) * (u === undefined ? sans : u === 's' || u.startsWith('k') ? 1000 : 1);
}
/** L'unité que ce nombre montre déjà : taper sans la dire garde la sienne. */
const echelleDe = (dit: string): number => (/\d[ks]$/i.test(dit) ? 1000 : 1);

/** Ce qu'on lit est-il la valeur du registre ? */
export function estDuRegistre(m: Montre): boolean {
  const r = reglage(m.adresse.id);
  const v = valeurDe(m.projet, m.adresse);
  if (r.genre === 'choix' || Math.abs(placeDuReglage(r, v) - m.place) > 1e-9) return false;
  const [lu, sien] = [enNombre(m.dit), enNombre(dire(r, v))];
  return lu === null || sien === null || lu === sien;
}
/** Un bouton de plugin se lit avec les mots du plugin : lui seul sait où ils sont sur sa course. */
const PLUGIN = /^emplacement\.p\d/;
export const seTape = (m: Montre): boolean => m.choix === null && !m.vain && !PLUGIN.test(m.adresse.id);

export function ecrit(r: Reglage, v: number): ACeMoment {
  const { texte, unite } = ecrire(r, v);
  return { texte: net(texte), unite: net(unite), bornes: TAPER.bornes(dire(r, r.min), dire(r, r.max)) };
}
const mener = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);

/** Les mêmes opérations, ce réglage à la valeur tapée et non à un arrondi de sa course. */
const exacte = (o: Operation, a: Montre['adresse'], v: number): Operation =>
  o.op === 'ensemble'
    ? { ...o, operations: o.operations.map((x) => exacte(x, a, v)) }
    : o.op === 'regler' && o.adresse.id === a.id && o.adresse.rang === a.rang && o.adresse.tranche === a.tranche
      ? { ...o, valeur: v }
      : o;

type Lire = (p: Projet) => Montre | null;
/** Ce que dit ce réglage, mené là ; au-delà d'un mot (« OFF »), le bout où il est. */
function ditLa(p: Projet, m: Montre, lire: Lire, place: number): number {
  const n = enNombre(lire(mener(p, m.ecrire(place)))?.dit ?? '');
  return n ?? (place < 0.5 ? -Infinity : Infinity);
}
const FOIS = 18;
/** L'endroit de sa course où ce réglage dirait ce nombre ; au milieu de ceux qui le disent. */
function chercher(p: Projet, m: Montre, lire: Lire, v: number): number {
  const sens = ditLa(p, m, lire, 1) < ditLa(p, m, lire, 0) ? -1 : 1;
  const bord = (passe: (n: number) => boolean): number => {
    let [a, b] = [0, 1];
    for (let i = 0; i < FOIS; i++) {
      const c = (a + b) / 2;
      if (passe(sens * ditLa(p, m, lire, c))) b = c;
      else a = c;
    }
    return (a + b) / 2;
  };
  const [a, b] = [bord((n) => n >= sens * v), bord((n) => n > sens * v)];
  // Plus bas, plus haut que tout ce qu'il dit : le bout.
  if (b < 1e-4) return 0;
  if (a > 1 - 1e-4) return 1;
  const rond = Math.round(((a + b) / 2) * 1000) / 1000;
  return rond >= a && rond <= b ? rond : (a + b) / 2;
}

/** Ce qu'on lit aux deux bouts de sa course. « chercher » : l'essayer là, même si ce qu'on lit est ici la valeur du
 * registre : le dessin d'un effet compte parfois autrement, et le hasard fait qu'à zéro les deux se valent. */
export function lesBouts(p: Projet, m: Montre, lire: Lire, chercher = false): readonly [bas: string, haut: string] {
  const r = reglage(m.adresse.id);
  if (!chercher && estDuRegistre(m)) return [dire(r, r.min), dire(r, r.max)];
  const dit = (place: number): string => lire(mener(p, m.ecrire(place)))?.dit ?? '';
  return [dit(0), dit(1)];
}
/** Ce que montre le champ de ce réglage. */
export function aTaper(p: Projet, m: Montre, lire: Lire): ACeMoment {
  const r = reglage(m.adresse.id);
  if (estDuRegistre(m)) return ecrit(r, valeurDe(m.projet, m.adresse));
  const lettre = /\d([KS])$/.exec(m.dit)?.[1];
  return {
    texte: lettre === undefined ? m.dit : m.dit.slice(0, -1),
    unite: lettre === undefined ? '' : lettre === 'K' ? 'kHz' : 's',
    bornes: TAPER.bornes(...lesBouts(p, m, lire)),
  };
}
/** L'opération qui mène ce réglage à ce qu'on a tapé ; null : cela ne se comprend pas, ou il y est déjà. */
export function operationTapee(p: Projet, m: Montre, lire: Lire, texte: string): Operation | null {
  const { adresse } = m;
  if (estDuRegistre(m)) {
    const r = reglage(adresse.id);
    const ici = valeurDe(m.projet, adresse);
    const lu = lireSaisie(r, texte, ici);
    if (lu === null) return null;
    const v = r.genre === 'entier' ? Math.round(lu) : lu;
    if (v === ici) return null;
    const o = m.ecrire(placeDuReglage(r, v));
    return o === null ? regler(adresse, v) : exacte(o, adresse, v);
  }
  const v = enNombre(texte, echelleDe(m.dit));
  return v === null ? null : m.ecrire(chercher(p, m, lire, v));
}

// --- À l'écran -------------------------------------------------------------------------------------------------------

const quoi = (id: string): string => `valeur ${id}`;
/** Écrit-on la valeur de ce réglage en ce moment ? */
export const onTape = (id: string): boolean => bureau.saisie?.quoi === quoi(id);

/** Ouvre le champ de ce réglage. « poser » reçoit ce qu'on a tapé, s'il a changé. */
export function ouvrirLeChamp(id: string, { texte, unite, bornes }: ACeMoment, poser: (texte: string) => void): void {
  bureau.nommer(quoi(id), texte, poser, LETTRES, { unite, bornes });
}
/** D'un réglage du registre. */
export function ouvrirLeChampDe(id: string, r: IdReglage, v: number, poser: (valeur: number) => void): void {
  const la = reglage(r);
  ouvrirLeChamp(id, ecrit(la, v), (texte) => {
    const lu = lireSaisie(la, texte, v);
    if (lu !== null) poser(la.genre === 'entier' ? Math.round(lu) : lu);
  });
}

type Ailleurs = (o: Operation, m: Montre, numero: number) => void;
/** Une scène n'est pas le morceau : on n'y cherche pas, on n'y écrit que ce qui est du registre. */
const peut = (m: Montre, ecrireLa?: Ailleurs): boolean => seTape(m) && (ecrireLa === undefined || estDuRegistre(m));

/** Ouvre le champ de ce réglage du groupe ; rend faux si ce n'est pas un nombre qui se tape. « ecrireLa » : où cela s'écrit,
 * si ce n'est pas au morceau. */
export function taperLa(g: Groupe, id: string, ecrireLa?: Ailleurs): boolean {
  const lire: Lire = (p) => g.lire(p).find((x) => x?.id === id) ?? null;
  const avant = (p: Projet): Projet => mener(p, g.avant?.(p) ?? null);
  const p = avant(atelier.projet);
  const la = lire(p);
  if (la === null || !peut(la, ecrireLa)) return false;
  ouvrirLeChamp(id, aTaper(p, la, lire), (texte) => {
    const q = avant(atelier.projet);
    const ici = lire(q);
    const o = ici === null || !peut(ici, ecrireLa) ? null : operationTapee(q, ici, lire, texte);
    if (o === null || ici === null) return;
    const numero = nouveauGeste();
    if (ecrireLa !== undefined) return ecrireLa(o, ici, numero);
    const d_abord = g.avant?.(atelier.projet) ?? null;
    if (d_abord !== null) atelier.faire(d_abord, numero);
    atelier.faire(o, numero);
    g.apres?.();
  });
  return true;
}
/** Ce que demande une cible à « taper » (Entrée) : rien tant que ce n'est pas elle qu'on a encadrée, ou que ce n'est pas un
 * nombre. */
export function taperCela(g: Groupe, m: Montre, ecrireLa?: Ailleurs): { readonly taper?: () => void } {
  return bureau.croix === m.id && peut(m, ecrireLa) ? { taper: () => void taperLa(g, m.id, ecrireLa) } : {};
}

const TAILLES = [2.4, 2, 1.75, 1.5, 1.25, 1] as const;
/** Le champ, à la place de la valeur et de la jauge d'une ligne : « y », le haut de la ligne, « l » sa largeur. */
export function poserLeChamp(E: Toile, x: number, y: number, l: number): void {
  const s = bureau.saisie;
  if (s === null) return;
  const [unite, bornes] = [(s.plus?.unite ?? '').toUpperCase(), s.plus?.bornes ?? ''];
  const [cx, place] = [x + l / 2, l - 10];
  const texte = s.texte.toUpperCase();
  const large = (z: number): number => largeurMot(texte, z) + (unite === '' ? 0 : 5 + largeurMot(unite, 1.25));
  const z = TAILLES.find((k) => large(k) <= place) ?? 1;
  const x0 = cx - large(z) / 2;
  const pied = y + 20 + 2.5 * z;
  champ(E, x0, pied - 5 * z, { ...s, texte }, z);
  if (unite !== '') lib(E, x0 + largeurMot(texte, z) + 5, pied - 6.25, unite, { n: MOT, z: 1.25 });
  mot(E, cx, y + 31, coupe(bornes, l - 6, 1.1), { n: MOT, a: 'c', z: 1.1 });
}
