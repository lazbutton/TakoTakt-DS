// Le duo de contrôleurs, en octets, pour les essais : les ports que le Mac montre quand ils sont branchés, et ce
// qu'envoie chaque bouton. Les numéros : mac/contrats/MANETTES.md. Rien ici n'ouvre un port.
import { ADIEU } from '../../src/modele/manettes';
import { LUMIERES, ports, type Qui } from './duo-ports';

export { LUMIERES, ports, type Qui };

/** Un message : son entrée, ses octets. */
export type Envoi = readonly [entree: string, octets: readonly number[]];

/** L'APC, par ses rangées depuis le haut, comme sur les planches. */
export const apc = {
  pad: (rangee: number, colonne: number): Envoi => ['apc-c', [0x90, (7 - rangee) * 8 + colonne, 127]],
  lever: (rangee: number, colonne: number): Envoi => ['apc-c', [0x80, (7 - rangee) * 8 + colonne, 0]],
  droite: (k: number): Envoi => ['apc-c', [0x90, 0x70 + k, 127]],
  bas: (k: number): Envoi => ['apc-c', [0x90, 0x64 + k, 127]],
  shift: (tenu = true): Envoi => ['apc-c', [tenu ? 0x90 : 0x80, 0x7a, tenu ? 127 : 0]],
  fader: (k: number, v: number): Envoi => ['apc-c', [0xb0, 0x30 + k, v]],
};
const MOLETTES = [86, 87, 89, 90, 110, 111, 116, 117];
const FADERS = [14, 15, 30, 31];
const PADS = { A: 36, B: 44 } as const;
export const minilab = {
  pad: (banque: 'A' | 'B', k: number, force = 100): Envoi => ['mini', [0x99, PADS[banque] + k, force]],
  lever: (banque: 'A' | 'B', k: number): Envoi => ['mini', [0x89, PADS[banque] + k, 0]],
  pression: (k: number, v: number): Envoi => ['mini', [0xa9, PADS.A + k, v]],
  molette: (k: number, v: number): Envoi => ['mini', [0xb0, MOLETTES[k] ?? 0, v]],
  fader: (k: number, v: number): Envoi => ['mini', [0xb0, FADERS[k] ?? 0, v]],
  centrale: (crans: number, shift = false): Envoi => ['mini', [0xb0, shift ? 29 : 28, 64 + crans]],
  pousser: (appuyee = true): Envoi => ['mini', [0xb0, 118, appuyee ? 127 : 0]],
  /** Shift et un pad, de 4 à 8 comme sur l'appareil. */
  shiftPad: (n: number): Envoi => ['mini', [0xb0, 101 + n, 127]],
  touche: (note: number, velocite: number): Envoi => ['mini', [0x90, note, velocite]],
};

/** Coupe des messages mis bout à bout. */
export function separer(octets: ArrayLike<number>): number[][] {
  const l: number[][] = [];
  const o = Array.from(octets);
  for (let i = 0; i < o.length;) {
    const fin = o[i] === 0xf0 ? o.indexOf(0xf7, i) + 1 : i + 3;
    l.push(o.slice(i, fin));
    i = fin;
  }
  return l;
}
/** Un appareil qui retient ce qu'on lui a allumé : c'est ce que verrait l'utilisateur. */
export class Lampes {
  /** Un pad ou un bouton de l'APC → son canal et sa teinte ; les éteints n'y sont pas. */
  readonly apc = new Map<number, readonly [canal: number, teinte: number]>();
  /** Un pad du MiniLab (son numéro de lumière) → ses trois couleurs. */
  readonly minilab = new Map<number, readonly number[]>();
  ecran = '';
  messages = 0;

  recevoir(id: string, octets: ArrayLike<number>): void {
    for (const m of separer(octets)) {
      this.messages++;
      const [etat = 0, a = 0, b = 0] = m;
      if (id === LUMIERES.apc && (etat & 0xf0) === 0x90) {
        if (b === 0) this.apc.delete(a);
        else this.apc.set(a, [etat & 15, b]);
      } else if (id === LUMIERES.minilab && m[8] === 0x16) {
        const c = m.slice(10, 13);
        if (c.every((x) => x === 0)) this.minilab.delete(m[9] ?? 0);
        else this.minilab.set(m[9] ?? 0, c);
      } else if (id === LUMIERES.minilab && m[6] === 4) {
        this.ecran = String.fromCharCode(...m.slice(14, -1).map((x) => (x < 0x20 ? 0x7c : x)));
      }
    }
  }
  /** Débranché : tout s'éteint. */
  couper(a: Qui): void {
    this[a].clear();
    if (a === 'minilab') this.ecran = '';
  }
}
export const adieu = (a: Qui): number[] => ADIEU[a].flat();
