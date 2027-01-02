// Ce que la grille montre autour des notes (S804), sans écran : les accords sous la phrase, le bras en filigrane, ce que vaut la
// sélection, peindre les forces, le zoom, et où va chaque chose. Devant le vrai moteur : essais/app/compose-grille.test.ts.
import { describe, expect, it } from 'vitest';

import { forceA, peindre, touchees } from '../../src/interface/bureau/compo/forces';
import {
  cadrer,
  enUne,
  ligneDe,
  notes,
  oter,
  poser,
  versCela,
  voir,
  type Motif,
  type Vue,
} from '../../src/interface/bureau/compo/loi';
import {
  accordsSous,
  ceQueVaut,
  dOffice,
  filigrane,
  lignesDeLAccord,
  notesDesDegres,
} from '../../src/interface/bureau/compo/reperes/lois';
import { placeDeLaGrille, type Dessous } from '../../src/interface/bureau/compo/reperes/place';
import { entiere, glisser, grossir, lignesApres, enLignes, tenir } from '../../src/interface/bureau/compo/zoom.svelte';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { enPhrase } from '../../src/interface/ecrans/pas/phrase';
import { Historique, nomDeLaPiste, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise, projetFait, regle } from '../app/parcours';

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4] as const;
const demo = (...plus: Operation[]): Projet => projetFait(laDemoReprise(), plus);
const vue = (p: Projet, tranche: number, depart = 0): Vue => {
  const v = voir(p, tranche, depart);
  if (v === null) throw new Error('rien à voir');
  return v;
};
/** Une mélodie pleine : une note à chaque pas de « n ». */
function pleine(n: number): { p: Projet; v: Vue } {
  const p = demo({ op: 'vider_motif', tranche: MELODIE }, regle(MELODIE, 'motif.longueur', n));
  let v = vue(p, MELODIE);
  for (let k = 0; k < n; k++) v = { ...v, motif: poser(v, k, 60 + (k % 12), 80) };
  return { p, v };
}

describe('les accords sous la phrase', () => {
  it('chacun à la place où la partition le joue, tour après tour, à toute division', () => {
    for (const division of [1, 2, 3])
      for (const n of [16, 32, 128]) {
        const p = demo(regle(MELODIE, 'motif.longueur', n), regle(MELODIE, 'motif.division', division));
        const piste = p.pistes[MELODIE];
        if (piste === undefined) throw new Error('pas de mélodie');
        const part = new Partition(p.morceau, piste, MELODIE);
        const v = vue(p, MELODIE);
        for (const tour of [0, n, 3 * n]) {
          const l = accordsSous(p, v, tour);
          expect([l[0]?.k, l.at(-1)?.fin]).toEqual([0, n]);
          for (let k = 0; k < n; k++) {
            const la = l.find((a) => k >= a.k && k < a.fin);
            const sien = part.accordA((tour + k) * part.d);
            expect([la?.nom, [...(la?.classes ?? [])].sort()]).toEqual([sien.nom, [...new Set(sien.notes.map((x) => x % 12))].sort()]); // prettier-ignore
          }
        }
      }
  });
  it('ses lignes sont celles de ses notes ; hors de la gamme, entre deux', () => {
    const p = demo(regle(MELODIE, 'motif.longueur', 128));
    const v = vue(p, MELODIE);
    const [haut, nb] = [cadrer(v.gamme, [60], null, 16), 16];
    let entre = 0;
    for (const a of accordsSous(p, v, 0)) {
      const ys = lignesDeLAccord(v, haut, nb, a.classes);
      const attendues = Array.from({ length: 128 }, (_, n) => n).filter((n) => a.classes.has(n % 12)).map((n) => ligneDe(v, haut, n)).filter((y) => y >= -0.5 && y <= nb - 0.5); // prettier-ignore
      expect([...ys].sort()).toEqual(attendues.sort());
      entre += ys.filter((y) => !Number.isInteger(y)).length;
    }
    // Bm7 et D, en si majeur : leur ré n'est pas de la gamme.
    expect(entre).toBeGreaterThan(0);
  });
  it('une basse par degrés dit la note qu’on entend', () => {
    const p = demo();
    const v = vue(p, BASSE);
    const piste = p.pistes[BASSE];
    if (piste === undefined) throw new Error('pas de basse');
    const part = new Partition(p.morceau, enPhrase(piste, v.depart), BASSE);
    expect(v.sorte).toBe('degre');
    const n = notesDesDegres(p, v, v.lus);
    for (let k = 0; k < v.lus; k++) expect(n(k)).toBe(part.notes(v.lus + k).notes[0]);
  });
});

describe('un autre bras en filigrane', () => {
  it('d’office, la batterie sous une basse, les accords sous une mélodie ; sans elle, l’autre', () => {
    const p = demo();
    expect([BASSE, MELODIE, ACCORDS, ARPEGE].map((t) => dOffice(p, t))).toEqual([BATTERIE, ACCORDS, BATTERIE, BATTERIE]); // prettier-ignore
    const sans = demo({ op: 'retirer_piste', tranche: ACCORDS });
    expect(nomDeLaPiste(sans, dOffice(sans, MELODIE) ?? -1)).toBe(nomDeLaPiste(p, BATTERIE));
    expect(dOffice(demo({ op: 'retirer_piste', tranche: BATTERIE }), BASSE)).toBe(ACCORDS);
  });
  it('chaque coup de la batterie, là où il tombe dans notre phrase, même à une autre division', () => {
    for (const division of [1, 2, 3]) {
      const p = demo(regle(MELODIE, 'motif.division', division));
      const v = vue(p, MELODIE);
      const [moi, kit] = [p.pistes[MELODIE], p.pistes[BATTERIE]];
      if (moi === undefined || kit === undefined) throw new Error('il manque un bras');
      const d = new Partition(p.morceau, moi, MELODIE).d;
      const part = new Partition(p.morceau, kit, BATTERIE);
      const { coups, traces } = filigrane(p, v, v.lus, BATTERIE, 0);
      let attendus = 0;
      for (let k = 0; k * part.d < 2 * v.lus * d; k++)
        if (k * part.d >= v.lus * d) attendus += part.notes(k).notes.length;
      expect(coups).toBe(true);
      expect(attendus).toBeGreaterThan(0);
      expect(traces).toHaveLength(attendus);
      for (const t of traces) {
        const sien = ((v.lus + t.k) * d) / part.d;
        expect(Math.abs(sien - Math.round(sien))).toBeLessThan(1e-9);
        expect(part.notes(Math.round(sien)).notes.length).toBeGreaterThan(0);
      }
    }
  });
  it('des accords tiennent leur durée, et rien ne sort de la phrase', () => {
    const p = demo();
    const v = vue(p, MELODIE);
    const { coups, traces } = filigrane(p, v, 0, ACCORDS, 0);
    expect(coups).toBe(false);
    expect(traces.length).toBeGreaterThan(2);
    for (const t of traces) {
      expect(t.k).toBeGreaterThanOrEqual(0);
      expect(t.k + t.long).toBeLessThanOrEqual(v.lus + 1e-9);
      expect(t.y >= 0 && t.y <= 1).toBe(true);
    }
  });
});

describe('ce que vaut la sélection', () => {
  it('combien, de quelle note à quelle note, de quelle force à quelle force', () => {
    let { v } = pleine(16);
    v = { ...v, motif: poser({ ...v, motif: poser(v, 3, 61, 60) }, 5, 66, 100) };
    const l = notes(v).filter((x) => [3, 4, 5].includes(x.k));
    expect(ceQueVaut('note', l)).toBe('3 NOTES · C#3 TO F#3 · VEL 60-100');
    expect(ceQueVaut('note', l.slice(0, 1))).toBe('1 NOTE · C#3 · VEL 60');
    expect(ceQueVaut('accord', l)).toBe('3 STEPS · VEL 60-100');
    expect(ceQueVaut('note', [])).toBe('');
    const [une] = l;
    if (une === undefined) throw new Error('rien');
    expect(ceQueVaut('degre', [{ ...une, hauteur: 4 }, { ...une, hauteur: 5 }])).toBe('2 NOTES · LOW 5 TO OCTAVE · VEL 60'); // prettier-ignore
  });
});

describe('peindre les forces', () => {
  it('un trait d’un bout à l’autre touche les cent vingt-huit, en pente, et rien d’autre ne change', () => {
    const { p, v } = pleine(128);
    const la = touchees(notes(v), { k: 0, force: 1 }, { k: 127.9, force: 127 });
    expect(la.size).toBe(128);
    const apres = { ...v, motif: peindre(v, la) };
    const l = notes(apres);
    for (const [i, x] of l.entries()) if (i > 0) expect(x.velocite).toBeGreaterThanOrEqual(l[i - 1]?.velocite ?? 0);
    expect(l.map((x) => [x.k, x.hauteur, x.duree])).toEqual(notes(v).map((x) => [x.k, x.hauteur, x.duree]));
    // Une seule opération : un seul « défaire ».
    const h = new Historique(p);
    const ecrire = (a: Motif, b: Motif): void => {
      const o = enUne('pas', versCela(v, a, b));
      if (o === null) throw new Error('rien à écrire');
      h.faire(o);
    };
    ecrire(vue(p, MELODIE).motif, v.motif);
    const avant = structuredClone(h.projet.pistes[MELODIE]?.pas);
    ecrire(v.motif, apres.motif);
    expect(h.projet.pistes[MELODIE]?.pas).not.toEqual(avant);
    h.annuler();
    expect(h.projet.pistes[MELODIE]?.pas).toEqual(avant);
  });
  it('vers la gauche comme vers la droite ; posé au milieu d’une longue, il la prend ; dans le vide, rien', () => {
    const { v } = pleine(16);
    const l = notes(v);
    const [a, b] = [{ k: 2.5, force: 20 }, { k: 9.5, force: 90 }]; // prettier-ignore
    expect(touchees(l, a, b)).toEqual(touchees(l, b, a));
    expect([...touchees(l, a, b).keys()]).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    const seule = notes({ ...v, motif: oter(v, l.map((x) => x.c).filter((c) => c !== 4)) }).map((x) => ({ ...x, duree: 4 })); // prettier-ignore
    expect([...touchees(seule, { k: 6.2, force: 50 }, { k: 6.4, force: 51 })]).toEqual([[4, 51]]);
    expect(touchees(seule, { k: 9, force: 50 }, { k: 12, force: 50 }).size).toBe(0);
    expect([forceA(-1), forceA(0.5), forceA(2)]).toEqual([1, 64, 127]);
  });
});

describe('le zoom', () => {
  it('le pas sous la souris y reste ; jamais hors de la phrase, jamais moins de huit pas', () => {
    let f = entiere(128);
    for (let i = 0; i < 6; i++) {
      const avant = f.de + 0.3 * f.large;
      f = grossir(f, 128, 1, 0.3);
      expect(f.de + 0.3 * f.large).toBeCloseTo(avant, 9);
    }
    expect(grossir(f, 128, 99, 0.3).large).toBe(8);
    expect(grossir(f, 128, -99, 0.3)).toEqual(entiere(128));
    expect(glisser(f, 128, 999).de).toBeCloseTo(128 - f.large, 9);
    expect(glisser(f, 128, -999).de).toBe(0);
    expect(tenir({ de: 5, large: 40 }, 16)).toEqual(entiere(16));
  });
  it('en hauteur : au moins une ligne par cran, entre cinq et ce qui se lit', () => {
    expect(lignesApres(9, 1, 170)).toBe(8);
    expect(lignesApres(9, -1, 170)).toBe(10);
    expect([enLignes(1, 170), enLignes(99, 170), enLignes(99, 900), enLignes(9, 20)]).toEqual([5, 26, 36, 5]);
  });
});

describe('où va chaque chose', () => {
  it('rien ne se recouvre, tout tient dans la boîte, à toute hauteur ; le filigrane cède le premier', () => {
    for (let h = 110; h < 420; h += 7)
      for (const voulu of [null, 'filigrane', 'forces'] as Dessous[]) {
        const b = { x: 20, y: 30, l: 424, h };
        const P = placeDeLaGrille(b, voulu);
        const l = [P.etat, P.noms, P.notes, P.dessous, P.cote].filter((x) => x !== null);
        for (const [i, q] of l.entries()) {
          expect(q.x >= b.x && q.y >= b.y && q.x + q.l <= b.x + b.l + 1e-9 && q.y + q.h <= b.y + b.h + 1e-9).toBe(true);
          for (const r of l.slice(i + 1))
            expect(q.x + q.l <= r.x || r.x + r.l <= q.x || q.y + q.h <= r.y || r.y + r.h <= q.y).toBe(true);
        }
        expect(P.notes.h).toBeGreaterThanOrEqual(h < 120 ? 65 : 74);
        if (voulu === 'forces') expect(P.dessous).not.toBeNull();
        if (voulu === 'filigrane') expect(P.dessous === null).toBe(h < 136);
      }
  });
});
