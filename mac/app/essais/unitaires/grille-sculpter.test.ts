// Sculpter (S76), sans écran : les noms de ce qui bouge, l'équilibre des deux oscillateurs, les touches du clavier,
// le spectre derrière un filtre, ce que le fil dessine quand rien ne sonne.
import { describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { balayage } from '../../src/interface/ecrans/son/modulations';
import { bandeDe } from '../../src/interface/modes/tiroirs/son/sculpter/bande';
import { frappeDe } from '../../src/interface/modes/tiroirs/son/sculpter/kit';
import { premiereQuiMontre, sousLeDoigt, touchesDe } from '../../src/interface/modes/tiroirs/son/sculpter/clavier';
import {
  AXE,
  BARRES,
  barresDesRaies,
  barresMesurees,
  hzALaPlace,
  placeHz,
} from '../../src/interface/modes/tiroirs/son/sculpter/dessins/spectre';
import {
  dessiner,
  filtrer,
  harmoniques,
  salve,
  salveEtEffets,
  trace,
} from '../../src/interface/modes/tiroirs/son/sculpter/etages';
import {
  ceQueMene,
  combien,
  nomCourt,
  nomDeCible,
  nomDeSource,
  sourcesDe,
} from '../../src/interface/modes/tiroirs/son/sculpter/noms';
import { niveauxDe, partDuSecond } from '../../src/interface/modes/tiroirs/son/sculpter/pages/essentiel/equilibre';
import { BATTERIE, lireCible, reglageVise, type Fil, type Reglages, type Son } from '../../src/modele';
import { morceau } from './morceau';
import { SCULPTER } from '../../src/interface/textes/sculpter';

const fil = (source: string, cible: string, reglages: Reglages = {}): Fil => ({ source, cible, reglages });
/** Sans l'espace fine : on lit « +38 % ». */
const net = (t: string): string => t.replaceAll(/\s/g, ' ');

describe('ce qui bouge, en mots', () => {
  it('une source porte le nom que lui donnent les planches, sinon celui du registre', () => {
    expect(['lfo1', 'velocite', 'env_mod', 'note', 'macro3', 'suiveur'].map(nomDeSource)).toEqual([
      'LFO 1',
      SCULPTER.bouge.noms.velocite,
      SCULPTER.bouge.noms.env_mod,
      SCULPTER.bouge.noms.note,
      'Macro 3',
      'Follower',
    ]);
  });
  it('un but dit son module quand son nom ne suffit pas', () => {
    expect(
      ['filtre1.coupure', 'filtre2.coupure', 'echo.melange@1', 'tranche.volume', 'fut_corps.accord@1'].map(nomDeCible),
    ).toEqual(['Cutoff', 'Cutoff · Filter 2', 'Mix · Echo', 'Volume', 'Tune · Snare']);
    expect(['filtre1.reso', 'reverbe.melange@2', 'echo.retour@1'].map(nomCourt)).toEqual([
      'Reso',
      'Reverb',
      'Feedback',
    ]);
  });
  it('de combien : en part de la course, ou en hauteur', () => {
    const dit = (f: Fil): string => net(combien(f));
    expect(dit(fil('lfo1', 'filtre1.coupure', { 'fil.quantite': 38 }))).toBe('+38 %');
    expect(dit(fil('lfo1', 'filtre1.coupure', { 'fil.quantite': -7.5 }))).toBe('−7.5 %');
    expect(dit(fil('env_mod', 'osc1.fin', { 'fil.quantite': 700 / 48 }))).toBe('+7 st');
    expect(dit(fil('lfo1', 'osc1.fin', { 'fil.quantite': 34 / 48, 'fil.sens': 1 }))).toBe('±34 c');
    expect(dit(fil('lfo1', 'filtre1.coupure'))).toBe('0 %');
  });
  it('ce que mène une macro : ses fils, et ceux qu’elle dose', () => {
    const fils = [
      fil('macro1', 'filtre1.coupure'),
      null,
      fil('macro1', 'filtre1.reso'),
      fil('macro1', 'reverbe.melange@2'),
      fil('lfo2', 'osc1.fin', { 'fil.via': 1 }),
      fil('lfo2', 'osc2.fin', { 'fil.via': 1 }),
      fil('macro2', 'melange.bruit'),
    ];
    expect(ceQueMene(fils, 0)).toEqual(['Cutoff', 'Reso', 'Reverb', 'LFO 2']);
    expect(ceQueMene(fils, 1)).toEqual(['Noise']);
    expect(ceQueMene(fils, 7)).toEqual([]);
  });
  it('la batterie n’a ni LFO ni enveloppes ; les autres ont toutes les sources du registre', () => {
    expect(sourcesDe(true).mouvement).toEqual(['suiveur']);
    const { mouvement, jeu, macros } = sourcesDe(false);
    expect(new Set([...mouvement, ...jeu, ...macros]).size).toBe(21);
  });
  it('les sons du morceau : chaque fil a un nom et une dose', () => {
    morceau().pistes.forEach((p, tranche) => {
      for (const f of p.son.fils) {
        if (f === null || reglageVise(f.cible, tranche, 'fil') === null) continue;
        expect(nomDeCible(f.cible), f.cible).not.toBe(f.cible);
        expect(combien(f)).toMatch(/^([+−±]\d|0)/);
      }
    });
  });
});

describe('l’équilibre des deux premiers oscillateurs', () => {
  it('garde leur somme, et revient sur ses pas', () => {
    expect(partDuSecond(88, 12)).toBeCloseTo(12);
    expect(niveauxDe(12, 100)).toEqual([88, 12]);
    expect(niveauxDe(0, 100)).toEqual([100, 0]);
  });
  it('aucun ne passe 100 : ils baissent ensemble, l’équilibre reste', () => {
    const [un, deux] = niveauxDe(25, 200);
    expect(un).toBeCloseTo(100);
    expect(partDuSecond(un, deux)).toBeCloseTo(25);
  });
  it('deux oscillateurs muets : le premier seul', () => {
    expect(partDuSecond(0, 0)).toBe(0);
    expect(niveauxDe(40, 0)).toEqual([60, 40]);
  });
});

describe('le clavier d’essai', () => {
  const touches = touchesDe(59, 430, 40);
  it('vingt-deux blanches depuis un si, leurs noires devant', () => {
    expect(touches.filter((t) => !t.noire)).toHaveLength(22);
    expect(touches[0]?.note).toBe(59);
    expect(touches.filter((t) => t.noire).map((t) => t.note % 12)).not.toContain(0);
    expect(touches.find((t) => t.note === 61)?.noire).toBe(true);
  });
  it('sous le doigt : la noire d’abord, plus fort vers le bas', () => {
    const noire = touches.find((t) => t.note === 61);
    if (noire === undefined) throw new Error('pas de noire');
    expect(sousLeDoigt(touches, noire.x + 1, 5)?.note).toBe(61);
    expect(sousLeDoigt(touches, noire.x + 1, 38)?.note).toBe(60);
    expect(sousLeDoigt(touches, 5, 38)?.velocite).toBeGreaterThan(sousLeDoigt(touches, 5, 4)?.velocite ?? 0);
    expect(sousLeDoigt(touches, 5, 60)).toBeNull();
  });
  it('change d’octave pour montrer ce qui sonne, et ne bouge pas sinon', () => {
    expect(premiereQuiMontre(59, [64, 68])).toBe(59);
    expect(premiereQuiMontre(59, [])).toBe(59);
    expect(premiereQuiMontre(59, [36])).toBe(35);
    expect(premiereQuiMontre(35, [84])).toBe(59);
    for (let n = 0; n <= 127; n++)
      expect(
        touchesDe(premiereQuiMontre(59, [n]), 430, 40).some((t) => t.note === n),
        String(n),
      ).toBe(true);
  });
});

describe('derrière le filtre', () => {
  it('l’axe va de 20 Hz à 20 kHz, et revient', () => {
    expect([placeHz(AXE.min), placeHz(AXE.max)]).toEqual([0, 1]);
    expect(hzALaPlace(placeHz(3300))).toBeCloseTo(3300);
  });
  it('mesuré : la plus haute bande de chaque barre ; le silence n’en a aucune', () => {
    const bandes = Array.from({ length: 96 }, (_, i) => (i === 50 ? -6 : -200));
    const barres = barresMesurees(bandes);
    expect(barres).toHaveLength(BARRES);
    expect(Math.max(...barres)).toBeCloseTo(0.9);
    expect(barres.filter((b) => b > 0).length).toBeLessThanOrEqual(2);
  });
  it('dessiné : une raie dans la barre où elle tombe', () => {
    const barres = barresDesRaies([
      [1000, 0],
      [30_000, 0],
    ]);
    expect(barres.findIndex((b) => b > 0)).toBe(Math.floor(placeHz(1000) * BARRES));
    expect(barres.filter((b) => b > 0)).toHaveLength(1);
  });
});

describe('le fil, quand rien ne sonne', () => {
  const osc = {
    actif: true,
    onde: 0,
    torsion: 0,
    quantite: 0,
    table: 0,
    position: 0,
    demiTons: 0,
    fin: 0,
    unisson: 1,
    ecart: 0,
  };
  const env = {
    delai: 0,
    attaque: 10,
    palier: 0,
    declin: 100,
    maintien: 50,
    relache: 100,
    courbe: 0,
    courbe_attaque: 0,
    boucle: 0,
  };
  it('un passe-bas y retire les aigus', () => {
    const s = harmoniques([{ ...osc, niveau: 1 }]);
    const bas = { actif: true, type: 0, coupure: 300, reso: 0, voyelle: 0, bouche: 0, melange: 100 };
    const f = filtrer(s, [bas, { ...bas, actif: false }], false, 262);
    const rapport = (x: typeof s): number => (x.amplitude[9] ?? 0) / (x.amplitude[0] ?? 1);
    expect(rapport(f)).toBeLessThan(rapport(s) / 20);
    expect(Math.max(...dessiner(s, 160, 3).map(Math.abs))).toBeCloseTo(1);
  });
  it('les effets laissent quelque chose entre deux notes, l’ampli non', () => {
    const entre = (x: Float64Array): number => Math.max(...x.slice(140, 158).map(Math.abs));
    expect(entre(salve(env, 320))).toBeLessThan(entre(salveEtEffets(env, 320, 3)));
    expect(entre(salveEtEffets(env, 320, 0))).toBeCloseTo(entre(salve(env, 320)));
  });
  it('son tracé reste dans son cadre', () => {
    const y = [...trace([-1, 0, 1], 150, 28, 2, 3).matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(y).toEqual([25, 14, 3]);
  });
});

it('chaque fût du kit a sa forme : une onde pour un corps, des barres pour un bruit', () => {
  const futs = morceau().pistes[BATTERIE]?.futs ?? [];
  const sortes = futs.map((f, k) => frappeDe(k, f.reglages, 90, 30));
  expect(sortes).toHaveLength(8);
  expect(sortes[0]?.sorte).toBe('corps');
  expect(sortes.some((f) => f.sorte === 'bruit')).toBe(true);
  for (const f of sortes)
    for (const v of f.sorte === 'corps' ? f.points : f.barres) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  expect(reglage('fut.note').defaut).toBe(36);
});

describe('la bande d’un réglage mené par un fil', () => {
  const sonAvec = (tranche: number, ...fils: Fil[]): Son => {
    const son = morceau().pistes[tranche]?.son;
    if (son === undefined) throw new Error('pas de son');
    return { ...son, fils };
  };
  const pousse = { 'fil.quantite': 25 };

  it('un effet au deuxième emplacement, et lui seul', () => {
    const son = sonAvec(3, fil('macro1', 'echo.melange@2', pousse));
    const bande = bandeDe(son, 'echo.melange', 2, 40);
    expect(bande?.de).toBeCloseTo(0.4);
    expect(bande?.a).toBeCloseTo(0.65);
    // La macro est à 62 % : elle a fait 62 % du chemin.
    expect(bande?.ici).toBeCloseTo(0.4 + 0.25 * 0.62);
    expect(bandeDe(son, 'echo.melange', 0, 40)).toBeUndefined();
    expect(bandeDe(son, 'echo.melange', 1, 40)).toBeUndefined();
  });
  it('le deuxième fût, et lui seul', () => {
    const son = sonAvec(
      BATTERIE,
      fil('velocite', 'fut_couleur.volume@1', pousse),
      fil('velocite', 'fut_bruit.niveau@1'),
    );
    const bande = bandeDe(son, 'fut_couleur.volume', 1, 50);
    expect(bande?.de).toBeCloseTo(0.5);
    expect(bande?.a).toBeGreaterThan(0.5);
    expect(bandeDe(son, 'fut_couleur.volume', 0, 50)).toBeUndefined();
  });
  it('au rang 0, rien n’a bougé : ce que disait la loi de l’écran Son, sur tous les fils du morceau', () => {
    let vus = 0;
    for (const { son } of morceau().pistes)
      for (const f of son.fils) {
        if (f === null || lireCible(f.cible).rang !== 0) continue;
        const id = f.cible as IdReglage;
        const base = reglage(id).defaut;
        expect(bandeDe(son, id, 0, base), id).toEqual(balayage(son.fils, id, base, { modulations: null, son }));
        vus++;
      }
    expect(vus).toBeGreaterThan(20);
  });
});
