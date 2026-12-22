// Le kit d'un projet neuf : huit sons différents, dont trois de la DS tels quels ; et ce qu'en dit la boîte du son.
import { describe, expect, it } from 'vitest';

import { FUTS, reglageNomme } from '../../src/gen/registre';
import { nomDansLaBoite } from '../../src/interface/cadre/boite';
import { modeleDe, reglagesDuModele, telQuel } from '../../src/interface/ecrans/batterie/fut';
import {
  BATTERIE,
  ecrireProjet,
  importerProjet,
  KIT_DE_DEPART,
  lireProjet,
  projetNeuf,
  valeurDe,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const neuf = projetNeuf('');
const futs = neuf.pistes[BATTERIE]?.futs ?? [];

describe('le kit de départ', () => {
  it('chaque fût a son son et sa note', () => {
    expect(FUTS.map((_, f) => nomDansLaBoite(neuf, BATTERIE, f))).toEqual([
      'Kick Rond',
      'Caisse Claire',
      'Charley 808',
      'Ouvert Long',
      'Clap Salle',
      'Tom Peau',
      'Perc Bois',
      'Ride Cloche',
    ]);
    expect(futs.map((_, f) => valeurDe(neuf, { tranche: BATTERIE, rang: f, id: 'fut.note' }))).toEqual(
      FUTS.map(([, note]) => note),
    );
  });

  it('les trois premiers sont ceux de la DS, tels quels ; les deux charleys s’étouffent', () => {
    expect(futs.map((f) => telQuel(f.reglages))).toEqual([true, true, true, false, false, false, false, false]);
    expect(futs.map((_, f) => valeurDe(neuf, { tranche: BATTERIE, rang: f, id: 'fut.groupe' }))).toEqual([
      0, 0, 1, 1, 0, 0, 0, 0,
    ]);
  });

  it('c’est ce que poserait le choix du modèle à l’écran, écrit comme dans un fichier', () => {
    futs.forEach((f, i) => {
      const pose = Object.entries(reglagesDuModele(i, KIT_DE_DEPART[i] ?? 0, {}));
      for (const [id, v] of pose) {
        if (v === reglageNomme(id)?.defaut) expect(f.reglages, id).not.toHaveProperty([id]);
        else expect(f.reglages[id], id).toBe(v);
      }
      expect(modeleDe(f.reglages)).toBe(KIT_DE_DEPART[i]);
    });
    expect(lireProjet(ecrireProjet(neuf))).toEqual(neuf);
  });

  it('un projet de la DS garde ses sons', () => {
    const demo = importerProjet(DEMO, DEMO_SDS);
    expect([3, 4, 5, 6, 7].map((f) => demo.pistes[BATTERIE]?.futs[f]?.reglages['fut.modele'])).toEqual(
      new Array(5).fill(undefined),
    );
  });
});

it('la boîte du son suit le fût, et la piste', () => {
  const demo = importerProjet(DEMO, DEMO_SDS);
  expect(nomDansLaBoite(demo, BATTERIE, 1)).toBe('Caisse Claire');
  expect(nomDansLaBoite(neuf, 0, 1)).toBe('Son neuf');
});
