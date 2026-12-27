// Les lois de la loupe (S311), sans écran : ce que règle chaque voie, où tombe chaque coup, l'idée d'un fût seul.
import { describe, expect, it } from 'vitest';

import { appliquer, BATTERIE, type Pas, type Projet } from '../../src/modele';
import { VOIES_DES_FUTS } from '../../src/interface/etat/futs.svelte';
import * as L from '../../src/interface/modes/zones/futs/loupe/lois';
import { GrilleDePiste } from '../../src/interface/modes/zones/grille/lois/grille';
import { ideeDuFut } from '../../src/interface/modes/zones/grille/lois/idees';
import { morceauDesFuts } from './futs-morceau';

const frappe = (reglages = {}, verrous = {}): Pas => ({ reglages: { 'frappe.actif': 1, ...reglages }, verrous });
const DROIT: L.Temps = { tempo: 120, swing: 50, propre: false, division: 3, d: 6 };

describe('les voies', () => {
  it('la barre d’une valeur rend cette valeur, à toutes les hauteurs', () => {
    for (const h of [91, 135, 170])
      for (const voie of VOIES_DES_FUTS) {
        const loi = L.LOIS[voie];
        const y = L.hauteursDe(h);
        for (let v = loi.min; v <= loi.max; v++) expect(L.valeurA(voie, L.yDe(voie, v, y), y, true)).toBe(v);
      }
  });
  it('Tune verrouille l’accord du fût, autour de sa molette ; revenue à lui, plus de verrou', () => {
    const ou = { fut: 5, de: { 'fut.modele': 4, 'fut_huit.accord': 3 } };
    const p = L.LOIS.note.ecrire(frappe({}, { 'tranche.pano': 5 }), 4, ou);
    expect(p.verrous).toEqual({ 'tranche.pano': 5, 'fut_huit.accord@5': 7 });
    expect(L.LOIS.note.lire(p, ou)).toBe(4);
    expect(L.reglagesDeLaFrappe(p, 5, ou.de)['fut_huit.accord']).toBe(7);
    expect(L.LOIS.note.ecrire(p, 0, ou).verrous).toEqual({ 'tranche.pano': 5 });
  });
});

describe('le temps', () => {
  it('un roulement partage son pas, l’élan mène sa force, l’avance le décale, le swing retarde le pas impair', () => {
    const p = frappe({ 'frappe.roulement': 4, 'frappe.elan': 100, 'frappe.velocite': 80, 'frappe.decalage': -25 });
    const coups = L.coupsDuPas(DROIT, 2, p);
    expect(coups.map((a) => a.place)).toEqual([1.8, 2.05, 2.3, 2.55]);
    expect(coups.map((a) => a.force)).toEqual([1, 1, 1, 80]);
    const swing = { ...DROIT, swing: 60 };
    expect([1, 2, 3].map((k) => Math.round(100 * (L.coupsDuPas(swing, k, frappe())[0]?.place ?? 0)))).toEqual([
      120, 200, 320,
    ]);
  });
});

it('une idée ne touche qu’à son fût, garde sa longueur, et la suivante en est une autre', () => {
  const p = morceauDesFuts();
  const lignes = (q: Projet) => q.pistes[BATTERIE]?.futs.map((f) => JSON.stringify(f)) ?? [];
  for (let f = 0; f < 8; f++) {
    const vues = new Set<string>();
    for (let n = 0; n < 6; n++) {
      const o = ideeDuFut(new GrilleDePiste(p, BATTERIE), f, n);
      if (o === null) continue;
      const apres = lignes(appliquer(p, o).projet);
      expect(apres.filter((x, i) => x !== lignes(p)[i]).length).toBe(1);
      vues.add(apres[f] ?? '');
    }
    expect(vues.size).toBeGreaterThanOrEqual(5);
  }
});
