// Les gestes des planches compo/CompoApc et CompoMinilab, en octets : un bouton par ce qui est imprimé dessous, une piste
// par sa place, tenir et lâcher. Les messages eux-mêmes viennent de duo.ts.
import { apc, type Envoi } from './duo';

const A_DROITE = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'] as const;
const EN_BAS = ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'] as const;
export type ADroite = (typeof A_DROITE)[number];
export type EnBas = (typeof EN_BAS)[number];

const relever = ([entree, [, numero = 0]]: Envoi): Envoi => [entree, [0x80, numero, 0]];
/** Le numéro de la lumière d'un bouton de droite, d'une place. */
export const lampeADroite = (nom: ADroite): number => 0x70 + A_DROITE.indexOf(nom);
export const lampeDeLaPlace = (place: number): number => 0x63 + place;

export const tenir = (nom: ADroite): Envoi => apc.droite(A_DROITE.indexOf(nom));
export const lacher = (nom: ADroite): Envoi => relever(tenir(nom));
/** Tenir ce bouton de droite, faire ceci, le lâcher. */
export const tenant = (nom: ADroite, ...pendant: readonly Envoi[]): Envoi[] => [tenir(nom), ...pendant, lacher(nom)];
/** Presser et lâcher. */
export const place = (n: number): Envoi[] => [apc.bas(n - 1), relever(apc.bas(n - 1))];
export const pad = (rangee: number, colonne: number): Envoi[] => [apc.pad(rangee, colonne), apc.lever(rangee, colonne)];
/** Shift tenu, un bouton de droite ou du bas. */
export function avecShift(nom: ADroite | EnBas): Envoi[] {
  const bas = (EN_BAS as readonly string[]).indexOf(nom);
  return [apc.shift(), ...(bas < 0 ? tenant(nom as ADroite) : place(bas + 1)), apc.shift(false)];
}
