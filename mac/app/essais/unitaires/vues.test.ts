// Ce que le cadre et Importer montrent d'un projet.
import { describe, expect, it } from 'vitest';

import {
  enDb,
  jour,
  miniature,
  nomDuRetour,
  nomDuSon,
  parLaScene,
  quiJouent,
  position,
  futsQuiSEntendent,
  sEntendent,
  tempo,
  tonalite,
  voixAuPlus,
} from '../../src/interface/etat/vues';
import { SONS } from '../../src/interface/textes/sons';
import { aLaConsole, appliquer, importerProjet, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { CADRE } from '../../src/interface/textes/cadre';
import { DEMO, DEMO_SDS } from './demo';

const demo = aLaConsole(importerProjet(DEMO, DEMO_SDS));
const faire = (p: Projet, ...o: Operation[]): Projet => o.reduce((q, x) => appliquer(q, x).projet, p);
const regler = (tranche: number, id: 'tranche.muet' | 'tranche.solo'): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id },
  valeur: 1,
});

describe('les voix de la barre', () => {
  const aLAtelier = (...tranches: number[]): Projet =>
    faire(
      demo,
      ...tranches.map((tranche): Operation => ({
        op: 'regler',
        adresse: { tranche, rang: 0, id: 'piste.cote' },
        valeur: 1,
      })),
    );
  it('sur 32 d’un seul côté, sur 64 des deux ; la batterie n’en prend pas', () => {
    expect(voixAuPlus(demo, 9)).toBe(32);
    expect(voixAuPlus(projetNeuf(''), 32)).toBe(32);
    expect(voixAuPlus(aLAtelier(0), 9)).toBe(64);
    expect(voixAuPlus(aLAtelier(0, 1, 2, 3), 9)).toBe(32);
    expect(voixAuPlus(aLAtelier(4), 9)).toBe(32);
  });
  it('n’en montre jamais plus qu’elle n’en annonce : les notes d’avant un changement de côté', () => {
    for (let n = 0; n <= 64; n++) expect(voixAuPlus(demo, n)).toBeGreaterThanOrEqual(n);
  });
});

describe('le motif en miniature', () => {
  it('montre la page où passe la lecture, et le pas', () => {
    const accords = miniature(demo.pistes[0], null);
    expect(accords.velocites.map((v) => (v ? 1 : 0)).join('')).toBe('1011010010010010');
    expect(accords.tete).toBe(-1);
    // La Mélodie fait quatre pages : elles se suivent ; un motif de seize pas recommence.
    expect(miniature(demo.pistes[3], 17).velocites[0]).toBe(100);
    expect(miniature(demo.pistes[3], 49.6)).toMatchObject({ tete: 1 });
    expect(miniature(demo.pistes[0], 35).tete).toBe(3);
  });

  it('la batterie : la plus forte frappe, sans les fûts coupés', () => {
    expect(miniature(demo.pistes[4], null).velocites[2]).toBe(100);
    const sansCharley = faire(demo, {
      op: 'regler',
      adresse: { tranche: 4, rang: 2, id: 'fut_jeu.muet' },
      valeur: 1,
    });
    expect(miniature(sansCharley.pistes[4], null).velocites[2]).toBe(0);
  });

  it('un motif court s’arrête à sa fin ; une division plus lente avance moins vite', () => {
    const piste = projetNeuf('').pistes[0];
    if (piste === undefined) throw new Error('pas de piste');
    const court = miniature({ ...piste, motif: { 'motif.longueur': 5 } }, 6);
    expect(court.velocites.slice(3, 7)).toEqual([0, 0, null, null]);
    expect(court.tete).toBe(1);
    expect(miniature({ ...piste, motif: { 'motif.division': 1 } }, 6).tete).toBe(3);
  });
});

it('les noms : la tonalité, le tempo, les sons, les retours', () => {
  expect(tonalite(demo)).toBe('B major');
  expect(tempo(demo)).toBe('124.0');
  // La démo a réglé ses sons : aucun préréglage de la DS n'a ces valeurs, mais on voit d'où ils viennent
  // (de la Flûte, elle n'a bougé que le volume).
  expect([0, 1, 2, 3].map((t) => nomDuSon(demo, t))).toEqual([
    'Flûte',
    SONS.dApres('Reese'),
    SONS.dApres('Chœur'),
    SONS.dApres('Caisse'),
  ]);
  const loin = importerProjet({ ...DEMO, proches: Array(4).fill({ nom: 'Flûte', ecart: 15.01 }) }, DEMO_SDS);
  expect(nomDuSon(loin, 0)).toBe(CADRE.pistes.sonDs);
  const sans = importerProjet({ ...DEMO, proches: undefined }, DEMO_SDS);
  expect(nomDuSon(sans, 0)).toBe(CADRE.pistes.sonDs);
  expect(nomDuSon(demo, 4)).toBe('Round · Bright · 808');
  expect(nomDuSon(importerProjet({ ...DEMO, prereglages: ['Flûte', null, null, null] }, DEMO_SDS), 0)).toBe('Flûte');
  expect(nomDuSon(projetNeuf(''), 0)).toBe(CADRE.pistes.son);
  expect([nomDuRetour(demo, 0), nomDuRetour(demo, 1)]).toEqual(['6/16', CADRE.pistes.vide]);
});

it('l’écoute seule l’emporte sur le muet, comme sur la DS', () => {
  expect(sEntendent(demo)).toEqual([true, true, true, true, true]);
  const coupee = faire(demo, regler(1, 'tranche.muet'));
  expect(sEntendent(coupee)).toEqual([true, false, true, true, true]);
  expect(sEntendent(faire(coupee, regler(0, 'tranche.solo')))).toEqual([true, false, false, false, false]);
  expect(sEntendent(faire(coupee, regler(1, 'tranche.solo')))).toEqual([false, true, false, false, false]);
});

it('un retour écouté seul tait le son direct des pistes, qui jouent toujours', () => {
  const retour = faire(demo, regler(6, 'tranche.solo'));
  expect(sEntendent(retour)).toEqual([false, false, false, false, false]);
  expect(sEntendent(retour, [1, 0, 1, 1, 1])).toEqual([false, false, false, false, false]);
  expect(quiJouent(retour, [1, 0, 1, 1, 1])).toEqual([true, false, true, true, true]);
  // Une piste écoutée seule avec lui s'entend ; le général, lui, ne s'écoute pas seul.
  expect(sEntendent(faire(retour, regler(0, 'tranche.solo')))).toEqual([true, false, false, false, false]);
  expect(sEntendent(faire(demo, regler(7, 'tranche.solo')))).toEqual([true, true, true, true, true]);
});

it('ce que le moteur dit jouer l’emporte sur le muet du projet, pas sur l’écoute seule', () => {
  const coupee = faire(demo, regler(1, 'tranche.muet'));
  // La scène rend la Basse, que le projet coupe, et tait l'Arpège, qu'il laisse jouer.
  const scene = [1, 1, 0, 1, 1];
  expect(sEntendent(coupee, scene)).toEqual([true, true, false, true, true]);
  expect([0, 1, 2].map((t) => parLaScene(coupee, scene, t))).toEqual([null, 'joue', 'coupe']);
  expect(parLaScene(coupee, [], 1)).toBeNull();
  const seule = faire(coupee, regler(0, 'tranche.solo'));
  expect(sEntendent(seule, scene)).toEqual([true, false, false, false, false]);
  expect(parLaScene(seule, scene, 2)).toBeNull();
});

it('un fût écouté seul fait taire les pistes et les autres fûts, comme une piste', () => {
  const fut = (rang: number, id: 'fut_jeu.muet' | 'fut_jeu.solo'): Operation => ({
    op: 'regler',
    adresse: { tranche: 4, rang, id },
    valeur: 1,
  });
  const futs = (...oui: number[]): boolean[] => [0, 1, 2, 3, 4, 5, 6, 7].map((f) => oui.includes(f));
  const coupe = faire(demo, fut(2, 'fut_jeu.muet'));
  expect(futsQuiSEntendent(coupe)).toEqual(futs(0, 1, 3, 4, 5, 6, 7));
  // Coupé, et tu par la scène : c'est quand même lui qu'on entend, et lui seul.
  const seul = faire(coupe, fut(2, 'fut_jeu.solo'));
  const [pistes, scene] = [[1, 1, 1, 1, 0], futs(0, 1).map(Number)];
  expect(futsQuiSEntendent(coupe, scene)).toEqual(futs(0, 1));
  expect(futsQuiSEntendent(seul, scene)).toEqual(futs(2));
  expect(sEntendent(seul, pistes)).toEqual([false, false, false, false, true]);
  expect(parLaScene(seul, pistes, 4)).toBeNull();
  expect(sEntendent(faire(seul, regler(1, 'tranche.solo')), pistes)).toEqual([false, true, false, false, true]);
});

it('les nombres et les dates, à la française', () => {
  expect(position({ mesure: 2, temps: 0, pas: 1 })).toEqual(['3', '.1.2']);
  expect(position(null)).toEqual(['1', '.1.1']);
  expect(enDb(-0.84)).toBe('−0,8\u202fdB');
  expect(enDb(-0.02)).toBe('0,0\u202fdB');
  expect(enDb(-200)).toBe('');
  const le = (a: number, m: number, j: number): number => new Date(a, m - 1, j, 12).getTime();
  expect(jour(le(2026, 12, 21), le(2026, 12, 22))).toBe('21 déc.');
  expect(jour(le(2026, 12, 1), le(2026, 12, 22))).toBe('1er déc.');
  expect(jour(le(2025, 12, 21), le(2026, 12, 22))).toBe('21 déc. 2025');
});
