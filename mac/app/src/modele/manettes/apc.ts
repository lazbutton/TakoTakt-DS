// L'APC mini mk2 : quel message est quel bouton, comment l'allumer. Les faits et leurs sources, et ce qui reste à
// vérifier à la main : mac/contrats/MANETTES.md. Un numéro faux se corrige ici, nulle part ailleurs.
import { valeurDe } from '../projet';
import { noteDuPad, tonaliteDe } from './gamme';
import { plusProche } from './palette';
import { CYAN, KICK, TEINTES_COLONNES } from './teintes';
import type { Commande, Etat, Image, Lumiere, Message, Octets, Reglages } from './types';
import { adresseDeScene, caseDuPad, nbScenes, noteDeLaCase, vueApc, type VueApc } from './vues';

export const PADS = 64;
const BAS = 0x64;
const DROITE = 0x70;
const SHIFT = 0x7a;
const FADERS = 0x30;
const NB_FADERS = 9;
/** En mode Drum, l'appareil envoie ses pads sur ce canal, à partir de cette note. */
const DRUM = { canal: 9, premiere: 0x40 };

/** Demande le mode Session : les pads sont à l'app, pas aux modes Note et Drum de l'appareil. */
export const SESSION: Octets = [0xf0, 0x47, 0x7f, 0x4f, 0x62, 0x00, 0x01, 0x00, 0xf7];
/** « Bonjour, ici une app, version 1.0.0 », avant tout autre message ; puis le mode Session. */
export const ACCUEIL_APC: readonly Octets[] = [
  [0xf0, 0x47, 0x7f, 0x4f, 0x60, 0x00, 0x04, 0x00, 1, 0, 0, 0xf7],
  SESSION,
];

const reponse = (o: readonly number[], sorte: number): boolean =>
  o[1] === 0x47 && o[3] === 0x4f && o[4] === sorte && o.at(-1) === 0xf7;
/** La place des neuf faders (0 à 127), que l'appareil dit quand on le salue ; null : autre chose. */
export function placesDesFaders(o: readonly number[]): readonly number[] | null {
  return reponse(o, 0x61) && o.length === 7 + NB_FADERS + 1 ? o.slice(7, -1) : null;
}
/** L'appareil dit être passé en mode Note ou Drum. */
export const quitteSession = (o: readonly number[]): boolean => reponse(o, 0x62) && o.length === 9 && o[7] !== 0;

/** Ce qui est imprimé sur les boutons, pour Shift. */
export const IMPRIME = {
  droite: ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'],
  bas: ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'],
} as const;

export function commandeApc(m: Message): Commande | null {
  const n = m.numero;
  if (m.sorte === 'controle') return n >= FADERS && n < FADERS + NB_FADERS ? { nom: 'fader', n: n - FADERS } : null;
  if (m.sorte !== 'note') return null;
  if (m.port === 'notes') return { nom: 'note', n };
  if (m.canal === DRUM.canal) return n >= DRUM.premiere ? { nom: 'pad', n: n - DRUM.premiere } : null;
  if (n < PADS) return { nom: 'pad', n };
  if (n >= BAS && n < BAS + 8) return { nom: 'bas', n: n - BAS };
  if (n >= DROITE && n < DROITE + 8) return { nom: 'droite', n: n - DROITE };
  return n === SHIFT ? { nom: 'shift', n: 0 } : null;
}

// --- Les lumières -------------------------------------------------------------------------------------

/** Les teintes que le plus proche choisit mal : Batterie et Caisse finiraient blanches comme Charley, Kick comme elles.
 * Une teinte qui déplaît à l'œil se change ici. */
const TEINTES_FORCEES: Readonly<Record<string, number>> = { [CYAN]: 36, [KICK]: 37 };
export const TEINTES_APC: readonly number[] = TEINTES_COLONNES.map((t) => TEINTES_FORCEES[t] ?? plusProche(t));
export const BLANC_APC = 3;

const BOUTON = { eteint: 0, allume: 1, clignote: 2 } as const;

/** Les lumières fixes d'un pad, en pour cent, dans l'ordre des canaux qui les choisissent. */
const NIVEAUX = [10, 25, 50, 65, 75, 90, 100];

/** Le canal d'un pad de cette force. « Lumière des pads » dit le plus fort, de 50 à 100 % ; tout le reste est au moins
 * un cran en dessous : une note se distingue de sa tenue même au plus bas. */
export function niveau(force: number, lumiere: number): number {
  const plein = 2 + Math.round(4 * Math.min(Math.max(lumiere || 0, 0), 1));
  if (force >= 1) return plein;
  const vise = (NIVEAUX[plein] ?? 100) * force;
  let mieux = 0;
  for (let k = 1; k < plein; k++) {
    if (Math.abs((NIVEAUX[k] ?? 0) - vise) < Math.abs((NIVEAUX[mieux] ?? 0) - vise)) mieux = k;
  }
  return mieux;
}

/** Un pad allumé : sa teinte dans la palette, sa force de 0 à 1 ; null : éteint. */
type Pad = readonly [teinte: number, force: number] | null;

const TENUE = 0.42;
const HORS_TONIQUE = 0.38;
const AUTRE_SCENE = 0.5;

function pad(n: number, v: VueApc, e: Etat, i: Image): Pad {
  const teinte = TEINTES_APC[v.piste] ?? BLANC_APC;
  const tenu = e.apc.tenus[`pad ${n}`];
  if (v.quoi === 'notes') {
    const muet = v.piste < 4 && noteDuPad(n, tonaliteDe(i.projet), e.apc.octave) === null;
    if (muet) return null;
    return tenu?.quoi === 'note' ? [BLANC_APC, 1] : [teinte, v.piste < 4 && n % 8 > 0 && n % 8 < 7 ? HORS_TONIQUE : 1];
  }
  if (v.quoi === 'scenes') {
    const [scene, colonne] = [7 - Math.floor(n / 8), n % 8];
    if (scene >= nbScenes(i.projet) || valeurDe(i.projet, adresseDeScene(scene, colonne)) === 0) return null;
    return [TEINTES_APC[colonne] ?? BLANC_APC, scene === i.scene ? 1 : AUTRE_SCENE];
  }
  const c = caseDuPad(n, v, i);
  if (c === null) return null;
  if (tenu?.quoi === 'pas' && tenu.piste === v.piste && Math.floor(tenu.pas / 8) === v.page) return [BLANC_APC, 1];
  const note = noteDeLaCase(i, v.piste, c.pas, c.rangee);
  return note === undefined ? null : [teinte, note.pas === c.pas ? note.force : TENUE];
}

/** Toutes les lumières de l'APC : les 64 pads, les huit boutons du bas, les huit de droite, toujours dans cet ordre. */
export function lumieresApc(e: Etat, i: Image, r: Reglages): Lumiere[] {
  const v = vueApc(e, i, r);
  const l: Lumiere[] = [];
  for (let n = 0; n < PADS; n++) {
    const p = pad(n, v, e, i);
    l.push({ cle: `pad ${n}`, octets: p === null ? [0x90, n, 0] : [0x90 | niveau(p[1], r.lumiere), n, p[0]] });
  }
  for (let k = 0; k < 8; k++) {
    l.push({ cle: `bas ${k}`, octets: [0x90, BAS + k, k === v.colonne ? BOUTON.allume : BOUTON.eteint] });
  }
  for (let k = 0; k < 8; k++) {
    let b: number = BOUTON.eteint;
    if (v.quoi === 'pas' && k === v.page) b = BOUTON.allume;
    if (v.quoi === 'scenes') b = k === i.scene ? BOUTON.allume : k === i.demandee ? BOUTON.clignote : BOUTON.eteint;
    l.push({ cle: `droite ${k}`, octets: [0x90, DROITE + k, b] });
  }
  return l;
}

/** Tout éteindre, avant de laisser l'appareil. */
export const ADIEU_APC: readonly Octets[] = [
  ...Array.from({ length: PADS }, (_, n) => [0x90, n, 0]),
  ...[BAS, DROITE].flatMap((b) => Array.from({ length: 8 }, (_, k) => [0x90, b + k, 0])),
];
