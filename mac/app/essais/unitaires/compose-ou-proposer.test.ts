// Où tombent IDEA et SPREAD, sans fenêtre : la mesure qu'on a touchée dans la phrase, d'où qu'elle parte et si longue soit-elle.
// Le témoin est la grille : la mesure de la phrase où ce qu'on entend change.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ecriture } from '../../src/interface/bureau/compo/etat.svelte';
import { auPas, caseDe, futDe, pasDe as pasDeLaCase, toutesLesCases, type Vue } from '../../src/interface/bureau/compo/loi'; // prettier-ignore
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { idee } from '../../src/interface/bureau/harmonie/idee.svelte';
import { motIdee } from '../../src/interface/bureau/harmonie/idee';
import type { Actes, Contexte } from '../../src/interface/bureau/page';
import { poserLEtalement } from '../../src/interface/bureau/panneaux/motif/etaler';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { futs } from '../../src/interface/etat/futs.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { appliquer, BATTERIE, dupliquerLaSection, memePas, pasDe, projetNeuf, rangDeFrappe, type Operation, type Pas, type Projet } from '../../src/modele'; // prettier-ignore

const MELODIE = 3;
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const note = (n: number): Pas => pasDe({ 'pas.actif': 1, 'pas.note': n });
const coup = pasDe({ 'frappe.actif': 1 });
const poser = (tranche: number, rang: number, ...pas: readonly Pas[]): Operation => ({ op: 'poser_pas', tranche, rang, pas }); // prettier-ignore
const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
/** Une phrase de tant de mesures partant de cette lettre, trois notes ou trois coups dans chaque mesure écrite. */
function morceau(mesures: number, depart: number): Projet {
  let p = faire(projetNeuf('Essai'), regler(MELODIE, 'motif.suit', 0));
  for (const t of [MELODIE, BATTERIE])
    p = faire(p, regler(t, 'motif.longueur', 16 * mesures), regler(t, 'motif.depart', depart));
  for (let m = 0; m < 8; m++)
    for (const [i, k] of [0, 4, 10].entries()) {
      p = faire(p, poser(MELODIE, 16 * m + k, note(60 + 2 * i)));
      for (const f of [0, 1]) p = faire(p, poser(BATTERIE, rangDeFrappe(f, 16 * m + k), coup));
    }
  return p;
}

const vue = (): Vue => {
  const v = ecriture.vue;
  if (v === null) throw new Error('rien à voir');
  return v;
};
/** Les mesures de la phrase, comptées de 1, où la grille ne montre plus la même chose ; et sur quels fûts. */
function change(faire: () => void): { mesures: number[]; futs: number[] } {
  const avant = vue();
  faire();
  const apres = vue();
  // Par ce qu'ils disent : dans une section, le motif peut d'abord se recopier.
  const la = toutesLesCases(avant).filter((c) => !memePas(auPas(avant, c).p, auPas(apres, c).p));
  return {
    mesures: [...new Set(la.map((c) => Math.floor(pasDeLaCase(c) / 16) + 1))].sort((a, b) => a - b),
    futs: [...new Set(la.map(futDe))],
  };
}
/** Les lettres où ce qui est écrit change, qu'un fût les lise ou non : sur un kit, l'idée peut ne toucher que des fûts courts. */
function lettres(faire: () => void): number[] {
  const avant = vue().motif;
  faire();
  const la = vue().motif.flatMap((e, w) => (e.p === avant[w]?.p ? [] : [Math.floor(pasDeLaCase(w) / 16)]));
  return [...new Set(la)];
}
/** Ce qu'on peut toucher sur cet écran, par son nom ; le dessin, lui, ne compte pas. */
function cibles(dessiner: (X: Contexte) => void): Map<string, Actes> {
  const la = new Map<string, Actes>();
  const E: unknown = new Proxy(() => 0, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : E), apply: () => E });
  const X = { E, joue: false, cible: (_x: number, _y: number, _l: number, _h: number, a: Actes) => la.set(a.nom, a) };
  dessiner(X as unknown as Contexte);
  return la;
}
const IDEA = (): void =>
  cibles((X) => motIdee(X, 0, 30))
    .get('IDEA')
    ?.faire?.({} as never);
const SPREAD = (): void =>
  cibles((X) => poserLEtalement(X, 0, 0, null as never))
    .get('HITS')
    ?.faire?.({} as never);

async function ouvrir(p: Projet, tranche: number, c: number): Promise<void> {
  expect(await atelier.ouvrirImporte(p)).toBe(true);
  bureau.aller('compo');
  bureau.choisir(tranche);
  ecriture.toucher(c);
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
  idee.revenir();
  futs.choisir(0);
  for (const f of fins) f();
  vi.unstubAllGlobals();
});

// De A, C, E et H ; de une à huit mesures. C'est la phrase de huit partant de C qui tombait quatre mesures trop loin.
const PHRASES = [1, 2, 4, 8].flatMap((n) => [0, 2, 4, 7].map((d) => [n, d] as const));
describe.each([
  ['IDEA', IDEA],
  ['SPREAD', SPREAD],
] as const)('%s tombe dans la mesure touchée', (_, proposer) => {
  it.each(PHRASES)('%i mesures, partant de la lettre %i', async (n, depart) => {
    for (let m = 1; m <= n; m++) {
      await ouvrir(morceau(n, depart), MELODIE, 16 * (m - 1) + 5);
      expect(change(proposer).mesures, `mesure ${m}`).toEqual([m]);
      idee.revenir();
    }
  });
  it('dans une section de COMPOSE', async () => {
    const p = morceau(8, 2);
    await ouvrir(faire(p, dupliquerLaSection(p, 0)), MELODIE, 0);
    bureau.aller('compose');
    compose.montrer(1);
    ecriture.toucher(16 * 2 + 5);
    expect(change(proposer).mesures).toEqual([3]);
  });
  it('sur un kit, et sur un fût plus long que le motif', async () => {
    await ouvrir(morceau(8, 2), BATTERIE, caseDe(0, 16 * 2 + 5));
    expect(change(proposer).mesures).toEqual([3]);
    idee.revenir();
    // Le motif fait une mesure, le premier fût huit : touché à sa sixième, partie de C, c'est H.
    await ouvrir(faire(morceau(1, 2), regler(BATTERIE, 'fut_jeu.longueur', 128, 0)), BATTERIE, caseDe(0, 16 * 5 + 3));
    expect(lettres(proposer)).toEqual([7]);
  });
});
it('SPREAD sur un fût court, là où il se répète : sa mesure à lui', async () => {
  await ouvrir(faire(morceau(8, 2), regler(BATTERIE, 'fut_jeu.longueur', 16, 1)), BATTERIE, caseDe(0, 16 * 6 + 3));
  futs.choisir(1);
  expect(change(SPREAD)).toEqual({ mesures: [1], futs: [1] });
});
