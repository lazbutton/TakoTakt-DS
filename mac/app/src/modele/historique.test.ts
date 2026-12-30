// Les opérations, annuler et rétablir, et ce qu'elles envoient au moteur.
import { describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../gen/registre';
import { geler, importe, projetPlein } from './essais/exemples';
import { FauxMoteur, type Variante } from './essais/faux_moteur';
import { Hasard, operationAuHasard, reglerAuHasard } from './essais/hasard';
import {
  appliquer,
  compiler,
  compilerOperation,
  ecrireProjet,
  ErreurOperation,
  Historique,
  lireCible,
  lireProjet,
  lireSon,
  pasDe,
  projetNeuf,
  valeurDe,
  type Adresse,
  type Operation,
  type Projet,
} from './index';

const a = (tranche: number, rang: number, id: IdReglage): Adresse => ({ tranche, rang, id });
const COUPURE = a(0, 0, 'filtre1.coupure');
const regler = (adresse: Adresse, valeur: number | null): Operation => ({ op: 'regler', adresse, valeur });
const code = (id: IdReglage): number => reglage(id).code;
const VARIANTES: Variante[] = ['fil remis à zéro', 'fil gardé'];
const DEPARTS: [string, () => Projet][] = [
  ['neuf', () => projetNeuf('Neuf')],
  ['plein', projetPlein],
  ['importé', importe],
];

// Le délai est large : la machine peut être chargée.
describe('mille opérations au hasard', { timeout: 120_000 }, () => {
  describe.each(DEPARTS)('sur un projet %s', (_, depart) => {
    it('puis tout annuler rendent le projet de départ, octet pour octet ; tout rétablir, celui d’arrivée', () => {
      const h = new Hasard(20261222);
      const histoire = new Historique(geler(depart()));
      const etapes = [ecrireProjet(histoire.projet)];
      const sortes = new Set<string>();
      while (etapes.length <= 1000) {
        const o = operationAuHasard(h, histoire.projet);
        histoire.faire(o);
        geler(histoire.projet);
        const texte = ecrireProjet(histoire.projet);
        if (texte === etapes.at(-1)) continue; // elle n'a rien changé : rien à annuler
        sortes.add(o.op);
        etapes.push(texte);
      }
      expect(sortes.size).toBe(24); // toutes, sauf « remettre », et « garder_etat », que le moteur dit (plugins.test.ts)
      for (let i = 999; i >= 0; i--) {
        histoire.annuler();
        if (ecrireProjet(histoire.projet) !== etapes[i]) throw new Error(`l'annulation ${i} ne rend pas son projet`);
      }
      expect(histoire.aAnnuler).toBeNull();
      expect(ecrireProjet(histoire.projet)).toBe(ecrireProjet(depart()));
      for (let i = 1; i <= 1000; i++) {
        histoire.retablir();
        if (ecrireProjet(histoire.projet) !== etapes[i]) throw new Error(`rétablir ${i} ne rend pas son projet`);
      }
      expect(histoire.aRetablir).toBeNull();
    });

    it.each(VARIANTES)('laissent le moteur dans l’état d’un rechargement complet (%s)', (variante) => {
      const h = new Hasard(7);
      const histoire = new Historique(depart());
      const moteur = new FauxMoteur(variante).recevoir(histoire.tout());
      const complet = (): unknown => new FauxMoteur(variante).recevoir(compiler(histoire.projet)).etat();
      for (let i = 0; i < 1000; i++) {
        const n = h.part();
        if (n < 0.12) moteur.recevoir(histoire.annuler());
        else if (n < 0.18) moteur.recevoir(histoire.retablir());
        else if (n < 0.3) {
          const geste = `geste ${i}`;
          for (let k = 0; k < 5; k++) moteur.recevoir(histoire.faire(reglerAuHasard(h, histoire.projet), geste));
          histoire.finirGeste();
        } else moteur.recevoir(histoire.faire(operationAuHasard(h, histoire.projet)));
        if (i % 10 === 0) expect(moteur.etat(), `après ${i}`).toEqual(complet());
      }
      expect(moteur.etat()).toEqual(complet());
      while (histoire.aAnnuler !== null) moteur.recevoir(histoire.annuler());
      expect(moteur.etat()).toEqual(new FauxMoteur(variante).recevoir(compiler(depart())).etat());
    });
  });
});

describe('un glissé', () => {
  it('de cent valeurs fait une seule annulation, et envoie chaque valeur', () => {
    const h = new Historique(projetNeuf(''));
    h.faire(regler(COUPURE, 500));
    for (let i = 1; i <= 100; i++) {
      expect(h.faire(regler(COUPURE, 500 + i), 'g1')).toEqual([
        { type: 'reglage', tranche: 0, rang: 0, id: code('filtre1.coupure'), valeur: 500 + i },
      ]);
    }
    h.finirGeste();
    expect(valeurDe(h.projet, COUPURE)).toBe(600);
    expect(h.annuler()).toHaveLength(1);
    expect(valeurDe(h.projet, COUPURE)).toBe(500);
    h.retablir();
    expect(valeurDe(h.projet, COUPURE)).toBe(600);
    h.annuler();
    h.annuler();
    expect(h.aAnnuler).toBeNull();
  });

  it('suivi d’un autre fait deux annulations, même sous le même nom', () => {
    const h = new Historique(projetNeuf(''));
    h.faire(regler(COUPURE, 500), 'coupure');
    h.finirGeste();
    h.faire(regler(COUPURE, 900), 'coupure');
    h.annuler();
    expect(valeurDe(h.projet, COUPURE)).toBe(500);
  });

  it('revenu à son départ ne laisse rien ; reparti, il compte', () => {
    const h = new Historique(projetNeuf(''));
    h.faire(regler(COUPURE, 500));
    h.marquerEnregistre();
    h.faire(regler(COUPURE, 700), 'g');
    expect(h.modifie).toBe(true);
    h.faire(regler(COUPURE, 500), 'g');
    expect(h.modifie).toBe(false);
    h.faire(regler(COUPURE, 800), 'g');
    h.annuler();
    expect(valeurDe(h.projet, COUPURE)).toBe(500);
    h.annuler();
    expect(h.aAnnuler).toBeNull();
  });

  it('sur deux réglages à la fois (un point qu’on tire) s’annule d’un coup', () => {
    const h = new Historique(projetNeuf(''));
    for (let i = 1; i < 20; i++) {
      const operations = [regler(COUPURE, 100 * i), regler(a(0, 0, 'filtre1.reso'), i)];
      expect(h.faire({ op: 'ensemble', nom: 'point', operations }, 'g')).toHaveLength(1);
    }
    h.annuler();
    expect(ecrireProjet(h.projet)).toBe(ecrireProjet(projetNeuf('')));
  });
});

describe('l’histoire', () => {
  it('sait si le projet diffère de son fichier', () => {
    const h = new Historique(projetNeuf(''), false);
    expect(h.modifie).toBe(true);
    h.marquerEnregistre();
    expect(h.modifie).toBe(false);
    h.faire(regler(COUPURE, 500));
    expect(h.modifie).toBe(true);
    h.annuler();
    expect(h.modifie).toBe(false);
    h.faire(regler(COUPURE, 600));
    expect(h.modifie).toBe(true);
    h.annuler();
    h.noterEcran('onglet', 'pas');
    expect(h.modifie).toBe(false);
    expect(ecrireProjet(h.projet)).toContain('"onglet": "pas"');
  });

  it('oublie le plus ancien au-delà de sa limite, sans se tromper sur le fichier', () => {
    const h = new Historique(projetNeuf(''), true, 3);
    for (let i = 1; i <= 5; i++) h.faire(regler(COUPURE, 100 * i));
    for (let i = 0; i < 9; i++) h.annuler();
    expect(valeurDe(h.projet, COUPURE)).toBe(200);
    expect(h.modifie).toBe(true);
  });

  it('dit ce qu’elle annulerait, et oublie l’avenir quand on repart', () => {
    const h = new Historique(projetNeuf(''));
    h.faire(regler(COUPURE, 500));
    expect(h.aAnnuler).toEqual(regler(COUPURE, 500));
    h.annuler();
    expect(h.aRetablir).toEqual(regler(COUPURE, 500));
    expect(h.faire(regler(COUPURE, null))).toEqual([]); // rien ne change
    expect(h.aRetablir).not.toBeNull();
    h.faire(regler(COUPURE, 700));
    expect(h.aRetablir).toBeNull();
  });
});

describe('les opérations', () => {
  const plein = geler(projetPlein());
  const apres = (o: Operation, p = plein): Projet => appliquer(p, o).projet;

  it('ramènent une valeur dans ses bornes, le tempo au dixième', () => {
    expect(valeurDe(apres(regler(COUPURE, 1e6)), COUPURE)).toBe(20000);
    const tempo = a(255, 0, 'morceau.tempo');
    expect(valeurDe(apres(regler(tempo, 97.26)), tempo)).toBe(97.3);
    expect(valeurDe(apres(regler(tempo, null)), tempo)).toBe(120);
  });

  it('déplacent un effet avec les fils et les verrous qui le visent', () => {
    const { projet, inverse, messages } = compilerOperation(plein, {
      op: 'deplacer_effet',
      tranche: 0,
      de: 2,
      vers: 0,
    });
    const p = projet.pistes[0];
    expect(p?.effets.map((e) => e?.sorte ?? null).slice(0, 4)).toEqual(['saturation', 'echo', null, 'granulateur']);
    expect(p?.son.fils[2]?.cible).toBe('saturation.gain');
    expect(Object.keys(p?.pas[2]?.verrous ?? {}).sort()).toEqual(['filtre1.coupure', 'osc9.onde', 'saturation.gain']);
    expect(messages[0]).toEqual({ type: 'effet_deplacer', tranche: 0, de: 2, vers: 0 });
    expect(messages.some((m) => m.type === 'effet')).toBe(false);
    expect(inverse).toEqual({ op: 'deplacer_effet', tranche: 0, de: 0, vers: 2 });
    expect(ecrireProjet(apres(inverse, projet))).toBe(ecrireProjet(plein));
    // Un effet inconnu emmène aussi ce qui le vise.
    const inconnu = apres({ op: 'deplacer_effet', tranche: 0, de: 3, vers: 7 });
    expect(inconnu.pistes[0]?.son.fils[4]?.cible).toBe('granulateur.taille@7');
  });

  it('déplacent, insèrent et retirent une scène d’un seul message, que le moteur suit, et le défont de même', () => {
    const nom = (p: Projet): string[] => p.morceau.scenes.slice(0, 5).map((s) => s.nom);
    const cycle = a(255, 1, 'scene.cycle').id;
    let p = projetNeuf('');
    for (const [rang, quoi] of ['A', 'B', 'C', 'D'].entries())
      p = apres({ op: 'inserer_scene', rang, scene: { nom: quoi, reglages: { [cycle]: rang + 1 } } }, p);
    p = apres({ op: 'retirer_scene', rang: 4 }, p);
    expect(nom(p).slice(0, 4)).toEqual(['A', 'B', 'C', 'D']);
    const cas: [Operation, string, { de: number; vers: number; nombre: number }, { de: number; vers: number }][] = [
      [{ op: 'deplacer_scene', de: 0, vers: 2 }, 'BCAD', { de: 0, vers: 2, nombre: 4 }, { de: 2, vers: 0 }],
      [{ op: 'retirer_scene', rang: 1 }, 'ACD', { de: 1, vers: 15, nombre: 3 }, { de: 15, vers: 1 }],
      [
        { op: 'inserer_scene', rang: 2, scene: { nom: 'E', reglages: { [cycle]: 9 } } },
        'ABECD',
        { de: 15, vers: 2, nombre: 5 },
        { de: 2, vers: 15 },
      ],
    ];
    for (const [o, ordre, dit, retour] of cas) {
      const fait = compilerOperation(p, o);
      expect(nom(fait.projet).join('')).toBe(ordre);
      expect(fait.messages[0]).toEqual({ type: 'scene_deplacer', ...dit });
      // Rien d'autre à dire d'une scène déplacée ; d'une autre, sa seule place neuve, ou celle qui se vide.
      expect(fait.messages.length).toBe(o.op === 'deplacer_scene' ? 1 : 2);
      const defait = compilerOperation(fait.projet, fait.inverse);
      expect(defait.messages[0]).toEqual({ type: 'scene_deplacer', ...retour, nombre: 4 });
      expect(ecrireProjet(defait.projet)).toBe(ecrireProjet(p));
    }
  });

  it('gardent chaque fil et chaque verrou sur son effet, pour tout déplacement', () => {
    // Huit saturations, chacune reconnue à son gain ; un fil et un verrou sur chacune.
    const huit = [0, 1, 2, 3, 4, 5, 6, 7];
    const depart = huit.reduce<Projet>((p, i) => {
      const effet = { sorte: 'saturation', reglages: { 'saturation.gain': i + 1 } };
      const cible = `saturation.gain@${i}`;
      const q = apres({ op: 'poser_effet', tranche: 1, emplacement: i, effet }, p);
      const r = apres({ op: 'poser_fil', tranche: 1, rang: i, fil: { source: 'lfo1', cible, reglages: {} } }, q);
      return apres({ op: 'verrouiller', tranche: 1, pas: i, cible, valeur: 20 }, r);
    }, projetNeuf(''));
    for (const de of huit) {
      for (const vers of huit) {
        const p = apres({ op: 'deplacer_effet', tranche: 1, de, vers }, depart);
        const gain = (cible = ''): number => valeurDe(p, a(1, lireCible(cible).rang, 'saturation.gain'));
        expect(huit.map((i) => gain(p.pistes[1]?.son.fils[i]?.cible))).toEqual(huit.map((i) => i + 1));
        expect(huit.map((i) => gain(Object.keys(p.pistes[1]?.pas[i]?.verrous ?? {})[0]))).toEqual(
          huit.map((i) => i + 1),
        );
      }
    }
  });

  it('retirent un effet avec les fils et les verrous qui le visaient, et les rendent', () => {
    const o: Operation = { op: 'poser_effet', tranche: 0, emplacement: 2, effet: null };
    const { projet, inverse, messages } = compilerOperation(plein, o);
    expect(projet.pistes[0]?.son.fils[2]).toBeNull();
    expect(projet.pistes[0]?.pas[2]?.verrous).not.toHaveProperty('saturation.gain@2');
    expect(messages.map((m) => m.type)).toEqual(['effet', 'fil', 'verrou']);
    expect(ecrireProjet(apres(inverse, projet))).toBe(ecrireProjet(plein));
    // Le même effet, réglé autrement : ils restent.
    const autre = { sorte: 'saturation', reglages: { 'saturation.gain': 3 } };
    expect(apres({ ...o, effet: autre }).pistes[0]?.son.fils[2]?.cible).toBe('saturation.gain@2');
  });

  it('insèrent, retirent et déplacent accords et scènes, et tiennent leur nombre', () => {
    const fond = (p: Projet): unknown[] => [0, 1, 2, 3].map((i) => valeurDe(p, a(255, i, 'accord.fondamentale')));
    const p = apres({ op: 'inserer_accord', rang: 1, accord: { 'accord.fondamentale': 5 } });
    expect(fond(p)).toEqual([11, 5, 0, 2]);
    expect(valeurDe(p, a(255, 0, 'morceau.nb_accords'))).toBe(4);
    expect(fond(apres({ op: 'deplacer_accord', de: 0, vers: 2 }, p))).toEqual([5, 0, 11, 2]);
    const moins = apres({ op: 'retirer_accord', rang: 0 }, p);
    expect(fond(moins)).toEqual([5, 0, 2, 0]);
    expect(valeurDe(moins, a(255, 0, 'morceau.nb_accords'))).toBe(3);
    const s = apres({ op: 'deplacer_scene', de: 0, vers: 1 });
    expect(s.morceau.scenes.slice(0, 2).map((x) => x.nom)).toEqual(['Refrain', 'Intro']);
  });

  it('changent les sons de la batterie sans toucher à ses frappes ni à ses coupures', () => {
    const futs = Array.from({ length: 8 }, () => ({ 'fut.modele': 4, 'fut_jeu.muet': 1 }));
    const p = apres({ op: 'poser_son', tranche: 4, son: lireSon({ nom: 'Kit' }), futs }).pistes[4];
    expect(p?.futs[0]?.reglages).toEqual({ 'fut.modele': 4 });
    expect(p?.futs[2]?.reglages).toEqual({ 'fut.modele': 4, 'fut_jeu.muet': 1 });
    expect(p?.futs[0]?.frappes).toEqual(plein.pistes[4]?.futs[0]?.frappes);
    // Un fût écouté seul le reste, et un kit n'en isole aucun.
    const seul = apres(regler(a(4, 1, 'fut_jeu.solo'), 1));
    const autre = futs.map((f) => ({ ...f, 'fut_jeu.solo': 1 }));
    const q = apres({ op: 'poser_son', tranche: 4, son: lireSon({ nom: 'Kit' }), futs: autre }, seul).pistes[4];
    expect(q?.futs.map((f) => f.reglages['fut_jeu.solo'])).toEqual([undefined, 1, ...Array<undefined>(6)]);
  });

  it('nomment sans caractère de contrôle, en 80 caractères', () => {
    const p = apres({ op: 'nommer', cible: { quoi: 'projet' }, nom: `  a\n\tb ${'🎹'.repeat(90)}` });
    expect(p.nom.startsWith('a b 🎹')).toBe(true);
    expect([...p.nom]).toHaveLength(80);
  });

  const refusees: [string, Operation][] = [
    ['une tranche sans ce réglage', regler(a(4, 0, 'filtre1.coupure'), 1)],
    ['un fil absent', regler(a(0, 1, 'fil.quantite'), 1)],
    ['un emplacement vide', regler(a(0, 1, 'emplacement.actif'), 1)],
    ['le réglage d’un autre effet', regler(a(0, 2, 'echo.retour'), 1)],
    ['une valeur qui n’en est pas une', regler(COUPURE, NaN)],
    ['un réglage qui n’existe pas', regler(a(0, 0, 'osc9.onde' as IdReglage), 1)],
    [
      'un verrou sur ce qui ne se verrouille pas',
      { op: 'verrouiller', tranche: 0, pas: 0, cible: 'melange.jeu', valeur: 1 },
    ],
    ['un pas de trop', { op: 'verrouiller', tranche: 0, pas: 128, cible: 'filtre1.coupure', valeur: 1 }],
    ['des pas qui débordent', { op: 'poser_pas', tranche: 1, rang: 127, pas: [pasDe({}), pasDe({})] }],
    [
      'un effet inconnu',
      { op: 'poser_effet', tranche: 0, emplacement: 0, effet: { sorte: 'granulateur', reglages: {} } },
    ],
    [
      'un module qui n’est pas un effet',
      { op: 'poser_effet', tranche: 0, emplacement: 0, effet: { sorte: 'osc', reglages: {} } },
    ],
    ['un emplacement de trop', { op: 'deplacer_effet', tranche: 0, de: 0, vers: 8 }],
    [
      'une source inconnue',
      { op: 'poser_fil', tranche: 0, rang: 0, fil: { source: 'x', cible: 'filtre1.coupure', reglages: {} } },
    ],
    [
      'une cible qui ne se module pas',
      { op: 'poser_fil', tranche: 0, rang: 0, fil: { source: 'lfo1', cible: 'osc1.onde', reglages: {} } },
    ],
    ['un dessin hors de ses bornes', { op: 'dessiner', tranche: 0, lfo: 'lfo1', points: [[2, 0, 0]] }],
    ['un accord loin de la suite', { op: 'inserer_accord', rang: 9, accord: {} }],
    ['la scène qui n’est pas là', { op: 'retirer_scene', rang: 5 }],
    [
      'un réglage abîmé dans un son',
      { op: 'poser_son', tranche: 0, son: { ...lireSon({}), reglages: { 'osc1.onde': 'x' } } },
    ],
  ];
  it.each(refusees)('refusent %s, sans rien changer', (_, o) => {
    const h = new Historique(plein);
    expect(() => h.faire(o)).toThrow(ErreurOperation);
    expect(h.projet).toBe(plein);
    expect(h.aAnnuler).toBeNull();
  });
});

describe('les messages d’un projet', () => {
  it('disent un petit projet exactement', () => {
    const p = lireProjet(
      JSON.stringify({
        format: 'takotakt-atelier',
        version: 2,
        nom: 'Petit',
        morceau: { reglages: { 'morceau.tempo': 124 }, accords: [{}, { 'accord.qualite': 3 }] },
        pistes: [
          {
            adresse: 0,
            son: {
              fils: [null, { source: 'lfo2', cible: 'saturation.gain@1', reglages: { 'fil.quantite': 38 } }],
              dessins: { lfo2: [[0, 1, 0]] },
            },
            pas: [{}, { 'pas.actif': 1, verrous: { 'filtre1.coupure': 1900 } }],
            effets: [null, { sorte: 'saturation', reglages: { 'saturation.gain': 12 } }],
          },
        ],
      }),
    );
    const val = (rang: number, id: IdReglage, valeur: number): object => ({ rang, id: code(id), valeur });
    expect(compiler(p)).toEqual([
      { type: 'projet_debut' },
      { type: 'reglages', tranche: 255, valeurs: [val(0, 'morceau.tempo', 124), val(1, 'accord.qualite', 3)] },
      { type: 'effet', tranche: 0, emplacement: 1, sorte: reglage('saturation.gain').codeModule },
      { type: 'fil', tranche: 0, rang: 1, source: 3, cible_rang: 1, cible_id: code('saturation.gain') },
      {
        type: 'reglages',
        tranche: 0,
        valeurs: [val(1, 'saturation.gain', 12), val(1, 'fil.quantite', 38), val(1, 'pas.actif', 1)],
      },
      { type: 'lfo_dessin', tranche: 0, lfo: 1, points: [{ x: 0, y: 1, courbe: 0 }] },
      { type: 'verrou', tranche: 0, pas: 1, cible_rang: 0, cible_id: code('filtre1.coupure'), valeur: 1900, pose: 1 },
      { type: 'projet_fin' },
    ]);
  });

  it('ne disent rien de ce que le moteur ne connaît pas, ni de l’écran', () => {
    // Le faux moteur refuse un réglage inconnu, d'app, ou sans son effet ; ici, l'inconnu ne change rien.
    const sans = lireProjet(
      ecrireProjet(projetPlein()).replaceAll(/"(osc9\.onde|morceau\.groove|granulateur\.taille)": /g, '"rien.$1": '),
    );
    expect(compiler(projetPlein())).toEqual(compiler(sans));
    expect(compiler(projetPlein()).filter((m) => m.type === 'fil')).toHaveLength(3);
    expect(compiler(projetPlein()).filter((m) => m.type === 'effet')).toHaveLength(4);
    const h = new Historique(projetPlein());
    expect(h.faire(regler(a(255, 0, 'importer.sons'), 0))).toEqual([]);
    expect(h.faire({ op: 'nommer', cible: { quoi: 'projet' }, nom: 'Autre' })).toEqual([]);
  });

  it('joignent le .sds d’un projet de la DS, juste après projet_debut', () => {
    expect(compiler(importe())[1]).toMatchObject({ type: 'ds_projet', sds: expect.any(Uint8Array) as unknown });
  });
});
