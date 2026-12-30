// Les lois que l'écran Modulation dessine, contre celles du moteur (mac/moteur/src/voix) : un segment de
// dessin, les formes d'un LFO, ce qu'un fil fait de sa source et de son réglage, le suiveur, la grille.
import { describe, expect, it } from 'vitest';

import { GRILLE, reglage } from '../../src/gen/registre';
import {
  aimanter,
  ajouterPoint,
  allureDe,
  chemin,
  colonnesDe,
  courberFil,
  CYCLES,
  deplacerPoint,
  doser,
  FORME,
  formeLfo,
  frappesDeLaMesure,
  interpoler,
  lignesDe,
  mener,
  nomDuBut,
  ordreDesFormes,
  peindre,
  periodeMs,
  placeLecture,
  quantiteDePose,
  RAIDEUR,
  reperes,
  semer,
  suivre,
  valeurDeBorne,
  borneDeValeur,
  type TempsLfo,
} from '../../src/interface/ecrans/modulation/lois';
import { fauteDuDessin } from '../../src/modele/lire';
import type { Json, PointDessin } from '../../src/modele';

const COUPURE = reglage('filtre1.coupure');

describe('un dessin', () => {
  const points: PointDessin[] = [
    [0.25, 1, 0],
    [0.5, 0, 0],
    [0.5, 0.8, 1],
    [0.75, 0.2, 0],
  ];

  it('tient sa première et sa dernière valeur au-delà des bouts ; deux points à la même place sautent', () => {
    expect(interpoler(points, 0)).toBe(1);
    expect(interpoler(points, 0.9)).toBe(0.2);
    expect(interpoler(points, 0.375)).toBeCloseTo(0.5);
    expect(interpoler(points, 0.5)).toBe(0.8);
    expect(interpoler([], 0.3)).toBe(0.5);
  });

  it('une courbure positive passe au-dessus de la droite, en montant comme en descendant', () => {
    expect(
      interpoler(
        [
          [0, 0, 0.5],
          [1, 1, 0],
        ],
        0.5,
      ),
    ).toBeGreaterThan(0.5);
    expect(
      interpoler(
        [
          [0, 1, 0.5],
          [1, 0, 0],
        ],
        0.5,
      ),
    ).toBeGreaterThan(0.5);
    expect(
      interpoler(
        [
          [0, 0, -0.5],
          [1, 1, 0],
        ],
        0.5,
      ),
    ).toBeLessThan(0.5);
  });

  it('l’exponentielle est celle de la DS (courbe.h) : ln 1000', () => {
    expect(RAIDEUR).toBeCloseTo(6.907755278982137, 12);
    expect(chemin(0, 3)).toBe(0);
    expect(chemin(1, 3)).toBeCloseTo(1);
    expect(chemin(0.3, 0)).toBe(0.3);
  });

  it('poser, déplacer, peindre : les points restent en ordre et dans leurs bornes', () => {
    const { points: p, rang } = ajouterPoint(points, 0.6, 2);
    expect(rang).toBe(3);
    expect(p[3]).toEqual([0.6, 1, 1]);
    expect(deplacerPoint(p, 3, 0.9, -1)[3]).toEqual([0.75, 0, 1]);
    const peint = peindre(points, 0.6, 0.4, 8);
    expect(fauteDuDessin(peint as unknown as Json)).toBeNull();
    expect(interpoler(peint, 0.55)).toBeCloseTo(0.4);
    expect(interpoler(peint, 0.3)).toBeCloseTo(interpoler(points, 0.3), 1);
    // Sur un dessin vide, une case toute seule.
    expect(peindre([], 0, 1, 4)).toEqual([
      [0, 1, 0],
      [0.25, 1, 0],
    ]);
  });

  it('une forme semée se relit comme la forme, et le modèle l’accepte', () => {
    for (const f of [FORME.sinus, FORME.tri, FORME.scie, FORME.descente, FORME.carre, FORME.escalier, FORME.hasard]) {
      const s = semer(f);
      expect(fauteDuDessin(s as unknown as Json), String(f)).toBeNull();
      for (const x of [0.05, 0.3, 0.55, 0.8]) {
        if (f === FORME.sinus || f === FORME.hasard) continue;
        expect(2 * interpoler(s, x) - 1, `${f} à ${x}`).toBeCloseTo(formeLfo(f, x, []), 5);
      }
    }
    expect(aimanter(0.3, 16)).toBe(0.3125);
    expect(aimanter(0.3, 0)).toBe(0.3);
  });
});

describe('un LFO', () => {
  it('les formes du moteur, de −1 à 1', () => {
    expect([0, 0.25, 0.75].map((p) => formeLfo(FORME.tri, p, []))).toEqual([0, 1, -1]);
    expect([0.2, 0.7].map((p) => formeLfo(FORME.carre, p, []))).toEqual([1, -1]);
    expect(formeLfo(FORME.scie, 0.75, [])).toBe(0.5);
    expect(formeLfo(FORME.descente, 0.75, [])).toBe(-0.5);
    expect(formeLfo(FORME.sinus, 0.25, [])).toBeCloseTo(1);
    expect(formeLfo(FORME.escalier, 0.99, [])).toBeCloseTo(1);
    expect(formeLfo(FORME.dessin, 0.5, [])).toBe(0);
    expect(formeLfo(FORME.dessin, 0.5, [[0, 1, 0]])).toBe(1);
  });

  it('toutes les formes du registre ont leur bouton, une fois', () => {
    const n = reglage('lfo1.forme').choix.length;
    expect([...ordreDesFormes(n)].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    expect(ordreDesFormes(n + 2)).toHaveLength(n + 2);
  });

  const t: TempsLfo = { synchro: true, division: 3, vitesse: 2, rapide: false, depart: 2, phase: 0, tempo: 120 };

  it('une division par rang du registre ; une mesure à 120 dure deux secondes', () => {
    expect(CYCLES).toHaveLength(reglage('lfo1.division').choix.length);
    expect(periodeMs(t)).toBe(2000);
    expect(periodeMs({ ...t, synchro: false, vitesse: 4 })).toBe(250);
    // Rapide, seize fois plus ; calé, il n'y change rien.
    expect(periodeMs({ ...t, synchro: false, vitesse: 4, rapide: true })).toBe(250 / 16);
    expect(periodeMs({ ...t, rapide: true })).toBe(2000);
    expect([t, { ...t, synchro: false }, { ...t, synchro: false, rapide: true }].map(allureDe)).toEqual([
      'calee',
      'libre',
      'rapide',
    ]);
  });

  it('sa place pendant la lecture : le pas du morceau ; rien quand il part d’une note', () => {
    expect(placeLecture(t, 33.4)).toBeCloseTo(1.4 / 16);
    expect(placeLecture({ ...t, phase: 90 }, 32)).toBeCloseTo(0.25);
    expect(placeLecture({ ...t, depart: 1 }, 32)).toBeNull();
    expect(placeLecture({ ...t, depart: 3 }, 32)).toBeNull();
    expect(placeLecture({ ...t, synchro: false, depart: 0 }, 32)).toBeNull();
    // Libre en Hz mais reparti à la mesure : un quart de seconde fait un demi-cycle à 2 Hz.
    expect(placeLecture({ ...t, synchro: false }, 18)).toBeCloseTo(0.5);
  });

  it('ses repères : des temps du morceau pour des mesures entières, des durées sinon', () => {
    expect(reperes(t, 2)).toEqual([{ temps: '3.1' }, { temps: '3.2' }, { temps: '3.3' }, { temps: '3.4' }]);
    expect(reperes({ ...t, division: 2 }, 3)).toEqual([
      { temps: '3.1' },
      { temps: '3.3' },
      { temps: '4.1' },
      { temps: '4.3' },
    ]);
    expect(reperes({ ...t, division: 5 }, 0)).toEqual([{ ms: 0 }, { ms: 125 }, { ms: 250 }, { ms: 375 }]);
  });
});

describe('un fil', () => {
  const f = { quantite: 50, courbe: 0, sens: 0, decalage: 0 };

  it('le sens « Haut » d’une source à deux signes va de 0 à 1, « Autour » d’une source à un signe de −1 à 1', () => {
    expect(doser(f, 'lfo1', -1)).toBe(0);
    expect(doser(f, 'lfo1', 1)).toBe(0.5);
    expect(doser({ ...f, sens: 1 }, 'velocite', 0)).toBe(-0.5);
    expect(doser({ ...f, sens: 1 }, 'lfo1', -1)).toBe(-0.5);
    expect(doser({ ...f, decalage: 100 }, 'velocite', 0)).toBe(0.5);
  });

  it('les courbes : Expo au cube, Log son miroir, des deux côtés de zéro', () => {
    expect(courberFil(1, -0.5)).toBe(-0.125);
    expect(courberFil(2, 0.5)).toBe(0.875);
    expect(courberFil(2, -0.5)).toBe(-0.875);
  });

  const apport = { dose: 0.1, minimum: 0, maximum: 100 };

  it('un réglage exponentiel se multiplie, un linéaire s’ajoute, une hauteur va à des octaves', () => {
    expect(mener(COUPURE, 100, [apport])).toBeCloseTo(100 * (COUPURE.max / COUPURE.min) ** 0.1, 3);
    const pano = reglage('ampli.pano');
    expect(mener(pano, 0, [apport])).toBeCloseTo(0.1 * (pano.max - pano.min), 6);
    const fin = reglage('osc1.fin');
    expect(mener(fin, 0, [apport])).toBeCloseTo(0.1 * (fin.etendueMod ?? 0), 6);
  });

  it('il ne pousse pas au-delà de ses bornes', () => {
    const maximum = borneDeValeur(COUPURE, 810);
    expect(mener(COUPURE, 98, [{ dose: 1, minimum: 0, maximum }])).toBeCloseTo(810, 3);
    expect(valeurDeBorne(COUPURE, maximum)).toBeCloseTo(810, 3);
  });

  it('un clic pose un quart de course ; un centième pour une hauteur', () => {
    expect(quantiteDePose(COUPURE)).toBe(25);
    expect(quantiteDePose(reglage('osc1.fin'))).toBe(1);
  });
});

describe('le suiveur', () => {
  const s = { attaque: 10, tient: 40, relache: 160, seuil: -20 };

  it('monte tout droit, tient, redescend au centième ; sous le seuil, moins', () => {
    const frappes = [{ ms: 0, niveau: 1 }];
    expect(suivre(frappes, s, 5)).toBe(0.5);
    expect(suivre(frappes, s, 40)).toBe(1);
    expect(suivre(frappes, s, 210)).toBeCloseTo(0.01);
    expect(suivre([{ ms: 0, niveau: 0.05 }], s, 30)).toBeCloseTo(0.5);
    expect(suivre(frappes, s, -1)).toBe(0);
  });

  it('les frappes d’une mesure, avec celles d’avant qui sonnent encore ; le motif tourne', () => {
    const niveaux = [1, 0, 0, 0, 0.5, 0, 0, 0];
    const f = frappesDeLaMesure(niveaux, 3, 2, 100);
    expect(f.map((x) => x.ms / 100)).toEqual([-16, -12, -8, -4, 0, 4, 8, 12]);
    expect(frappesDeLaMesure(niveaux, 3, 0, 100).map((x) => x.ms)).toEqual([0, 400, 800, 1200]);
    expect(frappesDeLaMesure([], 3, 0, 100)).toEqual([]);
  });
});

describe('la grille', () => {
  it('les seize colonnes visent la voix : les quatre pistes les ont, pas la batterie', () => {
    for (const t of [0, 1, 2, 3]) expect(colonnesDe(t)).toHaveLength(16);
    expect(colonnesDe(4)).toEqual([]);
  });

  it('les lignes du registre, plus le LFO 4 et les sources employées sans ligne', () => {
    expect(lignesDe([], 'lfo1')).toEqual(GRILLE.lignes);
    const avec = lignesDe([{ source: 'env_ampli', cible: 'ampli.pano', reglages: {} }], 'lfo4');
    expect(avec.indexOf('lfo4')).toBe(avec.indexOf('lfo3') + 1);
    expect(avec.at(-1)).toBe('env_ampli');
  });

  it('un but qui porte le même nom qu’un autre dit son groupe', () => {
    expect(nomDuBut('filtre1.coupure')).toEqual({ nom: 'Cutoff', groupe: '' });
    expect(nomDuBut('filtre2.coupure')).toEqual({ nom: 'Cutoff', groupe: 'Filter 2' });
  });
});
