// Les lois de STEPS (S520), sans écran : une piste lue depuis une variation, la phrase d'une boucle, les réglages du
// panneau, un verrou écrit et rendu.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { REGLAGES, reglage, type IdReglage } from '../../src/gen/registre';
import { operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { enMesure, enPhrase, pasLu } from '../../src/interface/ecrans/pas/phrase';
import { aDesNotes, estEcrite } from '../../src/interface/bras/pas/ecrite';
import { laPhrase } from '../../src/interface/bras/pas/ligne';
import { casesDuPanneau } from '../../src/interface/bras/pas/panneau';
import type { Montre } from '../../src/interface/bras/sound/montre';
import { enVerrous, entendu, leReglage, lePoser } from '../../src/interface/bras/pas/verrous';
import {
  appliquer,
  compiler,
  CRANS,
  etaler,
  Historique,
  importerProjet,
  PAS_VIDE,
  pasEcrit,
  retourAu,
  rythme,
  sonDeLaPiste,
  valeurDe,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
} from '../../src/modele';
import { laDemoReprise, projetFait, regle } from '../app/parcours';

const [ACCORDS, BASSE, ARPEGE, KIT] = [0, 1, 2, 4];
const piste = (p: Projet, t: number): Piste => {
  const x = p.pistes[t];
  if (x === undefined) throw new Error(`pas de piste ${t}`);
  return x;
};

describe('une piste, lue depuis une variation', () => {
  const p = projetFait(laDemoReprise(), [regle(BASSE, 'pas.velocite', 33, 32), regle(BASSE, 'motif.longueur', 32)]);
  it('son pas k est celui que lit la boucle', () => {
    for (const v of [0, 1, 2, 3])
      for (const longueur of [5, 16, 24, 32, 64]) {
        const x = piste(projetFait(p, [regle(BASSE, 'motif.longueur', longueur)]), BASSE);
        const part = new Partition(p.morceau, enPhrase(x, v), BASSE);
        for (const k of [0, 1, 15, 16, 31, 40, 63, 130]) {
          expect(part.pas(k)).toBe(x.pas[pasEcrit(v, k % longueur)]);
          expect(pasLu(v, longueur, k)).toBe(pasEcrit(v, k % longueur));
        }
      }
  });
  it('la même piste rend le même objet : une image ne recalcule rien', () => {
    const x = piste(p, BASSE);
    expect(enPhrase(x, 0)).toBe(x);
    expect(enPhrase(x, 2)).toBe(enPhrase(x, 2));
    expect(enMesure(x, 2)).toBe(enMesure(x, 2));
    expect(new Partition(p.morceau, enMesure(x, 2), BASSE).longueur).toBe(16);
    expect(enMesure(x, 2).pas[0]?.reglages['pas.velocite']).toBe(33);
  });
  it('un kit : chaque fût tourne avec sa piste', () => {
    const q = projetFait(p, [regle(KIT, 'frappe.actif', 1, 2 * 64 + 48 + 3)]);
    expect(enPhrase(piste(q, KIT), 3).futs[2]?.frappes[3]?.reglages['frappe.actif']).toBe(1);
  });
});

describe('la phrase d’une boucle', () => {
  const de = (longueur: number, depart: number): readonly number[] =>
    laPhrase(piste(projetFait(laDemoReprise(), [regle(BASSE, 'motif.longueur', longueur)]), BASSE), depart);
  it('les mesures qu’elle lit, dans l’ordre ; passé D, elle reprend à A', () => {
    expect([de(16, 2), de(12, 0), de(32, 0), de(17, 1), de(32, 3), de(64, 0)]).toEqual([
      [2],
      [0],
      [0, 1],
      [1, 2],
      [3, 0],
      [0, 1, 2, 3],
    ]);
  });
  it('une mesure est écrite dès qu’elle porte un pas ou un réglage à lui', () => {
    const vide = laDemoReprise();
    expect(estEcrite(piste(vide, BASSE), 0)).toBe(true);
    expect(estEcrite(piste(vide, BASSE), 3)).toBe(false);
    const q = appliquer(vide, { op: 'verrouiller', tranche: BASSE, pas: 50, cible: 'filtre1.reso', valeur: 20 }).projet;
    expect(estEcrite(piste(q, BASSE), 3)).toBe(true);
    expect(aDesNotes(piste(q, BASSE), 3)).toBe(false);
  });
  it('les notes que la DS laisse sous des pas éteints ne sont pas écrites', { timeout: 30_000 }, () => {
    // Rëd Blue, tel que l'app le reprend : sa mélodie n'a pas un pas d'allumé, et seize notes au repos.
    const fichier = join(import.meta.dirname, '../../../../morceaux/red_blue.sds');
    const moteur = join(import.meta.dirname, '../../../build/moteur/atelier-moteur');
    const vidage = JSON.parse(execFileSync(moteur, ['--importer', fichier]).toString()) as Parameters<typeof importerProjet>[0]; // prettier-ignore
    const melodie = piste(importerProjet(vidage, readFileSync(fichier)), 3);
    expect(melodie.pas.slice(0, 16).filter((x) => Object.keys(x.reglages).length > 0)).toHaveLength(16);
    expect(estEcrite(melodie, 0)).toBe(false);
  });
});

describe('le panneau', () => {
  const p = laDemoReprise();
  it('cinq réglages du pas ; dessous, ceux du type de la piste', () => {
    const noms = (t: number): string[] => casesDuPanneau(p, t, 2).map((c) => c.nom);
    expect(noms(ACCORDS)).toEqual(['Vel', 'Length', 'Chance', 'When', 'Roll', 'Strum', 'Octave', 'Nudge']);
    expect(noms(BASSE)).toEqual(['Vel', 'Length', 'Chance', 'When', 'Roll', 'Note', 'Octave', 'Nudge', 'Glide']);
    expect(noms(ARPEGE)).toEqual(['Vel', 'Length', 'Chance', 'When', 'Roll', 'Order', 'Range', 'Rate', 'Octave']);
    expect(casesDuPanneau(p, BASSE, 1)).toHaveLength(5);
  });
  it('chaque case écrit bien son réglage, et rend la valeur exacte', () => {
    for (const t of [ACCORDS, BASSE, ARPEGE]) {
      const q = projetFait(p, [regle(t, 'pas.actif', 1, 0)]);
      for (const c of casesDuPanneau(q, t, 2)) {
        const vers = c.choix === null ? (c.place < 0.5 ? 0.9 : 0.1) : (c.place + 1) % c.choix;
        const o = c.ecrire(vers);
        if (o === null) throw new Error(`${c.id} n'écrit rien`);
        const apres = appliquer(q, o).projet;
        expect(valeurDe(apres, c.adresse), c.id).not.toBe(valeurDe(q, c.adresse));
        const la = casesDuPanneau(apres, t, 2).find((x) => x.id === c.id);
        const retour = la?.ecrire(c.place, c);
        expect(retour, c.id).not.toBeNull();
        if (retour) expect(valeurDe(appliquer(apres, retour).projet, c.adresse), c.id).toBe(valeurDe(q, c.adresse));
      }
    }
  });
  it('LENGTH descend sous un pas, et 2.75 reste tant qu’on ne la tourne pas', () => {
    const q = projetFait(p, [regle(BASSE, 'pas.actif', 1, 0), regle(BASSE, 'pas.duree', 3, 0), regle(BASSE, 'pas.part', 75, 0)]); // prettier-ignore
    const la = (x: Projet): Montre => {
      const c = casesDuPanneau(x, BASSE, 1).find((m) => m.id === 'pas.duree');
      if (c === undefined) throw new Error('pas de LENGTH');
      return c;
    };
    const mener = (x: Projet, place: number, depart?: Montre): Projet => {
      const o = la(x).ecrire(place, depart);
      return o === null ? x : appliquer(x, o).projet;
    };
    const depart = la(q);
    expect(depart.dit).toBe('2.75');
    const unCran = 1 / (CRANS - 1);
    expect(la(mener(q, depart.place + unCran / 20, depart)).dit).toBe('3');
    expect(la(mener(q, depart.place - unCran / 20, depart)).dit).toBe('2');
    const courte = mener(q, 3 * unCran, depart);
    expect(la(courte).dit).toBe('0.4');
    expect(la(mener(courte, 0)).dit).toBe('0.1');
    // Revenu d'où l'on est parti, les deux réglages sont ceux d'alors.
    const retour = mener(courte, depart.place, depart);
    expect(piste(retour, BASSE).pas[0]).toEqual(piste(q, BASSE).pas[0]);
  });
});

describe('un réglage qui n’est qu’à un pas', () => {
  const p = laDemoReprise();
  const coupure = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;
  const base = valeurDe(p, coupure);
  it('écrit au pas, jamais au son ; revenu d’où il est parti, il s’en va', () => {
    const o = enVerrous({ op: 'regler', adresse: coupure, valeur: 5000 }, BASSE, 3, p);
    const q = projetFait(p, o);
    expect(piste(q, BASSE).pas[3]?.verrous).toEqual({ 'filtre1.coupure': 5000 });
    expect(valeurDe(q, coupure)).toBe(base);
    expect(valeurDe(entendu(q, BASSE, 3), coupure)).toBe(5000);
    expect(valeurDe(entendu(q, BASSE, 4), coupure)).toBe(base);
    const retour = projetFait(q, enVerrous({ op: 'regler', adresse: coupure, valeur: base }, BASSE, 3, p));
    expect(piste(retour, BASSE).pas[3]?.verrous).toEqual({});
    // Mais un verrou qui était déjà là garde sa valeur, fût-ce celle du son.
    const garde = projetFait(q, enVerrous({ op: 'regler', adresse: coupure, valeur: base }, BASSE, 3, q));
    expect(piste(garde, BASSE).pas[3]?.verrous).toEqual({ 'filtre1.coupure': base });
  });
  it('sans réglage choisi dans SOUND, ou s’il ne se verrouille pas : la coupure', () => {
    expect(leReglage(p, BASSE, 3, null).adresse).toEqual(coupure);
    expect(leReglage(p, BASSE, 3, 'rien@0').adresse).toEqual(coupure);
    expect(REGLAGES.filter((r) => r.seVerrouille).length).toBeGreaterThan(100);
    expect(reglage('filtre1.coupure').seVerrouille).toBe(true);
  });
  it('un pas vide se pose, un pas écrit ne change pas', () => {
    expect(lePoser(p, BASSE, 60)).toHaveLength(1);
    expect(lePoser(p, BASSE, 0)).toEqual([]);
  });
});

describe('SPREAD', () => {
  const p = laDemoReprise();
  const posees = (l: readonly Pas[]): number[] =>
    l.flatMap((x, j) => ((x.reglages['pas.actif'] ?? x.reglages['frappe.actif'] ?? 0) !== 0 ? [j] : []));
  it('les coups au mieux : 3 sur 8 donne le trois-trois-deux', () => {
    expect(rythme(3, 8)).toEqual([true, false, false, true, false, false, true, false]);
    expect(rythme(4, 16).flatMap((x, i) => (x ? [i] : []))).toEqual([0, 4, 8, 12]);
  });
  it('les notes gardent leur ordre et leurs réglages, et ne passent pas sur le coup d’après', () => {
    const note = (j: number, n: number, duree: number): Operation[] => [
      regle(BASSE, 'pas.actif', 1, j),
      regle(BASSE, 'pas.note', n, j),
      regle(BASSE, 'pas.duree', duree, j),
    ];
    const vide: Operation = { op: 'poser_pas', tranche: BASSE, rang: 0, pas: Array<Pas>(64).fill(PAS_VIDE) };
    const q = projetFait(p, [
      vide,
      ...note(1, 40, 8),
      ...note(2, 43, 1),
      { op: 'verrouiller', tranche: BASSE, pas: 2, cible: 'filtre1.coupure', valeur: 500 },
    ]);
    const x = piste(projetFait(q, [etaler(q, BASSE, 0, 4, 16)]), BASSE).pas.slice(0, 16);
    expect(posees(x)).toEqual([0, 4, 8, 12]);
    expect(x.filter((_, j) => j % 4 === 0).map((c) => c.reglages['pas.note'])).toEqual([40, 43, 40, 43]);
    expect(x.filter((_, j) => j % 4 === 0).map((c) => c.reglages['pas.duree'] ?? 1)).toEqual([4, 1, 4, 1]);
    expect([x[4]?.verrous, x[0]?.verrous]).toEqual([{ 'filtre1.coupure': 500 }, {}]);
  });
  it('une mesure vide reçoit des coups ; un fût, les siens, sans toucher aux autres mesures', () => {
    const q = projetFait(p, [etaler(p, KIT, 1, 3, 8, 2)]);
    const fut = piste(q, KIT).futs[2]?.frappes ?? [];
    expect(posees(fut.slice(16, 32))).toEqual([0, 3, 6, 8, 11, 14]);
    expect(fut.slice(0, 16)).toEqual(piste(p, KIT).futs[2]?.frappes.slice(0, 16));
    expect(piste(q, KIT).futs[3]).toEqual(piste(p, KIT).futs[3]);
  });
});

describe('le point de retour', () => {
  const p = laDemoReprise();
  it('rien n’a bougé : rien à rendre ; le nom et l’écran restent', () => {
    expect(retourAu(p, p)).toBeNull();
    const q = { ...p, nom: 'autre', ecran: { piste: 1 } };
    expect(retourAu(p, q)).toBeNull();
  });
  it('tout le morceau revient, d’une seule annulation', () => {
    const h = new Historique(p);
    h.faire(regle(BASSE, 'pas.actif', 1, 7));
    h.faire(regle(ACCORDS, 'tranche.volume', -20));
    h.faire({ op: 'retirer_piste', tranche: ARPEGE });
    const loin = h.projet;
    const o = retourAu(p, loin);
    if (o === null) throw new Error('rien à rendre');
    h.faire(o);
    expect(h.projet).toEqual(p);
    h.annuler();
    expect(h.projet).toEqual(loin);
  });
});

describe('le son d’un pas, gardé', () => {
  const MAC = join(import.meta.dirname, '../../..');
  const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
  const DOSSIER = join(MAC, 'build', 'essais-app', `bras-pas-${process.pid}`);
  function rendre(p: Projet): Buffer {
    mkdirSync(DOSSIER, { recursive: true });
    const ou = join(DOSSIER, 'x.wav');
    const input = Buffer.concat(compiler(p).map((m) => coder(m)));
    execFileSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--mesures', '1'], { input, stdio: 'pipe' });
    return readFileSync(ou);
  }
  /** Le plus grand écart entre deux rendus, en dB sous la pleine échelle (échantillons de 24 bits). */
  function ecart(a: Buffer, b: Buffer): number {
    let pire = 0;
    for (let i = 128; i + 3 <= Math.min(a.length, b.length); i += 3)
      pire = Math.max(pire, Math.abs(a.readIntLE(i, 3) - b.readIntLE(i, 3)));
    return 20 * Math.log10(pire / 2 ** 23);
  }
  it('rejoué sans verrou, il rend le son du pas', { timeout: 60_000 }, () => {
    // La basse seule, les seize pas pareils : d'un côté verrouillés, de l'autre le son gardé, chargé sur la piste.
    const pas: Pas = { ...PAS_VIDE, reglages: { 'pas.actif': 1, 'pas.note': 36 } };
    const seule = projetFait(laDemoReprise(), [
      ...[ACCORDS, ARPEGE, 3, KIT].map((t) => regle(t, 'tranche.muet', 1)),
      regle(BASSE, 'piste.cote', 1),
      { op: 'poser_pas', tranche: BASSE, rang: 0, pas: Array<Pas>(64).fill(pas) },
    ]);
    const cibles: readonly (readonly [IdReglage, number])[] = [
      ['filtre1.coupure', 500],
      ['filtre1.reso', 60],
    ];
    const tenue = projetFait(
      seule,
      Array.from({ length: 16 }, (_, j) =>
        cibles.map(([cible, valeur]): Operation => ({ op: 'verrouiller', tranche: BASSE, pas: j, cible, valeur })),
      ).flat(),
    );
    const fiche = { nom: 'pas', famille: 'basses', caracteres: [], description: '', auteur: '', note: 36, ds: '', pousseDe: '' }; // prettier-ignore
    const son = sonDeLaPiste(entendu(tenue, BASSE, 0), BASSE, fiche);
    const rejoue = projetFait(seule, [operationCharger(seule, BASSE, 'miens/pas', son, true).operation]);
    const [a, b, nu] = [rendre(tenue), rendre(rejoue), rendre(seule)];
    rmSync(DOSSIER, { recursive: true, force: true });
    expect(ecart(a, nu)).toBeGreaterThan(-30);
    console.log(`le pas et le son gardé : ${ecart(a, b).toFixed(1)} dB d'écart au pire échantillon`);
    expect(ecart(a, b)).toBeLessThan(-60);
  });
});
