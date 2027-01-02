// Une boucle sur l'iPhone debout, sans écran (S534) : ses huit cases, ce qu'en fait un doigt, et ce que garde un bras.
import { describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import {
  aSaPlace,
  ecartDe,
  echanger,
  gardeEnKit,
  horsTempo,
  lesCases,
  melanger,
  NEUVE,
  ouEst,
  ranger,
  refaireLesTranches,
  sortirDeLaBoucle,
  tirer,
  vider,
  type Contenu,
} from '../../src/interface/bras/boucle/loi';
import {
  appliquer,
  attraper,
  mesuresDeLaBoucle,
  projetNeuf,
  valeurDe,
  variationDeScene,
  versBase64,
  type Boucle,
  type Operation,
  type Projet,
} from '../../src/modele';

/** Huit silences, à 120 : d'une noire (deux mesures), d'une croche (une), d'une mesure (huit). */
const silence = (mesures: 1 | 2 | 4 | 8): Boucle => {
  const octets = versBase64(new Uint8Array(4 * (12_000 * mesures + 48)));
  return {
    mesures,
    mesure: 0,
    tempo: 120,
    frequence: 48_000,
    canaux: 2,
    gain: 0,
    tranches: Array.from({ length: 8 }, () => octets),
  };
};
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const avecUneBoucle = (mesures: 1 | 2 | 4 | 8 = 2): [Projet, number] => {
  const p = projetNeuf('');
  const q = faire(p, attraper(p, silence(mesures)));
  return [q, q.places.at(-1) ?? -1];
};
const tranches = (l: readonly Contenu[]): (number | undefined)[] => l.map((c) => c[0]?.fut);

describe('les huit cases', () => {
  it('une noire pour deux mesures, une croche pour une ; A et B ensemble, C et D ensemble', () => {
    const [deux, t] = avecUneBoucle(2);
    expect([0, 1, 2, 3].map((v) => ouEst(deux, t, v).debut)).toEqual([0, 0, 32, 32]);
    expect(ouEst(deux, t, 0).ecart).toBe(4);
    const [une, u] = avecUneBoucle(1);
    expect([0, 1, 2, 3].map((v) => ouEst(une, u, v).debut)).toEqual([0, 16, 32, 48]);
    expect(ouEst(une, u, 0).ecart).toBe(2);
    for (const [p, x] of [
      [deux, t],
      [une, u],
    ] as const)
      // prettier-ignore
      expect(tranches(lesCases(p, x, ouEst(p, x, 0)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('échanger, tirer, vider, mélanger ; remis dans l’ordre, c’est le même morceau', () => {
    const [p, t] = avecUneBoucle();
    const ou = ouEst(p, t, 0);
    const neuves = lesCases(p, t, ou);
    const poser = (l: readonly Contenu[]): Projet => {
      const o = ranger(p, t, ou, l);
      return o === null ? p : faire(p, o);
    };
    const lues = (q: Projet): (number | undefined)[] => tranches(lesCases(q, t, ou));
    expect(lues(poser(echanger(neuves, 1, 6)))).toEqual([0, 6, 2, 3, 4, 5, 1, 7]);
    expect(lues(poser(tirer(neuves, 2, 7)))).toEqual([0, 1, 7, 3, 4, 5, 6, 7]);
    expect(lues(poser(vider(neuves, 3)))).toEqual([0, 1, 2, undefined, 4, 5, 6, 7]);
    expect(ranger(p, t, ou, neuves)).toBeNull();
    const melee = poser(melanger(neuves, () => 0.4));
    expect([...lues(melee)].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(faire(melee, ranger(melee, t, ou, neuves) as Operation).pistes[t]).toEqual(p.pistes[t]);
    // Un hasard qui ne changerait rien change quand même l'ordre.
    expect(tranches(melanger(neuves, () => 0.999))).toEqual([1, 2, 3, 4, 5, 6, 7, 0]);
  });

  it('une case emmène tout ce qui y est frappé, à sa place et avec ce qu’il porte', () => {
    const [p, t] = avecUneBoucle();
    const ou = ouEst(p, t, 0);
    const double = { reglages: { 'frappe.actif': 1, 'frappe.chance': 40 }, verrous: {} };
    // Une seconde frappe de la tranche 6, deux pas après le début de la case 2.
    const q = faire(p, { op: 'poser_pas', tranche: t, rang: 5 * 64 + 6, pas: [double] });
    const r = faire(q, ranger(q, t, ou, echanger(lesCases(q, t, ou), 1, 3)) as Operation);
    expect(lesCases(r, t, ou)[3]).toEqual([expect.objectContaining({ fut: 1, a: 0 }), { fut: 5, a: 2, pas: double }]);
    expect(lesCases(r, t, ou)[1]).toHaveLength(1);
  });
});

describe('ce que garde un bras', () => {
  it('sorti d’une boucle, il retrouve ses mesures vides, vides ; et sa boucle l’attend', () => {
    const p = projetNeuf('');
    const arpege = p.places.find((t) => t === 2) ?? 2;
    const pas = { reglages: { 'pas.actif': 1 }, verrous: {} };
    const depart = faire(p, { op: 'poser_pas', tranche: arpege, rang: 0, pas: [pas] });
    const place = depart.places.indexOf(arpege);
    const boucle = faire(depart, attraper(depart, silence(2), { tranche: arpege }));
    const t = boucle.places[place] ?? -1;
    expect(gardeEnKit(boucle, t)).toBeNull();
    const o = { op: 'changer_sorte', tranche: t, sorte: 'arpege' } as const;
    const revenu = faire(boucle, sortirDeLaBoucle(boucle, t, o));
    const ici = revenu.places[place] ?? -1;
    const joues = (revenu.pistes[ici]?.pas ?? []).flatMap((x, k) => (x.reglages['pas.actif'] === 1 ? [k] : []));
    expect(joues).toEqual([0]);
    expect(gardeEnKit(revenu, ici)).toBe('boucle');
    // Un vrai kit, lui, se dit kit : une boucle ne prendrait pas sa place.
    const kit = faire(depart, { op: 'changer_sorte', tranche: arpege, sorte: 'batterie' });
    const k = kit.places[place] ?? -1;
    const frappe = { reglages: { 'frappe.actif': 1 }, verrous: {} };
    const garde = faire(kit, { op: 'poser_pas', tranche: k, rang: 3, pas: [frappe] }, { op: 'changer_sorte', tranche: k, sorte: 'arpege' }); // prettier-ignore
    expect(gardeEnKit(garde, garde.places[place] ?? -1)).toBe('kit');
  });
});

describe('huit mesures, un seul bras', () => {
  it('une tranche par mesure : huit cases de seize pas, de A à H, qu’on échange et qu’on mélange', () => {
    const [p, t] = avecUneBoucle(8);
    expect([mesuresDeLaBoucle(p, t), ecartDe(p, t), horsTempo(p, t)]).toEqual([8, 16, false]);
    for (const lettre of [0, 3, 7]) expect(ouEst(p, t, lettre)).toEqual({ debut: 0, ecart: 16 });
    const ou = ouEst(p, t, 0);
    const cases = lesCases(p, t, ou);
    expect(cases.map((c) => c.map((x) => [x.fut, x.a]))).toEqual(Array.from({ length: 8 }, (_, i) => [[i, 0]]));
    const o = ranger(p, t, ou, echanger(cases, 1, 6));
    const q = faire(p, o as Operation);
    expect(lesCases(q, t, ou).map((c) => c[0]?.fut)).toEqual([0, 6, 2, 3, 4, 5, 1, 7]);
    expect(ranger(q, t, ou, lesCases(q, t, ou))).toBeNull();
  });

  it('elle retombe à la mesure où on l’a entendue, quelle que soit sa durée', () => {
    const b = (mesures: 1 | 2 | 4 | 8, mesure: number, depart = 0): string =>
      aSaPlace({ ...silence(mesures), mesure, tranches: [...'01234567'] }, depart).tranches.join('');
    expect([b(1, 5), b(2, 4), b(2, 5)]).toEqual(['01234567', '01234567', '45670123']);
    // De la troisième mesure : elle se joue dans la troisième du motif, aux cases 5 et 6.
    // D'une section qui repart de son premier pas, le motif se compte de son début : attrapée là, elle est à sa place.
    expect([b(2, 5, 5), b(2, 6, 5), b(4, 4, 5)]).toEqual(['01234567', '45670123', '23456701']);
    expect([b(4, 2), b(4, 7), b(8, 3), b(8, 16)]).toEqual(['45670123', '23456701', '56701234', '01234567']);
  });

  it('une boucle de deux mesures à elle dans la sixième section la garde quand elle se refait', () => {
    // Dans K et L : ses tranches tournées d'une case, et la section qui les joue.
    const [p, t] = avecUneBoucle(2);
    const id = variationDeScene(t) as IdReglage;
    const la = ouEst(p, t, 10);
    const tournees = Array.from({ length: 8 }, (_, j) => [{ fut: (j + 1) % 8, a: 0, pas: NEUVE }]);
    const q = faire(p, ranger(p, t, la, tournees) as Operation, {
      op: 'regler',
      adresse: { tranche: 255, rang: 0, id },
      valeur: 11,
    });
    const sens = (x: Projet, v: number): unknown => lesCases(x, t, ouEst(x, t, v)).map((c) => c.map((f) => f.fut));
    expect(sens(q, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 0].map((f) => [f]));
    // Une mesure au lieu de deux : tout tient, et la section suit sa boucle, de K à F.
    const court = faire(q, refaireLesTranches(q, t, silence(1)) as Operation);
    expect([sens(court, 0), sens(court, 5)]).toEqual([sens(q, 0), sens(q, 10)]);
    expect(valeurDe(court, { tranche: 255, rang: 0, id })).toBe(6);
    const long = faire(court, refaireLesTranches(court, t, silence(2)) as Operation);
    expect([sens(long, 0), sens(long, 10)]).toEqual([sens(q, 0), sens(q, 10)]);
    expect(valeurDe(long, { tranche: 255, rang: 0, id })).toBe(11);
  });

  it('raccourcie, rallongée : ses cases suivent, dans les pas du bras', () => {
    const [p, t] = avecUneBoucle(8);
    const q = faire(p, refaireLesTranches(p, t, silence(4)) as Operation);
    expect([mesuresDeLaBoucle(q, t), ecartDe(q, t)]).toEqual([4, 8]);
    expect(lesCases(q, t, ouEst(q, t, 0)).map((c) => c.map((x) => x.fut))).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i]),
    );
    const r = faire(q, refaireLesTranches(q, t, silence(8)) as Operation);
    expect(lesCases(r, t, ouEst(r, t, 0)).map((c) => c.map((x) => x.fut))).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i]),
    );
  });
});
