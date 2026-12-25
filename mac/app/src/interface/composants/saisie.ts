// Lire ce qu'on tape dans une cellule : l'inverse de « ecrire » du registre. « 3.3 kHz », « 800 »,
// « L 12 », « C3 », « 6/16 », « ×3 », « −∞ », « Off », le nom d'un choix. La virgule est prise pour le point. L'essai
// (essais/unitaires/saisie.test.ts) relit ce que « ecrireEnLigne » écrit, pour tous les réglages.
import { borner, ecrire, ecrireEnLigne, type Reglage } from '../../gen/registre';

const NOTES: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** Sans accents, sans espaces, en minuscules, avec le point et le moins du clavier. */
function simplifier(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s]/g, '')
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/\u2019/g, "'")
    .replaceAll(',', '.')
    .toLowerCase();
}

/** Le rang du choix qui s'écrit ainsi, ou le seul qui commence ainsi ; −1 sinon. */
function rangDuChoix(r: Reglage, t: string): number {
  const noms = r.choix.map(simplifier);
  const exact = noms.indexOf(t);
  if (exact >= 0) return exact;
  const debuts = noms.flatMap((n, i) => (n.startsWith(t) ? [i] : []));
  return debuts.length === 1 ? (debuts[0] ?? -1) : -1;
}

/** Un nombre et ce qui le suit : « 3.3khz » donne 3.3 et « khz ». */
function nombreEtUnite(t: string): [number, string] | null {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(.*)$/.exec(t);
  return m === null ? null : [Number(m[1]), m[2] ?? ''];
}

/**
 * La valeur tapée, ou null si elle ne se comprend pas. Sans unité, c'est celle que l'écran montre
 * (« 4 » devant « 3.3 kHz » : 4 kHz), sauf si elle sort des bornes (« 800 » : 800 Hz).
 */
export function lireSaisie(r: Reglage, texte: string, valeur: number): number | null {
  const t = simplifier(texte);
  if (t === '') return null;
  if (r.texteMin !== null && (t === simplifier(r.texteMin) || t === '-inf')) return r.min;
  if (r.texteMax !== null && t === simplifier(r.texteMax)) return r.max;

  if (r.ecriture === 'bascule') {
    if (['on', 'yes', 'y', '1'].includes(t)) return 1;
    if (['off', 'no', 'n', '0'].includes(t)) return 0;
    return null;
  }
  if (r.ecriture === 'choix') {
    const i = rangDuChoix(r, t);
    return i < 0 ? null : i;
  }
  if (r.ecriture === 'note') {
    const m = /^([a-g])([#b]?)(-?\d+)$/.exec(t);
    if (m !== null) {
      const demi = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
      return borner(r, (NOTES[m[1] ?? ''] ?? 0) + demi + (Number(m[3]) + 2) * 12);
    }
  }
  if (r.ecriture === 'pano') {
    const m = /^([lrc])(\d*\.?\d*)$/.exec(t);
    if (m !== null) {
      if (m[1] === 'c') return 0;
      return m[2] === '' ? null : borner(r, (m[1] === 'l' ? -1 : 1) * Number(m[2]));
    }
  }
  if (r.ecriture === 'fraction') {
    const m = /^(\d+)\/(\d+)$/.exec(t);
    if (m !== null) return Number(m[2]) === 0 ? null : borner(r, (Number(m[1]) * r.diviseur) / Number(m[2]));
  }
  if (r.ecriture === 'etapes') {
    // « A–E 35 % » : la part ; « E » : l'étape elle-même.
    const part = /(\d+\.?\d*)%?$/.exec(t);
    if (part !== null) return borner(r, Number(part[1]));
    const i = rangDuChoix(r, t);
    return i < 0 ? null : borner(r, r.min + ((r.max - r.min) * i) / (r.choix.length - 1));
  }

  const lu = nombreEtUnite(r.ecriture === 'fois' ? t.replace(/^[×x]/, '') : t);
  if (lu === null || !Number.isFinite(lu[0])) return null;
  const [n, unite] = lu;
  const grande = r.ecriture === 'frequence' ? 'khz' : r.ecriture === 'duree' ? 's' : null;
  if (unite === '') {
    const vue = simplifier(ecrire(r, valeur).unite);
    const enGrand = n * 1000;
    // Tout en haut, un coupe-haut s'écrit « Off » : « 12 » y veut dire 12 kHz.
    const enHaut = vue === '' && r.texteMax !== null && valeur >= r.max && n < r.min;
    return borner(
      r,
      grande !== null && (vue === grande || enHaut) && enGrand >= r.min && enGrand <= r.max ? enGrand : n,
    );
  }
  if (grande !== null && (unite === grande || (unite === 'k' && grande === 'khz'))) return borner(r, n * 1000);
  // Une unité qui n'est pas la sienne ne se devine pas. « 1 step » : la sienne au singulier, telle qu'elle s'écrit.
  const borne = borner(r, n);
  return unite === simplifier(r.unite) || unite === simplifier(ecrire(r, borne).unite) ? borne : null;
}

/** Ce que montre le champ quand on l'ouvre. */
export function texteDeSaisie(r: Reglage, valeur: number): string {
  return ecrireEnLigne(r, valeur);
}
