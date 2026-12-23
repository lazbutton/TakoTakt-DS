// Croiser : un coin rend son son, un point entre eux un son valide, à leur niveau.
import { describe, expect, it } from 'vitest';

import { deNorme, reglage, versNorme, type IdReglage } from '../gen/registre';
import { Hasard } from './essais/hasard';
import {
  A_MESURER,
  basse,
  DE_LA_DS,
  ecouter,
  ECOUTER,
  ecrit,
  ECRITS,
  fautesDuSon,
  fil,
  GRAINE,
  INSTRUMENTS,
  juger,
  macro,
  mesurer,
  nappe,
  orgue,
  PATIENCE,
  regle,
  riche,
  sonDUsine,
  valeur,
} from './essais/sons';
import {
  coinProche,
  croisementBrut,
  croiser,
  ecrireFichierSon,
  entreeDuModele,
  ErreurOperation,
  intensitePrevue,
  partsDuPoint,
  type Coins,
  type FichierSon,
} from './index';

const COINS: Coins = [riche, basse, nappe, orgue];

/** Un son à gauche, un à droite. */
const entre = (gauche: FichierSon, droite: FichierSon, x: number): FichierSon =>
  croisementBrut([gauche, droite, gauche, droite], x, 0.5);
const effets = (s: FichierSon): (string | null)[] => s.effets.map((e) => e?.sorte ?? null).filter((e) => e !== null);
const fils = (s: FichierSon): unknown[] => s.son.fils.filter((f) => f !== null);

/** Un kit d'un même rang de modèle partout. */
const kit = (modele: number): FichierSon =>
  ecrit({
    famille: 'kits',
    futs: [0, 1, 2, 3, 4, 5, 6, 7].map((f) => ({ reglages: { ...entreeDuModele(f, modele) } })),
  });

/** Quatre sons au hasard et un point ; un sur quatre est un son et sa version poussée, face à face. */
function auHasard(h: Hasard, parmi: typeof INSTRUMENTS): { coins: Coins; x: number; y: number; nom: string } {
  const un = (): string => h.un(parmi).id;
  const couple = h.chance(0.25) ? h.un(DE_LA_DS.filter((s) => s.pousseDe !== '')) : null;
  const ids = couple === null ? [un(), un(), un(), un()] : [couple.pousseDe, couple.id, un(), un()];
  const [a = '', b = '', c = '', d = ''] = ids;
  const [x, y] = [h.part(), h.part()];
  const nom = `${ids.join(', ')} en ${x.toFixed(3)} ; ${y.toFixed(3)}`;
  return { coins: [sonDUsine(a), sonDUsine(b), sonDUsine(c), sonDUsine(d)], x, y, nom };
}

describe('les coins de Croiser', () => {
  it('chaque son d’usine, dans chaque coin, se rend à l’octet près', () => {
    for (const { id } of INSTRUMENTS) {
      const s = sonDUsine(id);
      const attendu = ecrireFichierSon(s);
      for (const [rang, x, y] of [
        [0, 0, 0],
        [1, 1, 0],
        [2, 0, 1],
        [3, 1, 1],
      ] as const) {
        const coins = COINS.map((c, i) => (i === rang ? s : c)) as unknown as Coins;
        expect(ecrireFichierSon(croiser(coins, x, y)), `${id}, coin ${rang}`).toBe(attendu);
      }
    }
  });

  it('tout près d’un coin, ce qui se mélange est tout près du sien, et le niveau aussi', () => {
    const presque = croiser(COINS, 1e-7, 1e-7);
    for (const id of Object.keys(riche.son.reglages) as IdReglage[]) {
      // Le second oscillateur de la nappe se tait : celui qui monte est celui des autres coins, avec ses voix à lui.
      if (id.startsWith('osc2.')) continue;
      expect(valeur(presque.son.reglages, id), id).toBeCloseTo(valeur(riche.son.reglages, id), 2);
    }
    expect(Math.abs((intensitePrevue(presque) ?? 0) - (intensitePrevue(riche) ?? 0))).toBeLessThan(0.05);
  });

  it('un temps sous le plancher de sa jauge ne revient pas à zéro', () => {
    // 0,2 ms et 0 sont à la même place sur une jauge qui part d'une milliseconde. Un son de la DS a de ces temps-là.
    const palier = (ms: number): FichierSon => regle({ 'env_ampli.palier': ms });
    const de = (a: number, b: number, x: number): number =>
      valeur(entre(palier(a), palier(b), x).son.reglages, 'env_ampli.palier');
    expect(de(0.2, 0.8, 1e-7)).toBeCloseTo(0.2, 5);
    expect(de(0.2, 0.8, 0.5)).toBeCloseTo(0.5, 5);
    // Sans saut au passage du plancher, ni en quittant zéro ; et toujours dans le même sens.
    expect(de(0, 100, 1e-6)).toBeLessThan(0.001);
    const suite = Array.from({ length: 101 }, (_, k) => de(0, 100, k / 100));
    suite.slice(1).forEach((v, k) => expect(v).toBeGreaterThan(suite[k] ?? 0));
    expect(Math.max(...suite.slice(1, 30).map((v, k) => v - (suite[k] ?? 0)))).toBeLessThan(0.4);
  });

  it('quatre fois le même son : le même partout, sans son origine', () => {
    for (const s of [...ECRITS, kit(5), kit(0)]) {
      const attendu = ecrireFichierSon({ ...s, ds: '', pousseDe: '' });
      for (const [x, y] of [
        [0.5, 0.5],
        [0.13, 0.77],
        [1, 0.4],
      ] as const) {
        expect(ecrireFichierSon(croiser([s, s, s, s], x, y))).toBe(attendu);
      }
    }
  });

  it('les parts : 1 en tout, la plus forte au plus proche ; un point hors du carré y revient', () => {
    expect(partsDuPoint(0, 0)).toEqual([1, 0, 0, 0]);
    expect(partsDuPoint(1, 0)).toEqual([0, 1, 0, 0]);
    expect(partsDuPoint(0, 1)).toEqual([0, 0, 1, 0]);
    expect(partsDuPoint(4, 9)).toEqual([0, 0, 0, 1]);
    // Ceux de la maquette : 27, 39, 14 et 20 %.
    expect(partsDuPoint(0.59, 0.34).map((p) => Math.round(100 * p))).toEqual([27, 39, 14, 20]);
    expect(coinProche(partsDuPoint(0.4, 0.8))).toBe(2);
    expect(coinProche([0.25, 0.25, 0.25, 0.25])).toBe(0);
  });
});

describe('ce que Croiser mélange', () => {
  it('un réglage continu, sur sa jauge', () => {
    const [grave, aigu] = [regle({ 'filtre1.coupure': 100 }), regle({ 'filtre1.coupure': 10000 })];
    expect(entre(grave, aigu, 0.5).son.reglages['filtre1.coupure']).toBeCloseTo(1000, 3);
    const r = reglage('env_ampli.attaque');
    const attendu = deNorme(r, 0.75 * versNorme(r, 1) + 0.25 * versNorme(r, 900));
    const v = entre(regle({ [r.id]: 1 }), regle({ [r.id]: 900 }), 0.25).son.reglages[r.id];
    expect(v).toBeCloseTo(attendu, 4);
  });

  it('un choix, un accord, un nombre de voix : ceux du plus proche', () => {
    const [a, b] = [
      regle({ 'osc1.onde': 1, 'osc1.demi_tons': 0, 'osc1.unisson': 1, 'filtre1.type': 1 }),
      regle({ 'osc1.onde': 3, 'osc1.demi_tons': 12, 'osc1.unisson': 5, 'filtre1.type': 7 }),
    ];
    const vus = (s: FichierSon): number[] =>
      (['osc1.onde', 'osc1.demi_tons', 'osc1.unisson', 'filtre1.type'] as const).map((id) =>
        valeur(s.son.reglages, id),
      );
    expect(vus(entre(a, b, 0.49))).toEqual([1, 0, 1, 1]);
    expect(vus(entre(a, b, 0.51))).toEqual([3, 12, 5, 7]);
  });

  it('un oscillateur qu’un seul coin fait sonner monte avec ses réglages à lui', () => {
    for (const x of [0.2, 0.5, 0.8]) {
      const v = entre(nappe, riche, x).son.reglages;
      expect(v['melange.osc3']).toBeCloseTo(40 * x, 4);
      expect([v['osc3.demi_tons'], v['osc3.onde'], v['osc3.position'], v['osc3.unisson']]).toEqual([12, 5, 20, 5]);
    }
    // De même un filtre éteint, ou l'indice d'une FM que l'autre n'a pas.
    const eteint = regle({ 'filtre2.coupure': 50 });
    const allume = regle({ 'filtre2.actif': 1, 'filtre2.coupure': 700, 'filtre2.melange': 10, 'filtres.routage': 1 });
    const v = entre(eteint, allume, 0.3).son.reglages;
    expect(valeur(v, 'filtre2.actif')).toBe(1);
    expect(v['filtre2.coupure']).toBe(700);
    expect(v['filtre2.melange']).toBeCloseTo(3, 5);
  });

  it('un son et sa version poussée ont la même base : elle ne bouge pas de l’un à l’autre', () => {
    const v = entre(nappe, riche, 0.37).son.reglages;
    for (const [id, x] of Object.entries(nappe.son.reglages)) expect(v[id], id).toBe(x);
  });
});

describe('ce qui ne se mélange pas', () => {
  it('la chaîne d’effets réunit celles des coins, chaque effet pour sa part, dans un ordre qui ne bouge pas', () => {
    expect(effets(nappe)).toEqual([]);
    const v = entre(nappe, riche, 0.25);
    expect(effets(v)).toEqual(['exciteur', 'largeur', 'reverbe']);
    expect(v.effets[2]?.reglages['reverbe.melange']).toBeCloseTo(5, 5);
    expect(v.effets[2]?.reglages['reverbe.duree']).toBe(2400);
    // La basse a une saturation devant les trois mêmes : un seul de chaque, dans son ordre, où que soit le point.
    for (const [x, y] of [
      [0.1, 0.2],
      [0.6, 0.4],
      [0.9, 0.9],
    ] as const) {
      expect(effets(croisementBrut(COINS, x, y))).toEqual(['saturation', 'exciteur', 'largeur', 'reverbe']);
    }
  });

  it('un vibrato, qui remplace le son, arrive par sa profondeur : jamais à côté du son direct', () => {
    const tremble = ecrit({
      effets: [{ sorte: 'vibrato', reglages: { 'vibrato.profondeur': 40, 'vibrato.vitesse': 6 } }],
    });
    const v = entre(orgue, tremble, 0.25).effets[0]?.reglages ?? {};
    expect(valeur(v, 'vibrato.melange')).toBe(100);
    expect(v['vibrato.profondeur']).toBeCloseTo(10, 5);
    expect(v['vibrato.vitesse']).toBe(6);
  });

  it('au-delà de huit effets, ceux du plus proche restent, les plus lointains s’en vont', () => {
    const chaine = (sortes: readonly string[]): FichierSon => ecrit({ effets: sortes.map((sorte) => ({ sorte })) });
    const a = chaine(['saturation', 'chorus', 'echo', 'reverbe', 'compresseur']);
    const b = chaine(['pli', 'bits', 'flanger', 'phaser', 'limiteur']);
    expect(effets(entre(a, b, 0.2))).toHaveLength(8);
    expect(effets(entre(a, b, 0.2))).toEqual(expect.arrayContaining(effets(a)));
    expect(effets(entre(a, b, 0.8))).toEqual(expect.arrayContaining(effets(b)));
  });

  it('deux effets de la même sorte ne se confondent pas ; un effet éteint ne compte pas', () => {
    const deux = ecrit({
      effets: [
        { sorte: 'echo', reglages: { 'echo.retour': 20 } },
        { sorte: 'echo', reglages: { 'echo.retour': 80 } },
        { sorte: 'gel', reglages: { 'emplacement.actif': 0 } },
      ],
    });
    const un = ecrit({ effets: [{ sorte: 'echo', reglages: { 'echo.retour': 40 } }] });
    const v = entre(deux, un, 0.5);
    expect(effets(v)).toEqual(['echo', 'echo']);
    expect(v.effets.map((e) => e?.reglages['echo.retour'])).toEqual([30, 80, ...Array<undefined>(6).fill(undefined)]);
  });

  it('les fils se réunissent pour leur part, et suivent leur effet', () => {
    const lent = { 'lfo1.vitesse': 1 };
    const a = regle(lent, { fils: [fil('lfo1', 'filtre1.coupure', 40), fil('velocite', 'osc1.fin', 10)] });
    const b = regle(lent, { fils: [fil('lfo1', 'filtre1.coupure', 20)] });
    expect(fils(entre(a, b, 0.5))).toEqual([
      { source: 'lfo1', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 30 } },
      { source: 'velocite', cible: 'osc1.fin', reglages: { 'fil.quantite': 5 } },
    ]);
    // La réverbe de la nappe est au troisième emplacement ; derrière la saturation de la basse, au quatrième : la macro
    // « Espace » suit la sienne.
    const v = croisementBrut(COINS, 0.2, 0.1);
    expect(v.effets[3]?.sorte).toBe('reverbe');
    expect(v.son.fils.filter((f) => f?.source === 'macro3').map((f) => f?.cible)).toEqual(['reverbe.melange@3']);
    // Ce qui anime le troisième oscillateur d'un seul coin l'anime autant, si bas qu'il soit.
    const anime = entre(nappe, riche, 0.1).son.fils.find((f) => f?.cible === 'osc3.position');
    expect(anime?.reglages['fil.quantite']).toBe(12);
  });

  it('les macros, leurs noms et leurs fils sont ceux du plus proche', () => {
    const noms = (s: FichierSon): string[] => s.son.macros.map((m) => m.nom);
    const menes = (s: FichierSon): (string | undefined)[] =>
      s.son.fils.filter((f) => f?.source.startsWith('macro')).map((f) => f?.cible.split('@')[0]);
    for (const [x, qui] of [
      [0.3, nappe],
      [0.7, riche],
    ] as const) {
      const v = entre(nappe, riche, x);
      expect(noms(v)).toEqual(noms(qui));
      expect(menes(v)).toEqual(menes(qui));
    }
    // Du même nom, leurs valeurs se mêlent ; sinon, c'est la sienne.
    const [a, b] = [
      regle({}, { macros: [macro('Air', 20), macro('Grain', 10)] }),
      regle({}, { macros: [macro('Air', 60), macro('Halo', 90)] }),
    ];
    expect(entre(a, b, 0.25).son.macros.slice(0, 2)).toEqual([
      { nom: 'Air', reglages: { 'macro.valeur': 30 } },
      { nom: 'Grain', reglages: { 'macro.valeur': 10 } },
    ]);
  });

  it('un LFO dessiné vient avec son dessin', () => {
    const points = [
      [0, 1, 0],
      [0.5, 0, 0],
    ];
    const fils = [fil('lfo2', 'filtre1.coupure', 30)];
    const dessine = regle({ 'lfo2.forme': 7 }, { fils, dessins: { lfo2: points } });
    const sinus = regle({}, { fils });
    const vu = (x: number): unknown[] => {
      const v = entre(dessine, sinus, x).son;
      return [valeur(v.reglages, 'lfo2.forme'), v.dessins.lfo2];
    };
    expect(vu(0.4)).toEqual([7, points]);
    expect(vu(0.6)).toEqual([4, undefined]);
  });

  it('la fiche du plus proche, qui ne dit plus venir de la DS ni d’un autre', () => {
    expect(nappe.ds).not.toBe('');
    const loin = entre(riche, orgue, 0.2);
    expect([loin.nom, loin.ds, loin.pousseDe]).toEqual(['Nappe', '', '']);
    const v = entre(nappe, orgue, 0.8);
    expect([v.nom, v.famille, v.note, v.ds, v.pousseDe]).toEqual(['Orgue', 'solos', 60, '', '']);
  });

  it('quatre kits se croisent, fût à fût ; un kit et un instrument, non', () => {
    const kits: Coins = [kit(4), kit(5), kit(6), kit(0)];
    for (const [x, y] of [
      [0.2, 0.3],
      [0.5, 0.5],
      [0.9, 0.6],
    ] as const) {
      expect(fautesDuSon(croiser(kits, x, y))).toEqual([]);
    }
    expect(valeur(croiser(kits, 0.1, 0.1).futs?.[0] ?? {}, 'fut.modele')).toBe(4);
    // Un fût rejoué tel quel ne prend pas la couleur : la sienne ne dit rien aux autres.
    const [tel, couches] = [
      ecrit({ famille: 'kits', futs: [{ reglages: { 'fut.modele': 1, 'fut_couleur.volume': 20 } }] }),
      ecrit({ famille: 'kits', futs: [{ reglages: { 'fut.modele': 5, 'fut_couleur.volume': 80 } }] }),
    ];
    expect(entre(tel, couches, 0.6).futs?.[0]?.['fut_couleur.volume']).toBe(80);
    expect(() => croiser([kit(4), nappe, nappe, nappe], 0.5, 0.5)).toThrow(ErreurOperation);
    expect(() => croiser([kit(4), nappe, nappe, nappe], 0, 0)).toThrow(ErreurOperation);
  });
});

describe('mille points au hasard', () => {
  it('donnent tous un son valide', () => {
    const h = new Hasard(1);
    for (let k = 0; k < 1000; k++) {
      const { coins, x, y, nom } = auHasard(h, INSTRUMENTS);
      expect(fautesDuSon(croisementBrut(coins, x, y)), nom).toEqual([]);
    }
  });

  it('mesurés par le moteur, à ±3 LU de ce que donnent les coins', { timeout: PATIENCE }, () => {
    const h = new Hasard(3);
    const lufs = new Map(mesurer(ECRITS).map((m, i) => [ECRITS[i], m.lufs]));
    const tires = Array.from({ length: 16 }, () => {
      const coins: Coins = [h.un(ECRITS), h.un(ECRITS), h.un(ECRITS), h.un(ECRITS)];
      const [x, y] = [h.part(), h.part()];
      const vise = partsDuPoint(x, y).reduce((n, p, i) => n + p * (lufs.get(coins[i]) ?? NaN), 0);
      const nom = `${coins.map((c) => c.nom).join(', ')} en ${x.toFixed(3)} ; ${y.toFixed(3)}`;
      return { nom, vise, v: croiser(coins, x, y) };
    });
    expect(juger('Croiser, sons écrits', tires).hors).toEqual([]);
  });

  // Les sons d'usine se refont : ici, on veut qu'ils tombent juste en gros. Le compte à ±3 LU est au banc.
  it('par le moteur aussi, entre des sons d’usine', { timeout: PATIENCE }, () => {
    const h = new Hasard(3 + 1000 * GRAINE);
    const usines = new Map(INSTRUMENTS.map((s) => [sonDUsine(s.id), s.mesures.intensite]));
    const tires = Array.from({ length: A_MESURER }, () => {
      const t = auHasard(h, INSTRUMENTS);
      const vise = partsDuPoint(t.x, t.y).reduce((n, p, i) => n + p * (usines.get(t.coins[i] ?? orgue) ?? NaN), 0);
      return { nom: t.nom, vise, v: croiser(t.coins, t.x, t.y) };
    });
    const { moyenne, ecartType } = juger('Croiser', tires);
    expect(Math.abs(moyenne)).toBeLessThan(1);
    expect(ecartType).toBeLessThan(2);
  });
});

describe.runIf(ECOUTER)('à écouter : build/ecoute/croiser', () => {
  it('d’un son à sa version poussée, puis d’un coin à l’autre de quatre sons', { timeout: 120_000 }, () => {
    const pas = [0, 1, 2, 3, 4];
    const [simple, pousse, cloche, souffle] = [
      sonDUsine('nappes/choeur'),
      sonDUsine('nappes/choeur_pousse'),
      sonDUsine('cloches/verre_pousse'),
      sonDUsine('bruitages/souffle'),
    ];
    ecouter('croiser', [
      ...pas.map((k) => [`pousse_${k}`, croiser([simple, pousse, simple, pousse], k / 4, 0)] as const),
      ...pas.map(
        (k) => [`diagonale_${k}`, croiser([pousse, cloche, souffle, sonDUsine('solos/orgue')], k / 4, k / 4)] as const,
      ),
    ]);
  });
});
