// Planche compo/CompoDuo, ligne par ligne : « L'APC écrit et mène les pistes. Le MiniLab joue et règle le son. »
import { describe, expect, it } from 'vitest';

import { deNorme, reglage } from '../../../../gen/registre';
import { clavier, type Action } from '../index';
import { DONNEES, ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, avecShift, minilab, tenant, touche, toucherPad, toucherPlace } from './messages';
import { comparer, padsDe } from './pads';

const geste: unknown = expect.any(Number);

describe('CompoDuo · l’APC mini', () => {
  it('telle que la planche la dessine : les pads, à droite DRUM et STOP ALL, en bas la piste choisie', () => {
    const app = new PetiteApp();
    comparer(app, padsDe(PLACE.melodie, 0, app));
    expect(app.boutons('droite')).toEqual([6, 8]);
    expect(app.boutons('bas')).toEqual([4]);
    expect([...app.boutons('droite', 2), ...app.boutons('bas', 2)]).toEqual([]);
  });

  it('Les pads : la grille. Huit pas de la piste choisie, ses huit rangées. Un pad pose ou retire.', () => {
    const app = new PetiteApp();
    // Rangée du F#4 (la quatrième depuis le haut), pas 5 : vide sur la planche.
    expect(app.recevoir(...toucherPad(3, 4))).toEqual([{ faire: 'poser', ...ou('melodie'), pas: 4, rangee: 4, geste }]);
    expect(app.recevoir(apc.pad(3, 4))).toEqual([]);
    expect(app.recevoir(apc.leverPad(3, 4))).toEqual([
      { faire: 'retirer', ...ou('melodie'), pas: 4, rangee: 4, geste },
    ]);
  });

  it('En bas : les pistes. Un bouton choisit sa piste. Une place libre : une piste de plus.', () => {
    const app = new PetiteApp();
    for (const nom of ['accords', 'basse', 'arpege', 'melodie', 'batterie', 'acide'] as const) {
      expect(app.recevoir(...toucherPlace(PLACE[nom]))).toEqual([
        { faire: 'choisir', ...ou(nom) },
        ...(nom === 'batterie' ? [{ faire: 'regler_le_kit', ...ou(nom) }] : []),
      ]);
      expect(app.boutons('bas')).toEqual([PLACE[nom]]);
    }
    expect(app.recevoir(...toucherPlace(7))).toEqual([{ faire: 'demander', place: 7 }]);
  });

  it('À droite : ce qu’on leur fait. Tenu, avec une piste : couper, écouter seule, vider. Seul : annuler, ●, lire.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...tenant('MUTE', ...toucherPlace(1)))).toMatchObject([{ faire: 'couper', place: 1 }]);
    expect(app.recevoir(...tenant('SOLO', ...toucherPlace(2)))).toMatchObject([{ faire: 'isoler', place: 2 }]);
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPlace(3)))).toMatchObject([{ faire: 'vider', place: 3 }]);
    const seuls = [tenant('CLIP STOP'), tenant('REC ARM'), tenant('STOP ALL')].flatMap((l) => app.recevoir(...l));
    expect(seuls).toEqual([{ faire: 'annuler' }, { faire: 'garder' }, { faire: 'arreter' }]);
    // La piste choisie n'a jamais changé.
    expect(app.image.choisie).toBe(PLACE.melodie);
  });

  it('Shift. Les flèches déplacent la grille. Volume, Pan, Send, Device : ce que règlent les faders.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...avecShift('►'), ...avecShift('◄'), ...avecShift('▲'), ...avecShift('▼'))).toEqual([
      { faire: 'page', page: 1 },
      { faire: 'page', page: 0 },
      { faire: 'octave', ...ou('melodie'), sens: 1 },
      { faire: 'octave', ...ou('melodie'), sens: -1 },
    ]);
    const banques = (['PAN', 'SEND', 'DEVICE', 'VOLUME'] as const).flatMap((b) => app.recevoir(...avecShift(b)));
    expect(banques.map((a) => (a.faire === 'banque' ? a.banque : ''))).toEqual(['panos', 'echo', 'macros', 'volumes']);
  });

  it('Les neuf faders. Les volumes des huit pistes, puis le général.', () => {
    const app = new PetiteApp();
    const tranches = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
      // Du haut en bas : quelle que soit la valeur, le fader passe dessus.
      const a = app.recevoir(apc.fader(n, 127), apc.fader(n, 0), apc.fader(n, 100)).at(-1);
      if (a?.faire !== 'regler') return null;
      expect(a.adresse).toMatchObject({ rang: 0, id: 'tranche.volume' });
      expect(a.valeur).toBeCloseTo(deNorme(reglage('tranche.volume'), 100 / 127), 9);
      return a.adresse.tranche;
    });
    // Deux places libres : rien à régler.
    expect(tranches).toEqual([...Object.values(TRANCHE), null, null, 7]);
  });
});

describe('CompoDuo · le MiniLab 3', () => {
  it('Le clavier. Joue la piste choisie. ● garde ce qui vient d’être joué.', () => {
    const app = new PetiteApp();
    expect(clavier(app.image, app.reglages)).toEqual({ tranche: TRANCHE.melodie, ramene: false });
    app.recevoir(...toucherPlace(PLACE.acide));
    expect(clavier(app.image, app.reglages).tranche).toBe(TRANCHE.acide);
    // Le moteur la joue : sans pas tenu, il n'y a rien à faire de plus.
    expect(app.recevoir(touche(TRANCHE.acide, 47, 90), minilab.shiftPad(7))).toEqual([{ faire: 'garder' }]);
  });

  it('Les huit molettes. Les huit macros du son.', () => {
    const app = new PetiteApp();
    for (let n = 1; n <= 8; n++) {
      const avant = app.image.macros[n - 1] ?? NaN;
      expect(app.recevoir(minilab.molette(n, 50), minilab.molette(n, 60))).toEqual([
        {
          faire: 'regler',
          adresse: { tranche: TRANCHE.melodie, rang: n - 1, id: 'macro.valeur' },
          valeur: expect.any(Number) as unknown,
          geste,
        },
      ]);
      expect(app.image.macros[n - 1]).toBeGreaterThan(avant);
    }
  });

  it('La molette et l’écran. Tourner : un autre son. Avec Shift : une autre piste.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(minilab.centrale(1), minilab.centrale(-3))).toEqual([
      { faire: 'son', ...ou('melodie'), sens: 1 },
      { faire: 'son', ...ou('melodie'), sens: -1 },
    ]);
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([{ faire: 'choisir', ...ou('batterie') }]);
  });

  it('Les huit pads. A : huit effets à tenir. B : les scènes.', () => {
    const app = new PetiteApp();
    const n = [1, 2, 3, 4, 5, 6, 7, 8];
    const effets = n.map((k) => app.recevoir(minilab.pad('A', k), minilab.leverPad('A', k)));
    expect(effets.map((l) => l.map((a) => (a.faire === 'tenir' ? a.effet : a.faire)))).toEqual(
      ['break', 'roulement', 'gel', 'hachoir', 'bits', 'flanger', 'grains', 'infini'].map((x) => [x, x]),
    );
    const scenes = n.map((k) => app.recevoir(minilab.pad('B', k), minilab.leverPad('B', k)));
    // Six scènes sur huit : les deux derniers pads n'ont rien à lancer.
    expect(DONNEES.scenes).toHaveLength(6);
    expect(scenes).toEqual([0, 1, 2, 3, 4, 5].map((scene) => [{ faire: 'lancer', scene }]).concat([[], []]));
  });

  it('Les quatre faders. Filtre, écho, réverbe, distorsion.', () => {
    const app = new PetiteApp(undefined, { doses: [0, 0, 0, 0] });
    const l = [1, 2, 3, 4].flatMap((n) => app.recevoir(minilab.fader(n, 1), minilab.fader(n, 127)));
    expect(l.filter((a) => a.faire === 'doser' && a.dose === 1)).toEqual(
      ['filtre', 'echo', 'reverbe', 'distorsion'].map((effet) => ({ faire: 'doser', effet, dose: 1 })),
    );
  });

  it('Shift + un pad. Compo ou Live, stop, lecture, ●, tap.', () => {
    const app = new PetiteApp();
    const l = [4, 4, 5, 6, 7].flatMap((n) => app.recevoir(minilab.shiftPad(n)));
    expect(l).toEqual([
      { faire: 'aller', mode: 'live' },
      { faire: 'aller', mode: 'compo' },
      { faire: 'arreter' },
      { faire: 'lire' },
      { faire: 'garder' },
    ]);
    // Quatre taps à la demi-seconde : 120.
    expect(app.recevoir(...[0, 500, 1000, 1500].map((h) => minilab.shiftPad(8, h)))).toMatchObject([
      { faire: 'regler', adresse: { tranche: 255, id: 'morceau.tempo' }, valeur: 120 },
    ]);
  });
});

describe('CompoDuo · les deux mains', () => {
  it('Tenir un pas, jouer une note. Le pas prend la note, et sa force.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 0)); // le premier pas joue déjà
    expect(app.recevoir(touche(TRANCHE.melodie, 71, 93), touche(TRANCHE.melodie, 71, 0))).toEqual([
      { faire: 'poser_note', ...ou('melodie'), pas: 0, rangee: 4, note: 71, velocite: 93, geste },
    ]);
    // Il a servi : le lâcher ne le retire pas.
    expect(app.recevoir(apc.leverPad(3, 0))).toEqual([]);
  });

  it('Tenir un pas, tourner une molette. Le réglage ne vaut que pour ce pas.', () => {
    const app = new PetiteApp();
    const avant = app.image.macros[2] ?? NaN;
    app.recevoir(apc.pad(3, 6), minilab.molette(3, 10));
    const l = app.recevoir(minilab.molette(3, 40), minilab.molette(3, 70));
    const verrou = { faire: 'verrouiller', ...ou('melodie'), rang: 6, cible: 'macro.valeur@2' };
    expect(l).toMatchObject([verrou, verrou]);
    const valeurs = l.map((a) => (a.faire === 'verrouiller' ? a.valeur : NaN));
    // Le verrou part de la macro, puis de lui-même ; la macro, elle, n'a pas bougé.
    expect(valeurs[0]).toBeGreaterThan(avant);
    // 14 %, puis 30 crans sur les 117 qui restent, puis 30 sur 87 : le second part du premier, pas de la macro.
    const un = 14 + (86 * 30) / 117;
    expect(valeurs[1]).toBeCloseTo(un + ((100 - un) * 30) / 87, 6);
    expect(app.image.macros[2]).toBe(avant);
    expect(app.recevoir(apc.leverPad(3, 6))).toEqual([]);
    // Une seule annulation pour tout le geste.
    expect(new Set(l.map((a) => ('geste' in a ? a.geste : -1))).size).toBe(1);
  });

  it('Une piste de plus. Tourner choisit sa sorte, appuyer la crée, tourner encore choisit son son.', () => {
    const app = new PetiteApp();
    app.recevoir(...toucherPlace(7));
    expect(app.boutons('bas', 2)).toEqual([7]);
    expect(app.recevoir(minilab.centrale(-1), minilab.centrale(-1))).toEqual([
      { faire: 'sorte', sorte: 'arpege' },
      { faire: 'sorte', sorte: 'accords' },
    ]);
    expect(app.recevoir(...minilab.appuyer())).toEqual([{ faire: 'creer', place: 7, sorte: 'accords', geste }]);
    expect(app.boutons('bas')).toEqual([7]);
    expect(app.recevoir(minilab.centrale(1))).toEqual([{ faire: 'son', place: 7, tranche: 9, sens: 1 }]);
  });

  it('Couper, sans changer de mode. MUTE tenu, les boutons du bas coupent et rendent ; lâché, ils choisissent.', () => {
    const app = new PetiteApp();
    const couper = (nom: 'accords' | 'basse', coupee: boolean): Action =>
      ({ faire: 'couper', ...ou(nom), coupee, geste }) as Action;
    expect(app.recevoir(...tenant('MUTE', ...toucherPlace(1), ...toucherPlace(2), ...toucherPlace(1)))).toEqual([
      couper('accords', true),
      couper('basse', true),
      couper('accords', false),
    ]);
    expect(app.recevoir(...toucherPlace(1))).toEqual([{ faire: 'choisir', ...ou('accords') }]);
  });

  it('Une seule piste est choisie, la même partout : à l’écran, sur les pads, sous les doigts.', () => {
    const app = new PetiteApp();
    for (const [nom, place] of Object.entries(PLACE)) {
      app.montrer({ choisie: place });
      comparer(app, padsDe(place, 0, app), nom);
      expect(app.boutons('bas')).toEqual([place]);
      const tranche = TRANCHE[nom as keyof typeof TRANCHE];
      expect(app.recevoir(minilab.molette(1, 30 + place), minilab.molette(1, 50 + place)).at(-1)).toMatchObject({
        adresse: { tranche },
      });
      expect(clavier(app.image, app.reglages).tranche).toBe(tranche);
    }
  });
});
