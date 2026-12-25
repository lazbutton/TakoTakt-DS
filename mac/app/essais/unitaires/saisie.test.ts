// Ce qu'on tape dans une cellule se lit comme l'écran l'écrit.
import { describe, expect, it } from 'vitest';

import { ecrireEnLigne, reglage, REGLAGES, type IdReglage } from '../../src/gen/registre';
import { aLaPlace } from '../../src/interface/composants/gestes';
import { lireSaisie } from '../../src/interface/composants/saisie';

const lire = (id: IdReglage, texte: string, valeur = reglage(id).defaut): number | null =>
  lireSaisie(reglage(id), texte, valeur);

it('relit ce que le registre écrit, pour tous les réglages', () => {
  let vus = 0;
  for (const r of REGLAGES) {
    for (let i = 0; i <= 60; i++) {
      const v = aLaPlace(r, i / 60);
      const ecrit = ecrireEnLigne(r, v);
      const lu = lireSaisie(r, ecrit, v);
      expect(lu, `${r.id} : « ${ecrit} »`).not.toBeNull();
      // « A–E 35 % » : l'étape se redit d'après la part arrondie, qui peut être au bord de la suivante.
      if (r.ecriture === 'etapes') expect(lu).toBeCloseTo(v, 0);
      else expect(ecrireEnLigne(r, lu ?? NaN), r.id).toBe(ecrit);
      vus++;
    }
  }
  expect(vus).toBe(REGLAGES.length * 61);
});

describe('une grandeur', () => {
  it('sans unité, prend celle de l’écran', () => {
    expect(lire('filtre1.coupure', '4', 3300)).toBe(4000);
    expect(lire('filtre1.coupure', '4,5', 3300)).toBe(4500);
    expect(lire('filtre1.coupure', '440', 200)).toBe(440);
    expect(lire('env_ampli.attaque', '2', 1500)).toBe(2000);
    expect(lire('env_ampli.attaque', '2', 38)).toBe(2);
  });
  it('sauf si elle sortirait des bornes', () => {
    expect(lire('filtre1.coupure', '800', 3300)).toBe(800);
    expect(lire('env_ampli.attaque', '300', 1500)).toBe(300);
  });
  it('avec son unité, la suit', () => {
    expect(lire('filtre1.coupure', '1.2khz', 200)).toBe(1200);
    expect(lire('filtre1.coupure', '1,2 k', 200)).toBe(1200);
    expect(lire('filtre1.coupure', '300 Hz', 3300)).toBe(300);
    expect(lire('env_ampli.attaque', '1,5 s', 38)).toBe(1500);
  });
  it('se borne', () => {
    expect(lire('filtre1.reso', '400')).toBe(100);
    expect(lire('tranche.volume', '-200')).toBe(-90);
    expect(lire('osc1.demi_tons', '−30')).toBe(-24);
  });
});

describe('les bouts d’une course', () => {
  it('« Off » rend le bout où le réglage ne fait rien', () => {
    expect(lire('echo.coupe_haut', 'off', 5200)).toBe(20_000);
    expect(lire('bits.frequence', 'Off', 8000)).toBe(48_000);
    expect(lire('egaliseur.coupe_bas', 'off', 90)).toBe(20);
  });
  it('depuis « Off », un petit nombre est en kHz, un grand en Hz', () => {
    expect(lire('echo.coupe_haut', '12', 20_000)).toBe(12_000);
    expect(lire('echo.coupe_haut', '900', 20_000)).toBe(900);
    expect(lire('egaliseur.coupe_bas', '40', 20)).toBe(40);
  });
});

describe('les autres écritures', () => {
  it('une note, un pano, une fraction, un facteur, un minimum', () => {
    expect(lire('pas.note', 'C3')).toBe(60);
    expect(lire('pas.note', 'bb2')).toBe(58);
    expect(lire('pas.note', 'f#-1')).toBe(18);
    expect(lire('pas.note', '61')).toBe(61);
    expect(lire('tranche.pano', 'l12')).toBe(-12);
    expect(lire('tranche.pano', 'R 30')).toBe(30);
    expect(lire('tranche.pano', 'c')).toBe(0);
    expect(lire('echo.temps_pas', '3/8')).toBe(6);
    expect(lire('echo.temps_pas', '6')).toBe(6);
    expect(lire('tranche.volume', '−∞')).toBe(-90);
    expect(lire('osc1.unisson', 'off', 3)).toBe(1);
  });
  it('une unité au singulier comme au pluriel', () => {
    expect(lire('motif.longueur', '1 step')).toBe(1);
    expect(lire('motif.longueur', '16 steps')).toBe(16);
    expect(lire('scene.cycle', '1 bar')).toBe(1);
    expect(lire('accord.duree', '4 beats')).toBe(4);
  });
  it('un choix par son nom, sans accent, ou par son début s’il est seul à commencer ainsi', () => {
    expect(lire('osc1.onde', 'Squâre')).toBe(1);
    expect(lire('osc1.onde', 'si')).toBe(3);
    expect(lire('osc1.onde', 's')).toBeNull(); // Saw, Square ou Sine
    expect(lire('lfo1.synchro', 'on')).toBe(1);
    expect(lire('filtre1.voyelle', 'O')).toBe(75);
  });
});

it('ne devine pas ce qui ne se comprend pas', () => {
  for (const t of ['', '   ', 'abc', '3 dB', '--3', '1e999', 'NaN', 'Infinity', '4 %', '3..4']) {
    expect(lire('filtre1.coupure', t, 3300), `« ${t} »`).toBeNull();
  }
  expect(lire('echo.temps_pas', '3/0')).toBeNull();
});
