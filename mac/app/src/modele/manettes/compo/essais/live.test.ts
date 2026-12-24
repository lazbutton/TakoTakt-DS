// L'APC en Live (S103, « L'APC, en Live ») : « Les pads : une rangée par scène, une colonne par place ; à droite, lancer
// la scène ; en bas, couper d'un doigt. Le reste comme en Compo. »
import { describe, expect, it } from 'vitest';

import { SESSION } from '../../apc';
import type { Action } from '../index';
import { teinteApc } from '../teintes';
import { DONNEES, ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, avecShift, minilab, tenant, toucherPad, toucherPlace, type Imprime } from './messages';
import { comparer, type Attendu } from './pads';

const geste: unknown = expect.any(Number);
const LIVE = { mode: 'live' } as const;
const EN_ORDRE: readonly Imprime[] = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'];

describe('L’APC en Live', () => {
  it('Les pads : une rangée par scène, une colonne par place', () => {
    const app = new PetiteApp(undefined, LIVE);
    comparer(
      app,
      Array.from({ length: 8 }, (_, s) =>
        Array.from({ length: 8 }, (_, k): Attendu => {
          const [scene, piste] = [DONNEES.scenes[s], DONNEES.pistes[k]];
          if (scene === undefined || piste === undefined || scene.jouent[piste.nom] === 0) return null;
          return [teinteApc(piste.teinte), s === 2 ? 1 : 0.5];
        }),
      ),
    );
  });

  it('Un pad : la piste de cette place joue dans cette scène, ou non', () => {
    const app = new PetiteApp(undefined, LIVE);
    // L'Intro n'a pas de basse.
    const jouer = (): readonly Action[] => app.recevoir(...toucherPad(0, 1));
    expect(jouer()).toEqual([{ faire: 'scene', scene: 0, ...ou('basse'), joue: true, geste }]);
    expect(jouer()).toEqual([{ faire: 'scene', scene: 0, ...ou('basse'), joue: false, geste }]);
    // La septième scène n'existe pas ; la septième place est libre.
    expect(app.recevoir(...toucherPad(6, 0), ...toucherPad(0, 6))).toEqual([]);
  });

  it('À droite, lancer la scène', () => {
    const app = new PetiteApp(undefined, LIVE);
    expect(EN_ORDRE.flatMap((nom) => app.recevoir(...tenant(nom)))).toEqual(
      [0, 1, 2, 3, 4, 5].map((scene) => ({ faire: 'lancer', scene })),
    );
    // Celle qui joue est allumée ; celle qui attend sa mesure clignote.
    app.montrer({ demandee: 3 });
    expect(app.boutons('droite')).toEqual([3]);
    expect(app.boutons('droite', 2)).toEqual([4]);
  });

  it('En bas, couper d’un doigt', () => {
    const app = new PetiteApp(undefined, LIVE);
    expect(app.boutons('bas')).toEqual([]);
    expect(app.recevoir(...toucherPlace(2), ...toucherPlace(6))).toEqual([
      { faire: 'couper', ...ou('basse'), coupee: true, geste },
      { faire: 'couper', ...ou('acide'), coupee: true, geste },
    ]);
    expect(app.boutons('bas')).toEqual([2, 6]);
    expect(app.recevoir(...toucherPlace(2))).toMatchObject([{ faire: 'couper', place: 2, coupee: false }]);
    // En plein set, une place libre ne demande rien.
    expect(app.recevoir(...toucherPlace(7))).toEqual([]);
  });

  it('Le reste comme en Compo : ce qui est imprimé à droite passe sous Shift', () => {
    const shift = (nom: Imprime): readonly Action[] => new PetiteApp(undefined, LIVE).recevoir(...avecShift(nom));
    expect(shift('CLIP STOP')).toEqual([{ faire: 'refaire' }]);
    expect(shift('REC ARM')).toEqual([{ faire: 'garder' }]);
    expect(shift('STOP ALL')).toEqual([{ faire: 'arreter' }]);
    // Les deux vues des pads sont en Compo : elles y ramènent.
    const [aller, ...reprendre] = shift('NOTE');
    expect(aller).toEqual({ faire: 'aller', mode: 'compo' });
    expect(reprendre).toEqual([
      { faire: 'envoyer', appareil: 'apc', octets: SESSION },
      { faire: 'rallumer', appareil: 'apc' },
    ]);
    expect(shift('DRUM')).toEqual(shift('NOTE'));
  });

  it('Le reste comme en Compo : Shift + SOLO garde l’écoute seule en bas, SELECT rend les coupures', () => {
    const app = new PetiteApp(undefined, LIVE);
    app.recevoir(...avecShift('SOLO'));
    expect(app.recevoir(...toucherPlace(4))).toMatchObject([{ faire: 'isoler', place: 4, seule: true }]);
    app.recevoir(...avecShift('SELECT'));
    expect(app.recevoir(...toucherPlace(4))).toMatchObject([{ faire: 'couper', place: 4 }]);
    // Shift + SELECT, puis SELECT seul encore tenu : les boutons du bas choisissent.
    app.recevoir(apc.shift(), apc.tenir('SELECT'), apc.shift(false));
    expect(app.recevoir(...toucherPlace(1))).toEqual([{ faire: 'choisir', ...ou('accords') }]);
    app.recevoir(apc.lacher('SELECT'));
    expect(app.recevoir(...toucherPlace(1))).toMatchObject([{ faire: 'couper' }]);
  });

  it('Le reste comme en Compo : les faders et ce qu’ils règlent ; les flèches n’ont rien à déplacer', () => {
    const app = new PetiteApp(undefined, LIVE);
    expect(app.recevoir(...avecShift('PAN'))).toEqual([{ faire: 'banque', banque: 'panos' }]);
    expect(app.recevoir(apc.fader(6, 0), apc.fader(6, 127)).at(-1)).toMatchObject({
      adresse: { tranche: TRANCHE.acide, id: 'tranche.pano' },
    });
    expect((['▲', '▼', '◄', '►'] as const).flatMap((f) => app.recevoir(...avecShift(f)))).toEqual([]);
  });

  it('Le MiniLab fait en Live ce qu’il fait en Compo', () => {
    const faire = (mode: 'compo' | 'live'): readonly Action[] => {
      const app = new PetiteApp(undefined, { mode });
      return app.recevoir(
        minilab.molette(1, 20),
        minilab.molette(1, 40),
        minilab.centrale(1),
        ...minilab.appuyer(),
        minilab.centrale(1, true),
        minilab.fader(1, 0),
        minilab.fader(1, 9),
        minilab.pad('A', 1),
        minilab.pression(1, 90),
        minilab.leverPad('A', 1),
        minilab.pad('B', 2),
        ...[5, 6, 7].map((n) => minilab.shiftPad(n)),
      );
    };
    expect(faire('live')).toEqual(faire('compo'));
    expect(faire('live').map((a) => a.faire)).toEqual(
      ['regler', 'son', 'garder_son', 'choisir', 'doser', 'doser', 'tenir', 'tenir', 'tenir', 'lancer'].concat([
        'arreter',
        'lire',
        'garder',
      ]),
    );
  });

  it('Passer en Live bouton tenu : lâché, il n’annule rien s’il a servi, et ne reste pas tenu', () => {
    const app = new PetiteApp();
    app.recevoir(apc.tenir('CLIP STOP'));
    app.montrer(LIVE);
    app.recevoir(...toucherPad(0, 1));
    expect(app.recevoir(apc.lacher('CLIP STOP'))).toEqual([]);
    expect(app.recevoir(...toucherPlace(PLACE.basse))).toMatchObject([{ faire: 'couper' }]);
  });
});
