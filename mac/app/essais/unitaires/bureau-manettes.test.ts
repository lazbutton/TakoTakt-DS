// Les contrôleurs dans la fenêtre du Mac (S632), sans écran : le motif tourné que tiennent les pads et son retour, la page
// MIDI qui range les ports, et aucun nom de machine dans ce que dit la fenêtre.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { entreesDe } from '../../src/interface/bureau/feuilles/reglages/midi.svelte';
import { rangEcrit, rendre, tourner } from '../../src/interface/bureau/manettes/tour';
import { reglage } from '../../src/gen/registre';
import {
  appliquer,
  attraper,
  enTour,
  valeurParmi,
  VARIATIONS_PAR_PISTE,
  type Operation,
  type Projet,
} from '../../src/modele';
import { laDemoReprise } from '../app/parcours';
import { ports } from './duo-ports';

const [MELODIE, KIT] = [3, 4] as const;
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const pas = (tranche: number, rang: number, note = 60): Operation => ({
  op: 'poser_pas',
  tranche,
  rang,
  pas: [{ reglages: tranche === KIT ? { 'frappe.actif': 1 } : { 'pas.actif': 1, 'pas.note': note }, verrous: {} }],
});

describe('le motif tourné', () => {
  const P = laDemoReprise();
  it('le pas 0 des pads est le premier de la variation ; rendu, tout est à sa place', () => {
    for (const tranche of [MELODIE, KIT])
      for (let v = 0; v < VARIATIONS_PAR_PISTE; v++) {
        const t = tourner(P, tranche, v);
        expect(t.pistes[tranche]?.pas.slice(0, 64)).toEqual(enTour(P.pistes[tranche]?.pas ?? [], v).slice(0, 64));
        expect(rendre(P, t, tranche, v, { op: 'nommer', cible: { quoi: 'piste', tranche }, nom: 'X' })).toBe(null);
        for (const rang of tranche === KIT ? [0, 15, 64 + 3, 7 * 64 + 40] : [0, 15, 40, 63]) {
          const o = pas(tranche, rang);
          const apres = faire(P, rendre(P, t, tranche, v, o));
          // Ce qu'on lit depuis la variation est ce que les pads ont posé ; rien d'autre n'a changé.
          expect(tourner(apres, tranche, v).pistes[tranche]).toEqual(faire(t, o).pistes[tranche]);
          // Dans les quatre lettres de la sienne, à sa place ; un kit y a ses huit fûts.
          const bloc = tranche === KIT ? 512 : 64;
          expect(rangEcrit(v, rang, tranche === KIT)).toBe(
            Math.floor(v / 4) * bloc + Math.floor(rang / 64) * 64 + ((v * 16 + (rang % 64)) % 64),
          );
        }
      }
  });
});

it('dans une boucle, la tranche qu’on pose fait taire celle qui jouait à ce pas, et elle seule', () => {
  const muet = btoa('\0'.repeat(96_000));
  const p = faire(laDemoReprise(), attraper(laDemoReprise(), { mesures: 2, mesure: 0, tempo: 120, frequence: 48000, canaux: 1, gain: 0, tranches: Array<string>(8).fill(muet) }, { tranche: KIT })); // prettier-ignore
  const q = (x: Projet, k: number): number[] =>
    (x.pistes[KIT]?.futs ?? []).flatMap((f, i) => (valeurParmi(f.frappes[k]?.reglages ?? {}, reglage('frappe.actif')) ? [i] : [])); // prettier-ignore
  const pleins = Array.from({ length: 64 }, (_, k) => k).filter((k) => q(p, k).length > 0);
  const k = pleins[1] ?? -1;
  const [avant = -1] = q(p, k);
  const v = Math.floor(k / 16);
  const autre = (avant + 3) % 8;
  const apres = faire(p, rendre(p, tourner(p, KIT, v), KIT, v, pas(KIT, autre * 64 + (k % 16))));
  expect([q(p, k), q(apres, k)]).toEqual([[avant], [autre]]);
  for (const x of pleins) if (x !== k) expect(q(apres, x)).toEqual(q(p, x));
});

describe('la page MIDI', () => {
  it('une ligne par appareil, les contrôleurs d’abord ; un clavier à lui, et le réseau n’en est jamais un', () => {
    const cle = { id: 'k', nom: 'Un clavier', reseau: 0, active: 0, vers: 255, horloge: 1 };
    const l = entreesDe([cle, ...ports('minilab', 'apc').entrees, { ...cle, id: 'r', nom: 'APC mini mk2 Control', reseau: 1 }], (a) => a === 'apc'); // prettier-ignore
    expect(l.map((x) => [x.appareil, x.ids, x.sert])).toEqual([
      ['apc', ['apc-c', 'apc-n'], true],
      ['minilab', ['mini', 'mini-din', 'mini-mcu'], false],
      [null, ['k'], false],
      [null, ['r'], false],
    ]);
  });

  it('la fenêtre ne nomme aucune machine', () => {
    const textes = join(import.meta.dirname, '..', '..', 'src', 'interface', 'textes');
    for (const f of readdirSync(textes).filter((x) => x.startsWith('bureau-'))) {
      const lus = readFileSync(join(textes, f), 'utf8').replaceAll(/\/\/.*|\/\*[^]*?\*\//g, '');
      expect(lus, f).not.toMatch(/\bapc\b|mini ?lab|akai|arturia|bcr ?32/i);
    }
  });
});
