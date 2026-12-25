// Les règles que tient la nouvelle interface, comme composants.test.ts les tient pour l'ancienne : ses teintes sont
// celles des nouvelles maquettes, aucune couleur en dur, ses icônes sont les leurs, aucun texte hors de textes/.
// Tout ce qui se pose dans composants/grille/, modes/, feuilles/ et ecrans/morceau/ y passe, dossiers compris.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Forme } from '../../src/interface/composants/icones';
import { ICONES } from '../../src/interface/composants/grille/icones';

const APP = join(import.meta.dirname, '..', '..');
const INTERFACE = join(APP, 'src', 'interface');
const MAQUETTES = readFileSync(join(APP, '..', '..', 'outils', 'maquettes_grille_base.py'), 'utf8');
const lire = (...ou: string[]): string => readFileSync(join(INTERFACE, ...ou), 'utf8');

/** Où l'on écrit de l'interface : pas de texte en dur. La galerie, elle, redit les mots des planches. */
const ECRITS = ['composants/grille', 'modes', 'feuilles', 'ecrans/morceau'];
const fichiers = [...ECRITS, 'galerie/grille'].flatMap((d) =>
  existsSync(join(INTERFACE, d))
    ? readdirSync(join(INTERFACE, d), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.(svelte|ts|css)$/.test(f))
        .map((f) => [`${d}/${f}`, lire(d, f)] as const)
    : [],
);

const teintesDe = (feuille: string): Map<string, string> =>
  new Map([...feuille.matchAll(/--(\w+):\s*(#[0-9A-Fa-f]{6});/g)].map((m) => [m[1] ?? '', (m[2] ?? '').toLowerCase()]));

describe('les teintes', () => {
  const k = new Map(
    [...(/\nK = dict\(([\s\S]*?)\n\)/.exec(MAQUETTES)?.[1] ?? '').matchAll(/(\w+)='(#[0-9A-Fa-f]{6})'/g)].map((m) => [
      m[1] ?? '',
      (m[2] ?? '').toLowerCase(),
    ]),
  );
  const grille = lire('composants', 'grille', 'teintes.css');

  it('sous .grille, ce sont celles de K dans maquettes_grille_base.py', () => {
    expect(k.size).toBe(30);
    // Celles de tous, puis ce que la nouvelle interface ajoute et ce qu'elle change ; l'encre est avec les composants.
    const encre = teintesDe(lire('composants', 'composants.css')).get('encre');
    const vues = new Map([...teintesDe(lire('teintes.css')), ...teintesDe(grille), ['encre', encre ?? '']]);
    expect(Object.fromEntries(vues)).toEqual(Object.fromEntries(k));
  });

  it('seuls « discret » et « legende » changent, et seulement sous .grille : l’ancienne interface garde les siens', () => {
    const [racine = '', sous = ''] = grille.replaceAll(/\/\*[\s\S]*?\*\//g, '').split('.grille');
    const anciennes = teintesDe(lire('teintes.css'));
    for (const nom of teintesDe(racine).keys()) expect(anciennes.has(nom), nom).toBe(false);
    expect([...teintesDe(sous).keys()].sort()).toEqual(['discret', 'legende']);
    for (const [nom, c] of teintesDe(sous)) expect(anciennes.get(nom), nom).not.toBe(c);
  });
});

it('aucune couleur en dur : tout vient des feuilles de teintes', () => {
  for (const [nom, texte] of fichiers) {
    if (nom === 'composants/grille/teintes.css' || nom === 'modes/teintes.css') continue;
    const sans = texte.replaceAll(/\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');
    expect(sans.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [], nom).toEqual([]);
  }
});

it('chaque teinte employée existe', () => {
  const feuilles =
    lire('teintes.css') +
    lire('composants', 'composants.css') +
    lire('composants', 'grille', 'teintes.css') +
    lire('modes', 'teintes.css');
  const connues = new Set([...feuilles.matchAll(/--([\w]+):/g)].map((m) => m[1]));
  for (const [nom, texte] of fichiers) {
    // Celles qu'un composant pose lui-même, pour ses mesures.
    const locales = new Set([...texte.matchAll(/style:--([\w]+)=|^\s*--(\w+):/gm)].map((m) => m[1] ?? m[2]));
    for (const [, v] of texte.matchAll(/var\(--([\w]+)\)/g)) {
      expect(connues.has(v) || locales.has(v), `${nom} : --${v ?? ''}`).toBe(true);
    }
  }
});

it('les icônes sont celles des nouvelles maquettes', () => {
  const bloc = /\nICONES = \{([\s\S]*?)\n\}/.exec(MAQUETTES)?.[1] ?? '';
  // Les morceaux d'une même icône sont des chaînes Python à la suite.
  const maquettes = new Map(
    [...bloc.matchAll(/'(\w+)':\s*((?:\s*'[^']*')+)/g)].map((m) => [
      m[1] ?? '',
      [...(m[2] ?? '').matchAll(/'([^']*)'/g)].map((x) => x[1]).join(''),
    ]),
  );
  expect([...maquettes.keys()].sort()).toEqual(Object.keys(ICONES).sort());
  const nombres = (s: string): number[] => (s.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
  for (const [nom, formes] of Object.entries(ICONES) as [string, readonly Forme[]][]) {
    const attendues = [...(maquettes.get(nom) ?? '').matchAll(/<(path|circle|rect) ([^>]*)>/g)];
    expect(formes.length, nom).toBe(attendues.length);
    formes.forEach((f, i) => {
      const attributs = attendues[i]?.[2] ?? '';
      const lu = (a: string): string => new RegExp(`(?:^| )${a}="([^"]*)"`).exec(attributs)?.[1] ?? '';
      if ('d' in f) expect(nombres(f.d), nom).toEqual(nombres(lu('d')));
      else if ('rond' in f) expect([...f.rond], nom).toEqual(['cx', 'cy', 'r'].map((a) => Number(lu(a))));
      else expect([...f.rect], nom).toEqual(['x', 'y', 'width', 'height', 'rx'].map((a) => Number(lu(a) || '0')));
      expect(f.plein ?? '', nom).toBe(lu('fill') === '' ? '' : lu('stroke') === 'none' ? 'pleine' : 'remplie');
      expect(f.trait ?? '', nom).toBe(lu('stroke-width') === '' ? '' : Number(lu('stroke-width')));
    });
  }
});

it('aucun texte français écrit dans la fenêtre, une feuille ou un élément : ils sont dans textes/', () => {
  for (const [nom, texte] of fichiers) {
    if (!ECRITS.some((d) => nom.startsWith(`${d}/`)) || !nom.endsWith('.svelte')) continue;
    const balises = texte.replaceAll(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
    const attributs = [...balises.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"{]+)"/g)].map((m) => m[1]);
    expect(attributs, nom).toEqual([]);
    // Ce qui reste une fois retirées les expressions (leurs accolades s'emboîtent), puis les balises.
    let fond = 0;
    const sans = [...balises].filter((c) => (c === '{' ? fond++ : c === '}' ? fond-- : fond) === 0 && c !== '{');
    const nus = sans.join('').replaceAll(/<[^>]*>/g, '');
    expect(nus.replaceAll(/[^\p{L}]/gu, ''), nom).toBe('');
  }
});

it('un vue.ts (ou planches-grille.ts) n’importe que des types : il se lit sous Node, sans Svelte ni fenêtre', () => {
  for (const [nom, texte] of fichiers) {
    if (!nom.endsWith('/vue.ts') && !nom.endsWith('/planches-grille.ts')) continue;
    const imports = [...texte.matchAll(/^import\s+(type\s+)?/gm)];
    expect(imports.length, nom).toBeGreaterThan(0);
    for (const m of imports) expect(m[1], `${nom} : un import qui n'est pas « import type »`).toBeDefined();
  }
});
