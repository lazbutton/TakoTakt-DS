// Un second kit, sur une piste de plus (tranche 8), devant le vrai moteur : ses lignes, sa loupe, son panneau, ses kits et son
// mixage ne parlent que de lui. La batterie de la tranche 4 ne change pas d'un réglage.
import { afterEach, expect, it } from 'vitest';

import { FUTS_PANNEAU as T } from '../../src/interface/textes/futs-panneau';
import { appliquer, pousseeDeLaBasse, sonDuFut, type Projet } from '../../src/modele';
import { GRAND, morceauDesFuts, ouvrirFuts, PORTABLE } from './futs';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const SECOND = 8;
const TOM = 5;
const PANNEAU = 'section[data-zone="fut"]';

function depart(): Projet {
  let p = morceauDesFuts();
  p = appliquer(p, { op: 'ajouter_piste', sorte: 'batterie', nom: 'Perc kit' }).projet;
  const frappe = { reglages: { 'frappe.actif': 1 }, verrous: {} };
  for (const rang of [0, 4, 8, 12, TOM * 64 + 2, TOM * 64 + 10])
    p = appliquer(p, { op: 'poser_pas', tranche: SECOND, rang, pas: [frappe] }).projet;
  // On n'entend que lui.
  return appliquer(p, { op: 'regler', adresse: { tranche: SECOND, rang: 0, id: 'tranche.solo' }, valeur: 1 }).projet;
}

it('un second kit, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-second-kit', PORTABLE, { projet: depart() });
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  await f.choisirLaPiste(SECOND);
  const avant = await tout();
  expect(avant.pistes[SECOND]?.futs).toHaveLength(8);

  // Ses lignes et sa loupe : ses frappes à lui, qu'on entend, et le niveau de ses fûts.
  await f.lire();
  await f.sonne(SECOND, 4);
  await f.attendre(
    'le niveau de son kick',
    `window.recus.some((m) => m.type === 'niveaux_futs' && m.tranche === ${SECOND} && m.futs[0] > -60)`,
  );
  expect(await page(`document.querySelectorAll('[data-piece="lignes"] .allume').length`)).toBe(6);

  // Son panneau : une molette, la basse poussée par lui, le son d'à côté.
  await f.cliquer(`[data-fut="${TOM}"] .pad-du-fut`);
  await f.touche('ArrowRight', {}, `${PANNEAU} [data-huit="5"] [role=slider]`);
  await f.toucher(T.suivant);
  await f.cliquer('[data-fut="0"] .pad-du-fut');
  await f.touche('End', {}, `${PANNEAU} [data-rangee=${s(T.pousse)}] [role=slider]`);
  await f.photo('second-1440');

  // Ses kits : une case ne prend que son fût.
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await f.cliquer('[data-piece="kits"] [data-case="2 5"]');
  await f.photo('second-kits-1440');
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');

  const apres = await tout();
  expect(sonDuFut(apres, SECOND, TOM)).toMatchObject({ sorte: 'kit', nom: 'Laser' });
  expect([pousseeDeLaBasse(apres, SECOND), pousseeDeLaBasse(apres, BATTERIE)]).toEqual([100, 0]);
  expect(apres.pistes[BATTERIE]).toEqual(avant.pistes[BATTERIE]);

  // Son mixage : le fader de son Tom.
  await f.aLaTaille(...GRAND);
  await page(
    `[...document.querySelectorAll('section[data-zone="pistes"] [role=radio]')].find((b) => b.innerText !== 'Tracks').click()`,
  );
  await f.attendre('les tranches des fûts', `document.querySelectorAll('[data-tranche-du-fut]').length === 8`);
  await f.photo('second-2560');
  await f.touche('ArrowDown', {}, `[data-tranche-du-fut="${TOM}"] [role=slider][aria-orientation=vertical]`);
  const mixe = await tout();
  expect(mixe.pistes[SECOND]?.futs[TOM]?.reglages).not.toEqual(apres.pistes[SECOND]?.futs[TOM]?.reglages);
  expect(mixe.pistes[BATTERIE]).toEqual(avant.pistes[BATTERIE]);
  await f.sansReproche();
});
