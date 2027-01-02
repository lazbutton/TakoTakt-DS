// Les lois du tour en six gestes (S829) : la cible de chaque étape, quand son geste est fait, où se pose la carte. Le
// tour joué dans l'app : essais/app/compose-tour.test.ts.
import { describe, expect, it } from 'vitest';

import { faite, leTrait, poserLaCarte, viser, type Releve, type Vise } from '../../src/interface/bureau/tour/loi';
import { tirage } from '../tirage';

const q = (nom: string, x = 0, y = 0): Vise => ({ nom, x, y, l: 40, h: 20 });

const AVANT: Releve = {
  joue: false,
  pas: 'a',
  sons: 'a',
  reglages: 'a',
  demandee: null,
  reprise: 0,
  section: null,
  exporte: false,
};

describe('le tour : ce qu’il montre', () => {
  it('le premier nom de l’étape qui est à l’écran, sinon le chemin', () => {
    const ecran = [q('COMPO'), q('lecture'), q('LIVE'), q('MIX')];
    expect(viser(ecran, 'lire', 500, 'compo')?.nom).toBe('lecture');
    expect(viser(ecran, 'ecrire', 500, 'compo')?.nom).toBe('COMPO');
    expect(viser([...ecran, q('grille')], 'ecrire', 500, 'compo')?.nom).toBe('grille');
    expect(viser(ecran, 'section', 500, 'compo')?.nom).toBe('LIVE');
    expect(viser([...ecran, q('scène 2')], 'section', 500, 'compo')?.nom).toBe('scène 2');
    expect(viser([...ecran, q('scène 2'), q('section 1')], 'section', 500, 'compo')?.nom).toBe('section 1');
    expect(viser(ecran, 'exporter', 500, 'compo')?.nom).toBe('MIX');
    expect(viser([...ecran, q('EXPORT THE SONG')], 'exporter', 500, 'compo')?.nom).toBe('EXPORT THE SONG');
    expect(viser([...ecran, q('exporter')], 'exporter', 500, 'compo')?.nom).toBe('exporter');
    expect(viser([], 'lire', 500, 'compo')).toBeNull();
  });
  it('sur MIX, la tranche de ce qui sort avant « Export » ; sur LIVE, son fader ne mène à rien', () => {
    const ecran = [q('volume ALL'), q('MIX'), q('LIVE')];
    expect(viser(ecran, 'exporter', 500, 'mix')?.nom).toBe('volume ALL');
    expect(viser(ecran, 'exporter', 500, 'live')?.nom).toBe('MIX');
    expect(viser([...ecran, q('EXPORT THE SONG')], 'exporter', 500, 'mix')?.nom).toBe('EXPORT THE SONG');
  });
  it('la molette la plus haute du panneau de droite, jamais un réglage du milieu', () => {
    const ecran = [q('réglage tranche.volume', 100, 10), q('réglage b', 600, 90), q('réglage a', 600, 40)];
    expect(viser(ecran, 'reglage', 500, 'compo')?.nom).toBe('réglage a');
    expect(viser(ecran.slice(0, 1), 'reglage', 500, 'compo')).toBeNull();
  });
});

describe('le tour : quand le geste est fait', () => {
  const ici = (x: Partial<Releve>): Releve => ({ ...AVANT, ...x });
  it('rien de changé : rien de fait', () => {
    for (const e of ['lire', 'ecrire', 'son', 'reglage', 'section', 'exporter'] as const)
      expect(faite(e, AVANT, AVANT)).toBe(false);
  });
  it('chaque étape a son geste', () => {
    expect(faite('lire', AVANT, ici({ joue: true }))).toBe(true);
    expect(faite('lire', ici({ joue: true }), ici({ joue: true }))).toBe(false);
    expect(faite('ecrire', AVANT, ici({ pas: 'b' }))).toBe(true);
    expect(faite('son', AVANT, ici({ sons: 'b', reglages: 'b' }))).toBe(true);
    expect(faite('reglage', AVANT, ici({ reglages: 'b' }))).toBe(true);
    // Un autre son n'est pas une molette tournée.
    expect(faite('reglage', AVANT, ici({ sons: 'b', reglages: 'b' }))).toBe(false);
    expect(faite('exporter', AVANT, ici({ exporte: true }))).toBe(true);
  });
  it('lancer une section : demandée en lecture, choisie à l’arrêt, ou montrée dans COMPOSE', () => {
    expect(faite('section', ici({ joue: true }), ici({ joue: true, demandee: 1 }))).toBe(true);
    expect(faite('section', AVANT, ici({ reprise: 1 }))).toBe(true);
    // La musique qui s'arrête ne lance rien.
    expect(faite('section', ici({ joue: true }), ici({ joue: false, reprise: 1 }))).toBe(false);
    expect(faite('section', ici({ section: 0 }), ici({ section: 1 }))).toBe(true);
    // Arriver sur COMPOSE non plus.
    expect(faite('section', AVANT, ici({ section: 0 }))).toBe(false);
  });
});

describe('le tour : où se pose la carte', () => {
  const F = { L: 960, H: 588, barre: 44 };
  const dans = (b: { x: number; y: number; l: number; h: number }): boolean =>
    b.x >= 0 && b.y >= 0 && b.x + b.l <= F.L && b.y + b.h <= F.H;
  const couvre = (a: Vise | { x: number; y: number; l: number; h: number }, b: typeof a): boolean =>
    a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

  it('sous un mot de la barre, à côté d’une molette, sans rien couvrir, dans la fenêtre', () => {
    const lecture = { x: 460, y: 12, l: 40, h: 20 };
    const c = poserLaCarte(lecture, F, 232, 110, 34);
    expect(c.y).toBeGreaterThan(lecture.y + lecture.h);
    const molette = { x: 760, y: 200, l: 60, h: 60 };
    const d = poserLaCarte(molette, F, 232, 110, 34);
    expect(d.x + d.l).toBeLessThan(molette.x);
    for (const x of [c, d]) expect(dans(x)).toBe(true);
  });
  it('sous ce qui est en haut, au-dessus de ce qui est large', () => {
    const section = { x: 480, y: 60, l: 60, h: 20 };
    const c = poserLaCarte(section, F, 232, 110, 34);
    expect(c.y).toBeGreaterThan(section.y + section.h);
    const grille = { x: 220, y: 320, l: 390, h: 110 };
    const d = poserLaCarte(grille, F, 232, 110, 34);
    expect(d.y + d.h).toBeLessThan(grille.y);
    const bouton = { x: 100, y: 390, l: 115, h: 30 };
    const e = poserLaCarte(bouton, F, 232, 110, 34, true);
    expect(e.y).toBeGreaterThan(bouton.y + bouton.h);
    for (const x of [c, d, e]) expect(dans(x)).toBe(true);
  });
  it('pour toute cible, dans la fenêtre ; une petite n’est jamais couverte', () => {
    const t = tirage(829);
    for (let i = 0; i < 2000; i++) {
      const l = 20 + t() * 200;
      const h = 20 + t() * 60;
      const cible = { x: t() * (F.L - l), y: t() * (F.H - h), l, h };
      const c = poserLaCarte(cible, F, 232, 118, 34);
      expect(dans(c), JSON.stringify(cible)).toBe(true);
      expect(couvre(c, cible), JSON.stringify(cible)).toBe(false);
    }
  });
  it('le trait va du bord de la carte au bord de la chose', () => {
    const carte = { x: 0, y: 0, l: 100, h: 80 };
    const chose = { x: 200, y: 20, l: 40, h: 40 };
    expect(leTrait(carte, chose)).toEqual([
      { x: 100, y: 40 },
      { x: 200, y: 40 },
    ]);
  });
});
