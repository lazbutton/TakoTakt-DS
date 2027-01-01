// La grille, l'idée et la suite d'accords de l'iPhone debout, sans écran (S521, S522) : ce qu'un trait du doigt fait des pas,
// qu'il ne sort jamais de la variation qu'on regarde ; qu'une idée non plus ; ce que deviennent les accords.
import { describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import {
  changerDeGamme,
  COULEURS,
  couleurDe,
  degreDe,
  enCouleur,
  fondamentaleDe,
  lAccord,
  largeurs,
  lesDegres,
  nomDe,
  nombreDAccords,
  poser,
  premierVu,
  qualiteDe,
  quiIraient,
  transposer,
} from '../../src/interface/bras/chords/loi';
import {
  cadrer,
  COLONNES,
  commencer,
  LIGNES,
  noteDeLaLigne,
  posees,
  sous,
  suivre,
  voir,
  type Vue,
} from '../../src/interface/bras/grille/loi';
import { estEcrite, uneAutreIdee, uneIdee } from '../../src/interface/bras/idee-loi';
import { echelon, gammeDe } from '../../src/interface/ecrans/morceau/gamme';
import { versCela } from '../../src/interface/ecrans/pas/motifs';
import {
  appliquer,
  auMorceau,
  ecrireProjet,
  importerProjet,
  lesPistes,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const DEPART = importerProjet(DEMO, DEMO_SDS);
const [MELODIE, KIT] = [3, 4];
const la = <X>(x: X | null | undefined): X => {
  if (x === null || x === undefined) throw new Error('il manque');
  return x;
};
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const vide = (tranche: number): Projet => faire(DEPART, { op: 'vider_motif', tranche });
const vue = (p: Projet, tranche: number, variation = 0): Vue => {
  const g = gammeDe(p);
  return la(voir(p, tranche, variation, cadrer(g, [], null)));
};
const ecrire = (p: Projet, v: Vue, pas: Vue['pas']): Projet => faire(p, versCela(v.tranche, v.pas, pas));
const places = (p: Projet, tranche: number, variation: number) =>
  posees(vue(p, tranche, variation)).map((x) => [x.l, x.c]);
/** Tous les pas d'une piste, hors de cette variation. */
const ailleurs = (p: Projet, tranche: number, variation: number): string => {
  const x = la(p.pistes[tranche]);
  const l = [x.pas, ...x.futs.map((f) => f.frappes)];
  return JSON.stringify([l.map((r) => r.filter((_, i) => Math.floor(i / 16) !== variation)), x.motif]);
};

describe('un trait du doigt', () => {
  it('pose de case en case, sans en sauter aucune, dans la variation qu’on voit', () => {
    for (const variation of [0, 1, 2, 3])
      for (const tranche of [MELODIE, KIT]) {
        const p = vide(tranche);
        const v = vue(p, tranche, variation);
        // D'un bond, d'un bord à l'autre.
        const t = suivre(v, commencer(v, 2.5, 0.5), 2.5, 15.9);
        const q = ecrire(p, v, t.pas);
        expect(t.efface).toBe(false);
        expect(places(q, tranche, variation)).toEqual(Array.from({ length: COLONNES }, (_, c) => [2, c]));
        expect(ailleurs(q, tranche, variation)).toBe(ailleurs(p, tranche, variation));
      }
  });
  it('sur un kit, reste sur le fût d’où il part ; sur une mélodie, suit le doigt', () => {
    const k = vue(vide(KIT), KIT);
    const kit = ecrire(vide(KIT), k, suivre(k, commencer(k, 3.5, 4.5), 7.5, 6.5).pas);
    expect(places(kit, KIT, 0)).toEqual([[3, 4], [3, 5], [3, 6]]); // prettier-ignore
    const m = vue(vide(MELODIE), MELODIE);
    const q = ecrire(vide(MELODIE), m, suivre(m, commencer(m, 0.5, 0.5), 4.5, 4.5).pas);
    expect(places(q, MELODIE, 0)).toEqual([[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]); // prettier-ignore
  });
  it('parti d’une note, efface tout le long, la queue d’une longue comprise ; revenir ne repose rien', () => {
    const p = vide(MELODIE);
    const v = vue(p, MELODIE);
    const plein = ecrire(p, v, suivre(v, commencer(v, 1.5, 0.5), 1.5, 15.5).pas);
    const w = vue(plein, MELODIE);
    const t = suivre(w, suivre(w, commencer(w, 1.5, 3.5), 5.5, 8.5), 1.5, 3.5);
    expect(t.efface).toBe(true);
    expect(places(ecrire(plein, w, t.pas), MELODIE, 0).map(([, c]) => c)).toEqual([0, 1, 2, 9, 10, 11, 12, 13, 14, 15]);
    const longue = faire(ecrire(p, v, commencer(v, 1.5, 2.5).pas), {
      op: 'regler',
      adresse: { tranche: MELODIE, rang: 2, id: 'pas.duree' },
      valeur: 6,
    });
    const x = vue(longue, MELODIE);
    expect(sous(x, 1.5, 7.5)?.c).toBe(2);
    expect(places(ecrire(longue, x, commencer(x, 1.5, 7.5).pas), MELODIE, 0)).toEqual([]);
    expect(sous(x, 1.5, 8.5)).toBeNull();
  });
  it('mène à cette hauteur la note qui était là, avec ce qu’elle portait', () => {
    const p = vide(MELODIE);
    const v = vue(p, MELODIE);
    const q = faire(ecrire(p, v, commencer(v, 1.5, 4.5).pas), {
      op: 'regler',
      adresse: { tranche: MELODIE, rang: 4, id: 'pas.chance' },
      valeur: 40,
    });
    const w = vue(q, MELODIE);
    const [note] = posees(vue(ecrire(q, w, commencer(w, 6.5, 4.5).pas), MELODIE));
    expect(note).toMatchObject({ l: 6, c: 4, chance: 40, note: noteDeLaLigne(w, 6) });
  });
  it('se prend et se voit hors de la gamme, entre deux lignes', () => {
    const p = vide(MELODIE);
    const v = vue(p, MELODIE);
    const g = gammeDe(p);
    const dehors = [60, 61, 62, 63].find((n) => !Number.isInteger(echelon(g, n))) ?? 61;
    const q = faire(ecrire(p, v, commencer(v, 1.5, 0.5).pas), {
      op: 'regler',
      adresse: { tranche: MELODIE, rang: 0, id: 'pas.note' },
      valeur: dehors - v.plus,
    });
    const w = la(voir(q, MELODIE, 0, cadrer(g, [dehors], null)));
    const [note] = posees(w);
    expect(la(note).l % 1).toBe(0.5);
    expect(commencer(w, la(note).l + 0.5, 0.5).efface).toBe(true);
  });
});

describe('les lignes qu’on voit', () => {
  const g = gammeDe(DEPART);
  it('montrent toutes les notes quand elles tiennent, et ne bougent pas pour rien', () => {
    const notes = [60, 67, 72];
    const haut = cadrer(g, notes, null);
    const vues = (h: number) => notes.every((n) => h - echelon(g, n) >= 0 && h - echelon(g, n) <= LIGNES - 1);
    expect(vues(haut)).toBe(true);
    expect(cadrer(g, notes, haut)).toBe(haut);
    // Celle qu'on regardait reste si elle les montre ; sinon le plus court chemin.
    for (const d of [-30, -3, 3, 30]) expect(vues(cadrer(g, notes, haut + d))).toBe(true);
  });
  it('restent dans le clavier', () => {
    for (const h of [-500, 500]) {
      const x = la(voir(DEPART, MELODIE, 0, cadrer(g, [], h)));
      const notes = Array.from({ length: LIGNES }, (_, l) => noteDeLaLigne(x, l));
      expect(new Set(notes).size).toBe(LIGNES);
    }
  });
});

describe('une idée', () => {
  it('ne touche que la variation qu’on regarde, écrite ou vide, pour chaque piste', () => {
    let faites = 0;
    for (const { tranche } of lesPistes(DEPART))
      for (const variation of [0, 1, 2, 3])
        for (let graine = 1; graine <= 25; graine++) {
          const x = uneIdee(DEPART, tranche, variation, graine);
          if (x === null) continue;
          const q = faire(DEPART, x.operation);
          expect(ailleurs(q, tranche, variation), `${tranche} ${variation} ${graine}`).toBe(
            ailleurs(DEPART, tranche, variation),
          );
          expect(ecrireProjet(q)).not.toEqual(ecrireProjet(DEPART));
          faites++;
        }
    expect(faites).toBeGreaterThan(350);
  });
  it('AGAIN en donne toujours une autre que celle qu’on entend, et que ce qui est écrit', () => {
    let redites = 0;
    for (const p of [DEPART, ...[0, 1, 2, MELODIE, KIT].map(vide)])
      for (const { tranche } of lesPistes(p))
        for (const variation of [0, 3]) {
          let [graine, deja]: [number, Operation | null] = [0, null];
          const joue = (o: Operation | null): string => JSON.stringify(faire(p, o).pistes[tranche]);
          for (let i = 0; i < 25; i++) {
            const depart = graine;
            const x: Operation = la(uneAutreIdee(p, tranche, variation, deja, () => ++graine)).operation;
            redites += graine - depart - 1;
            expect(joue(x), `${tranche} ${variation} ${i}`).not.toBe(joue(deja));
            deja = x;
          }
        }
    // Sans quoi l'essai ne dirait rien : des graines qui se suivent se redisent bien.
    expect(redites).toBeGreaterThan(0);
  });
  it('emplit une variation vide, et la même graine redit la même', () => {
    for (const tranche of [0, 1, 2, MELODIE, KIT]) {
      const p = vide(tranche);
      expect(estEcrite(p, tranche, 3)).toBe(false);
      const x = la(uneIdee(p, tranche, 3, 7));
      expect(uneIdee(p, tranche, 3, 7)).toEqual(x);
      expect(estEcrite(faire(p, x.operation), tranche, 3)).toBe(true);
    }
  });
});

describe('la suite d’accords', () => {
  it('a sept degrés, et chacun se pose avec la couleur de l’accord', () => {
    for (let mode = 0; mode < 7; mode++) {
      const p = faire(DEPART, { op: 'regler', adresse: auMorceau('morceau.mode'), valeur: mode });
      for (const [c] of COULEURS.entries()) {
        const degres = lesDegres(p, c);
        expect(degres.length).toBe(7);
        for (const [i, d] of degres.entries()) {
          const q = faire(p, poser(0, d.fondamentale, d.qualite));
          expect(degreDe(q, lAccord(q, 0))).toBe(i);
          expect(nomDe(d.fondamentale, d.qualite)).not.toBe('');
        }
      }
    }
  });
  it('mène à chacune des trente et une qualités', () => {
    expect(COULEURS.flat().sort((a, b) => a - b)).toEqual(reglage('accord.qualite').choix.map((_, i) => i));
    let p = DEPART;
    for (const [c, l] of COULEURS.entries()) {
      const vues = new Set<number>();
      for (let i = 0; i <= l.length; i++) {
        const q = enCouleur(p, lAccord(p, 0), c);
        expect(couleurDe(q)).toBe(c);
        vues.add(q);
        p = faire(p, poser(0, fondamentaleDe(lAccord(p, 0)), q));
      }
      expect(vues.size).toBe(l.length);
    }
  });
  it('propose trois degrés au plus, jamais celui qui est là', () => {
    for (let rang = 0; rang < nombreDAccords(DEPART); rang++) {
      const l = quiIraient(DEPART, rang);
      expect(l.length).toBeGreaterThan(0);
      expect(l.length).toBeLessThanOrEqual(3);
      expect(l).not.toContain(degreDe(DEPART, lAccord(DEPART, rang)));
    }
  });
  it('KEY emmène tout ce qui est écrit en notes, et revenir rend le morceau', () => {
    const t = valeurDe(DEPART, auMorceau('morceau.tonique'));
    for (let vers = 0; vers < 12; vers++) {
      const q = faire(DEPART, transposer(DEPART, vers));
      const de = (((vers - t) % 12) + 12) % 12;
      const f = (p: Projet) => fondamentaleDe(lAccord(p, 1));
      expect((f(q) - f(DEPART) + 12) % 12).toBe(de);
      expect(valeurDe(q, auMorceau('morceau.tonique'))).toBe(vers);
      const n = (p: Projet) => posees(vue(p, MELODIE)).map((x) => x.note);
      expect(n(q).every((x, i) => (((x - la(n(DEPART)[i])) % 12) + 12) % 12 === de)).toBe(true);
      expect(n(faire(q, transposer(q, t)))).toEqual(n(DEPART));
    }
  });
  it('SCALE garde à chaque note et à chaque accord son degré', () => {
    for (let mode = 0; mode < 7; mode++) {
      const q = faire(DEPART, changerDeGamme(DEPART, mode));
      const e = (p: Projet) => posees(vue(p, MELODIE)).map((x) => echelon(gammeDe(p), x.note));
      for (const [i, x] of e(DEPART).entries()) if (Number.isInteger(x)) expect(e(q)[i]).toBe(x);
      for (let rang = 0; rang < nombreDAccords(DEPART); rang++) {
        const a = lAccord(DEPART, rang);
        const d = degreDe(DEPART, a);
        const sien = lesDegres(DEPART, couleurDe(qualiteDe(a)))[d];
        if (sien?.qualite === qualiteDe(a)) expect(degreDe(q, lAccord(q, rang))).toBe(d);
      }
    }
  });
  it('montre huit accords, le choisi et ses voisins parmi eux', () => {
    for (let choisi = 0; choisi < 16; choisi++)
      for (const debut of [0, 4, 8]) {
        const d = premierVu(16, choisi, debut);
        for (const k of [choisi - 1, choisi, choisi + 1])
          if (k >= 0 && k < 16) expect(k >= d && k < d + 8, `${choisi} ${debut}`).toBe(true);
      }
    const l = largeurs([1, 16, 4], 220, 28.7);
    expect(l.reduce((s, x) => s + x, 0)).toBeCloseTo(220);
    expect(Math.min(...l)).toBeGreaterThan(28.7);
  });
});
