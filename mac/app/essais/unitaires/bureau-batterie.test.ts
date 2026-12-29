// La grille d'un kit sur le Mac (S611), sans écran : poser, pousser d'un fût à l'autre, copier, doubler, un fût plus court
// que les autres ; et ce que la grille montre d'Energy et d'un fill, écrit tel quel, contre le vrai moteur : les deux
// rendus doivent être les mêmes, octet pour octet. Dans l'app : essais/app/bureau-batterie.test.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  caseDe,
  coller,
  copier,
  dedans,
  enUne,
  faireMesures,
  futDe,
  lue,
  mettre,
  notes,
  oter,
  pasDe,
  poser,
  pousseeDe,
  pousser,
  rangDe,
  regler,
  toutesLesCases,
  versCela,
  voir,
  type Motif,
  type Vue,
} from '../../src/interface/bureau/compo/loi';
import {
  compiler,
  fillDeLaMesure,
  jeuDuKit,
  PAS_VIDE,
  pasEcrit,
  type Contexte,
  type Operation,
  type Projet,
} from '../../src/modele';
import { MOTEUR } from '../app/lancer';
import { laDemoReprise, projetFait, regle } from '../app/parcours';

const KIT = 4;
const [KICK, SNARE, HAT, TOM] = [0, 1, 2, 5] as const;
const vierge = (...plus: Operation[]): Projet =>
  projetFait(laDemoReprise(), [{ op: 'vider_motif', tranche: KIT }, regle(KIT, 'motif.longueur', 16), ...plus]);
const vue = (p: Projet, depart = 0): Vue => {
  const v = voir(p, KIT, depart);
  if (v?.sorte !== 'kit') throw new Error('pas un kit');
  return v;
};
const avec = (v: Vue, motif: Motif | null): Vue => ({ ...v, motif: motif ?? [] });
const pleine = (v: Vue, ...l: [f: number, k: number][]): Vue =>
  l.reduce((x, [f, k]) => avec(x, poser(x, caseDe(f, k), f)), v);
const dit = (v: Vue): string => notes(v).map((x) => `${x.hauteur}.${x.k}`).join(' '); // prettier-ignore
const ecrire = (p: Projet, v: Vue, motif: Motif): Projet => {
  const o = enUne('x', versCela(v, v.motif, motif));
  return o === null ? p : projetFait(p, [o]);
};

describe('écrire un kit', () => {
  const v = pleine(vue(vierge()), [KICK, 0], [SNARE, 4], [HAT, 4], [KICK, 8]);
  it('une case par fût et par pas ; deux fûts au même pas ne se gênent pas', () => {
    expect(dit(v)).toBe('0.0 0.8 1.4 2.4');
    expect([futDe(caseDe(SNARE, 4)), pasDe(caseDe(SNARE, 4))]).toEqual([SNARE, 4]);
    expect(dit(avec(v, oter(v, [caseDe(SNARE, 4)])))).toBe('0.0 0.8 2.4');
    expect(rangDe(vue(vierge(), 2), caseDe(HAT, 3))).toBe(HAT * 64 + 35);
  });
  it('pousser de côté, et d’un fût à l’autre ; jamais dehors', () => {
    expect(dit(avec(v, pousser(v, [caseDe(SNARE, 4)], 2, 0)))).toBe('0.0 0.8 1.6 2.4');
    const c = caseDe(SNARE, 4);
    expect(dit(avec(v, pousser(v, [c], 0, 1)))).toBe('0.0 0.4 0.8 2.4');
    expect(pousseeDe(v, c, 0, 1)).toBe(caseDe(KICK, 4));
    expect(pousser(v, [caseDe(KICK, 0)], 0, 1)).toBe(null);
    expect(pousser(v, [caseDe(7, 0)], 0, -1)).toBe(null);
    expect(pousser(v, [caseDe(KICK, 8)], 8, 0)).toBe(null);
  });
  it('copier, coller ailleurs : chaque coup reste sur son fût', () => {
    const x = copier(v, [caseDe(SNARE, 4), caseDe(HAT, 4), caseDe(KICK, 8)]);
    if (x === null) throw new Error('rien');
    expect(dit(avec(v, coller(v, x, 10).motif))).toBe('0.0 0.8 0.14 1.4 1.10 2.4 2.10');
    expect(coller(v, x, 13).cs).toEqual([caseDe(SNARE, 13), caseDe(HAT, 13)]);
  });
  it('un rectangle, une force, un roulement ; vider ne touche que la phrase', () => {
    expect(dedans(v, 0, [3, 9], [0, 1])).toEqual([caseDe(KICK, 8), caseDe(SNARE, 4)]);
    const doux = avec(v, regler(v, [caseDe(SNARE, 4)], 'frappe.velocite', -60));
    expect(notes(doux).find((x) => x.hauteur === SNARE)?.velocite).toBe(40);
    const roule = avec(v, mettre(v, [caseDe(SNARE, 4)], 'frappe.roulement', 3));
    expect(notes(roule).find((x) => x.hauteur === SNARE)?.roulement).toBe(3);
    const p = ecrire(vierge(), vue(vierge()), v.motif);
    const b = vue(p, 1);
    const deux = ecrire(p, b, pleine(b, [HAT, 2]).motif);
    const vide = ecrire(deux, vue(deux), oter(vue(deux), toutesLesCases(vue(deux))));
    expect([dit(vue(vide)), dit(vue(vide, 1))]).toEqual(['', '2.2']);
  });
  it('deux mesures : la seconde redit la première, tous fûts compris', () => {
    expect(dit(faireMesures(v, 2).v)).toBe('0.0 0.8 0.16 0.24 1.4 1.20 2.4 2.20');
  });
  it('un fût plus court recommence ; on y touche le pas qu’il redit', () => {
    const p = vierge(regle(KIT, 'fut_jeu.longueur', 6, HAT));
    const x = pleine(vue(p), [HAT, 1], [HAT, 5], [KICK, 9]);
    expect(dit(x)).toBe('0.9 2.1 2.5');
    expect([lue(x, HAT, 7), lue(x, KICK, 7)]).toEqual([caseDe(HAT, 1), caseDe(KICK, 7)]);
    expect(pousser(x, [caseDe(HAT, 5)], 1, 0)).toBe(null);
    // Un fût plus long que le motif : la grille va jusqu'à son bout.
    expect(vue(vierge(regle(KIT, 'fut_jeu.longueur', 24, HAT))).n).toBe(32);
  });
});

describe('Energy et Fill : ce que montre la grille est ce que joue le moteur', () => {
  const DOSSIER = join(import.meta.dirname, '../../../build/essais-app', `bureau-batterie-${process.pid}`);
  afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
  function rendre(p: Projet, mesures: number): Buffer {
    mkdirSync(DOSSIER, { recursive: true });
    const ou = join(DOSSIER, 'x.wav');
    execFileSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--mesures', String(mesures)], {
      input: Buffer.concat(compiler(p).map((m) => coder(m))),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return readFileSync(ou);
  }
  /** Le kit seul, et de quoi se tromper : des forces qui diffèrent, une variation qui n'est pas la première. */
  const seul = (depart: number, longueur: number, ...plus: Operation[]): Projet => {
    const p = projetFait(laDemoReprise(), [
      ...[0, 1, 2, 3].map((t) => ({ op: 'retirer_piste', tranche: t }) as const),
      { op: 'vider_motif', tranche: KIT },
      regle(KIT, 'motif.longueur', longueur),
      regle(KIT, 'motif.depart', depart),
      regle(KIT, 'motif.humain', 0),
    ]);
    const v = vue(p, depart);
    const m = pleine(v, [KICK, 0], [KICK, 4], [KICK, 8], [KICK, 11], [SNARE, 4], [SNARE, 12], [HAT, 0], [HAT, 2], [HAT, 3], [HAT, 7], [HAT, 10], [HAT, 15], [4, 12], [6, 5]); // prettier-ignore
    const forces = notes(m).reduce((x, n, i) => avec(x, regler(x, [n.c], 'frappe.velocite', -((i * 17) % 60))), m);
    const redite = longueur > 16 ? faireMesures({ ...forces, n: 16, lus: 16, longueurs: Array<number>(8).fill(16) }, longueur / 16).motif : forces.motif; // prettier-ignore
    return projetFait(ecrire(p, v, redite), plus);
  };
  /** Ce que montre la grille, écrit coup par coup, sans énergie ni fill. */
  function commeMontre(p: Projet, depart: number, contexte: Contexte): Projet {
    const { futs } = jeuDuKit(p, KIT, { ...contexte, variation: depart });
    const longueur = p.pistes[KIT]?.motif['motif.longueur'] ?? 16;
    const operations = futs.flatMap((l, f) =>
      l.slice(0, Number(longueur)).map((j, k): Operation => {
        const joue = j !== null && j.genre !== 'retire';
        const pas = joue ? { ...PAS_VIDE, reglages: { 'frappe.actif': 1, 'frappe.velocite': j.force, 'frappe.roulement': j.coups } } : PAS_VIDE; // prettier-ignore
        return { op: 'poser_pas', tranche: KIT, rang: f * 64 + pasEcrit(depart, k), pas: [pas] };
      }),
    );
    return projetFait(p, [...operations, regle(KIT, 'motif.energie', 0), regle(KIT, 'motif.relance', 0)]);
  }

  it.each([
    [-50, 0],
    [-31, 2],
    [-8, 1],
    [13, 2],
    [37, 0],
    [50, 3],
  ])('énergie %i, depuis la variation %i : les mêmes octets', (energie, depart) => {
    const p = seul(depart, 16, regle(KIT, 'motif.energie', energie));
    const montre = commeMontre(p, depart, { scene: 0 });
    const [a, b] = [rendre(p, 2), rendre(montre, 2)];
    expect(a.length).toBeGreaterThan(100_000);
    expect(a.equals(b)).toBe(true);
    // Et l'énergie change bien quelque chose : sans elle, ce n'est pas le même son.
    expect(a.equals(rendre(projetFait(p, [regle(KIT, 'motif.energie', 0)]), 2))).toBe(false);
  });
  it('un fill toutes les quatre mesures : les mêmes octets', () => {
    // Le tom d'un fill change de hauteur, ce qu'une frappe n'écrit pas toute seule : il se tait des deux côtés.
    const p = seul(0, 64, regle(KIT, 'motif.relance', 1), regle(KIT, 'fut_jeu.muet', 1, TOM));
    const fill = fillDeLaMesure(p, KIT, 3, 3);
    expect(fill).toMatchObject({ rang: 0, debut: 56, fin: 64 });
    const a = rendre(p, 4);
    expect(a.equals(rendre(commeMontre(p, 0, { scene: 0, fill }), 4))).toBe(true);
    expect(a.equals(rendre(commeMontre(p, 0, { scene: 0 }), 4))).toBe(false);
  });
});
