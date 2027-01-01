// La grille de COMPO sur le Mac (S610), sans écran : la phrase qui joue, poser, ôter, allonger, pousser, copier, coller,
// doubler, les mesures, et une boucle. Devant le vrai moteur : essais/app/bureau-grille.test.ts.
import { estEcrite } from '../../src/interface/bras/pas/ecrite';
import { describe, expect, it } from 'vitest';

import {
  allonger,
  auPas,
  cadrer,
  changerDeTranche,
  coller,
  copier,
  cranter,
  DEGRES,
  dedans,
  ecartDeDoublage,
  enMesures,
  enPas,
  enUne,
  faireMesures,
  hauteurDeLaLigne,
  ligneDe,
  lire,
  mettre,
  notes,
  oter,
  poser,
  pousser,
  rangDe,
  regler,
  sous,
  versCela,
  voir,
  type Motif,
  type Vue,
} from '../../src/interface/bureau/compo/loi';
import { attraper, Historique, PAS_VIDE, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise, projetFait, regle } from '../app/parcours';

const [ACCORDS, BASSE, MELODIE] = [0, 1, 3] as const;
/** Une mélodie en do, sans rien d'écrit ; « n » pas. */
const vierge = (n = 16, ...plus: Operation[]): Projet =>
  projetFait(projetNeuf('x'), [
    { op: 'vider_motif', tranche: MELODIE },
    regle(MELODIE, 'motif.longueur', n),
    regle(MELODIE, 'motif.suit', 0),
    regle(MELODIE, 'motif.sens', 5),
    ...plus,
  ]);
const vue = (p: Projet, tranche: number = MELODIE, depart = 0): Vue => {
  const v = voir(p, tranche, depart);
  if (v === null) throw new Error('rien à voir');
  return v;
};
const ecrire = (p: Projet, v: Vue, motif: Motif): Projet => {
  const o = enUne('x', versCela(v, v.motif, motif));
  return o === null ? p : projetFait(p, [o]);
};
/** « k:note×durée », pour lire un motif d'un coup d'œil. */
const dit = (v: Vue): string => notes(v).map((x) => `${x.k}:${x.hauteur}×${x.duree}`).join(' '); // prettier-ignore
const avec = (v: Vue, motif: Motif): Vue => ({ ...v, motif });
const pleine = (v: Vue, ...l: [k: number, note: number][]): Vue => l.reduce((x, [k, n]) => avec(x, poser(x, k, n)), v);

describe('la phrase', () => {
  it('se lit depuis la variation qui joue, et passe du dernier pas au premier', () => {
    const p = vierge(32);
    const v = vue(p, MELODIE, 3);
    expect([v.n, rangDe(v, 0), rangDe(v, 15), rangDe(v, 16)]).toEqual([32, 48, 63, 0]);
    const q = ecrire(p, v, poser(v, 17, 64));
    // Écrit au deuxième pas de A, que la phrase D A joue en seconde mesure.
    expect(dit(vue(q, MELODIE, 3))).toBe('17:64×1');
    expect(dit(vue(q, MELODIE, 0))).toBe('1:64×1');
  });
  it('se montre en mesures entières ; ce que la boucle ne lit pas le dit', () => {
    const v = vue(vierge(20));
    expect([v.n, v.lus]).toEqual([32, 20]);
  });
  it('un pas vide venu de la DS, qui garde une note au repos, n’est pas écrit', () => {
    const p = laDemoReprise();
    const piste = p.pistes[MELODIE];
    if (piste === undefined) throw new Error('pas de mélodie');
    expect(Object.keys(piste.pas[1]?.reglages ?? {})).toContain('pas.note');
    const ecrites = [0, 1, 2, 3].map((v) => estEcrite(piste, v));
    const jouent = [0, 1, 2, 3].map((v) => piste.pas.slice(v * 16, v * 16 + 16).some((x) => lire(x, 'pas.actif') !== 0)); // prettier-ignore
    expect(ecrites).toEqual(jouent);
  });
});

describe('les lignes', () => {
  it('celles d’une mélodie sont les notes de sa gamme ; une note d’ailleurs tombe entre deux', () => {
    const v = vue(vierge());
    const haut = cadrer(v.gamme, [60, 67], null, 12);
    for (let l = 0; l < 12; l++) expect(ligneDe(v, haut, hauteurDeLaLigne(v, haut, l))).toBe(l);
    expect(ligneDe(v, haut, 61) % 1).toBe(0.5);
  });
  it('on voit toutes les notes quand elles tiennent, au plus près de ce qu’on voyait', () => {
    const v = vue(vierge());
    for (const lignes of [9, 15, 22]) {
      const haut = cadrer(v.gamme, [60, 72], null, lignes);
      for (const n of [60, 72]) {
        const l = ligneDe(v, haut, n);
        expect(l).toBeGreaterThanOrEqual(0);
        expect(l).toBeLessThanOrEqual(lignes - 1);
      }
      expect(cadrer(v.gamme, [60, 72], haut, lignes)).toBe(haut);
    }
    // Aux deux bouts du clavier.
    for (const n of [0, 127]) expect(cadrer(v.gamme, [n], null, 15)).toBe(cadrer(v.gamme, [n], cadrer(v.gamme, [n], null, 15), 15)); // prettier-ignore
  });
  it('celles d’une basse sont ses six degrés, le plus grave en bas', () => {
    const v = vue(laDemoReprise(), BASSE);
    expect(v.sorte).toBe('degre');
    expect(DEGRES.map((d) => ligneDe(v, 0, d))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(voir(laDemoReprise(), ACCORDS, 0)?.sorte).toBe('accord');
  });
});

describe('ce qu’on écrit', () => {
  const v = pleine(vue(vierge()), [0, 60], [4, 64], [8, 67]);

  it('poser, allonger, ôter', () => {
    expect(dit(v)).toBe('0:60×1 4:64×1 8:67×1');
    const longue = avec(v, allonger(v, [4], 3));
    expect(dit(longue)).toBe('0:60×1 4:64×4 8:67×1');
    // Jamais sous un pas, jamais passé le bout.
    expect(dit(avec(longue, allonger(longue, [4], -9)))).toBe('0:60×1 4:64×1 8:67×1');
    expect(dit(avec(v, allonger(v, [8], 40)))).toBe('0:60×1 4:64×1 8:67×8');
    expect(dit(avec(v, oter(v, [0, 8])))).toBe('4:64×1');
  });
  it('LENGTH par crans, sous un pas aussi, chaque note depuis la sienne', () => {
    const x = avec(v, cranter(v, [4], 2));
    expect(dit(x)).toBe('0:60×1 4:64×3 8:67×1');
    const courtes = avec(x, cranter(x, [0, 4], -6));
    expect(dit(courtes)).toBe('0:60×0.4 4:64×0.6 8:67×1');
    expect(dit(avec(courtes, cranter(courtes, [0, 4], 6)))).toBe('0:60×1 4:64×3 8:67×1');
    expect(dit(avec(v, cranter(v, [8], 40)))).toBe('0:60×1 4:64×1 8:67×8');
    // 2.75 reste tant qu'on ne la tourne pas ; ce qui n'a pas bougé ne s'écrit pas.
    const entre = avec(v, mettre(avec(v, allonger(v, [4], 2)), [4], 'pas.part', 75));
    expect(dit(entre)).toBe('0:60×1 4:64×2.75 8:67×1');
    expect(cranter(entre, [4], 0)).toBe(entre.motif);
    expect(dit(avec(entre, cranter(entre, [4], -1)))).toBe('0:60×1 4:64×2 8:67×1');
    expect(dit(avec(entre, cranter(entre, [4], 1)))).toBe('0:60×1 4:64×3 8:67×1');
  });
  it('le bout d’une note suit la souris : des pas entiers, et des dixièmes dans le premier', () => {
    const longue = avec(v, allonger(v, [4], 2));
    const bout = (x: Vue, de: number, a: number): string =>
      dit(avec(x, allonger(x, [4], Math.floor(a) - Math.floor(de), a - de))).split(' ')[1] ?? '';
    expect(bout(longue, 6.9, 5.2)).toBe('4:64×2');
    expect(bout(longue, 6.9, 4.5)).toBe('4:64×0.6');
    expect(bout(longue, 6.9, 2)).toBe('4:64×0.1');
    const courte = avec(longue, cranter(longue, [4], -8));
    expect(bout(courte, 4.35, 4.55)).toBe('4:64×0.6');
    expect(bout(courte, 4.35, 5.5)).toBe('4:64×2');
  });
  it('sous un point : la note, sa queue comprise ; celle qui commence l’emporte', () => {
    const x = avec(v, allonger(v, [4], 6));
    const haut = 100;
    const l = (n: number): number => ligneDe(x, haut, n) + 0.5;
    expect(sous(x, 7.9, haut, l(64))?.k).toBe(4);
    expect(sous(x, 8.2, haut, l(64))?.k).toBe(4);
    expect(sous(x, 8.2, haut, l(67))?.k).toBe(8);
    expect(sous(x, 8.2)?.k).toBe(8);
    expect(sous(x, 2, haut, l(60))).toBe(null);
  });
  it('un rectangle prend ce qu’il touche', () => {
    const haut = 100;
    const l = (n: number): number => ligneDe(v, haut, n);
    expect(dedans(v, haut, [0, 5], null)).toEqual([0, 4]);
    expect(dedans(v, haut, [0, 15], [l(67), l(64)])).toEqual([4, 8]);
  });
  it('pousser ensemble ; ce qui est couvert revient si l’on revient', () => {
    expect(dit(avec(v, pousser(v, [0, 4], 1, 1) ?? []))).toBe('1:62×1 5:65×1 8:67×1');
    const couverte = pousser(v, [4], 4, 0);
    expect(dit(avec(v, couverte ?? []))).toBe('0:60×1 8:64×1');
    // Le même geste, revenu à sa place : le motif d'avant, à l'objet près.
    const revenue = pousser(v, [4], 0, 0);
    expect(versCela(v, v.motif, revenue ?? []).length).toBeLessThanOrEqual(1);
    expect(dit(avec(v, revenue ?? []))).toBe(dit(v));
    // L'une d'elles sortirait : rien ne bouge.
    expect(pousser(v, [0, 4], -1, 0)).toBe(null);
    expect(pousser(v, [8], 8, 0)).toBe(null);
    expect(pousser(v, [8], 0, 60)).toBe(null);
  });
  it('une note hors de la gamme y rentre quand on la monte ou la descend', () => {
    const x = pleine(vue(vierge()), [0, 61]);
    expect(dit(avec(x, pousser(x, [0], 0, 1) ?? []))).toBe('0:62×1');
    expect(dit(avec(x, pousser(x, [0], 0, -1) ?? []))).toBe('0:60×1');
    expect(dit(avec(x, pousser(x, [0], 1, 0) ?? []))).toBe('1:61×1');
  });
  it('régler plusieurs notes garde leurs écarts, et les bornes', () => {
    const x = avec(v, regler(v, [0], 'pas.velocite', -30));
    const y = avec(x, regler(x, [0, 4], 'pas.velocite', 20));
    expect(notes(y).map((n) => n.velocite)).toEqual([90, 120, 100]);
    expect(notes(avec(y, regler(y, [0, 4], 'pas.velocite', 99))).map((n) => n.velocite)).toEqual([127, 127, 100]);
  });
  it('copier, coller dans une autre lettre, doubler au temps', () => {
    const x = copier(v, [4, 8]);
    if (x === null) throw new Error('rien de copié');
    expect([x.de, x.long]).toEqual([4, 5]);
    expect(dit(avec(v, coller(v, x, 1).motif))).toBe('0:60×1 1:64×1 4:64×1 5:67×1 8:67×1');
    // Ce qui passerait le bout n'y est pas.
    expect(coller(v, x, 12).cs).toEqual([12]);
    const c = avec(vue(vierge(), MELODIE, 2), v.motif);
    expect(dit(avec(c, coller(c, x, x.de).motif))).toBe('4:64×1 8:67×1');
    expect([1, 4, 5, 9, 17, 40].map(ecartDeDoublage)).toEqual([4, 4, 8, 16, 32, 64]);
  });
  it('une mesure vide qu’on gagne redit la phrase ; une mesure écrite reste ; raccourcir n’efface rien', () => {
    const deux = faireMesures(v, 2);
    expect(dit(deux.v)).toBe('0:60×1 4:64×1 8:67×1 16:60×1 20:64×1 24:67×1');
    const une = faireMesures(deux.v, 1);
    expect(dit(une.v)).toBe(dit(v));
    const change = avec(deux.v, oter(deux.v, [16, 20]));
    expect(dit(faireMesures({ ...change, n: 16, lus: 16 }, 4).v)).toBe(
      '0:60×1 4:64×1 8:67×1 24:67×1 32:60×1 36:64×1 40:67×1 48:60×1 52:64×1 56:67×1',
    );
  });
  it('une longueur au pas près : bornée, dite en mesures quand c’en est une, et la mesure gagnée redit la sienne', () => {
    expect([-3, 0.4, 6.6, 11, 127.6, 400].map(enPas)).toEqual([1, 1, 7, 11, 128, 128]);
    expect([16, 32, 64, 128, 7, 11, 48].map(enMesures)).toEqual([1, 2, 4, 8, null, null, null]);
    // Sept pas : ce qui est écrit au-delà reste, et ne se lit plus ; deux mesures redisent la première entière.
    const sept = vue(projetFait(ecrire(vierge(), vue(vierge()), v.motif), [regle(MELODIE, 'motif.longueur', 7)]));
    expect([sept.n, sept.lus, dit(sept)]).toEqual([16, 7, '0:60×1 4:64×1 8:67×1']);
    expect(dit(faireMesures(sept, 2).v)).toBe('0:60×1 4:64×1 8:67×1 16:60×1 20:64×1 24:67×1');
  });
  it('ce qui s’écrit ne touche que les pas changés, et se défait en une fois', () => {
    const p = vierge();
    const h = new Historique(p);
    const v0 = vue(p);
    const o = enUne('x', versCela(v0, v0.motif, pleine(v0, [3, 60], [9, 62]).motif));
    if (o === null) throw new Error('rien à écrire');
    h.faire(o);
    expect(dit(vue(h.projet))).toBe('3:60×1 9:62×1');
    h.annuler();
    expect(h.projet.pistes).toEqual(p.pistes);
  });
});

describe('une boucle', () => {
  const p0 = projetNeuf('b');
  const p = projetFait(p0, [
    attraper(p0, { mesures: 2, mesure: 0, tempo: 120, frequence: 48000, canaux: 1, gain: 0, tranches: Array<string>(8).fill(btoa('\0'.repeat(96_000))) }, { tranche: 4 }), // prettier-ignore
  ]);
  const v = vue(p, 4);
  it('chaque pas y joue une tranche, longue de ce qu’elle dure', () => {
    expect(v.sorte).toBe('tranche');
    expect(notes(v).map((x) => [x.k, x.hauteur, x.duree])).toEqual(Array.from({ length: 8 }, (_, i) => [i * 4, i, 4]));
  });
  it('pousser, changer de tranche, ôter : jamais deux tranches au même pas', () => {
    const joues = (q: Projet): number[] =>
      Array.from({ length: 64 }, (_, w) => q.pistes[4]?.futs.filter((f) => lire(f.frappes[w] ?? PAS_VIDE, 'frappe.actif') !== 0).length ?? 0); // prettier-ignore
    const pousse = ecrire(p, v, pousser(v, [0], 4, 0) ?? []);
    expect(notes(vue(pousse, 4)).map((x) => x.hauteur)).toEqual([0, 2, 3, 4, 5, 6, 7]);
    const autre = ecrire(p, v, changerDeTranche(v, [0, 4], 6));
    expect(notes(vue(autre, 4)).map((x) => x.hauteur)).toEqual([6, 6, 2, 3, 4, 5, 6, 7]);
    const vide = ecrire(p, v, oter(v, notes(v).map((x) => x.k))); // prettier-ignore
    expect(notes(vue(vide, 4))).toEqual([]);
    for (const q of [pousse, autre, vide]) expect(Math.max(...joues(q))).toBeLessThanOrEqual(1);
    expect(auPas(vue(autre, 4), 4).fut).toBe(6);
  });
});
