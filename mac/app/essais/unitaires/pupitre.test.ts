// Les dessins du Pupitre sur un vrai morceau : ce qu'ils en lisent, quel réglage montre quel dessin, et que rien
// d'impossible n'arrive à la toile, sur n'importe quel morceau. La fenêtre elle-même : essais/app/pupitre.test.ts.
import { afterEach, describe, expect, it } from 'vitest';

import { adresseValide, MODULES, reglage, REGLAGES, TRANCHES } from '../../src/gen/registre';
import { cadrer, D_OFFICE, FORMES, lireDisposition, placesDe, poser } from '../../src/aquarium/disposition';
import { ECRANS, type Ecran, type Etat } from '../../src/interface/pupitre/ecrans/tous.js';
import { CARTONS, EFFETS, PIEUVRE, VUES } from '../../src/interface/pupitre/ecrans/pages.js';
import { Fine } from '../../src/interface/pupitre/ecrans/toile-hd.js';
import { EFFETS_DESSINES } from '../../src/interface/pupitre/effets';
import {
  dansLEtendue,
  dessinerA,
  frappe,
  jouerALaMain,
  lire,
  lireLe,
  lireLeMotif,
  motifDe,
  niveau,
  nombreDePistes,
  nomsDesScenes,
  note,
  NOTES,
  pas,
  prochaine,
  quiJouent,
  ranger,
  rangsDe,
  RYTHME,
  secondes,
  suivre,
  type Instant,
} from '../../src/interface/pupitre/morceau';
import {
  dansLaCourse,
  leSon,
  lHarmonie,
  ouOnEnEst,
  pageDe,
  pageDUneFrappe,
  pageDUnPas,
  pageDuLive,
  quiJoue,
  rangDuChoix,
} from '../../src/interface/pupitre/pages';
import type { Direct, Page } from '../../src/interface/pupitre/pages';
import { genreDe, monte, motDe } from '../../src/interface/pupitre/regie.svelte';
import { Suivi } from '../../src/interface/pupitre/suivi';
import {
  appliquer,
  auMorceau,
  lesPistes,
  PAS_VIDE,
  projetNeuf,
  type Adresse,
  type Operation,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import { morceauCompo } from './compo-morceau';

/** Une toile qui ne dessine rien et note ce qui n'est pas un nombre. */
class Temoin extends Fine {
  readonly fautes: string[] = [];
  traits = 0;
  private voir(quoi: string, l: readonly unknown[]): void {
    this.traits++;
    for (const x of l) if (typeof x !== 'number' || !Number.isFinite(x)) this.fautes.push(`${quoi} : ${String(x)}`);
  }
  pt(x: number, y: number, n = 15): void {
    this.voir('pt', [x, y, n]);
  }
  override trait(pts: readonly (readonly number[])[]): this {
    this.voir(
      'trait',
      pts.flatMap((p) => [p[0], p[1]]),
    );
    return this;
  }
  override rond(x: number, y: number, r: number): this {
    this.voir('rond', [x, y, r]);
    return this;
  }
  override cacher(pts: readonly (readonly number[])[]): this {
    this.voir(
      'cacher',
      pts.flatMap((p) => [p[0], p[1]]),
    );
    return this;
  }
  carre(x: number, y: number, l: number): void {
    this.voir('carre', [x, y, l]);
  }
  override fenetre(): this {
    return this;
  }
  voile(k: number): this {
    this.voir('voile', [k]);
    return this;
  }
}

const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
/** Une piste de plus de chaque sorte, tant qu'il y a de la place. */
const avecDesPistes = (p: Projet, ...sortes: readonly Extract<Operation, { op: 'ajouter_piste' }>['sorte'][]): Projet =>
  sortes.reduce(
    (q, sorte) => (q.places.length < 8 ? faire(q, { op: 'ajouter_piste', sorte, nom: 'Percussions du monde' }) : q),
    p,
  );
const instant = (projet: Projet, ici: number, plus: Partial<Instant> = {}): Instant => ({
  projet,
  pas: ici,
  joue: true,
  entendues: Array.from({ length: 11 }, () => true),
  futs: Array.from({ length: 8 }, () => true),
  niveaux: Array.from({ length: 11 }, (_, i) => (i % 5) / 5),
  scene: 0,
  ...plus,
});
const direct = (d: Partial<Direct> = {}): Direct => ({
  montre: 12.3,
  pas: 37.4,
  niveaux: Array.from({ length: 11 }, () => 0.6),
  baisses: Array.from({ length: 11 }, () => ({ points: [-3, 0, 0, 0, 0, 0, 0, 0] })),
  entendues: Array.from({ length: 11 }, () => true),
  scene: 0,
  suivante: null,
  faites: 1.4,
  reste: 3,
  doses: {
    filtre: 0.4,
    echo: 0,
    reverbe: 1,
    distorsion: 0,
    break: 0,
    roulement: 0,
    gel: 0.5,
    hachoir: 0,
    bits: 0,
    flanger: 0,
    grains: 0,
    infini: 0,
  },
  energie: 0,
  ...d,
});

/** Dessine, et rend ce qui n'allait pas. */
function dessine(ecran: string, etat: Readonly<Record<string, unknown>>, t: number, tranche = 0): string[] {
  const e = ECRANS[ecran] as Ecran;
  const toile = new Temoin();
  ranger(ecran.startsWith('bras') || ecran === 'bougies');
  dessinerA(t, tranche);
  const entier = { ...e.FICHE.repos, actif: -1, ...etat } as Etat;
  try {
    e.dessiner(toile, entier, t);
    e.cachette?.(toile, entier, t, 1);
  } catch (x) {
    return [`${ecran} : ${String(x)}`];
  }
  // La pieuvre éteint sa lampe : à la fin, il fait noir.
  if (toile.traits === 0 && !ecran.startsWith('adieu')) return [`${ecran} : rien de dessiné`];
  // « 28.999999999999996 », « NaN », « undefined » : un arrondi oublié, ou une valeur qui manque.
  for (const { s } of toile.textes)
    if (/\d\.\d{3}|NaN|undefined|null/.test(String(s))) toile.fautes.push(`il écrit « ${s} »`);
  return [...new Set(toile.fautes)].map((f) => `${ecran}, ${f}`);
}
function dessineLaPage(p: Projet, page: Page, d: Direct): string[] {
  const { v, ...reste } = page.etat(p, d);
  const t = secondes(page.pas?.(p, d) ?? d.pas);
  return dessine(page.ecran, { ...reste, v, actif: page.molette }, t, page.tranche);
}

const COMPO = morceauCompo();
afterEach(() => suivre(instant(COMPO, 0), 0));

describe('le morceau que lisent les dessins', () => {
  it('range les pistes par rôle, puis les autres', () => {
    expect(rangsDe(projetNeuf(''))).toEqual([0, 1, 2, 3, 4]);
    expect(rangsDe(COMPO)).toEqual([0, 1, 2, 3, 4, 8]);
    // Un morceau de deux instruments et un kit : les rôles sans piste prennent ce qui reste.
    let p = projetNeuf('');
    for (const tranche of [0, 2]) p = faire(p, { op: 'retirer_piste', tranche });
    expect(rangsDe(p)).toEqual([null, 1, null, 3, 4]);
    p = faire(p, { op: 'ajouter_piste', sorte: 'melodie' }, { op: 'ajouter_piste', sorte: 'batterie' });
    expect(rangsDe(p)).toEqual([0, 1, null, 3, 4, 2]);
  });

  it('donne les notes autour de la lecture, et la dernière jouée', () => {
    const pasDe = (k: number, n: number): Operation[] => [
      { op: 'regler', adresse: { tranche: 3, rang: k, id: 'pas.actif' }, valeur: 1 },
      { op: 'regler', adresse: { tranche: 3, rang: k, id: 'pas.note' }, valeur: n },
      { op: 'regler', adresse: { tranche: 3, rang: k, id: 'pas.duree' }, valeur: 2 },
    ];
    const vide = faire(projetNeuf(''), { op: 'vider_motif', tranche: 3 });
    const p = faire(
      vide,
      { op: 'regler', adresse: { tranche: 3, rang: 0, id: 'motif.longueur' }, valeur: 16 },
      ...pasDe(0, 40),
      ...pasDe(4, 47),
      ...pasDe(8, 52),
    );
    suivre(instant(p, 21.5), 1);
    dessinerA(secondes(21.5), 3);
    const n = note('MELODY', secondes(21.5));
    // Le pas 4 de la deuxième mesure est à 20 ; elle dure deux pas.
    expect(n.age).toBeCloseTo(1.5);
    expect(n.tenue).toBe(true);
    // Un peu avant, c'était celle d'avant.
    expect(note('MELODY', secondes(19)).age).toBeCloseTo(3);
    // De 40 à 52, la mélodie tient dans la sienne sans perdre ses écarts de sens.
    const hauteurs = [...new Set((NOTES['MELODY'] ?? []).map((x) => x.n))].sort((a, b) => a - b);
    expect(hauteurs).toHaveLength(3);
    expect(hauteurs[0]).toBeGreaterThanOrEqual(69);
    expect(hauteurs[2]).toBeLessThanOrEqual(78);
    expect((NOTES['MELODY'] ?? []).map((x) => x.p)).toEqual([0, 4, 8]);
    // À l'arrêt, plus rien ne joue ; une note à la main, si.
    suivre(instant(p, 21.5, { joue: false }), 1);
    expect(note('MELODY', secondes(21.5)).age).toBe(99);
    jouerALaMain(3, 60, 100, 1);
    suivre(instant(p, 21.5, { joue: false }), 1.1);
    expect(note('MELODY', secondes(21.5)).age).toBeLessThan(1);
    jouerALaMain(3, 60, 0, 1.1);
    // Jouée pendant que l'image se faisait : elle n'est pas plus jeune que zéro, et l'écho se dessine.
    jouerALaMain(3, 60, 100, 1.15);
    const { age } = note('MELODY', secondes(21.5));
    expect(age).toBe(0);
    expect(dessine('ricochets', { v: [100, 60, 0, 50], actif: -1, age }, secondes(21.5), 3)).toEqual([]);
    jouerALaMain(3, 60, 0, 1.15);
  });

  it('donne les coups de la batterie : le dernier, le prochain', () => {
    const coup = (fut: number, k: number): Operation => ({
      op: 'regler',
      adresse: { tranche: 4, rang: fut * PAS_PAR_MOITIE + k, id: 'frappe.actif' },
      valeur: 1,
    });
    const p = faire(projetNeuf(''), { op: 'vider_motif', tranche: 4 }, coup(0, 0), coup(0, 8), coup(1, 4));
    suivre(instant(p, 26), 0);
    dessinerA(secondes(26), 4);
    expect(frappe(0, secondes(26)).age).toBeCloseTo(2);
    expect(prochaine(0, secondes(26)).dans).toBeCloseTo(6);
    expect(frappe(1, secondes(26)).age).toBeCloseTo(6);
    // Le kit entier : le fût le plus récent, et le premier à venir.
    expect(frappe('kit', secondes(26)).age).toBeCloseTo(2);
    expect(prochaine('kit', secondes(26)).dans).toBeCloseTo(6);
    expect(RYTHME[0]).toMatch(/^\d\.{7}\d\.{7}$/);
    expect(RYTHME[1]).toMatch(/^\.{4}\d\.{11}$/);
    // Coupé, un fût ne se voit plus.
    suivre(instant(p, 26, { futs: [false, true, true, true, true, true, true, true] }), 0);
    expect(frappe(0, secondes(26)).age).toBe(99);
    expect(RYTHME[0]).toBe('.'.repeat(16));
  });

  it('garde les niveaux de tantôt, et ceux de la piste qu’on montre', () => {
    for (let k = 0; k <= 40; k++)
      suivre(instant(COMPO, 64 + k / 4, { niveaux: Array.from({ length: 11 }, () => k / 40) }), k / 60);
    const t = secondes(74);
    dessinerA(t, 3);
    ranger(false);
    expect(niveau(3, t)).toBe(1);
    expect(niveau(8, t)).toBe(1);
    expect(niveau(3, secondes(69))).toBeCloseTo(0.5, 1);
    expect(niveau(3, secondes(10))).toBe(0);
    expect(pas(secondes(12))).toBeCloseTo(12);
  });

  it('nomme chaque scène une seule fois, et ramène une hauteur chez elle', () => {
    let p = faire(COMPO, { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 3 });
    for (const rang of [0, 1, 2]) p = faire(p, { op: 'nommer', cible: { quoi: 'scene', rang }, nom: 'Été 1' });
    const noms = nomsDesScenes(p);
    expect(new Set(noms).size).toBe(3);
    expect(noms[0]).toBe('ETE 1');
    expect(dansLEtendue(30, [40, 49], 30, 90)).toBe(40);
    expect(dansLEtendue(90, [40, 49], 30, 90)).toBe(49);
    expect(dansLEtendue(62, [40, 49], 60, 64) - dansLEtendue(60, [40, 49], 60, 64)).toBe(2);
  });
});

describe('chaque réglage a son dessin', () => {
  it('chaque effet de l’app en a un, et ses molettes existent', () => {
    const effets = MODULES.filter((m) => m.famille !== null || m.module === 'plugin').map((m) => m.module);
    expect(Object.keys(EFFETS_DESSINES).sort()).toEqual([...effets].sort());
    // Un écran par effet ; celui qui prend l'écran d'un autre y met ses mots.
    expect(
      Object.values(EFFETS_DESSINES)
        .filter((e) => e.noms === undefined)
        .map((e) => e.ecran)
        .sort(),
    ).toEqual([...EFFETS].sort());
    for (const e of Object.values(EFFETS_DESSINES)) {
      expect(EFFETS).toContain(e.ecran);
      if (e.noms !== undefined) expect(e.noms).toHaveLength(4);
    }
    for (const [module, e] of Object.entries(EFFETS_DESSINES)) {
      expect(e.molettes, module).toHaveLength(4);
      const connus = MODULES.find((m) => m.module === module)?.reglages ?? [];
      const siens = [
        ...e.molettes.flatMap((m) => (m === null ? [] : [typeof m === 'string' ? m : m[0]])),
        ...Object.keys(e.aussi ?? {}),
      ];
      for (const nom of siens) expect(connus, `${module}.${nom}`).toContain(nom);
    }
  });

  it('range un choix par son nom, et une valeur dans sa course', () => {
    expect(rangDuChoix(['LP 12', 'LP 24', 'HP', 'FORM'], 'Formant')).toBe(3);
    expect(rangDuChoix(['1/4', '1/8', '1/8T', '1/16'], '1/8 T')).toBe(2);
    expect(rangDuChoix(['A', 'B'], 'rien')).toBe(0);
    expect(dansLaCourse({ de: 16, a: 1 }, 40)).toBe(16);
    expect(dansLaCourse({ de: 0.01, a: 20 }, 3.14159)).toBe(3.14);
    expect(dansLaCourse({ de: 0, a: 100 }, 45.6)).toBe(46);
  });

  // Un morceau qui a de tout : chaque effet dans une chaîne, un second kit, des pistes de plus, des scènes, un nom long.
  const COMPLET = ((): Projet => {
    let p = avecDesPistes(COMPO, 'batterie', 'basse', 'accords');
    p = faire(p, { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 5 });
    p = faire(p, {
      op: 'poser_fil',
      tranche: 0,
      rang: 0,
      fil: { source: 'lfo1', cible: 'filtre1.coupure', reglages: { 'fil.quantite': -40 } },
    });
    const effets = Object.keys(EFFETS_DESSINES).filter((m) => m !== 'plugin');
    const tranches = lesPistes(p).map((x) => x.tranche);
    effets.forEach((sorte, i) => {
      const [tranche = 0, emplacement] = [tranches[Math.floor(i / 8)], i % 8];
      p = faire(p, { op: 'poser_effet', tranche, emplacement, effet: { sorte, reglages: {} } });
    });
    return p;
  })();
  /** Toutes les adresses de ce projet, une par réglage et par endroit qui compte. */
  function* adresses(p: Projet): Generator<Adresse> {
    for (const r of REGLAGES) {
      if (r.portee === 'app' || r.retire) continue;
      const tranches =
        r.portee === 'morceau' || r.portee === 'accord' || r.portee === 'scene' ? [255] : TRANCHES.map((t) => t.n);
      for (const tranche of tranches)
        for (const rang of [0, 1, 2, 3, 4, 5, 6, 7, 65, 200])
          if (adresseValide(r, tranche, rang) && (tranche >= 5 || p.pistes[tranche] !== undefined))
            yield { tranche, rang, id: r.id };
    }
  }

  it('toucher n’importe quel réglage montre un dessin juste, à toutes ses valeurs', () => {
    suivre(instant(COMPLET, 37.4), 12.3);
    const h = new Hasard(7);
    const fautes: string[] = [];
    const vus = new Set<string>();
    let n = 0;
    for (const a of adresses(COMPLET)) {
      const r = reglage(a.id);
      // Une adresse sans place dans ce projet : un effet qui n'est pas dans cet emplacement, un fût d'une piste sans kit.
      const [bas, haut, milieu] = [r.min, r.max, r.min + (r.max - r.min) * h.part()];
      for (const valeur of h.chance(0.2) ? [bas, haut, milieu] : [milieu]) {
        let p: Projet;
        try {
          p = faire(COMPLET, { op: 'regler', adresse: a, valeur });
        } catch {
          break;
        }
        const page = pageDe(p, a);
        if (page === null) break;
        n++;
        vus.add(page.ecran);
        const { v } = page.etat(p, direct());
        const molettes = ECRANS[page.ecran]?.FICHE.molettes ?? [];
        if (v.length !== 4) fautes.push(`${a.id} : ${v.length} valeurs`);
        for (const [i, x] of v.entries()) {
          const m = molettes[i];
          const [de, vers] = m?.choix === undefined ? [m?.de ?? 0, m?.a ?? 100] : [0, m.choix.length - 1];
          if (m?.nom !== undefined && !(x >= Math.min(de, vers) && x <= Math.max(de, vers)))
            fautes.push(`${a.id} → ${page.ecran}, ${m.nom} vaut ${x}, hors de ${de} à ${vers}`);
        }
        fautes.push(...dessineLaPage(p, page, direct()).map((f) => `${a.id} → ${f}`));
      }
    }
    expect([...new Set(fautes)].slice(0, 30)).toEqual([]);
    expect(n).toBeGreaterThan(900);
    // Tous les effets y passent, et les pages du son, des pas, du mixage et du morceau.
    for (const e of EFFETS) if (e !== 'prise') expect(vus, e).toContain(e);
    for (const e of [
      'iris',
      'diapason',
      'spirographe',
      'kaleidoscope',
      'montagnes',
      'bateau',
      'marionnette',
      'patineur',
    ])
      expect(vus, e).toContain(e);
    for (const e of [
      'goutte',
      'ronds',
      'verres',
      'ciseaux',
      'oiseaux',
      'nid',
      'vague',
      'flute',
      'grenouille',
      'escargot',
    ])
      expect(vus, e).toContain(e);
    for (const e of ['bougies', 'phare', 'plafond', 'lampions', 'roue', 'gue', 'metronome', 'coucou', 'parapluie'])
      expect(vus, e).toContain(e);
  });

  it('un pas montre ses vraies notes, une dose du live son mobile', () => {
    const p = faire(
      projetNeuf(''),
      { op: 'vider_motif', tranche: 3 },
      { op: 'regler', adresse: { tranche: 3, rang: 5, id: 'pas.actif' }, valeur: 1 },
      { op: 'regler', adresse: { tranche: 3, rang: 5, id: 'pas.note' }, valeur: 67 },
    );
    const etat = pageDUnPas(3, 5, 1).etat(p, direct({ pas: 0 }));
    expect(etat.v.slice(0, 2)).toEqual([6, 67]);
    expect(etat['notes']).toEqual([{ p: 5, n: 67, l: 1, f: 100 / 127 }]);
    expect(
      pageDUneFrappe(4, PAS_PAR_MOITIE * 2 + 3, 0)
        .etat(p, direct())
        .v.slice(0, 2),
    ).toEqual([4, 2]);
    const mobile = pageDuLive('reverbe');
    expect([mobile.ecran, mobile.molette]).toEqual(['mobile', 2]);
    expect(mobile.etat(p, direct()).v).toEqual([40, 0, 100, 0]);
    expect(pageDuLive('gel').etat(p, direct()).v).toEqual([0, 50, 0, 0]);
  });
});

describe('les vues et les annonces, sur n’importe quel morceau', () => {
  /** Un motif au hasard pour chaque piste, un tempo, des divisions, des longueurs. */
  function auHasard(graine: number): Projet {
    const h = new Hasard(graine);
    const entre = (a: number, b: number): number => a + h.entier(b - a + 1);
    let p = graine % 4 === 0 ? projetNeuf('') : COMPO;
    p = avecDesPistes(p, ...(['basse', 'batterie', 'arpege', 'melodie'] as const).slice(0, graine % 4));
    if (graine % 5 === 1) p = faire(p, { op: 'retirer_piste', tranche: entre(0, 3) });
    if (graine % 7 === 3) p = faire(p, { op: 'retirer_piste', tranche: 4 });
    for (const { tranche, piste } of lesPistes(p)) {
      if (h.chance(0.3)) continue;
      const id = piste.futs.length > 0 ? 'frappe' : 'pas';
      const l = Array.from({ length: PAS_PAR_MOITIE }, () =>
        h.chance(0.35)
          ? {
              ...PAS_VIDE,
              reglages: {
                [`${id}.actif`]: 1,
                [`${id}.velocite`]: entre(1, 127),
                ...(id === 'pas'
                  ? { 'pas.note': entre(0, 127), 'pas.duree': entre(1, 12), 'pas.degre': entre(0, 5) }
                  : {}),
              },
            }
          : PAS_VIDE,
      );
      p = faire(p, { op: 'poser_pas', tranche, rang: 0, pas: l });
      p = faire(p, { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: entre(1, 64) });
      p = faire(p, { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.division' }, valeur: entre(0, 4) });
    }
    p = faire(p, { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: entre(1, 16) });
    return faire(p, { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: entre(1, 8) });
  }

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('aucune valeur impossible (morceau %i)', (graine) => {
    const p = auHasard(graine);
    const h = new Hasard(graine * 31);
    const fautes: string[] = [];
    for (const ici of [0, 0.4, 7.9, 15.99, 16, 131.3, 1000.7]) {
      const i = instant(p, ici, {
        joue: h.chance(0.85),
        entendues: Array.from({ length: 11 }, () => h.chance(0.7)),
      });
      suivre(i, ici);
      const etat = {
        v: [0, 0, 0, 0],
        nb: Math.max(nombreDePistes(), 1),
        jouent: quiJouent(i),
        energie: h.part(),
        scenes: [nomsDesScenes(p)[0] ?? ''],
      };
      for (const f of [...PIEUVRE.vues, ...VUES]) fautes.push(...dessine(f, etat, secondes(ici)));
      const joue = h.chance(0.85);
      const scene = h.entier(10);
      const m = { scene, mesure: 1, mesures: 8, avance: h.part(), demandee: false, reste: h.entier(13) };
      const suivante = h.chance(0.7) ? h.entier(9) : null;
      const quoi = h.chance(0.5) ? 'morceau' : 'boucle';
      fautes.push(
        ...dessine(
          'tablette-joue',
          { ...quiJoue(p, direct({ entendues: i.entendues }), h.entier(12), joue) },
          secondes(ici),
        ),
        ...dessine('tablette-accords', lHarmonie(p, ici, joue), secondes(ici)),
        ...dessine('tablette-chemin', ouOnEnEst({ ...m, suivante, quoi }, joue), secondes(ici)),
      );
      for (const { tranche } of lesPistes(p)) {
        const pas = h.entier(64);
        const m = motifDe(p, tranche, joue ? ici : null, h.chance(0.5) ? pas : null);
        if (m !== null) lireLeMotif(m);
        const pose = { pose: h.chance(0.5) ? pas - (m?.de ?? 0) : -1, age: h.part() * 2, joue: joue ? 1 : 0 };
        const id = (['macro.valeur', 'env_ampli.attaque', 'filtre1.coupure', 'fut_huit.declin'] as const)[h.entier(4)];
        const touche =
          id === undefined ? null : { adresse: { tranche, rang: h.entier(8), id }, valeur: h.part() * 100 };
        fautes.push(
          ...dessine('tablette-notes', pose, secondes(ici), tranche),
          ...dessine('tablette-son', leSon(p, tranche, h.entier(8), touche), secondes(ici), tranche),
        );
      }
      const t = h.part() * 2.4;
      const simple = { v: [0, 0, 0, 0], nom: 'UN NOM LONG', piste: 'MELODY', quoi: 'TRACKS', reste: 3, place: 0.4 };
      for (const f of [...PIEUVRE.cartons, ...CARTONS, ...PIEUVRE.annonces, ...PIEUVRE.veilles, ...PIEUVRE.allumages])
        fautes.push(...dessine(f, simple, t));
      for (const f of PIEUVRE.joue)
        fautes.push(...dessine(f, { v: [0, 0, 0, 0], notes: NOTES['MELODY'] }, secondes(ici)));
    }
    expect([...new Set(fautes)].slice(0, 25)).toEqual([]);
  });
});

describe('sous le grand dessin de l’iPad', () => {
  const moment = { scene: 2, mesure: 3, mesures: 8, avance: 0.3, suivante: 3, demandee: false, reste: 6 } as const;

  it('qui joue : chaque piste à sa place, coupée ou non, et la choisie', () => {
    const l = lesPistes(COMPO).map((x) => x.tranche);
    const [, basse = -1] = l;
    const entendues = Array.from({ length: 11 }, (_, t) => t !== basse);
    const etat = quiJoue(COMPO, direct({ entendues }), l[2] ?? -1, true);
    expect(etat).toMatchObject({ choisie: 2, joue: 1, coupees: l.map((t) => (t === basse ? 1 : 0)) });
    expect(etat['noms']).toHaveLength(l.length);
  });

  it('où l’on en est : ce qui vient, sinon la boucle ou la fin', () => {
    expect(ouOnEnEst({ ...moment, quoi: 'morceau' }, true)).toMatchObject({ ici: 2, avance: 0.3, reste: 6, suit: 3 });
    expect(ouOnEnEst({ ...moment, quoi: 'boucle', suivante: null }, true)).toMatchObject({ suit: -1, sinon: 'LOOP' });
    expect(ouOnEnEst({ ...moment, quoi: 'morceau', suivante: null }, true)).toMatchObject({ suit: -1, sinon: 'END' });
  });

  it('la phrase : ses vraies notes, à la page où l’on est, le même objet tant que rien ne change', () => {
    const tranche = lesPistes(COMPO)[1]?.tranche ?? -1;
    let p = faire(COMPO, { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: 64 });
    p = faire(p, {
      op: 'poser_pas',
      tranche,
      rang: 40,
      pas: [{ reglages: { 'pas.actif': 1, 'pas.velocite': 127, 'pas.duree': 2 }, verrous: {} }],
    });
    // À l'arrêt, la page du pas qu'on touche ; en lecture, celle qu'on entend.
    const m = motifDe(p, tranche, null, 40);
    expect(m).toMatchObject({ kit: false, pas: 64, vus: 32, de: 32 });
    expect(m?.notes.find(([k]) => k === 8)).toMatchObject([8, expect.any(Number), 2, 1]);
    expect(motifDe(p, tranche, null, 41)).toBe(m);
    expect(motifDe(p, tranche, 3, null)?.de).toBe(0);
    expect(motifDe(p, tranche, 64 + 35, null)?.de).toBe(32);
    // Une batterie : une ligne par fût qu'elle frappe, et elles ne bougent pas d'une page à l'autre.
    const kit = motifDe(COMPO, 4, 0, null);
    expect(kit?.kit).toBe(true);
    expect(kit?.lignes.length).toBeGreaterThan(0);
    for (const [, n] of kit?.notes ?? []) expect(kit?.lignes[n]).toBeDefined();
    expect(motifDe(p, 7, 0, null)).toBeNull();
  });

  it('le son : ses huit molettes, et le dernier réglage touché avec sa vraie valeur', () => {
    const tranche = lesPistes(COMPO)[1]?.tranche ?? -1;
    const macro = { tranche, rang: 2, id: 'macro.valeur' } as const;
    const p = faire(COMPO, { op: 'regler', adresse: macro, valeur: 73 });
    expect(leSon(p, tranche, 0, { adresse: macro, valeur: 73 })).toMatchObject({ tenue: 2, combien: '73' });
    const attaque = { tranche, rang: 0, id: 'env_ampli.attaque' } as const;
    const autre = leSon(p, tranche, 0, { adresse: attaque, valeur: 120 });
    expect(autre).toMatchObject({ tenue: -1, quoi: 'ATTACK' });
    expect(String(autre['combien'])).toBe('120 ms');
    // Un pas n'est pas un réglage du son ; une autre piste non plus.
    const rien = { quoi: '', combien: '', tenue: -1 };
    const ailleurs = [
      { ...attaque, id: 'pas.note' as const },
      { ...attaque, tranche: 0 },
    ];
    for (const adresse of ailleurs) expect(leSon(p, tranche, 0, { adresse, valeur: 1 })).toMatchObject(rien);
    // Un kit : le fût choisi, sauf quand c'est le kit entier qu'on tourne ; un son garde ses propres noms.
    expect(String(leSon(p, 4, 0, null)['nom'])).toMatch(/^KICK/);
    const kit = leSon(p, 4, 0, { adresse: { tranche: 4, rang: 5, id: 'macro.valeur' }, valeur: 40 });
    expect(kit).toMatchObject({ tenue: 5, quoi: p.pistes[4]?.son.macros[5]?.nom.toUpperCase() });
  });

  it('l’harmonie : l’accord qui joue, compté en temps', () => {
    const p = [4, 8, 4, 4].reduce(
      (q, valeur, rang) => faire(q, { op: 'regler', adresse: auMorceau('accord.duree', rang), valeur }),
      faire(projetNeuf(''), { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: 4 }),
    );
    expect(lHarmonie(p, 0, true)).toMatchObject({ ici: 0, avance: 0 });
    // Vingt temps en tout : au neuvième, la moitié du deuxième ; et la suite recommence.
    for (const tour of [0, 80]) expect(lHarmonie(p, 32 + tour, true)).toMatchObject({ ici: 1, avance: 0.5 });
    expect(lHarmonie(p, 79.9, true)).toMatchObject({ ici: 3 });
  });

  it('deux pistes du même nom jouent chacune leurs notes', () => {
    suivre(instant(COMPO, 67.5), 1);
    const l = lireLe();
    if (l === null) throw new Error('rien de lu');
    const t = secondes(67.5);
    dessinerA(t, 0);
    const avant = l.noms.map((_, i) => note(i, t));
    expect(new Set(avant.map((x) => `${x.age} ${x.n}`)).size).toBeGreaterThan(2);
    lire({ ...l, noms: l.noms.map(() => 'BASS') });
    expect(l.noms.map((_, i) => note(i, t))).toEqual(avant);
    lire(l);
  });
});

describe('la pieuvre qui nous suit', () => {
  it('va vers la souris sans sauter, puis revient à nous', () => {
    const suivi = new Suivi();
    const avancer = (de: number, vers: number): readonly [number, number] => {
      let ici = suivi.avancer(de, 0);
      for (let n = de; n < vers; n += 1 / 60) {
        const [x] = ici;
        ici = suivi.avancer(n, 1 / 60);
        expect(Math.abs(ici[0] - x)).toBeLessThan(30);
      }
      return [...ici];
    };
    expect(avancer(0, 1)).toEqual([64, 30]);
    // Loin à gauche, hors de la dalle : elle ne regarde pas plus loin qu'il ne faut.
    suivi.viser(-5000, 40, 1);
    const [x, y] = avancer(1, 2);
    expect(x).toBeCloseTo(-96, 0);
    expect(y).toBeCloseTo(40, 0);
    suivi.viser(Number.NaN, 0, 2);
    expect(avancer(2, 3)[0]).toBeCloseTo(-96, 0);
    // Plus rien ne bouge : c'est nous qu'elle regarde.
    expect(avancer(5.1, 7)[0]).toBeCloseTo(64, 0);
  });

  it('se dessine où qu’on soit, et quand on la touche ; ses yeux disent lecture et arrêt', () => {
    const v = [0, 0, 0, 0];
    const fautes: string[] = [];
    for (let t = 0; t < 9; t += 0.13) {
      for (const vise of [null, [64, 30], [-96, 190], [224, -130]])
        for (const touche of [-99, 0.25, t, t - 0.4])
          fautes.push(...dessine('veille-suit', { v, vise, touche, film: 0 }, t));
      for (const joue of [0, 1])
        fautes.push(...dessine('lance-yeux', { v, joue, ou: 'UN NOM LONG', film: '', depuis: 0 }, t));
    }
    expect([...new Set(fautes)]).toEqual([]);
  });
});

describe('la régie', () => {
  const scenes = (...noms: readonly string[]): Projet =>
    noms.reduce(
      (p, nom, rang) => faire(p, { op: 'nommer', cible: { quoi: 'scene', rang }, nom }),
      faire(projetNeuf(''), { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: noms.length }),
    );

  it('reconnaît une scène à son nom, sinon à sa place et à son énergie', () => {
    const p = scenes('Intro douce', 'Montée', 'DROP 2', 'Refrain', 'A', 'B', 'C');
    expect([0, 1, 2, 3].map((k) => genreDe(p, k))).toEqual(['INTRO', 'BUILD', 'DROP', 'DROP']);
    const q = faire(
      p,
      { op: 'regler', adresse: auMorceau('scene.energie', 4), valeur: 30 },
      { op: 'regler', adresse: auMorceau('scene.energie', 5), valeur: -40 },
    );
    expect([4, 5, 6].map((k) => genreDe(q, k))).toEqual(['DROP', 'BREAK', 'OUTRO']);
    // On compte avant ce qui frappe plus fort, pas avant ce qui se calme.
    expect(monte(q, 1, 2)).toBe(true);
    expect(monte(q, 4, 5)).toBe(false);
    expect(monte(q, 5, 6)).toBe(true);
  });

  it('dit en un mot ce qu’on défait', () => {
    const p = COMPO;
    const regler = (a: Adresse): string => motDe({ op: 'regler', adresse: a, valeur: 1 }, p);
    expect(regler({ tranche: 1, rang: 0, id: 'filtre1.coupure' })).toBe('CUTOFF');
    // Une macro par son nom, un interrupteur par ce qu'il allume.
    expect(regler({ tranche: 0, rang: 0, id: 'macro.valeur' })).toBe('BRILLANCE');
    expect(regler({ tranche: 3, rang: 2, id: 'pas.actif' })).toBe('STEP');
    expect(motDe({ op: 'ensemble', nom: '', operations: [{ op: 'retirer_scene', rang: 1 }] }, p)).toBe('SCENE');
    expect(motDe({ op: 'dupliquer_piste', tranche: 1 }, p)).toBe('TRACK');
  });
});

describe('ranger l’écran de l’iPad', () => {
  const d = D_OFFICE.compo;
  it('rien ne se montre deux fois : ce qui est déjà ailleurs s’échange', () => {
    expect(poser(d, 1, 'son').cases.slice(0, 3)).toEqual(['notes', 'son', 'suit']);
    expect(poser(d, 1, 'paysage').cases.slice(0, 3)).toEqual(['notes', 'paysage', 'son']);
    expect(poser(d, 0, 'notes')).toBe(d);
  });
  it('relit ce qui a été gardé, et rend celui d’office pour ce qui n’en est pas', () => {
    const autre = poser({ ...d, forme: 'six' }, 0, 'joue');
    expect(lireDisposition(JSON.parse(JSON.stringify(autre)), d)).toEqual(autre);
    for (const v of [null, 3, {}, { forme: 'rond', cases: [] }, { forme: 'un' }]) expect(lireDisposition(v, d)).toBe(d);
    expect(lireDisposition({ forme: 'un', cases: ['joue', 'chat'] }, d).cases).toEqual(['joue', ...d.cases.slice(1)]);
  });
  it('les cases remplissent un écran de quatre sur trois, sans se chevaucher ni en sortir', () => {
    for (const f of FORMES) {
      const { gauche, haut, large } = cadrer(f, 2048, 1536);
      const l = placesDe(f).map(([x, y, w]) => [gauche + x * large, haut + y * large, w * large] as const);
      for (const [x, y, w] of l) {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThanOrEqual(2048);
        expect(y + w / 2).toBeLessThanOrEqual(1536);
      }
      for (const [i, [x, y, w]] of l.entries())
        for (const [u, v, z] of l.slice(i + 1))
          expect(x + w <= u + 1 || u + z <= x + 1 || y + w / 2 <= v || v + z / 2 <= y, f).toBe(true);
    }
  });
});
