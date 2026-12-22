// Les règles que tous les composants tiennent : aucune couleur en dur, des textes qui se lisent, les
// icônes des maquettes, aucun texte écrit hors de textes/.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ICONES, type Forme } from '../../src/interface/composants/icones';
import { meler } from '../../src/interface/composants/teintes';

const INTERFACE = join(import.meta.dirname, '..', '..', 'src', 'interface');
const lire = (...ou: string[]): string => readFileSync(join(INTERFACE, ...ou), 'utf8');
const ECRITS = ['composants', 'cadre', 'ecrans/importer', 'ecrans/pas'];
const fichiers = [...ECRITS, 'galerie'].flatMap((d) =>
  readdirSync(join(INTERFACE, d))
    .filter((f) => /\.(svelte|ts|css)$/.test(f))
    .map((f) => [`${d}/${f}`, lire(d, f)] as const),
);

it('aucune couleur en dur : tout vient de teintes.css, et de quelques encres dans composants.css', () => {
  for (const [nom, texte] of fichiers) {
    if (nom === 'composants/composants.css') continue;
    const sans = texte.replaceAll(/\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');
    expect(sans.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [], nom).toEqual([]);
  }
});

it('chaque teinte employée existe', () => {
  const connues = new Set(
    [...(lire('teintes.css') + lire('composants', 'composants.css')).matchAll(/--([\w]+):/g)].map((m) => m[1]),
  );
  // Celles qu'un composant pose lui-même, pour ses mesures.
  for (const [nom, texte] of fichiers) {
    const locales = new Set([...texte.matchAll(/style:--([\w]+)=|^\s*--(\w+):/gm)].map((m) => m[1] ?? m[2]));
    for (const [, v] of texte.matchAll(/var\(--([\w]+)\)/g)) {
      expect(connues.has(v) || locales.has(v), `${nom} : --${v ?? ''}`).toBe(true);
    }
  }
});

describe('le contraste des textes', () => {
  const T = Object.fromEntries(
    [...(lire('teintes.css') + lire('composants', 'composants.css')).matchAll(/--(\w+):\s*(#[0-9a-f]{6});/g)].map(
      (m) => [m[1] ?? '', m[2] ?? ''],
    ),
  );
  const t = (nom: string): string => {
    const c = T[nom];
    if (c === undefined) throw new Error(`teinte inconnue : ${nom}`);
    return c;
  };
  const clarte = (c: string): number =>
    [1, 3, 5]
      .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((s, x, i) => s + x * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0);
  const contraste = (a: string, b: string): number => {
    const [x, y] = [clarte(a), clarte(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const PISTES = ['rose', 'bleu', 'vert', 'violet', 'cyan', 'citron', 'second'];
  const cas: [string, string, string][] = [];
  const sur = (texte: string, fonds: readonly string[]): void => {
    for (const f of fonds) cas.push([`${texte} sur ${f}`, t(texte), t(f)]);
  };
  sur('legende', ['nuit', 'ecran', 'facade', 'panneau', 'releve']);
  sur('second', ['nuit', 'ecran', 'facade', 'panneau', 'releve']);
  sur('texte', ['nuit', 'ecran', 'facade', 'panneau', 'releve', 'survol', 'bord', 'creux']);
  sur('discret', ['nuit', 'ecran', 'facade', 'panneau']);
  sur('encre', [...PISTES, 'blanc']);
  sur('encre_ivoire', ['ivoire', ...PISTES]);
  sur('encre_note', ['ivoire']);
  for (const p of PISTES) {
    cas.push([`blanc sur ${p} à 30 %`, t('blanc'), meler(t('panneau'), t(p), 0.3)]);
    cas.push([`second sur ${p} à 26 %`, t('second'), meler(t('panneau'), t(p), 0.26)]);
    cas.push([`une note sur l’ivoire teinté de ${p}`, t('encre'), meler(t('ivoire'), t(p), 0.35)]);
    cas.push([`encre sur un pad ${p} à peine frappé`, t('encre'), meler(t('creux'), t(p), 0.65)]);
  }
  it.each(cas)('%s : au moins 4,5', (_, a, b) => {
    expect(contraste(a, b)).toBeGreaterThanOrEqual(4.5);
  });
});

it('les icônes sont celles des maquettes', () => {
  const python = readFileSync(join(INTERFACE, '..', '..', '..', '..', 'outils', 'maquettes_mac_base.py'), 'utf8');
  const bloc = /\nICONES = \{([\s\S]*?)\n\}/.exec(python)?.[1] ?? '';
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
      else expect([...f.rect], nom).toEqual(['x', 'y', 'width', 'height', 'rx'].map((a) => Number(lu(a))));
      expect(f.plein ?? '', nom).toBe(lu('fill') === '' ? '' : lu('stroke') === 'none' ? 'pleine' : 'remplie');
    });
  }
});

it('aucun texte français écrit dans un composant : ils sont dans textes/', () => {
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
