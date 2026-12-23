// Couper et écouter seul un retour, couper le général, à Mixer (S88), avec le vrai moteur : ce qu'on touche s'entend, et
// s'annule. Les boutons seuls : « bascules » de grille-mixer.test.ts ; la règle, au niveau près : le moteur,
// essais/mixage/couper.cpp.
import { afterEach, describe, expect, it } from 'vitest';

import { MIXER } from '../../src/interface/textes/mixer';
import { morceau, ouvrirLaGrille } from './grille';
import {
  ACCORDS,
  auMorceauDe,
  BASSE,
  BATTERIE,
  ECHO,
  GENERAL,
  MELODIE,
  projetFait,
  regle,
  REVERBE,
  s,
  toutFermer,
} from './parcours';

const NOMS: Record<number, string> = {
  [ACCORDS]: 'Accords',
  [MELODIE]: 'Mélodie',
  [ECHO]: 'Écho',
  [REVERBE]: 'Réverbe',
  [GENERAL]: 'Général',
};
const bouton = (t: number, nom: (tranche: string) => string): string =>
  `[data-tranche="${t}"] button[aria-label=${s(nom(NOMS[t] ?? ''))}]`;
const couper = (t: number): string => bouton(t, MIXER.tranche.couper);
const seule = (t: number): string => bouton(t, MIXER.tranche.seule);

describe('couper et écouter seul un retour, couper le général', () => {
  afterEach(toutFermer);

  it('s’entendent au vrai moteur, et s’annulent', async () => {
    // La première scène, longue, joue tout ; les accords et la mélodie partent aux deux retours.
    const projet = projetFait(morceau(), [
      auMorceauDe('scene.cycle', 64, 0),
      ...(
        [
          'scene.accords',
          'scene.basse',
          'scene.arpege',
          'scene.melodie',
          'scene.batterie',
          'scene.fut1',
          'scene.fut2',
          'scene.fut3',
        ] as const
      ).map((id) => auMorceauDe(id, 1, 0)),
      ...[ACCORDS, MELODIE].flatMap((t) => [regle(t, 'tranche.envoi_echo', 60), regle(t, 'tranche.envoi_reverbe', 60)]),
    ]);
    const g = await ouvrirLaGrille('mixer-couper-retours', { projet });
    await g.mode('complet');
    await g.lieu('mixer');
    const appuyer = (selecteur: string): Promise<unknown> =>
      g.app.page(`document.querySelector(${s(selecteur)}).click()`);
    await g.lire();
    for (const t of [ACCORDS, BASSE, BATTERIE, ECHO, REVERBE, GENERAL]) await g.sonne(t);

    for (const [retour, autre] of [
      [ECHO, REVERBE],
      [REVERBE, ECHO],
    ] as const) {
      await appuyer(couper(retour));
      await g.tait(retour);
      await g.sonne(autre);
      await g.sonne(ACCORDS);
      await g.annuler();
      await g.sonne(retour);

      // Seul : les pistes et l'autre retour se taisent, lui sonne toujours de ce qu'elles lui envoient.
      await appuyer(seule(retour));
      for (const t of [ACCORDS, BASSE, BATTERIE, autre]) await g.tait(t);
      await g.sonne(retour);
      await g.sonne(GENERAL);
      await g.annuler();
      for (const t of [ACCORDS, BASSE, BATTERIE, autre]) await g.sonne(t);
    }

    // Une piste et un retour, seuls ensemble : elle, et ce qu'elle lui envoie.
    await appuyer(seule(ECHO));
    await appuyer(seule(MELODIE));
    await g.sonne(MELODIE);
    await g.sonne(ECHO);
    await g.tait(ACCORDS);
    await g.tait(REVERBE);
    await g.photo('melodie-et-echo-seuls');
    await g.annuler();
    await g.annuler();

    await appuyer(couper(GENERAL));
    await g.tait(GENERAL);
    await g.sonne(ACCORDS);
    await g.annuler();
    await g.sonne(GENERAL);
    expect(await g.app.page(`document.querySelector(${s(seule(GENERAL))}).disabled`)).toBe(true);
    await g.sansReproche();
  });
});
