// Écrire, sans écran : la grille de chaque piste, aucune note cachée ni changée, chaque geste (ceux de l'écriture de
// Compo, modes/zones/grille/ecriture.svelte.ts) et son annulation, les idées. Avec de vrais événements :
// essais/app/compo-grille.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import donnees from '../../../maquettes/grille/donnees.json';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { notesDe } from '../../src/interface/etat/accords';
import { FauxPont } from '../../src/interface/etat/faux';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { ecriture } from '../../src/interface/modes/zones/grille/ecriture.svelte';
import { COMPOSER } from '../../src/interface/textes/composer';
import { echelon, gammeDe, GAMMES } from '../../src/interface/ecrans/morceau/gamme';
import {
  DEGRES_DE_HAUT_EN_BAS,
  GrilleDePiste,
  grilleDe,
  type Case,
} from '../../src/interface/modes/zones/grille/lois/grille';
import { Des, idee } from '../../src/interface/modes/zones/grille/lois/idees';
import {
  appliquer,
  auMorceau,
  ecrireProjet,
  importerProjet,
  projetNeuf,
  valeurDe,
  valeurParmi,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';
import { morceau } from './morceau';

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4] as const;
const MORCEAU = morceau();
const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: tranche === 255 ? auMorceau(id, rang) : { tranche, rang, id }, valeur }).projet;

/** Toutes les notes que montrent les quatre mesures de la boucle, par leur pas. */
function vues(p: Projet, tranche: number, bas: number | null = null): number[] {
  const g = new GrilleDePiste(p, tranche, bas);
  return [0, 1, 2, 3].flatMap((m) =>
    g.mesure(m).cellules.flatMap((c) => (c.quoi === 'note' && c.k < g.longueur ? [g.rang(c.k, c.r)] : [])),
  );
}
/** Les pas qui jouent dans le motif, là où la boucle passe. */
function jouent(p: Projet, tranche: number): number[] {
  const g = new GrilleDePiste(p, tranche);
  const fin = Math.min(g.longueur, 4 * g.colonnes);
  return g.pas.flatMap((x, i) => (g.actif(x) && i % PAS_PAR_MOITIE < fin ? [i] : []));
}
const uniques = (l: readonly number[]): number[] => [...new Set(l)].sort((a, b) => a - b);

describe('la grille du morceau des maquettes', () => {
  const parPas = (a: { pas: number; rangee: number }, b: { pas: number; rangee: number }): number =>
    a.pas - b.pas || a.rangee - b.rangee;

  it('la batterie, la mélodie, la basse et les accords : les notes de donnees.json, rangée par rangée', () => {
    const batterie = donnees.batterie.flatMap((f, fut) =>
      f.frappes.map((x) => ({ pas: x.pas, rangee: 7 - fut, duree: 1, force: x.force })),
    );
    expect(grilleDe(MORCEAU, BATTERIE)).toEqual({ rangees: 8, notes: batterie.sort(parPas) });
    expect(grilleDe(MORCEAU, MELODIE)).toEqual({
      rangees: 8,
      notes: donnees.melodie.notes.map(({ pas, rangee, duree, force }) => ({ pas, rangee, duree, force })),
    });
    const degres = ['R', '3', '5b', '5', '7', '8'];
    expect(grilleDe(MORCEAU, BASSE)).toEqual({
      rangees: 6,
      notes: donnees.basse.notes.map((n) => ({
        pas: n.pas,
        rangee: degres.indexOf(n.degre),
        duree: n.duree,
        force: n.force,
      })),
    });
    const accords = donnees.accords_pas
      .filter((a) => a.pas < 16)
      .flatMap((a) => [0, 1, 2, 3].map((rangee) => ({ pas: a.pas, rangee, duree: a.duree, force: a.force })));
    expect(grilleDe(MORCEAU, ACCORDS)).toEqual({ rangees: 4, notes: accords });
  });

  it('l’arpège : la note qu’on entend. Il avance d’une marche par pas qui joue, et repart à chaque accord', () => {
    const { rangees, notes } = grilleDe(MORCEAU, ARPEGE);
    expect(rangees).toBe(8);
    expect(notes.slice(0, 9).map((n) => [n.pas, n.rangee])).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [5, 5],
      [6, 6],
      [8, 7],
      [9, 0], // prettier-ignore
    ]);
    // Bm7 commence à la troisième mesure.
    expect(notes.find((n) => n.pas === 32)?.rangee).toBe(0);
    const g = new GrilleDePiste(MORCEAU, ARPEGE);
    const fantomes = g
      .mesure(0)
      .cellules.filter((c) => c.fantome)
      .map((c) => c.c);
    expect(fantomes.sort((a, b) => a - b)).toEqual([7, 15]);
  });

  it('les noms des rangées : la gamme, les degrés, l’accord, les fûts', () => {
    const noms = (t: number, m = 0): string[] =>
      new GrilleDePiste(MORCEAU, t).mesure(m).rangees.map((r) => `${r.court} ${r.long}`);
    expect(noms(MELODIE)).toEqual(['B 4', 'A# 4', 'G# 4', 'F# 4', 'E 4', 'D# 4', 'C# 4', 'B 3']);
    // « 5b » de la DS est la quinte sous la fondamentale, pas une quinte bémol : elle joue bien un F#.
    const R = COMPOSER.roles;
    expect(noms(BASSE)).toEqual([`8 B · ${R.octave}`, `7 A# · ${R.septieme}`, `5 F# · ${R.quinte}`, `5 F# · ${R.quinteGrave}`, `3 D# · ${R.tierce}`, `R B · ${R.fondamentale}`]); // prettier-ignore
    expect(noms(ACCORDS)).toEqual([`A# ${R.septieme}`, `F# ${R.quinte}`, `D# ${R.tierce}`, `B ${R.fondamentale}`]);
    // D majeur n'a que trois notes ; à la basse, sa septième est son octave.
    expect(noms(ACCORDS, 3)).toEqual([`A ${R.quinte}`, `F# ${R.tierce}`, `D ${R.fondamentale}`]);
    expect(noms(BASSE, 3)[1]).toBe('7 D · octave');
    expect(noms(ARPEGE)).toEqual(['A# 5', 'F# 5', 'D# 5', 'B 4', 'A# 4', 'F# 4', 'D# 4', 'B 3']);
    expect(noms(BATTERIE)[0]).toMatch(/^Kick \S/);
  });
});

describe('aucune note cachée', () => {
  const demo = importerProjet(DEMO, DEMO_SDS);

  it('la démo de la DS : chaque pas qui joue se voit, sur les cinq pistes', () => {
    for (let t = 0; t < 5; t++) expect(uniques(vues(demo, t)), `piste ${t}`).toEqual(jouent(demo, t));
  });

  it('des motifs tirés au hasard : toute hauteur, toute longueur, toute vitesse, tout sens, toute tonalité', () => {
    const des = new Des(65);
    for (let tour = 0; tour < 120; tour++) {
      const t = des.entier(5);
      let p = regler(MORCEAU, t, 'motif.longueur', 1 + des.entier(64));
      p = regler(p, t, 'motif.division', des.entier(5));
      if (t < BATTERIE) {
        p = regler(p, t, 'motif.sens', des.entier(6));
        p = regler(p, t, 'motif.suit', des.entier(2));
        p = regler(p, t, 'motif.octaves', 1 + des.entier(4));
        p = regler(p, t, 'motif.transposition', des.entier(25) - 12);
        const pas = Array.from({ length: 64 }, () => ({
          reglages: {
            'pas.actif': des.entier(2),
            'pas.note': des.entier(128),
            'pas.duree': 1 + des.entier(9),
            'pas.degre': des.entier(6), // prettier-ignore
          },
          verrous: {},
        }));
        p = appliquer(p, { op: 'poser_pas', tranche: t, rang: 0, pas }).projet;
      }
      p = regler(p, 255, 'morceau.tonique', des.entier(12));
      p = regler(p, 255, 'morceau.mode', des.entier(8));
      for (const bas of [null, 7 + des.entier(50)]) {
        expect(uniques(vues(p, t, bas)), `tour ${tour}, piste ${t}`).toEqual(jouent(p, t));
      }
      const g = grilleDe(p, t);
      expect(g.rangees).toBeLessThanOrEqual(8);
      for (const n of g.notes) expect(n.rangee >= 0 && n.rangee < g.rangees && n.pas < 64).toBe(true);
    }
  });

  it('hors des huit rangées, une note est au bord avec son nom ; hors de la gamme, sur la rangée du dessous', () => {
    let p = regler(MORCEAU, MELODIE, 'pas.note', 95, 0); // B5, deux octaves au-dessus du bas de la grille
    p = regler(p, MELODIE, 'pas.note', 74, 3); // D4, entre C#4 et D#4
    const notes = new GrilleDePiste(p, MELODIE, 35).mesure(0).cellules.filter((c) => c.quoi === 'note');
    expect(notes.find((c) => c.c === 0)).toMatchObject({ r: 0, hors: 'haut', nom: 'B5' });
    expect(notes.find((c) => c.c === 3)).toMatchObject({ r: 6, hors: null, nom: 'D' });
    expect(notes.find((c) => c.c === 6)).toMatchObject({ r: 3, hors: null, nom: '' });
  });
});

describe('les gestes', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    await atelier.ouvrirImporte(MORCEAU);
    vi.stubGlobal('requestAnimationFrame', () => 1);
    modes.mesurer(1440, 900);
    modes.voirMesures(null);
    modes.aller('compo');
    lieux.tenir(null);
    lieux.regarder(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const choisir = (t: number): void => lieux.choisirPiste(t);
  const pasDe = (rang: number): Readonly<Record<string, unknown>> => ecriture.grille.pas[rang]?.reglages ?? {};
  const joue = (rang: number): boolean =>
    ecriture.grille.actif(ecriture.grille.pas[rang] ?? { reglages: {}, verrous: {} });
  const clic = (r: number, c: number, plus: object = {}): void => {
    ecriture.prendre({ r, c, ...plus });
    ecriture.lacher();
  };
  const glisser = (de: Case & { bord?: boolean; option?: boolean }, ...vers: (Case & { dy?: number })[]): void => {
    ecriture.prendre(de);
    for (const v of vers) ecriture.glisser(v);
    ecriture.lacher();
  };
  /** Fait le geste, dit ce qui a changé, et vérifie qu'une seule annulation rend le projet d'avant, à l'octet près. */
  function geste(faire: () => void, voir: () => void): void {
    const avant = ecrireProjet(atelier.projet);
    faire();
    expect(ecrireProjet(atelier.projet)).not.toBe(avant);
    voir();
    atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
    atelier.refaire();
    voir();
    atelier.annuler();
  }

  it('un clic pose, un autre retire ; le pas est tenu', () => {
    choisir(BATTERIE);
    geste(
      () => clic(5, 2),
      () => expect(pasDe(5 * 64 + 2)).toEqual({ 'frappe.actif': 1 }),
    );
    expect(lieux.pasTenu).toEqual({ pas: 2, rangee: 5 });
    geste(
      () => clic(0, 4),
      () => expect(joue(4)).toBe(false),
    );
  });

  it('tenue longtemps, une note se choisit et reste ; le clic droit aussi', () => {
    choisir(BATTERIE);
    const avant = atelier.projet;
    ecriture.prendre({ r: 0, c: 8 });
    ecriture.lacher(true);
    ecriture.choisir({ r: 1, c: 12 });
    expect(atelier.projet).toBe(avant);
    expect(ecriture.tenue).toMatchObject({ r: 1, c: 12, quoi: 'note' });
  });

  it('glisser peint sans sauter de case, et laisse celles qui jouaient ; partir d’une frappe gomme', () => {
    choisir(BATTERIE);
    geste(
      () => glisser({ r: 5, c: 0 }, { r: 5, c: 6 }, { r: 5, c: 15 }),
      () => expect(Array.from({ length: 16 }, (_, i) => joue(5 * 64 + i))).toEqual(Array(16).fill(true)),
    );
    const doux = ecriture.grille.pas[2 * 64 + 3];
    geste(
      () => glisser({ r: 2, c: 0 }, { r: 2, c: 5 }),
      () => expect(ecriture.grille.pas[2 * 64 + 3]).toBe(doux),
    );
    geste(
      () => glisser({ r: 0, c: 0 }, { r: 0, c: 8 }),
      () => expect([0, 4, 8, 12].map(joue)).toEqual([false, false, false, true]),
    );
  });

  it('Option règle la force : un clic, celle d’après ; tirer vers le haut ou le bas, au point près', () => {
    choisir(BATTERIE);
    const force = (): unknown => pasDe(4)['frappe.velocite'];
    geste(() => clic(0, 4, { option: true }), () => expect(force()).toBe(72)); // prettier-ignore
    geste(
      () => {
        ecriture.prendre({ r: 0, c: 4, option: true });
        for (const dy of [-10, -30, -60]) ecriture.glisser({ r: 0, c: 4, dy });
        ecriture.lacher();
      },
      () => expect(force()).toBe(37),
    );
    // Sur une case vide : une note douce.
    geste(() => clic(6, 0, { option: true }), () => expect(pasDe(6 * 64)).toEqual({ 'frappe.actif': 1, 'frappe.velocite': 45 })); // prettier-ignore
  });

  it('la mélodie : tirer le bord allonge, mener déplace avec tout ce que la note porte', () => {
    choisir(MELODIE);
    geste(
      () => glisser({ r: 3, c: 1, bord: true }, { r: 3, c: 4 }),
      () => expect(pasDe(0)['pas.duree']).toBe(5),
    );
    atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.chance' }, 60);
    geste(
      () => glisser({ r: 5, c: 3 }, { r: 4, c: 4 }, { r: 2, c: 5 }),
      () => {
        expect(joue(3)).toBe(false);
        expect(joue(4)).toBe(false);
        expect(pasDe(5)).toMatchObject({ 'pas.note': 80, 'pas.chance': 60, 'pas.velocite': 72 });
      },
    );
  });

  it('un pas n’a qu’une note : cliquer une autre rangée l’y mène, avec sa force ; sur une suite, elle s’arrête', () => {
    choisir(MELODIE);
    geste(
      () => clic(0, 3),
      () => expect(pasDe(3)).toMatchObject({ 'pas.note': 83, 'pas.velocite': 72 }),
    );
    // Le A#4 du pas 9 dure trois pas : une note posée sur le dernier le raccourcit.
    geste(
      () => clic(1, 10),
      () => {
        expect(pasDe(8)['pas.duree']).toBe(2);
        expect(pasDe(10)).toEqual({ 'pas.actif': 1, 'pas.note': 82 });
      },
    );
  });

  it('une note au bord : un clic la montre sans la changer, la mener la pose sous la main', () => {
    choisir(MELODIE);
    ecriture.changerOctave(-1);
    ecriture.changerOctave(-1);
    const avant = atelier.projet;
    expect(ecriture.grille.mesure(0).cellules.find((c) => c.k === 0 && c.quoi === 'note')).toMatchObject({
      r: 0,
      hors: 'haut',
    });
    clic(0, 0);
    expect(atelier.projet).toBe(avant);
    expect(ecriture.tenue).toMatchObject({ c: 0, hors: null, quoi: 'note' });
    ecriture.changerOctave(-1);
    geste(
      () => glisser({ r: 0, c: 0 }, { r: 2, c: 0 }),
      () =>
        expect(ecriture.grille.mesure(0).cellules.find((c) => c.k === 0 && c.quoi === 'note')).toMatchObject({
          r: 2,
          hors: null,
        }),
    );
  });

  it('une note hors de la gamme reste telle quelle tant qu’on ne la monte ni ne la descend', () => {
    atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.note' }, 74);
    choisir(MELODIE);
    geste(() => glisser({ r: 6, c: 3 }, { r: 6, c: 4 }), () => expect(pasDe(4)['pas.note']).toBe(74)); // prettier-ignore
    ecriture.choisir({ r: 6, c: 3 });
    geste(() => ecriture.touche('ArrowUp'), () => expect(pasDe(3)['pas.note']).toBe(75)); // prettier-ignore
    ecriture.choisir({ r: 6, c: 3 });
    geste(() => ecriture.touche('ArrowDown'), () => expect(pasDe(3)['pas.note']).toBe(73)); // prettier-ignore
  });

  it('les accords et l’arpège : toute la colonne est le même pas', () => {
    choisir(ACCORDS);
    geste(() => clic(2, 0), () => expect(joue(0)).toBe(false)); // prettier-ignore
    geste(() => clic(1, 4), () => expect(pasDe(4)).toEqual({ 'pas.actif': 1 })); // prettier-ignore
    choisir(ARPEGE);
    geste(() => clic(7, 6), () => expect(joue(6)).toBe(false)); // prettier-ignore
    geste(() => clic(7, 7), () => expect(joue(7)).toBe(true)); // prettier-ignore
    // La note posée n'est pas là où l'on a cliqué : là où l'arpège en est.
    clic(7, 7);
    expect(ecriture.tenue).toMatchObject({ r: 0, c: 7, quoi: 'note' });
  });

  it('la basse : la rangée est le degré', () => {
    choisir(BASSE);
    for (const [r, degre] of DEGRES_DE_HAUT_EN_BAS.entries()) {
      geste(() => clic(r, 5), () => expect([joue(5), valeurParmi(pasDe(5) as never, reglage('pas.degre'))]).toEqual([true, degre])); // prettier-ignore
    }
  });

  it('au clavier : aller, poser, retirer, allonger, déplacer ; une touche tenue, une annulation', () => {
    choisir(MELODIE);
    ecriture.touche('ArrowRight');
    expect(lieux.pasTenu).toEqual({ pas: 0, rangee: 0 });
    for (let i = 0; i < 4; i++) ecriture.touche('ArrowRight');
    geste(() => ecriture.touche('Enter'), () => expect(joue(4)).toBe(true)); // prettier-ignore
    ecriture.choisir({ r: 3, c: 0 });
    geste(
      () => {
        ecriture.touche('ArrowRight', { maj: true });
        ecriture.touche('ArrowRight', { maj: true, repetee: true });
      },
      () => expect(pasDe(0)['pas.duree']).toBe(4),
    );
    ecriture.choisir({ r: 3, c: 0 });
    geste(() => ecriture.touche('ArrowRight', { option: true }), () => expect([joue(0), joue(1)]).toEqual([false, true])); // prettier-ignore
    ecriture.choisir({ r: 3, c: 0 });
    geste(() => ecriture.touche('Delete'), () => expect(joue(0)).toBe(false)); // prettier-ignore
    // Au bout de la mesure, la suivante.
    ecriture.choisir({ r: 3, c: 15 });
    ecriture.touche('ArrowRight');
    expect([lieux.mesure, lieux.pasTenu?.pas]).toEqual([1, 16]);
    expect(ecriture.touche('Escape')).toBe(true);
    expect(lieux.pasTenu).toBeNull();
    expect(ecriture.touche('q')).toBe(false);
  });

  it('un motif d’une mesure se répète : on l’écrit de n’importe laquelle, et l’on y reste', () => {
    choisir(ACCORDS);
    lieux.regarder(2);
    geste(() => clic(0, 5), () => expect(joue(5)).toBe(true)); // prettier-ignore
    expect(lieux.mesure).toBe(2);
    expect(ecriture.tenue?.c).toBe(5);
  });

  it('Doubler recopie le motif, verrous compris, et montre la copie ; à 64 pas, la mesure dans la suivante', () => {
    choisir(ACCORDS);
    atelier.faire({ op: 'verrouiller', tranche: ACCORDS, pas: 6, cible: 'filtre1.coupure', valeur: 900 }); // prettier-ignore
    geste(
      () => ecriture.doubler(),
      () => {
        expect(ecriture.grille.longueur).toBe(32);
        for (let i = 0; i < 16; i++) expect(ecriture.grille.pas[16 + i]).toEqual(ecriture.grille.pas[i]);
      },
    );
    lieux.regarder(0);
    ecriture.doubler();
    expect(lieux.mesure).toBe(1);
    choisir(BATTERIE);
    lieux.regarder(2);
    geste(
      () => ecriture.doubler(),
      () => {
        for (let f = 0; f < 8; f++) {
          for (let i = 0; i < 16; i++) expect(ecriture.grille.pas[f * 64 + 48 + i]).toEqual(ecriture.grille.pas[f * 64 + 32 + i]); // prettier-ignore
        }
      },
    );
    lieux.regarder(3);
    expect(ecriture.doublage).toBeNull();
  });

  it('Idées : une annulation ; le clic d’après en rend une autre, le projet s’en souvient', () => {
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) {
      choisir(t);
      geste(() => ecriture.proposer(), () => expect(jouent(atelier.projet, t).length).toBeGreaterThan(0)); // prettier-ignore
      const rang = atelier.ecran[`composer.idee.${t}`];
      expect(rang).toBeGreaterThan(0);
    }
  });

  it('à l’arrêt, ce qu’on pose s’entend et se relâche ; en lecture, la boucle le jouera', async () => {
    const pont = new FauxPont();
    const fins = [atelier.brancher(pont), magasin.brancher(pont)];
    pont.demarrer();
    await vi.advanceTimersByTimeAsync(100);
    const partis = async (faire: () => void): Promise<unknown[]> => {
      pont.lots.length = 0;
      faire();
      await vi.advanceTimersByTimeAsync(100);
      return pont.envoyes.filter((m) => m.type === 'note' || m.type === 'frappe');
    };
    choisir(ACCORDS);
    const dits = await partis(() => clic(0, 4));
    expect(dits.map((m) => [(m as { note: number }).note, (m as { velocite: number }).velocite])).toEqual([
      ...[71, 75, 78, 82].map((n) => [n, 100]),
      ...[71, 75, 78, 82].map((n) => [n, 0]),
    ]);
    choisir(BATTERIE);
    expect(await partis(() => clic(5, 0))).toEqual([{ type: 'frappe', fut: 5, velocite: 100 }]);
    // La lecture part avant que le moteur ne les redise : ce ne sont pas des prises. Ce qu'on joue ensuite, si.
    const jouee = { type: 'note_jouee', midi: 0, lecture: 1, pas_morceau: 0, velocite: 100 } as const;
    pont.dire([...[71, 75, 78, 82].map((note) => ({ ...jouee, tranche: ACCORDS, note })), { ...jouee, tranche: BATTERIE, note: 5 }]); // prettier-ignore
    expect(atelier.prises.nombres).toEqual([0, 0, 0, 0, 0]);
    pont.dire([{ ...jouee, tranche: BATTERIE, note: 5 }]);
    expect(atelier.prises.nombres).toEqual([0, 0, 0, 0, 1]);
    atelier.prises.vider();
    pont.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]); // prettier-ignore
    await vi.advanceTimersByTimeAsync(100);
    expect(await partis(() => clic(5, 1))).toEqual([]);
    for (const f of fins) f();
  });
});

describe('les idées', () => {
  /** Des morceaux de toute sorte : tonalité, mode, progression, longueur des motifs. */
  function tirer(des: Des): Projet {
    let p = regler(MORCEAU, 255, 'morceau.tonique', des.entier(12));
    p = regler(p, 255, 'morceau.mode', des.entier(8));
    const n = 1 + des.entier(4);
    p = regler(p, 255, 'morceau.nb_accords', n);
    for (let i = 0; i < n; i++) {
      p = regler(p, 255, 'accord.fondamentale', des.entier(12), i);
      p = regler(p, 255, 'accord.qualite', des.entier(31), i);
      p = regler(p, 255, 'accord.duree', 4 * (1 + des.entier(2)), i);
    }
    for (let t = 0; t < 5; t++) p = regler(p, t, 'motif.longueur', [16, 32, 64][des.entier(3)] ?? 16);
    return p;
  }
  const faite = (p: Projet, t: number, n: number, bas: number | null = null): Projet =>
    appliquer(p, idee(new GrilleDePiste(p, t, bas), n)).projet;

  it('le même rang rend la même idée, le suivant une autre', () => {
    // Un autre morceau, pareil : rien ne se retient de l'un à l'autre.
    const pareil = morceau();
    for (let t = 0; t < 5; t++) {
      for (let n = 0; n < 40; n++) {
        const o = JSON.stringify(idee(new GrilleDePiste(MORCEAU, t), n));
        expect(JSON.stringify(idee(new GrilleDePiste(pareil, t), n))).toBe(o);
        expect(JSON.stringify(idee(new GrilleDePiste(MORCEAU, t), n + 1)), `piste ${t}, idée ${n}`).not.toBe(o);
      }
    }
  });

  it('une piste vide d’un projet neuf en reçoit une aussi', () => {
    for (let t = 0; t < 5; t++)
      expect(jouent(faite(projetNeuf('neuf'), t, 0), t).length, `piste ${t}`).toBeGreaterThan(0);
  });

  it('la mélodie : dans la gamme et les huit rangées ; sur les temps, dans l’accord ; de proche en proche', () => {
    const des = new Des(4);
    let [fortes, dansLAccord, sauts, notes] = [0, 0, 0, 0];
    for (let n = 0; n < 200; n++) {
      const p = tirer(des);
      const g = new GrilleDePiste(faite(p, MELODIE, n), MELODIE);
      const avant = new GrilleDePiste(p, MELODIE);
      const q = new Partition(g.projet.morceau, g.projet.pistes[MELODIE] as never, MELODIE);
      const gamme = gammeDe(g.projet);
      let precedent: number | null = null;
      for (const i of jouent(g.projet, MELODIE)) {
        const [note = 0] = q.notes(i).notes;
        const e = echelon(gamme, note);
        expect(Number.isInteger(e), `idée ${n}, pas ${i} : ${note}`).toBe(true);
        expect(e >= avant.bas && e < avant.bas + 8).toBe(true);
        notes++;
        if (precedent !== null && Math.abs(e - precedent) > 4) sauts++;
        precedent = e;
        const accord = q.accordA(i * 6).notes.map((x) => x % 12);
        const communes = accord.some((x) => gamme.demiTons.includes((x - gamme.tonique + 12) % 12));
        // Une progression plus longue que le motif le fait passer sous plusieurs accords : on ne compte que les autres.
        const temps = [0, 1, 2, 3].reduce((x, a) => x + (a < valeurDe(p, auMorceau('morceau.nb_accords')) ? valeurDe(p, auMorceau('accord.duree', a)) : 0), 0); // prettier-ignore
        if (i % 4 === 0 && communes && temps * 4 <= g.longueur) {
          fortes++;
          if (accord.includes(note % 12)) dansLAccord++;
        }
      }
    }
    console.log(`mélodies : ${notes} notes, ${((100 * dansLAccord) / fortes).toFixed(1)} % des temps dans l'accord, ${((100 * sauts) / notes).toFixed(1)} % de sauts de plus d'une quinte`); // prettier-ignore
    expect(dansLAccord / fortes).toBeGreaterThan(0.95);
    expect(sauts / notes).toBeLessThan(0.05);
  });

  it('chacune à sa manière : la basse part de la fondamentale, aucune note ne déborde sur la suivante', () => {
    const des = new Des(9);
    for (let n = 0; n < 80; n++) {
      const p = tirer(des);
      const b = new GrilleDePiste(faite(p, BASSE, n), BASSE);
      for (let m = 0; m * 16 < b.longueur; m++) {
        expect(b.pas[m * 16]?.reglages).toMatchObject({ 'pas.actif': 1 });
        expect(valeurParmi(b.pas[m * 16]?.reglages ?? {}, reglage('pas.degre'))).toBe(0);
      }
      for (const t of [ACCORDS, BASSE, MELODIE]) {
        const g = new GrilleDePiste(faite(p, t, n), t);
        const l = jouent(g.projet, t);
        expect(l.length).toBeGreaterThan(0);
        l.forEach((i, j) => expect(i + g.duree(g.pasA(i, 0))).toBeLessThanOrEqual(l[j + 1] ?? g.longueur));
      }
      // La batterie : un kick ou une caisse au moins par mesure, jamais les deux charleys ensemble.
      const k = new GrilleDePiste(faite(p, BATTERIE, n), BATTERIE);
      const frappe = (f: number, i: number): boolean => k.actif(k.pasA(i, f));
      for (let i = 0; i < k.longueur; i++) expect(frappe(2, i) && frappe(3, i)).toBe(false);
      for (let m = 0; m * 16 < k.longueur; m++) expect(frappe(0, m * 16)).toBe(true);
    }
  });

  it('les gammes sont toutes couvertes, et un accord sans note commune ne la bloque pas', () => {
    expect(GAMMES).toHaveLength(reglage('morceau.mode').choix.length);
    let p = regler(MORCEAU, 255, 'morceau.nb_accords', 1);
    p = regler(p, 255, 'accord.fondamentale', 0); // C5 dans B majeur : ni C ni G n'y sont
    p = regler(p, 255, 'accord.qualite', 20);
    expect(notesDe({ 'accord.qualite': 20 })).toEqual([60, 67]);
    expect(jouent(faite(p, MELODIE, 3), MELODIE).length).toBeGreaterThan(3);
  });
});
