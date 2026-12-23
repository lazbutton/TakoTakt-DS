// Jouer complet (S75), sans écran : les mesures selon la place, où tombe une scène glissée, la durée d'à côté, la scène
// choisie, et Garder ici, qui écrit dans une scène ce qui joue. Ses gestes à l'écran : essais/app/grille-deroule.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { COLONNES, joueDansLaScene } from '../../src/interface/lieux/jouer/colonnes';
import { AVANT_FUTS, AVANT_SCENES, ECART, placer } from '../../src/interface/lieux/jouer-complet/place';
import {
  blocs,
  destination,
  dureeVoisine,
  garderIci,
  joueEnCeMoment,
  ordreApres,
  rangDuChoix,
} from '../../src/interface/lieux/jouer-complet/scene';
import { JOUER_COMPLET } from '../../src/interface/textes/jouer-complet';
import { appliquer, type Nomme, type Projet } from '../../src/modele';
import { morceau } from './morceau';

const DEMO = morceau();

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('les mesures selon la place', () => {
  it('à 1440 × 900, celles de la planche', () => {
    expect(placer(1132, 818)).toEqual({ colonne: 62, scenes: 200, rangee: 38, fader: 150 });
  });
  it.each([
    [880, 686],
    [880, 726],
    [1100, 726],
    [1604, 1018],
  ])('dans une carte de %i × %i, tout tient', (largeur, hauteur) => {
    const p = placer(largeur, hauteur);
    const large = 13 * p.colonne + 12 * ECART + AVANT_FUTS + AVANT_SCENES + p.scenes;
    expect(large).toBeLessThanOrEqual(largeur - 32);
    // Le reste de la pile (222) : le déroulé, les têtes, le ressort au plus serré, les banques, les boutons, la valeur.
    expect(222 + 8 * p.rangee + 7 * ECART + p.fader).toBeLessThanOrEqual(hauteur - 26);
    expect(p.colonne).toBeGreaterThanOrEqual(40);
  });
});

describe('le déroulé', () => {
  const MESURES = [8, 16, 16, 8, 16, 8];
  it('les scènes à leur durée, dans l’ordre qu’on leur donne', () => {
    expect(blocs(DEMO, [0, 1, 2]).map((b) => [b.rang, b.debut, b.mesures])).toEqual([
      [0, 0, 8],
      [1, 8, 16],
      [2, 24, 16],
    ]);
    expect(ordreApres(6, 3, 1)).toEqual([0, 3, 1, 2, 4, 5]);
    expect(ordreApres(6, 0, 5)).toEqual([1, 2, 3, 4, 5, 0]);
    expect(blocs(DEMO, ordreApres(6, 3, 1))[1]).toEqual({ rang: 3, debut: 8, mesures: 8 });
  });
  it('sans bouger, une scène reste où elle est, quelles que soient les durées', () => {
    for (let de = 0; de < MESURES.length; de++) expect(destination(MESURES, de, 0), `${de}`).toBe(de);
  });
  it('elle passe une voisine quand son bord en dépasse le milieu', () => {
    // Le Pont (rang 3, 8 mesures) vers la gauche : le Refrain d'avant fait 16, son milieu est à 8 mesures.
    expect(destination(MESURES, 3, -7)).toBe(3);
    expect(destination(MESURES, 3, -9)).toBe(2);
    expect(destination(MESURES, 3, -25)).toBe(1);
    expect(destination(MESURES, 3, -100)).toBe(0);
    expect(destination(MESURES, 0, 9)).toBe(1);
    expect(destination(MESURES, 0, 100)).toBe(5);
    expect(destination(MESURES, 5, 100)).toBe(5);
  });
  it('les textes du déroulé', () => {
    expect(JOUER_COMPLET.deroule.temps(0)).toBe('0:00');
    expect(JOUER_COMPLET.deroule.temps(77.4)).toBe('1:17');
    expect(JOUER_COMPLET.deroule.compte(1, 1, '2 s')).toBe('1 scène · 1 mesure · 2 s');
    expect(JOUER_COMPLET.deroule.compte(6, 72, '2 min 19')).toBe('6 scènes · 72 mesures · 2 min 19');
  });
});

describe('la scène choisie', () => {
  it('sa durée va de quatre en quatre, et s’arrête au bout', () => {
    expect([dureeVoisine(8, -1), dureeVoisine(8, 1)]).toEqual([4, 12]);
    expect([dureeVoisine(4, -1), dureeVoisine(64, 1)]).toEqual([null, null]);
    // Une durée venue de la DS se quitte par les multiples de quatre.
    expect([dureeVoisine(6, -1), dureeVoisine(6, 1)]).toEqual([4, 8]);
  });
  it('à défaut, celle qui suit ; choisie, elle se suit quand on la déplace, et quand on l’annule', () => {
    expect(rangDuChoix(DEMO, null, 3)).toBe(3);
    expect(rangDuChoix(DEMO, null, 40)).toBe(5);
    const choisir = (p: Projet, rang: number) => ({ rang, scenes: p.morceau.scenes });
    const pont = choisir(DEMO, 3);
    expect(rangDuChoix(DEMO, pont, 0)).toBe(3);
    const deplace = appliquer(DEMO, { op: 'deplacer_scene', de: 3, vers: 1 });
    expect(rangDuChoix(deplace.projet, pont, 0)).toBe(1);
    // L'annulation refait les objets des scènes : on la retrouve à ce qu'elle porte.
    const rendu = appliquer(deplace.projet, deplace.inverse).projet;
    expect(rangDuChoix(rendu, choisir(deplace.projet, 1), 0)).toBe(3);
    // Une scène de moins, ou un autre nom : le rang reste, même si une jumelle est ailleurs.
    const sans = appliquer(DEMO, { op: 'retirer_scene', rang: 3 }).projet;
    expect(rangDuChoix(sans, pont, 0)).toBe(3);
    const jumelles = appliquer(DEMO, { op: 'inserer_scene', rang: 3, scene: DEMO.morceau.scenes[2] as Nomme }).projet;
    const renommee = appliquer(jumelles, { op: 'nommer', cible: { quoi: 'scene', rang: 2 }, nom: 'Montée' });
    expect(rangDuChoix(renommee.projet, choisir(jumelles, 2), 0)).toBe(2);
    expect(rangDuChoix(appliquer(renommee.projet, renommee.inverse).projet, choisir(renommee.projet, 2), 0)).toBe(2);
  });
});

describe('Garder ici', () => {
  const POSITION = {
    type: 'position',
    lecture: 1,
    mesure: 26,
    temps: 2,
    pas: 0,
    pas_morceau: 424,
    accord: 0,
    scene: 2,
    scene_suivante: 255,
    mesure_scene: 2,
    tempo: 124,
  } as const;

  it('une piste s’entend d’après le moteur ; un fût, d’après le sien, la batterie mise à part', () => {
    const kick = COLONNES[5];
    const basse = COLONNES[1];
    if (kick === undefined || basse === undefined) throw new Error('des colonnes manquent');
    expect(joueEnCeMoment(basse, [true, false, true, true, true], [])).toBe(false);
    expect(joueEnCeMoment(kick, [true, true, true, true, false], [true])).toBe(true);
    expect(joueEnCeMoment(kick, [true, true, true, true, true], [false])).toBe(false);
  });

  it('écrit dans la scène les treize cases de ce qui joue, en une annulation ; à l’arrêt, rien', async () => {
    const pont = new FauxPont();
    atelier.brancher(pont);
    magasin.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await atelier.ouvrirImporte(DEMO);
    const cases = (rang: number): number[] => COLONNES.map((c) => (joueDansLaScene(atelier.projet, c, rang) ? 1 : 0));
    const intro = cases(0);

    // À l'arrêt, puis sans que le moteur ait dit ce qui joue : rien ne s'écrit.
    pont.dire([
      { ...POSITION, lecture: 0 },
      { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] },
    ]);
    garderIci(0);
    expect(atelier.projet).toBe(atelier.projet);
    expect(cases(0)).toEqual(intro);

    // La basse se tait, le charley et le clap aussi.
    pont.dire([POSITION, { type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: [1, 1, 0, 1, 0, 1, 1, 1] }]);
    const avant = atelier.projet;
    garderIci(0);
    expect(cases(0)).toEqual([1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1]);
    // Les autres scènes n'ont pas bougé, ni leurs durées.
    expect(cases(1)).toEqual(COLONNES.map((c) => (joueDansLaScene(avant, c, 1) ? 1 : 0)));
    atelier.annuler();
    expect(cases(0)).toEqual(intro);
    expect(atelier.projet).toEqual(avant);

    // Un retour écouté seul tait leur son direct, pas ce qu'elles jouent : la scène ne se vide pas.
    atelier.basculer(5, 'tranche.solo');
    expect(atelier.entendues).toEqual([false, false, false, false, false]);
    garderIci(0);
    expect(cases(0)).toEqual([1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1]);
    atelier.annuler();
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  });
});
