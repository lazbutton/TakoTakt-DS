// La feuille des sons, ses deux modules purs : les comptes et les listes des rayons sur les vrais sons de l'app,
// la marche des flèches, et les barres dessinées d'une forme ou d'une variation.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';
import { entreesDe, type Entree } from '../../src/interface/ecrans/sonotheque/catalogue';
import {
  avancer,
  comptesDe,
  listeDe,
  rayonDuSon,
  rayonPermis,
  type Vue,
} from '../../src/interface/feuilles/sons/choix';
import { BARRES, barresDe, barresDeVariation, colonnes } from '../../src/interface/feuilles/sons/formes';
import { FAMILLES, lireFichierSon, varier, type FichierSon } from '../../src/modele';

const SONS = fileURLToPath(new URL('../../../sons', import.meta.url));
const entrees = entreesDe(INDEX, []);
const vue = (v: Partial<Vue> = {}): Vue => ({ rayon: 'tous', caracteres: [], recherche: '', kits: false, ...v });
/** Les sons qu'une liste donne à entendre : une ligne et sa version poussée en font deux. */
const sons = (l: readonly Entree[]): number => l.reduce((n, e) => n + (e.pousse === null ? 1 : 2), 0);

describe('les rayons de la feuille', () => {
  it('comptent les 281 sons de l’app, les versions poussées comprises', () => {
    const c = comptesDe(entrees);
    expect(c.tous).toBe(281);
    expect(c.miens).toBe(0);
    expect(c.familles['solos']).toBe(44);
    expect(c.familles['nappes']).toBe(48);
    expect(Object.values(c.familles).reduce((a, b) => a + b, 0)).toBe(281);
  });

  it('donnent à entendre chacun des 281, pistes et batterie réunies', () => {
    const instruments = listeDe(entrees, vue());
    const kits = listeDe(entrees, vue({ kits: true }));
    expect(sons(instruments) + sons(kits)).toBe(281);
    expect(kits.every((e) => e.son.famille === 'kits')).toBe(true);
    expect(instruments.some((e) => e.son.famille === 'kits')).toBe(false);
  });

  it('rangent chaque son d’une piste dans une famille et une seule', () => {
    const parFamille = FAMILLES.flatMap((f) => listeDe(entrees, vue({ rayon: f }))).map((e) => e.son.id);
    expect(parFamille.slice().sort()).toEqual(
      listeDe(entrees, vue())
        .map((e) => e.son.id)
        .sort(),
    );
  });

  it('se filtrent par la recherche et les caractères, sans changer leurs comptes', () => {
    const doux = listeDe(entrees, vue({ rayon: 'solos', caracteres: ['doux'] }));
    expect(doux.length).toBeGreaterThan(0);
    expect(doux.every((e) => e.son.caracteres.includes('doux'))).toBe(true);
    expect(listeDe(entrees, vue({ recherche: 'siffleur' })).map((e) => e.son.id)).toContain('solos/siffleur');
    expect(listeDe(entrees, vue({ recherche: 'zzzz' }))).toEqual([]);
  });

  it('ne donnent les kits qu’à la batterie', () => {
    expect(rayonPermis('kits', true)).toBe(true);
    expect(rayonPermis('kits', false)).toBe(false);
    expect(rayonPermis('solos', true)).toBe(false);
    expect(rayonPermis('solos', false)).toBe(true);
    expect(rayonPermis('tous', true)).toBe(true);
    expect(rayonPermis('miens', false)).toBe(true);
  });

  it('s’ouvrent sur celui du son de la piste', () => {
    const siffleur = entrees.find((e) => e.son.id === 'solos/siffleur') ?? null;
    const kit = entrees.find((e) => e.son.famille === 'kits') ?? null;
    expect(rayonDuSon(siffleur, false)).toBe('solos');
    expect(rayonDuSon(kit, true)).toBe('kits');
    // Un son qui ne va pas à la piste, ou pas de son : tout ce qui lui va.
    expect(rayonDuSon(siffleur, true)).toBe('kits');
    expect(rayonDuSon(kit, false)).toBe('tous');
    expect(rayonDuSon(null, false)).toBe('tous');
  });
});

describe('les flèches', () => {
  it('avancent sans faire le tour', () => {
    expect(avancer(10, -1, 1)).toBe(0);
    expect(avancer(10, -1, -4)).toBe(0);
    expect(avancer(10, 0, -1)).toBe(0);
    expect(avancer(10, 3, 4)).toBe(7);
    expect(avancer(10, 7, 4)).toBe(9);
    expect(avancer(10, 9, 1)).toBe(9);
    expect(avancer(10, 12, 1)).toBe(0);
    expect(avancer(0, -1, 1)).toBeNull();
  });
});

/** Les sons d'une famille, tels que leurs fichiers les disent. */
const lire = (famille: string): FichierSon[] =>
  readdirSync(join(SONS, famille))
    .filter((f) => f.endsWith('.json'))
    .map((f) => lireFichierSon(readFileSync(join(SONS, famille, f), 'utf8')));

describe('les formes', () => {
  it('prennent une colonne de l’index sur deux', () => {
    const forme = Array.from({ length: 44 }, (_, k) => k);
    expect(colonnes(forme)).toHaveLength(BARRES);
    expect(colonnes(forme).slice(0, 3)).toEqual([0, 2, 4]);
  });

  it('tiennent dans leur cadre, centrées, et pâlissent les colonnes presque nulles', () => {
    const barres = barresDe([0, 2, 50, 100], 40, 20);
    for (const b of barres) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.l).toBeLessThanOrEqual(40);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.h).toBeLessThanOrEqual(20);
      expect(b.y + b.h / 2).toBeCloseTo(10);
    }
    expect(barres.map((b) => b.pale)).toEqual([true, true, false, false]);
    expect(barres[3]?.h).toBe(20);
    expect(barres[0]?.h).toBe(1.5);
  });

  it('relisent le dessin d’une variation : de 0 à 100, onze barres, et pas huit fois le même', () => {
    // Un solo sur six : huit variations d'un son coûtent une demi-seconde à calculer.
    for (const son of lire('solos').filter((_, k) => k % 6 === 0)) {
      const dessins = varier(son, 1).map((v) => barresDeVariation(v, son));
      for (const d of dessins) {
        expect(d).toHaveLength(11);
        expect(d.every((v) => v >= 0 && v <= 100)).toBe(true);
      }
      expect(new Set(dessins.map((d) => d.join())).size).toBeGreaterThan(1);
    }
  });
});
