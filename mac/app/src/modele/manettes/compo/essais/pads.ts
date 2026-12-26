// Pour les essais : ce que devraient montrer les pads, écrit d'après le générateur des planches, sans passer par vues.ts.
import { expect } from 'vitest';

import { niveau } from '../../apc';
import { teinteApc, teinteDuFut } from '../teintes';
import { DONNEES, PLACE, type PetiteApp } from './maquettes';
import { numeroDuPad } from './messages';

/** Un pad attendu : une teinte de la palette et sa force ; null : éteint. */
export type Attendu = readonly [teinte: number, force: number] | null;
export type Planche = readonly (readonly Attendu[])[];

/** Compare les 64 pads à une planche écrite de haut en bas. */
export function comparer(app: PetiteApp, planche: Planche, dit = ''): void {
  expect(planche).toHaveLength(8);
  planche.forEach((rangee, r) => {
    expect(rangee).toHaveLength(8);
    rangee.forEach((p, c) => {
      const n = numeroDuPad(r, c);
      const attendu = p === null ? [0x90, n, 0] : [0x90 + niveau(p[1], app.reglages.lumiere), n, p[0]];
      expect(app.lumiere('apc', `pad ${n}`), `${dit} rangée ${r + 1}, colonne ${c + 1}`).toEqual(attendu);
    });
  });
}

/** pads_de d'outils/maquettes_compo.py : huit pas d'une piste, ses rangées ; un kit, dans les teintes de ses fûts. */
export function padsDe(place: number, page: number, app: PetiteApp): Attendu[][] {
  const m: Attendu[][] = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
  const g = app.pistes[place - 1]?.grille;
  const teinte = DONNEES.pistes[place - 1]?.teinte;
  if (g === undefined || teinte === undefined) return m;
  const haut = g.rangees === 4 ? 2 : 1;
  const bas = 8 - g.rangees * haut;
  for (const n of g.notes) {
    for (let q = 0; q < n.duree; q++) {
      const p = n.pas + q - page * 8;
      for (let h = 0; h < haut && p >= 0 && p < 8; h++) {
        const rangee = m[bas + (g.rangees - 1 - n.rangee) * haut + h];
        if (rangee !== undefined)
          rangee[p] = [
            g.rangees === 8 && place === PLACE.batterie ? teinteDuFut(7 - n.rangee) : teinteApc(teinte),
            q === 0 ? n.force : 0.42,
          ];
      }
    }
  }
  return m;
}
