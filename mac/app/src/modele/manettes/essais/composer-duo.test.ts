// Planche grille/ComposerDuo, ligne par ligne : un pas tenu sur l'APC, une note jouée au MiniLab.
import { describe, expect, it } from 'vitest';

import { valeurDe } from '../../projet';
import { BLANC_APC, niveau, TEINTES_APC } from '../apc';
import { apc, minilab, numeroDuPad, PetiteApp, PISTE, touche } from './maquettes';

const VIOLET = TEINTES_APC[PISTE.melodie] ?? 0;

describe('ComposerDuo', () => {
  it('APC · les pads : pas 1 à 8, sur les rangées de l’écran', () => {
    const app = new PetiteApp();
    // F#4, pas 1 et 2 (une note de deux pas), puis D#4 au pas 4 (moyen).
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 0)}`)).toEqual([0x90 + niveau(1, 0.75), 32, VIOLET]);
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 1)}`)).toEqual([0x90 + niveau(0.42, 0.75), 33, VIOLET]);
    expect(app.lumiere('apc', `pad ${numeroDuPad(5, 3)}`)).toEqual([0x90 + niveau(0.72, 0.75), 19, VIOLET]);
    // Le A#4 du pas 9 est à la page suivante.
    expect(app.lumiere('apc', `pad ${numeroDuPad(1, 0)}`)[2]).toBe(0);
    app.recevoir(apc.droite(1));
    expect(app.lumiere('apc', `pad ${numeroDuPad(1, 0)}`)[2]).toBe(VIOLET);
  });

  it('APC : tenir un pas. Le pas 7, sur F#4, est blanc sous le doigt', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 6));
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 6)}`)[2]).toBe(BLANC_APC);
    app.recevoir(touche(PISTE.melodie, 66, 120), apc.leverPad(3, 6));
    expect(app.lumiere('apc', `pad ${numeroDuPad(3, 6)}`)[2]).toBe(VIOLET);
  });

  it('MiniLab : une touche, sa note', () => {
    const app = new PetiteApp();
    // Un pas vide : le doigt le pose, la touche lui donne sa note, dans la même annulation.
    const l = app.recevoir(apc.pad(0, 4), touche(PISTE.melodie, 66, 101), apc.leverPad(0, 4));
    expect(l).toMatchObject([
      { faire: 'poser', piste: PISTE.melodie, pas: 4, rangee: 7 },
      { faire: 'poser_note', piste: PISTE.melodie, pas: 4, note: 66, velocite: 101 },
    ]);
    expect(new Set(l.map((a) => ('geste' in a ? a.geste : -1))).size).toBe(1);
    // Deux pas tenus : les deux la prennent.
    app.recevoir(apc.pad(3, 0), apc.pad(5, 3));
    expect(app.recevoir(touche(PISTE.melodie, 71, 80)).map((a) => ('pas' in a ? a.pas : -1))).toEqual([0, 3]);
  });

  it('MiniLab : une molette, un verrou', () => {
    const app = new PetiteApp();
    app.recevoir(minilab.molette(7, 64), apc.pad(3, 6));
    expect(app.recevoir(minilab.molette(7, 127))).toMatchObject([
      { faire: 'verrouiller', piste: PISTE.melodie, pas: 6, cible: 'macro.valeur@7', valeur: 100 },
    ]);
    // Le pas lâché, la molette rend la main à la macro : elle repart de la sienne.
    app.recevoir(apc.leverPad(3, 6));
    expect(app.recevoir(minilab.molette(7, 126))).toMatchObject([
      { faire: 'regler', adresse: { tranche: PISTE.melodie, rang: 7, id: 'macro.valeur' } },
    ]);
    expect(valeurDe(app.image.projet, { tranche: PISTE.melodie, rang: 7, id: 'macro.valeur' })).toBeCloseTo(43.65, 1);
  });

  it('MiniLab : une molette, un verrou. Sur la batterie, à la frappe du fût ; d’un accord, une seule fois', () => {
    const app = new PetiteApp(undefined, { colonne: PISTE.batterie });
    app.recevoir(minilab.molette(0, 10), apc.pad(1, 4)); // la Caisse, pas 5
    expect(app.recevoir(minilab.molette(0, 20))).toMatchObject([
      { faire: 'verrouiller', piste: PISTE.batterie, pas: 64 + 4, cible: 'macro.valeur' },
    ]);
    app.recevoir(apc.leverPad(1, 4));
    app.montrer({ colonne: PISTE.accords });
    app.recevoir(apc.pad(0, 0), apc.pad(1, 0), apc.pad(4, 0));
    expect(app.recevoir(minilab.molette(0, 30))).toHaveLength(1);
  });

  it('MiniLab · la molette : le son d’à côté, dans la boucle', () => {
    expect(new PetiteApp().recevoir(minilab.centrale(2))).toEqual([{ faire: 'son', piste: PISTE.melodie, sens: 1 }]);
  });

  it('MiniLab · les 8 molettes : un tour de molette, une annulation', () => {
    const app = new PetiteApp();
    app.recevoir(minilab.molette(0, 10), minilab.molette(1, 10));
    const gestes = app
      .recevoir(minilab.molette(0, 20), minilab.molette(0, 30), minilab.molette(1, 20), minilab.molette(0, 40))
      .map((a) => ('geste' in a ? a.geste : -1));
    expect(gestes[0]).toBe(gestes[1]);
    expect(new Set(gestes).size).toBe(3);
  });
});
