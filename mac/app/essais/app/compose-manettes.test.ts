// Les contrôleurs dans COMPOSE (S828) : les parcours de bureau-manettes.test.ts, dans la section qu'on regarde. Ce que font les
// pads ne change qu'elle ; le reste du morceau garde ce qu'il joue. Deux faux appareils, le vrai moteur, aucun vrai port.
import { afterEach, expect, it } from 'vitest';

import { valeurDe, variationJouee, type Operation, type Projet } from '../../src/modele';
import { apc, minilab, type Envoi } from '../unitaires/duo';
import { avecShift, lacher, lampeADroite, pad, place, tenant, tenir } from '../unitaires/duo-compo';
import { ICI, TAILLES, toutFermer } from './bureau';
import { ouvrirLeDuo, type Duo } from './bureau-duo';
import { cinqSections, DROP, joues, lesAutres, SECTIONS } from './compose-sections';
import { attendreUnFait } from './faux-ports';
import { auMorceauDe, BASSE, BATTERIE, MELODIE, regle } from './parcours';

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const ou = `[${ICI}.bureau.lieu, ${ICI}.bureau.feuille]`;
const pas = (p: Projet, section: number, tranche: number = MELODIE): number[] => joues(p, section, tranche).map(([k]) => k); // prettier-ignore
const montrer = async (d: Duo, section: number): Promise<void> => {
  await d.app.page(`(${ICI}.compose.choisir(${section}), null)`);
  await d.image();
};
const vider = (...l: readonly number[]): readonly Operation[] => l.map((tranche) => ({ op: 'vider_motif', tranche }));

it('écrire : un pad, une touche, une molette, SELECT, doubler, vider ; seule DROP change, un geste, un défaire', async () => {
  const d = await ouvrirLeDuo('compose-ecrire', cinqSections(...vider(MELODIE), regle(MELODIE, 'pas.actif', 1, 0)), TAILLES.portable, 'compose'); // prettier-ignore
  await montrer(d, DROP);
  await d.jouer(...place(4));
  const [avant, la] = [await d.projetLu(), await d.dit(ou)];
  expect(await d.dit(`${A}.piste`)).toBe(MELODIE);
  const seule = async (attendus: readonly number[], dit: string): Promise<Projet> => {
    const q = await d.projetLu();
    expect(pas(q, DROP), dit).toEqual(attendus);
    expect(lesAutres(q, DROP, MELODIE), dit).toBe(lesAutres(avant, DROP, MELODIE));
    return q;
  };
  await d.jouer(...pad(7, 2));
  await seule([0, 2], 'un pad');

  // Un pad tenu : son motif vient de changer de lettre, et la touche, la molette vont encore à son pas.
  await d.jouer(...tenant('CLIP STOP'));
  await seule([0], 'défait');
  await d.jouer(apc.pad(7, 5), minilab.touche(67, 90), minilab.touche(67, 0), minilab.molette(0, 60), minilab.molette(0, 80), apc.lever(7, 5)); // prettier-ignore
  let q = await seule([0, 5], 'un pad tenu');
  const le5 = (p: Projet) => p.pistes[MELODIE]?.pas[16 * variationJouee(p, MELODIE, DROP) + 5];
  expect([le5(q)?.reglages['pas.velocite'], Object.keys(le5(q)?.verrous ?? {}).length]).toEqual([90, 1]);
  await d.photoDe('compose-pads');
  await d.jouer(...tenant('CLIP STOP'));
  await seule([0], 'tout le pas s’en va d’un défaire');

  await d.jouer(...pad(7, 2), ...pad(7, 6));
  await d.jouer(tenir('SELECT'), ...pad(7, 2), ...pad(7, 6), minilab.molette(1, 40), minilab.molette(1, 70), lacher('SELECT')); // prettier-ignore
  q = await seule([0, 2, 6], 'SELECT');
  const de = 16 * variationJouee(q, MELODIE, DROP);
  expect([2, 6].map((k) => Object.keys(q.pistes[MELODIE]?.pas[de + k]?.verrous ?? {}).length)).toEqual([1, 1]);

  // Au bout de la phrase, la page d'après la double : la longueur est au bras, chaque section redit la sienne.
  await d.jouer(...avecShift('►'), ...avecShift('►'));
  q = await d.projetLu();
  expect(valeurDe(q, { tranche: MELODIE, rang: 0, id: 'motif.longueur' })).toBe(32);
  expect(pas(q, DROP)).toEqual([0, 2, 6, 16, 18, 22]);
  for (const s of [0, 1, 3, 4]) expect(pas(q, s), SECTIONS[s]).toEqual([0, 16]);
  await d.jouer(tenir('CLIP STOP'), ...place(4), lacher('CLIP STOP'));
  q = await d.projetLu();
  expect([0, 1, 2, 3, 4].map((s) => pas(q, s))).toEqual([[0, 16], [0, 16], [], [0, 16], [0, 16]]); // prettier-ignore
  expect([await d.dit(ou), await d.plaintes()]).toEqual([la, []]);
});

it('du vide au live et retour : écrire, garder ce qu’on joue, un kit, lancer une case, l’écrire à l’arrêt', async () => {
  const d = await ouvrirLeDuo('compose-parcours', cinqSections(...vider(BASSE, MELODIE), auMorceauDe('morceau.tempo', 140)), TAILLES.grande, 'compose'); // prettier-ignore
  await montrer(d, DROP);
  await d.jouer(...tenant('STOP ALL'));
  await d.attendre('DROP', `${ICI}.lecture.joue === ${DROP}`);
  await d.jouer(...place(4), ...pad(5, 0), ...pad(5, 3));
  const melodie = pas(await d.projetLu(), DROP);
  expect(melodie).toEqual([0, 3]);

  // On joue par-dessus ; REC ARM le garde, dans DROP.
  const avant = await d.projetLu();
  await d.jouer(minilab.touche(67, 100));
  await d.jouer(minilab.touche(67, 0));
  await attendreUnFait('de quoi garder', () => d.faux.lampes().apc.has(lampeADroite('REC ARM')));
  await d.jouer(...tenant('REC ARM'));
  const garde = await d.projetLu();
  expect(garde.pistes[MELODIE]).not.toEqual(avant.pistes[MELODIE]);
  expect(lesAutres(garde, DROP, MELODIE)).toBe(lesAutres(avant, DROP, MELODIE));

  // Un kit : le pad pose sur son fût, et le choisit.
  await d.jouer(...place(5), ...pad(1, 3));
  expect(await d.dit(`${ICI}.futs.choisi`)).toBe(1);
  const kit = await d.projetLu();
  expect(lesAutres(kit, DROP, BATTERIE)).toBe(lesAutres(garde, DROP, BATTERIE));
  // Une molette : le panneau de droite la suit.
  await d.jouer(minilab.molette(3, 50), minilab.molette(3, 90));
  expect(await d.dit(`${ICI}.bureau.croix`)).toMatch(/@1$/);
  await d.photoDe('compose-kit');

  // LIVE, et retour : c'est COMPOSE qu'on retrouve.
  await d.jouer(minilab.shiftPad(4));
  expect(await d.dit(ou)).toEqual(['live', null]);
  const scenes = JSON.stringify((await d.projetLu()).morceau);
  await d.jouer(...pad(0, 3));
  expect(JSON.stringify((await d.projetLu()).morceau)).toBe(scenes);
  await d.jouer(...avecShift('STOP ALL'));
  await d.attendre('l’arrêt', `!${A}.joue`);
  await d.jouer(...pad(0, 3));
  // INTRO passe au motif de DROP, le seul autre de la mélodie.
  const q = await d.projetLu();
  expect(variationJouee(q, MELODIE, 0)).toBe(variationJouee(q, MELODIE, DROP));
  await d.jouer(minilab.shiftPad(4));
  expect(await d.dit(ou)).toEqual(['compose', null]);
  expect([await d.plaintes(), await d.hors()]).toEqual([[], []]);
}, 120_000);

it('mille cinq cents messages au hasard, de COMPOSE aux autres lieux, et débranchés en plein geste', async () => {
  const d = await ouvrirLeDuo('compose-hasard', cinqSections(), TAILLES.portable, 'compose');
  let g = Number(process.env['BUREAU_GRAINE'] ?? 28);
  const al = (n: number): number => {
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
  const quoi: readonly (() => Envoi)[] = [
    () => apc.pad(al(8), al(8)),
    () => apc.pad(al(8), al(8)),
    () => apc.lever(al(8), al(8)),
    () => apc.droite(al(8)),
    () => ['apc-c', [0x80, 0x70 + al(8), 0]],
    () => apc.bas(al(8)),
    () => ['apc-c', [0x80, 0x64 + al(8), 0]],
    () => apc.shift(al(3) === 0),
    () => minilab.molette(al(8), al(128)),
    () => minilab.pad(al(2) === 0 ? 'A' : 'B', al(8)),
    () => minilab.lever(al(2) === 0 ? 'A' : 'B', al(8)),
    () => minilab.touche(40 + al(40), al(2) * 90),
  ];
  const lieux = ['compose', 'compose', 'live', 'compose', 'sound', 'compose'];
  for (const [tour, lieu] of lieux.entries()) {
    await d.app.page(`(${ICI}.bureau.aller('${lieu}'), ${ICI}.compose.choisir(${al(5)}), null)`);
    if (tour === 3) await d.app.page(`(${ICI}.prise.allume || ${ICI}.prise.basculer(), ${A}.faireJouer(), null)`);
    await d.jouer(...Array.from({ length: 250 }, () => (quoi[al(quoi.length)] ?? (() => apc.shift(false)))()));
    if (tour === 4) {
      d.faux.brancher();
      await d.attendre('débranchés', `${A}.claviers.ports.entrees.length === 0`);
      d.faux.brancher('apc', 'minilab');
      await attendreUnFait('rebranchés', () => d.faux.lampes().apc.size > 0);
    }
    expect(await d.plaintes(), `au tour ${tour}`).toEqual([]);
    expect(await d.dit(`${A}.magasin.moteur.etat`)).toBe('pret');
  }
  expect(await d.hors()).toEqual([]);
}, 180_000);
