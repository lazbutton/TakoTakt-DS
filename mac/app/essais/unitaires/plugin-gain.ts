// Le plugin d'essai vu de l'app (moteur/essais/plugins/vst3/essai.cpp) : son identité, et son état, écrit comme le moteur
// l'écrit (moteur/src/plugins/etat.cpp). Le seul plugin que les essais chargent.
import { deBase64, versBase64 } from '../../src/modele';

export const GAIN = { id: '54414B4F455353414947414E00000001', nom: 'Éssai Gain', editeur: 'TakoTakt' } as const;
export const MONO = { id: '54414B4F45535341494D4F4E00000003', nom: 'Essai Mono', editeur: 'TakoTakt' } as const;
/** Aucun plugin n'a cet identifiant. */
export const ABSENT = { id: '00112233445566778899AABBCCDDEEFF', nom: 'EchoBoy', editeur: 'Soundtoys' } as const;

/** Un fichier .vstpreset : la classe du plugin, puis l'état de son calcul. */
export function preset(id: string, calcul: Uint8Array): string {
  const o = new Uint8Array(48 + calcul.length + 28);
  const v = new DataView(o.buffer);
  const mot = (ou: number, m: string): void => o.set(new TextEncoder().encode(m), ou);
  mot(0, 'VST3');
  v.setUint32(4, 1, true);
  mot(8, id);
  v.setBigUint64(40, BigInt(48 + calcul.length), true);
  o.set(calcul, 48);
  const table = 48 + calcul.length;
  mot(table, 'List');
  v.setUint32(table + 4, 1, true);
  mot(table + 8, 'Comp');
  v.setBigUint64(table + 12, 48n, true);
  v.setBigUint64(table + 20, BigInt(calcul.length), true);
  return versBase64(o);
}

/** Ses trois réglages, de 0 à 1 : le gain (0,5 : ×1), le retard (1 : 8 192 trames), la folie (0 : aucune). */
export const etatDuGain = (gain: number, retard = 0, id: string = GAIN.id): string =>
  preset(id, new Uint8Array(new Float64Array([gain, retard, 0]).buffer));

/** Le gain que porte cet état, de 0 à 1 ; le calcul est le premier bloc, après l'en-tête. */
export const gainDe = (etat: string): number => new DataView(deBase64(etat).buffer).getFloat64(48, true);

/** Le même état, une fois donné de plus au plugin : il les compte, dans la part de sa fenêtre, après ses trois réglages. */
export function donneUneFoisDePlus(etat: string): string {
  const o = deBase64(etat);
  const v = new DataView(o.buffer);
  const compteur = 48 + 3 * 8;
  v.setInt32(compteur, v.getInt32(compteur, true) + 1, true);
  return versBase64(o);
}
