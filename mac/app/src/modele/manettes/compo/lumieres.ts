// Les lumières des deux appareils et l'écran du MiniLab. Elles ne dépendent que de l'état et de l'image, toujours dans
// le même ordre : les 64 pads, les huit boutons du bas, les huit de droite ; les pads A, les pads B, les cinq pads de
// Shift, l'écran.
import { ADIEU_APC, BLANC_APC, niveau, PADS } from '../apc';
import { noteDuPad } from '../gamme';
import { ADIEU_MINILAB, ecranMinilab } from '../minilab';
import type { Rvb } from '../palette';
import { affaiblir, BLANC, CITRON, ROUGE, TEINTES_TENUS, VERT } from '../teintes';
import type { Banque, Lumiere, Lumieres, Octets } from '../types';
import { CITRON_APC, teinteApc, teinteDuFut, TEINTES } from './teintes';
import { SORTES, type Etat, type Image, type KitMontre, type PisteMontree, type Reglages } from './types';
import {
  caseDeScene,
  caseDeSceneDuFut,
  caseDuPad,
  DROITE,
  FORCES,
  futDeRangee,
  futVide,
  jeuDuPad,
  kitDuPad,
  kitEnMain,
  noteDeLaCase,
  pageDe,
  pisteChoisie,
  rangDuPas,
  roleDuBas,
  vueDesPads,
} from './vues';

// --- L'APC ------------------------------------------------------------------------------------------------

const BOUTON = { eteint: 0, allume: 1, clignote: 2 } as const;
type Bouton = (typeof BOUTON)[keyof typeof BOUTON];
const siAllume = (oui: boolean): Bouton => (oui ? BOUTON.allume : BOUTON.eteint);

/** Un pad allumé : sa teinte dans la palette, sa force de 0 à 1 ; null : éteint. */
type Pad = readonly [teinte: number, force: number] | null;

const TENUE = 0.42;
const HORS_TONIQUE = 0.38;
const AUTRE_SCENE = 0.5;
const AUTRE_KIT = 0.1;
/** Un fût coupé : sa rangée s'éteint presque. */
const COUPE = 0.25;

function padDePas(n: number, e: Etat, i: Image, p: PisteMontree): Pad {
  const c = caseDuPad(n, i);
  if (c === null) return null;
  const tenu = e.apc.tenus[`pad ${n}`];
  if (tenu?.quoi === 'pas' && tenu.tranche === p.tranche && Math.floor(tenu.pas / 8) === Math.floor(c.pas / 8)) {
    return [BLANC_APC, 1];
  }
  const note = noteDeLaCase(i, c);
  if (note === undefined) return null;
  const debut = note.pas === c.pas;
  // Après la fin d'un fût plus court, ses premiers pas se redisent, plus pâles.
  const redit = c.pas !== pageDe(i) * 8 + (n % 8);
  const rang = rangDuPas(p.sorte, c);
  if (debut && i.choisis.some((x) => rangDuPas(p.sorte, x) === rang)) return [BLANC_APC, 1];
  const fut = p.sorte === 'batterie' ? futDeRangee(c.rangee) : null;
  const coupe = fut !== null && i.kit?.futs[fut]?.coupe === true;
  return [
    fut !== null && i.kit !== null ? teinteDuFut(fut) : teinteApc(p.teinte),
    (debut && !redit ? note.force : TENUE) * (coupe ? COUPE : 1),
  ];
}

function padDeNotes(n: number, e: Etat, i: Image, p: PisteMontree): Pad {
  const teinte = teinteApc(p.teinte);
  const tenu = e.apc.tenus[`pad ${n}`];
  if (tenu !== undefined && tenu.quoi !== 'pas') return [BLANC_APC, 1];
  if (i.kit !== null) return padDeJeu(n, i);
  if (noteDuPad(n, i.tonalite, e.apc.octave) === null) return null;
  return [teinte, n % 8 > 0 && n % 8 < 7 ? HORS_TONIQUE : 1];
}

/** Une rangée par fût : ses quatre forces dans sa teinte, ses quatre roulements en citron, du plus lent au plus serré. */
function padDeJeu(n: number, i: Image): Pad {
  const jeu = jeuDuPad(n);
  const coupe = i.kit?.futs[jeu.fut]?.coupe === true ? COUPE : 1;
  if ('force' in jeu) return [teinteDuFut(jeu.fut), (jeu.force / 127) * coupe];
  // Il roule même coupé.
  return [CITRON_APC, 0.25 + (0.6 * jeu.pas) / FORCES.length];
}

/** Une rangée par kit : le son que joue chaque fût, plein ; les autres, à peine. */
function padDeKit(n: number, e: Etat, i: Image): Pad {
  const c = kitDuPad(n, i);
  if (c === null) return null;
  if (e.apc.tenus[`pad ${n}`] !== undefined) return [BLANC_APC, 1];
  return [teinteDuFut(c.fut), i.kit?.futs[c.fut]?.kit === c.kit ? 1 : AUTRE_KIT];
}

function pad(n: number, e: Etat, i: Image): Pad {
  const vue = vueDesPads(e, i);
  if (vue === 'scenes') {
    const c = caseDeScene(n, i);
    return c?.joue === true ? [teinteApc(c.piste.teinte), c.scene === i.scene ? 1 : AUTRE_SCENE] : null;
  }
  if (vue === 'scenes_futs') {
    const c = caseDeSceneDuFut(n, i);
    return c?.joue === true ? [teinteDuFut(c.fut), c.scene === i.scene ? 1 : AUTRE_SCENE] : null;
  }
  const p = pisteChoisie(i);
  if (p === null) return null;
  if (vue === 'kits') return padDeKit(n, e, i);
  return vue === 'notes' ? padDeNotes(n, e, i, p) : padDePas(n, e, i, p);
}

const BANQUES: Readonly<Record<Banque, number>> = { volumes: 0, panos: 1, echo: 2, reverbe: 2, macros: 3 };

/** Un bouton du bas. Choisir : la piste choisie, et la place qu'on demande clignote. Couper, écouter seule : c'est le M,
 * ou le S, de sa place. Vider : celles qui ont un motif ; une piste déjà vide clignote, l'appui la retirerait. Shift
 * tenu : ce que règlent les faders. */
function bas(k: number, e: Etat, i: Image): Bouton {
  if (e.apc.shift) return siAllume(BANQUES[i.banque] === k);
  const kit = kitEnMain(e, i);
  if (kit !== null) return basDuFut(k, e, i, kit);
  const p = i.places[k] ?? null;
  switch (roleDuBas(e, i.mode).role) {
    case 'choisir':
      return i.nouvelle?.place === k + 1 ? BOUTON.clignote : siAllume(p !== null && i.choisie === k + 1);
    case 'couper':
      return siAllume(p?.coupee === true);
    case 'isoler':
      return siAllume(p?.seule === true);
    case 'effacer':
      return p === null ? BOUTON.eteint : p.vide ? BOUTON.clignote : BOUTON.allume;
  }
}

/** Dans le kit, un bouton du bas est un fût : les mêmes lois que pour une piste. */
function basDuFut(k: number, e: Etat, i: Image, kit: KitMontre): Bouton {
  switch (roleDuBas(e, i.mode).role) {
    case 'choisir':
      return siAllume(kit.choisi === k);
    case 'couper':
      return siAllume(kit.futs[k]?.coupe === true);
    case 'isoler':
      return siAllume(kit.futs[k]?.seul === true);
    case 'effacer':
      return siAllume(i.mode === 'compo' && !futVide(i, k));
  }
}

/** Un bouton de droite. En Compo, celui qu'on tient, la vue des pads, la lecture, de quoi garder ; un rôle gardé
 * clignote. En Live, la scène qui joue ; celle qui attend clignote. */
function droite(k: number, e: Etat, i: Image): Bouton {
  if (i.mode === 'live' && !e.apc.shift) {
    return k === i.scene ? BOUTON.allume : k === i.demandee ? BOUTON.clignote : BOUTON.eteint;
  }
  if (e.apc.droite.some((d) => d.bouton === k)) return BOUTON.allume;
  const vue = vueDesPads(e, i);
  switch (k) {
    case DROITE.seule:
      return e.apc.garde === 'isoler' ? BOUTON.clignote : BOUTON.eteint;
    case DROITE.couper:
      return e.apc.garde === 'couper' ? BOUTON.clignote : BOUTON.eteint;
    case DROITE.garder:
      return siAllume(i.aGarder);
    case DROITE.choisir:
      return siAllume(i.choisis.length > 0);
    case DROITE.pas:
      // Il clignote tant qu'on est dans le kit, quoi que montrent les pads.
      return kitEnMain(e, i) !== null ? BOUTON.clignote : siAllume(vue === 'pas');
    case DROITE.notes:
      return siAllume(vue === 'notes' || vue === 'kits');
    case DROITE.lire:
      return siAllume(i.lit);
    default:
      return BOUTON.eteint;
  }
}

/** Le message qui éteint chaque lumière est déjà dans l'adieu de l'appareil, dans notre ordre : son numéro n'est écrit
 * que là-bas (../apc.ts, ../minilab.ts). */
const numeroApc = (rang: number): number => ADIEU_APC[rang]?.[1] ?? 0;

function lumieresApc(e: Etat, i: Image, r: Reglages): Lumiere[] {
  const l: Lumiere[] = [];
  for (let n = 0; n < PADS; n++) {
    const p = pad(n, e, i);
    const octets = p === null ? [0x90, n, 0] : [0x90 | niveau(p[1], r.lumiere), n, p[0]];
    l.push({ cle: `pad ${n}`, octets });
  }
  for (let k = 0; k < 8; k++) l.push({ cle: `bas ${k}`, octets: [0x90, numeroApc(PADS + k), bas(k, e, i)] });
  for (let k = 0; k < 8; k++) l.push({ cle: `droite ${k}`, octets: [0x90, numeroApc(PADS + 8 + k), droite(k, e, i)] });
  return l;
}

// --- Le MiniLab --------------------------------------------------------------------------------------------

const FAIBLE = 0.3;
const FORT = 0.75;

function padScene(k: number, i: Image): Rvb {
  if (i.scenes[k] === undefined) return [0, 0, 0];
  if (k === i.scene) return affaiblir(VERT, FORT);
  return k === i.demandee ? affaiblir(CITRON, FORT) : affaiblir(VERT, FAIBLE);
}

/** La première ligne quand on demande une piste de plus : sa place. */
export const placeNeuve = (place: number): string => `Track ${place}`;

/** Ses deux lignes : la piste et son son, ou le fût qu'on règle et le sien ; ou la place d'une piste de plus, et la sorte que montre la molette. */
function ecran(i: Image): Octets {
  if (i.nouvelle !== null) {
    const { place, sorte } = i.nouvelle;
    return ecranMinilab(placeNeuve(place), SORTES.find((s) => s.id === sorte)?.nom ?? '');
  }
  const fut = i.kit?.onglet === 'fut' ? i.kit.futs[i.kit.choisi] : undefined;
  if (fut !== undefined) return ecranMinilab(fut.nom, fut.son);
  const p = pisteChoisie(i);
  return ecranMinilab(p?.nom ?? '', p?.son ?? '');
}

/** La même lumière, de cette couleur : trois octets sur sept bits, juste avant la fin du message. */
const colorer = (eteinte: Octets, [r, v, b]: Rvb): Octets => [...eteinte.slice(0, -4), r >> 1, v >> 1, b >> 1, 0xf7];

/** L'appareil choisit lui-même la banque de pads qu'il montre : on lui donne les deux. */
function lumieresMinilab(e: Etat, i: Image): Lumiere[] {
  const pads: readonly (readonly [cle: string, couleur: Rvb])[] = [
    ...TEINTES_TENUS.map((t, k) => [`a ${k}`, affaiblir(e.minilab.tenus.includes(k) ? BLANC : t, 1)] as const),
    ...TEINTES_TENUS.map((_, k) => [`b ${k}`, padScene(k, i)] as const),
    ['shift 3', affaiblir(TEINTES.rose, 0.8)],
    ['shift 4', affaiblir(BLANC, 0.15)],
    ['shift 5', affaiblir(VERT, i.lit ? 0.8 : 0.25)],
    ['shift 6', affaiblir(ROUGE, i.aGarder ? 0.8 : 0.25)],
    ['shift 7', affaiblir(BLANC, 0.15)],
  ];
  const l = pads.map(([cle, c], k): Lumiere => ({ cle, octets: colorer(ADIEU_MINILAB[k] ?? [], c) }));
  return [...l, { cle: 'ecran', octets: ecran(i) }];
}

// --- Les deux ------------------------------------------------------------------------------------------------

export function lumieres(e: Etat, i: Image, r: Reglages): Lumieres {
  return {
    apc: e.apc.branche ? lumieresApc(e, i, r) : [],
    minilab: e.minilab.branche ? lumieresMinilab(e, i) : [],
  };
}

/** Ce qui a changé depuis le dernier envoi, à envoyer dans l'ordre. avant undefined : tout. */
export function ecartDesLumieres(avant: readonly Lumiere[] | undefined, apres: readonly Lumiere[]): Octets[] {
  const deja = new Map(avant?.map((l) => [l.cle, l.octets]));
  const pareil = (a: Octets | undefined, b: Octets): boolean =>
    a !== undefined && a.length === b.length && a.every((x, k) => x === b[k]);
  return apres.filter((l) => !pareil(deja.get(l.cle), l.octets)).map((l) => l.octets);
}
