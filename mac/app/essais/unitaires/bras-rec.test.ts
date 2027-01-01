// Les lois de REC (S523), sans écran ni moteur : le pas le plus proche, swing compris ; ce qu'écrit une note ; ce qu'un
// morceau porte de verrous.
import { describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import {
  combienDeVerrous,
  duree,
  ecartAuPas,
  ecrireLaNote,
  lePlusProche,
  rangDe,
  sansRetour,
  tientUnVerrou,
  VERROUS_EN_TOUT,
  VERROUS_PAR_PAS,
} from '../../src/interface/bras/rec/lois';
import { pasLu } from '../../src/interface/ecrans/pas/phrase';
import { avecSwing, sansSwing } from '../../src/interface/etat/capture';
import {
  ecrireProjet,
  lireProjet,
  pasEcrit,
  rangDeFrappe,
  tourDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { laDemoReprise, projetFait, projetNu, regle } from '../app/parcours';

const [ACCORDS, BASSE, MELODIE, KIT] = [0, 1, 3, 4];
const fait = (p: Projet, o: Operation | null): Projet => (o === null ? p : projetFait(p, [o]));

describe('où tombe une note', () => {
  const p = projetNu();
  it('au pas le plus proche, dans la division de sa piste', () => {
    expect([0.4, 0.6, 7.45, 63.6].map((x) => lePlusProche(p, MELODIE, x))).toEqual([0, 1, 7, 64]);
    const croches = projetFait(p, [regle(MELODIE, 'motif.division', 1)]);
    expect([0.9, 1.1, 5].map((x) => lePlusProche(croches, MELODIE, x))).toEqual([0, 1, 3]);
    expect(duree(p, MELODIE, 0.6, 3.5)).toBe(3);
    expect(duree(p, MELODIE, 4, 4.1)).toBe(1);
  });
  it('avec du swing, le second pas de chaque paire vient plus tard : c’est de lui qu’on est proche', () => {
    const q = projetFait(p, [regle(MELODIE, 'motif.swing', 70)]);
    // À 70 %, le pas 1 sonne à 1,4 : une note à 0,65 est encore le pas 0, une à 0,75 le pas 1.
    expect([0.65, 0.75, 1.4, 1.75].map((x) => lePlusProche(q, MELODIE, x))).toEqual([0, 1, 1, 2]);
  });
  it('son rang est dans la variation qui jouait, au tour de sa boucle', () => {
    const q = projetFait(p, [regle(MELODIE, 'motif.longueur', 32), regle(KIT, 'fut_jeu.longueur', 12, 2)]);
    expect([rangDe(q, MELODIE, 35, 0, null), rangDe(q, MELODIE, 35, 2, null)]).toEqual([3, 35]);
    expect(rangDe(q, KIT, 13, 1, 2)).toBe(2 * 64 + 16 + 1);
    expect(rangDe(q, KIT, 13, 1, 3)).toBe(3 * 64 + 16 + 13);
  });
  it('sur huit mesures, les quatre dernières s’écrivent chez elles, d’un kit aussi', () => {
    const q = projetFait(p, [
      regle(MELODIE, 'motif.longueur', 128),
      regle(KIT, 'motif.longueur', 128),
      regle(KIT, 'fut_jeu.longueur', 12, 2),
    ]);
    expect([70, 127, 128 + 70].map((k) => rangDe(q, MELODIE, k, 0, null))).toEqual([70, 127, 70]);
    // Partie de C, elle fait le tour des huit lettres.
    expect([70, 100].map((k) => rangDe(q, MELODIE, k, 2, null))).toEqual([102, 4]);
    expect(rangDe(q, KIT, 70, 0, 3)).toBe(rangDeFrappe(3, 70));
    // Ce que lit la boucle, au même pas.
    for (const k of [3, 64, 100]) expect(rangDe(q, MELODIE, k, 5, null)).toBe(pasLu(5, 128, k));
    // Sa boucle tient dans une moitié, mais le motif du kit la dépasse : le moteur y tourne dans les cent vingt-huit.
    const fut = q.pistes[KIT];
    if (fut === undefined) throw new Error('pas de kit');
    expect(rangDe(q, KIT, 13, 3, 2)).toBe(rangDeFrappe(2, pasEcrit(3, 1, tourDe(fut, 2))));
  });
  it('un pas retenu par son swing ou son avance s’attend plus longtemps', () => {
    const q = projetFait(p, [regle(MELODIE, 'pas.decalage', 40, 5)]);
    const parMs = 120 / 15_000;
    const [nu, pousse] = [4, 5].map((k) => sansRetour(q, MELODIE, k, k, parMs) - k);
    expect(nu).toBeLessThan(0.5);
    expect((pousse ?? 0) - (nu ?? 0)).toBeCloseTo(40 * parMs, 6);
    // Une frappe d'un fût en retard part plus tard : écrite trop tôt, elle sonnerait une seconde fois.
    const tard = projetFait(p, [regle(KIT, 'fut_jeu.decalage', 30, 2)]);
    const [droit, late] = [3, 2].map((f) => sansRetour(tard, KIT, 4, f * 64 + 4, parMs));
    expect((late ?? 0) - (droit ?? 0)).toBeCloseTo(30 * parMs, 6);
  });
});

describe('REC libre : l’avance ou le retard d’une note sur son pas', () => {
  const p = projetNu();
  it('en millisecondes, swing compris, borné à 125', () => {
    // À 120, un pas fait 125 ms.
    expect([2, 2.2, 1.8].map((x) => ecartAuPas(p, MELODIE, 2, x, 120))).toEqual([0, 25, -25]);
    expect(ecartAuPas(p, MELODIE, 0, 3, 120)).toBe(125);
    // Le retard de son fût s'ajoute à celui de la frappe : on ne garde que le reste.
    const tard = projetFait(p, [regle(KIT, 'fut_jeu.decalage', 20, 2)]);
    expect([2, 3].map((f) => ecartAuPas(tard, KIT, 2, 2.2, 120, f))).toEqual([5, 25]);
    const q = projetFait(p, [regle(MELODIE, 'motif.swing', 70)]);
    expect([ecartAuPas(q, MELODIE, 1, 1.4, 120), ecartAuPas(q, MELODIE, 2, 2, 120)]).toEqual([0, 0]);
    expect(avecSwing(q, MELODIE, sansSwing(q, MELODIE, 8.3, 6), 6)).toBeCloseTo(8.3, 9);
  });
  it('s’écrit dans le décalage du pas, ou de la frappe ; au pas, rien', () => {
    const n = { tranche: MELODIE, note: 60, velocite: 100, k: 0, rang: 0, duree: 1 };
    const pas = (x: Projet, t: number): Record<string, unknown> => x.pistes[t]?.pas[0]?.reglages ?? {};
    expect(pas(fait(p, ecrireLaNote(p, { ...n, decalage: -40 })), MELODIE)['pas.decalage']).toBe(-40);
    expect(pas(fait(p, ecrireLaNote(p, { ...n, decalage: 0 })), MELODIE)['pas.decalage']).toBeUndefined();
    const kit = fait(p, ecrireLaNote(p, { ...n, tranche: KIT, note: 0, decalage: 12 }));
    expect(kit.pistes[KIT]?.futs[0]?.frappes[0]?.reglages['frappe.decalage']).toBe(12);
  });
});

describe('ce qu’écrit une note', () => {
  const p = laDemoReprise();
  const n = { velocite: 90, k: 5, rang: 5, duree: 3 };
  it('sa hauteur, sa force, sa durée ; les réglages à lui du pas restent', () => {
    const q = projetFait(p, [
      { op: 'verrouiller', tranche: MELODIE, pas: 5, cible: 'filtre1.reso', valeur: 40 },
      regle(MELODIE, 'pas.chance', 30, 5),
    ]);
    const pas = fait(q, ecrireLaNote(q, { ...n, tranche: MELODIE, note: 71 })).pistes[MELODIE]?.pas[5];
    expect(pas?.reglages).toMatchObject({ 'pas.actif': 1, 'pas.duree': 3, 'pas.velocite': 90 });
    expect(pas?.reglages['pas.chance']).toBeUndefined();
    expect(pas?.verrous).toEqual({ 'filtre1.reso': 40 });
  });
  it('une basse écrit le degré de l’accord ; un accord, le pas seul ; un kit, sa frappe', () => {
    const basse = fait(p, ecrireLaNote(p, { ...n, tranche: BASSE, note: 40 })).pistes[BASSE]?.pas[5];
    expect(basse?.reglages['pas.note']).toBeUndefined();
    const accord = fait(p, ecrireLaNote(p, { ...n, tranche: ACCORDS, note: 64 })).pistes[ACCORDS]?.pas[5];
    expect(Object.keys(accord?.reglages ?? {}).sort()).toEqual(['pas.actif', 'pas.duree', 'pas.velocite']);
    const kit = fait(p, ecrireLaNote(p, { ...n, tranche: KIT, note: 2, rang: 2 * 64 + 5 })).pistes[KIT];
    expect(kit?.futs[2]?.frappes[5]?.reglages).toEqual({ 'frappe.actif': 1, 'frappe.velocite': 90 });
  });
});

describe('les verrous d’un morceau', () => {
  const cibles = REGLAGES.filter((r) => r.seVerrouille && !r.retire && r.portee === 'son').map((r) => r.id);
  it('seize par pas : au plein, le fichier les rend tous, et reste léger', () => {
    // Sept instruments, soixante-quatre pas, seize verrous : 7 168.
    const pistes: Operation[] = [0, 1, 2].map(() => ({ op: 'ajouter_piste', sorte: 'melodie' }));
    const pas = Array.from({ length: 64 }, () => ({
      reglages: { 'pas.actif': 1 },
      verrous: Object.fromEntries(cibles.slice(0, VERROUS_PAR_PAS).map((c, i) => [c, i / 7 + 1])),
    }));
    const poser: Operation[] = [0, 1, 2, 3, 8, 9, 10].map((tranche) => ({ op: 'poser_pas', tranche, rang: 0, pas }));
    const p = projetFait(projetNu(), [...pistes, ...poser]);
    expect(combienDeVerrous(p)).toBe(7 * 64 * VERROUS_PAR_PAS);
    expect(combienDeVerrous(p)).toBeLessThan(VERROUS_EN_TOUT);
    const texte = ecrireProjet(p);
    expect(texte.length).toBeLessThan(8 * 1024 * 1024);
    expect(lireProjet(texte).pistes[10]?.pas).toEqual(p.pistes[10]?.pas);
    // Plein, un pas garde les siens et n'en prend pas un de plus.
    expect(tientUnVerrou(p, 0, 3, cibles[0] ?? '')).toBe(true);
    expect(tientUnVerrou(p, 0, 3, cibles[20] ?? '')).toBe(false);
    expect(tientUnVerrou(projetNu(), 0, 3, cibles[20] ?? '')).toBe(true);
  });
});
