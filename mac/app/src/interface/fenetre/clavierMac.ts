// Le clavier du Mac qui joue : la rangée du milieu fait les touches blanches, celle du dessus les
// noires, comme sur un piano ; les deux premières touches du bas changent d'octave. Les touches se
// reconnaissent à leur place (event.code), pas à leur lettre : un clavier français joue pareil.

/** Le demi-ton de chaque touche, depuis le do. */
const NOTES: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
};
/** Les fûts, de gauche à droite sur la rangée du milieu. */
const FUTS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'];
/** Le do de la touche A au départ : C3. */
export const DO_DU_DEPART = 60;

/** La note de cette touche, quand la première joue ce do ; null : elle n'en joue pas. */
export function noteDeLaTouche(code: string, premier: number): number | null {
  const n = Object.hasOwn(NOTES, code) ? NOTES[code] : undefined;
  if (n === undefined || premier + n > 127) return null;
  return premier + n;
}

/** Le fût de cette touche ; null : aucun. */
export function futDeLaTouche(code: string): number | null {
  const i = FUTS.indexOf(code);
  return i < 0 ? null : i;
}

/** Le do de la première touche après celle-ci, si elle change d'octave ; null sinon. */
export function octaveDeLaTouche(code: string, premier: number): number | null {
  const pas = { KeyZ: -12, KeyX: 12 }[code];
  return pas === undefined ? null : Math.min(Math.max(premier + pas, 0), 108);
}
