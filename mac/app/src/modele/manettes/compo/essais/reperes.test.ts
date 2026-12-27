// Planches compo/CompoReperes et compo/CompoGrandMelodie : ce que tient chaque appareil, et ce que l'écran en dit.
import { describe, expect, it } from 'vitest';

import { BLANC_APC } from '../../apc';
import { cadreDesPads, roleDuBas } from '../index';
import { DONNEES, ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, avecShift, minilab, numeroDuPad, tenant, touche, toucherPad, toucherPlace } from './messages';

const cadre = (app: PetiteApp): ReturnType<typeof cadreDesPads> => cadreDesPads(app.etat, app.image);

/** La Mélodie sur quinze rangées, comme sur le 27 pouces. */
function surDeuxOctaves(): PetiteApp {
  const app = new PetiteApp(undefined, { aGarder: true });
  const { rangees, notes } = DONNEES.melodie_deux_octaves;
  app.changer(PLACE.melodie, { grille: { rangees, notes } });
  return app;
}

describe('CompoReperes', () => {
  it('APC · les pads : pas 1 à 8', () => {
    const app = new PetiteApp();
    expect(cadre(app)).toEqual({ pas: [0, 7], rangees: [0, 7] });
    app.recevoir(...avecShift('►'));
    expect(cadre(app)).toEqual({ pas: [8, 15], rangees: [0, 7] });
    app.recevoir(...toucherPlace(PLACE.basse));
    expect(cadre(app)?.rangees).toEqual([0, 5]);
  });
  it('APC · les pads : pas de coins quand ils montrent autre chose', () => {
    const app = new PetiteApp();
    app.recevoir(...tenant('NOTE'));
    expect(cadre(app)).toBeNull();
    app.recevoir(...tenant('DRUM'));
    app.montrer({ mode: 'live' });
    expect(cadre(app)).toBeNull();
    app.montrer({ mode: 'compo' });
    app.debrancher('apc');
    expect(cadre(app)).toBeNull();
  });

  it('APC · les 8 boutons du bas, les 8 faders : la même place que sur l’écran', () => {
    const app = new PetiteApp();
    for (const [nom, place] of Object.entries(PLACE)) {
      const tranche = TRANCHE[nom as keyof typeof TRANCHE];
      expect(app.recevoir(...toucherPlace(place))[0]).toEqual({ faire: 'choisir', place, tranche });
      expect(app.recevoir(apc.fader(place, 127), apc.fader(place, 0)).at(-1)).toMatchObject({ adresse: { tranche } });
    }
    // Une piste déplacée garde sa tranche, et change de bouton comme de fader.
    app.pistes = [...app.pistes].reverse();
    expect(app.recevoir(...toucherPlace(8))).toEqual([{ faire: 'choisir', place: 8, tranche: TRANCHE.accords }]);
    expect(app.recevoir(...toucherPlace(1))).toEqual([{ faire: 'demander', place: 1 }]);
  });
  it('APC · les 8 boutons du bas : l’écran sait ce qu’ils font', () => {
    const app = new PetiteApp();
    const role = (): unknown => roleDuBas(app.etat, app.image.mode);
    expect(role()).toEqual({ role: 'choisir', garde: false });
    app.recevoir(apc.tenir('MUTE'));
    expect(role()).toEqual({ role: 'couper', garde: false });
    // Deux boutons tenus : le dernier pressé décide, et rend la main au premier.
    app.recevoir(apc.tenir('CLIP STOP'));
    expect(role()).toEqual({ role: 'effacer', garde: false });
    app.recevoir(apc.lacher('CLIP STOP'));
    expect(role()).toEqual({ role: 'couper', garde: false });
    app.recevoir(apc.lacher('MUTE'), ...avecShift('SOLO'));
    expect(role()).toEqual({ role: 'isoler', garde: true });
    app.recevoir(...tenant('SELECT'));
    app.montrer({ mode: 'live' });
    expect(role()).toEqual({ role: 'couper', garde: false });
  });

  it('MiniLab · la molette', () => {
    const app = new PetiteApp();
    expect(app.recevoir(minilab.centrale(1))).toEqual([{ faire: 'son', ...ou('melodie'), sens: 1 }]);
  });

  it('MiniLab · les 8 molettes : le pas 7 tenu, Brillance est verrouillée', () => {
    const app = new PetiteApp();
    app.recevoir(minilab.molette(1, 64), apc.pad(3, 6));
    // Le pas tenu est blanc sous le doigt.
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 6)}`)[2]).toBe(BLANC_APC);
    expect(app.recevoir(minilab.molette(1, 84))).toMatchObject([
      { faire: 'verrouiller', ...ou('melodie'), rang: 6, cible: 'macro.valeur' },
    ]);
    // 62 % à la macro, 74 % au pas : ceux de la planche.
    expect(app.image.grille?.verrous[6]?.['macro.valeur']).toBeCloseTo(74, 0);
    expect(app.image.macros[0]).toBe(62);
    app.recevoir(apc.leverPad(3, 6));
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 6)}`)[2]).not.toBe(BLANC_APC);
  });

  it('à droite, REC ARM s’allume : il y a de quoi garder', () => {
    expect(new PetiteApp(undefined, { aGarder: true }).boutons('droite')).toEqual([4, 6, 8]);
  });
});

describe('CompoGrandMelodie', () => {
  it('APC · les pads : pas 1 à 8, sur l’octave du bas des deux que montre l’écran', () => {
    const app = surDeuxOctaves();
    expect(cadre(app)).toEqual({ pas: [0, 7], rangees: [0, 7] });
    // Le F#4 du pas 7 est à la quatrième rangée des pads depuis le haut : la même que sur la petite fenêtre.
    expect(app.recevoir(apc.pad(3, 6), touche(TRANCHE.melodie, 66, 100))).toMatchObject([{ pas: 6, rangee: 4 }]);
  });

  it('APC · les pads : l’octave dit les huit rangées', () => {
    const app = surDeuxOctaves();
    app.recevoir(...avecShift('▲'));
    expect(cadre(app)).toEqual({ pas: [0, 7], rangees: [7, 14] });
    // La première mesure est toute dans l'octave du bas : les pads sont éteints.
    const allumes = (): number =>
      app.lumieres('apc').filter((l) => l.cle.startsWith('pad') && l.octets[2] !== 0).length;
    expect(allumes()).toBe(0);
    expect(app.recevoir(...toucherPad(7, 0), ...toucherPad(0, 1))).toMatchObject([
      { faire: 'poser', pas: 0, rangee: 7 },
      { faire: 'poser', pas: 1, rangee: 14 },
    ]);
    // La deuxième mesure monte.
    app.montrer({ page: 3 });
    expect(allumes()).toBeGreaterThan(0);
    app.recevoir(...avecShift('▼'));
    expect(cadre(app)?.rangees).toEqual([0, 7]);
  });

  it('APC · les pads : l’octave change sous le doigt, le lever ne retire rien', () => {
    const app = surDeuxOctaves();
    app.recevoir(apc.pad(3, 6), ...avecShift('▲'));
    expect(app.recevoir(apc.leverPad(3, 6))).toEqual([]);
  });
});
