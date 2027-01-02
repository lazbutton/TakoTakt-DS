// Les lois de la carte (S820), sans écran : ses colonnes, ce que montre une case, où l'on coupe, où tombe ce qu'on range.
// Les gestes devant le vrai moteur : essais/app/compose-carte.test.ts.
import { describe, expect, it } from 'vitest';

import {
  appliquer,
  auMorceau,
  caseDuBras,
  faireRepartir,
  faireTaire,
  Historique,
  lesSections,
  longueurDuMotif,
  pasEcrit,
  tourDe,
  valeurDe,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import {
  APRES,
  colonnesDeLaCarte,
  coupA,
  couperLa,
  couperLaSection,
  coupsDuMotif,
  dupliquerVers,
  entreLesquelles,
  mesuresTirees,
  parDeux,
  rangApres,
  suivreLeRang,
  vueDeLaCarte,
} from '../../src/interface/bureau/compose/carte/loi';
import { morceauDesSections } from '../app/morceau-des-sections';

const mesures = (p: Projet): number[] => lesSections(p).map((s) => s.mesures);
const noms = (p: Projet): string[] => lesSections(p).map((s) => s.nom);

describe('les colonnes', () => {
  it('se suivent, chacune large comme elle dure, et laissent au bout de quoi ajouter', () => {
    const l = 350;
    for (let n = 1; n <= 16; n++) {
      const m = mesures(morceauDesSections(n));
      const cols = colonnesDeLaCarte(m, l);
      let x = 0;
      for (const c of cols) {
        expect(c.x).toBeCloseTo(x, 9);
        expect(c.l).toBeGreaterThan(l / 16 - 0.2);
        expect(c.w).toBeGreaterThan(c.l * 0.8);
        x += c.l;
      }
      const reste = l - x;
      expect(reste, `${n} sections`).toBeGreaterThanOrEqual(-1e-9);
      // Le « + » tient encore à quinze ; à seize, il n'y a plus rien à ajouter.
      if (n < 16) expect(reste, `${n} sections`).toBeGreaterThanOrEqual(19.9);
      if (n <= 12) expect(reste, `${n} sections`).toBeGreaterThanOrEqual(APRES);
      // KEEP et BACK y sont toujours.
      const propose = colonnesDeLaCarte(m, l, true).at(-1);
      expect(l - (propose?.x ?? 0) - (propose?.l ?? 0)).toBeGreaterThanOrEqual(APRES - 1e-6);
    }
    const [a, b] = colonnesDeLaCarte([8, 16, 24], l);
    expect((b?.l ?? 0) / (a?.l ?? 1)).toBeCloseTo(2, 6);
  });
});

describe('ce que montre une case', () => {
  it('un coup par seizième de la phrase où une note joue, et aucun autre', () => {
    const p = morceauDesSections(6, 8);
    let vus = 0;
    for (const t of p.places) {
      const piste = p.pistes[t];
      if (piste === undefined || piste.futs.length > 0) continue;
      for (let depart = 0; depart < 8; depart++) {
        const n = longueurDuMotif(piste);
        const m = coupsDuMotif(piste, depart);
        // Le témoin : les pas écrits, lus un à un.
        const joue = new Set<number>();
        for (let k = 0; k < n; k++)
          if (piste.pas[pasEcrit(depart, k, tourDe(piste))]?.reglages['pas.actif'] === 1) joue.add(Math.floor((k * 16) / n)); // prettier-ignore
        expect([...Array(16).keys()].filter((i) => (m & (1 << i)) !== 0)).toEqual([...joue].sort((a, b) => a - b));
        vus += joue.size;
      }
    }
    expect(vus).toBeGreaterThan(20);
    expect(parDeux(0b1000_0000_0000_0011)).toBe(0b1000_0001);
  });
  it('les fûts que la section coupe ne se montrent pas ; un bras qui s’y tait ne montre rien', () => {
    let p = morceauDesSections(4);
    const avant = vueDeLaCarte(p).lignes[4]?.cases[1]?.coups ?? 0;
    expect(avant).not.toBe(0);
    // Il ne reste que la caisse claire, puis plus rien.
    for (let f = 1; f <= 8; f++)
      if (f !== 2)
        p = appliquer(p, { op: 'regler', adresse: auMorceau(`scene.fut${f}` as 'scene.fut1', 1), valeur: 0 }).projet;
    const apres = vueDeLaCarte(p).lignes[4]?.cases[1]?.coups ?? 0;
    expect(apres & ~avant).toBe(0);
    expect(apres).not.toBe(avant);
    const o = faireTaire(p, 1, 1);
    if (o !== null) p = appliquer(p, o).projet;
    expect(vueDeLaCarte(p).lignes[1]?.cases[1]).toEqual({ depart: -1, coups: 0, suite: false });
  });
  it('le trait continue quand la section d’à gauche joue le même motif, et seulement alors', () => {
    const p = morceauDesSections(12, 8);
    for (const { tranche, cases } of vueDeLaCarte(p).lignes)
      for (const [s, c] of cases.entries()) {
        const [ici, gauche] = [caseDuBras(p, s, tranche), caseDuBras(p, s - 1, tranche)];
        expect(c.depart >= 0).toBe(ici?.joue);
        expect(c.suite).toBe(ici?.joue === true && gauche?.joue === true && gauche.depart === ici.depart);
      }
  });
  it('un fader, une molette, une force ne la changent pas', () => {
    const p = morceauDesSections(8);
    const avant = JSON.stringify(vueDeLaCarte(p));
    for (const [id, valeur] of [['tranche.volume', -12], ['filtre1.coupure', 400]] as const) // prettier-ignore
      expect(JSON.stringify(vueDeLaCarte(appliquer(p, { op: 'regler', adresse: { tranche: 1, rang: 0, id }, valeur }).projet))).toBe(avant); // prettier-ignore
  });
  it('dit où en est la phrase', () => {
    expect([0, 1.9, 2, 31.9, 32, 33].map((x) => coupA(x, 32))).toEqual([0, 0, 1, 15, 0, 0]);
    expect(coupA(17, 16)).toBe(1);
  });
});

describe('les gestes', () => {
  it('on coupe sur une mesure, jamais au bord ; trop serrée, de quatre en quatre', () => {
    expect(couperLa(1, 0.5, 20)).toBeNull();
    expect([0, 0.3, 0.5, 1].map((u) => couperLa(8, u, 7))).toEqual([1, 2, 4, 7]);
    expect([0, 0.3, 0.5, 1].map((u) => couperLa(16, u, 2))).toEqual([4, 4, 8, 15]);
    expect(couperLa(2, 0.9, 1)).toBe(1);
  });
  it('tirer le bord compte les mesures', () => {
    expect([0, 7, 14, -700, 9000].map((dx) => mesuresTirees(8, dx, 7))).toEqual([8, 9, 10, 1, 64]);
    expect(mesuresTirees(8, 5, 1)).toBe(9);
  });
  it('ranger suit la section qu’on montre, où qu’elle aille', () => {
    const cols = colonnesDeLaCarte([8, 8, 8, 8], 350);
    for (let de = 0; de < 4; de++)
      for (let x = -20; x < 340; x += 7) {
        const vers = rangApres(de, entreLesquelles(cols, x));
        const l = [0, 1, 2, 3].toSpliced(de, 1).toSpliced(vers, 0, de);
        for (let s = 0; s < 4; s++) expect(l[suivreLeRang(s, de, vers)]).toBe(s);
      }
    // Lâchée sur elle-même, elle ne bouge pas.
    expect(cols.map((c, k) => rangApres(k, entreLesquelles(cols, c.x + 10)))).toEqual([0, 1, 2, 3]);
    expect(cols.map((c, k) => rangApres(k, entreLesquelles(cols, c.x + c.w - 2)))).toEqual([0, 1, 2, 3]);
  });
  it('couper garde la durée et ce qui joue ; dupliquer va où l’on veut ; tout se défait en une fois', () => {
    const p = morceauDesSections(5);
    const o = couperLaSection(p, 1, 6)?.operation ?? null;
    expect(o).not.toBeNull();
    if (o === null) return;
    const q = appliquer(p, o).projet;
    expect(mesures(q)).toEqual([8, 6, 10, 8, 16, 4]);
    expect(noms(q)[2]).toBe('VERSE 2');
    for (const t of p.places) expect(caseDuBras(q, 2, t)).toEqual(caseDuBras(p, 1, t));
    const d = dupliquerVers(p, 0, 3)?.operation ?? null;
    expect(d).not.toBeNull();
    if (d === null) return;
    expect(noms(appliquer(p, d).projet)).toEqual(['INTRO', 'VERSE', 'BREAK', 'INTRO 2', 'DROP', 'BUILD']);
    for (const x of [o, d]) {
      const h = new Historique(p);
      h.faire(x);
      h.annuler();
      expect(h.projet).toEqual(p);
    }
    // Les sections repartent de leur premier pas si rien n'en change ; un morceau où l'une commence au milieu d'un motif, non.
    const repart = (x: Projet): number => valeurDe(x, auMorceau('morceau.repart'));
    // À la sixième mesure, on coupe au milieu des accords : compter depuis là les ferait recommencer.
    const aHuit = couperLaSection(p, 1, 8)?.operation ?? null;
    expect([repart(p), repart(q), aHuit !== null && repart(appliquer(p, aHuit).projet)]).toEqual([0, 0, 1]);
    const decale = appliquer(p, { op: 'regler', adresse: auMorceau('scene.cycle', 0), valeur: 1 }).projet;
    expect(faireRepartir(decale)).toBeNull();
    const oDecale = dupliquerVers(decale, 0, 1)?.operation ?? null;
    expect(oDecale !== null && repart(appliquer(decale, oDecale).projet)).toBe(0);
    // Seize sections : plus de place.
    const plein = morceauDesSections(16);
    expect([couperLaSection(plein, 1, 4), dupliquerVers(plein, 1, 2)]).toEqual([null, null]);
    expect(couperLaSection(p, 1, 16)).toBeNull();
  });
  it('mille gestes : les colonnes, les sections et la carte restent d’accord', () => {
    const h = new Hasard(820);
    let p = morceauDesSections(4, 6);
    for (let i = 0; i < 1000; i++) {
      const n = valeurDe(p, auMorceau('morceau.nb_scenes'));
      const [k, v] = [h.entier(n), h.entier(n)];
      const o =
        i % 4 === 0 ? (dupliquerVers(p, k, v)?.operation ?? null)
        : i % 4 === 1 ? (couperLaSection(p, k, 1 + h.entier(12))?.operation ?? null)
        : i % 4 === 2 ? ({ op: 'deplacer_scene', de: k, vers: v } as const)
        : n > 3 ? ({ op: 'retirer_scene', rang: k } as const) : null; // prettier-ignore
      if (o === null) continue;
      p = appliquer(p, o).projet;
      const vue = vueDeLaCarte(p);
      const cols = colonnesDeLaCarte(vue.sections.map((s) => s.mesures), 350); // prettier-ignore
      expect(cols.length).toBe(valeurDe(p, auMorceau('morceau.nb_scenes')));
      expect(vue.lignes.every((l) => l.cases.length === cols.length)).toBe(true);
      const fin = cols.at(-1);
      expect((fin?.x ?? 0) + (fin?.l ?? 0)).toBeLessThanOrEqual(350 + 1e-6);
    }
  });
});
