// Planche grille/Duo, ligne par ligne : « L'APC écrit. Le MiniLab joue. »
import { describe, expect, it } from 'vitest';

import { valeurDe } from '../../projet';
import { clavier, type Action } from '../index';
import { apc, IMAGE, minilab, PetiteApp, PISTE, touche, valeurA } from './maquettes';

describe('Duo · APC mini', () => {
  it('Les pads : la grille. En Composer, les pas de la piste choisie. En Jouer, les scènes.', () => {
    const app = new PetiteApp();
    // Rangée du F#4 (la quatrième depuis le haut), pas 5 : vide sur la planche.
    expect(app.recevoir(apc.pad(3, 4))).toEqual([
      { faire: 'poser', piste: PISTE.melodie, pas: 4, rangee: 4, geste: expect.any(Number) },
    ]);
    app.recevoir(apc.leverPad(3, 4));
    app.montrer({ lieu: 'jouer' });
    // Le Pont (la quatrième scène) n'a pas de basse.
    expect(app.recevoir(apc.pad(3, 1))).toEqual([
      {
        faire: 'regler',
        adresse: { tranche: 255, rang: 3, id: 'scene.basse' },
        valeur: 1,
        geste: expect.any(Number),
      },
    ]);
  });

  it('À droite : la page de huit pas. En Jouer : lancer la scène.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(apc.droite(3))).toEqual([{ faire: 'page', page: 3 }]);
    app.montrer({ lieu: 'jouer' });
    expect(app.recevoir(apc.droite(3))).toEqual([{ faire: 'lancer', scene: 3 }]);
  });

  it('En bas : choisir une des huit colonnes.', () => {
    const app = new PetiteApp();
    for (let k = 0; k < 8; k++) {
      expect(app.recevoir(apc.bas(k))).toEqual([{ faire: 'choisir', colonne: k }]);
      const allumes = app.lumieres('apc').filter((l) => l.cle.startsWith('bas') && l.octets[2] === 1);
      expect(allumes.map((l) => l.cle)).toEqual([`bas ${k}`]);
    }
  });

  it('Shift tenu : ce qui est écrit sur les boutons, et l’écran le rappelle.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.shift());
    expect(app.etat.apc.shift).toBe(true);
    expect(app.recevoir(apc.bas(3))).toEqual([{ faire: 'banque', banque: 'macros' }]);
    app.recevoir(apc.shift(false));
    expect(app.etat.apc.shift).toBe(false);
    expect(app.recevoir(apc.bas(3))).toEqual([{ faire: 'choisir', colonne: 3 }]);
  });

  it('Les neuf faders : les volumes des huit colonnes, puis le général.', () => {
    const app = new PetiteApp();
    const adresses = Array.from({ length: 9 }, (_, k) => {
      // Du haut en bas : quelle que soit la valeur, le fader passe dessus.
      const l = app.recevoir(apc.fader(k, 127), apc.fader(k, 0), apc.fader(k, 100));
      const a = l.at(-1);
      expect(a, `fader ${k + 1}`).toMatchObject({ faire: 'regler' });
      if (a?.faire !== 'regler') return '';
      expect(a.valeur).toBeCloseTo(valeurA(a.adresse.id, 100), 9);
      return `${a.adresse.id} ${a.adresse.tranche} ${a.adresse.rang}`;
    });
    expect(adresses).toEqual([
      'tranche.volume 0 0',
      'tranche.volume 1 0',
      'tranche.volume 2 0',
      'tranche.volume 3 0',
      'tranche.volume 4 0',
      'fut_couleur.volume 4 0',
      'fut_couleur.volume 4 1',
      'fut_couleur.volume 4 2',
      'tranche.volume 7 0',
    ]);
  });
});

describe('Duo · MiniLab 3', () => {
  it('Le clavier : joue la piste choisie.', () => {
    const app = new PetiteApp();
    expect(clavier(app.etat, app.image, app.reglages)).toEqual({ piste: PISTE.melodie, ramene: false });
    app.recevoir(apc.bas(PISTE.basse));
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.basse);
    // Le moteur la joue : sans pas tenu, il n'y a rien à faire de plus.
    expect(app.recevoir(touche(PISTE.basse, 47, 90))).toEqual([]);
  });

  it('Les huit pads. A : huit effets à tenir. B : les scènes.', () => {
    const app = new PetiteApp();
    const effets = Array.from({ length: 8 }, (_, k) => app.recevoir(minilab.pad('A', k), minilab.leverPad('A', k)));
    expect(effets.map((l) => l.map((a) => (a.faire === 'tenir' ? a.effet : a.faire)))).toEqual(
      ['break', 'roulement', 'gel', 'hachoir', 'bits', 'flanger', 'grains', 'infini'].map((x) => [x, x]),
    );
    const scenes = Array.from({ length: 8 }, (_, k) => app.recevoir(minilab.pad('B', k), minilab.leverPad('B', k)));
    // Six scènes sur huit : les deux derniers pads n'ont rien à lancer.
    expect(scenes).toEqual([0, 1, 2, 3, 4, 5].map((scene) => [{ faire: 'lancer', scene }]).concat([[], []]));
  });

  it('Les huit molettes : les huit macros du son.', () => {
    const app = new PetiteApp();
    for (let k = 0; k < 8; k++) {
      const adresse = { tranche: PISTE.melodie, rang: k, id: 'macro.valeur' } as const;
      const avant = valeurDe(app.image.projet, adresse);
      const l = app.recevoir(minilab.molette(k, 50), minilab.molette(k, 60));
      expect(l).toEqual([{ faire: 'regler', adresse, valeur: expect.any(Number), geste: expect.any(Number) }]);
      expect(valeurDe(app.image.projet, adresse)).toBeGreaterThan(avant);
    }
  });

  it('Les quatre faders : filtre, écho, réverbe, distorsion.', () => {
    const app = new PetiteApp(undefined, { doses: [0, 0, 0, 0] });
    const effets = [0, 1, 2, 3].flatMap((k) => app.recevoir(minilab.fader(k, 1), minilab.fader(k, 127)));
    expect(effets.filter((a) => a.faire === 'doser' && a.dose === 1)).toEqual(
      ['filtre', 'echo', 'reverbe', 'distorsion'].map((effet) => ({ faire: 'doser', effet, dose: 1 })),
    );
  });

  it('La molette et l’écran : tourner, un autre son.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(minilab.centrale(1), minilab.centrale(-3))).toEqual([
      { faire: 'son', piste: PISTE.melodie, sens: 1 },
      { faire: 'son', piste: PISTE.melodie, sens: -1 },
    ]);
  });

  it('Shift + un pad : stop, lecture, ●, tap.', () => {
    const app = new PetiteApp(undefined, { lit: false });
    expect(app.recevoir(minilab.shiftPad(6))).toEqual([{ faire: 'lire' }]);
    expect(app.recevoir(minilab.shiftPad(5))).toEqual([{ faire: 'arreter' }]);
    expect(app.recevoir(minilab.shiftPad(7))).toEqual([{ faire: 'garder' }]);
    // Quatre taps à la demi-seconde : 120.
    expect(app.recevoir(...[0, 500, 1000, 1500].map((h) => minilab.shiftPad(8, h)))).toMatchObject([
      { faire: 'regler', adresse: { tranche: 255, id: 'morceau.tempo' }, valeur: 120 },
    ]);
  });
});

describe('Duo · Ensemble', () => {
  it('Tenir un pas, jouer une note : le pas prend la note, et sa force.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 0)); // le premier pas joue déjà
    expect(app.recevoir(touche(PISTE.melodie, 71, 93), touche(PISTE.melodie, 71, 0))).toMatchObject([
      { faire: 'poser_note', piste: PISTE.melodie, pas: 0, note: 71, velocite: 93 },
    ]);
    // Il a servi : le lâcher ne le retire pas.
    expect(app.recevoir(apc.leverPad(3, 0))).toEqual([]);
  });

  it('Tenir un pas, tourner une molette : le réglage ne vaut que pour ce pas.', () => {
    const app = new PetiteApp();
    const macro = { tranche: PISTE.melodie, rang: 2, id: 'macro.valeur' } as const;
    const avant = valeurDe(app.image.projet, macro);
    app.recevoir(apc.pad(3, 6), minilab.molette(2, 10));
    const l = app.recevoir(minilab.molette(2, 40), minilab.molette(2, 70));
    expect(l).toMatchObject([
      { faire: 'verrouiller', piste: PISTE.melodie, pas: 6, cible: 'macro.valeur@2' },
      { faire: 'verrouiller', piste: PISTE.melodie, pas: 6, cible: 'macro.valeur@2' },
    ]);
    const valeurs = l.map((a) => (a.faire === 'verrouiller' ? a.valeur : NaN));
    // Le verrou part de la macro, puis de lui-même ; la macro, elle, n'a pas bougé.
    expect(valeurs[0]).toBeGreaterThan(avant);
    expect(valeurs[1]).toBeGreaterThan(valeurs[0] ?? NaN);
    expect(valeurDe(app.image.projet, macro)).toBe(avant);
    expect(app.recevoir(apc.leverPad(3, 6))).toEqual([]);
    // Une seule annulation pour tout le geste.
    expect(new Set(l.map((a) => ('geste' in a ? a.geste : -1))).size).toBe(1);
  });

  it('Choisir une piste sur l’un : l’autre suit. Détaché, le clavier garde la sienne.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.bas(PISTE.arpege));
    expect(app.recevoir(minilab.centrale(1))).toEqual([{ faire: 'son', piste: PISTE.arpege, sens: 1 }]);
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([{ faire: 'choisir', colonne: PISTE.melodie }]);
    expect(app.lumiere('apc', `bas ${PISTE.melodie}`)[2]).toBe(1);

    app.montrer({}, { lies: false });
    app.recevoir(apc.bas(PISTE.batterie));
    expect(app.image.colonne).toBe(PISTE.batterie);
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.melodie);
  });

  it('Une seule piste est choisie, la même partout : à l’écran, sur les pads, sous les doigts.', () => {
    const app = new PetiteApp();
    for (const piste of [4, 0, 2, 1, 3]) {
      app.montrer({ colonne: piste });
      expect(app.lumiere('apc', `bas ${piste}`)[2]).toBe(1);
      const l: readonly Action[] = app.recevoir(minilab.molette(0, 30 + piste), minilab.molette(0, 50 + piste));
      expect(l.at(-1)).toMatchObject({ faire: 'regler', adresse: { tranche: piste } });
      expect(clavier(app.etat, app.image, app.reglages).piste).toBe(piste);
    }
    expect(IMAGE.colonne).toBe(PISTE.melodie);
  });
});
