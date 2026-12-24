// La page du fût de Sculpter (S79), sans écran : chaque réglage de l'ancien écran Batterie a sa place, ce qui ne
// s'entend pas sur un son de la DS tel quel le dit, et la frappe dessinée suit les réglages.
import { describe, expect, it } from 'vitest';

import { FUTS, MODULES, reglage, type IdReglage } from '../../src/gen/registre';
import type { DessinId } from '../../src/interface/ecrans/batterie/dessins';
import { telQuel, valeurMontree } from '../../src/interface/ecrans/batterie/fut';
import { frappeDessinee, type LireFrappe } from '../../src/interface/modes/tiroirs/son/sculpter/pages/fut/dessin';
import {
  avant,
  muet,
  places,
  RANGEES,
  valeurAutre,
  type Face,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/fut/lignes';
import { entreeDuModele, type Reglages } from '../../src/modele';

const DS: Reglages = {};
const COUCHES: Reglages = { 'fut.couches': 1 };
const ATELIER: Reglages = { 'fut.modele': 4 };

const toutes = (r: Reglages): IdReglage[] => RANGEES.flatMap((c) => ([0, 1] as Face[]).flatMap((f) => places(c, f, r)));
/** Ce que la page offre ailleurs que dans une cellule : les modèles, « Tel quel | Couches », les voyants. */
const HORS_CELLULE = [
  'fut.modele',
  'fut.couches',
  'fut.ds_couleur',
  'fut_corps.actif',
  'fut_claque.actif',
  'fut_bruit.actif',
  'fut_couleur.actif',
];

describe('rien ne devient inaccessible', () => {
  it('chaque réglage d’un fût a sa cellule, son voyant ou sa bascule', () => {
    const attendus = ['fut', 'fut_corps', 'fut_claque', 'fut_bruit', 'fut_couleur']
      .flatMap((m) => MODULES.find((x) => x.module === m)?.reglages.map((id) => `${m}.${id}`) ?? [])
      .concat('fut_jeu.muet', 'fut_jeu.solo');
    // Les quatre réglages de la DS ne se montrent que sur un son de la DS tel quel.
    const offerts = new Set([...toutes(COUCHES), ...toutes(DS), ...HORS_CELLULE]);
    expect(attendus.filter((id) => !offerts.has(id as IdReglage))).toEqual([]);
  });

  it('une rangée montre huit cellules au plus, sans doublon', () => {
    for (const r of [DS, COUCHES, ATELIER])
      for (const c of RANGEES)
        for (const f of [0, 1] as Face[]) {
          const ids = places(c, f, r);
          expect(ids.length).toBeLessThanOrEqual(8);
          expect(new Set(ids).size).toBe(ids.length);
          for (const id of ids) expect(reglage(id), id).toBeDefined();
        }
    expect(places('corps', 0, DS)).toEqual(['fut.ds_accord', 'fut.ds_declin', 'fut.ds_timbre', 'fut.ds_volume']);
    expect(places('corps', 0, COUCHES)[0]).toBe('fut_corps.accord');
    expect(places('corps', 0, ATELIER)).toHaveLength(8);
  });
});

describe('un son de la DS tel quel', () => {
  it('dit ce qui ne s’applique pas à lui, et ce qu’il faut pour le faire entendre', () => {
    expect(telQuel(DS)).toBe(true);
    for (const id of ['fut_corps.declin', 'fut_claque.niveau', 'fut_bruit.coupure'] as const) {
      expect(muet(DS, id)).toBe('couches');
      expect(muet(COUCHES, id)).toBeNull();
      expect(avant(4, 0, DS, id)).toMatchObject({ nom: 'couches' });
      expect(valeurAutre(0, DS, id)).toBe(valeurMontree(0, DS, id));
      expect(valeurAutre(0, COUCHES, id)).toBeUndefined();
    }
    expect(muet(DS, 'fut_couleur.saturation')).toBe('telQuel');
    expect(muet(DS, 'fut_couleur.velocite')).toBe('velocite');
    expect(avant(4, 0, DS, 'fut_couleur.saturation')).toMatchObject({ nom: 'couleur' });
    // Le pano, les envois et le jeu valent toujours.
    for (const id of [
      'fut_couleur.pano',
      'fut_couleur.echo',
      'fut_couleur.reverbe',
      'fut.groupe',
      'fut.note',
    ] as const) {
      expect(muet(DS, id), id).toBeNull();
      expect(avant(4, 0, DS, id), id).toBeNull();
    }
    expect(muet(ATELIER, 'fut_bruit.coupure')).toBeNull();
    expect(avant(4, 0, ATELIER, 'fut_bruit.coupure')).toBeNull();
  });
});

describe('la frappe dessinée suit les réglages', () => {
  const [L, H] = [1368, 148];
  const de =
    (r: Reglages, f = 0): LireFrappe =>
    (id: DessinId | 'fut_corps.niveau') =>
      valeurMontree(f, r, id);
  const avec = (plus: Reglages, f = 0): Reglages => ({ 'fut.couches': 1, ...entreeDuModele(f, 0), ...plus });
  const base = avec({
    'fut_corps.accord': 52,
    'fut_corps.chute': 18,
    'fut_corps.vitesse': 26,
    'fut_corps.declin': 285,
    'fut_claque.niveau': 24,
    'fut_claque.duree': 6,
    'fut_bruit.niveau': 12,
    'fut_bruit.declin': 110,
  });
  const ampleur = (chemin: string): number => {
    const y = (chemin.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1);
    return Math.max(...y) - Math.min(...y);
  };

  it('le corps : son niveau, sa note, sa chute', () => {
    const d = frappeDessinee(de(base), L, H);
    expect(d.duree).toBe(300);
    expect(d.graduations.map((g) => g.ms)).toEqual([0, 50, 100, 150, 200, 250, 300]);
    expect(d.corps).not.toBe('');
    const faible = frappeDessinee(de({ ...base, 'fut_corps.niveau': 25 }), L, H);
    expect(ampleur(faible.corps)).toBeLessThan(ampleur(d.corps) * 0.6);
    expect(frappeDessinee(de({ ...base, 'fut_corps.accord': 200 }), L, H).corps).not.toBe(d.corps);
    // La note part de plus haut quand elle chute plus, et plus lentement quand sa vitesse monte.
    const sans = frappeDessinee(de({ ...base, 'fut_corps.chute': 0 }), L, H);
    expect(sans.debut?.y).toBeGreaterThan(d.debut?.y ?? 0);
    const lente = frappeDessinee(de({ ...base, 'fut_corps.vitesse': 200 }), L, H);
    expect(lente.milieu?.y).toBeLessThan(d.milieu?.y ?? 0);
    const eteint = frappeDessinee(de({ ...base, 'fut_corps.actif': 0 }), L, H);
    expect([eteint.corps, eteint.hauteur, eteint.debut, eteint.milieu]).toEqual(['', '', null, null]);
  });

  it('la claque et le bruit : leur niveau, leur durée, leur sorte', () => {
    const d = frappeDessinee(de(base), L, H);
    expect(d.claque).not.toBe('');
    expect(frappeDessinee(de({ ...base, 'fut_claque.niveau': 0 }), L, H).claque).toBe('');
    expect(ampleur(frappeDessinee(de({ ...base, 'fut_claque.niveau': 100 }), L, H).claque)).toBeGreaterThan(
      ampleur(d.claque),
    );
    for (const sorte of [1, 2, 3])
      expect(frappeDessinee(de({ ...base, 'fut_claque.sorte': sorte }), L, H).claque).not.toBe(d.claque);
    const long = frappeDessinee(de({ ...base, 'fut_bruit.declin': 1000 }), L, H);
    expect(long.duree).toBeGreaterThan(d.duree);
    expect(frappeDessinee(de({ ...base, 'fut_bruit.niveau': 0 }), L, H).bruit).toEqual([]);
    // Des éclats : le bruit repart.
    const eclats = frappeDessinee(de({ ...base, 'fut_bruit.eclats': 3, 'fut_bruit.ecart': 30 }), L, H);
    expect(eclats.bruit).not.toEqual(d.bruit);
    const attaque = frappeDessinee(de({ ...base, 'fut_bruit.attaque': 40 }), L, H);
    expect(attaque.bruit[0]?.h ?? 0).toBeLessThan(d.bruit[0]?.h ?? 0);
  });

  it('dessine les huit fûts de chaque modèle sans déborder', () => {
    FUTS.forEach((_, f) => {
      for (let modele = 0; modele < 8; modele++) {
        const d = frappeDessinee(de({ 'fut.couches': 1, ...entreeDuModele(f, modele) }, f), 1368, 56);
        const chiffres = `${d.corps} ${d.claque} ${d.hauteur}`.match(/-?\d+(\.\d+)?|NaN|Infinity/g) ?? [];
        expect(
          chiffres.some((c) => !Number.isFinite(Number(c))),
          `${f} ${modele}`,
        ).toBe(false);
        for (const b of d.bruit) expect(Number.isFinite(b.x + b.y + b.h), `${f} ${modele}`).toBe(true);
      }
    });
  });
});
