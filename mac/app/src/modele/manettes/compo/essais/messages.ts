// Pour les essais : les messages des deux appareils, écrits comme dans mac/contrats/MANETTES.md.
import type { Evenement, NomAppareil } from '../index';

type Message = Extract<Evenement, { canal: number }>;

const note = (appareil: NomAppareil, canal: number, numero: number, valeur: number): Message => ({
  appareil,
  sorte: 'note',
  canal,
  numero,
  valeur,
});
const controle = (appareil: NomAppareil, numero: number, valeur: number): Message => ({
  appareil,
  sorte: 'controle',
  canal: 0,
  numero,
  valeur,
});

/** Un pad de l'APC, par sa rangée depuis le haut et sa colonne, de 0 à 7, comme sur les planches. */
export const numeroDuPad = (rangee: number, colonne: number): number => (7 - rangee) * 8 + colonne;

const IMPRIME = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'] as const;
const EN_BAS = ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'] as const;
export type Imprime = (typeof IMPRIME)[number];

export const apc = {
  pad: (rangee: number, colonne: number): Message => note('apc', 0, numeroDuPad(rangee, colonne), 127),
  leverPad: (rangee: number, colonne: number): Message => note('apc', 0, numeroDuPad(rangee, colonne), 0),
  /** Un bouton de droite, par ce qui est imprimé dessous. */
  tenir: (nom: Imprime): Message => note('apc', 0, 0x70 + IMPRIME.indexOf(nom), 127),
  lacher: (nom: Imprime): Message => note('apc', 0, 0x70 + IMPRIME.indexOf(nom), 0),
  /** Un bouton du bas, par sa place : de 1 à 8. */
  place: (place: number): Message => note('apc', 0, 0x63 + place, 127),
  leverPlace: (place: number): Message => note('apc', 0, 0x63 + place, 0),
  shift: (tenu = true): Message => note('apc', 0, 0x7a, tenu ? 127 : 0),
  /** Un fader, de 1 à 8 ; le 9 est le général. */
  fader: (n: number, valeur: number): Message => controle('apc', 0x2f + n, valeur),
};

/** Tenir un bouton de droite, faire ceci, le lâcher. */
export const tenant = (nom: Imprime, ...pendant: readonly Message[]): Message[] => [
  apc.tenir(nom),
  ...pendant,
  apc.lacher(nom),
];
/** Un appui seul, bien lâché. */
export const toucherPad = (rangee: number, colonne: number): Message[] => [
  apc.pad(rangee, colonne),
  apc.leverPad(rangee, colonne),
];
export const toucherPlace = (place: number): Message[] => [apc.place(place), apc.leverPlace(place)];
/** Shift tenu, un bouton de droite ou du bas, par ce qui est imprimé, puis tout relâcher. */
export function avecShift(nom: Imprime | (typeof EN_BAS)[number]): Message[] {
  const bas = (EN_BAS as readonly string[]).indexOf(nom);
  const bouton = bas < 0 ? tenant(nom as Imprime) : toucherPlace(bas + 1);
  return [apc.shift(), ...bouton, apc.shift(false)];
}

const MOLETTES = [86, 87, 89, 90, 110, 111, 116, 117];
const FADERS = [14, 15, 30, 31];
export const minilab = {
  /** Un pad, de 1 à 8 dans sa banque. */
  pad: (banque: 'A' | 'B', n: number, force = 100): Message =>
    note('minilab', 9, (banque === 'A' ? 35 : 43) + n, force),
  leverPad: (banque: 'A' | 'B', n: number): Message => note('minilab', 9, (banque === 'A' ? 35 : 43) + n, 0),
  pression: (n: number, valeur: number): Message => ({
    appareil: 'minilab',
    sorte: 'pression',
    canal: 9,
    numero: 35 + n,
    valeur,
  }),
  /** Une molette, ou un fader, de 1 à 8 et de 1 à 4. */
  molette: (n: number, valeur: number): Message => controle('minilab', MOLETTES[n - 1] ?? 0, valeur),
  fader: (n: number, valeur: number): Message => controle('minilab', FADERS[n - 1] ?? 0, valeur),
  centrale: (crans: number, shift = false): Message => controle('minilab', shift ? 29 : 28, 64 + crans),
  appuyer: (shift = false): Message[] => [127, 0].map((v) => controle('minilab', shift ? 119 : 118, v)),
  /** La bande de droite. */
  bande: (valeur: number): Message => controle('minilab', 1, valeur),
  /** Une touche telle quelle : pendant qu'on tient une frappe d'un kit. */
  touche: (numero: number, force = 90): Message => note('minilab', 0, numero, force),
  /** Shift et un pad, de 4 à 8. */
  shiftPad: (n: number, heure?: number): Message => ({
    ...controle('minilab', 101 + n, 127),
    ...(heure === undefined ? {} : { heure }),
  }),
};
export const touche = (tranche: number, n: number, velocite: number): Evenement => ({
  sorte: 'touche',
  piste: tranche,
  note: n,
  velocite,
});
