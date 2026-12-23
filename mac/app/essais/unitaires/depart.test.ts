// Le départ et la reprise (S68), sans écran : les derniers morceaux lus sans changer leur ordre, quand le départ
// s'ouvre, le morceau de la DS entendu en entier, et ce qui arrive de chaque piste.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { NOMBRES } from '../../src/gen/registre';
import { arrivees, BARRES, enBarres, toutEntendre } from '../../src/interface/feuilles/importer/arrivees';
import { auLancement, rechargee } from '../../src/interface/feuilles/depart/ouvrir';
import {
  aLire,
  decrire,
  lireLesRecents,
  montres,
  permutation,
  quand,
  vignetteDe,
  type Morceau,
  type RecentDate,
} from '../../src/interface/feuilles/depart/recents';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { appliquer, BATTERIE, ecrireProjet, importerProjet, lireIndex, projetNeuf, valeurDe } from '../../src/modele';
import type { Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));

const r = (nom: string, present = true, modifie?: number): RecentDate => ({
  chemin: `/p/${nom}.atelier`,
  nom,
  present,
  ...(modifie === undefined ? {} : { modifie }),
});
const chemins = (l: readonly string[]): string[] => l.map((c) => c.slice(3, -'.atelier'.length));

describe('les derniers morceaux', () => {
  const tous = [r('a'), r('b', false), r('ouvert'), r('c'), r('d'), r('e'), r('f'), r('g'), r('h')];
  const ouvert = '/p/ouvert.atelier';

  it('six au plus, présents, sauf celui qui est ouvert', () => {
    expect(montres(tous, ouvert).map((x) => x.nom)).toEqual(['a', 'c', 'd', 'e', 'f', 'g']);
  });

  it('les lire un à un, du plus ancien au plus récent, rend l’ordre d’avant', () => {
    const ordre = aLire(tous, ouvert);
    expect(chemins(ordre)).toEqual(['g', 'f', 'e', 'd', 'c', 'ouvert', 'a']);
    // Ce que fait le pont : ce qu'on lit remonte en tête.
    let liste = tous.map((x) => x.chemin);
    for (const c of ordre) liste = [c, ...liste.filter((x) => x !== c)];
    const presents = tous.filter((x) => x.present).map((x) => x.chemin);
    expect(liste.filter((c) => presents.includes(c))).toEqual(presents);
  });

  it('dit quand : aujourd’hui, hier, le jour, l’année si ce n’est pas celle-ci ; rien sans date', () => {
    const maintenant = new Date(2026, 11, 23, 18).getTime();
    expect(quand(new Date(2026, 11, 23, 1).getTime(), maintenant)).toBe(DEPART.aujourdhui);
    expect(quand(new Date(2026, 11, 22, 23).getTime(), maintenant)).toBe(DEPART.hier);
    expect(quand(new Date(2026, 11, 20).getTime(), maintenant)).toBe('20 déc.');
    expect(quand(new Date(2025, 11, 1).getTime(), maintenant)).toBe('1er déc. 2025');
    expect(quand(undefined, maintenant)).toBe('');
  });

  it('les lit par le pont : la liste d’abord, puis chacun ; un projet qui ne se lit pas est dit illisible', async () => {
    const lus: string[] = [];
    const vues: (readonly Morceau[])[] = [];
    const texte = ecrireProjet(projetNeuf('A'));
    await lireLesRecents(
      {
        recents: () => Promise.resolve([r('a'), r('b'), r('c', false)]),
        rouvrir: (chemin) => {
          lus.push(chemin);
          return chemin.endsWith('a.atelier')
            ? Promise.resolve({ ok: true, chemin, nom: 'a', texte })
            : Promise.resolve({ ok: false, raison: 'absent', detail: '' });
        },
      },
      null,
      (m) => vues.push(m),
    );
    expect(chemins(lus)).toEqual(['b', 'a']);
    expect(vues[0]?.map((m) => m.detail)).toEqual([DEPART.enLecture, DEPART.enLecture]);
    expect(vues.at(-1)?.map((m) => m.detail)).toEqual(['120,0 BPM · C majeur', DEPART.illisible]);
    expect(vues.at(-1)?.[0]?.vignette).toHaveLength(16);
  });

  it('un fichier abîmé est dit illisible, sans lever', () => {
    expect(decrire(r('a'), '{"format":"autre"}').detail).toBe(DEPART.illisible);
  });

  it('une miniature suit la musique : la même pour la même, une autre pour d’autres accords', () => {
    const p = projetNeuf('A');
    const autre = appliquer(p, {
      op: 'regler',
      adresse: { tranche: 255, rang: 0, id: 'accord.fondamentale' },
      valeur: 7,
    }).projet;
    expect(vignetteDe(p)).toEqual(vignetteDe(projetNeuf('Autre nom')));
    expect(vignetteDe(autre)).not.toEqual(vignetteDe(p));
    expect(new Set(Array.from({ length: 120 }, (_, n) => permutation(n).join(''))).size).toBe(120);
  });
});

describe('quand le départ s’ouvre', () => {
  it('au lancement de l’app, avec la nouvelle interface ; ni avec l’ancienne, ni sur une page rechargée', () => {
    expect(auLancement(true, true, false)).toBe(true);
    expect(auLancement(true, false, false)).toBe(false);
    expect(auLancement(true, true, true)).toBe(false);
    // La galerie et les essais sans app.
    expect(auLancement(false, true, false)).toBe(false);
    expect(rechargee([{ type: 'reload' }])).toBe(true);
    expect(rechargee([{ type: 'navigate' }])).toBe(false);
    expect(rechargee([])).toBe(false);
  });
});

/** La démo de la DS où l'on a coupé des pistes et des fûts, avec ce nombre de scènes. */
function demo(scenes: number): Projet {
  const d = DEMO as { pistes: { muet: number }[]; batterie: { muet: number; muets: number }; nb_scenes: number };
  const coupee = {
    ...d,
    pistes: d.pistes.map((p, t) => (t === 0 || t === 2 ? { ...p, muet: 1 } : p)),
    batterie: { ...d.batterie, muet: 1, muets: 0b010 },
    nb_scenes: scenes,
  };
  return importerProjet(coupee, DEMO_SDS);
}

const muets = (p: Projet): number[] => [
  ...Array.from({ length: NOMBRES.pistes }, (_, t) => valeurDe(p, { tranche: t, rang: 0, id: 'tranche.muet' })),
  ...[0, 1, 2].map((f) => valeurDe(p, { tranche: BATTERIE, rang: f, id: 'fut_jeu.muet' })),
];

describe('un morceau de la DS repris s’entend en entier', () => {
  it('avec plusieurs scènes, les coupures du fichier sont celles d’une scène : tout est remis à zéro', () => {
    const p = demo(6);
    expect(muets(p)).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
    expect(muets(toutEntendre(p))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('avec une seule scène, les coupures sont les tiennes : le projet ne bouge pas', () => {
    const p = demo(1);
    expect(toutEntendre(p)).toBe(p);
  });
});

describe('ce qui arrive de chaque piste', () => {
  const p = importerProjet(DEMO, DEMO_SDS);

  it('tels quels : le même son, la batterie de la DS', () => {
    const l = arrivees(p, INDEX, false);
    expect(l.map((x) => x.piste)).toEqual(['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie']);
    for (const x of l.slice(0, BATTERIE)) expect(x.apres).toBe(x.avant);
    expect(l[BATTERIE]?.apres).toBe(REPRENDRE.kitDs);
    expect(l.every((x) => !x.pousse)).toBe(true);
    // Chaque piste montre la forme de son son d'usine, même réglé depuis (« d'après Reese »).
    expect(l.filter((x) => x.forme.length === BARRES)).toHaveLength(5);
    // La batterie montre son motif.
    expect(l[BATTERIE]?.forme).toHaveLength(BARRES);
  });

  it('poussés : la version poussée de chaque son d’usine, sa forme ; la batterie reste', () => {
    const l = arrivees(p, INDEX, true);
    expect(l.slice(0, BATTERIE).every((x) => x.pousse && x.forme.length === BARRES)).toBe(true);
    expect(l[BATTERIE]?.pousse).toBe(false);
  });

  it('une forme de 44 colonnes tient en 22 barres, sans perdre ses crêtes', () => {
    const forme = Array.from({ length: 44 }, (_, i) => (i === 3 ? 100 : 10));
    expect(enBarres(forme)).toEqual([10, 100, ...new Array<number>(20).fill(10)]);
    expect(enBarres([])).toEqual(new Array<number>(22).fill(0));
  });
});
