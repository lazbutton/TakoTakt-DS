// Les lois des pistes, du plan et des annonces de l'établi (S414), sans fenêtre : sur de vrais sons d'usine et le
// modèle de l'app.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ANNONCES } from '../../src/interface/etabli/annonces/dessins';
import { lePlan, type ModuleDeSection, type PageDeSection } from '../../src/interface/etabli/plan/pages';
import { vignettes } from '../../src/interface/etabli/plan/taille';
import {
  apresRetrait,
  INSTRUMENTS,
  instrumentDe,
  laNouvelle,
  operationDAjout,
  peutAjouter,
  PISTES_MAX,
  seDuplique,
  seRetire,
  type Instrument,
} from '../../src/interface/etabli/pistes/loi';
import {
  appliquer,
  lesPistes,
  lireFichierSon,
  nomDeLaPiste,
  projetDuDepart,
  EMPTY,
  type FichierSon,
  type Projet,
} from '../../src/modele';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const son = (id: string): FichierSon => lireFichierSon(readFileSync(join(SONS, `${id}.json`)));
const DEPART = projetDuDepart(EMPTY, new Map(INSTRUMENTS.map((i) => [i.son, son(i.son)])));
/** Ce qu'on attend d'être là. */
const la = <T>(x: T | null | undefined): T => {
  if (x === null || x === undefined) throw new Error('il manque');
  return x;
};
const instrument = (id: string): Instrument => la(INSTRUMENTS.find((i) => i.id === id));
const ajouter = (p: Projet, id: string): Projet =>
  appliquer(p, operationDAjout(p, instrument(id), son(instrument(id).son))).projet;
const noms = (p: Projet): string[] => lesPistes(p).map((x) => nomDeLaPiste(p, x.tranche));

describe('les huit instruments', () => {
  it('ont chacun un son de la sonothèque qui se charge, et le dessin d’elle qui en joue', () => {
    expect(PISTES_MAX).toBe(8);
    expect(INSTRUMENTS).toHaveLength(8);
    for (const i of INSTRUMENTS) {
      expect(readFileSync(new URL(`../../src/interface/pupitre/ecrans/${i.dessin}.js`, import.meta.url))).toBeDefined();
      const p = ajouter(DEPART, i.id);
      const t = la(laNouvelle(DEPART, p));
      expect(la(p.pistes[t]).son.origine).toBe(i.son);
      expect(instrumentDe(p, t)?.id).toBe(i.id);
    }
  });

  it('se numérotent quand la piste est déjà là', () => {
    const p = ajouter(ajouter(DEPART, 'cordes'), 'cordes');
    expect(noms(p).slice(5)).toEqual(['Strings', 'Strings 2']);
    expect(noms(ajouter(DEPART, 'basse')).at(-1)).toBe('Bass 2');
    expect(noms(ajouter(DEPART, 'batterie')).at(-1)).toBe('Drums 2');
    expect(instrumentDe(ajouter(DEPART, 'batterie'), 8)?.id).toBe('batterie');
  });

  it('s’arrêtent à huit pistes', () => {
    let p = DEPART;
    for (const id of ['cordes', 'voix', 'samples']) p = ajouter(p, id);
    expect(lesPistes(p)).toHaveLength(8);
    for (const i of INSTRUMENTS) expect(peutAjouter(p, i)).toBe(false);
    for (const x of lesPistes(p)) expect(seDuplique(p, x.tranche)).toBe(false);
  });
});

describe('retirer et doubler', () => {
  it('garde toujours une piste, et dit laquelle choisir ensuite', () => {
    expect(seRetire(DEPART, 0)).toBe(true);
    expect(apresRetrait(DEPART, 1)).toBe(2);
    expect(apresRetrait(DEPART, 4)).toBe(3);
    let p = DEPART;
    for (const t of [1, 2, 3, 4]) p = appliquer(p, { op: 'retirer_piste', tranche: t }).projet;
    expect(seRetire(p, 0)).toBe(false);
    expect(seRetire(DEPART, 9)).toBe(false);
    expect(apresRetrait(p, 0)).toBeNull();
  });

  it('une copie prend sa tranche', () => {
    const p = appliquer(DEPART, { op: 'dupliquer_piste', tranche: 4 }).projet;
    expect(seDuplique(DEPART, 4)).toBe(true);
    expect(instrumentDe(p, la(laNouvelle(DEPART, p)))?.id).toBe('batterie');
  });
});

describe('le plan', () => {
  const PAGES = [5, 8, 20, 8, 7];

  it('tient sans défiler, avec les plus grandes vignettes', () => {
    for (const place of [
      { W: 760, H: 300, bas: true, z: 1 },
      { W: 1100, H: 620, bas: false, z: 1 },
      { W: 2200, H: 900, bas: false, z: 1.4 },
    ]) {
      const v = vignettes(PAGES, place);
      const n = Math.max(1, Math.floor((place.W - v.col + v.gx) / (v.w + v.gx)));
      const haut = PAGES.reduce(
        (a, p) => {
          const rangs = Math.ceil(p / n);
          return a + rangs * v.hauteur + (rangs - 1) * v.gy;
        },
        (PAGES.length - 1) * v.gs,
      );
      expect(haut).toBeLessThanOrEqual(place.H);
      expect(v.h).toBe(Math.round(v.w / 2));
    }
  });

  it('ne descend pas sous la plus petite vignette lisible', () => {
    expect(vignettes(PAGES, { W: 500, H: 100, bas: true, z: 1 }).w).toBeLessThanOrEqual(46);
    expect(vignettes(PAGES, { W: 500, H: 100, bas: false, z: 1 }).w).toBeLessThanOrEqual(58);
  });
});

describe('les pages du plan', () => {
  const page = (nom: string, o: Partial<PageDeSection> = {}): PageDeSection => ({ nom, aller: () => {}, ...o });
  const de = (chemin: string, ...pages: PageDeSection[]): [string, ModuleDeSection] => [
    chemin,
    pages.length > 0 ? { auPlan: pages } : {},
  ];
  const FICHIERS = Object.fromEntries([
    de('../sections/mix/Section.svelte', page('SPACE'), page('TRACKS 1-4')),
    de('../sections/sound/Section.svelte', page('PICK', { rang: 0 })),
    de('../sections/sound/etapes/tone/Etape.svelte', page('TONE', { rang: 2, pour: 'inst' })),
    de('../sections/sound/etapes/hit/Etape.svelte', page('HIT', { rang: 1, pour: 'kit' })),
    de('../sections/live/Section.svelte'),
  ]);
  const noms = (sorte: 'inst' | 'kit'): string[] =>
    lePlan(FICHIERS, sorte, () => {}).flatMap((s) => s.pages.map((p) => `${s.section} ${p.nom}`));

  it('suivent la ligne du haut et leur rang, et ne montrent que celles de la piste', () => {
    expect(noms('inst')).toEqual(['sound PICK', 'sound TONE', 'mix SPACE', 'mix TRACKS 1-4', 'live LIVE']);
    expect(noms('kit')).toEqual(['sound PICK', 'sound HIT', 'mix SPACE', 'mix TRACKS 1-4', 'live LIVE']);
  });

  it('mènent à une section qui ne dit rien', () => {
    const allees: string[] = [];
    lePlan(FICHIERS, 'inst', (s) => allees.push(s))
      .flatMap((s) => s.pages)
      .at(-1)
      ?.aller();
    expect(allees).toEqual(['live']);
  });
});

describe('les annonces', () => {
  it('sont quinze, chacune un dessin qu’elle a', () => {
    expect(ANNONCES).toHaveLength(15);
    for (const n of ANNONCES)
      expect(readFileSync(new URL(`../../src/interface/pupitre/ecrans/${n}.js`, import.meta.url))).toBeDefined();
  });
});
