// Les huit molettes d'un fût (S302) : la loi de src/modele/futs/huit.ts, jugée sur les mêmes vecteurs que celle du
// moteur (contrats/vecteurs/futs/huit.json, que lit aussi moteur/essais/batterie/huit.cpp). Pour les refaire après un
// changement voulu de la loi : FUTS_HUIT=1 npx vitest run essais/unitaires/futs-huit.test.ts, puis l'essai du moteur.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { FUTS, reglage } from '../../src/gen/registre';
import {
  ecartPourLaPlace,
  entreeDuModele,
  HUIT_D_UN_KIT,
  HUIT_DU_FUT,
  huitAuRepos,
  menerLesHuit,
  placeDesHuit,
  sansEffet,
  sansLesHuit,
  valeurDesHuit,
  type RangDesHuit,
  type Reglages,
} from '../../src/modele';

interface Cas {
  nom: string;
  reglages: Record<string, number>;
  attendu: Record<string, number>;
}
const FICHIER = fileURLToPath(new URL('../../../contrats/vecteurs/futs/huit.json', import.meta.url));

/** Des sons d'usine, en couches, sous des molettes écrites à la main : chacune seule à ses deux bouts, puis toutes. */
function lesCas(): Cas[] {
  const cas: Cas[] = [];
  const ajouter = (nom: string, reglages: Record<string, number>): void => {
    const apres = menerLesHuit(reglages);
    const change = Object.entries(apres).filter(([id, v]) => v !== (reglages[id] ?? reglage(id as never).defaut));
    cas.push({ nom, reglages, attendu: Object.fromEntries(change) as Record<string, number> });
  };
  const son = (fut: number, modele: number): Record<string, number> => ({
    ...entreeDuModele(fut, modele),
    'fut.modele': modele,
    'fut.couches': 1,
  });
  const BOUTS = [
    [-24, 24],
    [-100, 100],
    [-100, 100],
    [-100, 100],
    [-100, 100],
    [0.25, 4],
    [-100, 100],
    [-100, 100],
  ];
  const TROIS = [
    [0, 6],
    [2, 5],
    [4, 1],
  ] as const;
  for (const [f, m] of TROIS)
    HUIT_DU_FUT.forEach((id, i) => {
      for (const x of BOUTS[i] ?? []) ajouter(`${FUTS[f]?.[0] ?? ''} ${m}, ${id} à ${x}`, { ...son(f, m), [id]: x });
    });
  const toutes = Object.fromEntries(HUIT_DU_FUT.map((id, i) => [id, [3.5, -20, 15, 12, -8, 1.7, 30, 22][i] ?? 0]));
  for (let f = 0; f < 8; f++) ajouter(`${FUTS[f]?.[0] ?? ''} 7, toutes`, { ...son(f, 7), ...toutes });
  ajouter('au repos', son(0, 0));
  ajouter('un son de la DS tel quel les ignore', { 'fut.modele': 1, ...toutes });
  const eteint = { 'fut.modele': 4, 'fut_couleur.actif': 0, 'fut_bruit.actif': 0, 'fut_claque.actif': 0 };
  ajouter('les couches éteintes s’allument', { ...eteint, 'fut_bruit.niveau': 60, 'fut_claque.niveau': 70, ...toutes });
  ajouter('la couleur éteinte vaut zéro', {
    ...eteint,
    'fut_couleur.saturation': 80,
    'fut_couleur.aigus': -9,
    'fut_huit.couleur': 50,
  });
  const sample = { 'fut.couches': 1, 'fut_echantillon.actif': 1, 'fut_echantillon.niveau': 80 };
  ajouter('un sample, toutes', { ...sample, ...toutes });
  ajouter('un sample, sali', { ...sample, 'fut_huit.saturation': 70 });
  ajouter('un sample, monté', { 'fut_echantillon.actif': 1, 'fut_huit.accord': 7 });
  ajouter('baisser une couche éteinte ne l’allume pas', { ...eteint, 'fut_bruit.niveau': 60, 'fut_huit.bruit': -30 });
  return cas;
}

if (process.env['FUTS_HUIT'] === '1')
  writeFileSync(
    FICHIER,
    `${JSON.stringify({ quoi: 'Les huit molettes d’un fût : voir app/essais/unitaires/futs-huit.test.ts', cas: lesCas() }, null, 1)}\n`,
  );

describe('les huit molettes d’un fût', () => {
  const { cas } = JSON.parse(readFileSync(FICHIER, 'utf8')) as { cas: Cas[] };

  it('la loi rend les vecteurs que lit aussi le moteur', () => {
    expect(cas.length).toBeGreaterThan(50);
    for (const c of cas) {
      const apres = menerLesHuit(c.reglages);
      for (const [id, v] of Object.entries(c.attendu))
        expect(apres[id] as number, `${c.nom} : ${id}`).toBeCloseTo(v, 9);
      for (const [id, v] of Object.entries(apres))
        if (!(id in c.attendu)) expect(v, `${c.nom} : ${id}`).toBe(c.reglages[id] ?? reglage(id as never).defaut);
    }
  });

  it('au repos, et sur un son de la DS tel quel, ce sont les mêmes réglages', () => {
    const r: Reglages = { 'fut.modele': 6, 'fut_huit.accord': 0, 'fut_huit.declin': 1 };
    expect(huitAuRepos(r)).toBe(true);
    expect(menerLesHuit(r)).toBe(r);
    expect(sansLesHuit(r)).toEqual({ 'fut.modele': 6 });
    const ds: Reglages = { 'fut.modele': 1, 'fut_huit.accord': 5 };
    expect(menerLesHuit(ds)).toBe(ds);
    expect(HUIT_DU_FUT.map((_, i) => sansEffet(ds, i as RangDesHuit))).toEqual(Array(8).fill('telQuel'));
  });

  it('chacune porte le nom de sa place, et dit la valeur qui en résulte', () => {
    expect(HUIT_DU_FUT.map((id) => reglage(id).nom)).toEqual(HUIT_D_UN_KIT);
    const r: Reglages = {
      'fut.modele': 4,
      'fut_corps.accord': 55,
      'fut_corps.declin': 300,
      'fut_couleur.saturation': 40,
      'fut_claque.niveau': 55,
      'fut_huit.accord': 12,
      'fut_huit.couleur': 30,
      'fut_huit.saturation': 30,
      'fut_huit.declin': 1.1,
      'fut_huit.espace': 14,
    };
    const dit = HUIT_DU_FUT.map((_, i) => valeurDesHuit(r, i as RangDesHuit));
    expect(dit.map((d) => d.texte)).toEqual(['A1', '+30', '70', '0', '55', '330', '0', '14']);
    expect(sansEffet(r, 6)).toBe('sansBruit');
    expect(sansEffet({ ...r, 'fut_huit.bruit': 20 }, 6)).toBeNull();
    // Un charley n'a pas de note : l'écart.
    expect(valeurDesHuit({ ...r, 'fut_corps.actif': 0, 'fut_huit.accord': 3 }, 0).texte).toBe('+3');
  });

  it('tourner à la place où elle est rend le même écart', () => {
    const r: Reglages = {
      'fut.modele': 4,
      'fut_couleur.saturation': 40,
      'fut_bruit.niveau': 30,
      'fut_claque.niveau': 55,
      'fut_bruit.stereo': 20,
      'fut_couleur.reverbe': 10,
    };
    const ecarts = [7, -40, 25, -10, 30, 2.5, 60, 35];
    HUIT_DU_FUT.forEach((id, i) => {
      const rang = i as RangDesHuit;
      const v = ecarts[i] ?? 0;
      expect(ecartPourLaPlace(r, rang, placeDesHuit({ ...r, [id]: v }, rang)), id).toBeCloseTo(v, 9);
      expect(ecartPourLaPlace(r, rang, placeDesHuit(r, rang)), id).toBeCloseTo(reglage(id).defaut, 9);
    });
  });
});
