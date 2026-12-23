// Les profils : chaque bouton des deux appareils, leurs ports, leurs teintes, et la robustesse.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { geler } from '../../essais/exemples';
import { Hasard } from '../../essais/hasard';
import { ADIEU_APC, commandeApc, TEINTES_APC } from '../apc';
import { GAMMES, noteDuPad, ramener } from '../gamme';
import {
  ADIEU,
  commandeDe,
  depuisOctets,
  ecartDesLumieres,
  lumieres,
  reconnaitre,
  REGLAGES,
  SURFACE,
  TEINTES_COLONNES,
  TEINTES_TENUS,
  type Commande,
  type Evenement,
  type Message,
} from '../index';
import { commandeMinilab, enAscii } from '../minilab';
import { PALETTE_APC, plusProche } from '../palette';
import { pousser, tourner } from '../prises';
import { apc, IMAGE, LES_DEUX, MAC, minilab, PetiteApp, touche } from './maquettes';

const message = (m: Partial<Message> & Pick<Message, 'appareil'>): Message => ({
  sorte: 'note',
  canal: 0,
  numero: 0,
  valeur: 127,
  ...m,
});
const nom = (c: Commande | null): string => (c === null ? '' : `${c.nom} ${c.n}`);
const suite = (quoi: string, n: number, de = 0): string[] => Array.from({ length: n }, (_, k) => `${quoi} ${de + k}`);
const TOUS = Array.from({ length: 128 }, (_, n) => n);

describe('Les ports', () => {
  it('se reconnaissent à leur nom, quelle que soit la façon de l’écrire', () => {
    expect(reconnaitre('APC mini mk2 Control')).toEqual({ appareil: 'apc' });
    expect(reconnaitre('APC Mini mk2 APC mini mk2 Notes')).toEqual({ appareil: 'apc', port: 'notes' });
    expect(reconnaitre('APC mini mk2')).toEqual({ appareil: 'apc' });
    for (const n of ['Minilab3 MIDI', 'MiniLab 3', 'Minilab3 Minilab3 MIDI', 'MiniLab3']) {
      expect(reconnaitre(n), n).toEqual({ appareil: 'minilab' });
    }
  });
  it('les autres n’en sont pas : la première APC mini, le MiniLab 37, ses ports de service', () => {
    for (const n of [
      'APC MINI',
      'APC Key 25 mk2',
      'Minilab37 MIDI',
      'MiniLab mkII',
      'Minilab3 DIN THRU',
      'Minilab3 MCU',
      'Minilab3 ALV',
      '',
    ]) {
      expect(reconnaitre(n), n).toBeNull();
    }
  });
});

describe('Des octets aux événements', () => {
  const mini = { appareil: 'minilab' } as const;
  const notes = { appareil: 'apc', port: 'notes' } as const;

  it('chaque sorte de message, avec son port et son heure', () => {
    expect(depuisOctets(mini, [0x99, 36, 90], 12)).toEqual({
      ...mini,
      sorte: 'note',
      canal: 9,
      numero: 36,
      valeur: 90,
      heure: 12,
    });
    expect(depuisOctets(mini, new Uint8Array([0x89, 36, 64]))).toEqual({
      ...mini,
      sorte: 'note',
      canal: 9,
      numero: 36,
      valeur: 0,
    });
    expect(depuisOctets(notes, [0x90, 60, 0])).toEqual({ ...notes, sorte: 'note', canal: 0, numero: 60, valeur: 0 });
    expect(depuisOctets(mini, [0xb0, 86, 7])).toEqual({ ...mini, sorte: 'controle', canal: 0, numero: 86, valeur: 7 });
    expect(depuisOctets(mini, [0xa9, 40, 5])).toEqual({ ...mini, sorte: 'pression', canal: 9, numero: 40, valeur: 5 });
    expect(depuisOctets(mini, [0xd9, 5])).toEqual({ ...mini, sorte: 'pression_canal', canal: 9, numero: 0, valeur: 5 });
  });
  it('ce qui n’est pas pour une manette, ou coupé, ne donne rien', () => {
    for (const o of [[], [0xf8], [0xe0, 0, 64], [0x90], [0x90, 60], [0xb0, 1], [0xf0], [0xf0, 1, 2], [12, 13, 14]]) {
      expect(depuisOctets(mini, o), String(o)).toBeNull();
    }
  });
  it('ce qui va à l’app : tous les contrôles que l’app comprend, jamais la modulation ni la pédale', () => {
    expect(SURFACE.apc).toEqual({ canaux: 65535, controles: [] });
    expect(SURFACE.minilab.canaux).toBe(512);
    const compris = TOUS.filter(
      (numero) => commandeMinilab(message({ appareil: 'minilab', sorte: 'controle', numero })) !== null,
    );
    expect(SURFACE.minilab.controles).toEqual(compris);
    expect(compris).not.toContain(1);
    expect(compris).not.toContain(64);
  });

  it('l’APC saluée dit où sont ses faders : le premier geste sait s’il passe sur la valeur', () => {
    const app = new PetiteApp(['apc']);
    const places = [127, 0, 0, 0, 0, 0, 0, 0, 0];
    const dit = depuisOctets({ appareil: 'apc' }, [0xf0, 0x47, 0x7f, 0x4f, 0x61, 0, 4, ...places, 0xf7]);
    if (dit !== null) app.recevoir(dit);
    // Du haut, il descend d'un coup sous la valeur : il l'a croisée. Sans la réponse, il aurait attendu.
    expect(app.recevoir(apc.fader(0, 2))).toHaveLength(1);
    expect(new PetiteApp(['apc']).recevoir(apc.fader(0, 2))).toEqual([]);
  });
  it('l’APC passée dans un de ses modes est ramenée en Session, et rallumée ; en Session, on ne répond pas', () => {
    const mode = (m: number): Evenement => ({
      appareil: 'apc',
      sorte: 'exclusif',
      octets: [0xf0, 0x47, 0x7f, 0x4f, 0x62, 0, 1, m, 0xf7],
    });
    const app = new PetiteApp(['apc']);
    expect(app.recevoir(mode(1)).map((a) => a.faire)).toEqual(['envoyer', 'rallumer']);
    expect(app.recevoir(mode(0))).toEqual([]);
  });
  it('le MiniLab annonce son programme', () => {
    const app = new PetiteApp(['minilab']);
    const annoncer = (p: number): Evenement => ({
      appareil: 'minilab',
      sorte: 'exclusif',
      octets: [0xf0, 0x00, 0x20, 0x6b, 0x7f, 0x42, 0x02, 0x00, 0x40, 0x62, p, 0xf7],
    });
    const suivi = [1, 2, 7].map((p) => (app.recevoir(annoncer(p)), app.etat.minilab.programme));
    expect(suivi).toEqual(['arturia', 'daw', 'daw']);
  });
});

describe('Chaque bouton est couvert', () => {
  it('l’APC mini mk2 : 64 pads, 8 boutons en bas, 8 à droite, Shift, 9 faders', () => {
    const notes = TOUS.map((numero) => nom(commandeApc(message({ appareil: 'apc', numero })))).filter((x) => x !== '');
    expect(notes).toEqual([...suite('pad', 64), ...suite('bas', 8), ...suite('droite', 8), 'shift 0']);
    const controles = TOUS.map((numero) => commandeApc(message({ appareil: 'apc', sorte: 'controle', numero })));
    expect(controles.map(nom).filter((x) => x !== '')).toEqual(suite('fader', 9));
    expect([0x30, 0x38].map((n) => nom(controles[n] ?? null))).toEqual(['fader 0', 'fader 8']);
  });
  it('l’APC mini mk2 : dans ses modes Drum et Note, ses pads restent compris', () => {
    const drum = TOUS.map((numero) => nom(commandeApc(message({ appareil: 'apc', canal: 9, numero }))));
    expect(drum.filter((x) => x !== '')).toEqual(suite('pad', 64));
    const app = new PetiteApp(['apc']);
    const jouee: Evenement = message({ appareil: 'apc', port: 'notes', numero: 60 });
    // C3 n'est pas dans B majeur : ramené au B du dessous, comme les pads de la vue Notes.
    expect(app.recevoir(jouee, { ...jouee, valeur: 0 })).toEqual([
      { faire: 'note', piste: 3, note: 59, velocite: 100 },
      { faire: 'note', piste: 3, note: 59, velocite: 0 },
    ]);
  });
  it('le MiniLab 3, programmes DAW et Arturia : 16 pads, 8 molettes, 4 faders, la molette centrale, Shift et cinq pads', () => {
    const pads = TOUS.map((numero) => nom(commandeMinilab(message({ appareil: 'minilab', canal: 9, numero }))));
    expect(pads.filter((x) => x !== '')).toEqual(suite('pad', 16));
    expect(pads.indexOf('pad 0')).toBe(36);
    const parNumero = TOUS.map((numero) =>
      nom(commandeMinilab(message({ appareil: 'minilab', sorte: 'controle', numero }))),
    ).filter((x) => x !== '');
    const daw = [
      ...suite('molette', 8),
      ...suite('fader', 4),
      ...suite('centrale', 2),
      ...suite('pousser', 2),
      'shift 0',
      ...suite('shift_pad', 5, 3),
    ];
    expect([...parNumero].sort()).toEqual([...daw, ...suite('molette', 8), ...suite('fader', 4)].sort());
    // Son clavier est au moteur : une note hors du canal des pads n'est pas une commande.
    expect(commandeMinilab(message({ appareil: 'minilab', numero: 40 }))).toBeNull();
  });
  it('le MiniLab 3 dit son programme : l’app peut demander le bon', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.etat.minilab.programme).toBeNull();
    app.recevoir(message({ appareil: 'minilab', sorte: 'controle', numero: 74, valeur: 3 }));
    expect(app.etat.minilab.programme).toBe('arturia');
    app.recevoir(minilab.molette(0, 3));
    expect(app.etat.minilab.programme).toBe('daw');
  });
  it('les numéros ne se marchent pas dessus : les bandes, la pédale et la hauteur restent au moteur', () => {
    for (const numero of [0, 1, 7, 64]) {
      expect(commandeDe(message({ appareil: 'minilab', sorte: 'controle', numero }), REGLAGES)).toBeNull();
    }
  });
});

describe('Les teintes', () => {
  const python = readFileSync(join(MAC, '..', 'outils', 'maquettes_grille_base.py'), 'utf8');
  const manettes = readFileSync(join(MAC, '..', 'outils', 'maquettes_grille.py'), 'utf8');
  const k = new Map([...python.matchAll(/(\w+)='(#[0-9A-F]{6})'/g)].map((m) => [m[1], m[2]]));
  const teintes = (texte: string): (string | undefined)[] =>
    [...texte.matchAll(/K\['(\w+)'\]/g)].map((m) => k.get(m[1]));

  it('sont celles des maquettes', () => {
    expect(teintes(/\nCOUL = \[(.*)\]/.exec(python)?.[1] ?? '')).toEqual(TEINTES_COLONNES);
    expect(teintes(/\nPADS_LIVE = \[([\s\S]*?)\)\]\n/.exec(manettes)?.[1] ?? '')).toEqual(TEINTES_TENUS);
  });
  it('de la palette de l’APC : 128, dont celles de l’exemple d’Akai', () => {
    expect(PALETTE_APC).toHaveLength(128);
    expect([0, 3, 5, 9, 41, 42, 63, 72, 101, 102, 127].map((n) => PALETTE_APC[n])).toEqual([
      '#000000',
      '#FFFFFF',
      '#FF0000',
      '#FF5400',
      '#0055FF',
      '#001D59',
      '#436400',
      '#FF0000',
      '#144C10',
      '#0D5038',
      '#4B1502',
    ]);
    // Une teinte de la palette est la plus proche d'elle-même.
    PALETTE_APC.forEach((t, n) => {
      if (n > 0) expect(PALETTE_APC[plusProche(t)]).toBe(t);
    });
  });
  it('des huit colonnes se distinguent, Batterie et Caisse à part, qui ont la même', () => {
    expect(TEINTES_APC).toHaveLength(8);
    expect(TEINTES_APC[4]).toBe(TEINTES_APC[6]);
    expect(new Set(TEINTES_APC).size).toBe(7);
    // Ni noir, ni gris : chacune a un ton.
    for (const n of TEINTES_APC) expect([0, 1, 2, 70, 71, 117, 118]).not.toContain(n);
  });
});

describe('Les lumières ne dépendent que de l’état', () => {
  it('le même état donne les mêmes octets, dans le même ordre, sans rien toucher', () => {
    const app = new PetiteApp();
    app.recevoir(apc.pad(3, 0), minilab.pad('A', 2));
    const [etat, image] = [geler(structuredClone(app.etat)), geler(structuredClone(app.image))];
    const un = lumieres(etat, image, REGLAGES);
    expect(lumieres(structuredClone(etat), structuredClone(image), REGLAGES)).toEqual(un);
    expect(un.apc).toHaveLength(80);
    expect(un.minilab).toHaveLength(22);
    expect(new Set(un.apc.map((l) => l.cle)).size).toBe(80);
  });
  it('seul ce qui a changé repart ; sans passé, tout repart', () => {
    const app = new PetiteApp();
    const avant = app.lumieres('apc');
    expect(ecartDesLumieres(undefined, avant)).toHaveLength(80);
    expect(ecartDesLumieres(avant, app.lumieres('apc'))).toEqual([]);
    app.recevoir(apc.bas(4), apc.bas(3), apc.pad(0, 7));
    expect(ecartDesLumieres(avant, app.lumieres('apc'))).toEqual([[0x96, 63, 3]].map(([, n, v]) => [0x95, n, v]));
  });
  it('chaque message est bien formé : trois octets, ou un SysEx entier', () => {
    const app = new PetiteApp(undefined, { sons: ['é', '名前', '', 'x'.repeat(200), 'œuf'] });
    for (let colonne = 0; colonne < 8; colonne++) {
      app.montrer({ colonne });
      const messages = [
        ...LES_DEUX.flatMap((a) => app.lumieres(a).map((l) => l.octets)),
        ...ADIEU.apc,
        ...ADIEU.minilab,
      ];
      for (const o of messages) {
        const corps = o[0] === 0xf0 ? o.slice(1, -1) : o.slice(1);
        expect(corps.every((x) => Number.isInteger(x) && x >= 0 && x <= 127)).toBe(true);
        expect(o[0] === 0xf0 ? o.at(-1) : o.length).toBe(o[0] === 0xf0 ? 0xf7 : 3);
      }
    }
    expect(enAscii('Mélodie d’été, œuf №1')).toBe("Melodie d'ete, oeuf ?1");
  });
  it('avant de partir, tout s’éteint', () => {
    const eteints = new Set(ADIEU_APC.map((o) => o[1]));
    for (const l of new PetiteApp().lumieres('apc')) expect(eteints.has(l.octets[1])).toBe(true);
    expect(ADIEU_APC.every((o) => o[2] === 0)).toBe(true);
  });
});

describe('La gamme', () => {
  it('ses sept modes sont ceux de la DS', () => {
    const c = readFileSync(join(MAC, '..', 'source', 'coeur', 'accords.c'), 'utf8');
    const bloc = /GAMMES\[NB_MODES\]\[7\] =\s*\{([\s\S]*?)\n\};/.exec(c)?.[1] ?? '';
    expect([...bloc.matchAll(/\{([^}]*)\}/g)].map((m) => (m[1] ?? '').split(',').map(Number))).toEqual(GAMMES);
  });
  it('un pad ne sort jamais de la gamme ni des 128 notes, dans les sept modes et les douze toniques', () => {
    for (const gamme of GAMMES) {
      for (let tonique = 0; tonique < 12; tonique++) {
        for (let octave = -1; octave <= 1; octave++) {
          const t = { tonique, gamme };
          const notes = Array.from({ length: 64 }, (_, n) => noteDuPad(n, t, octave));
          notes.forEach((n, pad) => {
            if (n === null) expect(octave).toBe(1);
            else expect(ramener(n, t)).toBe(n);
            // Le dernier pad d'une rangée est le premier de celle du dessus.
            if (pad % 8 === 7 && pad < 63) expect(notes[pad + 1]).toBe(n);
          });
        }
      }
    }
    expect(noteDuPad(32, { tonique: 0, gamme: GAMMES[0] ?? [] }, 0)).toBe(60);
  });
});

describe('Rien ne saute', () => {
  it('un fader jamais vu qui part du bas prend un réglage au repos ; ailleurs, il attend', () => {
    const neuf = { place: null, cible: '', pose: null };
    expect(pousser(neuf, 'a', 0.06, 0).pris).toBe(true);
    expect(pousser(neuf, 'a', 0.5, 0).pris).toBe(false);
    expect(pousser(neuf, 'a', 0.06, 0.4).pris).toBe(false);
    // Il menait autre chose : même place, autre valeur, il attend.
    const tenu = pousser(neuf, 'a', 0.5, 0.5).fader;
    expect(pousser(tenu, 'a', 0.52, 0.5).pris).toBe(true);
    expect(pousser(tenu, 'b', 0.52, 0.9).pris).toBe(false);
  });
  it('une molette arrive au bout avec sa valeur, et une molette au bout qui se répète avance encore', () => {
    expect(tourner(64, 127, 0.1)).toBe(1);
    expect(tourner(64, 0, 0.9)).toBe(0);
    expect(tourner(null, 90, 0.3)).toBe(0.3);
    expect(tourner(127, 127, 0.5)).toBeGreaterThan(0.5);
    expect(tourner(0, 0, 0.5)).toBeLessThan(0.5);
    for (let a = 0; a < 127; a++) {
      const v = tourner(a, a + 1, 0.4);
      expect(v).toBeGreaterThan(0.4);
      // Au dernier cran il ne reste qu'un pas : c'est le bout.
      if (a < 120) expect(v - 0.4).toBeLessThan(0.1);
    }
  });
});

describe('Aucun message, même absurde, ne lève', () => {
  const FOUS = [-1, 0.5, 128, 1e9, NaN, Infinity, -Infinity];

  it('des nombres impossibles ne font rien', () => {
    for (const appareil of LES_DEUX) {
      for (const sorte of ['note', 'controle', 'pression', 'pression_canal'] as const) {
        for (const x of FOUS) {
          const app = new PetiteApp();
          const avant = app.etat;
          expect(app.recevoir({ appareil, sorte, canal: 9, numero: x, valeur: 100 })).toEqual([]);
          expect(app.recevoir({ appareil, sorte, canal: 9, numero: 40, valeur: x })).toEqual([]);
          app.recevoir({ appareil, sorte, canal: x, numero: 40, valeur: 100 });
          expect(app.etat.geste).toBeGreaterThanOrEqual(avant.geste);
        }
      }
    }
    for (const x of FOUS) expect(new PetiteApp().recevoir(touche(3, x, 90), touche(x, 60, 90))).toEqual([]);
  });

  it('une app qui montre n’importe quoi non plus', () => {
    for (const x of FOUS) {
      const app = new PetiteApp(undefined, {
        colonne: x,
        page: x,
        scene: x,
        demandee: x,
        grilles: [],
        sons: [],
        doses: [x],
      });
      app.recevoir(apc.pad(0, 0), apc.droite(1), apc.fader(0, 60), minilab.fader(0, 60), minilab.centrale(1, true));
      for (const a of LES_DEUX) for (const l of app.lumieres(a)) expect(l.octets.every(Number.isInteger)).toBe(true);
    }
  });

  it('dix mille gestes au hasard, des réglages qui changent, des appareils qu’on débranche', () => {
    const tirage = new Hasard(64);
    const h = (): number => tirage.part();
    const de = (n: number): number => Math.floor(h() * n);
    const app = new PetiteApp();
    const tenues = new Map<string, number>();
    for (let k = 0; k < 10_000; k++) {
      const appareil = h() < 0.5 ? 'apc' : 'minilab';
      const sorte = (['note', 'note', 'controle', 'pression', 'pression_canal'] as const)[de(5)] ?? 'note';
      const valeur = h() < 0.4 ? 0 : de(128);
      if (h() < 0.01) app.montrer({ lieu: h() < 0.5 ? 'composer' : 'jouer', colonne: de(8), page: de(8) });
      if (h() < 0.01) app.montrer({}, { lies: h() < 0.5, padsSuivent: h() < 0.5, lumiere: h() });
      if (h() < 0.005) app.debrancher(appareil);
      if (h() < 0.02) app.brancher(appareil);
      const canal = h() < 0.6 ? (appareil === 'apc' ? 0 : 9) : de(16);
      app.recevoirSansLire({ appareil, sorte, canal, numero: de(128), valeur, heure: k * 100 });
      if (h() < 0.1) app.recevoirSansLire(touche(de(5), de(128), de(128)));
      for (const a of app.lire()) {
        if (a.faire === 'note') tenues.set(`${a.piste} ${a.note}`, a.velocite);
        if (a.faire === 'tenir') tenues.set(a.effet, a.dose);
        if (a.faire === 'regler') expect(Number.isFinite(a.valeur)).toBe(true);
      }
      if (k % 100 === 0) for (const a of LES_DEUX) app.lumieres(a);
    }
    app.debrancher('apc');
    app.debrancher('minilab');
    for (const a of app.lire()) {
      if (a.faire === 'note') tenues.set(`${a.piste} ${a.note}`, a.velocite);
      if (a.faire === 'tenir') tenues.set(a.effet, a.dose);
    }
    // Rien ne reste tenu : ni une note, ni un effet.
    expect([...tenues].filter(([, n]) => n !== 0)).toEqual([]);
    expect(IMAGE.lieu).toBe('composer');
  });
});
