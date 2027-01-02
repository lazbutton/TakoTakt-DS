// Un kit sur une autre piste que la batterie (S116) : où il va, ce qu'il porte, ce qu'on y charge, ce qu'en dit le
// moteur, ce qu'il écrit dans le fichier. Ce que toute opération sur les pistes promet (s'annuler, se rétablir au message
// près) est dans pistes.test.ts, qui part aussi d'un projet à trois kits.
import { describe, expect, it } from 'vitest';

import { coder } from '../gen/protocole';
import { NOMBRES, reglage, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { geler, importe, lireVecteur, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard } from './essais/hasard';
import { sonDUsine } from './essais/sons';
import {
  aLaConsole,
  aLAtelier,
  appliquer,
  aUnKit,
  aUnSonDs,
  BATTERIE,
  chargerSon,
  compiler,
  compilerEcart,
  compilerOperation,
  ecrireProjet,
  ErreurOperation,
  Historique,
  lireProjet,
  motifVide,
  nomDeLaPiste,
  pasDeLaPiste,
  projetNeuf,
  PROJET_NU,
  sonDeLaPiste,
  sorteDe,
  teinteDeLaPiste,
  tranchePour,
  TRANCHES_DE_PISTE,
  valeurDe,
  type Adresse,
  type Operation,
  type Projet,
} from './index';

const a = (tranche: number, rang: number, id: IdReglage): Adresse => ({ tranche, rang, id });
const regler = (adresse: Adresse, valeur: number): Operation => ({ op: 'regler', adresse, valeur });
const faire = (p: Projet, ...operations: Operation[]): Projet => operations.reduce((q, o) => appliquer(q, o).projet, p);
const etat = (p: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p)).etat();
const KIT: Operation = { op: 'ajouter_piste', sorte: 'batterie' };
const deuxKits = (): Projet => faire(projetNeuf('Deux'), KIT);
const temoin = (): Projet => lireProjet(lireVecteur('projets/v3_deux_kits.atelier'));

describe('un kit de plus', () => {
  it('va à la première tranche d’instrument libre, porte huit fûts et pas un pas, et se nomme comme une copie', () => {
    const p = deuxKits();
    expect(p.places).toEqual([0, 1, 2, 3, BATTERIE, 8]);
    expect([aUnKit(p, 8), sorteDe(p, 8), aUnKit(p, 0), aUnKit(p, 9)]).toEqual([true, 'batterie', false, false]);
    expect([nomDeLaPiste(p, 8), teinteDeLaPiste(p, 8)]).toEqual(['Drums 2', 'ambre']);
    expect([p.pistes[8]?.futs.length, p.pistes[8]?.pas.length, motifVide(p, 8)]).toEqual([8, 0, true]);
    // Le son et les notes de départ : ceux de la batterie d'un projet neuf.
    expect(p.pistes[8]?.futs).toEqual(p.pistes[BATTERIE]?.futs);
    expect(p.pistes[8]?.reglages).toEqual({ 'piste.sorte': 1 });
    expect(p.pistes[BATTERIE]?.reglages).toEqual({});
  });

  it('prend la tranche de la batterie si elle est libre, et n’a alors rien à dire de sa sorte', () => {
    const sans = faire(deuxKits(), { op: 'retirer_piste', tranche: BATTERIE });
    expect(tranchePour(sans, 'batterie')).toBe(BATTERIE);
    for (const o of [KIT, { op: 'dupliquer_piste', tranche: 8 }] as const) {
      const p = faire(sans, o);
      expect(p.places.at(-1)).toBe(BATTERIE);
      expect(p.pistes[BATTERIE]?.reglages).toEqual({});
    }
  });

  it('il y en a autant que de pistes', () => {
    let p = PROJET_NU;
    while (tranchePour(p, 'batterie') !== null) p = faire(p, KIT);
    expect(p.places).toEqual([4, 0, 1, 2, 3, 8, 9, 10]);
    expect(p.places.every((t) => sorteDe(p, t) === 'batterie')).toBe(true);
    expect(() => faire(p, KIT)).toThrow(ErreurOperation);
    const texte = ecrireProjet(p);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
    expect(p.places.reduce((q, tranche) => faire(q, { op: 'retirer_piste', tranche }), p)).toEqual(PROJET_NU);
  });

  it('un kit prend d’abord la tranche de la batterie, puis celles des instruments', () => {
    const p = projetNeuf('');
    expect(tranchePour(p, 'batterie')).toBe(8);
    const sans = faire(p, { op: 'retirer_piste', tranche: BATTERIE });
    expect([tranchePour(sans, 'batterie'), tranchePour(sans, 'basse')]).toEqual([BATTERIE, 8]);
  });
});

describe('ce qu’un kit de plus porte, et ce qu’il refuse', () => {
  const p = geler(deuxKits());
  const cas: readonly (readonly [string, Operation, Operation])[] = [
    ['un réglage', regler(a(8, 2, 'fut_corps.accord'), 90), regler(a(8, 0, 'filtre1.coupure'), 900)],
    ['un pas', regler(a(8, 511, 'frappe.actif'), 1), regler(a(8, 0, 'pas.actif'), 1)],
    [
      'un verrou',
      { op: 'verrouiller', tranche: 8, pas: 200, cible: 'fut_corps.accord@3', valeur: 80 },
      { op: 'verrouiller', tranche: 8, pas: 200, cible: 'filtre1.coupure', valeur: 80 },
    ],
    [
      'un fil',
      { op: 'poser_fil', tranche: 8, rang: 0, fil: { source: 'velocite', cible: 'fut_corps.accord', reglages: {} } },
      { op: 'poser_fil', tranche: 8, rang: 0, fil: { source: 'velocite', cible: 'osc1.fin', reglages: {} } },
    ],
    [
      'des frappes à la suite',
      { op: 'poser_pas', tranche: 8, rang: 508, pas: [{ reglages: { 'frappe.actif': 1 }, verrous: {} }] },
      { op: 'dessiner', tranche: 8, lfo: 'lfo1', points: [[0, 0, 0]] },
    ],
  ];
  it.each(cas)('%s', (_, oui, non) => {
    const { projet } = compilerOperation(p, oui);
    expect(projet).not.toBe(p);
    expect(projet.pistes[BATTERIE]).toBe(p.pistes[BATTERIE]);
    expect(() => faire(p, non)).toThrow(ErreurOperation);
  });

  it('un instrument, lui, n’a ni fût ni frappe', () => {
    for (const o of cas.map(([, oui]) => oui).filter((o) => o.op !== 'poser_pas')) {
      const surLInstrument: Operation =
        o.op === 'regler' ? { ...o, adresse: { ...o.adresse, tranche: 0 } } : ({ ...o, tranche: 0 } as Operation);
      expect(() => faire(p, surLInstrument)).toThrow(ErreurOperation);
    }
  });

  it('ses pas sont ses frappes ; vider son motif les ôte, pas ses fûts', () => {
    const q = faire(p, regler(a(8, 70, 'frappe.actif'), 1), regler(a(8, 1, 'fut_corps.accord'), 77));
    const piste = q.pistes[8];
    if (piste === undefined) throw new Error('pas de kit');
    expect(pasDeLaPiste(8, piste)).toHaveLength(NOMBRES.futs * NOMBRES.pas);
    expect([motifVide(q, 8), pasDeLaPiste(8, piste)[70]?.reglages]).toEqual([false, { 'frappe.actif': 1 }]);
    const vide = faire(q, { op: 'vider_motif', tranche: 8 });
    expect([motifVide(vide, 8), valeurDe(vide, a(8, 1, 'fut_corps.accord'))]).toEqual([true, 77]);
  });

  it('ne se met pas du côté DS : la console n’a que sa batterie', () => {
    const q = faire(importe(), { op: 'retirer_piste', tranche: 0 }, KIT);
    expect(q.places.at(-1)).toBe(0);
    expect(faire(q, regler(a(0, 0, 'piste.cote'), 0))).toBe(q);
    expect([aUnSonDs(q, 0), aUnSonDs(q, BATTERIE)]).toEqual([false, true]);
    // Seul un kit de plus est à l'Atelier, et le coupe-continu avec lui.
    const seul = q.places.filter((t) => t !== 0).reduce((r, tranche) => faire(r, { op: 'retirer_piste', tranche }), q);
    expect(aLAtelier(seul)).toBe(true);
  });
});

describe('un son de la famille des kits', () => {
  const neon = sonDUsine('kits/neon');
  const reese = sonDUsine('basses/reese_pousse');

  it('va sur toute piste qui est un kit, et sur elle seulement', () => {
    const p = geler(deuxKits());
    for (const tranche of [BATTERIE, 8]) {
      const q = faire(p, chargerSon(p, tranche, 'kits/neon', neon));
      expect(q.pistes[tranche]?.son).toMatchObject({ nom: 'Néon', origine: 'kits/neon' });
      expect(sonDeLaPiste(q, tranche, neon).futs).toEqual(neon.futs);
      expect(() => chargerSon(p, tranche, 'basses/reese_pousse', reese)).toThrow(ErreurOperation);
    }
    // Chargé des deux côtés, c'est le même kit.
    const deux = faire(p, chargerSon(p, BATTERIE, 'k', neon), chargerSon(p, 8, 'k', neon));
    expect(deux.pistes[8]?.futs).toEqual(deux.pistes[BATTERIE]?.futs);
    expect(() => chargerSon(p, 0, 'kits/neon', neon)).toThrow(ErreurOperation);
    expect(faire(projetNeuf(''), { ...KIT, son: { id: 'kits/neon', fichier: neon } }).pistes[8]?.son.nom).toBe('Néon');
  });
});

describe('la copie de la batterie', () => {
  const pompe = (source: number): Operation => ({
    op: 'poser_effet',
    tranche: BATTERIE,
    emplacement: 0,
    effet: { sorte: 'pompe', reglages: { 'pompe.source': source } },
  });

  it('dit au moteur ce que dit la batterie, ses verrous par verrou_frappe', () => {
    const h = new Hasard(1160);
    let p = faire(projetPlein(), { op: 'retirer_piste', tranche: 2 });
    for (let i = 0; i < 400; i++) {
      const o = operationAuHasard(h, p);
      // D'un autre type, la batterie quitterait sa tranche.
      const sEnVa = o.op === 'changer_sorte' && o.tranche === BATTERIE;
      if (!o.op.endsWith('_piste') && !sEnVa) p = faire(p, o);
    }
    p = faire(p, regler(a(BATTERIE, 0, 'suiveur.source'), 5));
    // Le hasard n'en laisse pas toujours un : un réglage de plus au registre change son tirage.
    p = faire(p, { op: 'verrouiller', tranche: BATTERIE, pas: 200, cible: 'fut_corps.accord@3', valeur: 80 });
    const { projet, messages } = compilerOperation(p, { op: 'dupliquer_piste', tranche: BATTERIE });
    const t = projet.places.at(-1) ?? -1;
    const dite = (tranche: number): unknown =>
      Object.values(etat(projet) as Record<string, readonly (readonly [string, unknown])[] | string>).map((l) =>
        typeof l === 'string'
          ? ''
          : l
              .filter(([cle]) => cle.startsWith(`${tranche}/`) && !/piste\.(sorte|cote)$/.test(cle))
              .map(([cle, v]) => [cle.replace(/^\d+\/(frappe )?/, ''), v])
              .sort(([x], [y]) => (String(x) < String(y) ? -1 : 1)),
      );
    expect(dite(t)).toEqual(dite(BATTERIE));
    const types = new Set(messages.map((m) => m.type));
    expect([types.has('verrou_frappe'), types.has('verrou')]).toEqual([true, false]);
    expect(valeurDe(projet, a(t, 0, 'piste.sorte'))).toBe(1);
    // Un message de la batterie n'est jamais verrou_frappe : ce qu'on envoyait hier est ce qu'on envoie.
    expect(compiler(p).some((m) => m.type === 'verrou_frappe' && m.tranche === BATTERIE)).toBe(false);
  });

  it('joue dans les mêmes scènes ; ce qu’elles disent des fûts reste à la batterie', () => {
    const p = faire(
      projetNeuf(''),
      regler(a(TRANCHE_MORCEAU, 1, 'scene.batterie'), 0),
      regler(a(TRANCHE_MORCEAU, 2, 'scene.fut3'), 0),
      { op: 'dupliquer_piste', tranche: BATTERIE },
    );
    expect([0, 1, 2].map((rang) => valeurDe(p, a(TRANCHE_MORCEAU, rang, 'scene.piste6')))).toEqual([1, 0, 1]);
    const q = faire(p, { op: 'retirer_piste', tranche: 8 });
    expect(q.morceau.scenes[2]?.reglages).toEqual({ 'scene.fut3': 0 });
    expect(q.morceau.scenes[1]?.reglages).toEqual({ 'scene.batterie': 0 });
  });

  it('écoutait la batterie entière : elle s’écoute ; un de ses fûts : elle l’écoute encore', () => {
    for (const [source, chez] of [
      [4, 13],
      [6, 6],
    ] as const) {
      const p = faire(projetNeuf(''), pompe(source), { op: 'dupliquer_piste', tranche: BATTERIE });
      expect(valeurDe(p, a(8, 0, 'pompe.source'))).toBe(chez);
      expect(valeurDe(p, a(BATTERIE, 0, 'pompe.source'))).toBe(source);
    }
    // Le kit de plus s'en va : ce qui l'écoutait revient au Kick. La batterie s'en va : ce qui l'écoutait aussi, l'autre
    // kit ne prend pas sa place.
    const p = faire(deuxKits(), regler(a(0, 0, 'suiveur.source'), 13), regler(a(1, 0, 'suiveur.source'), 7));
    expect(valeurDe(faire(p, { op: 'retirer_piste', tranche: 8 }), a(0, 0, 'suiveur.source'))).toBe(5);
    expect(valeurDe(faire(p, { op: 'retirer_piste', tranche: BATTERIE }), a(1, 0, 'suiveur.source'))).toBe(5);
  });

  it('venue de la DS, ne garde rien de la console', () => {
    const p = faire(
      aLaConsole(importe()),
      { op: 'retirer_piste', tranche: 1 },
      { op: 'dupliquer_piste', tranche: BATTERIE },
    );
    expect(p.places.at(-1)).toBe(1);
    expect([p.pistes[1]?.ds, aUnSonDs(p, 1), aUnSonDs(p, BATTERIE)]).toEqual([{}, false, true]);
    expect([valeurDe(p, a(1, 0, 'piste.cote')), valeurDe(p, a(BATTERIE, 0, 'piste.cote'))]).toEqual([1, 0]);
  });
});

describe('une tranche qui passe d’un instrument à un kit d’un trait', () => {
  // Annuler, rétablir, tout refaire en une opération : le moteur doit y laisser l'état d'un rechargement complet.
  const instrument = (): Projet => {
    const h = new Hasard(77);
    let p = faire(projetNeuf(''), { op: 'ajouter_piste', sorte: 'melodie' });
    for (let i = 0; i < 1500; i++) {
      const o = operationAuHasard(h, p);
      // Un changement de type en ferait un kit : il doit rester un instrument.
      if ('tranche' in o && o.tranche === 8 && !o.op.endsWith('_piste') && o.op !== 'changer_sorte') p = faire(p, o);
    }
    expect(aUnKit(p, 8)).toBe(false);
    return p;
  };
  const enKit = (p: Projet): Operation => ({
    op: 'ensemble',
    nom: 'essai',
    operations: [
      { op: 'retirer_piste', tranche: 8 },
      { ...KIT, son: { id: 'kits/neon', fichier: sonDUsine('kits/neon') } },
      ...(aUnKit(p, 8) ? [] : [regler(a(8, 130, 'frappe.actif'), 1)]),
      { op: 'verrouiller', tranche: 8, pas: 130, cible: 'fut_corps.accord@2', valeur: 99 },
    ],
  });

  it('la sorte part d’abord, seule, et rien ne reste de l’une dans l’autre', () => {
    const p = geler(instrument());
    expect(JSON.stringify(etat(p))).toContain('"8/');
    const h = new Historique(p);
    const moteur = new FauxMoteur('fil gardé').recevoir(h.tout());
    const allee = h.faire(enKit(p));
    expect(allee[0]).toEqual({ type: 'reglage', tranche: 8, rang: 0, id: reglage('piste.sorte').code, valeur: 1 });
    expect(moteur.recevoir(allee).etat()).toEqual(etat(h.projet));
    const retour = h.annuler();
    expect(retour[0]).toEqual({ type: 'reglage', tranche: 8, rang: 0, id: reglage('piste.sorte').code, valeur: 0 });
    expect(moteur.recevoir(retour).etat()).toEqual(etat(p));
    expect(h.projet).toEqual(p);
    expect(h.retablir()).toEqual(allee);
  });

  it('un fichier qui mêle les deux ne dit au moteur que ce que la piste est', () => {
    // Des réglages d'instrument dans le son d'un kit, un fil et un verrou vers un oscillateur : gardés, jamais envoyés.
    const texte = JSON.stringify({
      format: 'takotakt-atelier',
      version: 3,
      pistes: [
        {
          adresse: 8,
          reglages: { 'piste.sorte': 1 },
          son: {
            reglages: { 'filtre1.coupure': 900, 'suiveur.source': 2 },
            fils: [{ source: 'lfo1', cible: 'osc1.fin' }],
            dessins: { lfo1: [[0, 1, 0]] },
          },
          futs: [{ frappes: [{ verrous: { 'filtre1.coupure': 500, 'fut_corps.accord': 70 } }] }],
        },
      ],
    });
    const p = lireProjet(texte);
    const dits = compiler(p).flatMap((m): (string | number)[] =>
      'valeurs' in m ? m.valeurs.map((v) => v.id) : [m.type],
    );
    expect(dits).toEqual([
      'projet_debut',
      reglage('piste.sorte').code,
      reglage('suiveur.source').code,
      'verrou_frappe',
      'projet_fin',
    ]);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    // Et l'instrument qui prendra sa place reçoit bien les siens.
    const q = faire(p, { op: 'retirer_piste', tranche: 8 });
    expect(new FauxMoteur('fil gardé').recevoir(compiler(p)).recevoir(compilerEcart(p, q)).etat()).toEqual(etat(q));
  });
});

describe('le fichier', () => {
  it('prend la version 3 avec un kit de plus, et la perd avec lui : un projet d’aujourd’hui ne change pas d’un octet', () => {
    const neuf = projetNeuf('Deux');
    expect(ecrireProjet(neuf)).toContain('"version": 2,');
    const deux = ecrireProjet(deuxKits());
    expect(deux).toContain('"version": 3,');
    expect(deux).toContain('"reglages": {"piste.sorte": 1}');
    expect(lireProjet(deux)).toEqual(deuxKits());
    expect(ecrireProjet(faire(deuxKits(), { op: 'retirer_piste', tranche: 8 }))).toBe(ecrireProjet(neuf));
  });

  it('le témoin de la version 3 porte trois kits, et part au moteur octet pour octet de la même façon', () => {
    const p = temoin();
    expect(p.places.filter((t) => aUnKit(p, t))).toEqual([4, 8, 1]);
    expect(TRANCHES_DE_PISTE.filter((t) => sorteDe(p, t) === 'accords')).toEqual([0]);
    const messages = compiler(p);
    expect(messages.filter((m) => m.type === 'verrou_frappe').map((m) => [m.tranche, m.frappe])).toEqual([
      [8, 192],
      [8, 192],
    ]);
    expect(messages.filter((m) => m.type === 'verrou').map((m) => [m.tranche, m.pas])).toEqual([
      [0, 0],
      [4, 4],
    ]);
    for (const m of messages) expect(coder(m).length).toBeGreaterThan(5);
  });
});
