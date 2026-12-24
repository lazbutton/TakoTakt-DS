// Planche compo/CompoMinilab, ligne par ligne : l'instrument, le son, le live.
import { describe, expect, it } from 'vitest';

import { ecranMinilab } from '../../minilab';
import { rvb } from '../../palette';
import { affaiblir, BLANC, CITRON, ROUGE, TEINTES_TENUS, VERT } from '../../teintes';
import { clavier, TEINTES } from '../index';
import { ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, minilab, tenant, touche, toucherPlace } from './messages';

const geste: unknown = expect.any(Number);
/** La couleur que reçoit un pad, de 0 à 127. */
const couleur = (app: PetiteApp, cle: string): readonly number[] => app.lumiere('minilab', cle).slice(10, 13);
const surSept = (c: readonly number[]): number[] => c.map((x) => x >> 1);
const ecran = (app: PetiteApp): readonly number[] => app.lumiere('minilab', 'ecran');

describe('CompoMinilab · jouer', () => {
  it('Joue la piste choisie. Batterie choisie : huit touches blanches, huit fûts.', () => {
    const app = new PetiteApp(['minilab']);
    for (const [nom, place] of Object.entries(PLACE)) {
      app.montrer({ choisie: place });
      // Le moteur traduit les touches de la batterie ; les manettes lui disent seulement laquelle il joue.
      expect(clavier(app.image, app.reglages).tranche).toBe(TRANCHE[nom as keyof typeof TRANCHE]);
    }
  });

  it('Garder ce qu’on vient de jouer. Rien à armer avant : la boucle tourne, on joue, puis on garde.', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.recevoir(touche(TRANCHE.melodie, 66, 90), touche(TRANCHE.melodie, 66, 0))).toEqual([]);
    expect(app.recevoir(minilab.shiftPad(7))).toEqual([{ faire: 'garder' }]);
  });

  it('La note d’un pas. Le pad est sur l’APC.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 6));
    expect(app.recevoir(touche(TRANCHE.melodie, 71, 64))).toMatchObject([
      { faire: 'poser_note', ...ou('melodie'), pas: 6, note: 71, velocite: 64 },
    ]);
    // La note d'une autre piste n'est pas pour lui.
    expect(app.recevoir(touche(TRANCHE.basse, 40, 64), touche(6, 40, 64))).toEqual([]);
    expect(app.recevoir(apc.leverPad(3, 6))).toEqual([]);
  });
});

describe('CompoMinilab · le son', () => {
  it('Les huit macros. Aucune valeur ne saute quand on change de piste.', () => {
    const app = new PetiteApp(['minilab']);
    const macro = (): number => app.image.macros[0] ?? NaN;
    for (let v = 0; v <= 120; v++) app.recevoir(minilab.molette(1, v));
    expect(macro()).toBeGreaterThan(95);
    // La Basse est à 34 : la molette est presque au bout, la macro ne bouge pourtant que d'un cran à la fois.
    app.montrer({ choisie: PLACE.basse });
    let avant = macro();
    expect(avant).toBe(34);
    for (let v = 119; v >= 0; v--) {
      app.recevoir(minilab.molette(1, v));
      expect(avant - macro()).toBeLessThan(1.5);
      avant = macro();
    }
    expect(avant).toBe(0);
    for (let v = 1; v <= 127; v++) app.recevoir(minilab.molette(1, v));
    expect(macro()).toBe(100);
  });
  it('Les huit macros : un tour de molette, une annulation', () => {
    const app = new PetiteApp(['minilab']);
    app.recevoir(minilab.molette(1, 10), minilab.molette(2, 10));
    const gestes = app
      .recevoir(minilab.molette(1, 20), minilab.molette(1, 30), minilab.molette(2, 20), minilab.molette(1, 40))
      .map((a) => ('geste' in a ? a.geste : -1));
    expect(gestes[0]).toBe(gestes[1]);
    expect(new Set(gestes).size).toBe(3);
  });

  it('Tourner : écouter le son suivant. Dans la boucle. Appuyer : le garder.', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.recevoir(minilab.centrale(1), minilab.centrale(-1), ...minilab.appuyer())).toEqual([
      { faire: 'son', ...ou('melodie'), sens: 1 },
      { faire: 'son', ...ou('melodie'), sens: -1 },
      { faire: 'garder_son', ...ou('melodie') },
    ]);
    expect(app.recevoir(minilab.centrale(0), ...minilab.appuyer(true))).toEqual([]);
  });

  it('Une autre piste. Son nom et son son sur l’écran.', () => {
    const app = new PetiteApp(['minilab']);
    expect(ecran(app)).toEqual(ecranMinilab('Mélodie', 'Lead chant'));
    expect(String.fromCharCode(...ecran(app).slice(14, -1))).toBe('Melodie\0\x02Lead chant\0');
    app.recevoir(minilab.centrale(1, true), minilab.centrale(1, true));
    expect(ecran(app)).toEqual(ecranMinilab('Acide', 'Basse acide'));
    // Au bout des pistes, elle s'arrête ; une place libre au milieu ne l'arrête pas.
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([]);
    app.changer(PLACE.batterie, null);
    expect(app.recevoir(minilab.centrale(-1, true))).toEqual([{ faire: 'choisir', ...ou('melodie') }]);
  });

  it('Une piste de plus demandée : la molette choisit sa sorte, l’appui la crée', () => {
    const app = new PetiteApp();
    app.recevoir(...toucherPlace(7));
    expect(ecran(app)).toEqual(ecranMinilab('Piste 7', 'Mélodie'));
    const sortes = [1, -1, -1, -1, -1, 1].map((sens) => {
      app.recevoir(minilab.centrale(sens));
      return app.image.nouvelle?.sorte;
    });
    // Au bout elle s'arrête ; une batterie de plus est offerte comme une autre sorte.
    expect(sortes).toEqual(['melodie', 'arpege', 'accords', 'basse', 'batterie', 'basse']);
    app.recevoir(minilab.centrale(1));
    expect(ecran(app)).toEqual(ecranMinilab('Piste 7', 'Accords'));
    expect(app.recevoir(...minilab.appuyer())).toEqual([{ faire: 'creer', place: 7, sorte: 'accords', geste }]);
    // Avec Shift, elle change de piste, et renonce à celle qu'on demandait.
    app.recevoir(...toucherPlace(8));
    expect(app.recevoir(minilab.centrale(-1, true))).toEqual([
      { faire: 'demander', place: null },
      { faire: 'choisir', ...ou('acide') },
    ]);
  });
  it('Une piste de plus demandée : la tranche de la batterie, restée seule, ne prend qu’un kit', () => {
    const app = new PetiteApp(['minilab'], { nouvelle: { place: 8, sorte: 'melodie' } });
    // Sept instruments : les tranches 0 à 3, puis 8 à 10.
    const une = app.pistes[0];
    if (!une) throw new Error('pas de piste à la place 1');
    app.pistes = [0, 1, 2, 3, 8, 9, 10].map((tranche) => ({ ...une, vue: { ...une.vue, tranche } }));
    expect(app.recevoir(...minilab.appuyer())).toEqual([]);
    expect(app.recevoir(minilab.centrale(1), ...minilab.appuyer())).toMatchObject([
      { faire: 'sorte', sorte: 'batterie' },
      { faire: 'creer', sorte: 'batterie' },
    ]);
  });
});

describe('CompoMinilab · le live, même en Compo', () => {
  it('Huit effets, tant qu’on tient. Plus on appuie, plus c’est fort.', () => {
    const app = new PetiteApp(['minilab']);
    const l = app.recevoir(
      minilab.pad('A', 4, 20),
      minilab.pression(4, 0),
      minilab.pression(4, 64),
      minilab.pression(4, 127),
      minilab.leverPad('A', 4),
    );
    const doses = l.map((a) => (a.faire === 'tenir' && a.effet === 'hachoir' ? a.dose : NaN));
    expect(doses).toEqual([0.5, 0.5, expect.closeTo(0.752, 2), 1, 0]);
    // La pression d'un pad que personne ne tient ne réveille rien.
    expect(app.recevoir(minilab.pression(4, 90))).toEqual([]);
  });

  it('Les scènes. Qui joue, qui se tait : d’un pad.', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.recevoir(minilab.pad('B', 5), minilab.leverPad('B', 5))).toEqual([{ faire: 'lancer', scene: 4 }]);
  });

  it('Filtre, écho, réverbe, distorsion. Sur tout le morceau. En bas, ils ne font rien.', () => {
    const app = new PetiteApp(['minilab']);
    // L'Écho est à 38 % : le fader, parti du bas, ne le prend qu'en passant dessus.
    expect(app.recevoir(minilab.fader(2, 0), minilab.fader(2, 30))).toEqual([]);
    expect(app.recevoir(minilab.fader(2, 60))).toEqual([{ faire: 'doser', effet: 'echo', dose: 60 / 127 }]);
    expect(app.recevoir(minilab.fader(2, 0))).toEqual([{ faire: 'doser', effet: 'echo', dose: 0 }]);
  });
});

describe('CompoMinilab · ses pads', () => {
  it('Pads A : huit effets à tenir. Chacun sa teinte, blanc quand on le tient.', () => {
    const app = new PetiteApp(['minilab']);
    TEINTES_TENUS.forEach((t, k) => {
      expect(couleur(app, `a ${k}`)).toEqual(surSept(rvb(t)));
    });
    app.recevoir(minilab.pad('A', 7));
    expect(couleur(app, 'a 6')).toEqual(surSept(rvb(BLANC)));
    app.recevoir(minilab.leverPad('A', 7));
    expect(couleur(app, 'a 6')).toEqual(surSept(rvb(TEINTES_TENUS[6] ?? '')));
  });

  it('Pads B : les scènes. Celle qui joue plus forte, celle qui attend en jaune, rien là où il n’y en a pas.', () => {
    const app = new PetiteApp(['minilab'], { demandee: 4 });
    [0.3, 0.3, 0.75, 0.3, null, 0.3, 0, 0].forEach((t, k) => {
      const attendu = t === null ? affaiblir(CITRON, 0.75) : affaiblir(VERT, t);
      expect(couleur(app, `b ${k}`), `pad ${k + 1}`).toEqual(surSept(attendu));
    });
  });

  it('Shift + un pad : Compo, Live en rose, Stop, Lecture en vert, Garder ● en rouge, Tap', () => {
    const app = new PetiteApp(['minilab'], { aGarder: true });
    expect(couleur(app, 'shift 3')).toEqual(surSept(affaiblir(TEINTES.rose, 0.8)));
    expect(couleur(app, 'shift 5')).toEqual(surSept(affaiblir(VERT, 0.8)));
    expect(couleur(app, 'shift 6')).toEqual(surSept(affaiblir(ROUGE, 0.8)));
    app.montrer({ lit: false, aGarder: false });
    expect(couleur(app, 'shift 5')).toEqual(surSept(affaiblir(VERT, 0.25)));
    expect(couleur(app, 'shift 6')).toEqual(surSept(affaiblir(ROUGE, 0.25)));
    expect(app.recevoir(minilab.shiftPad(6), minilab.shiftPad(6))).toEqual([{ faire: 'lire' }]);
  });
  it('Shift + un pad : Tap. Quatre taps font un tempo, une pause recommence le compte.', () => {
    const app = new PetiteApp(['minilab']);
    const tap = (...heures: number[]): readonly unknown[] => app.recevoir(...heures.map((h) => minilab.shiftPad(8, h)));
    const [h0, noire] = [5000, 60_000 / 174];
    expect(tap(h0, h0 + noire, h0 + 2 * noire)).toEqual([]);
    expect(tap(h0 + 3 * noire)).toMatchObject([{ faire: 'regler', valeur: 174 }]);
    expect(tap(h0 + 60_000)).toEqual([]);
    // Sans heure, rien ; à toute allure, le plus vite que l'app sache faire.
    expect(app.recevoir(minilab.shiftPad(8))).toEqual([]);
    expect(tap(1, 2, 3, 4)).toMatchObject([{ valeur: 240 }]);
  });
});

describe('Deux décisions de l’utilisateur', () => {
  it('Aucun fût sur les pads du MiniLab, même en Batterie, MUTE tenu ou non', () => {
    for (const mode of ['compo', 'live'] as const) {
      const app = new PetiteApp(undefined, { mode, choisie: PLACE.batterie });
      const pads = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) =>
        (['A', 'B'] as const).flatMap((b) => [minilab.pad(b, n), minilab.leverPad(b, n)]),
      );
      const l = [...app.recevoir(...pads), ...app.recevoir(...tenant('MUTE')), ...app.recevoir(...pads)];
      expect(new Set(l.map((a) => a.faire))).toEqual(new Set(['tenir', 'lancer']));
    }
  });

  it('Aucune tranche de piste sur les faders du MiniLab, où qu’on soit', () => {
    for (const mode of ['compo', 'live'] as const) {
      for (const banque of ['volumes', 'macros'] as const) {
        const app = new PetiteApp(undefined, { mode, banque });
        const l = [1, 2, 3, 4].flatMap((n) => app.recevoir(minilab.fader(n, 127), minilab.fader(n, 0)));
        expect(new Set(l.map((a) => a.faire))).toEqual(new Set(['doser']));
      }
    }
  });
});
