// Ce qu'on entend après un geste de la carte (S820) : tout ce qui n'a pas été ôté joue comme avant, ou l'écran le dit. Les vrais
// gestes, devant un faux moteur ; le témoin ne se sert d'aucune loi de l'app : il lit dans le projet chaque pas et chaque accord,
// comme le moteur (Sequenceur::accord_a, pas_de et condition_tenue, moteur/src/sequence/sequenceur.cpp).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { allonger, dupliquer, menuDeLaSection, ranger, retirer } from '../../src/interface/bureau/compose/carte/gestes.svelte'; // prettier-ignore
import { dit } from '../../src/interface/bureau/compose/ligne/dit.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { appliquer, auMorceau, detacher, lesSections, pasDe, projetNeuf, rangDeFrappe, valeurDe, type Operation, type Projet } from '../../src/modele'; // prettier-ignore
import { Hasard } from '../../src/modele/essais/hasard';

const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});

interface Voulu {
  /** Ce que durent les accords, en temps ; les sections, en mesures ; les motifs des deux premiers bras, en pas. */
  readonly accords: readonly number[];
  readonly sections: readonly number[];
  readonly motifs: readonly [number, number];
  readonly repart?: number;
  /** La condition d'un pas sur trois du deuxième bras. */
  readonly condition?: number;
}
/** Chaque pas a sa force à lui, chaque accord sa fondamentale : deux instants différents ne se confondent pas. */
function morceau({ accords, sections, motifs, repart = 0, condition = 0 }: Voulu): Projet {
  const pas = (n: number, c: number) =>
    Array.from({ length: n }, (_, k) =>
      pasDe({ 'pas.actif': 1, 'pas.velocite': 1 + k, ...(c > 0 && k % 3 === 0 ? { 'pas.condition': c } : {}) }),
    );
  return faire(
    projetNeuf('entendu'),
    regler('morceau.nb_accords', accords.length),
    ...accords.flatMap((d, k) => [regler('accord.duree', d, k), regler('accord.fondamentale', k % 12, k)]),
    regler('morceau.nb_scenes', sections.length),
    ...sections.map((m, k) => regler('scene.cycle', m, k)),
    ...motifs.flatMap((n, tranche): Operation[] => [
      { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: n },
      { op: 'poser_pas', tranche, rang: 0, pas: pas(n, tranche === 1 ? condition : 0) },
    ]),
    regler('morceau.repart', repart),
  );
}

/** Tel que le moteur compte une condition ; « tour » : le passage de la boucle depuis le départ de la section. */
function tient(c: number, tour: number, dernier: boolean): boolean {
  if (c === 0 || c === 5) return true;
  if (c === 1) return tour === 0;
  if (c === 2) return tour !== 0;
  if (c === 3) return dernier;
  if (c === 4) return false;
  const [sur, le] = c < 8 ? [2, c - 6] : c < 11 ? [3, c - 8] : c < 15 ? [4, c - 11] : [8, c - 15];
  return tour % sur === le;
}
/** Ce qu'on entend, section par section, double croche par double croche : l'accord, d'où il est parti, et le pas de chaque bras
 * qui y joue. « muets » : rien à y entendre. */
function entendu(p: Projet): string[][] {
  const v = (id: string, rang = 0): number => valeurDe(p, auMorceau(id as Parameters<typeof auMorceau>[0], rang));
  const repart = v('morceau.repart') !== 0;
  let debut = 0;
  return Array.from({ length: v('morceau.nb_scenes') }, (_, s) => {
    const suite = v('scene.suite', s);
    const nombre = v(suite === 0 ? 'morceau.nb_accords' : `morceau.nb_accords_${'abcdefghijklmnop'[suite]}`);
    const durees = Array.from({ length: nombre }, (_, k) => 4 * v('accord.duree', suite * 16 + k));
    const total = durees.reduce((a, b) => a + b, 0);
    const pas = 16 * v('scene.cycle', s);
    const ou = debut;
    debut += pas;
    return Array.from({ length: pas }, (_, t) => {
      const joue = [0, 1].filter((b) => v(b === 0 ? 'scene.accords' : 'scene.basse', s) !== 0);
      if (joue.length === 0) return '';
      let reste = (suite !== 0 || repart ? t : ou + t) % total;
      let k = 0;
      while (reste >= (durees[k] ?? Infinity)) reste -= durees[k++] ?? 0;
      const la = JSON.stringify(Object.entries(p.morceau.accords[suite * 16 + k] ?? {}).filter(([id]) => id !== 'accord.duree')); // prettier-ignore
      const bras = joue.map((b) => {
        const n = valeurDe(p, { tranche: b, rang: 0, id: 'motif.longueur' });
        const x = p.pistes[b]?.pas[((repart ? t : ou + t) % n) | 0]?.reglages ?? {};
        return tient(Number(x['pas.condition'] ?? 0), Math.floor(t / n), t + n >= pas)
          ? (x['pas.velocite'] ?? 100)
          : 'x';
      });
      return `${la} ${reste} ${bras.join(' ')}`;
    });
  });
}
/** D'où vient chaque section d'après : sa section d'avant, et la double croche où elle y commence. */
type DOu = readonly (readonly [section: number, de: number])[];
/** Tout ce qui reste s'entend-il comme avant ? */
function commeAvant(avant: string[][], apres: string[][], dOu: DOu): boolean {
  expect(apres.length).toBe(dOu.length);
  return dOu.every(([s, de], i) => {
    const [la, ici] = [(avant[s] ?? []).slice(de), apres[i] ?? []];
    return ici.slice(0, la.length).every((x, t) => x === la[t]);
  });
}

const fins: (() => void)[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  const pont = new FauxPont();
  fins.push(atelier.brancher(pont), magasin.brancher(pont));
  pont.demarrer();
});
afterEach(() => {
  while (atelier.aAnnuler !== null) atelier.annuler();
  for (const f of fins.splice(0)) f();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function ouvrir(p: Projet): Promise<void> {
  while (atelier.aAnnuler !== null) atelier.annuler();
  expect(await atelier.nouveau(() => Promise.resolve(p))).toBe(true);
  compose.choisir(0);
  dit.dire(null);
}
/** Le clic droit sur cette section, là (de 0 à 1) : la mesure où il propose de couper, et le geste. */
function coupe(k: number, u: number): { readonly garde: number; faire(): void } {
  const c = { x: 0, l: 1000, w: 1000 };
  const ligne = menuDeLaSection(k, c)({ x: u * 1000 } as never).find((l) => l.mot.startsWith('CUT'));
  return { garde: Number(/BAR (\d+)/.exec(ligne?.mot ?? '')?.[1]) - 1, faire: () => void ligne?.faire() };
}
const moitie = (k: number): void => void menuDeLaSection(k, { x: 0, l: 1000, w: 1000 })().find((l) => l.mot === 'HALF AS LONG')?.faire(); // prettier-ignore

const QUATRE = [4, 4, 4, 4] as const;
const repart = (): number => valeurDe(atelier.projet, auMorceau('morceau.repart'));

describe('couper', () => {
  it.each([0, 1])('à une mesure qui n’est pas le début d’une boucle, repart à %i', async (r) => {
    const p = morceau({ accords: QUATRE, sections: [8, 8, 4], motifs: [16, 64], repart: r });
    await ouvrir(p);
    const c = coupe(1, 6 / 8);
    c.faire();
    expect(lesSections(atelier.projet).map((s) => s.mesures)).toEqual([8, c.garde, 8 - c.garde, 4]);
    expect(commeAvant(entendu(p), entendu(atelier.projet), [[0, 0], [1, 0], [1, 16 * c.garde], [2, 0]])).toBe(true); // prettier-ignore
    expect(dit.mot).toBeNull();
    // Là où l'on a cliqué si cela se peut ; sinon à la reprise la plus proche.
    expect(c.garde).toBe(r === 0 ? 6 : 4);
  });
});

describe('couper sous un kit', () => {
  it('chaque fût compte sa longueur ; celui que la section coupe ne compte pas', async () => {
    const frappes = Array.from({ length: 48 }, (_, k) => pasDe({ 'frappe.actif': k === 20 ? 1 : 0 }));
    const p = faire(
      morceau({ accords: [4], sections: [8], motifs: [16, 16], repart: 1 }),
      { op: 'regler', adresse: { tranche: 4, rang: 2, id: 'fut_jeu.longueur' }, valeur: 48 },
      { op: 'poser_pas', tranche: 4, rang: rangDeFrappe(2, 0), pas: frappes },
    );
    await ouvrir(p);
    expect(coupe(0, 0.5).garde).toBe(3);
    await ouvrir(faire(p, regler('scene.fut3', 0)));
    expect(coupe(0, 0.5).garde).toBe(4);
  });
});

describe('raccourcir, allonger, ranger, ôter dans un morceau d’avant', () => {
  const p = morceau({ accords: QUATRE, sections: [4, 8, 4, 6], motifs: [16, 32] });
  it.each<[string, () => void, DOu]>([
    [
      'HALF AS LONG',
      () => moitie(0),
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    ],
    [
      'le bord tiré',
      () => [5, 6, 7].forEach((n) => allonger(0, n, 7)),
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    ],
    [
      'ranger',
      () => ranger(3, 0),
      [
        [3, 0],
        [0, 0],
        [1, 0],
        [2, 0],
      ],
    ],
    [
      'retirer',
      () => retirer(0),
      [
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    ],
    [
      'copier',
      () => dupliquer(3, 1),
      [
        [0, 0],
        [3, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    ],
  ])('%s : les autres sections jouent comme avant', async (_, geste, dOu) => {
    // prettier-ignore
    await ouvrir(p);
    geste();
    expect(commeAvant(entendu(p), entendu(atelier.projet), dOu)).toBe(true);
    expect(dit.mot).toBeNull();
    atelier.annuler();
    expect(atelier.projet).toEqual(p);
  });
  it('rien à changer à la façon de compter quand le geste tombe juste', async () => {
    await ouvrir(p);
    allonger(0, 8);
    expect(commeAvant(entendu(p), entendu(atelier.projet), [[0, 0], [1, 0], [2, 0], [3, 0]])).toBe(true); // prettier-ignore
    expect(repart()).toBe(0);
  });
});

describe('quand ce n’est pas possible', () => {
  it('l’écran le dit, et nomme celle qui change ; il se tait dès que le bord revient où tout va bien', async () => {
    // La deuxième section commence au milieu du motif du morceau : rien ne peut le garder si elle glisse d'une mesure.
    const p = morceau({ accords: QUATRE, sections: [5, 8], motifs: [16, 64] });
    await ouvrir(p);
    allonger(0, 6, 9);
    expect(commeAvant(entendu(p), entendu(atelier.projet), [[0, 0], [1, 0]])).toBe(false); // prettier-ignore
    expect(dit.mot).toBe('SECTION 2 NOW STARTS ELSEWHERE IN ITS LOOP');
    for (const n of [7, 8, 9]) allonger(0, n, 9);
    expect(dit.mot).toBeNull();
    expect(commeAvant(entendu(p), entendu(atelier.projet), [[0, 0], [1, 0]])).toBe(true); // prettier-ignore
  });
  it('une section d’un seul tour de boucle se coupe où l’on a cliqué, et la ligne le dit', async () => {
    const p = morceau({ accords: QUATRE, sections: [4, 4], motifs: [16, 64], repart: 1 });
    await ouvrir(p);
    const c = coupe(0, 0.25);
    expect(c.garde).toBe(1);
    c.faire();
    expect(dit.mot).toBe('SECTION 2 NOW STARTS ELSEWHERE IN ITS LOOP');
  });
  it('un pas qui ne joue qu’au premier tour : la coupe l’y ferait rejouer, elle le dit', async () => {
    const p = morceau({ accords: QUATRE, sections: [8], motifs: [16, 16], condition: 1 });
    await ouvrir(p);
    coupe(0, 0.5).faire();
    expect(dit.mot).not.toBeNull();
  });
});

describe('au hasard', () => {
  it('seize cents gestes : tout ce qui reste s’entend comme avant, ou la ligne le dit ; et tout se défait', async () => {
    const h = new Hasard(8201);
    const faits = { juste: 0, dit: 0, pourRien: 0 };
    for (let i = 0; i < 250; i++) {
      // Un morceau sur deux a des longueurs qui vont ensemble, comme on en écrit ; l'autre, n'importe lesquelles.
      const sage = i % 2 === 0;
      const un = (l: readonly number[]): number => l[h.entier(l.length)] ?? 1;
      const pas = sage ? [16, 32, 64] : [16, 24, 32, 48, 64];
      let p = morceau({
        accords: sage ? un([0, 1]) === 0 ? [4, 4, 4, 4] : [8, 8] : Array.from({ length: 1 + h.entier(5) }, () => 1 + h.entier(8)), // prettier-ignore
        sections: Array.from({ length: 2 + h.entier(4) }, () => (sage ? un([4, 8, 8, 16]) : 1 + h.entier(12))),
        motifs: [un(pas), un(pas)],
        repart: h.entier(2),
        condition: h.entier(4) === 0 ? 1 + h.entier(22) : 0,
      });
      const combien = (): number => lesSections(atelier.projet).length;
      if (h.entier(3) === 0) p = faire(p, detacher(p, 1));
      if (h.entier(3) === 0) p = faire(p, regler('scene.basse', 0, 1));
      await ouvrir(p);
      for (let g = 0; g < 8; g++) {
        const avant = atelier.projet;
        const n = combien();
        const k = h.entier(n);
        const m = lesSections(avant)[k]?.mesures ?? 1;
        const dOu: (readonly [number, number])[] = Array.from({ length: n }, (_, s) => [s, 0]);
        const sorte = h.entier(6);
        dit.dire(null);
        if (sorte === 0) {
          const c = coupe(k, h.entier(100) / 100);
          if (Number.isNaN(c.garde)) continue;
          c.faire();
          dOu.splice(k + 1, 0, [k, 16 * c.garde]);
          expect(lesSections(atelier.projet)[k]?.mesures).toBe(c.garde);
        } else if (sorte === 1) moitie(k);
        else if (sorte === 2) for (const x of [1, 2, 3]) allonger(k, m + (k % 2 === 0 ? x : -x), 1000 * i + g);
        else if (sorte === 3) {
          const vers = h.entier(n);
          ranger(k, vers);
          dOu.splice(vers, 0, ...dOu.splice(k, 1));
        } else if (sorte === 4) {
          if (n < 2) continue;
          retirer(k);
          dOu.splice(k, 1);
        } else {
          if (n >= 16) continue;
          const rang = h.entier(n + 1);
          dupliquer(k, rang);
          dOu.splice(rang, 0, [k, 0]);
        }
        if (atelier.projet === avant) continue;
        // (Un « Last » joue au dernier tour : allonger ou raccourcir le déplace, c'est ce qu'il veut dire.)
        const last = sorte < 3 && sorte > 0 && atelier.projet.pistes[1]?.pas[0]?.reglages['pas.condition'] === 3;
        const pareil = last || commeAvant(entendu(avant), entendu(atelier.projet), dOu);
        const ou = `morceau ${i}, geste ${g} (${sorte})`;
        if (dit.mot === null) expect(pareil, ou).toBe(true);
        faits[dit.mot === null ? 'juste' : pareil ? 'pourRien' : 'dit']++;
        if (h.entier(3) === 0) {
          const apres = atelier.projet;
          atelier.annuler();
          expect(atelier.projet, ou).toEqual(avant);
          atelier.refaire();
          expect(atelier.projet, ou).toEqual(apres);
        }
      }
    }
    expect(faits.juste).toBeGreaterThan(1000);
    expect(faits.dit).toBeGreaterThan(50);
    // (Une boucle trop longue pour la section change sans qu'on l'y entende : rare.)
    expect(faits.pourRien).toBeLessThan(40);
  }, 60_000);
});
