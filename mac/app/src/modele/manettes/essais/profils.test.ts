// Les profils des deux appareils, hors de leurs rôles (compo/essais/) : leurs ports, leurs octets, leurs boutons, leurs
// teintes, la gamme des pads et la prise des faders.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { commandeApc, TEINTES_APC } from '../apc';
import { GAMMES, noteDuPad, ramener } from '../gamme';
import {
  commandeDe,
  depuisOctets,
  reconnaitre,
  REGLAGES,
  SURFACE,
  TEINTES_TENUS,
  type Commande,
  type Message,
} from '../index';
import { commandeMinilab, enAscii } from '../minilab';
import { PALETTE_APC, plusProche } from '../palette';
import { pousser, tourner } from '../prises';
import { TEINTES_COLONNES } from '../teintes';

const MAC = join(import.meta.dirname, '..', '..', '..', '..', '..');

const message = (m: Partial<Message> & Pick<Message, 'appareil'>): Message => ({
  sorte: 'note',
  canal: 0,
  numero: 0,
  valeur: 127,
  ...m,
});
const nom = (c: Commande | null): string => (c === null ? '' : `${c.nom} ${c.n}`);
const suite = (quoi: string, n: number, de = 0): string[] => Array.from({ length: n }, (_, k) => `${quoi} ${de + k}`);
const TOUS = Array.from({ length: 128 }, (_, n) => n);

describe('Les ports', () => {
  it('se reconnaissent à leur nom, quelle que soit la façon de l’écrire', () => {
    expect(reconnaitre('APC mini mk2 Control')).toEqual({ appareil: 'apc' });
    expect(reconnaitre('APC Mini mk2 APC mini mk2 Notes')).toEqual({ appareil: 'apc', port: 'notes' });
    expect(reconnaitre('APC mini mk2')).toEqual({ appareil: 'apc' });
    for (const n of ['Minilab3 MIDI', 'MiniLab 3', 'Minilab3 Minilab3 MIDI', 'MiniLab3']) {
      expect(reconnaitre(n), n).toEqual({ appareil: 'minilab' });
    }
  });
  it('les autres n’en sont pas : la première APC mini, le MiniLab 37, ses ports de service', () => {
    for (const n of [
      'APC MINI',
      'APC Key 25 mk2',
      'Minilab37 MIDI',
      'MiniLab mkII',
      'Minilab3 DIN THRU',
      'Minilab3 MCU',
      'Minilab3 ALV',
      '',
    ]) {
      expect(reconnaitre(n), n).toBeNull();
    }
  });
});

describe('Des octets aux événements', () => {
  const mini = { appareil: 'minilab' } as const;
  const notes = { appareil: 'apc', port: 'notes' } as const;

  it('chaque sorte de message, avec son port et son heure', () => {
    expect(depuisOctets(mini, [0x99, 36, 90], 12)).toEqual({
      ...mini,
      sorte: 'note',
      canal: 9,
      numero: 36,
      valeur: 90,
      heure: 12,
    });
    expect(depuisOctets(mini, new Uint8Array([0x89, 36, 64]))).toEqual({
      ...mini,
      sorte: 'note',
      canal: 9,
      numero: 36,
      valeur: 0,
    });
    expect(depuisOctets(notes, [0x90, 60, 0])).toEqual({ ...notes, sorte: 'note', canal: 0, numero: 60, valeur: 0 });
    expect(depuisOctets(mini, [0xb0, 86, 7])).toEqual({ ...mini, sorte: 'controle', canal: 0, numero: 86, valeur: 7 });
    expect(depuisOctets(mini, [0xa9, 40, 5])).toEqual({ ...mini, sorte: 'pression', canal: 9, numero: 40, valeur: 5 });
    expect(depuisOctets(mini, [0xd9, 5])).toEqual({ ...mini, sorte: 'pression_canal', canal: 9, numero: 0, valeur: 5 });
  });
  it('ce qui n’est pas pour une manette, ou coupé, ne donne rien', () => {
    for (const o of [[], [0xf8], [0xe0, 0, 64], [0x90], [0x90, 60], [0xb0, 1], [0xf0], [0xf0, 1, 2], [12, 13, 14]]) {
      expect(depuisOctets(mini, o), String(o)).toBeNull();
    }
  });
  it('ce qui va à l’app : tous les contrôles que l’app comprend, jamais la modulation ni la pédale', () => {
    expect(SURFACE.apc).toEqual({ canaux: 65535, controles: [] });
    expect(SURFACE.minilab.canaux).toBe(512);
    const compris = TOUS.filter(
      (numero) => commandeMinilab(message({ appareil: 'minilab', sorte: 'controle', numero })) !== null,
    );
    // La bande est une commande, mais l'app ne la prend au clavier que devant un kit.
    expect([1, ...SURFACE.minilab.controles]).toEqual(compris);
    expect(compris).not.toContain(64);
  });
});

describe('Chaque bouton est couvert', () => {
  it('l’APC mini mk2 : 64 pads, 8 boutons en bas, 8 à droite, Shift, 9 faders', () => {
    const notes = TOUS.map((numero) => nom(commandeApc(message({ appareil: 'apc', numero })))).filter((x) => x !== '');
    expect(notes).toEqual([...suite('pad', 64), ...suite('bas', 8), ...suite('droite', 8), 'shift 0']);
    const controles = TOUS.map((numero) => commandeApc(message({ appareil: 'apc', sorte: 'controle', numero })));
    expect(controles.map(nom).filter((x) => x !== '')).toEqual(suite('fader', 9));
    expect([0x30, 0x38].map((n) => nom(controles[n] ?? null))).toEqual(['fader 0', 'fader 8']);
  });
  it('l’APC mini mk2 : dans son mode Drum, ses pads restent compris', () => {
    const drum = TOUS.map((numero) => nom(commandeApc(message({ appareil: 'apc', canal: 9, numero }))));
    expect(drum.filter((x) => x !== '')).toEqual(suite('pad', 64));
  });
  it('le MiniLab 3, programmes DAW et Arturia : 16 pads, 8 molettes, 4 faders, la molette centrale, Shift et cinq pads', () => {
    const pads = TOUS.map((numero) => nom(commandeMinilab(message({ appareil: 'minilab', canal: 9, numero }))));
    expect(pads.filter((x) => x !== '')).toEqual(suite('pad', 16));
    expect(pads.indexOf('pad 0')).toBe(36);
    const parNumero = TOUS.map((numero) =>
      nom(commandeMinilab(message({ appareil: 'minilab', sorte: 'controle', numero }))),
    ).filter((x) => x !== '');
    const daw = [
      ...suite('molette', 8),
      ...suite('fader', 4),
      ...suite('centrale', 2),
      ...suite('pousser', 2),
      'shift 0',
      ...suite('shift_pad', 5, 3),
    ];
    expect([...parNumero].sort()).toEqual(['bande 0', ...daw, ...suite('molette', 8), ...suite('fader', 4)].sort());
    // Son clavier est au moteur : une note hors du canal des pads n'est pas une commande.
    expect(commandeMinilab(message({ appareil: 'minilab', numero: 40 }))).toBeNull();
  });
  it('les numéros ne se marchent pas dessus : la première bande, la pédale et la hauteur restent au moteur', () => {
    for (const numero of [0, 7, 64]) {
      expect(commandeDe(message({ appareil: 'minilab', sorte: 'controle', numero }), REGLAGES)).toBeNull();
    }
  });
});

describe('Les teintes', () => {
  const python = readFileSync(join(MAC, '..', 'outils', 'maquettes_grille_base.py'), 'utf8');
  const manettes = readFileSync(join(MAC, '..', 'outils', 'maquettes_grille.py'), 'utf8');
  const k = new Map([...python.matchAll(/(\w+)='(#[0-9A-F]{6})'/g)].map((m) => [m[1], m[2]]));
  const teintes = (texte: string): (string | undefined)[] =>
    [...texte.matchAll(/K\['(\w+)'\]/g)].map((m) => k.get(m[1]));

  it('sont celles des maquettes', () => {
    expect(teintes(/\nCOUL = \[(.*)\]/.exec(python)?.[1] ?? '')).toEqual(TEINTES_COLONNES);
    expect(teintes(/\nPADS_LIVE = \[([\s\S]*?)\)\]\n/.exec(manettes)?.[1] ?? '')).toEqual(TEINTES_TENUS);
  });
  it('de la palette de l’APC : 128, dont celles de l’exemple d’Akai', () => {
    expect(PALETTE_APC).toHaveLength(128);
    expect([0, 3, 5, 9, 41, 42, 63, 72, 101, 102, 127].map((n) => PALETTE_APC[n])).toEqual([
      '#000000',
      '#FFFFFF',
      '#FF0000',
      '#FF5400',
      '#0055FF',
      '#001D59',
      '#436400',
      '#FF0000',
      '#144C10',
      '#0D5038',
      '#4B1502',
    ]);
    // Une teinte de la palette est la plus proche d'elle-même.
    PALETTE_APC.forEach((t, n) => {
      if (n > 0) expect(PALETTE_APC[plusProche(t)]).toBe(t);
    });
  });
  it('des huit colonnes se distinguent, Batterie et Caisse à part, qui ont la même', () => {
    expect(TEINTES_APC).toHaveLength(8);
    expect(TEINTES_APC[4]).toBe(TEINTES_APC[6]);
    expect(new Set(TEINTES_APC).size).toBe(7);
    // Ni noir, ni gris : chacune a un ton.
    for (const n of TEINTES_APC) expect([0, 1, 2, 70, 71, 117, 118]).not.toContain(n);
  });
});

describe('L’écran du MiniLab', () => {
  it('n’a que l’ASCII : un accent tombe, ce qui n’a pas de lettre se dit « ? »', () => {
    expect(enAscii('Mélodie d’été, œuf №1')).toBe("Melodie d'ete, oeuf ?1");
  });
});

describe('La gamme', () => {
  it('ses sept premiers modes sont ceux de la DS ; le huitième, le phrygien dominant, a les notes de son mineur harmonique', () => {
    const c = readFileSync(join(MAC, '..', 'source', 'coeur', 'accords.c'), 'utf8');
    const bloc = /GAMMES\[NB_MODES\]\[7\] =\s*\{([\s\S]*?)\n\};/.exec(c)?.[1] ?? '';
    expect([...bloc.matchAll(/\{([^}]*)\}/g)].map((m) => (m[1] ?? '').split(',').map(Number))).toEqual(
      GAMMES.slice(0, 7),
    );
    const depuisLaQuarte = (GAMMES[6] ?? []).map((d) => (d + 5) % 12);
    expect(GAMMES).toHaveLength(8);
    expect([...depuisLaQuarte].sort((a, b) => a - b)).toEqual(GAMMES[7]);
  });
  it('un pad ne sort jamais de la gamme ni des 128 notes, dans les huit modes et les douze toniques', () => {
    for (const gamme of GAMMES) {
      for (let tonique = 0; tonique < 12; tonique++) {
        for (let octave = -1; octave <= 1; octave++) {
          const t = { tonique, gamme };
          const notes = Array.from({ length: 64 }, (_, n) => noteDuPad(n, t, octave));
          notes.forEach((n, pad) => {
            if (n === null) expect(octave).toBe(1);
            else expect(ramener(n, t)).toBe(n);
            // Le dernier pad d'une rangée est le premier de celle du dessus.
            if (pad % 8 === 7 && pad < 63) expect(notes[pad + 1]).toBe(n);
          });
        }
      }
    }
    expect(noteDuPad(32, { tonique: 0, gamme: GAMMES[0] ?? [] }, 0)).toBe(60);
  });
});

describe('Rien ne saute', () => {
  it('un fader jamais vu qui part du bas prend un réglage au repos ; ailleurs, il attend', () => {
    const neuf = { place: null, cible: '', pose: null };
    expect(pousser(neuf, 'a', 0.06, 0).pris).toBe(true);
    expect(pousser(neuf, 'a', 0.5, 0).pris).toBe(false);
    expect(pousser(neuf, 'a', 0.06, 0.4).pris).toBe(false);
    // Il menait autre chose : même place, autre valeur, il attend.
    const tenu = pousser(neuf, 'a', 0.5, 0.5).fader;
    expect(pousser(tenu, 'a', 0.52, 0.5).pris).toBe(true);
    expect(pousser(tenu, 'b', 0.52, 0.9).pris).toBe(false);
  });
  it('une molette arrive au bout avec sa valeur, et une molette au bout qui se répète avance encore', () => {
    expect(tourner(64, 127, 0.1)).toBe(1);
    expect(tourner(64, 0, 0.9)).toBe(0);
    expect(tourner(null, 90, 0.3)).toBe(0.3);
    expect(tourner(127, 127, 0.5)).toBeGreaterThan(0.5);
    expect(tourner(0, 0, 0.5)).toBeLessThan(0.5);
    for (let a = 0; a < 127; a++) {
      const v = tourner(a, a + 1, 0.4);
      expect(v).toBeGreaterThan(0.4);
      // Au dernier cran il ne reste qu'un pas : c'est le bout.
      if (a < 120) expect(v - 0.4).toBeLessThan(0.1);
    }
  });
});
