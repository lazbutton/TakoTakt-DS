// La capture : une phrase jouée pendant la lecture se retrouve dans les pas, au pas près ; et ce que l'app fait
// des claviers MIDI. Sans fenêtre ni moteur : les notes arrivent datées, comme le moteur les dit
// (moteur/essais/sequence/direct.cpp vérifie ces dates).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EntreeMidi, MsgNoteJouee } from '../../src/gen/protocole';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { capturer, type NotePrise } from '../../src/interface/etat/capture';
import { Claviers } from '../../src/interface/etat/claviers.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Partition, valeurDuPas } from '../../src/interface/ecrans/pas/partition';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { appliquer, auMorceau, importerProjet, projetNeuf, type Projet } from '../../src/modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

const [ACCORDS, BASSE, MELODIE, BATTERIE] = [0, 1, 3, 4];
const demo = importerProjet(DEMO, DEMO_SDS);

const regle = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: { tranche, rang, id }, valeur }).projet;
/** Une mélodie libre : chaque pas dit sa note. */
const libre = (p: Projet, longueur = 16): Projet =>
  regle(regle(regle(p, MELODIE, 'motif.sens', 5), MELODIE, 'motif.suit', 0), MELODIE, 'motif.longueur', longueur);

const note = (n: number, debut: number, fin: number | null, tranche = MELODIE, velocite = 100): NotePrise => ({
  tranche,
  note: n,
  velocite,
  debut,
  fin,
});
/** Ce que joue la piste, pas par pas : « rang:note×durée ». */
function lue(p: Projet, tranche = MELODIE): string {
  const piste = p.pistes[tranche];
  if (piste === undefined) return '';
  const q = new Partition(p.morceau, piste, tranche);
  return q
    .joues(0, q.longueur * q.d)
    .map((x) => `${x.rang}:${x.notes.join('+')}×${x.duree}`)
    .join(' ');
}
function apres(p: Projet, notes: readonly NotePrise[], tranche = MELODIE, ici = 0): Projet {
  const c = capturer(p, tranche, notes, ici);
  if (c === null) throw new Error('rien à poser');
  return appliquer(p, c.operation).projet;
}

describe('la capture', () => {
  // La promesse.
  it('une phrase jouée à la main se retrouve au pas près, même jouée de travers', () => {
    const phrase = [
      [0, 60, 2],
      [3, 63, 1],
      [4, 67, 4],
      [10, 72, 1],
      [11, 70, 1],
      [14, 58, 2],
    ] as const;
    // Jusqu'à 0,45 pas de travers : 56 ms à 120. Toujours la même suite, tirée d'avance.
    let graine = 7;
    const hasard = (): number => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 - 1;
    for (let essai = 0; essai < 200; essai++) {
      const tour = essai % 5;
      const jouees = phrase.map(([k, n, d]) => {
        const debut = Math.max(tour * 16 + k + 0.45 * hasard(), 0);
        return note(n, debut, debut + d + 0.4 * hasard());
      });
      expect(lue(apres(libre(projetNeuf('')), jouees))).toBe('0:60×2 3:63×1 4:67×4 10:72×1 11:70×1 14:58×2');
    }
  });

  it('sous le swing, un pas impair joué en retard reste le sien', () => {
    for (const swing of [58, 66, 75]) {
      const p = regle(libre(projetNeuf('')), 255, 'morceau.swing', swing);
      // Le pas impair tombe à « swing » % de sa paire de doubles croches.
      const jouees = Array.from({ length: 16 }, (_, k) => {
        const t = 2 * Math.floor(k / 2) + (k % 2 === 1 ? (2 * swing) / 100 : 0);
        return note(60 + k, t + 0.1, t + 0.5);
      });
      expect(lue(apres(p, jouees))).toBe(Array.from({ length: 16 }, (_, k) => `${k}:${60 + k}×1`).join(' '));
    }
  });

  // Le swing de la démo : la frontière entre deux pas est à 51 centièmes. (Des places vues dans l'app entière.)
  it('à la frontière de deux pas, le swing décide', () => {
    const p = regle(libre(projetNeuf('')), 255, 'morceau.swing', 51);
    expect(lue(apres(p, [note(60, 2.5092, 2.9), note(62, 5.5092, 5.9)]))).toBe('2:60×1 5:62×1');
    expect(lue(apres(p, [note(60, 2.5123, 2.9), note(62, 5.5123, 5.9)]))).toBe('3:60×1 6:62×1');
  });

  it('d’un accord, la note la plus haute ; d’une longue séance, le dernier tour', () => {
    const p = libre(projetNeuf(''));
    const accord = [note(60, 4.02, 6), note(67, 3.98, 6), note(64, 4.05, 6)];
    expect(lue(apres(p, accord))).toBe('4:67×2');
    const seance = [note(50, 2, 3), note(51, 9, 10), note(52, 20, 21), note(53, 30, 31), note(54, 33, 34)];
    // La dernière est au pas 33 : le tour va du 18 au 33.
    expect(lue(apres(p, seance))).toBe('1:54×1 4:52×1 14:53×1');
  });

  it('jouée en avance sur le premier temps, elle va au premier temps ; tenue encore, elle dure jusqu’ici', () => {
    const p = libre(projetNeuf(''));
    expect(lue(apres(p, [note(60, 15.7, 16.4)]))).toBe('0:60×1');
    expect(lue(apres(p, [note(60, 2, null)], MELODIE, 8.1))).toBe('2:60×6');
  });

  it('un pas d’une autre division, un motif court', () => {
    const p = regle(libre(projetNeuf(''), 6), MELODIE, 'motif.division', 1); // à la croche
    expect(lue(apres(p, [note(60, 12.3, 14), note(62, 15.8, 18)]))).toBe('0:60×1 2:62×1');
  });

  it('les autres pas restent ; ceux qu’on rejoue gardent leurs verrous et perdent le reste', () => {
    let p = libre(projetNeuf(''));
    for (const [rang, n] of [
      [2, 40],
      [5, 41],
    ] as const) {
      const pas = {
        reglages: { 'pas.actif': 1, 'pas.note': n, 'pas.roulement': 3 },
        verrous: { 'filtre1.coupure': 900 },
      };
      p = appliquer(p, { op: 'poser_pas', tranche: MELODIE, rang, pas: [pas] }).projet;
    }
    const q = apres(p, [note(70, 5.1, 6, MELODIE, 88)]);
    expect(lue(q)).toBe('2:40×1 5:70×1');
    const pas = q.pistes[MELODIE]?.pas[5];
    expect(pas?.verrous).toEqual({ 'filtre1.coupure': 900 });
    expect(pas && [valeurDuPas(pas, 'pas.roulement'), valeurDuPas(pas, 'pas.velocite')]).toEqual([1, 88]);
  });

  it('la Basse prend le degré le plus proche, sous l’accord qui jouait ; les Accords s’allument', () => {
    const vide = (t: number): Projet =>
      appliquer(demo, {
        op: 'poser_pas',
        tranche: t,
        rang: 0,
        pas: Array.from({ length: 64 }, () => ({ reglages: {}, verrous: {} })),
      }).projet;
    const p = vide(BASSE);
    const piste = p.pistes[BASSE];
    if (piste === undefined) throw new Error('pas de Basse');
    const q = new Partition(p.morceau, piste, BASSE);
    // Chaque degré joué sous son accord se relit à l'identique.
    for (const k of [0, 5, 17, 38]) {
      const { 'pas.degre': degre = 0 } = q.pourJouer(k, q.notes(k).notes[0] ?? 0);
      expect(degre).toBe(0);
      const c = apres(p, [note((q.notes(k).notes[0] ?? 0) + 7, k, k + 1, BASSE)], BASSE);
      expect(
        valeurDuPas(c.pistes[BASSE]?.pas[q.rang(k)] ?? { reglages: {}, verrous: {} }, 'pas.degre'),
      ).toBeGreaterThan(0);
    }
    const a = apres(vide(ACCORDS), [note(61, 3, 5, ACCORDS)], ACCORDS);
    const pas = a.pistes[ACCORDS]?.pas[3];
    expect(pas && [valeurDuPas(pas, 'pas.actif'), valeurDuPas(pas, 'pas.duree')]).toEqual([1, 2]);
  });

  it('la batterie : chaque fût a ses pas', () => {
    const p = projetNeuf('');
    const coups = [
      note(0, 0.1, null, BATTERIE),
      note(2, 0.05, null, BATTERIE),
      note(1, 4, null, BATTERIE, 77),
      note(0, 8.3, null, BATTERIE),
    ];
    const q = apres(p, coups, BATTERIE);
    const joues = (f: number): number[] =>
      q.pistes[BATTERIE]?.futs[f]?.frappes.flatMap((x, i) => (x.reglages['frappe.actif'] === 1 ? [i] : [])) ?? [];
    expect([joues(0), joues(1), joues(2), joues(3)]).toEqual([[0, 8], [4], [0], []]);
    expect(q.pistes[BATTERIE]?.futs[1]?.frappes[4]?.reglages['frappe.velocite']).toBe(77);
  });
});

interface Monte {
  a: Atelier;
  pont: FauxPont;
  messages(): MessageDeLInterface[];
  jouee(m: Partial<MsgNoteJouee>): void;
  dire(...m: MessageDuMoteur[]): void;
}
async function monter(): Promise<Monte> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  const jouee = (n: Partial<MsgNoteJouee>): void =>
    pont.dire([
      { type: 'note_jouee', tranche: MELODIE, note: 60, velocite: 100, midi: 0, lecture: 1, pas_morceau: 0, ...n },
    ]);
  return { a, pont, messages, jouee, dire: (...x) => pont.dire(x) };
}
const CLAVIER: EntreeMidi = { id: 'c', nom: 'Clavier', reseau: 0, active: 1, vers: 255, horloge: 1 };
const SESSION: EntreeMidi = { id: 'ds', nom: 'Session 1', reseau: 1, active: 1, vers: 254, horloge: 1 };
const PORTS = {
  type: 'midi_ports',
  entrees: [CLAVIER, SESSION],
  sorties: [{ id: 's', nom: 'Sortie' }],
  sortie: '',
} satisfies MessageDuMoteur;
const bouton = (valeur: number, x: object = {}): MessageDuMoteur => ({
  type: 'controle_midi',
  entree: 'c',
  canal: 0,
  numero: 74,
  valeur,
  ...x,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('le bouton de la barre', () => {
  it('pose ce qu’on vient de jouer, en une annulation, et l’envoie au moteur', async () => {
    const { a, jouee, messages } = await monter();
    a.choisirPiste(MELODIE);
    a.faire({ op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.sens' }, valeur: 5 });
    a.faire({ op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.suit' }, valeur: 0 });
    const avant = a.projet;
    expect(a.aCapturer).toBe(false);
    for (const [k, n] of [
      [16, 60],
      [18, 64],
      [21, 67],
    ] as const) {
      jouee({ note: n, pas_morceau: k + 0.1 });
      jouee({ note: n, pas_morceau: k + 1.2, velocite: 0 });
    }
    expect(a.aCapturer).toBe(true);
    messages();
    a.capturer();
    expect(lue(a.projet)).toBe('0:60×1 2:64×1 5:67×1');
    expect(a.aCapturer).toBe(false);
    expect(messages().length).toBeGreaterThan(0);
    expect(a.annonce?.texte).toBe(CLAVIERS.capture(3, 'Mélodie'));
    a.annuler();
    expect(a.projet).toEqual(avant);
  });

  it('n’a rien d’une autre piste, de l’arrêt, ni de la lecture d’avant', async () => {
    const { a, jouee, dire, pont } = await monter();
    a.choisirPiste(MELODIE);
    jouee({ lecture: 0 });
    expect(a.aCapturer).toBe(false);
    jouee({ tranche: BASSE });
    expect(a.aCapturer).toBe(false);
    jouee({ pas_morceau: 40, note: 50 });
    // Arrêtée, la phrase attend encore ; à la lecture suivante, la première note la remplace.
    const [arret] = [
      {
        type: 'position',
        lecture: 0,
        mesure: 0,
        temps: 0,
        pas: 0,
        pas_morceau: 44,
        accord: 0,
        scene: 0,
        scene_suivante: 255,
        mesure_scene: 0,
        tempo: 120,
      },
    ] as const;
    dire(arret);
    expect(a.aCapturer).toBe(true);
    jouee({ pas_morceau: 42, note: 72 });
    expect(a.prises.retirer(MELODIE).map((n) => n.note)).toEqual([72]);
    jouee({});
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(a.aCapturer).toBe(false);
  });
});

describe('les claviers MIDI', () => {
  it('un moteur neuf reçoit les choix, la piste, puis la demande des ports', async () => {
    const { a, messages, dire, pont } = await monter();
    expect(messages().slice(-2)).toEqual([{ type: 'midi_piste', tranche: 0 }, { type: 'midi_lire' }]);
    // Sans clavier, changer de piste ne dit rien ; avec, si.
    a.choisirPiste(2);
    expect(messages()).toEqual([]);
    dire(PORTS);
    expect(messages()).toEqual([{ type: 'midi_piste', tranche: 2 }]);
    a.choisirPiste(3);
    expect(messages()).toEqual([{ type: 'midi_piste', tranche: 3 }]);
    a.claviers.regler(SESSION, { horloge: false });
    a.claviers.choisirSortie('s');
    const reglage_ds = { type: 'midi_entree', id: 'ds', active: 1, vers: 254, horloge: 0 };
    expect(messages()).toEqual(
      expect.arrayContaining([reglage_ds, { type: 'midi_sortie', id: 's' }, { type: 'midi_lire' }]),
    );
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(a.claviers.ports).toBeNull();
    pont.demarrer('arrete');
    expect(messages().slice(-4)).toEqual([
      reglage_ds,
      { type: 'midi_sortie', id: 's' },
      { type: 'midi_piste', tranche: 3 },
      { type: 'midi_lire' },
    ]);
  });

  it('un bouton appris mène sa macro, sur la piste du clavier ; un tour de bouton, une annulation', async () => {
    const { a, dire, messages } = await monter();
    dire(PORTS);
    a.choisirPiste(1);
    const macro = (tranche: number): number => a.valeur({ tranche, rang: 2, id: 'macro.valeur' });
    dire(bouton(0.5));
    expect(macro(1)).toBe(0);
    a.claviers.apprendre(2);
    messages();
    dire(bouton(0.5));
    expect(a.claviers.apprend).toBeNull();
    expect(macro(1)).toBe(50);
    expect(messages()).toMatchObject([
      { type: 'reglage', tranche: 1, rang: 2, id: reglage('macro.valeur').code, valeur: 50 },
    ]);
    dire(bouton(0.75), bouton(1));
    expect(macro(1)).toBe(100);
    a.annuler();
    expect(macro(1)).toBe(0);
    // Un autre bouton n'en mène aucune. Appris sur la DS, chaque canal a sa piste.
    dire(bouton(1, { numero: 75 }));
    expect(a.aAnnuler).toBeNull();
    a.claviers.apprendre(2);
    dire(bouton(1, { entree: 'ds', canal: 3 }));
    expect([macro(1), macro(3)]).toEqual([0, 100]);
    expect(a.claviers.liens).toHaveLength(1);
    a.claviers.delier(2);
    expect(a.claviers.liens).toHaveLength(0);
  });

  it('les choix se gardent d’un lancement à l’autre, et un rangement abîmé s’oublie', async () => {
    const { a } = await monter();
    const boite: Record<string, string> = {};
    const rangement = {
      getItem: (c: string) => boite[c] ?? null,
      setItem: (c: string, v: string) => void (boite[c] = v),
    };
    const c = new Claviers(a, rangement);
    c.regler(CLAVIER, { vers: 1 });
    c.choisirSortie('s');
    c.apprendre(4);
    c.prendre(bouton(0.2));
    const d = new Claviers(a, rangement);
    expect(d.messages().slice(0, 2)).toEqual([
      { type: 'midi_entree', id: 'c', active: 1, vers: 1, horloge: 1 },
      { type: 'midi_sortie', id: 's' },
    ]);
    expect(d.liens).toEqual([{ entree: 'c', canal: 0, numero: 74, macro: 4 }]);
    for (const abime of [
      '{',
      '3',
      '{"choix":[1],"liens":{}}',
      '{"choix":{"x":{"active":1}},"liens":[{"macro":9}],"sortie":4}',
    ]) {
      boite['claviers'] = abime;
      const e = new Claviers(a, rangement);
      expect([e.liens, e.messages()]).toEqual([[], [{ type: 'midi_piste', tranche: 0 }, { type: 'midi_lire' }]]);
    }
  });

  it('les notes d’un clavier s’allument à l’écran, sur la piste qu’on regarde', async () => {
    const { a, jouee, messages } = await monter();
    messages();
    jouee({ midi: 1, tranche: 0, note: 60, lecture: 0 });
    jouee({ midi: 1, tranche: 1, note: 40, lecture: 0 });
    a.jeu.jouer(0, 64, 100);
    expect(a.jeu.notes).toEqual([64, 60]);
    jouee({ midi: 1, tranche: 0, note: 60, velocite: 0, lecture: 0 });
    a.jeu.relacher(64);
    expect(a.jeu.notes).toEqual([]);
    // Le moteur les a déjà jouées : rien ne lui est renvoyé que les notes de l'écran.
    expect(messages().every((m) => m.type === 'note' && m.note === 64)).toBe(true);
    a.choisirPiste(BATTERIE);
    jouee({ midi: 1, tranche: BATTERIE, note: 2, lecture: 0 });
    expect(a.jeu.futs).toEqual([2]);
    vi.advanceTimersByTime(200);
    expect(a.jeu.futs).toEqual([]);
  });

  it('l’horloge reçue se lit, et se coupe avec le moteur', async () => {
    const { a, dire, pont } = await monter();
    a.regler(auMorceau('morceau.horloge'), 1);
    dire({ type: 'horloge_midi', etat: 2, tempo: 124.5 });
    expect(a.claviers.horloge).toMatchObject({ etat: 2, tempo: 124.5 });
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(a.claviers.horloge).toBeNull();
  });
});
