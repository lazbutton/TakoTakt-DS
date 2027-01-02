// Les flèches de la grille, sans fenêtre : les vraies touches (touches.ts), sur le vrai état de l'app. Ce qu'une note traverse
// revient quand elle s'en va, comme à la souris ; chaque appui reste un « défaire ».
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ecriture } from '../../src/interface/bureau/compo/etat.svelte';
import { ligneDe, notes } from '../../src/interface/bureau/compo/loi';
import { commencer, lacher } from '../../src/interface/bureau/compo/souris';
import { touche } from '../../src/interface/bureau/compo/touches';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { idee } from '../../src/interface/bureau/harmonie/idee.svelte';
import { nouveauGeste } from '../../src/interface/composants/gestes';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { appliquer, auMorceau, BATTERIE, dupliquerLaSection, pasDe, projetNeuf, rangDeFrappe, type Operation, type Pas, type Projet } from '../../src/modele'; // prettier-ignore

const [ACCORDS, MELODIE] = [0, 3] as const;
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const note = (n: number, force = 100): Pas => pasDe({ 'pas.actif': 1, 'pas.note': n, 'pas.velocite': force });
const coup = pasDe({ 'frappe.actif': 1 });
const poser = (tranche: number, rang: number, ...pas: readonly Pas[]): Operation => ({ op: 'poser_pas', tranche, rang, pas }); // prettier-ignore
/** Une mélodie aux pas 1 et 3, sur deux lignes ; deux accords de forces différentes ; deux fûts au même pas. */
const MORCEAU = faire(
  projetNeuf('Essai'),
  { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.suit' }, valeur: 0 },
  poser(MELODIE, 0, note(60), pasDe({}), note(64, 50)),
  poser(ACCORDS, 0, note(60, 60), pasDe({}), note(60, 110)),
  poser(BATTERIE, rangDeFrappe(0, 0), coup),
  poser(BATTERIE, rangDeFrappe(1, 0), coup),
);

const vue = () => {
  const v = ecriture.vue;
  if (v === null) throw new Error('rien à voir');
  return v;
};
const lu = (): string => notes(vue()).map((x) => `${x.k}:${x.hauteur}×${x.velocite}`).join(' '); // prettier-ignore
const appuyer = (key: string, plus: Partial<KeyboardEvent> = {}): void => {
  touche({ key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, repeat: false, ...plus } as KeyboardEvent); // prettier-ignore
};
/** Un clic sur une note, sans la tirer : il la prend. */
function cliquerSur(k: number, hauteur: number): void {
  const haut = ecriture.haut(vue(), 12);
  const ou = { k: k + 0.1, l: ligneDe(vue(), haut, hauteur) + 0.5, force: 0.7 };
  const numero = nouveauGeste();
  commencer({ v: vue(), lignes: 12, haut, bout: 0.3 }, ou, numero, { maj: false, alt: false, cmd: false, x: 0, y: 0, dx: 0, dy: 0, sens: null, numero }); // prettier-ignore
  lacher(false);
}
async function ouvrir(p: Projet, tranche: number, lieu: 'compo' | 'compose' = 'compo'): Promise<void> {
  expect(await atelier.ouvrirImporte(p)).toBe(true);
  bureau.aller(lieu);
  if (lieu === 'compose') compose.montrer(1);
  bureau.choisir(tranche);
  ecriture.prendre([0], true);
}

let fins: (() => void)[] = [];
beforeEach(() => {
  const pont = new FauxPont();
  pont.reponse = 'abandonner';
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont }));
  fins = [atelier.brancher(pont), magasin.brancher(pont)];
  pont.demarrer();
});
afterEach(() => {
  for (const f of fins) f();
  vi.unstubAllGlobals();
});

it('→ trois fois : la note traversée revient, et chaque appui se défait seul', async () => {
  await ouvrir(MORCEAU, MELODIE);
  const suite = [lu()];
  for (let i = 0; i < 3; i++) {
    appuyer('ArrowRight');
    suite.push(lu());
  }
  expect(suite).toEqual(['0:60×100 2:64×50', '1:60×100 2:64×50', '2:60×100', '2:64×50 3:60×100']);
  expect(ecriture.sel).toEqual([3]);
  for (const avant of suite.slice(0, 3).toReversed()) {
    atelier.annuler();
    expect(lu()).toBe(avant);
  }
});

it('→ tenue : elle revient aussi, et le tout ne fait qu’un « défaire »', async () => {
  await ouvrir(MORCEAU, MELODIE);
  const avant = lu();
  for (let i = 0; i < 3; i++) appuyer('ArrowRight', { repeat: i > 0 });
  expect(lu()).toBe('2:64×50 3:60×100');
  atelier.annuler();
  expect(lu()).toBe(avant);
});

it('dans une section de COMPOSE, et sur une idée qu’on n’a pas gardée', async () => {
  await ouvrir(faire(MORCEAU, dupliquerLaSection(MORCEAU, 0)), MELODIE, 'compose');
  expect(atelier.projet.morceau.reglages[auMorceau('morceau.nb_scenes').id]).toBeGreaterThan(1);
  for (let i = 0; i < 3; i++) appuyer('ArrowRight');
  expect(lu()).toBe('2:64×50 3:60×100');

  await ouvrir(MORCEAU, MELODIE);
  idee.proposer(MELODIE, 0, poser(MELODIE, 4, note(67)));
  ecriture.prendre([0], true);
  const ecrit = atelier.projet;
  for (let i = 0; i < 3; i++) appuyer('ArrowRight');
  expect(lu()).toBe('2:64×50 3:60×100 4:67×100');
  expect(atelier.projet).toBe(ecrit);
  idee.revenir();
});

it('↓ sur un kit : le coup traversé revient', async () => {
  await ouvrir(MORCEAU, BATTERIE);
  appuyer('ArrowDown');
  expect(notes(vue()).map((x) => x.hauteur)).toEqual([1]);
  appuyer('ArrowDown');
  expect(notes(vue()).map((x) => x.hauteur)).toEqual([1, 2]);
});

it('↑ jusqu’au bout puis ↓ : les forces des accords gardent leur écart, sans appuis perdus', async () => {
  await ouvrir(MORCEAU, ACCORDS);
  ecriture.prendre([0, 2], true);
  const forces = (): number[] => notes(vue()).map((x) => x.velocite);
  for (let i = 0; i < 40; i++) appuyer('ArrowUp');
  const [haut] = forces();
  expect(forces()).toEqual([haut, haut]);
  appuyer('ArrowDown');
  expect(forces()[0]).toBeLessThan(haut ?? 0);
  for (let i = 0; i < 40 && (forces()[0] ?? 0) > 60; i++) appuyer('ArrowDown');
  expect(forces()).toEqual([60, 110]);
});

it('ce qu’on a posé reste posé : reprise, ou réglée entre-temps, la note repart d’où elle est', async () => {
  await ouvrir(MORCEAU, MELODIE);
  appuyer('ArrowRight');
  appuyer('ArrowRight');
  appuyer('Escape');
  cliquerSur(2, 60);
  expect(ecriture.sel).toEqual([2]);
  appuyer('ArrowRight');
  expect(lu()).toBe('3:60×100');
  // Une flèche, puis un réglage de la même note : il reste.
  atelier.regler({ tranche: MELODIE, rang: 3, id: 'pas.velocite' }, 40, 9_000_001);
  appuyer('ArrowRight');
  expect(lu()).toBe('4:60×40');
});
