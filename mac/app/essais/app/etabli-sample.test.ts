// Le sample d'un fût sur l'établi (S426), devant le vrai moteur, à 844 × 390 : LOAD prend un WAV donné par le système et
// le pose sur le fût choisi ; il se coupe, se retourne, s'entend, et revient avec le morceau ; un fichier qui n'est pas du
// son ne change rien. Les photos : mac/build/etabli-photos/, à côté de la planche KitSample.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { ETABLI_KIT as T } from '../../src/interface/textes/etabli-kit';
import type { Fut } from '../../src/modele';
import { morceauDesFuts } from '../unitaires/futs-morceau';
import { note, wav } from '../unitaires/futs-sons';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { BATTERIE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const ETAT = 'window.etabliOuvert';
const PERC = 6;

const auSample = async (e: EtabliOuvert): Promise<void> => {
  await e.page(
    `${ETAT}.atelier.choisirPiste(${BATTERIE}), ${ETAT}.etabli.aller('sound'), ${ETAT}.etabli.passerA('sample'), undefined`,
  );
  await e.attendre('SAMPLE', `document.querySelector('[data-page="kit:sample"]') !== null`);
  await e.page(`${ETAT}.atelier.jeu.auFut(${BATTERIE}, ${PERC}), undefined`);
};
const lePerc = (e: EtabliOuvert): Promise<Fut> => e.page(`${ETAT}.atelier.projet.pistes[${BATTERIE}].futs[${PERC}]`);
/** Le fût frappé : la plus haute crête de son niveau dans les relevés qui suivent. */
async function crete(e: EtabliOuvert): Promise<number> {
  await e.page('window.oublier()');
  await e.page(`${ETAT}.atelier.jeu.frapper(${BATTERIE}, ${PERC}, 110), ${ETAT}.atelier.jeu.lever(${PERC}), undefined`);
  return e.attendre(
    'trente niveaux des fûts',
    `((l) => l.length > 30 && Math.max(...l.map((m) => m.futs[${PERC}])))(window.recus.filter((m) => m.type === 'niveaux'))`,
  );
}

it('un WAV choisi se pose sur le fût, se coupe, s’entend, et revient avec le morceau', async () => {
  const e = await ouvrirEtabli('sample', TAILLES.iphone, { projet: morceauDesFuts() });
  await auSample(e);
  expect(await e.ecrans()).toEqual(['ciseaux', 'charge']);
  const avant = await lePerc(e);
  copyFileSync(await e.photo('iphone-vide'), join(PHOTOS, 'iphone-kit-sample-vide.png'));
  // Sans sample, le ruban ne se règle pas.
  await e.glisser('ciseaux', 0, 20);
  expect(await lePerc(e)).toEqual(avant);

  // Un fichier qui n'est pas du son : LOAD le dit, et rien ne change.
  e.systeme.choisir({ nom: 'notes.wav', contenu: 'ce n’est pas du son' });
  await e.nom(T.chargerUn);
  await e.attendre('le refus', `${ETAT}.atelier.annonce?.erreur === true`);
  expect(await lePerc(e)).toEqual(avant);
  copyFileSync(await e.photo('iphone-refus'), join(PHOTOS, 'iphone-kit-sample-refus.png'));

  // La première moitié du WAV se tait presque : ce qu'on coupe s'entend.
  const son = [...note(0.5, { hz: 300 }).map((x) => x * 0.004), ...note(0.5, { hz: 300 })];
  e.systeme.choisir({ nom: 'clave.wav', contenu: wav([son]) });
  await e.nom(T.chargerUn);
  await e.attendre(
    'le sample posé',
    `${ETAT}.atelier.projet.pistes[${BATTERIE}].futs[${PERC}].echantillon !== undefined`,
  );
  expect((await lePerc(e)).echantillon).toMatchObject({ nom: 'clave', frequence: 44_100, canaux: 1 });
  const fort = await crete(e);
  expect(fort).toBeGreaterThan(-30);

  // END ramené avant le milieu : il ne reste que la moitié muette.
  await e.glisser('ciseaux', 1, -60);
  const coupe = await lePerc(e);
  const fin = Number(coupe.reglages['fut_echantillon.fin']);
  expect(fin).toBeLessThan(45);
  expect(Number.isInteger(fin)).toBe(true);
  expect(await crete(e)).toBeLessThan(fort - 20);
  // START s'arrête devant END.
  await e.glisser('ciseaux', 0, 60);
  expect((await lePerc(e)).reglages['fut_echantillon.debut']).toBe(fin - 1);
  await e.annuler();
  await e.annuler();
  expect(await crete(e)).toBeGreaterThan(fort - 3);
  // WAY le retourne d'un toucher.
  await e.toucher('ciseaux', 2);
  expect((await lePerc(e)).reglages['fut_echantillon.sens']).toBe(1);
  await e.glisser('ciseaux', 1, -20);
  copyFileSync(await e.photo('iphone'), join(PHOTOS, 'iphone-kit-sample.png'));
  expect(await e.debordements()).toEqual([]);
  expect(await e.cibles()).toEqual([]);

  // Enregistré, puis rouvert du dossier : le même fût, le même sample.
  const garde = await lePerc(e);
  await e.page(`${ETAT}.atelier.enregistrer()`);
  await e.page(`${ETAT}.atelier.rouvrir('Demo.atelier')`);
  await e.attendre('le morceau rouvert', `${ETAT}.atelier.aAnnuler === null`);
  expect(await lePerc(e)).toEqual(garde);
  expect(await crete(e)).toBeGreaterThan(-30);
});

it('SAMPLE tient sur l’iPad et sur le Mac', async () => {
  for (const nom of ['ipad', 'mac'] as const) {
    const e = await ouvrirEtabli(`sample-${nom}`, TAILLES[nom], { projet: morceauDesFuts() });
    await auSample(e);
    e.systeme.choisir({ nom: 'clave.wav', contenu: wav([note(0.6, { hz: 300 })]) });
    await e.nom(T.chargerUn);
    await e.attendre(
      'le sample posé',
      `${ETAT}.atelier.projet.pistes[${BATTERIE}].futs[${PERC}].echantillon !== undefined`,
    );
    await e.attendre('le mot revenu', `document.querySelector('.charge .mot') !== null`);
    expect(await e.debordements()).toEqual([]);
    copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}-kit-sample.png`));
  }
});
