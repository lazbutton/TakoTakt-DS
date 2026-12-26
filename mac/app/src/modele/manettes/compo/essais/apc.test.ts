// Planche compo/CompoApc, ligne par ligne : chaque bouton de l'APC mini en Compo, et les gestes.
import { describe, expect, it } from 'vitest';

import { BLANC_APC, SESSION } from '../../apc';
import type { Action } from '../index';
import { teinteApc } from '../teintes';
import { ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import {
  apc,
  avecShift,
  minilab,
  numeroDuPad,
  tenant,
  touche,
  toucherPad,
  toucherPlace,
  type Imprime,
} from './messages';
import { comparer, padsDe, type Attendu } from './pads';

const geste: unknown = expect.any(Number);
const BATTERIE = { choisie: PLACE.batterie };
const REPRENDRE: Action[] = [
  { faire: 'envoyer', appareil: 'apc', octets: SESSION },
  { faire: 'rallumer', appareil: 'apc' },
];
const gestes = (l: readonly Action[]): number[] => l.map((a) => ('geste' in a ? a.geste : -1));

describe('CompoApc · chaque bouton', () => {
  it('telle que la planche la dessine : la Batterie, DRUM et STOP ALL, la cinquième place', () => {
    const app = new PetiteApp(undefined, BATTERIE);
    comparer(app, padsDe(PLACE.batterie, 0, app));
    expect(app.boutons('droite')).toEqual([6, 8]);
    expect(app.boutons('bas')).toEqual([5]);
  });

  it('à droite, sans Shift : Effacer, Seule, Couper, Garder ●, Choisir, Pas, Notes, Lire, arrêter', () => {
    const seul = (nom: Imprime): readonly Action[] => new PetiteApp().recevoir(...tenant(nom));
    expect(seul('CLIP STOP')).toEqual([{ faire: 'annuler' }]);
    // Seuls, ces quatre-là n'ont rien à faire : ils attendent une piste ou un pad.
    for (const nom of ['SOLO', 'MUTE', 'SELECT'] as const) expect(seul(nom)).toEqual([]);
    expect(seul('REC ARM')).toEqual([{ faire: 'garder' }]);
    expect([...seul('DRUM'), ...seul('NOTE')]).toEqual([]);
    expect(seul('STOP ALL')).toEqual([{ faire: 'arreter' }]);
  });

  it('une page d’après la fin du motif : ◄ recule dans le motif, il ne le double jamais', () => {
    const app = new PetiteApp(undefined, { page: 5 });
    app.changer(PLACE.melodie, { grille: { longueur: 16 } });
    expect(app.recevoir(...avecShift('◄'))).toEqual([{ faire: 'page', page: 0 }]);
  });

  it('en bas, avec Shift : Volumes, Panos, Envois, Macros, Oct. +, Oct. −, Page −, Page +', () => {
    const l = (['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'] as const).map(
      (nom) => new PetiteApp(undefined, { page: 3 }).recevoir(...avecShift(nom))[0],
    );
    expect(l).toEqual([
      { faire: 'banque', banque: 'volumes' },
      { faire: 'banque', banque: 'panos' },
      { faire: 'banque', banque: 'echo' },
      { faire: 'banque', banque: 'macros' },
      { faire: 'octave', ...ou('melodie'), sens: 1 },
      { faire: 'octave', ...ou('melodie'), sens: -1 },
      { faire: 'page', page: 2 },
      { faire: 'page', page: 4 },
    ]);
  });

  it('à droite, avec Shift : ce qui n’a pas d’autre rôle fait pareil, et l’appareil rend les pads', () => {
    const shift = (nom: Imprime): readonly Action[] => new PetiteApp().recevoir(...avecShift(nom));
    expect(shift('REC ARM')).toEqual([{ faire: 'garder' }]);
    expect(shift('STOP ALL')).toEqual([{ faire: 'arreter' }]);
    // Shift + DRUM et Shift + NOTE font changer l'appareil de mode, tout seul.
    expect([shift('DRUM'), shift('NOTE')]).toEqual([REPRENDRE, REPRENDRE]);
  });

  it('Shift tenu, les boutons du bas disent ce que règlent les faders', () => {
    const app = new PetiteApp();
    const banques = (['VOLUME', 'PAN', 'SEND', 'SEND', 'DEVICE'] as const).map((nom) => {
      app.recevoir(...avecShift(nom), apc.shift());
      const l = app.boutons('bas');
      app.recevoir(apc.shift(false));
      return l;
    });
    expect(banques).toEqual([[1], [2], [3], [3], [4]]);
    expect(app.boutons('bas')).toEqual([4]);
  });
});

describe('CompoApc · deux vues pour les pads', () => {
  it('Pas · DRUM. Huit pas, les huit rangées de la piste.', () => {
    const app = new PetiteApp();
    for (const [nom, place] of Object.entries(PLACE)) {
      app.recevoir(...toucherPlace(place));
      for (let page = 0; page < 8; page++) {
        app.montrer({ page });
        comparer(app, padsDe(place, page, app), `${nom}, page ${page + 1},`);
      }
    }
  });

  it('Notes · NOTE. Sans clavier : la gamme, une octave par rangée.', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...tenant('NOTE'));
    expect(app.boutons('droite')).toEqual([7, 8]);
    const violet = teinteApc('violet');
    const l = app.recevoir(apc.pad(4, 2), apc.pad(4, 6));
    comparer(
      app,
      Array.from({ length: 8 }, (_, r) =>
        Array.from({ length: 8 }, (_, c): Attendu => {
          if (r === 4 && (c === 2 || c === 6)) return [BLANC_APC, 1];
          return [violet, c === 0 || c === 7 ? 1 : 0.38];
        }),
      ),
    );
    // B majeur : la troisième note est D#, la septième A#.
    expect(l.map((a) => (a.faire === 'note' ? a.note % 12 : -1))).toEqual([3, 10]);
    expect(l).toMatchObject([
      { tranche: TRANCHE.melodie, velocite: 100 },
      { tranche: TRANCHE.melodie, velocite: 100 },
    ]);
    expect(app.recevoir(apc.leverPad(4, 2), apc.leverPad(4, 6))).toEqual(l.map((a) => ({ ...a, velocite: 0 })));
  });

  it('Notes : tous les pads sont dans la gamme ; la batterie a une rangée par fût', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...tenant('NOTE'));
    const l = Array.from({ length: 64 }, (_, k) => app.recevoir(...toucherPad(Math.floor(k / 8), k % 8))).flat();
    expect(l).toHaveLength(128);
    const deSi = [11, 1, 3, 4, 6, 8, 10];
    for (const a of l) if (a.faire === 'note') expect(deSi).toContain(a.note % 12);
    app.recevoir(...toucherPlace(PLACE.batterie));
    expect(app.recevoir(...toucherPad(0, 5))).toEqual([
      { faire: 'choisir_fut', ...ou('batterie'), fut: 0 },
      { faire: 'rouler', tranche: TRANCHE.batterie, fut: 0, pas: 2 },
      { faire: 'rouler', tranche: TRANCHE.batterie, fut: 0, pas: 0 },
    ]);
  });

  it('Notes : la même note sur deux pads ne se tait qu’au dernier doigt', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...tenant('NOTE'), apc.pad(4, 7), apc.pad(3, 0));
    expect(app.recevoir(apc.leverPad(4, 7))).toEqual([]);
    expect(app.recevoir(apc.leverPad(3, 0))).toMatchObject([{ faire: 'note', velocite: 0 }]);
  });

  it('Notes : on change de piste un pad tenu, sa note se tait sur la piste où elle joue', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...tenant('NOTE'), apc.pad(4, 0), ...toucherPlace(PLACE.basse));
    expect(app.recevoir(apc.leverPad(4, 0))).toMatchObject([{ faire: 'note', tranche: TRANCHE.melodie, velocite: 0 }]);
  });
});

describe('CompoApc · les pistes', () => {
  it('La choisir. La grille, le son, le clavier suivent.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...toucherPlace(6))).toEqual([{ faire: 'choisir', ...ou('acide') }]);
    comparer(app, padsDe(PLACE.acide, 0, app));
  });

  it('Une piste de plus. Sa sorte et son son : à la molette.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...toucherPlace(8))).toEqual([{ faire: 'demander', place: 8 }]);
    // Une autre place libre : c'est elle qu'on demande. La même, encore : on y renonce.
    expect(app.recevoir(...toucherPlace(7), ...toucherPlace(7))).toEqual([
      { faire: 'demander', place: 7 },
      { faire: 'demander', place: null },
    ]);
    // Une piste : on renonce, et on la choisit.
    app.recevoir(...toucherPlace(8));
    expect(app.recevoir(...toucherPlace(2))).toEqual([
      { faire: 'demander', place: null },
      { faire: 'choisir', ...ou('basse') },
    ]);
  });

  it('Couper, rendre. MUTE tenu : plusieurs d’un coup.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.tenir('MUTE'), apc.place(1), apc.place(2), apc.leverPlace(1), apc.leverPlace(2));
    expect(app.boutons('droite')).toContain(3);
    // Tenu, un bouton du bas est le M de sa place : allumé quand elle est coupée.
    expect(app.boutons('bas')).toEqual([1, 2]);
    app.recevoir(apc.lacher('MUTE'));
    expect(app.boutons('bas')).toEqual([PLACE.melodie]);
    const l = app.recevoir(...tenant('MUTE', ...toucherPlace(1), ...toucherPlace(2)));
    expect(l).toMatchObject([
      { faire: 'couper', place: 1, coupee: false },
      { faire: 'couper', place: 2, coupee: false },
    ]);
    // Chacune s'annule seule.
    expect(new Set(gestes(l)).size).toBe(2);
    expect(app.recevoir(...tenant('MUTE', ...toucherPlace(7)))).toEqual([]);
  });

  it('Écouter seule', () => {
    const app = new PetiteApp();
    expect(app.recevoir(apc.tenir('SOLO'), ...toucherPlace(2), ...toucherPlace(5))).toEqual([
      { faire: 'isoler', ...ou('basse'), seule: true, geste },
      { faire: 'isoler', ...ou('batterie'), seule: true, geste },
    ]);
    expect(app.boutons('bas')).toEqual([2, 5]);
    expect(app.recevoir(...toucherPlace(2), apc.lacher('SOLO'))).toMatchObject([
      { faire: 'isoler', place: 2, seule: false },
    ]);
  });

  it('Couper d’un seul doigt. Jusqu’à SELECT. Pareil avec SOLO.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...avecShift('MUTE'))).toEqual([]);
    expect(app.boutons('droite', 2)).toEqual([3]);
    expect(app.recevoir(...toucherPlace(1))).toMatchObject([{ faire: 'couper', place: 1, coupee: true }]);
    expect(app.recevoir(...toucherPlace(3))).toMatchObject([{ faire: 'couper', place: 3, coupee: true }]);
    // SOLO tenu l'emporte, le temps qu'on le tient ; et les pads écrivent toujours.
    expect(app.recevoir(...tenant('SOLO', ...toucherPlace(2)))).toMatchObject([{ faire: 'isoler', place: 2 }]);
    expect(app.recevoir(...toucherPlace(1))).toMatchObject([{ faire: 'couper', place: 1, coupee: false }]);
    expect(app.recevoir(...toucherPad(0, 4))).toMatchObject([{ faire: 'poser' }]);
    expect(app.recevoir(...tenant('SELECT'))).toEqual([]);
    expect(app.recevoir(...toucherPlace(1))).toMatchObject([{ faire: 'choisir', place: 1 }]);

    app.recevoir(...avecShift('SOLO'));
    expect(app.boutons('droite', 2)).toEqual([2]);
    expect(app.recevoir(...toucherPlace(4))).toMatchObject([{ faire: 'isoler', place: 4, seule: true }]);
  });

  it('Vider son motif. Déjà vide : retirer la piste.', () => {
    const app = new PetiteApp();
    app.recevoir(apc.tenir('CLIP STOP'));
    // Allumées : elles ont un motif.
    expect(app.boutons('bas')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(app.recevoir(...toucherPlace(6))).toEqual([{ faire: 'vider', ...ou('acide'), geste }]);
    // Elle clignote : l'appui suivant la retirerait.
    expect(app.boutons('bas', 2)).toEqual([6]);
    expect(app.recevoir(...toucherPlace(6))).toEqual([{ faire: 'retirer_piste', ...ou('acide'), geste }]);
    expect(app.recevoir(...toucherPlace(6))).toEqual([]);
    // Le bouton a servi : le lâcher n'annule rien.
    expect(app.recevoir(apc.lacher('CLIP STOP'))).toEqual([]);
  });
});

describe('CompoApc · les faders', () => {
  const adresse = (app: PetiteApp, n: number): unknown => {
    const a = app.recevoir(apc.fader(n, 127), apc.fader(n, 0), apc.fader(n, 64)).at(-1);
    return a?.faire === 'regler' ? a.adresse : null;
  };

  it('Volumes, panos', () => {
    const app = new PetiteApp();
    app.recevoir(...avecShift('PAN'));
    expect(adresse(app, 6)).toEqual({ tranche: TRANCHE.acide, rang: 0, id: 'tranche.pano' });
    app.recevoir(...avecShift('VOLUME'));
    expect(adresse(app, 6)).toEqual({ tranche: TRANCHE.acide, rang: 0, id: 'tranche.volume' });
  });

  it('Envois, ou les huit macros. Un fader se reprend au passage.', () => {
    const app = new PetiteApp();
    app.recevoir(...avecShift('SEND'));
    expect(adresse(app, 1)).toEqual({ tranche: 0, rang: 0, id: 'tranche.envoi_echo' });
    app.recevoir(...avecShift('SEND'));
    expect(adresse(app, 1)).toEqual({ tranche: 0, rang: 0, id: 'tranche.envoi_reverbe' });
    app.recevoir(...avecShift('SEND'));
    expect(app.image.banque).toBe('echo');
    app.recevoir(...avecShift('DEVICE'));
    for (let n = 1; n <= 8; n++) {
      expect(adresse(app, n)).toEqual({ tranche: TRANCHE.melodie, rang: n - 1, id: 'macro.valeur' });
    }
    // Le neuvième reste le général, quoi que règlent les autres.
    expect(adresse(app, 9)).toEqual({ tranche: 7, rang: 0, id: 'tranche.volume' });
  });

  it('Un fader se reprend au passage : rien ne saute, ni d’une banque à l’autre, ni quand une piste change de place', () => {
    const app = new PetiteApp(undefined, { banque: 'macros' });
    // La macro 1 est à 62 %.
    expect(app.recevoir(apc.fader(1, 10), apc.fader(1, 60))).toEqual([]);
    expect(app.recevoir(apc.fader(1, 90), apc.fader(1, 91))).toHaveLength(2);
    // La Basse a la sienne à 34 % : le fader, resté en haut, attend.
    app.recevoir(...toucherPlace(PLACE.basse));
    expect(app.recevoir(apc.fader(1, 92))).toEqual([]);
    expect(app.recevoir(apc.fader(1, 40))).toMatchObject([{ adresse: { tranche: TRANCHE.basse } }]);
    // Deux places échangées : le fader 1 mène maintenant une autre piste.
    app.recevoir(...avecShift('VOLUME'), apc.fader(1, 127), apc.fader(1, 0));
    const [un, deux, ...suite] = app.pistes;
    app.pistes = [deux ?? null, un ?? null, ...suite];
    expect(app.recevoir(apc.fader(1, 3))).toEqual([]);
    expect(app.recevoir(apc.fader(1, 127))).toMatchObject([{ adresse: { tranche: TRANCHE.basse } }]);
  });

  it('Un fader d’une place libre ne règle rien, mais on sait où il est quand une piste y vient', () => {
    const app = new PetiteApp();
    expect(app.recevoir(apc.fader(7, 127))).toEqual([]);
    app.pistes = app.pistes.map((p, k) => (k === 6 ? (app.pistes[1] ?? null) : p));
    expect(app.recevoir(apc.fader(7, 0))).toMatchObject([{ faire: 'regler', adresse: { id: 'tranche.volume' } }]);
  });
});

describe('CompoApc · écrire', () => {
  it('Poser, retirer un pas', () => {
    const app = new PetiteApp(undefined, BATTERIE);
    // Le Tom (sixième rangée), pas 1 : on le pose, il reste ; on le reprend et on le lâche, il s'en va.
    expect(app.recevoir(...toucherPad(5, 0))).toMatchObject([
      { faire: 'choisir_fut', fut: 5 },
      { faire: 'poser', pas: 0, rangee: 2 },
    ]);
    expect(app.recevoir(...toucherPad(5, 0))).toMatchObject([{ faire: 'retirer', pas: 0, rangee: 2 }]);
  });

  it('Retirer un pas : toucher la tenue d’une note, c’est toucher la note ; hors des rangées et du motif, rien', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...toucherPad(3, 1))).toMatchObject([{ faire: 'retirer', pas: 0, rangee: 4 }]);
    app.recevoir(...toucherPlace(PLACE.basse));
    expect(app.recevoir(...toucherPad(0, 1), ...toucherPad(1, 1))).toEqual([]);
    expect(app.recevoir(...toucherPad(2, 1))).toMatchObject([{ faire: 'poser', pas: 1, rangee: 5 }]);
    app.changer(PLACE.basse, { grille: { longueur: 4 } });
    expect(app.recevoir(...toucherPad(2, 4))).toEqual([]);
  });

  it('Poser un pas : deux doigts sur deux voix du même accord le posent sans le retirer', () => {
    const app = new PetiteApp(undefined, { choisie: PLACE.accords });
    app.recevoir(apc.pad(6, 4));
    // L'accord entier est là : l'app en a posé les quatre voix.
    app.changer(PLACE.accords, {
      grille: { notes: [0, 1, 2, 3].map((rangee) => ({ pas: 4, rangee, duree: 1, force: 1 })) },
    });
    expect(app.recevoir(apc.pad(2, 4), apc.leverPad(2, 4), apc.leverPad(6, 4))).toEqual([]);
  });

  it('Retirer un pas : si la page a changé sous le doigt, le lever ne retire rien', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 0));
    app.montrer({ page: 1 });
    expect(app.recevoir(apc.leverPad(3, 0))).toEqual([]);
  });

  it('Sa note, et sa force', () => {
    const app = new PetiteApp();
    // Un pas vide : le doigt le pose, la touche lui donne sa note, dans la même annulation.
    const l = app.recevoir(apc.pad(0, 4), touche(TRANCHE.melodie, 66, 101), apc.leverPad(0, 4));
    expect(l).toMatchObject([
      { faire: 'poser', pas: 4, rangee: 7 },
      { faire: 'poser_note', pas: 4, note: 66, velocite: 101 },
    ]);
    expect(new Set(gestes(l)).size).toBe(1);
    // Deux pas tenus : les deux la prennent, et s'annulent ensemble.
    app.recevoir(apc.pad(3, 0), apc.pad(5, 3));
    const deux = app.recevoir(touche(TRANCHE.melodie, 71, 80));
    expect(deux.map((a) => ('pas' in a ? a.pas : -1))).toEqual([0, 3]);
    expect(new Set(gestes(deux)).size).toBe(1);
  });

  it('Un verrou. Ne vaut que pour ce pas.', () => {
    const app = new PetiteApp(undefined, BATTERIE);
    app.recevoir(minilab.molette(1, 10), apc.pad(1, 4)); // la Caisse, pas 5
    expect(app.recevoir(minilab.molette(1, 20))).toMatchObject([
      { faire: 'verrouiller', ...ou('batterie'), rang: 64 + 4, cible: 'fut_huit.accord@1' },
    ]);
    // Le pas lâché, la molette rend la main au fût.
    expect(app.recevoir(apc.leverPad(1, 4), minilab.molette(1, 30))).toMatchObject([
      { faire: 'regler', adresse: { tranche: TRANCHE.batterie, rang: 1, id: 'fut_huit.accord' } },
    ]);
    // Trois voix du même accord : un seul verrou.
    app.recevoir(...toucherPlace(PLACE.accords), apc.pad(0, 0), apc.pad(1, 0), apc.pad(4, 0));
    expect(app.recevoir(minilab.molette(1, 40))).toHaveLength(1);
  });

  it('Choisir plusieurs pas. Pour les régler ensemble.', () => {
    const app = new PetiteApp();
    const l = app.recevoir(apc.tenir('SELECT'), ...toucherPad(3, 0), ...toucherPad(5, 3), ...toucherPad(3, 7));
    // Rien ne se pose, rien ne se retire ; la tenue du pas 7 est le pas 7.
    expect(l.map((a) => (a.faire === 'choisir_pas' ? a.pas.map((c) => c.pas) : null))).toEqual([
      [0],
      [0, 3],
      [0, 3, 6],
    ]);
    for (const [r, c] of [
      [3, 0],
      [5, 3],
      [3, 6],
    ] as const) {
      expect(app.lumiere('apc', `pad ${numeroDuPad(r, c)}`)[2]).toBe(BLANC_APC);
    }
    // SELECT encore tenu, la molette et la touche les règlent tous, d'une seule annulation chacune.
    app.recevoir(minilab.molette(1, 20));
    const verrous = app.recevoir(minilab.molette(1, 40), minilab.molette(1, 60));
    expect(verrous.map((a) => (a.faire === 'verrouiller' ? a.rang : -1))).toEqual([0, 3, 6, 0, 3, 6]);
    expect(new Set(gestes(verrous)).size).toBe(1);
    const notes = app.recevoir(touche(TRANCHE.melodie, 66, 90));
    expect(notes.map((a) => (a.faire === 'poser_note' ? a.pas : -1))).toEqual([0, 3, 6]);
    expect(new Set(gestes(notes)).size).toBe(1);
    // Un pas déjà choisi sort du choix.
    expect(app.recevoir(...toucherPad(5, 3))).toMatchObject([{ pas: [{ pas: 0 }, { pas: 6 }] }]);
    // Lâché, ils restent choisis à l'écran ; la molette, elle, est de nouveau à la macro.
    expect(app.recevoir(apc.lacher('SELECT'))).toEqual([]);
    expect(app.boutons('droite')).toContain(5);
    expect(app.recevoir(minilab.molette(1, 70))).toMatchObject([{ faire: 'regler' }]);
  });

  it('Choisir plusieurs pas : un autre SELECT commence un autre choix ; seul, il les oublie', () => {
    const app = new PetiteApp();
    app.recevoir(...tenant('SELECT', ...toucherPad(3, 0), ...toucherPad(5, 3)));
    expect(app.recevoir(...tenant('SELECT', ...toucherPad(3, 6)))).toMatchObject([{ pas: [{ pas: 6 }] }]);
    expect(app.recevoir(...tenant('SELECT'))).toEqual([{ faire: 'choisir_pas', ...ou('melodie'), pas: [] }]);
    expect(app.recevoir(...tenant('SELECT'))).toEqual([]);
    // Un pad vide ne choisit rien, et ne pose rien.
    expect(app.recevoir(...tenant('SELECT', ...toucherPad(0, 0)))).toEqual([]);
  });

  it('La page de huit pas. Au bout du motif : le doubler.', () => {
    const app = new PetiteApp();
    const page = (nom: '◄' | '►'): readonly Action[] => app.recevoir(...avecShift(nom));
    expect(page('◄')).toEqual([]);
    expect(page('►')).toEqual([{ faire: 'page', page: 1 }]);
    // Deux pages, on est à la seconde : le motif se double, et l'on voit la copie.
    app.changer(PLACE.melodie, { grille: { longueur: 16 } });
    expect(page('►')).toEqual([
      { faire: 'doubler', ...ou('melodie'), geste },
      { faire: 'page', page: 2 },
    ]);
    expect(app.image.grille?.longueur).toBe(32);
    expect(page('►')).toEqual([{ faire: 'page', page: 3 }]);
    expect(page('►')).toMatchObject([{ faire: 'doubler' }, { faire: 'page', page: 4 }]);
    // Soixante-quatre pas : il n'y a plus la place. Un motif de quatre se double sans changer de page.
    app.montrer({ page: 7 });
    expect(page('►')).toEqual([]);
    app.changer(PLACE.melodie, { grille: { longueur: 4 } });
    app.montrer({ page: 0 });
    expect(page('►')).toMatchObject([{ faire: 'doubler' }]);
  });

  it('Changer d’octave', () => {
    const app = new PetiteApp(['apc']);
    expect(app.recevoir(...avecShift('▲'))).toEqual([{ faire: 'octave', ...ou('melodie'), sens: 1 }]);
    // En vue Notes, c'est le clavier des pads qui monte, d'une octave au plus.
    app.recevoir(...tenant('NOTE'));
    const note = (): number => {
      const [a] = app.recevoir(...toucherPad(4, 0));
      return a?.faire === 'note' ? a.note : NaN;
    };
    const depart = note();
    const suite = (['▲', '▲', '▼', '▼', '▼'] as const).map((f) => (app.recevoir(...avecShift(f)), note() - depart));
    expect(suite).toEqual([12, 12, 0, -12, -12]);
  });

  it('Couper un fût. Un pad de sa rangée.', () => {
    const app = new PetiteApp(undefined, BATTERIE);
    const kick = numeroDuPad(0, 0);
    const avant = app.lumiere('apc', `pad ${kick}`);
    expect(app.recevoir(...tenant('MUTE', ...toucherPad(0, 3)))).toEqual([
      { faire: 'couper_fut', ...ou('batterie'), fut: 0, coupe: true, geste },
    ]);
    // Sa rangée faiblit, dans sa teinte.
    const apres = app.lumiere('apc', `pad ${kick}`);
    expect(apres[2]).toBe(avant[2]);
    expect(apres[0]).toBeLessThan(avant[0] ?? 0);
    expect(app.recevoir(...tenant('MUTE', ...toucherPad(0, 0), ...toucherPad(7, 7)))).toMatchObject([
      { faire: 'couper_fut', fut: 0, coupe: false },
      { faire: 'couper_fut', fut: 7, coupe: true },
    ]);
    // En vue Notes, une rangée par fût.
    app.recevoir(...tenant('NOTE'));
    expect(app.recevoir(...tenant('MUTE', ...toucherPad(0, 4)))).toMatchObject([{ faire: 'couper_fut', fut: 0 }]);
    // Ailleurs qu'à la batterie, MUTE et un pad ne font rien, et rien ne se pose ; SOLO non plus.
    app.recevoir(...tenant('DRUM'), ...toucherPlace(PLACE.melodie));
    expect(app.recevoir(...tenant('MUTE', ...toucherPad(0, 4)), ...tenant('SOLO', ...toucherPad(0, 4)))).toEqual([]);
  });

  it('CLIP STOP et un pad : retirer la note et ses verrous', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPad(3, 1), ...toucherPad(5, 3)))).toMatchObject([
      { faire: 'retirer', pas: 0, rangee: 4 },
      { faire: 'retirer', pas: 3, rangee: 2 },
    ]);
    // Un pas vide n'a rien à rendre, et le bouton a servi : le lâcher n'annule rien.
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPad(0, 0)))).toEqual([]);
    // Un pas qui ne joue plus peut garder des verrous.
    app.changer(PLACE.melodie, { grille: { verrous: { 0: { 'macro.valeur': 12 } } } });
    expect(app.recevoir(...tenant('CLIP STOP', ...toucherPad(3, 0)))).toMatchObject([{ faire: 'retirer', pas: 0 }]);
  });

  it('Les pads : pas, ou notes. Les deux vues, à gauche.', () => {
    const app = new PetiteApp();
    app.recevoir(...tenant('NOTE'));
    expect(app.recevoir(apc.pad(4, 0))).toMatchObject([{ faire: 'note' }]);
    app.recevoir(apc.leverPad(4, 0), ...tenant('DRUM'));
    expect(app.recevoir(apc.pad(4, 0))).toMatchObject([{ faire: 'poser' }]);
  });
});

describe('CompoApc · tout de suite', () => {
  it('Annuler. Avec Shift : refaire.', () => {
    const app = new PetiteApp();
    // À l'appui, on ne sait pas encore s'il va servir : il annule quand on le lâche.
    expect(app.recevoir(apc.tenir('CLIP STOP'))).toEqual([]);
    expect(app.recevoir(apc.lacher('CLIP STOP'))).toEqual([{ faire: 'annuler' }]);
    expect(app.recevoir(...avecShift('CLIP STOP'))).toEqual([{ faire: 'refaire' }]);
    app.montrer({ aAnnuler: false, aRefaire: false });
    expect(app.recevoir(...tenant('CLIP STOP'), ...avecShift('CLIP STOP'))).toEqual([]);
  });

  it('Garder ce qu’on a joué', () => {
    const app = new PetiteApp(undefined, { aGarder: true });
    expect(app.boutons('droite')).toContain(4);
    expect(app.recevoir(...tenant('REC ARM'))).toEqual([{ faire: 'garder' }]);
    app.montrer({ aGarder: false });
    expect(app.boutons('droite')).not.toContain(4);
  });

  it('Lire, arrêter', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...tenant('STOP ALL'))).toEqual([{ faire: 'arreter' }]);
    expect(app.boutons('droite')).not.toContain(8);
    expect(app.recevoir(...tenant('STOP ALL'))).toEqual([{ faire: 'lire' }]);
    expect(app.boutons('droite')).toContain(8);
  });
});

describe('CompoApc · un morceau sans piste', () => {
  it('rien à écrire ni à régler ; une place libre en demande une', () => {
    const app = new PetiteApp(undefined, { choisie: null });
    app.pistes = app.pistes.map(() => null);
    const l = Array.from({ length: 64 }, (_, k) => toucherPad(Math.floor(k / 8), k % 8)).flat();
    expect(app.recevoir(...l, ...tenant('CLIP STOP', ...l), ...avecShift('►'), ...avecShift('▲'))).toEqual([]);
    expect(app.recevoir(apc.fader(1, 127), apc.fader(1, 0), minilab.molette(1, 3), minilab.molette(1, 9))).toEqual([]);
    expect(app.recevoir(minilab.centrale(1), ...minilab.appuyer(), minilab.centrale(1, true))).toEqual([]);
    expect(app.recevoir(...toucherPlace(1))).toEqual([{ faire: 'demander', place: 1 }]);
  });
});
