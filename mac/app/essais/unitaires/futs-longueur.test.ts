// La longueur d'un fût, partout où une frappe se lit (S304) : la grille et ses gestes, la miniature, une prise, l'export,
// les pads de l'APC, « Tout régler ». Un kit sans longueur à lui se lit comme avant.
import { describe, expect, it } from 'vitest';
import { reglage } from '../../src/gen/registre';
import { appliquer, BATTERIE, longueurDuFut, projetNeuf, valeurParmi, type Projet } from '../../src/modele';
import { miniatureDe } from '../../src/interface/ecrans/morceau/boucle';
import { rangFrappe } from '../../src/interface/ecrans/batterie/fut';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { capturer } from '../../src/interface/etat/capture';
import { montrer, retirer } from '../../src/interface/etat/manettes/grille-de-compo';
import { miniature } from '../../src/interface/etat/vues';
import { fichiersDesPistes } from '../../src/interface/feuilles/exporter/plan';
import {
  allonger,
  bornerLaMontee,
  bornerLePas,
  bouclerLeFut,
  ceuxQuiPortent,
} from '../../src/interface/modes/zones/grille/gestes';
import { GrilleDeCompo } from '../../src/interface/modes/zones/grille/grille';
import { doubler } from '../../src/interface/modes/zones/grille/lois/gestes';
import { idee } from '../../src/interface/modes/zones/grille/lois/idees';

const [KICK, PERC] = [0, 6];
const frappe = { reglages: { 'frappe.actif': 1 }, verrous: {} };

/** Un kick aux quatre temps sur 16 pas, une perc de 12 qui frappe à 0 et à 7. */
function morceau(longueurDeLaPerc = 12): Projet {
  let p = projetNeuf('');
  const faire = (o: Parameters<typeof appliquer>[1]): void => void (p = appliquer(p, o).projet);
  faire({ op: 'vider_motif', tranche: BATTERIE });
  faire({ op: 'regler', adresse: { tranche: BATTERIE, rang: 0, id: 'motif.longueur' }, valeur: 16 });
  if (longueurDeLaPerc > 0)
    faire({
      op: 'regler',
      adresse: { tranche: BATTERIE, rang: PERC, id: 'fut_jeu.longueur' },
      valeur: longueurDeLaPerc,
    });
  for (const [f, k] of [
    [KICK, 0],
    [KICK, 4],
    [KICK, 8],
    [KICK, 12],
    [PERC, 0],
    [PERC, 7],
  ] as const)
    // prettier-ignore
    faire({ op: 'poser_pas', tranche: BATTERIE, rang: rangFrappe(f, k), pas: [frappe] });
  return p;
}
const ATTENDU = [0, 7, 12, 19, 24, 31, 36, 43, 48, 55, 60];
const kit = (p: Projet): NonNullable<Projet['pistes'][number]> => p.pistes[BATTERIE]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion

describe('la longueur d’un fût', () => {
  const p = morceau();
  const g = new GrilleDeCompo(p, BATTERIE);

  it('se lit pareil dans la partition, la grille, la miniature et sur les pads', () => {
    const q = new Partition(p.morceau, kit(p), BATTERIE);
    const pas = Array.from({ length: 64 }, (_, k) => k);
    expect(pas.filter((k) => q.notes(k).notes.includes(PERC))).toEqual(ATTENDU);
    expect(pas.filter((k) => q.notes(k).notes.includes(KICK))).toEqual(pas.filter((k) => k % 4 === 0));
    const vues = [0, 1, 2, 3].flatMap((m) => g.mesure(m).cellules.filter((x) => x.r === PERC && x.quoi === 'note'));
    expect(vues.map((x) => x.k)).toEqual(ATTENDU);
    const mini = miniatureDe(p, BATTERIE).notes.filter((n) => n.rangee === 7 - PERC);
    expect(mini.map((n) => n.pas)).toEqual(ATTENDU);
    const pads = montrer(g, 0).notes.filter((n) => n.rangee === 7 - PERC);
    expect(pads.map((n) => n.pas)).toEqual([0, 7, 12]);
    // Le pad d'un pas redit mène au pas qu'il redit.
    expect(retirer(g, { pas: 12, rangee: 7 - PERC })).toMatchObject({ rang: rangFrappe(PERC, 0) });
  });

  it('suit la lecture dans la miniature du cadre', () => {
    const seule = appliquer(p, {
      op: 'regler',
      adresse: { tranche: BATTERIE, rang: KICK, id: 'fut_jeu.muet' },
      valeur: 1,
    });
    const v = miniature(kit(seule.projet), 17).velocites;
    // Les pas 16 à 31 : la perc y frappe à 19, 24 et 31.
    expect(v.flatMap((x, i) => (x === null || x === 0 ? [] : [16 + i]))).toEqual([19, 24, 31]);
  });

  it('se garde d’une prise : une frappe tombe dans la boucle de son fût', () => {
    const jouee = (note: number, debut: number) => ({ tranche: BATTERIE, note, velocite: 90, debut, fin: debut });
    const prise = capturer(p, BATTERIE, [jouee(PERC, 15), jouee(PERC, 26), jouee(KICK, 27)], 28);
    const apres = appliquer(p, prise!.operation).projet; // eslint-disable-line @typescript-eslint/no-non-null-assertion
    const joue = (f: number, k: number): boolean =>
      valeurParmi(kit(apres).futs[f]?.frappes[k]?.reglages ?? {}, reglage('frappe.actif')) !== 0;
    // 15 est d'un tour d'avant (27 − 12) : oublié ; 26 tombe au pas 2, 27 au pas 11 du kick.
    expect([joue(PERC, 3), joue(PERC, 2), joue(KICK, 11)]).toEqual([false, true, true]);
  });

  it('dit à l’export ce qui dort', () => {
    const seul = (longueur: number): Projet => {
      const x = appliquer(morceau(longueur), { op: 'vider_motif', tranche: BATTERIE }).projet;
      return appliquer(x, { op: 'poser_pas', tranche: BATTERIE, rang: rangFrappe(PERC, 13), pas: [frappe] }).projet;
    };
    expect(fichiersDesPistes(seul(0)).length).toBe(fichiersDesPistes(seul(12)).length + 1);
  });

  it('borne les gestes, et ne double pas avec le motif', () => {
    expect(ceuxQuiPortent(g)).toContain(rangFrappe(PERC, 7));
    expect(bornerLePas(g, [rangFrappe(PERC, 7)], 20)).toBe(4);
    expect(bornerLePas(g, [rangFrappe(KICK, 12)], 20)).toBe(3);
    // Du kick à la perc, le pas 12 n'a pas de place : il s'arrête au fût d'avant.
    expect(bornerLaMontee(g, [rangFrappe(KICK, 12)], -PERC)).toBe(-(PERC - 1));
    for (const apres of [doubler(g, g.pas, 0), allonger(g, g.pas, 32)]) {
      const joue = (f: number, k: number): boolean => g.actif(apres[rangFrappe(f, k)] ?? { reglages: {}, verrous: {} });
      expect([joue(KICK, 16), joue(KICK, 28), joue(PERC, 16), joue(PERC, 23)]).toEqual([true, true, false, false]);
    }
  });

  it('s’allonge sans rien changer à l’oreille, et revient au motif', () => {
    const faire = (l: number): Projet => appliquer(p, bouclerLeFut(g, PERC, l)!).projet; // eslint-disable-line @typescript-eslint/no-non-null-assertion
    const joues = (x: Projet, n: number): number[] => {
      const q = new Partition(x.morceau, kit(x), BATTERIE);
      return Array.from({ length: n }, (_, k) => k).filter((k) => q.notes(k).notes.includes(PERC));
    };
    expect(joues(faire(24), 64)).toEqual(ATTENDU);
    expect(joues(faire(8), 24)).toEqual([0, 7, 8, 15, 16, 23]);
    expect(kit(faire(16)).futs[PERC]?.reglages).not.toHaveProperty('fut_jeu.longueur');
    expect(longueurDuFut(kit(faire(16)), PERC)).toBe(16);
    expect(bouclerLeFut(g, PERC, 12)).toBeNull();
  });

  it('rend le fût au motif quand une idée s’écrit', () => {
    expect(longueurDuFut(kit(appliquer(p, idee(g, 0)).projet), PERC)).toBe(16);
  });
});
