// Le socle de l'établi (S410), sans fenêtre : la mise en page contre les mesures des planches de la maquette, les lois
// d'une brique, ce qu'une section donne au socle, l'état gardé avec le morceau, et les règles de ses fichiers.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import donnees from '../../../maquettes/etabli/donnees.json';
import { deNorme, reglage, versNorme } from '../../src/gen/registre';
import {
  DALLE,
  margeDe,
  moletteSous,
  motSous,
  parChoix,
  suivant,
  surLaDalle,
  tourner,
} from '../../src/interface/etabli/brique';
import { cleDeLaPlace, ecranVu, enBas, serieDe, type Place } from '../../src/interface/etabli/places';
import { CIBLE, COURT, estCourt, mesurer, ongletCourt, TAILLES, type Fenetre } from '../../src/interface/etabli/taille';
import { Annulation } from '../../src/interface/etabli/defaire';
import { Atelier, atelier } from '../../src/interface/etat/atelier.svelte';
import { Etabli, etabli, SECTIONS } from '../../src/interface/etat/etabli.svelte';
import { ETABLI } from '../../src/interface/textes/etabli';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { auMorceau, ecrireProjet, lireProjet } from '../../src/modele';
import { FausseHorloge } from './horloge';

const APP = join(import.meta.dirname, '..', '..');
const ICI = join(APP, 'src', 'interface', 'etabli');

describe('la mise en page : « mesurer() » de la maquette, recopiée', () => {
  /** Ce qu'il y a sur la page d'une planche : les pistes du morceau, le fil du son et ses étapes. */
  const quoiDe = (p: (typeof donnees.planches)[number]) => ({
    pistes: p.nom.startsWith('Eight') ? 8 : donnees.morceau.pistes.length,
    etapes: p.section === 'SOUND' ? (p.nom.startsWith('Kit') ? 5 : 6) : 0,
    compose: p.section === 'COMPOSE',
  });
  const fenetreDe = (taille: string): Fenetre => {
    const t = (donnees.tailles as Record<string, Fenetre>)[taille];
    if (t === undefined) throw new Error(`pas de taille « ${taille} »`);
    return t;
  };

  it('les 47 planches : la largeur d’un écran, les écarts, les colonnes, l’étagère, au point près', () => {
    expect(donnees.planches).toHaveLength(47);
    for (const p of donnees.planches) {
      const m = mesurer(fenetreDe(p.taille), quoiDe(p));
      expect(
        {
          ecran: m.ecran,
          largeur: m.largeur,
          ecart: m.ecart,
          entre: m.entre,
          legende: m.legende,
          colonnes: m.colonnes,
          etagere: m.etagere,
        },
        p.nom,
      ).toEqual(p.mesures);
    }
  });

  it('la ligne du haut, la colonne des pistes, les onglets du son et la bande tombent où la page de la maquette les met', () => {
    for (const p of donnees.planches) {
      const m = mesurer(fenetreDe(p.taille), quoiDe(p));
      const z = p.zones;
      expect(Math.abs((z.titre[3] ?? NaN) - m.haut), `${p.nom} : la ligne du haut`).toBeLessThanOrEqual(1);
      expect(Math.abs((z.pistes[2] ?? NaN) - m.pistes.colonne), `${p.nom} : la colonne des pistes`).toBeLessThanOrEqual(
        1,
      );
      if (z.onglets !== null && m.facon !== 'court') expect(m.onglet.h, `${p.nom} : les onglets`).toBe(z.onglets[3]);
      // Une feuille ouverte à la place des écrans change ce qui reste à la bande d'un téléphone.
      if (z.bande !== null && p.feuille === null)
        expect(Math.abs((z.bande[3] ?? NaN) - m.bande.h), `${p.nom} : la bande`).toBeLessThanOrEqual(1);
    }
  });

  it('trois façons de tenir : l’iPhone à l’horizontal, deux écrans par rangée, l’un sous l’autre ; l’étagère à 2100', () => {
    const f = (t: Fenetre): string => mesurer(t, { pistes: 5 }).facon;
    expect([f(TAILLES.iphone), f(TAILLES.ipad), f(TAILLES.mac), f(TAILLES.grand), f(TAILLES.debout)]).toEqual([
      'court',
      'couche',
      'couche',
      'couche',
      'debout',
    ]);
    expect(estCourt(TAILLES.iphone)).toBe(true);
    expect(mesurer({ largeur: 2099, hauteur: 1175 }, { pistes: 5 }).etagere).toBe(0);
    expect(mesurer({ largeur: 2100, hauteur: 1175 }, { pistes: 5 }).etagere).toBeGreaterThan(0);
    expect(mesurer(TAILLES.grand, { pistes: 5 }).surEtagere).toBeGreaterThanOrEqual(1);
    // Un téléphone tenu debout n'a pas de mise en page à lui : il prend « debout », et rien ne casse.
    const tenuDebout = mesurer({ largeur: 390, hauteur: 844 }, { pistes: 5 });
    expect([tenuDebout.facon, tenuDebout.colonnes]).toEqual(['debout', 1]);
  });

  /** Les téléphones de la maquette, à l'horizontal : un 14 Pro, ses marges, un mini, un SE, un Pro Max. */
  const TELEPHONES: readonly Fenetre[] = [
    TAILLES.iphone,
    { largeur: 734, hauteur: 372 },
    { largeur: 712, hauteur: 354 },
    { largeur: 667, hauteur: 375 },
    { largeur: 932, hauteur: 430 },
  ];

  it('sur un téléphone, de une à huit pistes : tout tient dans la hauteur, et rien sous 44 points', () => {
    for (const fenetre of TELEPHONES) {
      for (let pistes = 0; pistes <= 8; pistes++) {
        for (const etapes of [0, 5, 6]) {
          const m = mesurer(fenetre, { pistes, etapes });
          const ou = `${fenetre.largeur} × ${fenetre.hauteur}, ${pistes} pistes, ${etapes} étapes`;
          expect(m.facon, ou).toBe('court');
          expect(m.haut, ou).toBe(CIBLE);
          // Les pistes : en colonne, deux colonnes au-delà de cinq ; chacune sous le doigt, le « + » aussi.
          expect(m.pistes.double, ou).toBe(pistes > 5);
          expect(Math.min(m.pistes.h, m.pistes.l, m.pistes.plus), ou).toBeGreaterThanOrEqual(CIBLE);
          const rangs = m.pistes.double ? Math.ceil((pistes + 1) / 2) : pistes + 1;
          expect(rangs * m.pistes.h + (rangs - 1) * m.pistes.ecart, ou).toBeLessThanOrEqual(
            fenetre.hauteur - m.haut - COURT.bas,
          );
          // Le lieu : le fil du son, la ligne des noms, deux écrans, la bande.
          const dessus = (etapes > 0 ? COURT.haut + m.entre : 0) + (COURT.noms - m.entre + 2) + m.entre;
          expect(dessus + m.ecran / 2 + m.entre + m.bande.h, ou).toBeLessThanOrEqual(
            fenetre.hauteur - m.haut - COURT.bas,
          );
          expect(m.bande.h, ou).toBeGreaterThanOrEqual(COURT.bandeMin);
          expect(m.bande.h, ou).toBeLessThanOrEqual(COURT.bandeMax);
          // Deux écrans côte à côte, sans sortir de la page.
          expect(m.pistes.colonne + 2 * m.ecart + m.largeur, ou).toBeLessThanOrEqual(fenetre.largeur);
          expect(m.largeur, ou).toBe(2 * m.ecran + m.ecart);
          expect(m.bande.touches * CIBLE, ou).toBeLessThanOrEqual(m.largeur);
        }
      }
    }
  });

  it('ailleurs, de zéro à huit pistes : les écrans, leurs noms et la bande tiennent dans le lieu', () => {
    for (const fenetre of [TAILLES.ipad, TAILLES.debout, TAILLES.mac, TAILLES.grand, { largeur: 1024, hauteur: 768 }]) {
      for (let pistes = 0; pistes <= 8; pistes++) {
        for (const etapes of [0, 5, 6]) {
          for (const doigt of [false, true]) {
            const m = mesurer(fenetre, { pistes, etapes, doigt });
            const ou = `${fenetre.largeur} × ${fenetre.hauteur}, ${pistes} pistes, ${etapes} étapes`;
            const rangees = 4 / m.colonnes;
            const lieu = Math.round(fenetre.hauteur - m.haut) - 22;
            const son = etapes > 0;
            // Au son, une étape a deux écrans ; ailleurs, une section en a quatre.
            const ecrans = son ? 2 / m.colonnes : rangees;
            const haut =
              (son ? m.tete + m.onglet.h + 2 * m.entre : 0) +
              ecrans * (m.legende + m.ecran / 2) +
              (ecrans - 1) * m.entre +
              m.entre +
              m.bande.h;
            expect(haut, ou).toBeLessThanOrEqual(lieu + 1);
            expect(
              m.pistes.colonne + 2 * m.ecart + m.largeur + (m.etagere > 0 ? m.etagere + m.ecart : 0),
              ou,
            ).toBeLessThanOrEqual(fenetre.largeur + 1);
            // Les pistes et leur « + » tiennent dans leur colonne.
            expect(pistes * (m.pistes.h + m.pistes.ecart) + m.pistes.plus, ou).toBeLessThanOrEqual(
              fenetre.hauteur - m.haut - 22 + 1,
            );
            if (doigt) expect(Math.min(m.pistes.h, m.pistes.plus), ou).toBeGreaterThanOrEqual(40);
            if (doigt) expect(m.pistes.plus, ou).toBeGreaterThanOrEqual(CIBLE);
          }
        }
      }
    }
  });

  it('à PICK, debout et à l’étroit, les familles prennent deux lignes : les écrans leur laissent une légende', () => {
    const [sans, avec] = [false, true].map((familles) => mesurer(TAILLES.debout, { pistes: 5, etapes: 6, familles }));
    if (sans === undefined || avec === undefined) throw new Error('deux tailles');
    expect([sans.deuxLignes, avec.deuxLignes]).toEqual([false, true]);
    // Deux écrans l'un sous l'autre, chacun deux fois moins haut que large : une légende de moins à se partager.
    expect(sans.ecran - avec.ecran).toBe(sans.legende);
    // La page tient toujours : le fil, la ligne double, deux écrans, la bande.
    const haut = (m: typeof avec, lignes: number): number =>
      m.tete + m.onglet.h + lignes * m.legende + 2 * (m.ecran / 2) + 4 * m.entre + m.bande.h;
    expect(haut(avec, 2)).toBeLessThanOrEqual(Math.round(TAILLES.debout.hauteur - avec.haut) - 22 + 1);
    // Ailleurs, une seule ligne : couché, sur un téléphone, ou hors du son.
    for (const f of [TAILLES.ipad, TAILLES.mac, TAILLES.grand, TAILLES.iphone])
      expect(mesurer(f, { pistes: 5, etapes: 6, familles: true }).deuxLignes).toBe(false);
    expect(mesurer(TAILLES.debout, { pistes: 5, familles: true }).deuxLignes).toBe(false);
  });

  it('sur un téléphone, un onglet prend ce que le nom du son et ses mots laissent ; sous 44 points, il faut serrer', () => {
    const m = mesurer(TAILLES.iphone, { pistes: 5, etapes: 6 });
    // La planche : six onglets sur 468 points, entre AMBRE et VARY.
    const laisse = donnees.planches.find((p) => p.nom === 'SoundIphone')?.zones.onglets?.[2] ?? 0;
    const o = ongletCourt(m.largeur, m.largeur - laisse - 6, 6);
    expect(o.serre).toBe(false);
    expect(o.l).toBeGreaterThanOrEqual(CIBLE);
    expect(6 * o.l + 5 * 6).toBeLessThanOrEqual(laisse);
    expect(ongletCourt(m.largeur, 430, 6)).toEqual({ l: 40, serre: true });
  });
});

describe('une brique, sans écran', () => {
  const coupure = reglage('filtre1.coupure');
  const onde = reglage('osc1.onde');
  const demiTons = reglage('osc1.demi_tons');

  it('un nombre tourne d’un centième de sa course par cran, le long de sa courbe, sans jamais sortir de ses bornes', () => {
    const v = 1000;
    const plus = tourner(coupure, v, 1);
    expect(versNorme(coupure, plus) - versNorme(coupure, v)).toBeCloseTo(0.01, 6);
    expect(tourner(coupure, v, -1)).toBeLessThan(v);
    // Cent crans : toute la course, et pas un de plus.
    expect(tourner(coupure, coupure.min, 100)).toBeCloseTo(coupure.max, 6);
    expect(tourner(coupure, coupure.min, 500)).toBeCloseTo(coupure.max, 6);
    expect(tourner(coupure, coupure.max, -500)).toBeCloseTo(coupure.min, 6);
    // Dix crans dans un sens puis dans l'autre : la même valeur, à l'arrondi du calcul près.
    expect(tourner(coupure, tourner(coupure, v, 10), -10)).toBeCloseTo(v, 6);
    expect(deNorme(coupure, 0.5)).toBeGreaterThan(coupure.min);
  });

  it('un choix avance d’un par cran et par toucher, et revient au premier après le dernier ; un entier compte un par un', () => {
    expect(onde.genre).toBe('choix');
    expect(parChoix(onde)).toBe(true);
    expect(parChoix(coupure)).toBe(false);
    expect(tourner(onde, onde.min, 1)).toBe(onde.min + 1);
    expect(tourner(onde, onde.max, 3)).toBe(onde.max);
    expect(tourner(onde, onde.min, -1)).toBe(onde.min);
    expect(suivant(onde, onde.max)).toBe(onde.min);
    expect(suivant(onde, onde.min)).toBe(onde.min + 1);
    expect(demiTons.genre).toBe('entier');
    expect(tourner(demiTons, 0, 1)).toBe(1);
    expect(tourner(demiTons, 0, -2)).toBe(-2);
    expect(tourner(demiTons, demiTons.max, 1)).toBe(demiTons.max);
  });

  it('la molette sous le doigt : celle dont on touche le nom ou la valeur, sinon celle de la colonne', () => {
    const molettes = [{ nom: 'CUTOFF' }, { nom: 'TYPE', choix: ['LP', 'HP'] }, { nom: '' }, { nom: 'NOISE' }];
    const noms = molettes.map((m) => m.nom);
    const v = [70, 1, 0, 14];
    const mots = [
      { x: 2, y: 40, l: 24, h: 5, s: 'CUTOFF' },
      { x: 70, y: 10, l: 9, h: 5, s: 'HP' },
      { x: 100, y: 50, l: 8, h: 9, s: '14' },
    ];
    // Son nom, où qu'il soit sur la dalle.
    expect(moletteSous(molettes, noms, v, mots, 10, 42)).toBe(0);
    // La valeur d'un choix, écrite ailleurs que dans sa colonne.
    expect(moletteSous(molettes, noms, v, mots, 72, 12)).toBe(1);
    // Un nombre : la molette de sa colonne.
    expect(moletteSous(molettes, noms, v, mots, 103, 54)).toBe(3);
    // Rien d'écrit sous le doigt : la colonne, si l'on vise large ; sinon aucune.
    expect(moletteSous(molettes, noms, v, mots, 40, 30)).toBe(1);
    expect(moletteSous(molettes, noms, v, mots, 40, 30, false)).toBe(-1);
    // Une molette sans nom ne se règle pas.
    expect(moletteSous(molettes, noms, v, mots, 80, 30)).toBe(-1);
    expect(motSous(mots, 0.5, 41)?.s).toBe('CUTOFF');
    expect(motSous(mots, 60, 30)).toBeUndefined();
  });

  it('de la page à la dalle : le noir du bord ne compte pas', () => {
    const l = 336;
    const m = margeDe(l);
    expect(m).toBe(8);
    expect(surLaDalle(m, m / 2, l, l / 2, m)).toEqual([0, 0]);
    expect(surLaDalle(l - m, l / 2 - m / 2, l, l / 2, m)).toEqual([DALLE.l, DALLE.h]);
    expect(surLaDalle(l / 2, l / 4, l, l / 2, m)).toEqual([DALLE.l / 2, DALLE.h / 2]);
  });
});

describe('ce qu’une section donne au socle', () => {
  const place: Place = {
    ecrans: [
      { id: 'a', noms: ['MASTER'] },
      { id: 'b', noms: ['ECHO'] },
    ],
  };

  it('une série : des noms qui commencent par le même mot', () => {
    expect(serieDe(['OSC 1', 'OSC 2', 'OSC 3'])).toEqual({ mot: 'OSC', suites: ['1', '2', '3'] });
    expect(serieDe(['Tracks 1-4', 'Tracks 5-8'])).toEqual({ mot: 'Tracks', suites: ['1-4', '5-8'] });
    expect(serieDe(['AMP', 'FILTER', 'MOD'])).toBeNull();
    expect(serieDe(['BODY'])).toBeNull();
  });
  it('une place partagée montre l’écran de son volet, et jamais rien d’autre', () => {
    expect(ecranVu(place, 1)?.id).toBe('b');
    expect(ecranVu(place, 7)?.id).toBe('b');
    expect(ecranVu(place, -1)?.id).toBe('a');
    expect(ecranVu({ ecrans: [] }, 0)).toBeUndefined();
    expect(cleDeLaPlace('mix', 3)).toBe('mix.3');
  });
  it('la bande : les touches ou les fûts, les scènes en LIVE et en SONG, les pistes en MIX', () => {
    expect([
      enBas('sound', false),
      enBas('compose', true),
      enBas('mix', true),
      enBas('live', false),
      enBas('song', true),
    ]).toEqual(['touches', 'futs', 'pistes', 'scenes', 'scenes']);
  });
});

describe('l’état « etabli »', () => {
  beforeEach(async () => {
    await atelier.nouveau();
    etabli.fermer();
  });

  it('un morceau neuf s’ouvre au son, à la première étape, chaque place à son premier écran', () => {
    expect([etabli.section, etabli.etape, etabli.choix]).toEqual(['sound', 'pick', null]);
    expect([etabli.quelDe('iris'), etabli.voletDe('mix.3'), etabli.rangeeDe('mix')]).toEqual([0, 0, 0]);
    expect(SECTIONS).toEqual(['song', 'compose', 'sound', 'mix', 'live']);
    expect(Object.keys(ETABLI.sections)).toEqual([...SECTIONS]);
  });

  it('la section, l’étape, lequel, le volet et la rangée se gardent avec le morceau, sans le dire modifié', () => {
    const modifie = atelier.modifie;
    const annulable = atelier.aAnnuler;
    etabli.aller('mix');
    etabli.passerA('tone');
    etabli.regler('iris', 1);
    etabli.amenerLeVolet('mix.3', 2);
    etabli.amener('mix', 1);
    expect([
      etabli.section,
      etabli.etape,
      etabli.quelDe('iris'),
      etabli.voletDe('mix.3'),
      etabli.rangeeDe('mix'),
    ]).toEqual(['mix', 'tone', 1, 2, 1]);
    // Rien de cela ne s'annule ni ne dit le morceau changé.
    expect([atelier.modifie, atelier.aAnnuler]).toEqual([modifie, annulable]);
    const relu = lireProjet(ecrireProjet({ ...atelier.projet, ecran: atelier.ecran }));
    expect(relu.ecran['etabli.section']).toBe('mix');
    expect(relu.ecran['etabli.etapes']).toEqual({ inst: 'tone', kit: 'pick' });
    expect(relu.ecran['etabli.quel']).toEqual({ iris: 1 });
    expect(relu.ecran['etabli.volet']).toEqual({ 'mix.3': 2 });
    expect(relu.ecran['etabli.feuille']).toEqual({ mix: 1 });
    // Un autre lecteur du même état lit la même chose : il est au morceau, pas à l'objet.
    expect(new Etabli().section).toBe('mix');
  });

  it('ce qu’un fichier dit de travers vaut le défaut', () => {
    atelier.noterEcran('etabli.section', 'ailleurs');
    atelier.noterEcran('etabli.etapes', { inst: 3 });
    atelier.noterEcran('etabli.quel', { iris: -2 });
    atelier.noterEcran('etabli.volet', ['mix']);
    atelier.noterEcran('etabli.feuille', { mix: 1.5 });
    expect([
      etabli.section,
      etabli.etape,
      etabli.quelDe('iris'),
      etabli.voletDe('mix'),
      etabli.rangeeDe('mix'),
    ]).toEqual(['sound', 'pick', 0, 0, 0]);
  });

  it('ce qui s’ouvre à la place des écrans se referme en le redemandant, et en changeant de section, d’étape ou de rangée', () => {
    etabli.ouvrir('pistes');
    expect(etabli.choix).toBe('pistes');
    etabli.ouvrir('plan');
    expect(etabli.choix).toBe('plan');
    etabli.ouvrir('plan');
    expect(etabli.choix).toBeNull();
    for (const partir of [() => etabli.aller('live'), () => etabli.passerA('shape'), () => etabli.amener('live', 1)]) {
      etabli.ouvrir('pistes');
      partir();
      expect(etabli.choix).toBeNull();
    }
    // Amener un volet ou choisir lequel ne ferme rien : c'est un autre écran de la même page.
    etabli.ouvrir('pistes');
    etabli.amenerLeVolet('live.0', 1);
    etabli.regler('iris', 1);
    expect(etabli.choix).toBe('pistes');
  });
});

describe('défaire et refaire, sur l’établi', () => {
  const tempo = auMorceau('morceau.tempo');
  /** Un atelier devant un moteur (faux) qui répond : sans lui, rien ne s'entendrait, et rien ne serait proposé. */
  async function ouvert(): Promise<{ a: Atelier; fil: Annulation }> {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    const m = new Magasin(new FausseHorloge());
    const pont = new FauxPont();
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await a.nouveau();
    return { a, fil: new Annulation(a) };
  }
  afterEach(() => void vi.unstubAllGlobals());

  it('pendant que l’app propose quelque chose, défaire le retire et rien d’autre ; le geste d’avant attend le coup suivant', async () => {
    const { a, fil } = await ouvert();
    const depart = a.valeur(tempo);
    expect([fil.aDefaire, fil.aRefaire]).toEqual([false, false]);
    a.regler(tempo, 140);
    expect([fil.aDefaire, fil.aRefaire]).toEqual([true, false]);
    a.essayer({ op: 'regler', adresse: tempo, valeur: 90 });
    expect(a.essai).not.toBeNull();
    fil.defaire();
    // Ce qui était proposé s'en va ; le tempo qu'on avait réglé reste, et se défait au coup d'après.
    expect([a.essai, a.valeur(tempo), fil.aDefaire]).toEqual([null, 140, true]);
    fil.defaire();
    expect([a.valeur(tempo), fil.aDefaire, fil.aRefaire]).toEqual([depart, false, true]);
    fil.refaire();
    expect(a.valeur(tempo)).toBe(140);
  });

  it('une proposition seule allume la flèche qui défait ; celle qui refait ne paraît pas, et ⇧⌘Z attend', async () => {
    const { a, fil } = await ouvert();
    const depart = a.valeur(tempo);
    a.regler(tempo, 140);
    a.annuler();
    expect([fil.aDefaire, fil.aRefaire]).toEqual([false, true]);
    a.essayer({ op: 'regler', adresse: tempo, valeur: 90 });
    expect([fil.aDefaire, fil.aRefaire]).toEqual([true, false]);
    // Refaire ne fait rien tant qu'elle propose : la proposition reste, le geste défait aussi.
    fil.refaire();
    expect([a.essai !== null, a.valeur(tempo)]).toEqual([true, depart]);
    fil.defaire();
    expect([a.essai, fil.aDefaire, fil.aRefaire]).toEqual([null, false, true]);
    fil.refaire();
    expect(a.valeur(tempo)).toBe(140);
  });
});

describe('les règles de ses fichiers', () => {
  const fichiers = readdirSync(ICI, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(svelte|ts|css)$/.test(f))
    .map((f) => [f, readFileSync(join(ICI, f), 'utf8')] as const);
  const sansCommentaires = (texte: string): string => texte.replaceAll(/\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');

  it('aucune couleur ailleurs que dans etabli.css ; le noir d’une toile, c’est un cache', () => {
    expect(fichiers.length).toBeGreaterThan(15);
    for (const [nom, texte] of fichiers) {
      if (nom === 'etabli.css' || nom === 'toile.ts') continue;
      expect(sansCommentaires(texte).match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [], nom).toEqual([]);
    }
    // Et ses teintes sont celles de la maquette.
    const style = readFileSync(join(APP, '..', '..', 'outils', 'maquettes_etabli', 'style.css'), 'utf8');
    const css = readFileSync(join(ICI, 'etabli.css'), 'utf8');
    for (const [maquette, ici] of [
      ['--fond', '--etabli-fond'],
      ['--fil', '--etabli-fil'],
      ['--vif', '--etabli-vif'],
    ] as const) {
      const lue = new RegExp(`${maquette}: (#[0-9a-f]+)`).exec(style)?.[1];
      expect(lue).toBeDefined();
      expect(new RegExp(`${ici}: (#[0-9a-f]+)`).exec(css)?.[1], ici).toBe(lue);
    }
  });

  it('aucun mot écrit dans un écran : les textes sont dans textes/etabli*.ts', () => {
    for (const [nom, texte] of fichiers) {
      if (!nom.endsWith('.svelte')) continue;
      // Le gabarit : ce qui suit le dernier script. Ni texte entre deux balises, ni étiquette écrite en dur.
      const gabarit = sansCommentaires(texte.slice(texte.lastIndexOf('</script>') + 9).replace(/<style>[\s\S]*$/, ''));
      expect(gabarit.match(/>[^<>{}]*[A-Za-z]{2,}[^<>{}]*</g) ?? [], nom).toEqual([]);
      expect(gabarit.match(/(?:aria-label|texte|title)="[^"{]*[A-Za-z][^"{]*"/g) ?? [], nom).toEqual([]);
    }
  });

  it('rien d’Electron ni de Node dans l’établi, et la fenêtre du Mac ne l’importe que par son menu', () => {
    for (const [nom, texte] of fichiers) {
      expect(sansCommentaires(texte).match(/from '(?:electron|node:[a-z/]+)'|\brequire\(/g) ?? [], nom).toEqual([]);
    }
    const INTERFACE = join(APP, 'src', 'interface');
    const quiLImporte = readdirSync(INTERFACE, { recursive: true, encoding: 'utf8' })
      .filter(
        (f) =>
          /\.(svelte|ts)$/.test(f) && !f.startsWith('etabli/') && !f.startsWith('bras/') && !f.startsWith('textes/'),
      )
      .filter((f) => /['"][./]*\/etabli\//.test(readFileSync(join(INTERFACE, f), 'utf8')));
    expect(quiLImporte).toEqual(['modes/commandes.ts']);
  });
});
