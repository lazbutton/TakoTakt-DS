// Les gestes d'une cellule, sans écran : glisser, Maj, les flèches, les choix. Les vrais événements,
// dans une vraie page, sont dans essais/app/galerie.test.ts.
import { describe, expect, it } from 'vitest';

import { reglage, REGLAGES, versNorme } from '../../src/gen/registre';
import {
  aLaPlace,
  avancerDe,
  choixParTouche,
  course,
  Glissement,
  ligneParTouche,
  nouveauGeste,
  parTouche,
} from '../../src/interface/composants/gestes';
import { mene } from '../../src/interface/etendue';

const RESO = reglage('filtre1.reso');
const COUPURE = reglage('filtre1.coupure');
const DEMI = reglage('osc1.demi_tons');

describe('glisser', () => {
  it('parcourt toute la jauge sur sa course, et pas plus', () => {
    const g = new Glissement(RESO, 0);
    expect(g.avancer(course(RESO) / 2, false)).toBe(50);
    expect(g.avancer(course(RESO), false)).toBe(100);
    // Au bout, le retour est immédiat : le chemin fait au-delà ne se rattrape pas.
    expect(g.avancer(-course(RESO) / 10, false)).toBe(90);
  });
  it('va dix fois plus fin avec Maj, prise en route sans saut', () => {
    const g = new Glissement(RESO, 20);
    expect(g.avancer(20, false)).toBe(30);
    expect(g.avancer(20, true)).toBe(31);
    expect(g.avancer(20, false)).toBe(41);
  });
  it('ne perd pas les petits mouvements d’un réglage par crans', () => {
    const g = new Glissement(DEMI, 0);
    let v = 0;
    for (let i = 0; i < 12; i++) v = g.avancer(1, false);
    expect(v).toBe(Math.round((12 / course(DEMI)) * 48));
    expect(v).toBeGreaterThan(0);
  });
  it('suit la courbe du registre : à mi-chemin, une fréquence est à la moyenne géométrique', () => {
    expect(new Glissement(COUPURE, 20).avancer(100, false)).toBeCloseTo(Math.sqrt(20 * 20000), 6);
  });
  it('garde le même geste du début à la fin, un autre au glissé suivant', () => {
    const [a, b] = [new Glissement(RESO, 0), new Glissement(RESO, 0)];
    expect(a.geste).not.toBe(b.geste);
    expect(nouveauGeste()).toBeGreaterThan(b.geste);
  });
  it('revenu à son départ, rend la valeur exacte, même un temps sous 1 ms', () => {
    const attaque = reglage('env_ampli.attaque');
    const g = new Glissement(attaque, 0.2);
    expect(g.avancer(0, false)).toBe(0.2);
    expect(g.avancer(40, false)).toBeGreaterThan(1);
    // Ce qu'écrit l'import de la DS : aucune de ces valeurs ne tombe juste sur sa jauge.
    for (const r of REGLAGES.filter((x) => x.plancher > 0))
      for (const v of [0.2, 0.97, 3.723575])
        if (v <= r.max) expect(new Glissement(r, v).avancer(0, false), r.id).toBe(v);
  });
  it('reste dans les bornes pour tous les réglages, et atteint les deux', () => {
    for (const r of REGLAGES) {
      expect(new Glissement(r, r.defaut).avancer(5000, false), r.id).toBe(mene(r).max);
      expect(new Glissement(r, r.defaut).avancer(-5000, false), r.id).toBe(r.min);
      expect(course(r), r.id).toBeGreaterThanOrEqual(24);
      expect(course(r), r.id).toBeLessThanOrEqual(800);
    }
  });
});

describe('le clavier', () => {
  it('va d’un centième de la jauge, d’un millième avec Maj, d’un dixième par page', () => {
    expect(parTouche(RESO, 34, 'ArrowUp', false)).toBe(35);
    expect(parTouche(RESO, 34, 'ArrowLeft', false)).toBe(33);
    expect(parTouche(RESO, 34, 'ArrowRight', true)).toBe(34.1);
    expect(parTouche(RESO, 34, 'PageDown', false)).toBe(24);
    expect(versNorme(COUPURE, parTouche(COUPURE, 1000, 'ArrowUp', false) ?? 0) - versNorme(COUPURE, 1000)).toBeCloseTo(
      0.01,
      9,
    );
  });
  it('va d’un cran pour un entier, un choix, une bascule', () => {
    expect(parTouche(DEMI, 0, 'ArrowDown', false)).toBe(-1);
    expect(parTouche(DEMI, 0, 'ArrowDown', true)).toBe(-1);
    expect(parTouche(reglage('osc1.onde'), 5, 'ArrowUp', false)).toBe(5);
    expect(parTouche(reglage('lfo1.synchro'), 0, 'ArrowUp', false)).toBe(1);
  });
  it('va aux bornes, et rend la valeur par défaut', () => {
    expect(parTouche(COUPURE, 1000, 'Home', false)).toBe(20);
    expect(parTouche(COUPURE, 1000, 'End', false)).toBe(20000);
    expect(parTouche(DEMI, 7, 'Delete', false)).toBe(0);
    expect(parTouche(COUPURE, 1000, 'Backspace', false)).toBe(COUPURE.defaut);
  });
  it('laisse passer le reste', () => {
    for (const t of ['a', 'Tab', ' ', 'Escape', 'F1']) expect(parTouche(RESO, 34, t, false), t).toBeNull();
  });
  it('fait bouger chaque réglage à chaque flèche', () => {
    for (const r of REGLAGES) {
      const milieu = aLaPlace(r, 0.4);
      expect(avancerDe(r, milieu, 1, false), r.id).toBeGreaterThan(milieu);
      expect(avancerDe(r, avancerDe(r, milieu, 1, false), -1, false), r.id).toBeCloseTo(milieu, 6);
    }
  });
});

describe('les rangées et les listes', () => {
  it('tournent en rond pour un choix, s’arrêtent au bout pour une liste', () => {
    expect(choixParTouche(2, 3, 'ArrowRight')).toBe(0);
    expect(choixParTouche(0, 3, 'ArrowLeft')).toBe(2);
    expect(choixParTouche(1, 3, 'x')).toBeNull();
    expect(ligneParTouche(2, 3, 'ArrowDown')).toBe(2);
    expect(ligneParTouche(-1, 3, 'ArrowDown')).toBe(0);
    expect(ligneParTouche(12, 30, 'PageUp')).toBe(2);
    expect(ligneParTouche(12, 30, 'End')).toBe(29);
    expect(ligneParTouche(0, 0, 'End')).toBeNull();
  });
});
