// Ce qu'un réglage dit autour de son nombre (S807), sans écran : les unités de tout le registre, les bornes, le repos, ce
// qu'il vaut en musique, la course et le point de ce qui le fait bouger.
import { describe, expect, it } from 'vitest';

import { deNorme, reglage, REGLAGES, versNorme, type IdReglage, type Reglage } from '../../src/gen/registre';
import { dire, montrer, regler } from '../../src/interface/bras/sound/montre';
import { bougeToutSeul, courseDe } from '../../src/interface/bureau/panneaux/reglage/course';
import type { Groupe } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { demiTons, divisionDe, enDeux, noteOuDivision, valeurMontree } from '../../src/interface/bureau/panneaux/reglage/valeur'; // prettier-ignore
import { ecartMene, valeursVives } from '../../src/interface/bureau/panneaux/reglage/vivant';
import { lesHuitDuFut, lesHuitDuSon } from '../../src/interface/bureau/panneaux/son/huit';
import { casesDeLEffet, EFFETS } from '../../src/interface/bras/sound/chaine';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { commeLesAccords } from '../../src/interface/bureau/dessin';
import { lireSaisie } from '../../src/interface/composants/saisie';
import { doser, mener } from '../../src/interface/ecrans/modulation/lois';
import type { Modulations } from '../../src/interface/etat/regards.svelte';
import { note, suivre } from '../../src/interface/pupitre/morceau';
import type { Direct } from '../../src/interface/pupitre/pages';
import { largeurMot, largeurNombre } from '../../src/interface/bras/traits';
import {
  appliquer,
  avecLesMacrosDOffice,
  importerProjet,
  nomDeLaPiste,
  valeurDe,
  type Fil,
  type Projet,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const DEPART = avecLesMacrosDOffice(importerProjet(DEMO, DEMO_SDS));
const [ACCORDS, BASSE, KIT] = [0, 1, 4];
const un = (id: IdReglage, tranche = BASSE): Groupe => ({ lire: (p) => [montrer(p, { tranche, rang: 0, id })] });
const dite = (g: Groupe, k = 0, p = DEPART): NonNullable<ReturnType<typeof valeurMontree>> => {
  const m = g.lire(p)[k];
  const v = m ? valeurMontree(g, m) : null;
  if (v === null) throw new Error('rien à dire');
  return v;
};

/** Entre deux voyelles, l'unité du registre est celle du dosage, pas de ce qu'on lit ; une molette d'un son n'en a pas. */
const ATTENDUE = (r: Reglage): boolean => r.unite !== '' && r.ecriture !== 'etapes' && r.id !== 'macro.valeur';
describe('l’unité', () => {
  it('est juste pour les 639 réglages du registre, ou ils n’en ont pas', () => {
    expect(REGLAGES.length).toBe(639);
    const faux: string[] = [];
    let avec = 0;
    for (const r of REGLAGES) {
      let sienne = false;
      for (let i = 0; i <= 40; i++) {
        const brute = deNorme(r, i / 40);
        const v = r.genre === 'continu' ? brute : Math.round(brute);
        const [nombre, unite] = enDeux(r, v);
        if (unite === '') {
          // Un nombre du registre qui a une unité la dit toujours ; un mot (OFF, L20, A-O), jamais.
          if (ATTENDUE(r) && /^[+-]?[\d.]+$/.test(nombre)) faux.push(`${r.id} : ${nombre} sans ${r.unite}`); // prettier-ignore
          continue;
        }
        sienne = true;
        // Relu avec son unité, le nombre est celui qu'il montre : 1.3 KHZ vaut 1300, et non 1.3.
        const enToutes = unite === 'DEG' ? '°' : unite === 'CT' ? 'c' : unite === 'OCT' ? 'oct.' : unite.toLowerCase();
        const relu = lireSaisie(r, `${nombre} ${enToutes}`, v);
        if (relu === null || dire(r, relu) !== dire(r, v)) faux.push(`${r.id} : ${nombre} ${unite} se relit ${relu}, pas ${v}`); // prettier-ignore
      }
      if (sienne) avec++;
      if (sienne && r.unite === '') faux.push(`${r.id} : une unité de trop`);
    }
    expect(faux).toEqual([]);
    expect(avec).toBe(REGLAGES.filter(ATTENDUE).length);
  });
  it('tient à côté de son nombre, et les bornes sous lui, à la largeur d’une case', () => {
    const faux: string[] = [];
    for (const r of REGLAGES) {
      if (r.genre === 'choix' || r.genre === 'bascule') continue;
      // Les rangs de cinq ne montrent que le son d'un bras.
      for (const l of r.portee === 'scene' || r.portee === 'morceau' ? [62] : [62, 49.6]) {
        const [bas, haut] = [dire(r, r.min), dire(r, r.max)].map((s) => largeurMot(s, 1)) as [number, number];
        if (bas + haut + 5 > l - 10) faux.push(`${r.id} : bornes trop larges (${l})`);
      }
      for (let i = 0; i <= 40; i++) {
        const [s, u] = enDeux(r, deNorme(r, i / 40));
        // Plus petit que la moitié de la taille d'un nombre seul, il ne se lirait plus.
        if (u !== '' && (62 - 8 - 3 - largeurMot(u, [1.5, 1.25].find((z) => largeurMot(u, z) <= 15.5) ?? 1)) / largeurNombre(s) < 0.5) faux.push(`${r.id} : ${s} ${u}`); // prettier-ignore
      }
    }
    expect([...new Set(faux)]).toEqual([]);
  });
  it('reste la même pendant qu’on tourne un effet, et dit la vérité, à l’arrondi de son dessin', () => {
    const FOIS: Readonly<Record<string, number>> = { S: 1000, KHZ: 1000 };
    const [faux, sans]: [string[], Set<string>] = [[], new Set()];
    for (const e of EFFETS) {
      const pose = appliquer(DEPART, {
        op: 'poser_effet',
        tranche: BASSE,
        emplacement: 0,
        effet: neuf(BASSE, e),
      }).projet;
      const g: Groupe = { lire: (p) => casesDeLEffet(p, BASSE, 0) };
      for (const m0 of g.lire(pose)) {
        if (m0 === null || m0.choix !== null || m0.vain) continue;
        const r = reglage(m0.adresse.id);
        const vues = new Set<boolean>();
        for (let i = 0; i <= 40; i++) {
          const o = m0.ecrire(i / 40);
          const p = o === null ? pose : appliquer(pose, o).projet;
          const m = g.lire(p).find((x) => x?.id === m0.id);
          const v = m ? valeurMontree(g, m) : null;
          if (!m || v === null || !/^[+-]?[\d.]+$/.test(v.nombre)) continue;
          vues.add(v.unite !== '');
          if (v.unite === '') continue;
          const [lu, vrai] = [Number(v.nombre) * (FOIS[v.unite] ?? 1), valeurDe(p, m.adresse)];
          const pres = 0.501 * 10 ** -(v.nombre.split('.')[1]?.length ?? 0) * (FOIS[v.unite] ?? 1);
          if (Math.abs(lu - vrai) > pres) faux.push(`${r.id} : ${v.nombre} ${v.unite} pour ${vrai}`);
        }
        if (vues.size > 1) faux.push(`${r.id} : son unité vient et part`);
        if (r.unite !== '' && vues.has(false)) sans.add(r.id);
      }
    }
    expect(faux).toEqual([]);
    // Ceux-là, leur dessin les compte de 0 à 100, ou d'un côté à l'autre : ni des millisecondes, ni une part.
    expect([...sans].sort()).toEqual(['chorus.profondeur', 'flanger.profondeur', 'rotatif.equilibre']);
  });
  it('ne se dit pas d’une molette qui compte autrement, sauf TUNE, en demi-tons', () => {
    const son = lesHuitDuSon(BASSE);
    expect(
      son
        .lire(DEPART)
        .map((m) => m && !m.vain && valeurMontree(son, m)?.unite)
        .filter(Boolean),
    ).toEqual([]);
    const fut = lesHuitDuFut(KIT, 1);
    expect(fut.lire(DEPART).map((m) => (m && !m.vain ? valeurMontree(fut, m)?.unite : ''))[0]).toBe('ST');
    expect(
      fut
        .lire(DEPART)
        .slice(1)
        .map((m) => (m && !m.vain ? valeurMontree(fut, m)?.unite : ''))
        .join(''),
    ).toBe('');
  });
});

describe('ce qu’il vaut en musique', () => {
  it('une fréquence, sa note ; trop lente, la division de son tour', () => {
    expect(noteOuDivision(98, 120)?.dits).toEqual(['G1']);
    expect(noteOuDivision(440, 120)?.dits).toEqual(['A3']);
    expect(noteOuDivision(2, 120)).toEqual({ dits: ['1/4'], presque: false });
    expect(noteOuDivision(18_000, 120)).toBe(null);
  });
  it('un temps, sa division au tempo du morceau ; loin de toutes, rien', () => {
    expect(divisionDe(500, 120)).toEqual({ dits: ['1/4'], presque: false });
    expect(divisionDe(56, 124)).toEqual({ dits: ['1/32'], presque: true });
    expect(divisionDe(333.33, 120)).toEqual({ dits: ['1/4 T'], presque: false });
    expect(divisionDe(3, 120)).toBe(null);
  });
  it('des demi-tons, leur intervalle', () => {
    expect(demiTons(7)?.dits).toEqual(['A FIFTH UP', 'A FIFTH', 'FIFTH', '5TH']);
    expect(demiTons(-12)?.dits[0]).toBe('AN OCTAVE DOWN');
    expect(demiTons(19)?.dits[0]).toBe('AN OCTAVE AND A FIFTH UP');
    expect(demiTons(0)).toBe(null);
  });
  it('se dit sous le réglage, d’après sa valeur et le tempo', () => {
    const g = un('filtre1.coupure');
    const p = appliquer(DEPART, regler({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' }, 440)).projet;
    expect(dite(g, 0, p)).toMatchObject({ nombre: '440', unite: 'HZ', musique: { dits: ['A3'] } });
    const r = reglage('filtre1.coupure');
    expect(dite(g, 0, p).bornes).toEqual([dire(r, r.min), dire(r, r.max)]);
    expect(dite(g, 0, p).repos).toBeCloseTo(versNorme(r, r.defaut), 9);
  });
  it('une macro se repose là où un double clic la met', () => {
    const g = lesHuitDuSon(BASSE);
    for (const [k, m] of g.lire(DEPART).entries()) {
      if (m === null || m.vain) continue;
      const o = g.remettre?.(DEPART, m) ?? null;
      const la = o === null ? m : g.lire(appliquer(DEPART, o).projet)[k];
      expect(dite(g, k).repos).toBeCloseTo(la?.place ?? NaN, 9);
    }
  });
});

const fil = (source: string, quantite: number, sens = 1, cible = 'filtre1.coupure'): Fil => ({ source, cible, reglages: { 'fil.quantite': quantite, 'fil.sens': sens } }); // prettier-ignore
/** La basse de la démo, menée par ces fils et aucun autre. */
function avecCesFils(...fils: readonly Fil[]): Projet {
  let p = DEPART;
  const siens = p.pistes[BASSE]?.son.fils ?? [];
  siens.forEach((_, rang) => (p = appliquer(p, { op: 'poser_fil', tranche: BASSE, rang, fil: fils[rang] ?? null }).projet)); // prettier-ignore
  return p;
}
const disent = (...valeurs: number[]): Modulations => ({ phases: valeurs.map(() => 0.5), valeurs, suiveur: 0 });
const COUPURE = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;

describe('la course de ce qu’un LFO mène', () => {
  const r = reglage('filtre1.coupure');
  const p = avecCesFils(fil('lfo1', 20));
  it('le point est à moins d’un centième de là où la loi du moteur met le réglage, et toujours dans la course', () => {
    const base = p.pistes[BASSE]?.son.reglages['filtre1.coupure'];
    const v0 = typeof base === 'number' ? base : r.defaut;
    for (let i = -20; i <= 20; i++) {
      const la = courseDe(p, COUPURE, disent(i / 20));
      const dose = doser({ quantite: 20, courbe: 0, sens: 1, decalage: 0 }, 'lfo1', i / 20);
      const attendu = versNorme(r, mener(r, v0, [{ dose, minimum: 0, maximum: 100 }]));
      expect(Math.abs((la?.ici ?? NaN) - attendu)).toBeLessThan(0.01);
      expect(la?.ici).toBeGreaterThanOrEqual((la?.de ?? NaN) - 1e-9);
      expect(la?.ici).toBeLessThanOrEqual((la?.a ?? NaN) + 1e-9);
    }
  });
  it('sans ce que dit le moteur, la course reste, sans point', () => {
    expect(courseDe(p, COUPURE, null)).toMatchObject({ ici: null });
    expect(courseDe(avecCesFils(), COUPURE, disent(1))).toBe(null);
    expect([bougeToutSeul(p, BASSE), bougeToutSeul(avecCesFils(), BASSE)]).toEqual([true, false]);
  });
  it('une macro ne fait rien bouger : elle déplace la course', () => {
    expect(courseDe(avecCesFils(fil('macro1', 30, 0)), COUPURE, disent(1))).toBe(null);
    const deux = avecCesFils(fil('lfo1', 10), fil('macro1', 30, 0));
    const pleine = appliquer(deux, regler({ tranche: BASSE, rang: 0, id: 'macro.valeur' }, 100)).projet;
    const vide = appliquer(deux, regler({ tranche: BASSE, rang: 0, id: 'macro.valeur' }, 0)).projet;
    expect(courseDe(pleine, COUPURE, null)?.fixe).toBeGreaterThan(courseDe(vide, COUPURE, null)?.fixe ?? NaN);
  });
  it('une enveloppe a sa course, et pas de point : le moteur ne dit pas où elle en est', () => {
    const la = courseDe(avecCesFils(fil('env_mod', 30, 0)), COUPURE, disent(1));
    expect(la?.ici).toBe(null);
    expect(la?.a).toBeGreaterThan(la?.de ?? NaN);
  });
});

describe('le grand dessin', () => {
  const p = avecCesFils(fil('lfo1', 20), fil('macro1', 30, 0));
  const macros = lesHuitDuSon(BASSE).lire(p);
  const direct = (niveau: number): Direct => ({ niveaux: [niveau, niveau, 0, 0, 0, 0, niveau] }) as unknown as Direct;
  it('l’iris s’ouvre avec le filtre qu’un LFO ouvre, par CUTOFF comme par le filtre', () => {
    const ouvert = (v: number): number => valeursVives('iris', [50, 0, 0, 0], macros, BASSE, p, direct(1), disent(v))?.[0] ?? NaN; // prettier-ignore
    expect(ouvert(1)).toBeGreaterThan(50);
    expect(ouvert(-1)).toBeLessThan(50);
    expect(ouvert(0)).toBeCloseTo(50, 6);
    expect(ecartMene(p, COUPURE, disent(1))).toBeCloseTo((ouvert(1) - 50) / 100, 6);
  });
  it('la nef s’étire avec la queue de la réverbe, sans dépasser son réglage', () => {
    const declin = (n: number): number =>
      valeursVives('cathedrale', [2, 50, 6, 30], [], 6, p, direct(n), null)?.[2] ?? NaN;
    expect(declin(0)).toBeLessThan(declin(0.5));
    expect(declin(1)).toBeCloseTo(6, 9);
  });
  it('les wagons des montagnes suivent le bras qu’ils montrent, pas celui des accords', () => {
    const dernier = (t: number): number => DEPART.pistes[t]?.pas.length ?? 0;
    expect(dernier(ACCORDS)).toBeGreaterThan(0);
    const notes: Record<number, number> = {};
    suivre({ projet: DEPART, pas: 9.5, joue: true, entendues: DEPART.pistes.map(() => true), futs: [], niveaux: [], scene: 0 } as unknown as Parameters<typeof suivre>[0], 0); // prettier-ignore
    for (const t of [ACCORDS, BASSE]) commeLesAccords(t, () => (notes[t] = note('CHORDS', 0).n));
    expect(notes[BASSE]).toBe(note(nomDeLaPiste(DEPART, BASSE).toUpperCase(), 0).n);
    expect(notes[ACCORDS]).toBe(note('CHORDS', 0).n);
    expect(notes[BASSE]).not.toBe(notes[ACCORDS]);
  });
});
