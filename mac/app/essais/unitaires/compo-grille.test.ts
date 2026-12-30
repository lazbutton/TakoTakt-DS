// La grille de Compo (S104), sans écran : elle dit la même chose que celle de Composer tant qu'elle montre huit
// rangées et une mesure ; deux octaves, toutes les notes, plusieurs mesures, le rouleau ; aucune note cachée ; où tombe
// chaque pas, contre les planches ; chaque geste et son annulation, à l'octet près. Avec de vrais événements et le vrai
// moteur : essais/app/compo-grille.test.ts. Contre les planches : essais/app/compo-vues.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import donnees from '../../../maquettes/compo/donnees.json';
import { type IdReglage } from '../../src/gen/registre';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { GrilleDePiste, type Case } from '../../src/interface/modes/zones/grille/lois/grille';
import { Des } from '../../src/interface/modes/zones/grille/lois/idees';
import { taille } from '../../src/interface/modes/taille';
import { ecriture, type Touche } from '../../src/interface/modes/zones/grille/ecriture.svelte';
import {
  disposer,
  ecartAvant,
  forceA,
  hautDeForce,
  octavesDe,
  sousLaMain,
  VOIE,
  xDe,
  yDe,
} from '../../src/interface/modes/zones/grille/geometrie';
import { GrilleDeCompo, traitsDe, vueDe } from '../../src/interface/modes/zones/grille/grille';
import { appliquer, auMorceau, ecrireProjet, type Projet, PAS_PAR_MOITIE } from '../../src/modele';
import { morceauCompo } from './compo-morceau';

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4] as const;
const MORCEAU = morceauCompo();
const TAILLES = donnees.tailles.map((t) => t.fenetre as [number, number]);
const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: tranche === 255 ? auMorceau(id, rang) : { tranche, rang, id }, valeur }).projet;

/** Une mélodie tirée au hasard, à toute vitesse, dans toute tonalité. */
function auHasard(des: Des, de = 24, combien = 80): Projet {
  let p = regler(MORCEAU, MELODIE, 'motif.longueur', 1 + des.entier(64));
  p = regler(p, MELODIE, 'motif.division', des.entier(5));
  p = regler(p, 255, 'morceau.tonique', des.entier(12));
  p = regler(p, 255, 'morceau.mode', des.entier(8));
  const pas = Array.from({ length: 64 }, () => ({
    reglages: {
      'pas.actif': des.entier(2),
      'pas.note': de + des.entier(combien),
      'pas.duree': 1 + des.entier(9),
      'pas.velocite': 1 + des.entier(127),
    },
    verrous: des.chance(0.2) ? { 'macro.valeur': 50 } : {},
  }));
  return appliquer(p, { op: 'poser_pas', tranche: MELODIE, rang: 0, pas }).projet;
}

describe('la même grille que Composer', () => {
  it('huit rangées dans la gamme : les mêmes cellules, les mêmes noms, les mêmes hauteurs, sur 200 mélodies', () => {
    const des = new Des(104);
    for (let tour = 0; tour < 200; tour++) {
      const p = auHasard(des);
      const bas = des.chance(0.5) ? null : 7 + des.entier(50);
      const [a, b] = [new GrilleDePiste(p, MELODIE, bas), new GrilleDeCompo(p, MELODIE, { bas })];
      expect(b.bas, `tour ${tour}`).toBe(a.bas);
      for (let m = 0; m < 4; m++) expect(b.mesure(m), `tour ${tour}, mesure ${m}`).toEqual(a.mesure(m));
      for (let r = 0; r < 8; r++) {
        expect(b.hauteur(r)).toEqual(a.hauteur(r));
        expect(b.notesA(0, r)).toEqual(a.notesA(0, r));
      }
    }
  });

  it('les autres pistes : la sienne, telle quelle', () => {
    for (const t of [ACCORDS, BASSE, ARPEGE, BATTERIE]) {
      const [a, b] = [new GrilleDePiste(MORCEAU, t), new GrilleDeCompo(MORCEAU, t, { octaves: 2, toutes: true })];
      for (let m = 0; m < 4; m++) expect(b.mesure(m)).toEqual(a.mesure(m));
    }
  });
});

describe('deux octaves, toutes les notes', () => {
  it('quinze rangées, de B3 à B5 : les noms de la planche, les notes de « melodie_deux_octaves »', () => {
    let p = MORCEAU;
    const gamme = [0, 2, 4, 5, 7, 9, 11];
    const notes = donnees.melodie_deux_octaves.notes;
    const pas = Array.from({ length: 64 }, (_, k) => {
      const n = notes.find((x) => x.pas === k);
      return {
        reglages: (n === undefined
          ? {}
          : {
              'pas.actif': 1,
              'pas.note': 71 + 12 * Math.floor(n.rangee / 7) + (gamme[n.rangee % 7] ?? 0),
              'pas.duree': n.duree,
            }) as Record<string, number>,
        verrous: {},
      };
    });
    p = appliquer(p, { op: 'poser_pas', tranche: MELODIE, rang: 0, pas }).projet;
    const g = new GrilleDeCompo(p, MELODIE, { octaves: 2 });
    const noms = g.mesure(0).rangees.map((r) => r.court + r.long);
    expect(noms).toEqual(['B5', 'A#5', 'G#5', 'F#5', 'E5', 'D#5', 'C#5', 'B4', 'A#4', 'G#4', 'F#4', 'E4', 'D#4', 'C#4', 'B3']); // prettier-ignore
    const v = vueDe(g, 0, 4);
    const vues = traitsDe(v)
      .map((t) => ({ pas: t.k, rangee: 14 - t.r, duree: t.colonnes }))
      .sort((a, b) => a.pas - b.pas);
    expect(vues).toEqual(notes.map(({ pas: k, rangee, duree }) => ({ pas: k, rangee, duree })));
  });

  it('toutes les notes : les mêmes bornes, chaque note sur sa rangée, aucune cachée', () => {
    const des = new Des(41);
    for (let tour = 0; tour < 100; tour++) {
      const p = auHasard(des);
      const octaves = des.chance(0.5) ? 1 : 2;
      const [dans, toutes] = [new GrilleDeCompo(p, MELODIE, { octaves }), new GrilleDeCompo(p, MELODIE, { octaves, toutes: true })]; // prettier-ignore
      expect(toutes.notesDesRangees).toHaveLength(12 * octaves + 1);
      expect([toutes.notesDesRangees[0], toutes.notesDesRangees.at(-1)]).toEqual([dans.notesDesRangees[0], dans.notesDesRangees.at(-1)]); // prettier-ignore
      for (const g of [dans, toutes]) {
        const vus = new Set<number>();
        for (let m = 0; m < 4; m++) {
          for (const x of g.mesure(m).cellules) {
            if (x.quoi !== 'note') continue;
            vus.add(g.partition.rang(x.k));
            const [note = 0] = g.partition.notes(x.k).notes;
            // Dans ce qu'on voit, une note de la rangée n'a pas de nom ; au bord, ou entre deux, elle a le sien.
            expect(x.nom === '').toBe(g.notesDesRangees[x.r] === note);
            if (g.toutes) expect(x.hors === null).toBe(g.notesDesRangees[x.r] === note);
          }
        }
        const fin = Math.min(g.longueur, 4 * g.colonnes);
        const jouent = g.pas.flatMap((q, i) => (g.actif(q) && i < fin ? [i] : []));
        expect([...vus].sort((a, b) => a - b)).toEqual(jouent);
      }
    }
  });

  it('monter dans toutes les notes va d’un demi-ton ; dans la gamme, d’un échelon', () => {
    const p = regler(MORCEAU, MELODIE, 'pas.note', 75, 0);
    const pas = new GrilleDeCompo(p, MELODIE).pasA(0, 0);
    expect(new GrilleDeCompo(p, MELODIE, { toutes: true }).menee(pas, 1)).toEqual({ 'pas.note': 76 });
    expect(new GrilleDeCompo(p, MELODIE).menee(pas, 2)).toEqual({ 'pas.note': 78 });
  });
});

describe('plusieurs mesures côte à côte', () => {
  it('chaque colonne à son pas ; au-delà du motif, elle redit', () => {
    const p = regler(MORCEAU, BATTERIE, 'motif.longueur', 16);
    const v = vueDe(new GrilleDeCompo(p, BATTERIE), 2, 2);
    expect(v.colonnes.map((c) => c.k)).toEqual(Array.from({ length: 32 }, (_, i) => 32 + i));
    expect(v.colonnes.every((c) => c.redite)).toBe(true);
    expect(v.colonnes[0]?.cellules[0]?.quoi).toBe('note');
    expect(vueDe(new GrilleDeCompo(p, BATTERIE), 0, 2).colonnes.map((c) => c.redite)).toEqual([...Array<boolean>(16).fill(false), ...Array<boolean>(16).fill(true)]); // prettier-ignore
  });

  it('un accord de trois notes à côté d’un de quatre garde ses rangées en bas', () => {
    const v = vueDe(new GrilleDeCompo(MORCEAU, ACCORDS), 2, 2);
    expect(v.rangees).toBe(4);
    expect(v.colonnes[0]?.cellules.map((c) => c.quoi)).toEqual(['note', 'note', 'note', 'note']);
    expect(v.colonnes[16]?.cellules.map((c) => c.quoi)).toEqual(['vide', 'note', 'note', 'note']);
    expect(v.accords.map((a) => a.nom)).toEqual(['Bm7', 'D']);
  });

  it('une frappe de plus : une seule cellule neuve, tout le reste est le même objet', () => {
    const avant = vueDe(new GrilleDeCompo(MORCEAU, BATTERIE), 0, 4);
    const p = regler(MORCEAU, BATTERIE, 'frappe.actif', 1, 7 * PAS_PAR_MOITIE + 9);
    const apres = vueDe(new GrilleDeCompo(p, BATTERIE), 0, 4, avant);
    const neuves = apres.colonnes.filter((c, i) => c !== avant.colonnes[i]);
    expect(neuves.map((c) => c.c)).toEqual([9]);
    expect(neuves[0]?.cellules.filter((x, r) => x !== avant.colonnes[9]?.cellules[r]).map((x) => x.r)).toEqual([7]);
    expect(apres.accords).toBe(avant.accords);
    // Rien n'a changé : la même vue.
    expect(vueDe(new GrilleDeCompo(MORCEAU, BATTERIE), 0, 4, avant)).toBe(avant);
  });

  it('en rouleau, une note est un seul trait, sa suite d’une mesure à l’autre comprise', () => {
    let p = regler(MORCEAU, MELODIE, 'pas.duree', 6, 14);
    p = regler(p, MELODIE, 'pas.actif', 0, 16);
    const g = new GrilleDeCompo(p, MELODIE);
    expect(traitsDe(vueDe(g, 0, 4)).find((t) => t.k === 14)).toMatchObject({ c: 14, tete: true });
    // Vue de la mesure suivante : la suite seule.
    expect(traitsDe(vueDe(g, 1, 1)).find((t) => t.k === 14)).toMatchObject({ c: 0, tete: false });
  });
});

describe('où tombe chaque pas', () => {
  it('aux six tailles : les places de xp() des maquettes, et la grille s’arrête où dit la taille', () => {
    for (const [l, h] of TAILLES) {
      const t = taille(l, h);
      const d = disposer(t, false, { mesures: t.mesures, colonnes: 16, parTemps: 4, rangees: 8 });
      expect([d.pw, d.ph, d.ecart], `${l}`).toEqual([t.pad[0], t.pad[1], 5]);
      expect(xDe(d, 16 * t.mesures - 1) + d.pw).toBe(t.grille[0]);
      expect(yDe(d, 7) + d.ph).toBe(t.grille[1]);
      expect([ecartAvant(d, 1), ecartAvant(d, 4)]).toEqual([5, 12]);
      if (t.mesures > 1) expect(ecartAvant(d, 16)).toBe(21);
    }
  });

  it('à toute vitesse, sur toute hauteur : rien ne dépasse, rien ne se recouvre, la main trouve chaque case', () => {
    for (const [l, h] of TAILLES) {
      for (const voir of [1, 2, 4] as const) {
        const t = taille(l, h, { voir });
        for (const parTemps of [1, 2, 3, 4, 8]) {
          for (const rangees of [3, 4, 6, 8, 13, 15, 20, 25]) {
            const mesures = t.rouleau ? voir : t.mesures;
            const d = disposer(t, t.rouleau, { mesures, colonnes: 4 * parTemps, parTemps, rangees });
            const n = d.xs.length;
            const ou = `${l} × ${h}, ${voir} mesures, ${parTemps} par temps, ${rangees} rangées`;
            expect(d.pw, ou).toBeGreaterThanOrEqual(5);
            expect(d.ph, ou).toBeGreaterThanOrEqual(9);
            expect(xDe(d, n - 1) + d.pw, ou).toBeLessThanOrEqual(t.grille[0] + 1e-6);
            expect(yDe(d, rangees - 1) + d.ph, ou).toBeLessThanOrEqual(t.grille[1] + 1e-6);
            for (let c = 1; c < n; c++) expect(ecartAvant(d, c), ou).toBeGreaterThanOrEqual(-1e-6);
            for (const c of [0, 1, n >> 1, n - 1].filter((x) => x < n)) {
              for (const r of [0, rangees - 1]) {
                const [x, y] = [xDe(d, c) + d.pw / 2, yDe(d, r) + d.ph / 2];
                expect(sousLaMain(d, rangees, x, y), ou).toEqual({ r, c, bord: false });
                expect(sousLaMain(d, rangees, xDe(d, c) + d.pw - 1, y), ou).toMatchObject({ r, c, bord: true });
              }
            }
            // Hors de la grille : la case la plus proche.
            expect(sousLaMain(d, rangees, -50, -50)).toMatchObject({ r: 0, c: 0 });
            expect(sousLaMain(d, rangees, 9999, 9999)).toMatchObject({ r: rangees - 1, c: n - 1 });
          }
        }
      }
    }
  });

  it('deux octaves dès que quinze rangées restent assez hautes', () => {
    expect(TAILLES.map(([l, h]) => [l, h, octavesDe(taille(l, h))])).toEqual([
      [1180, 760, 1],
      [1440, 900, 1],
      [1680, 1050, 2],
      [1920, 1080, 1],
      [2560, 1345, 2],
      [2560, 1440, 2],
    ]);
  });

  it('la voie de la force : elle est pleine à 100, et au-dessus on monte jusqu’à 127', () => {
    for (let v = 1; v <= 100; v++) expect(forceA(VOIE - hautDeForce(v))).toBe(v);
    expect([hautDeForce(127), forceA(-16), forceA(-200), forceA(VOIE + 40)]).toEqual([VOIE, 127, 127, 1]);
  });
});

describe('les gestes', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    await atelier.ouvrirImporte(MORCEAU);
    modes.mesurer(1920, 1080);
    modes.voirMesures(null);
    lieux.choisirPiste(BATTERIE);
    lieux.regarder(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    modes.mesurer(1440, 900);
  });

  const pasDe = (rang: number): Readonly<Record<string, unknown>> => ecriture.grille.pas[rang]?.reglages ?? {};
  const joue = (rang: number): boolean => {
    const p = ecriture.grille.pas[rang];
    return p !== undefined && ecriture.grille.actif(p);
  };
  const clic = (r: number, c: number, plus: object = {}): void => {
    ecriture.prendre({ r, c, ...plus });
    ecriture.lacher();
  };
  const glisser = (de: Touche, ...vers: (Case & { dy?: number })[]): void => {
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

  it('dans la deuxième mesure : un clic pose, un autre retire ; la mesure regardée est la sienne', () => {
    expect([ecriture.montrees, ecriture.premiere]).toEqual([2, 0]);
    geste(
      () => clic(5, 18),
      () => expect(pasDe(5 * 64 + 18)).toEqual({ 'frappe.actif': 1 }),
    );
    expect([lieux.pasTenu, lieux.mesure, ecriture.premiere]).toEqual([{ pas: 18, rangee: 5 }, 1, 0]);
    expect([ecriture.fut, ecriture.page]).toEqual([5, 2]);
    geste(() => clic(0, 16), () => expect(joue(16)).toBe(false)); // prettier-ignore
  });

  it('peindre d’une mesure à l’autre n’en saute aucune', () => {
    geste(
      () => glisser({ r: 7, c: 2 }, { r: 7, c: 30 }),
      () => expect(Array.from({ length: 29 }, (_, i) => joue(7 * 64 + 2 + i))).toEqual(Array(29).fill(true)),
    );
    geste(
      () => glisser({ r: 0, c: 0 }, { r: 0, c: 20 }),
      () => expect([0, 4, 8, 12, 16, 20, 24].map(joue)).toEqual([false, false, false, false, false, false, true]),
    );
  });

  it('la mélodie : allonger et mener passent la barre de mesure', () => {
    lieux.choisirPiste(MELODIE);
    atelier.regler({ tranche: MELODIE, rang: 16, id: 'pas.actif' }, 0);
    geste(
      () => glisser({ r: 3, c: 15, bord: true }, { r: 3, c: 18 }),
      () => expect(pasDe(14)['pas.duree']).toBe(5),
    );
    geste(
      () => glisser({ r: 3, c: 6 }, { r: 2, c: 12 }, { r: 1, c: 20 }),
      () => {
        expect(joue(6)).toBe(false);
        expect(pasDe(20)).toMatchObject({ 'pas.note': 82, 'pas.duree': 2 });
      },
    );
  });

  it('Option règle la force, au point près ; sur une case vide, une note douce', () => {
    geste(() => clic(0, 4, { option: true }), () => expect(pasDe(4)['frappe.velocite']).toBe(72)); // prettier-ignore
    geste(
      () => glisser({ r: 0, c: 4, option: true }, { r: 0, c: 4, dy: -30 }, { r: 0, c: 4, dy: -60 }),
      () => expect(pasDe(4)['frappe.velocite']).toBe(37),
    );
    geste(() => clic(6, 0, { option: true }), () => expect(pasDe(6 * 64)).toMatchObject({ 'frappe.velocite': 45 })); // prettier-ignore
  });

  it('plusieurs pas : Maj-clic les ajoute et les ôte, Maj et glisser les entoure', () => {
    const avant = atelier.projet;
    clic(0, 0, { maj: true });
    clic(0, 4, { maj: true });
    clic(1, 4, { maj: true });
    expect(ecriture.choisis).toEqual([0, 4, 64 + 4]);
    expect(ecriture.cadres).toEqual([
      { c: 0, r: 0 },
      { c: 4, r: 0 },
      { c: 4, r: 1 },
    ]);
    clic(0, 4, { maj: true });
    expect(ecriture.choisis).toEqual([0, 64 + 4]);
    // Une case vide se choisit seule.
    clic(5, 5, { maj: true });
    expect(ecriture.choisis).toEqual([5 * 64 + 5]);
    ecriture.prendre({ r: 0, c: 0, maj: true });
    ecriture.glisser({ r: 1, c: 12 });
    expect(ecriture.entourees).toEqual({ r0: 0, c0: 0, r1: 1, c1: 12 });
    ecriture.lacher();
    expect(ecriture.entourees).toBeNull();
    expect(ecriture.choisis).toEqual([0, 4, 8, 12, 64 + 4, 64 + 12]);
    // Un clic sur l'un d'eux ne garde que lui, sans rien retirer.
    clic(0, 8);
    expect(ecriture.choisis).toEqual([8]);
    // Changer de piste les oublie.
    clic(0, 0, { maj: true });
    lieux.choisirPiste(MELODIE);
    expect(ecriture.choisis).toEqual([]);
    expect(atelier.projet).toBe(avant);
  });

  it('plusieurs pas se règlent ensemble : la force, la durée, la place, la hauteur, Suppr', () => {
    const choisir = (): void => ecriture.choisirCeux([0, 3, 6]);
    lieux.choisirPiste(MELODIE);
    atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.chance' }, 60);
    choisir();
    geste(
      () => glisser({ r: 3, c: 0, option: true }, { r: 3, c: 0, dy: -20 }, { r: 3, c: 0, dy: -30 }),
      () => expect([0, 3, 6].map((i) => pasDe(i)['pas.velocite'])).toEqual([68, 40, 68]),
    );
    choisir();
    geste(
      () => glisser({ r: 3, c: 1, bord: true }, { r: 3, c: 2 }),
      () => expect([0, 3, 6].map((i) => pasDe(i)['pas.duree'])).toEqual([3, 2, 3]),
    );
    choisir();
    // La mène de deux pas et d'une rangée : ce qu'elles portent les suit, et on les tient encore.
    geste(
      () => glisser({ r: 5, c: 3 }, { r: 5, c: 4 }, { r: 4, c: 5 }),
      () => {
        expect([0, 3, 6].map(joue)).toEqual([false, false, false]);
        expect([2, 5, 8].map((i) => pasDe(i)['pas.note'])).toEqual([80, 76, 80]);
        expect(pasDe(5)['pas.chance']).toBe(60);
      },
    );
    expect(ecriture.choisis).toEqual([2, 5, 8]);
    choisir();
    geste(() => ecriture.touche('ArrowUp'), () => expect([0, 3, 6].map((i) => pasDe(i)['pas.note'])).toEqual([80, 76, 80])); // prettier-ignore
    choisir();
    geste(() => ecriture.touche('Delete'), () => expect([0, 3, 6, 8].map(joue)).toEqual([false, false, false, true])); // prettier-ignore
  });

  it('les frappes choisies changent de fût et de place, sans sortir de la grille', () => {
    ecriture.choisirCeux([0, 4, 64 + 4]);
    geste(
      () => glisser({ r: 0, c: 4 }, { r: 5, c: 5 }, { r: 6, c: 6 }),
      () => {
        expect([0, 4, 64 + 4].map(joue)).toEqual([false, false, false]);
        expect([6 * 64 + 2, 6 * 64 + 6, 7 * 64 + 6].map(joue)).toEqual([true, true, true]);
      },
    );
    ecriture.choisirCeux([0, 4]);
    // Trop loin à gauche, trop haut : elles s'arrêtent au bord, ensemble.
    glisser({ r: 0, c: 4 }, { r: 0, c: 0 });
    expect(ecriture.choisis).toEqual([0, 4]);
  });

  it('⌘A choisit tout le motif ; Échap lâche les autres, puis le dernier', () => {
    lieux.choisirPiste(BASSE);
    ecriture.toutChoisir();
    expect(ecriture.choisis).toHaveLength(24);
    ecriture.touche('Escape');
    expect(ecriture.choisis).toHaveLength(1);
    ecriture.touche('Escape');
    expect([ecriture.choisis, ecriture.touche('Escape')]).toEqual([[], false]);
  });

  it('copier, coller : au pas qu’on tient, avec tout ce qu’il porte ; rien ne dépasse la fin du motif', () => {
    lieux.choisirPiste(MELODIE);
    atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.chance' }, 60);
    const [a, b, c] = [0, 3, 6].map((i) => ecriture.grille.pas[i]);
    ecriture.choisirCeux([0, 3, 6]);
    expect(ecriture.copier()).toBe(true);
    ecriture.choisir({ r: 0, c: 17 });
    const avant = atelier.projet;
    geste(
      () => expect(ecriture.coller()).toBe(true),
      () => expect([17, 20, 23].map((i) => ecriture.grille.pas[i])).toEqual([a, b, c]),
    );
    expect(ecriture.choisis).toEqual([17, 20, 23]);
    // Le motif finit au milieu de ce qu'on colle ; après sa fin, on colle dans ce que la grille redit.
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 32);
    ecriture.choisir({ r: 0, c: 28 });
    geste(() => ecriture.coller(), () => expect([[28, 31].map(joue), ecriture.grille.pas[34]]).toEqual([[true, true], avant.pistes[MELODIE]?.pas[34]])); // prettier-ignore
    atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.actif' }, 0);
    ecriture.choisir({ r: 0, c: 1 });
    ecriture.regarder(2);
    geste(() => ecriture.coller(), () => expect(pasDe(3)['pas.chance']).toBe(60)); // prettier-ignore
  });

  it('coller dans la mesure qu’on a demandée, à la même place ; sans pas tenu aussi', () => {
    ecriture.choisirCeux([4, 64 + 12]);
    ecriture.copier();
    for (const rang of [52, 64 + 60]) atelier.regler({ tranche: BATTERIE, rang, id: 'frappe.actif' }, 0);
    ecriture.regarder(3);
    geste(
      () => ecriture.coller(),
      () => expect([48 + 4, 64 + 48 + 12].map(joue)).toEqual([true, true]),
    );
    expect(ecriture.choisis).toEqual([48 + 4, 64 + 48 + 12]);
    lieux.tenir(null);
    lieux.regarder(1);
    atelier.regler({ tranche: BATTERIE, rang: 20, id: 'frappe.actif' }, 0);
    geste(() => ecriture.coller(), () => expect(joue(20)).toBe(true)); // prettier-ignore
    // Tenir un autre pas oublie la mesure demandée.
    ecriture.regarder(3);
    ecriture.choisir({ r: 7, c: 1 });
    geste(() => ecriture.coller(), () => expect([joue(3 * 16 - 16 + 1), joue(33)]).toEqual([true, true])); // prettier-ignore
  });

  it('couper retire et garde ; d’une piste à l’autre, un verrou que l’autre n’a pas reste en chemin', () => {
    lieux.choisirPiste(MELODIE);
    ecriture.choisirCeux([0, 3]);
    geste(() => ecriture.couper(), () => expect([0, 3, 6].map(joue)).toEqual([false, false, true])); // prettier-ignore
    // Un pas vide ne remplace pas ce qu'on a copié.
    ecriture.choisir({ r: 0, c: 1 });
    expect(ecriture.copier()).toBe(false);
    lieux.choisirPiste(BASSE);
    lieux.regarder(0);
    ecriture.choisir({ r: 0, c: 1 });
    geste(() => ecriture.coller(), () => expect([1, 4].map(joue)).toEqual([true, true])); // prettier-ignore
    // Des notes ne vont pas à la batterie, ni des frappes à un instrument.
    lieux.choisirPiste(BATTERIE);
    const avant = atelier.projet;
    ecriture.choisir({ r: 0, c: 1 });
    expect(ecriture.coller()).toBe(false);
    ecriture.choisirCeux([0]);
    ecriture.copier();
    lieux.choisirPiste(MELODIE);
    ecriture.choisir({ r: 0, c: 1 });
    expect(ecriture.coller()).toBe(false);
    expect(atelier.projet).toBe(avant);
  });

  it('dupliquer : juste après, au temps qui suit s’ils durent plus d’un temps ; tout le motif : il double', () => {
    atelier.regler({ tranche: BATTERIE, rang: 0, id: 'motif.longueur' }, 32);
    for (let i = 0; i < 32; i++) atelier.regler({ tranche: BATTERIE, rang: 7 * 64 + i, id: 'frappe.actif' }, 0);
    const pose = (...l: number[]): void => {
      for (const i of l) atelier.regler({ tranche: BATTERIE, rang: 7 * 64 + i, id: 'frappe.actif' }, 1);
      ecriture.choisirCeux(l.map((i) => 7 * 64 + i));
    };
    const eux = (): number[] => Array.from({ length: 32 }, (_, i) => i).filter((i) => joue(7 * 64 + i));
    pose(2, 3);
    geste(() => ecriture.dupliquer(), () => expect(eux()).toEqual([2, 3, 4, 5])); // prettier-ignore
    expect(ecriture.choisis).toEqual([7 * 64 + 4, 7 * 64 + 5]);
    atelier.regler({ tranche: BATTERIE, rang: 7 * 64 + 3, id: 'frappe.actif' }, 0);
    pose(2, 6, 11);
    geste(() => ecriture.dupliquer(), () => expect(eux()).toEqual([2, 6, 11, 14, 18, 23])); // prettier-ignore
    ecriture.toutChoisir();
    const combien = ecriture.choisis.length;
    geste(() => ecriture.dupliquer(), () => expect([ecriture.grille.longueur, joue(7 * 64 + 32 + 11)]).toEqual([64, true])); // prettier-ignore
    expect(ecriture.choisis).toHaveLength(combien);
    // Au bout du motif, il n'y a plus la place.
    pose(31);
    const avant = atelier.projet;
    expect(ecriture.dupliquer()).toBe(false);
    expect(atelier.projet).toBe(avant);
  });

  it('au clavier : aller d’une mesure à l’autre, poser, déplacer, allonger', () => {
    ecriture.choisir({ r: 6, c: 31 });
    ecriture.touche('ArrowRight');
    expect([lieux.pasTenu, lieux.mesure, ecriture.premiere]).toEqual([{ pas: 32, rangee: 6 }, 2, 2]);
    geste(() => ecriture.touche('Enter'), () => expect(joue(6 * 64 + 32)).toBe(true)); // prettier-ignore
    lieux.choisirPiste(MELODIE);
    lieux.regarder(0);
    ecriture.choisir({ r: 3, c: 6 });
    geste(() => ecriture.touche('ArrowRight', { maj: true }), () => expect(pasDe(6)['pas.duree']).toBe(3)); // prettier-ignore
    geste(() => ecriture.touche('ArrowLeft', { option: true }), () => expect([joue(6), joue(5)]).toEqual([false, true])); // prettier-ignore
    // Une note déjà là ne s'efface pas au passage d'une touche.
    ecriture.choisir({ r: 5, c: 3 });
    ecriture.touche('ArrowRight', { option: true });
    ecriture.touche('ArrowRight', { option: true });
    const avant = atelier.projet;
    ecriture.touche('ArrowRight', { option: true });
    expect(atelier.projet).toBe(avant);
  });

  it('la voie de la force : un trait règle chaque pas qu’il traverse, d’une annulation', () => {
    // Celle du dernier fût touché : le Kick.
    ecriture.choisir({ r: 0, c: 0 });
    expect([ecriture.forceDans(4), ecriture.forceDans(5)]).toEqual([100, null]);
    geste(
      () => {
        const g = ecriture.prendreLaForce();
        ecriture.forcerLesColonnes([4], 50, g);
        ecriture.forcerLesColonnes([5, 6, 7, 8], 80, g);
        ecriture.lacher(true);
      },
      () => expect([pasDe(4)['frappe.velocite'], pasDe(8)['frappe.velocite'], joue(5)]).toEqual([50, 80, false]),
    );
  });

  it('la gamme ou toutes : monter la grille, changer d’octave, poser une note hors de la gamme', () => {
    lieux.choisirPiste(MELODIE);
    expect(ecriture.grille.notesDesRangees).toHaveLength(8);
    ecriture.choisirLesNotes(1);
    expect(ecriture.grille.notesDesRangees).toHaveLength(13);
    geste(() => clic(2, 4), () => expect(pasDe(4)['pas.note']).toBe(81)); // prettier-ignore
    const bas = ecriture.grille.bas;
    expect([ecriture.monter(7), ecriture.grille.bas]).toEqual([true, bas + 7]);
    ecriture.choisirLesNotes(0);
    expect(ecriture.grille.bas).toBe(bas + 7);
    for (let i = 0; i < 12; i++) ecriture.monter(7);
    expect(ecriture.monter(7)).toBe(false);
    expect(ecriture.grille.notesDesRangees[0]).toBeLessThanOrEqual(127);
  });

  it('les pads de l’APC : leur page, et l’octave qu’ils tiennent quand la grille en a deux', () => {
    modes.mesurer(2560, 1440);
    lieux.choisirPiste(MELODIE);
    expect([ecriture.octaves, ecriture.premiereRangee, ecriture.page]).toEqual([2, 0, 0]);
    expect(ecriture.pads).toEqual({ c0: 0, c1: 7, r0: 7, r1: 14 });
    ecriture.changerOctave(1);
    expect([ecriture.premiereRangee, ecriture.pads]).toEqual([7, { c0: 0, c1: 7, r0: 0, r1: 7 }]);
    const bas = ecriture.grille.bas;
    // À la seconde octave, monter encore fait monter la grille.
    ecriture.changerOctave(1);
    expect([ecriture.premiereRangee, ecriture.grille.bas]).toEqual([7, bas + 7]);
    ecriture.allerALaPage(5);
    expect([lieux.mesure, ecriture.premiere, ecriture.page, ecriture.pads?.c0]).toEqual([2, 2, 5, 8]);
    // Regarder ailleurs les y mène.
    ecriture.regarder(1);
    expect([ecriture.page, ecriture.premiere]).toEqual([2, 0]);
    ecriture.choisirLesNotes(1);
    expect(ecriture.pads).toEqual({ c0: 16, c1: 23, r0: 0, r1: 12 });
  });

  it('ajouter une mesure ne change rien à ce qu’on entend ; ôter la dernière, vider, doubler', () => {
    atelier.regler({ tranche: BATTERIE, rang: 0, id: 'motif.longueur' }, 16);
    const longueur = (): number => ecriture.grille.longueur;
    const boucle = (): string => JSON.stringify(vueDe(ecriture.grille, 0, 4).colonnes.map((c) => c.cellules.map((x) => [x.quoi, x.force]))); // prettier-ignore
    const entendu = boucle();
    geste(
      () => ecriture.ajouterUneMesure(2),
      () => {
        expect(longueur()).toBe(48);
        expect(boucle().slice(0, entendu.length >> 1)).toBe(entendu.slice(0, entendu.length >> 1));
      },
    );
    expect(lieux.mesure).toBe(2);
    ecriture.ajouterUneMesure(3);
    expect(boucle()).toBe(entendu);
    geste(() => ecriture.retirerUneMesure(), () => expect(longueur()).toBe(48)); // prettier-ignore
    atelier.annuler();
    geste(() => ecriture.doubler(), () => expect([longueur(), joue(16)]).toEqual([32, true])); // prettier-ignore
    geste(
      () => ecriture.vider(),
      () => {
        expect(ecriture.vide).toBe(true);
        expect(ecriture.grille.pas.some((p) => ecriture.grille.actif(p))).toBe(false);
      },
    );
    geste(() => ecriture.proposer(), () => expect(ecriture.vide).toBe(false)); // prettier-ignore
  });

  it('à 1/32, un motif n’a que deux mesures ; à la noire, seize pas de quatre mesures', () => {
    atelier.regler({ tranche: BATTERIE, rang: 0, id: 'motif.division' }, 4);
    expect([ecriture.grille.mesures, ecriture.grille.mesuresAuPlus]).toEqual([2, 2]);
    atelier.regler({ tranche: BATTERIE, rang: 0, id: 'motif.division' }, 0);
    expect(ecriture.grille.mesuresAuPlus).toBe(4);
  });

  it('couper un fût éteint sa rangée ; en isoler un éteint les autres', () => {
    geste(() => ecriture.couperLeFut(3), () => expect([ecriture.estCoupe(3), ecriture.eteintes[3], ecriture.eteintes[0]]).toEqual([true, true, false])); // prettier-ignore
    geste(() => ecriture.isolerLeFut(0), () => expect(ecriture.eteintes).toEqual([false, ...Array<boolean>(7).fill(true)])); // prettier-ignore
  });

  it('une note au bord : un clic la montre sans la changer', () => {
    lieux.choisirPiste(MELODIE);
    ecriture.monter(-14);
    const avant = atelier.projet;
    clic(0, 0);
    expect(atelier.projet).toBe(avant);
    expect(ecriture.tenue).toMatchObject({ c: 0, hors: null, quoi: 'note' });
  });

  it('un tiers de mille gestes au hasard, sur chaque piste : rien ne lève, tout s’annule', () => {
    const des = new Des(7);
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) {
      lieux.choisirPiste(t);
      const depart = ecrireProjet(atelier.projet);
      let n = 0;
      for (let i = 0; i < 70; i++) {
        const ou = (): Case => ({ r: des.entier(ecriture.vue.rangees), c: des.entier(ecriture.vue.colonnes.length) });
        const avant = atelier.projet;
        const plus = { bord: des.chance(0.3), option: des.chance(0.2), maj: des.chance(0.25) };
        glisser({ ...ou(), ...plus }, ...Array.from({ length: des.entier(4) }, () => ({ ...ou(), dy: des.entier(90) - 45 }))); // prettier-ignore
        if (des.chance(0.3)) ecriture.touche(des.parmi(['ArrowUp', 'ArrowLeft', 'ArrowRight', 'Delete', 'Enter']), { maj: des.chance(0.3), option: des.chance(0.3) }); // prettier-ignore
        if (atelier.projet !== avant) n++;
        expect(ecriture.choisis.every((x) => x >= 0 && x < 512)).toBe(true);
      }
      expect(n).toBeGreaterThan(20);
      while (atelier.aAnnuler !== null && atelier.aAnnuler !== undefined && ecrireProjet(atelier.projet) !== depart) atelier.annuler(); // prettier-ignore
      expect(ecrireProjet(atelier.projet)).toBe(depart);
    }
  });
});
