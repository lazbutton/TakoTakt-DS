// Chaque bouton des deux appareils dans les deux modes, les lumières, les teintes, et la robustesse. Et : chaque ligne
// des planches a son essai.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { geler } from '../../../essais/exemples';
import { Hasard } from '../../../essais/hasard';
import { ADIEU_APC } from '../../apc';
import { ADIEU_MINILAB, ecranMinilab } from '../../minilab';
import { PALETTE_APC, rvb } from '../../palette';
import {
  ADIEU,
  clavier,
  commandeDe,
  depuisOctets,
  ecartDesLumieres,
  lumieres,
  PLACES,
  REGLAGES,
  SORTES,
  TEINTES,
  type Action,
  type Evenement,
  type Image,
  type Teinte,
} from '../index';
import { teinteApc } from '../teintes';
import { DONNEES, LES_DEUX, MAC, ou, PetiteApp, PLACE, TRANCHE } from './maquettes';
import { apc, avecShift, minilab, tenant, touche, toucherPad, toucherPlace } from './messages';

const lire = (...chemin: string[]): string => readFileSync(join(MAC, '..', 'outils', ...chemin), 'utf8');
const PLANCHES = lire('maquettes_compo.py');

describe('Chaque ligne des planches a son essai, nommé d’après elle', () => {
  const titres = readdirSync(import.meta.dirname)
    .filter((f) => f.endsWith('.test.ts') && f !== 'profils.test.ts')
    .flatMap((f) =>
      [...readFileSync(join(import.meta.dirname, f), 'utf8').matchAll(/\bit\(\s*'([^']+)'/g)].map((m) => m[1] ?? ''),
    )
    .join('\n');
  /** Ce qu'écrit une planche du générateur : le corps de sa fonction. */
  const corps = (nom: string): string =>
    new RegExp(`\\ndef ${nom}\\(.*?(?=\\n(?:def |# ---))`, 's').exec(PLANCHES)?.[0] ?? '';
  const lignes = (nom: string, motif: RegExp): string[] => [...corps(nom).matchAll(motif)].map((m) => m[1] ?? '');
  const GESTE = /geste\(\[.*?\],\s*'([^']+)'/gs;

  it.each([
    ['CompoDuo, les deux appareils', lignes('duo_compo', /\(\d, (?:c|K\['\w+'\]), '([^']+)'/g), 11],
    ['CompoDuo, les deux mains', lignes('duo_compo', /ensemble_\(\[.*?\], '([^']+)'/gs), 4],
    ['CompoApc', lignes('apc_compo', GESTE), 19],
    [
      'CompoApc, à droite',
      [...(/dr = \[(.*?)\]/.exec(corps('apc_compo'))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1] ?? ''),
      8,
    ],
    [
      'CompoApc, avec Shift',
      [...(/sous = \[(.*?)\]/.exec(corps('apc_compo'))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1] ?? ''),
      8,
    ],
    ['CompoMinilab', lignes('minilab_compo', GESTE), 9],
    [
      'CompoReperes',
      [
        'APC · les pads : pas 1 à 8',
        'APC · les 8 boutons du bas, les 8 faders',
        ...[...PLANCHES.matchAll(/etiquette2\('([^']+)'\)/g)].map((m) => m[1] ?? ''),
      ],
      4,
    ],
  ])('%s', (_, l, combien) => {
    expect(l).toHaveLength(combien);
    for (const ligne of l) expect(titres).toContain(ligne);
  });
});

describe('Chaque bouton est couvert, dans les deux modes', () => {
  const faites = (app: PetiteApp, l: readonly Evenement[]): string => {
    const avant = app.etat.apc;
    const actions = app.recevoir(...l);
    // Un bouton qui ne demande rien à l'app change au moins ce que font les suivants.
    const change =
      JSON.stringify([app.etat.apc.garde, app.etat.apc.notes]) !== JSON.stringify([avant.garde, avant.notes]);
    return actions.map((a) => a.faire).join(' ') || (change ? 'etat' : '');
  };
  const DROITE = ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'] as const;
  const BAS = ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'] as const;
  const tous = <T>(l: readonly T[], f: (x: T) => readonly Evenement[], image: Partial<Image>): string[] =>
    l.map((x) => faites(new PetiteApp(undefined, image), f(x)));

  it.each([
    [
      'compo',
      ['annuler', '', '', 'garder', '', '', 'etat', 'arreter'],
      ['refaire', 'etat', 'etat', 'garder', '', 'envoyer rallumer', 'envoyer rallumer', 'arreter'],
      ['choisir', 'choisir', 'choisir', 'choisir', 'choisir regler_le_kit', 'choisir', 'demander', 'demander'],
      ['banque', 'banque', 'banque', 'banque', 'octave', 'octave', 'page', 'page'],
    ],
    [
      'live',
      ['lancer', 'lancer', 'lancer', 'lancer', 'lancer', 'lancer', '', ''],
      ['refaire', 'etat', 'etat', 'garder', '', 'aller envoyer rallumer', 'aller envoyer rallumer', 'arreter'],
      ['couper', 'couper', 'couper', 'couper', 'couper', 'couper', '', ''],
      ['banque', 'banque', 'banque', 'banque', '', '', '', ''],
    ],
  ] as const)('l’APC en %s', (mode, droite, droiteShift, bas, basShift) => {
    const image = { mode, page: 2 };
    expect(tous(DROITE, (b) => tenant(b), image)).toEqual(droite);
    expect(tous(DROITE, (b) => avecShift(b), image)).toEqual(droiteShift);
    expect(tous([1, 2, 3, 4, 5, 6, 7, 8], toucherPlace, image)).toEqual(bas);
    expect(tous(BAS, (b) => avecShift(b), image)).toEqual(basShift);
    // Les 64 pads : chacun pose ou retire, ou bascule une piste dans une scène qui existe.
    const pads = tous(
      Array.from({ length: 64 }, (_, k) => k),
      (k) => toucherPad(k >> 3, k % 8),
      image,
    );
    if (mode === 'compo') expect(pads.every((f) => f === 'poser' || f === 'retirer')).toBe(true);
    else expect(pads.map((f, k) => (f === 'scene') === (k >> 3 < 6 && k % 8 < 6))).not.toContain(false);
    const faders = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
      faites(new PetiteApp(undefined, image), [apc.fader(n, 127), apc.fader(n, 0)]),
    );
    expect(faders.map((f) => f.startsWith('regler'))).toEqual([true, true, true, true, true, true, false, false, true]);
  });

  it.each(['compo', 'live'] as const)('le MiniLab en %s', (mode) => {
    const huit = [1, 2, 3, 4, 5, 6, 7, 8];
    const image = { mode };
    expect(tous(huit, (n) => [minilab.molette(n, 5), minilab.molette(n, 9)], image)).toEqual(huit.map(() => 'regler'));
    expect(tous([1, 2, 3, 4], (n) => [minilab.fader(n, 127), minilab.fader(n, 0)], image)).toEqual(
      [1, 2, 3, 4].map(() => 'doser'),
    );
    expect(tous(huit, (n) => [minilab.pad('A', n), minilab.leverPad('A', n)], image)).toEqual(
      huit.map(() => 'tenir tenir'),
    );
    expect(tous(huit, (n) => [minilab.pad('B', n)], image)).toEqual([...huit.slice(2).map(() => 'lancer'), '', '']);
    expect(tous([4, 5, 6, 7], (n) => [minilab.shiftPad(n)], { ...image, lit: false })).toEqual([
      'aller',
      'arreter',
      'lire',
      'garder',
    ]);
    expect(tous([false, true], (shift) => [minilab.centrale(1, shift)], image)).toEqual(['son', 'choisir']);
    expect(tous([false, true], (shift) => minilab.appuyer(shift), image)).toEqual(['garder_son', '']);
  });

  it('les deux Shift se retiennent, et se lâchent', () => {
    const app = new PetiteApp();
    const shift: Evenement = { appareil: 'minilab', sorte: 'controle', canal: 0, numero: 27, valeur: 127 };
    app.recevoir(apc.shift(), shift);
    expect([app.etat.apc.shift, app.etat.minilab.shift]).toEqual([true, true]);
    app.recevoir(apc.shift(false), { ...shift, valeur: 0 });
    expect([app.etat.apc.shift, app.etat.minilab.shift]).toEqual([false, false]);
  });
});

describe('Brancher, débrancher, les réglages', () => {
  const TOUT: readonly Evenement[] = [
    ...toucherPad(3, 4),
    ...toucherPlace(2),
    minilab.pad('A', 1),
    minilab.leverPad('A', 1),
    minilab.centrale(1),
  ];

  it('un seul : il garde son rôle. Sans contrôleur, rien.', () => {
    const faire = (branches: ConstructorParameters<typeof PetiteApp>[0]): string[] =>
      new PetiteApp(branches).recevoir(...TOUT, touche(3, 60, 100)).map((a) => a.faire);
    expect(faire([])).toEqual([]);
    expect(faire(['apc'])).toEqual(['poser', 'choisir']);
    expect(faire(['minilab'])).toEqual(['tenir', 'tenir', 'son']);
    expect(faire(LES_DEUX)).toEqual(['poser', 'choisir', 'tenir', 'tenir', 'son']);
    expect(new PetiteApp([]).lumieres('apc')).toEqual([]);
    expect(new PetiteApp([]).lumieres('minilab')).toEqual([]);
  });

  it('débranché en plein geste : rien ne reste tenu, ni gardé ; revenu, il est salué et rallumé', () => {
    const app = new PetiteApp();
    app.recevoir(...tenant('NOTE'), ...avecShift('MUTE'), apc.pad(4, 2), apc.tenir('SOLO'));
    app.recevoir(minilab.pad('A', 2), minilab.pad('A', 6));
    app.debrancher('apc');
    app.debrancher('minilab');
    const l = app.lire();
    expect(l[0]).toMatchObject({ faire: 'note', tranche: TRANCHE.melodie, velocite: 0 });
    expect(l.slice(1)).toEqual([
      { faire: 'tenir', effet: 'roulement', dose: 0 },
      { faire: 'tenir', effet: 'flanger', dose: 0 },
    ]);
    app.brancher('apc');
    expect(app.lire().map((a) => a.faire)).toEqual(['envoyer', 'envoyer', 'rallumer']);
    expect(app.recevoir(apc.leverPad(4, 2), apc.lacher('SOLO'))).toEqual([]);
    expect(app.lumieres('apc')).toEqual(new PetiteApp().lumieres('apc'));
    expect(app.recevoir(...toucherPlace(1))).toEqual([{ faire: 'choisir', ...ou('accords') }]);
  });

  it('un message appris l’emporte sur le profil', () => {
    const appris = [
      { appareil: 'minilab', sorte: 'controle', canal: 0, numero: 114, commande: { nom: 'centrale', n: 0 } },
    ] as const;
    const tourner: Evenement = { appareil: 'minilab', sorte: 'controle', canal: 0, numero: 114, valeur: 66 };
    expect(new PetiteApp(['minilab'], {}, { appris }).recevoir(tourner)).toMatchObject([{ faire: 'son' }]);
    expect(commandeDe(tourner, REGLAGES)).toBeNull();
  });

  it('le clavier joue toujours la Mélodie : la première piste de cette sorte, ou, sans elle, la choisie', () => {
    const app = new PetiteApp(undefined, { choisie: PLACE.basse }, { clavier: 'melodie', ramene: true });
    const joue = (): unknown => clavier(app.image, app.reglages);
    expect(joue()).toEqual({ tranche: TRANCHE.melodie, ramene: true });
    // Les molettes restent à la piste choisie.
    expect(app.recevoir(minilab.molette(1, 10), minilab.molette(1, 20))).toMatchObject([
      { adresse: { tranche: TRANCHE.basse } },
    ]);
    app.changer(PLACE.melodie, null);
    expect(joue()).toMatchObject({ tranche: TRANCHE.acide });
    app.changer(PLACE.acide, null);
    expect(joue()).toMatchObject({ tranche: TRANCHE.basse });
    app.montrer({ choisie: null });
    expect(joue()).toMatchObject({ tranche: null });
  });

  it('l’APC saluée dit où sont ses faders ; passée dans un de ses modes, elle rend les pads', () => {
    const app = new PetiteApp(['apc']);
    const dit = (o: readonly number[]): readonly Action[] => {
      const ev = depuisOctets({ appareil: 'apc' }, [0xf0, 0x47, 0x7f, 0x4f, ...o, 0xf7]);
      return ev === null ? [] : app.recevoir(ev);
    };
    expect(dit([0x61, 0, 4, 127, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual([]);
    // Du haut, il descend d'un coup sous la valeur : il l'a croisée.
    expect(app.recevoir(apc.fader(1, 2))).toHaveLength(1);
    expect(dit([0x62, 0, 1, 1]).map((a) => a.faire)).toEqual(['envoyer', 'rallumer']);
    expect(dit([0x62, 0, 1, 0])).toEqual([]);
  });

  it('l’APC en mode Note : ses notes se jouent, ramenées dans la gamme ; un bouton tenu les laisse muettes', () => {
    const app = new PetiteApp(['apc']);
    const jouee = { appareil: 'apc', port: 'notes', sorte: 'note', canal: 0, numero: 60, valeur: 127 } as const;
    expect(app.recevoir(jouee, { ...jouee, valeur: 0 })).toEqual([
      { faire: 'note', tranche: TRANCHE.melodie, note: 59, velocite: 100 },
      { faire: 'note', tranche: TRANCHE.melodie, note: 59, velocite: 0 },
    ]);
    expect(app.recevoir(...tenant('CLIP STOP', jouee, { ...jouee, valeur: 0 }))).toEqual([]);
  });

  it('le MiniLab dit son programme', () => {
    const app = new PetiteApp(['minilab']);
    const programmes = [1, 2, 7].map((p) => {
      app.recevoir({
        appareil: 'minilab',
        sorte: 'exclusif',
        octets: [0xf0, 0x00, 0x20, 0x6b, 0x7f, 0x42, 0x02, 0x00, 0x40, 0x62, p, 0xf7],
      });
      return app.etat.minilab.programme;
    });
    expect(programmes).toEqual(['arturia', 'daw', 'daw']);
    app.recevoir({ appareil: 'minilab', sorte: 'controle', canal: 0, numero: 74, valeur: 3 });
    expect(app.etat.minilab.programme).toBe('arturia');
  });
});

describe('Les teintes et les mots', () => {
  it('sont ceux des maquettes', () => {
    const k = new Map(
      [...lire('maquettes_grille_base.py').matchAll(/(\w+)='(#[0-9A-F]{6})'/g)].map((m) => [m[1], m[2]]),
    );
    k.set('ambre', /\nAMBRE = '(#[0-9A-F]{6})'/.exec(PLANCHES)?.[1]);
    for (const [nom, t] of Object.entries(TEINTES)) expect(t, nom).toBe(k.get(nom));
    // Les planches sont en français ; l'écran dit les mêmes mots en anglais, dans le même ordre.
    const EN_ANGLAIS: Readonly<Record<string, string>> = { Batterie: 'Drums', Basse: 'Bass', Accords: 'Chords', Arpège: 'Arp', Mélodie: 'Melody' }; // prettier-ignore
    expect(SORTES.map((s) => s.nom)).toEqual(DONNEES.sortes.map((s) => EN_ANGLAIS[s.nom]));
  });

  it('les huit se distinguent sur les pads, deux à deux, et aucune n’est grise', () => {
    const l = (Object.keys(TEINTES) as Teinte[]).map((t) => [t, rvb(PALETTE_APC[teinteApc(t)] ?? '')] as const);
    expect(l).toHaveLength(8);
    l.forEach(([nom, a], i) => {
      expect(Math.max(...a) - Math.min(...a), nom).toBeGreaterThan(60);
      for (const [autre, b] of l.slice(i + 1)) {
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `${nom} et ${autre}`).toBeGreaterThan(50);
      }
    });
    // Une teinte que l'on ne connaît pas encore s'allume en blanc.
    expect(teinteApc('or' as Teinte)).toBe(3);
  });
});

describe('Les lumières ne dépendent que de l’état', () => {
  it('le même état donne les mêmes octets, dans le même ordre, sans rien toucher', () => {
    for (const mode of ['compo', 'live'] as const) {
      const app = new PetiteApp(undefined, { mode });
      app.recevoir(apc.pad(3, 0), apc.tenir('MUTE'), minilab.pad('A', 3));
      const [etat, image] = [geler(structuredClone(app.etat)), geler(structuredClone(app.image))];
      const un = lumieres(etat, image, REGLAGES);
      expect(lumieres(structuredClone(etat), structuredClone(image), REGLAGES)).toEqual(un);
      const suite = (quoi: string, n: number, de = 0): string[] =>
        Array.from({ length: n }, (_, k) => `${quoi} ${de + k}`);
      expect(un.apc.map((l) => l.cle)).toEqual([...suite('pad', 64), ...suite('bas', 8), ...suite('droite', 8)]);
      expect(un.minilab.map((l) => l.cle)).toEqual([
        ...suite('a', 8),
        ...suite('b', 8),
        ...suite('shift', 5, 3),
        'ecran',
      ]);
    }
  });

  it('chacune a le numéro que l’appareil donne à son bouton', () => {
    const app = new PetiteApp();
    expect(app.lumieres('apc').map((l) => l.octets[1])).toEqual([
      ...Array.from({ length: 64 }, (_, n) => n),
      ...Array.from({ length: 8 }, (_, k) => 0x64 + k),
      ...Array.from({ length: 8 }, (_, k) => 0x70 + k),
    ]);
    const pads = app.lumieres('minilab').slice(0, 21);
    expect(pads.map((l) => l.octets[9])).toEqual([
      ...Array.from({ length: 8 }, (_, k) => 0x34 + k),
      ...Array.from({ length: 8 }, (_, k) => 0x44 + k),
      ...Array.from({ length: 5 }, (_, k) => 0x57 + k),
    ]);
    for (const l of pads) expect(l.octets.slice(0, 9)).toEqual([0xf0, 0x00, 0x20, 0x6b, 0x7f, 0x42, 0x02, 0x02, 0x16]);
    expect([ADIEU.apc, ADIEU.minilab]).toEqual([ADIEU_APC, ADIEU_MINILAB]);
  });

  it('seul ce qui a changé repart ; sans passé, tout repart', () => {
    const app = new PetiteApp();
    const avant = app.lumieres('apc');
    expect(ecartDesLumieres(undefined, avant)).toHaveLength(80);
    expect(ecartDesLumieres(avant, app.lumieres('apc'))).toEqual([]);
    // MUTE tenu : la place choisie s'éteint, MUTE s'allume. Rien d'autre ne part.
    app.recevoir(apc.tenir('MUTE'));
    expect(ecartDesLumieres(avant, app.lumieres('apc'))).toEqual([
      [0x90, 0x67, 0],
      [0x90, 0x72, 1],
    ]);
  });

  it('chaque message est bien formé : trois octets, ou un SysEx entier', () => {
    const app = new PetiteApp();
    ['é', '名前', '', 'x'.repeat(200), 'œuf'].forEach((nom, k) => {
      app.changer(k + 1, { vue: { nom, son: nom } });
      app.montrer({ choisie: k + 1, mode: k % 2 === 0 ? 'compo' : 'live' });
      for (const o of LES_DEUX.flatMap((a) => app.lumieres(a).map((l) => l.octets))) {
        const corps = o[0] === 0xf0 ? o.slice(1, -1) : o.slice(1);
        expect(corps.every((x) => Number.isInteger(x) && x >= 0 && x <= 127)).toBe(true);
        expect(o[0] === 0xf0 ? o.at(-1) : o.length).toBe(o[0] === 0xf0 ? 0xf7 : 3);
      }
    });
    app.montrer({ choisie: null });
    expect(app.lumiere('minilab', 'ecran')).toEqual(ecranMinilab('', ''));
  });
});

describe('Aucun message, même absurde, ne lève', () => {
  const FOUS = [-1, 0.5, 128, 1e9, NaN, Infinity, -Infinity];

  it('des nombres impossibles ne font rien', () => {
    for (const appareil of LES_DEUX) {
      for (const sorte of ['note', 'controle', 'pression', 'pression_canal'] as const) {
        for (const x of FOUS) {
          const app = new PetiteApp();
          expect(app.recevoir({ appareil, sorte, canal: 9, numero: x, valeur: 100 })).toEqual([]);
          expect(app.recevoir({ appareil, sorte, canal: 9, numero: 40, valeur: x })).toEqual([]);
          app.recevoir({ appareil, sorte, canal: x, numero: 40, valeur: 100 });
        }
      }
    }
    for (const x of FOUS) {
      const app = new PetiteApp();
      app.recevoir(apc.pad(3, 0));
      expect(app.recevoir(touche(3, x, 90), touche(3, 60, x), touche(x, 60, 90))).toEqual([]);
    }
  });

  it('une app qui montre n’importe quoi non plus', () => {
    const tout = [
      ...toucherPad(0, 0),
      ...tenant('MUTE', ...toucherPad(0, 0), ...toucherPlace(1)),
      ...tenant('CLIP STOP', ...toucherPad(3, 1)),
      ...tenant('SELECT', ...toucherPad(3, 1), minilab.molette(1, 3), minilab.molette(1, 9)),
      ...avecShift('►'),
      ...avecShift('▲'),
      apc.fader(1, 60),
      apc.fader(9, 60),
      minilab.fader(1, 60),
      minilab.centrale(1, true),
      minilab.centrale(1),
    ];
    for (const x of FOUS) {
      for (const mode of ['compo', 'live'] as const) {
        const app = new PetiteApp(undefined, {
          mode,
          places: [],
          choisie: x,
          page: x,
          scene: x,
          demandee: x,
          general: x,
          macros: [x],
          futsCoupes: [],
          choisis: [{ pas: x, rangee: x }],
          grille: {
            rangees: x,
            premiere: x,
            longueur: x,
            notes: [{ pas: x, rangee: x, duree: x, force: x }],
            verrous: {},
          },
          nouvelle: { place: x, sorte: 'basse' },
          tonalite: { tonique: x, gamme: [] },
          scenes: [[]],
          doses: [x],
        });
        app.recevoir(...tout);
        for (const a of LES_DEUX) for (const l of app.lumieres(a)) expect(l.octets.every(Number.isInteger)).toBe(true);
        // Des pistes, mais une grille et des nombres qui ne veulent rien dire.
        app.montrer({ places: new PetiteApp().image.places, choisie: 5 });
        app.recevoir(...tout);
        for (const a of LES_DEUX) for (const l of app.lumieres(a)) expect(l.octets.every(Number.isInteger)).toBe(true);
      }
    }
  });

  it('vingt mille gestes au hasard, des pistes qui vont et viennent, des appareils qu’on débranche', () => {
    const tirage = new Hasard(103);
    const h = (): number => tirage.part();
    const de = (n: number): number => Math.floor(h() * n);
    const app = new PetiteApp();
    const tenues = new Map<string, number>();
    const vues = new Set<string>();
    const noter = (l: readonly Action[]): void => {
      for (const a of l) {
        vues.add(a.faire);
        if (a.faire === 'note') tenues.set(`${a.tranche} ${a.note}`, a.velocite);
        if (a.faire === 'tenir') tenues.set(a.effet, a.dose);
        if (a.faire === 'rouler') tenues.set(`roule ${a.tranche} ${a.fut}`, a.pas);
        if (a.faire === 'energie') tenues.set('energie', a.dose);
        if (a.faire === 'regler' || a.faire === 'verrouiller') expect(Number.isFinite(a.valeur)).toBe(true);
        // Une place va de 1 à 8 ; une action sur une piste vise celle qui y est, ou qui y était à l'instant.
        if ('place' in a && a.place !== null) {
          expect(a.place).toBeGreaterThanOrEqual(1);
          expect(a.place).toBeLessThanOrEqual(PLACES);
        }
      }
    };
    for (let k = 0; k < 20_000; k++) {
      const appareil = h() < 0.6 ? 'apc' : 'minilab';
      const sorte = (['note', 'note', 'controle', 'pression', 'pression_canal'] as const)[de(5)] ?? 'note';
      const valeur = h() < 0.4 ? 0 : de(128);
      if (h() < 0.01) app.montrer({ mode: h() < 0.7 ? 'compo' : 'live', page: de(8), lit: h() < 0.5 });
      if (h() < 0.01) app.montrer({ choisie: h() < 0.05 ? null : 1 + de(8) });
      if (h() < 0.005) app.pistes = new PetiteApp().pistes;
      if (h() < 0.005) app.pistes = [...app.pistes].reverse();
      if (h() < 0.005) app.debrancher(appareil);
      if (h() < 0.02) app.brancher(appareil);
      const canal = h() < 0.8 ? (appareil === 'apc' ? 0 : 9) : de(16);
      // Les boutons de l'APC plus souvent que le reste : c'est là que sont les croisements.
      const numero = appareil === 'apc' && h() < 0.4 ? 0x64 + de(24) : de(128);
      noter(app.lire());
      noter(app.recevoir({ appareil, sorte, canal, numero, valeur, heure: k * 100 }));
      if (h() < 0.1) noter(app.recevoir(touche(de(11), de(128), de(128))));
      if (k % 50 === 0) for (const a of LES_DEUX) app.lumieres(a);
    }
    app.debrancher('apc');
    app.debrancher('minilab');
    noter(app.lire());
    // Rien ne reste tenu : ni une note, ni un effet, ni un roulement, ni l'énergie.
    expect([...tenues].filter(([, n]) => n !== 0)).toEqual([]);
    // Le hasard a tout fait faire, ou presque : ce sont bien ces gestes-là qui n'ont pas levé.
    expect(vues.size).toBeGreaterThan(30);
  });
});
