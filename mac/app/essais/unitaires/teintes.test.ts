// Les teintes de l'app sont celles des maquettes : K de outils/maquettes_mac_base.py, à l'identique.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { TRANCHES } from '../../src/gen/registre';

const APP = join(import.meta.dirname, '..', '..');
const maquettes = readFileSync(join(APP, '..', '..', 'outils', 'maquettes_mac_base.py'), 'utf8');
const feuille = readFileSync(join(APP, 'src', 'interface', 'teintes.css'), 'utf8');

function teintesDesMaquettes(): Map<string, string> {
  const k = /\nK = dict\(([\s\S]*?)\n\)/.exec(maquettes)?.[1] ?? '';
  return new Map([...k.matchAll(/(\w+)='(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1] ?? '', (m[2] ?? '').toLowerCase()]));
}

function teintesDeLApp(): Map<string, string> {
  return new Map(
    [...feuille.matchAll(/--([\w]+):\s*(#[0-9A-Fa-f]{6});/g)].map((m) => [m[1] ?? '', (m[2] ?? '').toLowerCase()]),
  );
}

it('les teintes de teintes.css sont celles de K', () => {
  const k = teintesDesMaquettes();
  expect(k.size).toBeGreaterThan(20);
  expect(Object.fromEntries(teintesDeLApp())).toEqual(Object.fromEntries(k));
});

it('le fond de la fenêtre avant son dessin est la teinte facade', () => {
  const principal = readFileSync(join(APP, 'src', 'principal', 'principal.ts'), 'utf8');
  const fond = /const FOND = '(#[0-9A-Fa-f]{6})'/.exec(principal)?.[1]?.toLowerCase();
  expect(fond).toBe(teintesDesMaquettes().get('facade'));
});

it('chaque tranche a une teinte qui existe', () => {
  const k = teintesDesMaquettes();
  // Celle de la sixième piste est des planches de Compo, repensé (l'ambre) : aucune des cinq, ni le citron du live.
  const compo = JSON.parse(readFileSync(join(APP, '..', 'maquettes', 'compo', 'donnees.json'), 'utf8')) as {
    teintes: Record<string, unknown>;
  };
  for (const t of TRANCHES) expect(k.has(t.teinte) || t.teinte in compo.teintes, t.id).toBe(true);
});
