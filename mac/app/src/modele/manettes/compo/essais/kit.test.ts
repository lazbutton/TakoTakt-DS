// Planche batterie/DrumsDuo, ligne par ligne : l'APC mini et le MiniLab 3 quand la piste choisie est un kit (S330).
import { describe, expect, it } from 'vitest';

import { BLANC_APC, niveau, SESSION } from '../../apc';
import { ecranMinilab } from '../../minilab';
import { surfaceDuMinilab, type Action } from '../index';
import { CITRON_APC, teinteDuFut } from '../teintes';
import { ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, avecShift, minilab, numeroDuPad, tenant, touche, toucherPad, toucherPlace } from './messages';

const geste: unknown = expect.any(Number);
const K = ou('batterie');
const tranche = TRANCHE.batterie;
const KIT = { choisie: PLACE.batterie };
const kit = (mode: 'compo' | 'live' = 'compo'): PetiteApp => new PetiteApp(undefined, { ...KIT, mode });
const REPRENDRE: Action[] = [
  { faire: 'envoyer', appareil: 'apc', octets: SESSION },
  { faire: 'rallumer', appareil: 'apc' },
];
const pad = (app: PetiteApp, rangee: number, colonne: number): readonly number[] =>
  app.lumiere('apc', `pad ${numeroDuPad(rangee, colonne)}`).slice(0, 3);
const allume = (app: PetiteApp, rangee: number, colonne: number, teinte: number, force: number): number[] => [
  0x90 + niveau(force, app.reglages.lumiere),
  numeroDuPad(rangee, colonne),
  teinte,
];

describe('DrumsDuo · l’APC', () => {
  it('1 · The pads: the eight lines. Le dernier touché est celui qu’on règle', () => {
    const app = kit();
    expect(app.recevoir(...toucherPad(5, 0))).toEqual([
      { faire: 'choisir_fut', ...K, fut: 5 },
      { faire: 'poser', ...K, pas: 0, rangee: 2, geste },
    ]);
    // Déjà choisi : on n'en reparle pas.
    expect(app.recevoir(...toucherPad(5, 2))).toMatchObject([{ faire: 'poser', pas: 2 }]);
    expect(pad(app, 5, 0)).toEqual(allume(app, 5, 0, teinteDuFut(5), 1));
  });

  it('1 · chacune à sa longueur, plus courte ou plus longue que le motif', () => {
    const app = kit();
    app.changer(PLACE.batterie, { grille: { longueur: 16, notes: [] } });
    for (let f = 0; f < 8; f++) app.changerFut(f, { longueur: 16 });
    app.changerFut(6, { longueur: 12 });
    app.montrer({ page: 1 });
    expect(app.recevoir(...toucherPad(6, 3))).toMatchObject([{ faire: 'choisir_fut' }, { faire: 'poser', pas: 11 }]);
    // Après sa fin, ses premiers pas se redisent, plus pâles : le pad mène à celui qu'il redit.
    expect(pad(app, 6, 4)[2]).toBe(0);
    expect(app.recevoir(...toucherPad(6, 4))).toMatchObject([{ faire: 'poser', pas: 0 }]);
    expect(pad(app, 6, 4)).toEqual(allume(app, 6, 4, teinteDuFut(6), 0.42));
    // Un fût de 32 contre un motif de 16 : ► mène à ses pages, sans doubler le motif.
    app.changerFut(0, { longueur: 32 });
    expect(app.recevoir(...avecShift('►'))).toEqual([{ faire: 'page', page: 2 }]);
    expect(app.recevoir(...toucherPad(0, 0))).toMatchObject([{ faire: 'choisir_fut' }, { faire: 'poser', pas: 16 }]);
  });

  it('2 · DRUM entre dans le kit et en sort ; depuis NOTE, il ramène d’abord aux pas', () => {
    const app = kit();
    expect([app.boutons('droite'), app.boutons('bas')]).toEqual([[6, 8], [5]]);
    expect(app.recevoir(...tenant('DRUM'))).toEqual([]);
    // Il clignote, et le bas montre le fût choisi : le Charley.
    expect([app.boutons('droite'), app.boutons('droite', 2), app.boutons('bas')]).toEqual([[8], [6], [3]]);
    app.recevoir(...tenant('NOTE'));
    expect([app.boutons('droite'), app.boutons('droite', 2)]).toEqual([[7, 8], [6]]);
    app.recevoir(...tenant('DRUM'));
    expect(app.boutons('droite', 2)).toEqual([6]);
    app.recevoir(...tenant('DRUM'));
    expect([app.boutons('droite'), app.boutons('droite', 2), app.boutons('bas')]).toEqual([[6, 8], [], [5]]);
  });

  it('2 · The bottom buttons become the eight drums: mute, solo', () => {
    const app = kit();
    app.recevoir(...tenant('DRUM'));
    expect(app.recevoir(...toucherPlace(5))).toEqual([{ faire: 'choisir_fut', ...K, fut: 4 }]);
    expect(app.recevoir(...tenant('MUTE', ...toucherPlace(5)))).toEqual([
      { faire: 'couper_fut', ...K, fut: 4, coupe: true, geste },
    ]);
    expect(app.recevoir(...tenant('SOLO', ...toucherPlace(2)))).toEqual([
      { faire: 'isoler_fut', ...K, fut: 1, seul: true, geste },
    ]);
    app.recevoir(apc.tenir('MUTE'));
    expect(app.boutons('bas')).toEqual([5]);
    app.recevoir(apc.lacher('MUTE'), apc.tenir('SOLO'));
    expect(app.boutons('bas')).toEqual([2]);
    app.recevoir(apc.lacher('SOLO'));
    // CLIP STOP vide un fût ; un fût vide n'a rien à rendre, et sa piste ne s'en va jamais.
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPlace(1)))).toMatchObject([{ faire: 'vider_fut', fut: 0 }]);
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPlace(1)))).toEqual([]);
  });

  it('2 · hors du kit, toucher sa piste met les molettes à tout le kit', () => {
    expect(kit().recevoir(...toucherPlace(5))).toEqual([
      { faire: 'choisir', ...K },
      { faire: 'regler_le_kit', ...K },
    ]);
  });

  it('3 · The faders follow: one fader, one drum. The ninth: the kit', () => {
    const app = kit();
    const mene = (n: number): unknown => app.recevoir(apc.fader(n, 0), apc.fader(n, 127), apc.fader(n, 60)).at(-1);
    expect(mene(2)).toMatchObject({ adresse: { tranche: TRANCHE.basse, id: 'tranche.volume' } });
    app.recevoir(...tenant('DRUM'));
    expect(mene(2)).toMatchObject({ faire: 'regler', adresse: { tranche, rang: 1, id: 'fut_couleur.volume' } });
    expect(mene(9)).toMatchObject({ faire: 'regler', adresse: { tranche, rang: 0, id: 'tranche.volume' } });
    // Un fader qui tenait la piste ne fait pas sauter le fût : il se reprend au passage.
    const autre = kit();
    autre.recevoir(apc.fader(1, 0), apc.fader(1, 127), apc.fader(1, 20), ...tenant('DRUM'));
    expect(autre.recevoir(apc.fader(1, 22))).toEqual([]);
  });

  it('Play · NOTE: a row is a drum. Left half: soft to hard', () => {
    const app = kit();
    app.recevoir(...tenant('NOTE'));
    const forces = [0, 1, 2, 3].flatMap((c) => app.recevoir(...toucherPad(1, c)).filter((a) => a.faire === 'fut'));
    expect(forces).toEqual([40, 70, 100, 127].map((velocite) => ({ faire: 'fut', tranche, fut: 1, velocite })));
    expect(pad(app, 1, 3)).toEqual(allume(app, 1, 3, teinteDuFut(1), 1));
    expect(pad(app, 1, 7)[2]).toBe(CITRON_APC);
  });

  it('Play · right half, held: rolls, 1/16 to 1/64', () => {
    const app = kit();
    app.recevoir(...tenant('NOTE'));
    const roule = (pas: number): Action => ({ faire: 'rouler', tranche, fut: 2, pas });
    expect(app.recevoir(apc.pad(2, 4))).toEqual([roule(1)]);
    expect(pad(app, 2, 4)[2]).toBe(BLANC_APC);
    // Un second pad de la même rangée serre les coups ; levé, le premier reprend.
    expect(app.recevoir(apc.pad(2, 7), apc.leverPad(2, 7), apc.leverPad(2, 4))).toEqual([roule(4), roule(1), roule(0)]);
  });

  it('débrancher un appareil au milieu d’un roulement, d’un verrou ou de la bande ne laisse rien tenu', () => {
    const app = kit();
    app.recevoir(...tenant('NOTE'), apc.pad(2, 4), apc.pad(2, 6), apc.pad(0, 5), minilab.bande(127));
    app.debrancher('apc');
    const fin = new Map(app.lire().map((a) => (a.faire === 'rouler' ? [a.fut, a.pas] : [-1, -1])));
    expect([...fin]).toEqual([
      [2, 0],
      [0, 0],
    ]);
    app.debrancher('minilab');
    expect(app.lire()).toEqual([{ faire: 'energie', dose: 0 }]);
    app.brancher('apc');
    app.brancher('minilab');
    app.recevoir(apc.pad(0, 0));
    app.debrancher('apc');
    app.lire();
    expect(surfaceDuMinilab(app.etat, app.image).touches).toBe(false);
    expect(app.recevoir(minilab.molette(1, 10), minilab.molette(1, 30))).toMatchObject([{ faire: 'regler' }]);
  });

  it('Pick · Shift + NOTE: a row is a kit, a column a drum. One pad, one sound', () => {
    const app = kit();
    expect(app.recevoir(...avecShift('NOTE'))).toEqual(REPRENDRE);
    expect(pad(app, 4, 1)).toEqual(allume(app, 4, 1, teinteDuFut(1), 1));
    expect(app.recevoir(...toucherPad(3, 1))).toEqual([
      { faire: 'choisir_fut', ...K, fut: 1 },
      { faire: 'prendre_fut', ...K, fut: 1, kit: 3, geste },
    ]);
    expect(pad(app, 3, 1)).toEqual(allume(app, 3, 1, teinteDuFut(1), 1));
    expect(app.boutons('droite')).toEqual([7, 8]);
    // MUTE et une colonne : ce fût. NOTE seul revient jouer ; DRUM, aux pas.
    expect(app.recevoir(...tenant('MUTE', ...toucherPad(3, 1)))).toMatchObject([{ faire: 'couper_fut', fut: 1 }]);
    app.recevoir(...tenant('NOTE'));
    expect(app.recevoir(...toucherPad(1, 0))).toMatchObject([{ faire: 'fut', fut: 1 }]);
    app.recevoir(...tenant('DRUM'));
    expect(app.recevoir(...toucherPad(5, 0))).toMatchObject([{ faire: 'choisir_fut' }, { faire: 'poser' }]);
  });

  it('Live · Shift + DRUM ouvre et ferme les scènes par fût ; Shift + NOTE mène toujours en Compo', () => {
    const app = kit('live');
    expect(app.recevoir(...toucherPad(2, 1))).toMatchObject([{ faire: 'scene', scene: 2, place: 2 }]);
    expect(app.recevoir(...avecShift('DRUM'))).toEqual([{ faire: 'scenes_des_futs', ouvertes: true }, ...REPRENDRE]);
    expect(app.recevoir(...toucherPad(2, 1))).toEqual([
      { faire: 'scene_fut', scene: 2, ...K, fut: 1, joue: false, geste },
    ]);
    expect(pad(app, 2, 1)[2]).toBe(0);
    expect(pad(app, 2, 0)).toEqual(allume(app, 2, 0, teinteDuFut(0), 1));
    // En bas, sans rien tenir : couper un fût. À droite : les scènes, comme avant.
    expect(app.recevoir(...toucherPlace(7))).toMatchObject([{ faire: 'couper_fut', fut: 6, coupe: true }]);
    expect(app.boutons('bas')).toEqual([7]);
    expect(app.recevoir(...tenant('SOLO'))).toEqual([{ faire: 'lancer', scene: 1 }]);
    expect(app.recevoir(...avecShift('DRUM'))[0]).toEqual({ faire: 'scenes_des_futs', ouvertes: false });
    expect(app.recevoir(...avecShift('NOTE'))).toEqual([{ faire: 'aller', mode: 'compo' }, ...REPRENDRE]);
  });

  it('Live · les scènes par fût ouvertes à l’écran se montrent aussi devant une autre piste, et se ferment d’ici', () => {
    const app = new PetiteApp(undefined, { mode: 'live' });
    expect(app.recevoir(...avecShift('DRUM'))[0]).toEqual({ faire: 'aller', mode: 'compo' });
    app.montrer({ mode: 'live' });
    app.scenesOuvertes = true;
    expect(app.recevoir(...toucherPad(1, 3), ...toucherPlace(1))).toMatchObject([
      { faire: 'scene_fut', scene: 1, ...K, fut: 3, joue: false },
      { faire: 'couper_fut', ...K, fut: 0, coupe: true },
    ]);
    expect(app.recevoir(...avecShift('DRUM'))[0]).toEqual({ faire: 'scenes_des_futs', ouvertes: false });
  });

  it('un second kit, dont les scènes ne disent rien : Shift + DRUM mène en Compo, comme avant', () => {
    const app = kit('live');
    app.kit = { ...app.kit, enScenes: false };
    expect(app.recevoir(...toucherPad(2, 1))).toMatchObject([{ faire: 'scene' }]);
    expect(app.recevoir(...avecShift('DRUM'))).toEqual([{ faire: 'aller', mode: 'compo' }, ...REPRENDRE]);
  });
});

describe('DrumsDuo · le MiniLab', () => {
  it('4 · The eight knobs: this drum, from Tune to Space. Track 5: the whole kit', () => {
    const app = kit();
    const tourner = (n: number): unknown => app.recevoir(minilab.molette(n, 40), minilab.molette(n, 60)).at(-1);
    const huit = ['accord', 'couleur', 'saturation', 'bruit', 'claque', 'declin', 'largeur', 'espace'];
    huit.forEach((nom, k) =>
      expect(tourner(k + 1)).toMatchObject({ faire: 'regler', adresse: { tranche, rang: 2, id: `fut_huit.${nom}` } }),
    );
    app.recevoir(...toucherPlace(5));
    expect(tourner(6)).toMatchObject({ faire: 'regler', adresse: { tranche, rang: 5, id: 'macro.valeur' } });
    // Un pad ramène au fût.
    app.recevoir(...toucherPad(0, 1));
    expect(tourner(1)).toMatchObject({ faire: 'regler', adresse: { rang: 0, id: 'fut_huit.accord' } });
  });

  it('5 · The main knob: its next sound. Press: keep it. Son écran dit le fût et son son', () => {
    const app = kit();
    expect(app.lumiere('minilab', 'ecran')).toEqual(ecranMinilab('Hat', 'Wire'));
    expect(app.recevoir(minilab.centrale(1), minilab.centrale(-1), ...minilab.appuyer())).toEqual([
      { faire: 'son_fut', ...K, fut: 2, sens: 1 },
      { faire: 'son_fut', ...K, fut: 2, sens: -1 },
      { faire: 'garder_fut', ...K, fut: 2 },
    ]);
    // Au kit : le kit suivant.
    app.recevoir(...toucherPlace(5));
    const p = app.image.places[4];
    expect(app.lumiere('minilab', 'ecran')).toEqual(ecranMinilab(p?.nom ?? '', p?.son ?? ''));
    expect(app.recevoir(minilab.centrale(1), ...minilab.appuyer())).toEqual([
      { faire: 'son', ...K, sens: 1 },
      { faire: 'garder_son', ...K },
    ]);
  });

  it('6 · The Mod strip: Energy. Middle: as written', () => {
    const app = kit();
    const doses = [0, 127, 64, 60, 68, 90].flatMap((v) => app.recevoir(minilab.bande(v)));
    expect(doses).toMatchObject([{ dose: -1 }, { dose: 1 }, { dose: 0 }, { faire: 'energie' }]);
    expect(doses).toHaveLength(4);
    // Ailleurs qu'à un kit, elle est à la piste : l'app ne la demande pas, et n'en fait rien.
    expect(surfaceDuMinilab(app.etat, app.image)).toEqual({ bande: true, touches: false });
    app.recevoir(...toucherPlace(PLACE.melodie));
    expect(app.recevoir(minilab.bande(127))).toEqual([]);
    expect(surfaceDuMinilab(app.etat, app.image)).toEqual({ bande: false, touches: false });
  });

  it('7 · The keys: the drums, or the note of a held hit', () => {
    const app = kit();
    // Une touche joue son fût par le moteur : les rôles n'écrivent rien.
    expect(app.recevoir(touche(tranche, 1, 90))).toEqual([]);
    app.changerFut(5, { racine: 57 });
    const l = app.recevoir(apc.pad(5, 0));
    expect(surfaceDuMinilab(app.etat, app.image).touches).toBe(true);
    const note = app.recevoir(minilab.touche(64), minilab.touche(64, 0));
    expect(note).toEqual([{ faire: 'verrouiller', ...K, rang: 5 * 64, cible: 'fut_huit.accord@5', valeur: 7, geste }]);
    // Une seule annulation avec la frappe posée, et le lever ne la retire pas.
    expect(note[0]).toMatchObject({ geste: l.flatMap((a) => ('geste' in a ? [a.geste] : [])).at(-1) });
    expect(app.recevoir(minilab.touche(108), apc.leverPad(5, 0))).toMatchObject([{ valeur: 24 }]);
    expect(app.recevoir(minilab.touche(64))).toEqual([]);
  });
});

describe('DrumsDuo · les deux mains', () => {
  it('Only this hit: a pad + a knob. Les autres gardent les leurs', () => {
    const app = kit();
    app.recevoir(minilab.molette(6, 10), apc.pad(1, 4));
    expect(app.recevoir(minilab.molette(6, 40), apc.leverPad(1, 4))).toMatchObject([
      { faire: 'verrouiller', ...K, rang: 64 + 4, cible: 'fut_huit.declin@1' },
    ]);
    // SELECT : deux frappes de deux fûts, chacune son verrou.
    app.recevoir(apc.tenir('SELECT'), ...toucherPad(0, 0), ...toucherPad(1, 4));
    expect(app.recevoir(minilab.molette(6, 60)).map((a) => 'cible' in a && a.cible)).toEqual([
      'fut_huit.declin',
      'fut_huit.declin@1',
    ]);
  });

  it('Mute its drum: MUTE + a pad. Any pad of its line, as today', () => {
    expect(kit().recevoir(...tenant('MUTE', ...toucherPad(4, 6)))).toEqual([
      { faire: 'couper_fut', ...K, fut: 4, coupe: true, geste },
    ]);
  });

  it('Nothing else moves: pads A, pads B, 4 faders', () => {
    const app = kit();
    const l = [
      ...app.recevoir(minilab.pad('A', 1), minilab.leverPad('A', 1), minilab.pad('B', 2)),
      ...app.recevoir(minilab.fader(1, 127), minilab.fader(1, 0)),
    ];
    expect(new Set(l.map((a) => a.faire))).toEqual(new Set(['tenir', 'lancer', 'doser']));
  });

  it('rien ne change pour une piste qui n’est pas un kit, même après être entré dans le kit', () => {
    const app = kit();
    app.recevoir(...tenant('DRUM'), ...avecShift('NOTE'));
    app.montrer({ choisie: PLACE.melodie });
    const neuve = new PetiteApp();
    neuve.recevoir(...avecShift('NOTE'));
    expect(app.lumieres('apc')).toEqual(neuve.lumieres('apc'));
    expect(app.lumieres('minilab')).toEqual(neuve.lumieres('minilab'));
    expect(app.recevoir(...toucherPlace(2))).toEqual([{ faire: 'choisir', ...ou('basse') }]);
  });
});
