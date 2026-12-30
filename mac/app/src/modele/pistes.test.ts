// Les pistes d'un projet : en ajouter, en retirer, les dupliquer, les déplacer, les nommer, les teinter, les vider ; ce
// que chacune de ces opérations envoie au moteur, et ce qui la défait. Le nombre de pistes vient du contrat.
import { describe, expect, it } from 'vitest';

import { borner, reglage, TRANCHE_MORCEAU, TRANCHES, type IdReglage } from '../gen/registre';
import { geler, importe, lireVecteur, projetPlein } from './essais/exemples';
import { FauxMoteur, type Variante } from './essais/faux_moteur';
import { Hasard, operationAuHasard, pisteAuHasard } from './essais/hasard';
import { sonDUsine } from './essais/sons';
import {
  appliquer,
  aUnKit,
  aLaConsole,
  aUnSonDs,
  avecLeContinu,
  BATTERIE,
  compiler,
  compilerOperation,
  ecrireProjet,
  ErreurOperation,
  Historique,
  lesPistes,
  lireProjet,
  motifVide,
  nomDeLaPiste,
  placeDeLaTranche,
  projetNeuf,
  PROJET_NU,
  reglageDeScene,
  sonProche,
  sourceDeLaPiste,
  SORTES,
  sorteDe,
  teinteDeLaPiste,
  TEINTES_DE_PISTE,
  trancheALaPlace,
  trancheEcoutee,
  tranchePour,
  TRANCHES_DE_PISTE,
  valeurDe,
  variationDeScene,
  type Adresse,
  type Operation,
  type Projet,
  type Sorte,
} from './index';

const MAX = TRANCHES_DE_PISTE.length;
const VARIANTES: readonly Variante[] = ['fil remis à zéro', 'fil gardé'];
const a = (tranche: number, rang: number, id: IdReglage): Adresse => ({ tranche, rang, id });
const regler = (adresse: Adresse, valeur: number): Operation => ({ op: 'regler', adresse, valeur });
const faire = (p: Projet, ...operations: Operation[]): Projet => operations.reduce((q, o) => appliquer(q, o).projet, p);
const noms = (p: Projet): string[] => lesPistes(p).map((x) => nomDeLaPiste(p, x.tranche));
const etat = (p: Projet, v: Variante = 'fil gardé'): unknown => new FauxMoteur(v).recevoir(compiler(p)).etat();
/** Ce qu'il faut au plus pour remplir un projet : une piste de chaque sorte qui manque, puis des instruments. */
function prochaine(p: Projet): Sorte | null {
  const absente = SORTES.find((s) => tranchePour(p, s) !== null && !p.places.some((t) => sorteDe(p, t) === s));
  return absente ?? (tranchePour(p, 'melodie') === null ? null : 'melodie');
}
/** Le projet plein à ras bord. */
function rempli(p: Projet): Projet {
  for (let q = p; ;) {
    const sorte = prochaine(q);
    if (sorte === null) return q;
    q = faire(q, { op: 'ajouter_piste', sorte });
  }
}
/** Ce qui parle d'une piste qui n'est pas là, une scène, un suiveur ou une Pompe qui l'écoute : la piste venue puis
 * retirée l'effacerait. */
function dUneAbsente(p: Projet, o: Operation): boolean {
  const absente = (t: number): boolean => !p.places.includes(t);
  const ecoute = (id: 'suiveur.source' | 'pompe.source', v: unknown): boolean =>
    typeof v === 'number' && absente(trancheEcoutee(borner(reglage(id), v)));
  if (o.op === 'poser_effet') return ecoute('pompe.source', o.effet?.reglages['pompe.source']);
  if (o.op !== 'regler') return false;
  const { id } = o.adresse;
  if (id === 'suiveur.source' || id === 'pompe.source') return ecoute(id, o.valeur);
  return TRANCHES_DE_PISTE.some((t) => absente(t) && [reglageDeScene(t), variationDeScene(t)].includes(id));
}

/** Un projet où il reste une place, et dont chaque piste a de tout : des sons, des effets, des fils, des pas. Leurs noms
 * et leurs teintes diffèrent encore. */
function riche(): Projet {
  const h = new Hasard(101);
  let p = faire(projetPlein(), { op: 'retirer_piste', tranche: 2 });
  for (let i = 0; i < 400; i++) {
    const o = operationAuHasard(h, p);
    const desPistes =
      o.op.endsWith('_piste') || o.op === 'changer_sorte' || (o.op === 'nommer' && o.cible.quoi === 'piste');
    if (!desPistes && !dUneAbsente(p, o)) p = faire(p, o);
  }
  return p;
}

const DEPARTS: readonly (readonly [string, () => Projet])[] = [
  ['sans aucune piste', () => PROJET_NU],
  ['neuf', () => projetNeuf('Neuf')],
  ['importé de la DS', importe],
  ['plein de tout', riche],
  ['sans batterie', () => faire(projetNeuf(''), { op: 'retirer_piste', tranche: BATTERIE })],
  ['à trois kits', () => lireProjet(lireVecteur('projets/v3_deux_kits.atelier'))],
];

describe('les tranches et les places', () => {
  it('viennent du contrat : une batterie, des instruments, et une scène qui parle de chacune', () => {
    expect(TRANCHES_DE_PISTE).toEqual([0, 1, 2, 3, 4, 8, 9, 10]);
    expect(TEINTES_DE_PISTE.length).toBeGreaterThanOrEqual(MAX);
    expect(new Set(TEINTES_DE_PISTE).size).toBe(TEINTES_DE_PISTE.length);
    const scenes = TRANCHES_DE_PISTE.map(reglageDeScene);
    expect(scenes).toEqual([
      'scene.accords',
      'scene.basse',
      'scene.arpege',
      'scene.melodie',
      'scene.batterie',
      'scene.piste6',
      'scene.piste7',
      'scene.piste8',
    ]);
    expect(reglageDeScene(5)).toBeNull();
  });

  it('un projet neuf en a cinq, une de chaque sorte ; un import aussi', () => {
    for (const p of [projetNeuf(''), importe()]) {
      expect(p.places).toEqual([0, 1, 2, 3, 4]);
      expect(p.places.map((t) => sorteDe(p, t))).toEqual(SORTES);
      expect(noms(p)).toEqual(['Chords', 'Bass', 'Arp', 'Melody', 'Drums']);
      expect(p.places.map((t) => teinteDeLaPiste(p, t))).toEqual(['rose', 'bleu', 'vert', 'violet', 'cyan']);
    }
  });

  it('une place va de 1 à la dernière, une tranche libre n’en a pas', () => {
    const p = faire(
      projetNeuf(''),
      { op: 'deplacer_piste', tranche: 4, place: 1 },
      { op: 'retirer_piste', tranche: 2 },
    );
    expect(p.places).toEqual([4, 0, 1, 3]);
    expect([0, 1, 2, 4, 5].map((place) => trancheALaPlace(p, place))).toEqual([null, 4, 0, 3, null]);
    expect([0, 1, 2, 3, 4, 5].map((t) => placeDeLaTranche(p, t))).toEqual([2, 3, null, 4, 1, null]);
    expect(lesPistes(p).map((x) => [x.place, x.tranche, x.piste === p.pistes[x.tranche]])).toEqual([
      [1, 4, true],
      [2, 0, true],
      [3, 1, true],
      [4, 3, true],
    ]);
  });

  it('la sorte se lit du motif', () => {
    const cas: readonly (readonly [sens: number, suit: number, Sorte])[] = [
      [4, 1, 'accords'],
      [5, 1, 'basse'],
      [0, 1, 'arpege'],
      [1, 1, 'arpege'],
      [2, 1, 'arpege'],
      [3, 1, 'arpege'],
      [5, 0, 'melodie'],
      // Sans les accords, la note des pas : le moteur n'a rien d'autre à jouer.
      [4, 0, 'melodie'],
      [0, 0, 'melodie'],
    ];
    for (const [sens, suit, sorte] of cas) {
      const p = faire(projetNeuf(''), regler(a(1, 0, 'motif.sens'), sens), regler(a(1, 0, 'motif.suit'), suit));
      expect(sorteDe(p, 1), `${sens} ${suit}`).toBe(sorte);
    }
    const batterie = faire(projetNeuf(''), regler(a(BATTERIE, 0, 'motif.sens'), 5));
    expect(sorteDe(batterie, BATTERIE)).toBe('batterie');
    expect(sorteDe(faire(batterie, { op: 'retirer_piste', tranche: BATTERIE }), BATTERIE)).toBeNull();
  });

  it('une teinte que cette version ne connaît pas se garde, et ne se montre pas', () => {
    const p = projetPlein();
    expect(p.pistes[0]?.teinte).toBe('nacre');
    expect(teinteDeLaPiste(p, 0)).toBe('rose');
    expect(ecrireProjet(p)).toContain('"teinte": "nacre"');
    // Sans nom ni teinte : ceux de la sorte.
    expect([nomDeLaPiste(p, 3), teinteDeLaPiste(p, 3)]).toEqual(['Arp', 'vert']);
  });
});

describe('autant de pistes que le contrat en permet', () => {
  it.each(DEPARTS)('ajoutées puis retirées rendent le projet de départ, octet pour octet : %s', (_, depart) => {
    const p = geler(depart());
    const h = new Historique(p);
    const ajoutees: number[] = [];
    for (let sorte = prochaine(p); sorte !== null; sorte = prochaine(h.projet)) {
      const tranche = tranchePour(h.projet, sorte);
      h.faire(avecLeContinu(h.projet, { op: 'ajouter_piste', sorte }));
      geler(h.projet);
      expect(h.projet.places.at(-1)).toBe(tranche);
      if (tranche !== null) ajoutees.push(tranche);
      const texte = ecrireProjet(h.projet);
      expect(ecrireProjet(lireProjet(texte))).toBe(texte);
      expect(lireProjet(texte)).toEqual(h.projet);
    }
    expect(h.projet.places).toHaveLength(MAX);
    expect(new Set(h.projet.places)).toEqual(new Set(TRANCHES_DE_PISTE));
    expect(new Set(noms(h.projet)).size).toBe(MAX);
    const teintes = h.projet.places.map((t) => teinteDeLaPiste(h.projet, t));
    // Le projet de départ peut avoir donné deux fois la même : chaque piste de plus en prend une libre.
    const avant = p.places.map((t) => teinteDeLaPiste(p, t));
    expect(new Set(teintes).size).toBe(new Set(avant).size + ajoutees.length);
    // Dans un autre ordre que celui où elles sont venues.
    for (const tranche of [...ajoutees.slice(1), ...ajoutees.slice(0, 1)])
      h.faire(avecLeContinu(h.projet, { op: 'retirer_piste', tranche }));
    // Un projet sans aucune piste n'a personne à l'Atelier : le coupe-continu y revient coupé, comme il était.
    expect(ecrireProjet(h.projet)).toBe(ecrireProjet(p));
    while (h.aAnnuler !== null) h.annuler();
    expect(ecrireProjet(h.projet)).toBe(ecrireProjet(p));
  });

  it('un projet rempli se relit pareil dans tout ordre des places', () => {
    const p = rempli(projetNeuf('Plein'));
    const q = p.places
      .toReversed()
      .reduce((r, tranche, i) => faire(r, { op: 'deplacer_piste', tranche, place: i + 1 }), p);
    expect(q.places).toEqual(p.places.toReversed());
    const texte = ecrireProjet(q);
    expect(lireProjet(texte)).toEqual(q);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
    expect(compiler(q)).toEqual(compiler(p));
  });

  it('sans aucune piste, il s’écrit, se relit, et ne dit rien des pistes au moteur', () => {
    const p = projetNeuf('').places.reduce<Projet>(
      (q, tranche) => faire(q, { op: 'retirer_piste', tranche }),
      projetNeuf(''),
    );
    expect([p.places, p.pistes]).toEqual([[], []]);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    expect(compiler(p).filter((m) => 'tranche' in m && m.tranche < 5)).toEqual([]);
  });
});

/** Chaque opération sur les pistes, sur ce projet. */
function operations(p: Projet): readonly Operation[] {
  const l: Operation[] = [];
  const [premiere, derniere] = [p.places[0], p.places.at(-1)];
  for (const sorte of SORTES) {
    if (tranchePour(p, sorte) === null) continue;
    const son = sorte === 'batterie' ? 'kits/neon' : 'nappes/choeur_pousse';
    l.push({ op: 'ajouter_piste', sorte });
    l.push({
      op: 'ajouter_piste',
      sorte,
      place: 1,
      nom: 'Acide',
      teinte: 'ambre',
      son: { id: son, fichier: sonDUsine(son) },
    });
  }
  for (const tranche of p.places) {
    l.push({ op: 'retirer_piste', tranche });
    if (tranchePour(p, aUnKit(p, tranche) ? 'batterie' : 'melodie') !== null)
      l.push({ op: 'dupliquer_piste', tranche });
    l.push({ op: 'vider_motif', tranche }, { op: 'teinter_piste', tranche, teinte: 'lilas' });
    l.push({ op: 'nommer', cible: { quoi: 'piste', tranche }, nom: 'Été' });
  }
  if (premiere !== undefined && derniere !== undefined && premiere !== derniere) {
    l.push({ op: 'deplacer_piste', tranche: premiere, place: p.places.length });
    l.push({ op: 'deplacer_piste', tranche: derniere, place: 1 });
  }
  return l;
}

describe.each(DEPARTS)('chaque opération, sur un projet %s', (_, depart) => {
  it.each(VARIANTES)('s’annule et se rétablit, au message près (%s)', (variante) => {
    const p = geler(depart());
    const avant = etat(p, variante);
    for (const o of operations(p)) {
      const h = new Historique(p);
      const moteur = new FauxMoteur(variante).recevoir(h.tout());
      const allee = h.faire(avecLeContinu(p, o));
      moteur.recevoir(allee);
      geler(h.projet);
      const [fait, ici] = [ecrireProjet(h.projet), moteur.etat()];
      expect(ici, o.op).toEqual(etat(h.projet, variante));
      const retour = h.annuler();
      moteur.recevoir(retour);
      expect(h.aAnnuler).toBeNull();
      expect(ecrireProjet(h.projet)).toBe(ecrireProjet(p));
      expect(h.projet, o.op).toEqual(p);
      expect(moteur.etat(), o.op).toEqual(avant);
      // Rétablir redit exactement ce que faire avait dit, et annuler encore, ce qu'annuler avait dit.
      expect(h.retablir()).toEqual(allee);
      expect(ecrireProjet(h.projet)).toBe(fait);
      expect(h.annuler()).toEqual(retour);
    }
  });
});

describe('cinq cents changements de pistes au hasard', { timeout: 60_000 }, () => {
  it('laissent le moteur dans l’état d’un rechargement complet, et s’annulent tous', () => {
    const h = new Hasard(116);
    const histoire = new Historique(geler(riche()));
    const depart = ecrireProjet(histoire.projet);
    const moteur = new FauxMoteur('fil gardé').recevoir(histoire.tout());
    for (let i = 0; i < 500; i++) {
      const p = histoire.projet;
      const o = p.places.length === 0 || h.chance(0.3) ? operationAuHasard(h, p) : pisteAuHasard(h, p);
      moteur.recevoir(histoire.faire(avecLeContinu(p, o)));
      geler(histoire.projet);
      const { pistes, places } = histoire.projet;
      expect([...places].sort((x, y) => x - y)).toEqual(Object.keys(pistes).map(Number));
      if (i % 25 === 0) expect(moteur.etat(), `après ${i}`).toEqual(etat(histoire.projet));
    }
    expect(moteur.etat()).toEqual(etat(histoire.projet));
    while (histoire.aAnnuler !== null) moteur.recevoir(histoire.annuler());
    expect(ecrireProjet(histoire.projet)).toBe(depart);
    expect(moteur.etat()).toEqual(etat(histoire.projet));
  });
});

describe('une piste de plus', () => {
  it('prend la première tranche libre de sa sorte, son motif, un nom et une teinte que personne ne porte', () => {
    let p = faire(projetNeuf(''), { op: 'retirer_piste', tranche: 1 });
    expect(tranchePour(p, 'melodie')).toBe(1);
    p = faire(p, { op: 'ajouter_piste', sorte: 'melodie' });
    expect(p.places).toEqual([0, 2, 3, 4, 1]);
    expect([sorteDe(p, 1), nomDeLaPiste(p, 1), teinteDeLaPiste(p, 1)]).toEqual(['melodie', 'Melody 2', 'ambre']);
    expect(motifVide(p, 1)).toBe(true);
    for (const sorte of SORTES) {
      const seule = faire(PROJET_NU, { op: 'ajouter_piste', sorte });
      const tranche = sorte === 'batterie' ? BATTERIE : 0;
      expect(seule.places).toEqual([tranche]);
      expect(sorteDe(seule, tranche)).toBe(sorte);
    }
  });

  it('va à la place demandée, et repousse les suivantes', () => {
    const p = faire(projetNeuf(''), { op: 'retirer_piste', tranche: 3 });
    expect(faire(p, { op: 'ajouter_piste', sorte: 'basse', place: 1 }).places).toEqual([3, 0, 1, 2, 4]);
    expect(faire(p, { op: 'ajouter_piste', sorte: 'basse', place: 3 }).places).toEqual([0, 1, 3, 2, 4]);
    expect(faire(p, { op: 'ajouter_piste', sorte: 'basse', place: 5 }).places).toEqual([0, 1, 2, 4, 3]);
    // Une place libre plus loin : les pistes se suivent toujours.
    const deux = faire(p, { op: 'retirer_piste', tranche: 0 }, { op: 'retirer_piste', tranche: 1 });
    expect(faire(deux, { op: 'ajouter_piste', sorte: 'basse', place: MAX }).places).toEqual([2, 4, 0]);
    expect(faire(deux, { op: 'dupliquer_piste', tranche: 2, place: MAX }).places).toEqual([2, 4, 0]);
    expect(faire(deux, { op: 'deplacer_piste', tranche: 2, place: MAX }).places).toEqual([4, 2]);
  });

  it('arrive avec son premier son, comme si on l’y chargeait ; la batterie, avec le kit de départ ou celui qu’on lui donne', () => {
    const id = 'basses/reese_pousse';
    const depart = faire(projetNeuf(''), { op: 'retirer_piste', tranche: 1 });
    const o: Operation = { op: 'ajouter_piste', sorte: 'basse', son: { id, fichier: sonDUsine(id) } };
    const { projet, messages } = compilerOperation(depart, o);
    expect(projet.pistes[1]?.son).toMatchObject({ nom: sonDUsine(id).nom, origine: id });
    expect(projet.pistes[1]?.effets.some((e) => e !== null)).toBe(true);
    expect(new Set(messages.map((m) => ('tranche' in m ? m.tranche : -1)))).toEqual(new Set([1]));
    // Une seule annulation.
    const h = new Historique(depart);
    h.faire(o);
    h.annuler();
    expect(h.projet).toEqual(depart);

    const sans = faire(projetNeuf(''), { op: 'retirer_piste', tranche: BATTERIE });
    const kit = faire(sans, { op: 'ajouter_piste', sorte: 'batterie' });
    expect(kit.pistes[BATTERIE]).toEqual(projetNeuf('').pistes[BATTERIE]);
    const neon = { id: 'kits/neon', fichier: sonDUsine('kits/neon') };
    expect(faire(sans, { op: 'ajouter_piste', sorte: 'batterie', son: neon }).pistes[BATTERIE]?.son.nom).toBe('Néon');
    expect(() => faire(depart, { op: 'ajouter_piste', sorte: 'basse', son: neon })).toThrow(ErreurOperation);
  });

  it('joue dans toutes les scènes, même si une ligne d’un vieux fichier disait autre chose de sa tranche', () => {
    const p = faire(
      projetNeuf(''),
      { op: 'retirer_piste', tranche: 1 },
      regler(a(TRANCHE_MORCEAU, 2, 'scene.basse'), 0),
    );
    const q = faire(p, { op: 'ajouter_piste', sorte: 'arpege' });
    expect(valeurDe(q, a(TRANCHE_MORCEAU, 2, 'scene.basse'))).toBe(1);
  });
});

describe('une piste retirée', () => {
  it('laisse sa tranche comme après projet_debut, et les scènes l’oublient', () => {
    const p = riche();
    for (const tranche of p.places) {
      const scene = reglageDeScene(tranche);
      const coupee = scene === null ? p : faire(p, regler(a(TRANCHE_MORCEAU, 1, scene), 0));
      const moteur = new FauxMoteur('fil gardé').recevoir(compiler(coupee));
      const { projet, messages } = compilerOperation(coupee, { op: 'retirer_piste', tranche });
      const cles = JSON.stringify(moteur.recevoir(messages).etat());
      expect(cles).not.toContain(`"${tranche}/`);
      if (scene !== null) expect(projet.morceau.scenes.some((s) => Object.hasOwn(s.reglages, scene))).toBe(false);
      expect(projet.pistes[tranche]).toBeUndefined();
    }
  });

  it('les scènes oublient aussi les fûts de la batterie', () => {
    const p = faire(projetNeuf(''), regler(a(TRANCHE_MORCEAU, 0, 'scene.fut3'), 0));
    const q = faire(p, { op: 'retirer_piste', tranche: BATTERIE }, { op: 'ajouter_piste', sorte: 'batterie' });
    expect(q).toEqual(projetNeuf(''));
  });
});

describe('ce qui écoute une piste : un suiveur, une Pompe', () => {
  const pompe = (tranche: number, emplacement: number, source: number): Operation => ({
    op: 'poser_effet',
    tranche,
    emplacement,
    effet: { sorte: 'pompe', reglages: { 'pompe.source': source } },
  });
  const sources = (p: Projet): number[] => [
    valeurDe(p, a(0, 0, 'suiveur.source')),
    valeurDe(p, a(3, 0, 'suiveur.source')),
    valeurDe(p, a(3, 2, 'pompe.source')),
    valeurDe(p, a(5, 1, 'pompe.source')),
    valeurDe(p, a(7, 0, 'pompe.source')),
  ];

  it('chaque source du registre nomme sa tranche', () => {
    for (const id of ['suiveur.source', 'pompe.source'] as const) {
      const { choix } = reglage(id);
      const dites = choix.map((_, source) => trancheEcoutee(source));
      expect(dites).toEqual([0, 1, 2, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 8, 9, 10]);
      for (const t of TRANCHES_DE_PISTE) {
        expect(trancheEcoutee(sourceDeLaPiste(t))).toBe(t);
        expect(choix[sourceDeLaPiste(t)]).toBe(TRANCHES.find((x) => x.n === t)?.nom);
      }
    }
  });

  it('revient au Kick quand la piste s’en va, au moteur aussi ; les autres ne bougent pas ; tout se défait', () => {
    const p = faire(
      rempli(projetNeuf('')),
      regler(a(0, 0, 'suiveur.source'), 13),
      regler(a(3, 0, 'suiveur.source'), 14),
      pompe(3, 2, 13),
      pompe(5, 1, 13),
      pompe(7, 0, 1),
    );
    expect(sources(p)).toEqual([13, 14, 13, 13, 1]);
    const { projet, inverse, messages } = compilerOperation(p, { op: 'retirer_piste', tranche: 8 });
    expect(sources(projet)).toEqual([5, 14, 5, 5, 1]);
    const code = reglage('pompe.source').code;
    for (const [tranche, rang] of [
      [3, 2],
      [5, 1],
    ])
      expect(messages).toContainEqual({ type: 'reglage', tranche, rang, id: code, valeur: 5 });
    expect(new FauxMoteur('fil gardé').recevoir(compiler(p)).recevoir(messages).etat()).toEqual(etat(projet));
    expect(faire(projet, inverse)).toEqual(p);
    // La batterie : elle, et chacun de ses fûts.
    const futs = faire(p, regler(a(0, 0, 'suiveur.source'), 4), regler(a(3, 0, 'suiveur.source'), 9));
    expect(sources(faire(futs, { op: 'retirer_piste', tranche: BATTERIE }))).toEqual([5, 5, 13, 13, 1]);
  });

  it('une piste qui s’écoute elle-même : sa copie aussi ; celle qui en écoute une autre l’écoute encore', () => {
    const p = faire(
      projetNeuf(''),
      regler(a(1, 0, 'suiveur.source'), 1),
      pompe(1, 0, 1),
      pompe(1, 3, 6),
      regler(a(2, 0, 'suiveur.source'), 1),
    );
    const q = faire(p, { op: 'dupliquer_piste', tranche: 1 });
    expect(valeurDe(q, a(8, 0, 'suiveur.source'))).toBe(13);
    expect([0, 3].map((rang) => valeurDe(q, a(8, rang, 'pompe.source')))).toEqual([13, 6]);
    // L'original, et ceux qui l'écoutent, n'en savent rien.
    for (const t of p.places) expect(q.pistes[t]).toBe(p.pistes[t]);
  });
});

describe('une piste dupliquée', () => {
  /** Ce que le moteur sait d'une tranche, sans dire laquelle. */
  const dite = (p: Projet, tranche: number): unknown =>
    Object.entries(etat(p) as Record<string, readonly (readonly [string, unknown])[] | string>).map(([quoi, l]) => [
      quoi,
      typeof l === 'string'
        ? ''
        : l.flatMap(([cle, v]) => (cle.startsWith(`${tranche}/`) ? [[cle.slice(`${tranche}`.length), v]] : [])),
    ]);

  it('sonne comme l’autre, joue dans les mêmes scènes, et porte un autre nom et une autre teinte', () => {
    const depart = faire(riche(), regler(a(TRANCHE_MORCEAU, 1, 'scene.basse'), 0), regler(a(1, 0, 'piste.cote'), 1));
    const tranche = tranchePour(depart, 'melodie') ?? -1;
    const p = faire(depart, { op: 'dupliquer_piste', tranche: 1 });
    expect(p.places).toEqual([...depart.places, tranche]);
    expect(dite(p, tranche)).toEqual(dite(p, 1));
    const scene = reglageDeScene(tranche) ?? 'scene.accords';
    expect(depart.morceau.scenes.map((__, i) => valeurDe(p, a(TRANCHE_MORCEAU, i, scene)))).toEqual(
      depart.morceau.scenes.map((__, i) => valeurDe(p, a(TRANCHE_MORCEAU, i, 'scene.basse'))),
    );
    expect(new Set(noms(p)).size).toBe(p.places.length);
    expect(teinteDeLaPiste(p, tranche)).not.toBe(teinteDeLaPiste(p, 1));
    // La même, tout de suite après elle.
    expect(faire(depart, { op: 'dupliquer_piste', tranche: 1, place: 3 }).places).toEqual(
      depart.places.toSpliced(2, 0, tranche),
    );
  });

  it('compte les copies dans leur nom', () => {
    const p = faire(projetNeuf(''), { op: 'retirer_piste', tranche: 0 }, { op: 'retirer_piste', tranche: 2 });
    const q = faire(p, { op: 'dupliquer_piste', tranche: 1 }, { op: 'dupliquer_piste', tranche: 0 });
    expect(noms(q)).toEqual(['Bass', 'Melody', 'Drums', 'Bass 2', 'Bass 3']);
    const tb = faire(p, { op: 'nommer', cible: { quoi: 'piste', tranche: 1 }, nom: 'TB 303' });
    expect(noms(faire(tb, { op: 'dupliquer_piste', tranche: 1 }))[3]).toBe('TB 303 2');
  });

  it('venue de la DS, joue à l’Atelier : la console ne connaît que la piste du .sds', () => {
    const p = faire(aLaConsole(importe()), { op: 'retirer_piste', tranche: 0 });
    const q = faire(p, { op: 'dupliquer_piste', tranche: 1 });
    expect([valeurDe(q, a(1, 0, 'piste.cote')), valeurDe(q, a(0, 0, 'piste.cote'))]).toEqual([0, 1]);
    expect([aUnSonDs(q, 1), aUnSonDs(q, 0), aUnSonDs(q, BATTERIE), aUnSonDs(projetNeuf(''), 1)]).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(sonProche(q, 0)).toEqual(sonProche(q, 1));
  });
});

describe('déplacer, nommer, teinter', () => {
  it('n’envoient rien au moteur', () => {
    const p = projetPlein();
    for (const o of [
      { op: 'deplacer_piste', tranche: 4, place: 2 },
      { op: 'teinter_piste', tranche: 1, teinte: 'menthe' },
      { op: 'nommer', cible: { quoi: 'piste', tranche: 1 }, nom: 'Sub' },
    ] as const) {
      const { projet, messages } = compilerOperation(p, o);
      expect(messages, o.op).toEqual([]);
      expect(projet).not.toBe(p);
    }
  });

  it('gardent la tranche de chacune : seul l’ordre change', () => {
    const p = projetNeuf('');
    expect(faire(p, { op: 'deplacer_piste', tranche: 0, place: 4 }).places).toEqual([1, 2, 3, 0, 4]);
    expect(faire(p, { op: 'deplacer_piste', tranche: 3, place: 2 }).places).toEqual([0, 3, 1, 2, 4]);
    expect(faire(p, { op: 'deplacer_piste', tranche: 3, place: 2 }).pistes).toBe(p.pistes);
    // Là où elle est déjà : rien à annuler.
    expect(faire(p, { op: 'deplacer_piste', tranche: 3, place: 4 })).toBe(p);
  });

  it('un nom effacé rend celui de la sorte', () => {
    const nommer = (nom: string): Projet =>
      faire(projetNeuf(''), { op: 'nommer', cible: { quoi: 'piste', tranche: 1 }, nom });
    expect(nomDeLaPiste(nommer('  Sub\n'), 1)).toBe('Sub');
    expect(nomDeLaPiste(nommer(' '), 1)).toBe('Bass');
  });
});

describe('vider un motif', () => {
  it('retire les pas et leurs verrous, garde le motif et sa sorte', () => {
    const p0 = faire(riche(), { op: 'dupliquer_piste', tranche: BATTERIE });
    const jouer = (tranche: number): Operation[] => [
      regler(a(tranche, 0, 'motif.longueur'), 48),
      regler(a(tranche, 5, aUnKit(p0, tranche) ? 'frappe.actif' : 'pas.actif'), 1),
      { op: 'verrouiller', tranche, pas: 9, cible: 'macro.valeur', valeur: 12 },
    ];
    const p = faire(p0, ...p0.places.flatMap(jouer));
    for (const tranche of p.places) {
      const q = faire(p, { op: 'vider_motif', tranche });
      expect(motifVide(q, tranche)).toBe(true);
      expect(q.pistes[tranche]?.motif).toBe(p.pistes[tranche]?.motif);
      expect(q.pistes[tranche]?.son).toBe(p.pistes[tranche]?.son);
      expect(sorteDe(q, tranche)).toBe(sorteDe(p, tranche));
      expect(motifVide(p, tranche)).toBe(false);
      const verrou = tranche !== BATTERIE && aUnKit(p, tranche) ? 'verrou_frappe' : 'verrou';
      expect(compilerOperation(p, { op: 'vider_motif', tranche }).messages.map((m) => m.type)).toContain(verrou);
      // Déjà vide : rien à annuler.
      expect(faire(q, { op: 'vider_motif', tranche })).toBe(q);
    }
    // Un pas éteint qui garde sa force ne joue pas : le motif est vide pour qui l'écoute.
    const eteint = faire(projetNeuf(''), regler(a(1, 3, 'pas.velocite'), 40));
    expect(motifVide(eteint, 1)).toBe(true);
    expect(faire(eteint, { op: 'vider_motif', tranche: 1 })).toEqual(projetNeuf(''));
  });
});

describe('une opération refusée', () => {
  const trois = faire(projetNeuf(''), { op: 'retirer_piste', tranche: 1 }, { op: 'retirer_piste', tranche: 2 });
  const plein = rempli(projetNeuf(''));
  const cas: readonly (readonly [string, Projet, Operation])[] = [
    ['une piste de trop', plein, { op: 'ajouter_piste', sorte: 'basse' }],
    ['un kit de trop', plein, { op: 'ajouter_piste', sorte: 'batterie' }],
    ['une copie de trop', plein, { op: 'dupliquer_piste', tranche: 0 }],
    ['une copie de la batterie de trop', plein, { op: 'dupliquer_piste', tranche: BATTERIE }],
    ['changer une piste de sorte', trois, regler(a(0, 0, 'piste.sorte'), 1)],
    ['une place qui n’existe pas', trois, { op: 'ajouter_piste', sorte: 'basse', place: MAX + 1 }],
    ['une place avant la première', trois, { op: 'ajouter_piste', sorte: 'basse', place: 0 }],
    ['une teinte inconnue', trois, { op: 'teinter_piste', tranche: 0, teinte: 'nacre' as 'rose' }],
    [
      'une piste neuve d’une teinte inconnue',
      trois,
      { op: 'ajouter_piste', sorte: 'basse', teinte: 'nacre' as 'rose' },
    ],
    ['retirer une piste absente', trois, { op: 'retirer_piste', tranche: 1 }],
    ['retirer un retour', trois, { op: 'retirer_piste', tranche: 5 }],
    ['dupliquer une piste absente', trois, { op: 'dupliquer_piste', tranche: 1 }],
    ['déplacer une piste absente', trois, { op: 'deplacer_piste', tranche: 1, place: 1 }],
    ['déplacer à une place qui n’existe pas', trois, { op: 'deplacer_piste', tranche: 0, place: MAX + 1 }],
    ['déplacer entre deux places', trois, { op: 'deplacer_piste', tranche: 0, place: 1.5 }],
    ['vider une piste absente', trois, { op: 'vider_motif', tranche: 1 }],
    ['nommer une piste absente', trois, { op: 'nommer', cible: { quoi: 'piste', tranche: 1 }, nom: 'x' }],
    ['nommer le son d’une piste absente', trois, { op: 'nommer', cible: { quoi: 'son', tranche: 1 }, nom: 'x' }],
    ['régler une piste absente', trois, regler(a(1, 0, 'filtre1.coupure'), 900)],
    ['le volume d’une piste absente', trois, regler(a(1, 0, 'tranche.volume'), -3)],
    ['un pas d’une piste absente', trois, { op: 'poser_pas', tranche: 1, rang: 0, pas: [] }],
    ['un effet sur une piste absente', trois, { op: 'poser_effet', tranche: 1, emplacement: 0, effet: null }],
    ['un fil d’une piste absente', trois, { op: 'poser_fil', tranche: 1, rang: 0, fil: null }],
    ['un dessin à la batterie', trois, { op: 'dessiner', tranche: BATTERIE, lfo: 'lfo1', points: [] }],
  ];
  it.each(cas)('%s', (_, p, o) => {
    const h = new Historique(p);
    expect(() => h.faire(o)).toThrow(ErreurOperation);
    expect(h.projet).toBe(p);
    expect(h.aAnnuler).toBeNull();
  });

  it('les réglages d’une piste absente se lisent à leur valeur par défaut', () => {
    expect(valeurDe(trois, a(1, 0, 'filtre1.coupure'))).toBe(reglage('filtre1.coupure').defaut);
    expect(TRANCHES.every((t) => valeurDe(PROJET_NU, a(t.n, 0, 'tranche.muet')) === 0)).toBe(true);
  });

  it('une piste que la DS n’a pas ne quitte pas l’Atelier : le lui demander ne change rien', () => {
    for (const tranche of plein.places) {
      const q = faire(plein, regler(a(tranche, 0, 'piste.cote'), 0));
      if (tranche < 5) expect(valeurDe(q, a(tranche, 0, 'piste.cote'))).toBe(0);
      else expect(q).toBe(plein);
    }
  });
});
