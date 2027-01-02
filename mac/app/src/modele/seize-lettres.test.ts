// Deux cent cinquante-six pas, seize lettres (S831) : où vont les huit dernières, la version qu'elles demandent, et un morceau où
// chacune des seize sections a, sur huit bras, son motif de deux mesures.
import { describe, expect, it } from 'vitest';

import { NOMBRES, reglage, type IdReglage } from '../gen/registre';
import { importe, lireVecteur, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { SECTIONS, seizeMotifs } from './essais/seize_motifs';
import {
  appliquer,
  auMorceau,
  BATTERIE,
  caseQuiAttend,
  chezElle,
  codeDeLaCase,
  compiler,
  ecrireProjet,
  enTour,
  Historique,
  lireProjet,
  PAS_PAR_TOUR,
  pasDe,
  pasEcrit,
  projetNeuf,
  rangDeFrappe,
  rangEnTour,
  tourDe,
  tourPour,
  valeurDe,
  variationJouee,
  VARIATIONS_PAR_PISTE,
  type Case,
  type Operation,
  type Projet,
} from './index';

const [BASSE, MELODIE] = [1, 3];
const regler = (tranche: number, id: IdReglage, valeur: number | null, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const versionDe = (p: Projet): number => (JSON.parse(ecrireProjet(p)) as { version: number }).version;
const neuf = projetNeuf('Neuf');

describe('la loi', () => {
  it('une boucle reste dans ses quatre lettres, une plus longue dans ses huit, et aucune ne les dépasse', () => {
    // Depuis L : L puis I ; depuis P : P puis M ; quatre mesures et plus depuis O : O, P, puis I.
    expect([0, 16].map((k) => pasEcrit(11, k))).toEqual([176, 128]);
    expect([0, 16].map((k) => pasEcrit(15, k))).toEqual([240, 192]);
    expect([0, 16, 32, 112].map((k) => pasEcrit(14, k, 128))).toEqual([224, 240, 128, 208]);
    // Ce qu'il y avait avant I n'a pas bougé : huit mesures depuis D finissent sur C.
    expect([0, 64, 80, 112].map((k) => pasEcrit(3, k, 128))).toEqual([48, 112, 0, 32]);
    expect([1, 64, 65, 128].map(tourPour)).toEqual([64, 64, 128, 128]);
    for (const id of ['motif.longueur', 'fut_jeu.longueur'] as const) expect(reglage(id).max).toBe(PAS_PAR_TOUR);
    for (const tour of [64, 128])
      for (let v = 0; v < VARIATIONS_PAR_PISTE; v++)
        for (let k = 0; k < tour; k++) expect(rangEnTour(v, pasEcrit(v, k, tour), tour)).toBe(k);
  });

  it('une piste se lit depuis P comme depuis A', () => {
    const p = faire(neuf, regler(BASSE, 'motif.depart', 15), regler(BASSE, 'motif.longueur', 128));
    const piste = p.pistes[BASSE];
    if (piste === undefined) throw new Error('pas de piste');
    expect([variationJouee(p, BASSE, null), tourDe(piste)]).toEqual([15, 128]);
    const pas = Array.from({ length: NOMBRES.pas }, (_, k) => k);
    expect(enTour(pas, 15, 128)).toEqual([...pas.slice(240), ...pas.slice(128, 240)]);
  });

  it('les frappes d’avant gardent leur rang ; celles de I à P viennent après', () => {
    expect([rangDeFrappe(7, 127), rangDeFrappe(0, 128), rangDeFrappe(2, 197), rangDeFrappe(7, 255)]).toEqual([1023, 1024, 1669, 2047]); // prettier-ignore
  });

  it('une case dit I à P après E à H, qui n’ont pas bougé', () => {
    const lettres = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, v) => v as Exclude<Case, 'rien' | null>);
    expect(lettres.map(codeDeLaCase)).toEqual([0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    // Ce que dit le moteur de celle qui attend : un cran plus loin, la scène est entre les deux.
    expect(lettres.map((v) => caseQuiAttend(v < 4 ? v : v + 2))).toEqual(lettres);
    expect([18, 255].map(caseQuiAttend)).toEqual([undefined, undefined]);
  });
});

describe('le fichier', () => {
  const joue = pasDe({ 'pas.actif': 1 });
  it('passe à la version 10 pour une des huit dernières lettres, et seulement pour elles', () => {
    const seules: readonly (readonly [string, Operation])[] = [
      ['un pas de I', { op: 'poser_pas', tranche: BASSE, rang: 128, pas: [joue] }],
      ['un verrou à P', { op: 'verrouiller', tranche: BASSE, pas: 255, cible: 'filtre1.coupure', valeur: 500 }],
      ['une frappe de I', { op: 'poser_pas', tranche: BATTERIE, rang: 1024, pas: [pasDe({ 'frappe.actif': 1 })] }],
      ['une piste à I', regler(BASSE, 'motif.depart', 8)],
      ['une scène qui dit P', { op: 'regler', adresse: auMorceau('scene.variation_basse', 2), valeur: 16 }],
    ];
    for (const depart of [neuf, importe(), projetPlein()]) {
      const avant = versionDe(depart);
      expect(avant).toBeLessThan(9);
      for (const [nom, o] of seules) {
        const h = new Historique(depart);
        h.faire(o);
        expect(versionDe(h.projet), nom).toBe(10);
        expect(lireProjet(ecrireProjet(h.projet)), nom).toEqual(h.projet);
        h.annuler();
        expect(ecrireProjet(h.projet), nom).toBe(ecrireProjet(depart));
      }
      // H et le cent vingt-huitième pas restent en version 9.
      const bout = faire(
        depart,
        { op: 'poser_pas', tranche: BASSE, rang: 127, pas: [joue] },
        regler(BASSE, 'motif.longueur', 128),
        regler(BASSE, 'motif.depart', 7),
        { op: 'regler', adresse: auMorceau('scene.variation_basse', 2), valeur: 8 },
      );
      expect(versionDe(bout)).toBe(9);
    }
  });
  it('compte aussi ce qu’une piste garde d’un autre type', () => {
    const p = faire(
      neuf,
      { op: 'poser_pas', tranche: MELODIE, rang: 200, pas: [pasDe({ 'pas.actif': 1, 'pas.note': 65 })] },
      { op: 'changer_sorte', tranche: MELODIE, sorte: 'batterie' },
      { op: 'vider_motif', tranche: MELODIE },
    );
    expect(p.pistes[MELODIE]?.gardes?.melodie?.pas[200]?.reglages['pas.note']).toBe(65);
    expect(versionDe(p)).toBe(10);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    // Changer de type n'y met rien de soi-même : un petit morceau garde sa version.
    const q = faire(neuf, { op: 'poser_pas', tranche: MELODIE, rang: 0, pas: [joue] }, { op: 'changer_sorte', tranche: MELODIE, sorte: 'batterie' }); // prettier-ignore
    expect(versionDe(q)).toBeLessThan(9);
  });
});

describe('seize sections, chacune son motif de deux mesures sur huit bras', () => {
  const p = seizeMotifs();
  const sections = Array.from({ length: SECTIONS }, (_, s) => s);
  it('aucun n’est partagé, et aucun ne ressemble à un autre', () => {
    expect(valeurDe(p, auMorceau('morceau.nb_scenes'))).toBe(SECTIONS);
    expect(p.places).toHaveLength(NOMBRES.pistes);
    for (const tranche of p.places) {
      // Rien à mettre à part : chaque motif est déjà à sa section.
      for (const s of sections) expect(chezElle(p, s, tranche)).toBeNull();
      const piste = p.pistes[tranche];
      const rangees = piste === undefined ? [] : piste.futs.length > 0 ? piste.futs.map((f) => f.frappes) : [piste.pas];
      const motifs = sections.map((s) => {
        const de = 16 * variationJouee(p, tranche, s);
        return JSON.stringify(rangees.map((l) => l.slice(de, de + 16).map((x) => x.reglages)));
      });
      expect(new Set(motifs).size).toBe(SECTIONS);
    }
  });
  it('chaque frappe et chaque pas se dit au moteur, jusqu’au dernier, à son adresse', () => {
    const actifs = [reglage('pas.actif').code, reglage('frappe.actif').code];
    for (const tranche of p.places) {
      const piste = p.pistes[tranche];
      const dits = compiler(p).flatMap((m) =>
        m.type === 'reglages' && m.tranche === tranche
          ? m.valeurs.flatMap((v) => (actifs.includes(v.id) && v.valeur === 1 ? [v.rang] : []))
          : m.type === 'reglage' && m.tranche === tranche && actifs.includes(m.id) && m.valeur === 1
            ? [m.rang]
            : [],
      );
      const ecrits =
        piste === undefined
          ? []
          : piste.futs.length > 0
            ? piste.futs.flatMap((f, i) => f.frappes.flatMap((x, k) => (x.reglages['frappe.actif'] === 1 ? [rangDeFrappe(i, k)] : []))) // prettier-ignore
            : piste.pas.flatMap((x, k) => (x.reglages['pas.actif'] === 1 ? [k] : []));
      expect(ecrits).toHaveLength(4 * SECTIONS);
      expect(dits.sort((a, b) => a - b)).toEqual(ecrits.sort((a, b) => a - b));
    }
  });
  it('v10_seize_motifs.atelier : il s’enregistre, se rouvre et se dit pareil au moteur', () => {
    const texte = ecrireProjet(p);
    expect(texte).toBe(lireVecteur('projets/v10_seize_motifs.atelier'));
    expect(versionDe(p)).toBe(10);
    const relu = lireProjet(texte);
    expect(relu).toEqual(p);
    expect(ecrireProjet(relu)).toBe(texte);
    const etat = (q: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(q)).etat();
    expect(etat(relu)).toEqual(etat(p));
  });
});
