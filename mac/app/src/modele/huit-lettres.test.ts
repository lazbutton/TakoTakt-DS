// Cent vingt-huit pas, seize scènes, un son et un tempo par scène (S730) ; puis seize lettres (S831, seize-lettres.test.ts) : où ils vont, ce qu'on en écrit, ce qu'on en dit
// au moteur, et ce qui n'a pas bougé d'un morceau qui ne s'en sert pas.
import { describe, expect, it } from 'vitest';

import { NOMBRES, reglage, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { geler, importe, lireVecteur, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import {
  appliquer,
  BATTERIE,
  caseQuiAttend,
  codeDeLaCase,
  compiler,
  ecrireProjet,
  enTour,
  ErreurOperation,
  ErreurProjet,
  futDuRang,
  Historique,
  lireProjet,
  MIGRATIONS,
  PAS_VIDE,
  pasDe,
  pasDeLaPiste,
  pasDuRang,
  pasEcrit,
  projetNeuf,
  rangDeFrappe,
  tourDe,
  valeurDe,
  versDs,
  VERSION_PROJET,
  type Case,
  type Operation,
  type Projet,
} from './index';

const [ACCORDS, BASSE, MELODIE] = [0, 1, 3];
const regler = (tranche: number, id: IdReglage, valeur: number | null, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
const scene = (rang: number, id: IdReglage, valeur: number | null): Operation =>
  regler(TRANCHE_MORCEAU, id, valeur, rang);
const retenir = (rang: number, tranche: number, cible: string, valeur: number | null): Operation => ({ op: 'retenir', scene: rang, tranche, cible, valeur }); // prettier-ignore
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const versionDe = (p: Projet): number => (JSON.parse(ecrireProjet(p)) as { version: number }).version;
const etat = (p: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p)).etat();
const sons = (p: Projet, rang: number): unknown => p.morceau.scenes[rang]?.sons;
const neuf = projetNeuf('Neuf');

describe('la loi', () => {
  it('une boucle de soixante-quatre pas au plus tourne dans sa moitié, une plus longue dans ses huit lettres', () => {
    // Trente-deux pas depuis D : D puis A, comme avant qu'il y ait E ; depuis H, H puis E.
    expect([0, 15, 16, 31].map((k) => pasEcrit(3, k))).toEqual([48, 63, 0, 15]);
    expect([0, 15, 16, 31].map((k) => pasEcrit(7, k))).toEqual([112, 127, 64, 79]);
    expect([0, 16, 64, 112].map((k) => pasEcrit(3, k, 128))).toEqual([48, 64, 112, 32]);
    const pas = Array.from({ length: NOMBRES.pas }, (_, k) => k);
    for (const tour of [64, 128])
      for (let v = 0; v < 16; v++)
        expect(enTour(pas, v, tour)).toEqual(pas.slice(0, tour).map((k) => pasEcrit(v, k, tour)));
  });

  it('la longueur du motif, ou celle du fût, dit lequel', () => {
    const tours = (p: Projet, t: number, fut?: number): number => {
      const piste = p.pistes[t];
      if (piste === undefined) throw new Error('pas de piste');
      return tourDe(piste, fut);
    };
    expect(tours(faire(neuf, regler(BASSE, 'motif.longueur', 64)), BASSE)).toBe(64);
    expect(tours(faire(neuf, regler(BASSE, 'motif.longueur', 65)), BASSE)).toBe(128);
    const p = faire(neuf, regler(BATTERIE, 'fut_jeu.longueur', 96, 2));
    expect([tours(p, BATTERIE, 2), tours(p, BATTERIE, 1)]).toEqual([128, 64]);
    // Un motif long emmène tous ses fûts, même celui dont le tour est court (le moteur : Morceau::tour_de).
    expect(tours(faire(neuf, regler(BATTERIE, 'motif.longueur', 128), regler(BATTERIE, 'fut_jeu.longueur', 16, 1)), BATTERIE, 1)).toBe(128); // prettier-ignore
  });

  it('les frappes d’avant gardent leur rang ; les autres viennent après elles', () => {
    expect([rangDeFrappe(0, 0), rangDeFrappe(2, 5), rangDeFrappe(7, 63)]).toEqual([0, 133, 511]);
    expect([rangDeFrappe(0, 64), rangDeFrappe(2, 69), rangDeFrappe(7, 127)]).toEqual([512, 645, 1023]);
    for (let r = 0; r < NOMBRES.futs * NOMBRES.pas; r++) expect(rangDeFrappe(futDuRang(r), pasDuRang(r))).toBe(r);
    const r = rangDeFrappe(2, 69);
    const p = faire(neuf, regler(BATTERIE, 'frappe.velocite', 77, r));
    const piste = p.pistes[BATTERIE];
    expect(piste?.futs[2]?.frappes[69]?.reglages).toEqual({ 'frappe.velocite': 77 });
    expect(piste && pasDeLaPiste(BATTERIE, piste)[r]?.reglages).toEqual({ 'frappe.velocite': 77 });
  });

  it('une case dit le silence et la scène comme avant, E à H à leur suite', () => {
    const lettres: readonly Case[] = [0, 1, 2, 3, 4, 5, 6, 7];
    expect([...lettres, 'rien' as const, null].map(codeDeLaCase)).toEqual([0, 1, 2, 3, 5, 6, 7, 8, 4, 255]);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(caseQuiAttend)).toEqual([0, 1, 2, 3, 'rien', null, 4, 5, 6, 7]);
  });
});

describe('le fichier', () => {
  it('passe à la version 9 pour chacune de ces choses, et seulement pour elles', () => {
    const joue = pasDe({ 'pas.actif': 1 });
    const seules: readonly (readonly [string, Operation])[] = [
      ['un pas de E', { op: 'poser_pas', tranche: BASSE, rang: 64, pas: [joue] }],
      ['un verrou à H', { op: 'verrouiller', tranche: BASSE, pas: 127, cible: 'filtre1.coupure', valeur: 500 }],
      ['une frappe de E', { op: 'poser_pas', tranche: BATTERIE, rang: 512, pas: [pasDe({ 'frappe.actif': 1 })] }],
      ['une boucle de 65 pas', regler(BASSE, 'motif.longueur', 65)],
      ['un fût de 65 pas', regler(BATTERIE, 'fut_jeu.longueur', 65, 3)],
      ['une piste à E', regler(BASSE, 'motif.depart', 4)],
      ['une scène qui dit H', scene(2, 'scene.variation_basse', 8)],
      ['neuf scènes', scene(0, 'morceau.nb_scenes', 9)],
      ['un réglage à la neuvième', scene(8, 'scene.cycle', 7)],
      ['le tempo d’une scène', scene(1, 'scene.tempo', 90)],
      ['le son d’une scène', retenir(1, BASSE, 'filtre1.coupure', 900)],
    ];
    for (const depart of [neuf, importe(), projetPlein()]) {
      const avant = versionDe(depart);
      expect(avant).toBeLessThan(9);
      for (const [nom, o] of seules) {
        const h = new Historique(depart);
        h.faire(o);
        expect(versionDe(h.projet), nom).toBe(9);
        expect(lireProjet(ecrireProjet(h.projet)), nom).toEqual(h.projet);
        h.annuler();
        expect(ecrireProjet(h.projet), nom).toBe(ecrireProjet(depart));
      }
      // Ce que la 8 disait déjà reste où il est.
      const bout = faire(
        depart,
        { op: 'poser_pas', tranche: BASSE, rang: 63, pas: [joue] },
        regler(BASSE, 'motif.longueur', 64),
        regler(BASSE, 'motif.depart', 3),
        scene(7, 'scene.variation_basse', 4),
        scene(0, 'morceau.nb_scenes', 8),
      );
      expect(versionDe(bout)).toBe(avant);
    }
  });

  it('compte aussi ce qu’une piste garde d’un autre type', () => {
    const p = faire(
      neuf,
      { op: 'poser_pas', tranche: MELODIE, rang: 70, pas: [pasDe({ 'pas.actif': 1, 'pas.note': 65 })] },
      { op: 'changer_sorte', tranche: MELODIE, sorte: 'batterie' },
      { op: 'vider_motif', tranche: MELODIE },
    );
    expect(p.pistes[MELODIE]?.futs.every((f) => f.frappes.every((x) => x.reglages['frappe.actif'] !== 1))).toBe(true);
    expect(p.pistes[MELODIE]?.gardes?.melodie?.pas[70]?.reglages['pas.note']).toBe(65);
    expect(versionDe(p)).toBe(9);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
  });

  it('un fichier de la version 8 se lit tel quel ; un son de scène abîmé se refuse, en disant où', () => {
    expect(VERSION_PROJET).toBeGreaterThanOrEqual(9);
    const f = { version: 8, x: 1 };
    expect(MIGRATIONS.get(8)?.(f)).toEqual(f);
    const avec = (sons: unknown): string => {
      const d = JSON.parse(ecrireProjet(faire(neuf, scene(1, 'scene.tempo', 90)))) as { morceau: { scenes: object[] } };
      d.morceau.scenes[0] = { ...d.morceau.scenes[0], sons };
      return JSON.stringify(d);
    };
    expect(sons(lireProjet(avec({ 1: { 'filtre1.coupure': 900 } })), 0)).toEqual({ 1: { 'filtre1.coupure': 900 } });
    expect(sons(lireProjet(avec({ 1: {} })), 0)).toBeUndefined();
    for (const [faux, ou] of [
      [3, 'sons'],
      [{ 5: { 'filtre1.coupure': 900 } }, 'sons.5'],
      [{ x: {} }, 'sons.x'],
      [{ 1: { 'filtre1.coupure': 'fort' } }, 'sons.1.filtre1.coupure'],
    ] as const) {
      expect(() => lireProjet(avec(faux)), ou).toThrow(ErreurProjet);
      expect(() => lireProjet(avec(faux)), ou).toThrow(`morceau.scenes[0].${ou}`);
    }
  });

  it('v9_seize.atelier : seize scènes, cent vingt-huit pas, un son et un tempo à chacune', () => {
    const texte = lireVecteur('projets/v9_seize.atelier');
    const p = lireProjet(texte);
    expect(ecrireProjet(p)).toBe(texte);
    expect(versionDe(p)).toBe(9);
    expect(valeurDe(p, { tranche: TRANCHE_MORCEAU, rang: 0, id: 'morceau.nb_scenes' })).toBe(16);
    const pas = p.pistes[BASSE]?.pas ?? [];
    expect(pas.slice(0, 128).every((x) => x.reglages['pas.actif'] === 1)).toBe(true);
    expect(pas.slice(128).every((x) => x === PAS_VIDE)).toBe(true);
    const tempos = p.morceau.scenes.map((s) => s.reglages['scene.tempo']);
    expect(new Set(tempos).size).toBe(16);
    expect(p.morceau.scenes.every((s) => s.sons?.[BASSE] !== undefined)).toBe(true);
    const dits = compiler(p).filter((m) => m.type === 'verrou_scene');
    expect(new Set(dits.map((m) => m.scene)).size).toBe(16);
  });
});

describe('le son d’une scène', () => {
  const saturation: Operation = {
    op: 'poser_effet',
    tranche: BASSE,
    emplacement: 2,
    effet: { sorte: 'saturation', reglages: {} },
  };
  const p = geler(
    faire(neuf, saturation, retenir(1, BASSE, 'filtre1.coupure', 900), retenir(1, BASSE, 'saturation.gain@2', 12)),
  );
  const code = (id: IdReglage): number => reglage(id).code;

  it('se dit au moteur après les pistes, et ne se redit que s’il change', () => {
    const l = compiler(p);
    const dits = l.filter((m) => m.type === 'verrou_scene');
    expect(dits).toEqual([
      { type: 'verrou_scene', scene: 1, tranche: BASSE, cible_rang: 0, cible_id: code('filtre1.coupure'), valeur: 900, pose: 1 }, // prettier-ignore
      { type: 'verrou_scene', scene: 1, tranche: BASSE, cible_rang: 2, cible_id: code('saturation.gain'), valeur: 12, pose: 1 }, // prettier-ignore
    ]);
    expect(l.findIndex((m) => m.type === 'verrou_scene')).toBeGreaterThan(l.findIndex((m) => m.type === 'effet'));
    const h = new Historique(p);
    expect(h.faire(retenir(1, BASSE, 'filtre1.coupure', 700)).map((m) => m.type)).toEqual(['verrou_scene']);
    expect(h.faire(retenir(1, BASSE, 'filtre1.coupure', 700))).toEqual([]);
    expect(h.faire(retenir(1, BASSE, 'filtre1.coupure', null))).toMatchObject([{ type: 'verrou_scene', pose: 0 }]);
    // Un effet ôté emporte ce que la scène en retenait ; remis d'un « défaire », il le retrouve, dit après lui.
    h.faire({ op: 'poser_effet', tranche: BASSE, emplacement: 2, effet: null });
    const remis = h.annuler().map((m) => m.type);
    expect(remis.filter((t) => t === 'effet' || t === 'verrou_scene')).toEqual(['effet', 'verrou_scene']);
  });

  it('borne ce qu’elle retient, et ne retient que ce qu’un pas peut verrouiller', () => {
    expect(sons(faire(neuf, retenir(0, BASSE, 'filtre1.coupure', 1e9)), 0)).toEqual({ 1: { 'filtre1.coupure': reglage('filtre1.coupure').max } }); // prettier-ignore
    // Relâcher tout ne laisse rien derrière.
    const vide = faire(p, retenir(1, BASSE, 'filtre1.coupure', null), retenir(1, BASSE, 'saturation.gain@2', null));
    expect(vide.morceau).toEqual(neuf.morceau);
    for (const o of [
      retenir(16, BASSE, 'filtre1.coupure', 1),
      retenir(0, 9, 'filtre1.coupure', 1),
      retenir(0, BASSE, 'osc1.onde', 1),
      retenir(0, BASSE, 'motif.longueur', 1),
      retenir(0, BASSE, 'filtre1.coupure', NaN),
      retenir(0, BATTERIE, 'filtre1.coupure', 1),
    ])
      expect(() => faire(neuf, o), JSON.stringify(o)).toThrow(ErreurOperation);
  });

  it('suit un effet qu’on déplace, une piste qu’on double, une scène qu’on bouge', () => {
    const q = faire(p, { op: 'deplacer_effet', tranche: BASSE, de: 2, vers: 0 });
    expect(sons(q, 1)).toEqual({ 1: { 'filtre1.coupure': 900, 'saturation.gain': 12 } });
    expect(sons(faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: 2, effet: null }), 1)).toEqual({ 1: { 'filtre1.coupure': 900 } }); // prettier-ignore
    const double = faire(p, { op: 'dupliquer_piste', tranche: BASSE });
    const la = double.places.at(-1) ?? -1;
    expect(sons(double, 1)).toEqual({ ...(sons(p, 1) as object), [la]: { 'filtre1.coupure': 900, 'saturation.gain@2': 12 } }); // prettier-ignore
    expect(sons(faire(double, { op: 'retirer_piste', tranche: la }), 1)).toEqual(sons(p, 1));
    expect(sons(faire(p, { op: 'retirer_piste', tranche: BASSE }), 1)).toBeUndefined();
    const h = new Historique(faire(p, scene(0, 'morceau.nb_scenes', 3)));
    const moteur = new FauxMoteur('fil gardé').recevoir(h.tout());
    const dit = h.faire({ op: 'deplacer_scene', de: 1, vers: 0 });
    expect(dit.map((m) => m.type)).toEqual(['scene_deplacer']);
    expect([sons(h.projet, 0), sons(h.projet, 1)]).toEqual([sons(p, 1), undefined]);
    expect(moteur.recevoir(dit).etat()).toEqual(etat(h.projet));
  });

  it('n’est pas pour la console, qui le dit : ni lui, ni un tempo de scène, ni la neuvième scène, ni E', () => {
    const console_ = (q: Projet): readonly [readonly string[], readonly string[]] => {
      const { bras, morceau } = versDs(q);
      return [bras.find((b) => b.tranche === ACCORDS)?.pertes ?? [], morceau];
    };
    const [bras, morceau] = console_(neuf);
    expect([bras.includes('sons'), morceau.includes('scenes'), morceau.includes('tempo')]).toEqual([
      false,
      false,
      false,
    ]);
    expect(console_(faire(neuf, retenir(0, ACCORDS, 'filtre1.coupure', 900)))[0]).toContain('sons');
    expect(console_(faire(neuf, scene(0, 'scene.tempo', 90)))[1]).toContain('tempo');
    const seize = console_(faire(neuf, scene(0, 'morceau.nb_scenes', 16)))[1];
    expect(seize).toContain('scenes');
  });
});
