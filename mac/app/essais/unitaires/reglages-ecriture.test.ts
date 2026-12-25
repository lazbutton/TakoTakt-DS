// Ce que les réglages lisent et écrivent : la sortie gardée, les nombres, les licences de TIERS.md.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FINE } from '../../src/gen/registre';
import {
  AU_CHOIX,
  BLOCS,
  enKHz,
  enMs,
  enSymboles,
  lireChoix,
  lireTiers,
  parDefaut,
  presente,
} from '../../src/interface/feuilles/reglages/ecriture';

describe('la sortie gardée', () => {
  it('se relit telle qu’elle a été écrite', () => {
    const c = { id: 'casque', nom: 'Casque', frequence: 44100, bloc: 128 };
    expect(lireChoix(JSON.stringify(c))).toEqual(c);
    expect(parDefaut(c)).toBe(false);
  });
  it('illisible, elle revient au choix du système', () => {
    for (const texte of [null, '', '{', 'null', '{"id":3}', '{"id":"a","nom":"b","frequence":-1,"bloc":0}']) {
      expect(lireChoix(texte), String(texte)).toEqual(AU_CHOIX);
    }
    expect(parDefaut(AU_CHOIX)).toBe(true);
  });
  it('est là si la liste l’a, ou si elle est celle du système', () => {
    const liste = [{ id: 'a', nom: 'A', frequences: [] }];
    expect(presente(AU_CHOIX, [])).toBe(true);
    expect(presente({ ...AU_CHOIX, id: 'a' }, liste)).toBe(true);
    expect(presente({ ...AU_CHOIX, id: 'b' }, liste)).toBe(false);
  });
});

describe('les nombres à l’anglaise, les raccourcis à la façon de macOS', () => {
  it('fréquences, durées d’un bloc', () => {
    expect([44100, 48000, 88200, 96000].map(enKHz)).toEqual(['44.1', '48', '88.2', '96'].map((n) => `${n}${FINE}kHz`));
    expect(enMs(256, 48000)).toBe(`5.3${FINE}ms`);
    expect(BLOCS[0]).toBe(0);
  });
  it('les signes de macOS, dans son ordre', () => {
    expect(enSymboles('CmdOrCtrl+,')).toBe('⌘,');
    expect(enSymboles('Shift+CmdOrCtrl+S')).toBe('⇧⌘S');
    expect(enSymboles('CmdOrCtrl+Plus')).toBe('⌘+');
    expect(enSymboles('CmdOrCtrl+-')).toBe('⌘−');
  });
});

describe('les licences', () => {
  const tiers = lireTiers(readFileSync(join(import.meta.dirname, '../../../TIERS.md'), 'utf8'));
  it('sont celles du tableau « Ce que l’app embarque », sans les outils', () => {
    const noms = tiers.map((t) => t.quoi).join(' | ');
    for (const nom of ['Electron', 'Svelte', 'Inter']) expect(noms).toContain(nom);
    expect(noms).not.toContain('vite');
    for (const t of tiers) {
      expect(t.version, t.quoi).not.toBe('');
      expect(t.licence, t.quoi).toMatch(/^(MIT|BSD|ISC|zlib|Apache-2\.0|OFL)/);
    }
  });
  it('sans tableau, rien', () => expect(lireTiers('# rien')).toEqual([]));
});
