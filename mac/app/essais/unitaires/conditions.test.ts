// Les pas qui ne jouent pas à chaque tour (S721), vus de l'app : ce que la DS en garde, combien de temps un bras imprimé
// fige, et les fills d'un kit.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { appliquer, lireProjet, type Operation, type Projet } from '../../src/modele';
import { CONDITIONS, joueAuPassage, joueDAbord, passageDans, toursDe } from '../../src/modele/conditions';
import { jeuDuKit } from '../../src/modele/futs/jeu';
import { impulsionsDuBras, pourquoiPasImprimer, projetAImprimer } from '../../src/modele/imprimer';
import { versDs } from '../../src/modele/versDs';

const [BASSE, KIT] = [1, 4];
const lu: Projet = lireProjet(
  readFileSync(join(import.meta.dirname, '../../../contrats/vecteurs/projets/v8_imprime.atelier'), 'utf8'),
);
const faire = (p: Projet, ...l: readonly (readonly [number, number, IdReglage, number])[]): Projet =>
  l.reduce((q, [tranche, rang, id, valeur]) => {
    const o: Operation = { op: 'regler', adresse: { tranche, rang, id }, valeur };
    return appliquer(q, o).projet;
  }, p);
const [LE_3_DE_4, LE_1_DE_3, LE_8_DE_8] = [13, 8, 22];
/** Un pas de basse au début, qui joue ainsi. */
const basse = (p: Projet, condition: number): Projet =>
  faire(p, [BASSE, 0, 'pas.actif', 1], [BASSE, 0, 'pas.condition', condition]);

it('les choix du registre se relisent', () => {
  expect(CONDITIONS).toEqual({ toujours: 0, premier: 1, pasPremier: 2, dernier: 3, fill: 4, horsFill: 5 });
  expect([0, LE_3_DE_4, LE_1_DE_3, LE_8_DE_8].map(toursDe)).toEqual([1, 4, 3, 8]);
  expect(Array.from({ length: 23 }, (_, c) => c).filter(joueDAbord)).toEqual([0, 1, 5, 6, 8, 11, 15]);
});

it('la DS joue le premier tour à tous, et on le dit', () => {
  const pertes = (p: Projet, tranche: number) => versDs(p).bras.find((b) => b.tranche === tranche)?.pertes ?? [];
  const muet = faire(lu, [KIT, 0, 'frappe.actif', 0], [KIT, 0, 'frappe.condition', LE_3_DE_4]);
  expect(pertes(muet, KIT)).not.toContain('condition');
  const p = faire(muet, [KIT, 0, 'frappe.actif', 1]);
  expect(pertes(p, KIT)).toContain('condition');
  expect(JSON.stringify(versDs(p).demande)).toBe(JSON.stringify(versDs(muet).demande));
  const premier = faire(p, [KIT, 0, 'frappe.condition', LE_1_DE_3]);
  expect(JSON.stringify(versDs(premier).demande)).not.toBe(JSON.stringify(versDs(muet).demande));
});

it('un bras imprimé fige le cycle de ses conditions, jusqu’à seize mesures', () => {
  const court = faire(lu, [BASSE, 0, 'motif.longueur', 16], ...Array.from({ length: 64 }, (_, k) => [BASSE, k, 'pas.condition', 0] as const)); // prettier-ignore
  const sans = impulsionsDuBras(court, BASSE);
  expect(impulsionsDuBras(basse(court, CONDITIONS.premier), BASSE)).toBe(sans);
  const huit = basse(court, LE_8_DE_8);
  expect(impulsionsDuBras(huit, BASSE) % (8 * 96)).toBe(0);
  expect(impulsionsDuBras(huit, BASSE, false)).toBe(sans);
  // Un tour sur trois et un sur huit, de quatre mesures : bien plus de seize.
  const long = faire(basse(faire(court, [BASSE, 0, 'motif.longueur', 64]), LE_8_DE_8), [BASSE, 1, 'pas.actif', 1], [BASSE, 1, 'pas.condition', LE_1_DE_3]); // prettier-ignore
  expect(pourquoiPasImprimer(long, BASSE)).toBe('long');
});

it('un pas « Fill » s’imprime hors du fill de la batterie', () => {
  const p = faire(basse(lu, CONDITIONS.fill), [KIT, 0, 'motif.relance', 1]);
  expect(projetAImprimer(p, BASSE).pistes[KIT]?.motif['motif.relance']).toBeUndefined();
  expect(projetAImprimer(basse(p, 0), BASSE).pistes[KIT]?.motif['motif.relance']).toBe(1);
});

it('dans un kit, une frappe « Fill » remplace les fills tout faits, et « No fill » se tait pendant', () => {
  const fill = { rang: 0, debut: 8, fin: 16 };
  const p = faire(lu, [KIT, 12, 'frappe.actif', 1], [KIT, 12, 'frappe.condition', CONDITIONS.horsFill]);
  const genres = (q: Projet) =>
    jeuDuKit(q, KIT, { fill })
      .futs.flat()
      .filter((x) => x?.genre === 'fill').length;
  expect(genres(p)).toBeGreaterThan(0);
  const ecrit = faire(p, [KIT, 64 + 8, 'frappe.actif', 1], [KIT, 64 + 8, 'frappe.condition', CONDITIONS.fill]);
  expect(genres(ecrit)).toBe(0);
  const { futs } = jeuDuKit(ecrit, KIT, { fill });
  expect(futs[0]?.[12]).toBeNull();
  expect(futs[1]?.[8]?.genre).toBe('ecrit');
  expect(jeuDuKit(ecrit, KIT).futs[0]?.[12]?.genre).toBe('ecrit');
});

describe('le tour d’un pas, comme le moteur le compte', () => {
  const c = (mot: string): number => reglage('pas.condition').choix?.indexOf(mot) ?? -1;
  // Une boucle de seize pas, dans une scène de quatre mesures partie à la mesure 2.
  const boucle = { debut: 32, fin: 96, longueur: 16, fill: false };
  const joue = (mot: string, ici: number, rang = 0, fill = false): boolean =>
    joueAuPassage(c(mot), passageDans({ ...boucle, ici, fill }, rang));

  it('les tours se comptent depuis le départ de la scène, les pas depuis le début du morceau', () => {
    expect([32, 48, 64, 80].map((ici) => joue('First', ici))).toEqual([true, false, false, false]);
    expect([32, 48, 64, 80].map((ici) => joue('Not first', ici))).toEqual([false, true, true, true]);
    expect([32, 48, 64, 80].map((ici) => joue('Last', ici))).toEqual([false, false, false, true]);
    expect([32, 48, 64, 80].map((ici) => joue('1:2', ici))).toEqual([true, false, true, false]);
    expect([32, 48, 64, 80].map((ici) => joue('3:4', ici))).toEqual([false, false, true, false]);
    // Partie au milieu d'un tour : le pas d'avant le départ et le premier d'après sont tous deux du premier tour.
    expect(passageDans({ ...boucle, debut: 40, ici: 41 }, 12).tour).toBe(0);
    expect(passageDans({ ...boucle, debut: 40, ici: 49 }, 4).tour).toBe(0);
    expect(passageDans({ ...boucle, debut: 40, ici: 49 }, 12).tour).toBe(1);
  });
  it('sans fin connue, « Last » attend ; « Fill » suit le fill', () => {
    expect(joueAuPassage(c('Last'), passageDans({ ...boucle, fin: null, ici: 80 }, 0))).toBe(false);
    expect([joue('Fill', 32), joue('Fill', 32, 0, true), joue('No fill', 32), joue('No fill', 32, 0, true)]).toEqual([false, true, true, false]); // prettier-ignore
    expect(joue('Always', 80)).toBe(true);
  });
});
