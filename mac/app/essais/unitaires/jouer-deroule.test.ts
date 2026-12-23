// Jouer, sans écran (S69) : lire le morceau ou la boucle, lancer une scène ; où l'on en est ; ce que tient le live ; ce
// que règle une colonne ; n'écouter qu'un fût ; les mesures de l'écran.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgDeroule, MsgPosition } from '../../src/gen/protocole';
import { atelier as lAtelier, Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { dureeDuMorceau, Live, live, mesuresDuMorceau, momentDe } from '../../src/interface/etat/live.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import {
  adresseDeColonne,
  COLONNES,
  dureesProposees,
  HUIT,
  joueDansLaScene,
  sEntend,
  sousTitre,
  type Colonne,
} from '../../src/interface/lieux/jouer/colonnes';
import { couper, estEntendue, estIsolee, isoler } from '../../src/interface/lieux/jouer/gestes';
import { ecrireIsoles, isolerLeFut, isolesDe, lireIsoles, rendreLesFuts } from '../../src/interface/lieux/jouer/isoler';
import { placer } from '../../src/interface/lieux/jouer/place';
import { JOUER } from '../../src/interface/textes/jouer';
import { appliquer, auMorceau, valeurDe, type Projet } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { cleDeTelemetrie } from '../../src/principal/telemetrie';
import { FausseHorloge } from './horloge';
import { morceau } from './morceau';

const DEMO = morceau();
const DEROULE: MsgDeroule = {
  type: 'deroule',
  lecture: 1,
  fini: 0,
  scene: 2,
  mesure: 2,
  mesures: 16,
  pas_scene: 40,
  suivante: 3,
  demandee: 0,
  reste: 14,
};
const POSITION: MsgPosition = {
  type: 'position',
  lecture: 1,
  mesure: 26,
  temps: 2,
  pas: 0,
  pas_morceau: 424,
  accord: 0,
  scene: 2,
  scene_suivante: 255,
  mesure_scene: 2,
  tempo: 124,
};

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

interface Monte {
  a: Atelier;
  pont: FauxPont;
  /** Ce qui est parti depuis la dernière fois. */
  partis(): MessageDeLInterface[];
}
async function monter(): Promise<Monte> {
  const h = new FausseHorloge();
  const [pont, m] = [new FauxPont(), new Magasin(h)];
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  await a.ouvrirImporte(DEMO);
  const partis = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  partis();
  return { a, pont, partis };
}

describe('lire le morceau', () => {
  it('« lire » lit la boucle ; là où un lieu mène le morceau, il lit ses scènes', async () => {
    const { a, pont, partis } = await monter();
    a.basculerLecture();
    expect(partis()).toEqual([{ type: 'transport', lecture: 1, mesure: 0 }]);
    pont.dire([{ ...POSITION, lecture: 0 }]);
    const rendre = a.menerLeMorceau();
    // Deux lieux se croisent (Jouer, Jouer complet) : le second mène encore quand le premier s'en va.
    const rendreAussi = a.menerLeMorceau();
    rendre();
    rendre();
    a.basculerLecture();
    expect(partis()).toEqual([{ type: 'lire_deroule', scene: 0, mesure: 0 }]);
    pont.dire([POSITION, DEROULE]);
    expect([a.joue, a.joueLeMorceau]).toEqual([true, true]);
    // Arrêter est le même geste partout.
    a.basculerLecture();
    expect(partis()).toEqual([{ type: 'transport', lecture: 0, mesure: 0 }]);
    pont.dire([
      { ...POSITION, lecture: 0 },
      { ...DEROULE, lecture: 0 },
    ]);
    expect([a.joue, a.joueLeMorceau]).toEqual([false, false]);
    rendreAussi();
    a.basculerLecture();
    expect(partis()).toEqual([{ type: 'transport', lecture: 1, mesure: 0 }]);
  });

  it('il repart d’où il s’est arrêté ; du début s’il est allé au bout, ou si la scène n’est plus là', async () => {
    const { a, pont, partis } = await monter();
    const arrete = (plus: Partial<MsgDeroule>): void =>
      pont.dire([
        { ...POSITION, lecture: 0 },
        { ...DEROULE, lecture: 0, ...plus },
      ]);
    const depart = (): MessageDeLInterface[] => {
      a.lireLeMorceau();
      return partis();
    };
    arrete({});
    expect(depart()).toEqual([{ type: 'lire_deroule', scene: 2, mesure: 2 }]);
    arrete({ scene: 5, fini: 1 });
    expect(depart()).toEqual([{ type: 'lire_deroule', scene: 0, mesure: 0 }]);
    arrete({ scene: 5 });
    a.faire({ op: 'retirer_scene', rang: 5 });
    partis();
    expect(depart()).toEqual([{ type: 'lire_deroule', scene: 0, mesure: 0 }]);
    // Un projet chargé après un déroulé : le moteur en redit un à zéro, sans une mesure.
    arrete({ scene: 0, mesure: 0, mesures: 0 });
    expect(a.reprise).toEqual({ scene: 0, mesure: 0 });
  });

  it('lancer une scène : à l’arrêt le morceau part d’elle ; en jouant elle attend, et se redemande pour l’annuler', async () => {
    const { a, pont, partis } = await monter();
    a.lancerScene(3);
    expect(partis()).toEqual([{ type: 'lire_deroule', scene: 3, mesure: 0 }]);
    pont.dire([POSITION, DEROULE]);
    expect(a.demandee).toBeNull();
    a.lancerScene(4);
    expect(partis()).toEqual([{ type: 'scene', scene: 4 }]);
    pont.dire([{ ...DEROULE, suivante: 4, demandee: 1 }]);
    expect(a.demandee).toBe(4);
    a.lancerScene(4);
    expect(partis()).toEqual([{ type: 'scene', scene: 4 }]);
    pont.dire([DEROULE]);
    expect(a.demandee).toBeNull();
    // Dans la boucle, c'est la position qui dit la scène demandée.
    pont.dire([
      { ...DEROULE, lecture: 0 },
      { ...POSITION, scene_suivante: 1 },
    ]);
    expect(a.demandee).toBe(1);
  });

  it('un autre projet, un moteur neuf : plus rien du déroulé d’avant', async () => {
    const { a, pont } = await monter();
    pont.dire([{ ...DEROULE, lecture: 0 }]);
    pont.reponse = 'abandonner';
    await a.nouveau();
    expect(a.deroule).toBeNull();
    pont.dire([DEROULE]);
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect([a.deroule, a.demandee]).toEqual([null, null]);
  });

  it('la télémétrie ne garde que le dernier déroulé d’une image à l’autre', () => {
    expect(cleDeTelemetrie(DEROULE)).toBe('deroule');
  });
});

describe('où l’on en est', () => {
  const debut = { scene: 0, mesure: 0 };
  it('dans le morceau : la scène, sa mesure, celle qui suit, ce qui reste', () => {
    expect(momentDe(DEMO, DEROULE, POSITION, debut)).toEqual({
      quoi: 'morceau',
      scene: 2,
      mesure: 3,
      mesures: 16,
      avance: 40 / 256,
      suivante: 3,
      demandee: false,
      reste: 14,
    });
    const fin = momentDe(DEMO, { ...DEROULE, scene: 5, suivante: 255 }, POSITION, debut);
    expect([fin.suivante, fin.demandee]).toEqual([null, false]);
  });
  it('dans la boucle : la scène tourne sur son cycle, rien ne suit qu’on n’ait demandé', () => {
    const m = momentDe(DEMO, null, { ...POSITION, scene: 0, mesure_scene: 10 }, debut);
    expect(m).toMatchObject({ quoi: 'boucle', scene: 0, mesure: 3, mesures: 8, suivante: null, demandee: false });
    expect(momentDe(DEMO, null, { ...POSITION, scene_suivante: 4 }, debut)).toMatchObject({
      suivante: 4,
      demandee: true,
    });
  });
  it('à l’arrêt : d’où l’on repartira', () => {
    const m = momentDe(DEMO, null, null, { scene: 2, mesure: 4 });
    expect(m).toMatchObject({ quoi: 'arret', scene: 2, mesure: 5, mesures: 16, avance: 0.25, suivante: 3 });
  });
  it('le morceau : 72 mesures, 2 min 19', () => {
    expect(mesuresDuMorceau(DEMO)).toBe(72);
    expect(dureeDuMorceau(DEMO)).toBeCloseTo(139.35, 2);
    expect(JOUER.morceau.duree(dureeDuMorceau(DEMO))).toBe('2 min 19');
    expect([JOUER.morceau.duree(45.9), JOUER.morceau.duree(60)]).toEqual(['45 s', '1 min 00']);
  });
});

describe('le live', () => {
  it('une dose de 0 à 1 par effet, dite au moteur à chaque changement', () => {
    const l = new Live();
    const dits: [string, number][] = [];
    l.auMoteur = (effet, dose) => dits.push([effet, dose]);
    l.doser('echo', 0.38);
    l.doser('echo', 0.38);
    l.doser('filtre', 4);
    l.doser('distorsion', NaN);
    expect(dits).toEqual([
      ['echo', 0.38],
      ['filtre', 1],
    ]);
    expect([l.doses.echo, l.doses.filtre, l.doses.distorsion]).toEqual([0.38, 1, 0]);
  });
  it('un pad tenu vaut 0,5, appuyer mène à 1, le lâcher le rend ; le dernier pris se nomme', () => {
    const l = new Live();
    l.tenir('hachoir');
    l.tenir('gel');
    expect([l.doses.hachoir, l.tenus]).toEqual([0.5, ['hachoir', 'gel']]);
    l.tenir('hachoir', 0.9);
    expect([l.doses.hachoir, l.tenus]).toEqual([0.9, ['hachoir', 'gel']]);
    l.lacher('gel');
    expect(l.tenus).toEqual(['hachoir']);
    l.doser('echo', 1);
    l.toutLacher();
    expect([l.tenus, l.doses.hachoir, l.doses.echo]).toEqual([[], 0, 1]);
    l.remettre();
    expect(Object.values(l.doses).every((d) => d === 0)).toBe(true);
  });
  it('rien n’en va au projet ; la banque des faders se garde avec l’écran', async () => {
    await lAtelier.nouveau();
    const avant = lAtelier.projet;
    live.doser('reverbe', 0.5);
    live.banque = 'panos';
    expect([lAtelier.projet === avant, lAtelier.modifie, lAtelier.aAnnuler]).toEqual([true, false, null]);
    expect(lAtelier.ecran).toMatchObject({ 'jouer.banque': 'panos' });
    lAtelier.noterEcran('jouer.banque', 'n’importe quoi');
    expect(live.banque).toBe('volumes');
    live.remettre();
  });
});

describe('les colonnes', () => {
  it('les cinq pistes puis les huit fûts ; ce que règle chacune', () => {
    expect(HUIT.map((c) => c.nom)).toEqual([
      'Accords',
      'Basse',
      'Arpège',
      'Mélodie',
      'Batterie',
      'Kick',
      'Caisse',
      'Charley',
    ]);
    expect(COLONNES).toHaveLength(13);
    expect(COLONNES[12]).toMatchObject({ nom: 'Ride', piste: 4, fut: 7, scene: 'scene.fut8' });
    expect(adresseDeColonne('volume', 6)).toEqual({ tranche: 4, rang: 1, id: 'fut_couleur.volume' });
    expect(HUIT.slice(0, 5).map((c) => sousTitre(DEMO, c))).toEqual(['Flûte', 'Reese', 'Chœur', 'Lead chant', 'Néon']);
    // L'Intro des maquettes : les accords, l'arpège, la batterie, le charley.
    expect(HUIT.map((c) => joueDansLaScene(DEMO, c, 0))).toEqual([true, false, true, false, true, false, false, true]);
  });
  it('un fût se tait avec sa piste', () => {
    const [kick, basse] = [HUIT[5], HUIT[1]];
    if (kick === undefined || basse === undefined) throw new Error('des colonnes manquent');
    expect(sEntend(kick, [true, true, true, true, true], [true])).toBe(true);
    expect(sEntend(kick, [true, true, true, true, false], [true])).toBe(false);
    expect(sEntend(kick, [true, true, true, true, true], [false])).toBe(false);
    expect(sEntend(basse, [true, false], [])).toBe(false);
  });
  it('les durées proposées vont par quatre ; une autre, venue de la DS, y garde sa place', () => {
    expect(dureesProposees(8).every((d) => d % 4 === 0)).toBe(true);
    expect(dureesProposees(6).slice(0, 3)).toEqual([4, 6, 8]);
  });
});

describe('n’écouter qu’un fût', () => {
  const muets = (p: Projet): number[] =>
    [0, 1, 2, 3, 4, 5, 6, 7].filter((rang) => valeurDe(p, { tranche: 4, rang, id: 'fut_jeu.muet' }) !== 0);
  const seule = (p: Projet): boolean => valeurDe(p, { tranche: 4, rang: 0, id: 'tranche.solo' }) !== 0;
  const TOM = appliquer(DEMO, { op: 'regler', adresse: { tranche: 4, rang: 5, id: 'fut_jeu.muet' }, valeur: 1 }).projet;

  it('la batterie seule, ses autres fûts coupés ; en sortir rend ce qui était coupé avant', () => {
    const un = isolerLeFut(TOM, lireIsoles(undefined), 0);
    const p1 = appliquer(TOM, un.operation).projet;
    expect([seule(p1), muets(p1)]).toEqual([true, [1, 2, 3, 4, 5, 6, 7]]);
    // Un deuxième s'ajoute, comme une piste.
    const deux = isolerLeFut(p1, lireIsoles(ecrireIsoles(un.garde)), 1);
    const p2 = appliquer(p1, deux.operation).projet;
    expect([deux.garde.futs, muets(p2)]).toEqual([
      [0, 1],
      [2, 3, 4, 5, 6, 7],
    ]);
    const p3 = appliquer(p2, rendreLesFuts(deux.garde).operation).projet;
    expect([seule(p3), muets(p3)]).toEqual([false, [5]]);
  });
  it('ce qu’on a gardé ne compte que si le projet y répond encore', () => {
    const { garde } = isolerLeFut(DEMO, lireIsoles(null), 0);
    expect(isolesDe(DEMO, garde).futs).toEqual([]);
    expect(lireIsoles({ futs: 'tous', coupes: [99, 2], seule: 1 })).toEqual({ futs: [], coupes: [2], seule: false });
  });
});

describe('isoler, par les gestes de l’écran', () => {
  const v = (rang: number, id: 'fut_jeu.solo' | 'fut_jeu.muet' | 'tranche.solo'): number =>
    lAtelier.valeur({ tranche: 4, rang, id });
  const colonnes = (): Colonne[] => {
    const c = [HUIT[1], HUIT[4], HUIT[5], HUIT[6]].filter((x) => x !== undefined);
    if (c.length !== 4) throw new Error('des colonnes manquent');
    return c;
  };
  it('un fût a son réglage : une écriture, une annulation, et les coupures n’en bougent pas', async () => {
    await lAtelier.ouvrirImporte(DEMO);
    const [basse, batterie, kick, caisse] = colonnes() as [Colonne, Colonne, Colonne, Colonne];
    const etat = (f: (c: Colonne) => boolean): boolean[] => [basse, batterie, kick, caisse].map(f);
    couper(kick);
    isoler(kick);
    expect([v(0, 'fut_jeu.solo'), v(0, 'fut_jeu.muet'), v(1, 'fut_jeu.muet'), v(0, 'tranche.solo')]).toEqual([
      1, 1, 0, 0,
    ]);
    expect(etat(estIsolee)).toEqual([false, true, true, false]);
    // Même coupé, c'est lui qu'on entend, et lui seul.
    expect(etat(estEntendue)).toEqual([false, true, true, false]);
    isoler(caisse);
    isoler(basse);
    expect(etat(estEntendue)).toEqual([true, true, true, true]);
    lAtelier.annuler();
    lAtelier.annuler();
    lAtelier.annuler();
    expect(etat(estIsolee)).toEqual([false, false, false, false]);
    expect(etat(estEntendue)).toEqual([true, true, false, true]);
  });
  it('le casque de la batterie quitte ses fûts d’un coup', async () => {
    await lAtelier.ouvrirImporte(DEMO);
    const [basse, batterie, kick, caisse] = colonnes() as [Colonne, Colonne, Colonne, Colonne];
    isoler(kick);
    isoler(caisse);
    isoler(batterie);
    expect([basse, batterie, kick, caisse].map(estIsolee)).toEqual([false, false, false, false]);
    lAtelier.annuler();
    expect([v(0, 'fut_jeu.solo'), v(1, 'fut_jeu.solo')]).toEqual([1, 1]);
    isoler(batterie);
    isoler(batterie);
    expect([v(0, 'tranche.solo'), estEntendue(basse), estEntendue(kick)]).toEqual([1, false, true]);
  });
});

describe('la place', () => {
  it('à 1440 × 900 : les mesures des maquettes', () => {
    expect(placer(1132, 818)).toEqual({ colonne: 100, scenes: 228, rangee: 40, fader: 168 });
  });
  it.each([
    [880, 686],
    [1132, 678],
    [980, 726],
    [1612, 1018],
    [2200, 1300],
  ])('dans %i × %i, tout tient', (l, h) => {
    const p = placer(l, h);
    expect(8 * p.colonne + 7 * 8 + 16 + p.scenes).toBeLessThanOrEqual(l - 32);
    expect(174 + 8 * p.rangee + 56 + p.fader).toBeLessThanOrEqual(h - 32);
    expect(p.colonne).toBeGreaterThanOrEqual(70);
    expect(p.fader).toBeGreaterThanOrEqual(120);
  });
  it('un départ de scène est au registre, dans l’ordre de l’écran', () => {
    expect(JOUER.moment.departs).toHaveLength(3);
    expect(valeurDe(DEMO, auMorceau('morceau.depart'))).toBe(0);
  });
});
