// Les réglages de l'app dans la fenêtre du Mac (S660), devant le vrai moteur : la sortie changée en jouant, gardée et redite à
// un moteur relancé ; les plugins, avec ceux du dépôt seulement ; la mini-fenêtre et l'iPad ; les raccourcis ; la version. Et
// devant un faux moteur qui a trois claviers : ce que chacun joue. Les photos : mac/build/bureau-photos/reglages-…
import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { REGLAGES_DU_BUREAU as T } from '../../src/interface/textes/bureau-reglages';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { FAUX_MOTEUR, MOTEUR } from './lancer';
import { BUILD, s } from './parcours';

afterEach(toutFermer);
const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 260));
  await b.image();
  copyFileSync(await b.photo(`reglages-${nom}`), join(PHOTOS, `reglages-${nom}.png`));
};
const A = `${ICI}.atelier`;
const FEUILLE = `${ICI}.bureau.feuille`;
const SORTIES = `${A}.magasin.sorties`;
const sain = async (b: BureauOuvert): Promise<void> => {
  expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
  // Rien de la fenêtre d'avant.
  expect(await b.app.page(`document.querySelector('.fenetre.modes')`)).toBe(null);
};
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const menu = (b: BureauOuvert, id: string): Promise<unknown> => b.app.demander({ faire: 'menu', id });

/** Les plugins du dépôt, et un paquet cassé ; jamais ceux de la machine. */
function greffons(nom: string): Record<string, string> {
  const la = join(BUILD, 'essais-app', `reglages-${nom}-${process.pid}`);
  rmSync(la, { recursive: true, force: true });
  const [bons, garde, casse] = [join(dirname(MOTEUR), 'plugins', 'essai'), join(la, 'garde'), join(la, 'casse')];
  mkdirSync(garde, { recursive: true });
  mkdirSync(join(casse, 'Rompu.vst3', 'Contents', 'MacOS'), { recursive: true });
  writeFileSync(join(casse, 'Rompu.vst3', 'Contents', 'MacOS', 'Rompu'), 'rien');
  cpSync(bons, join(la, 'bons'), { recursive: true });
  return { ATELIER_PLUGINS: [join(la, 'bons'), casse].join(':'), ATELIER_PLUGINS_GARDE: garde };
}

it('la sortie, sa fréquence, son bloc : changés en jouant, sans l’arrêter ; gardés, et redits à un moteur relancé', async () => {
  const b = await ouvrirLeBureau('reglages-son', TAILLES.portable, { lieu: 'compose', env: greffons('son') });
  await b.cliquer('lecture');
  await b.attendre('la lecture', `${A}.joue`);
  await menu(b, 'reglages');
  await b.attendre('la feuille', `${FEUILLE} === 'reglages' && ${SORTIES} !== null`);
  const etat = async (): Promise<{ moteur: { pid: number; etat: string } }> =>
    (await b.app.demander({ faire: 'etat' })) as never;
  const { pid } = (await etat()).moteur;
  await b.cliquer('sortie 1');
  await b.cliquer('fréquence 44100');
  await b.attendre('à 44,1', `${SORTIES}.frequence === 44100`);
  // Coup sur coup, sans attendre les réponses.
  for (const x of ['bloc 32', 'bloc 1024', 'bloc 128', 'bloc 256', 'fréquence 96000']) await b.cliquer(x);
  const voulu = `${SORTIES}?.frequence === 96000 && ${SORTIES}.bloc === 256`;
  await b.attendre('à 96, 256', voulu);
  await photo(b, 'son');
  expect(await b.app.page(`${A}.joue`)).toBe(true);
  expect((await etat()).moteur.pid).toBe(pid);

  process.kill(pid, 'SIGKILL'); // le moteur de cette app, lancé par elle
  await b.attendre('un autre moteur', `document.documentElement.dataset.moteur !== 'pret'`);
  await b.attendre('reparti', `document.documentElement.dataset.moteur === 'pret'`);
  await b.attendre('la même sortie', voulu);
  await b.cliquer('sortie du Mac');
  await b.cliquer('fréquence 0');
  await b.cliquer('bloc 0');
  expect(JSON.parse(await b.app.page<string>(`localStorage.getItem('atelier.sortie')`))).toEqual({ id: '', nom: '', frequence: 0, bloc: 0 }); // prettier-ignore
  await b.cliquer('DONE');
  expect(await b.app.page(FEUILLE)).toBe(null);
  expect(await b.plaintes()).toEqual([]);
});

describe('les autres onglets', () => {
  it('PLUG-INS, SCREENS ; le menu mène au bon onglet ; Échap rend la feuille d’où l’on vient', async () => {
    const b = await ouvrirLeBureau('reglages-onglets', TAILLES.petite, { lieu: 'compose', env: { ...greffons('onglets'), ATELIER_AQUARIUM: '0' } }); // prettier-ignore
    await b.cliquer('le morceau');
    await b.cliquer('SETTINGS');
    await b.cliquer('onglet greffons');
    const P = `${A}.plugins`;
    await b.attendre('la liste', `${P}.liste?.cherche === 0 && ${P}.liste.trouves.length > 0`);
    expect(await b.app.page(`${P}.liste.refuses.length`)).toBe(1);
    const n = await b.app.page<number>(`${P}.liste.trouves.length`);
    await b.cliquer('LOOK AGAIN');
    await b.attendre('de nouveau', `${P}.liste?.cherche === 0 && ${P}.liste.trouves.length === ${s(n)}`);
    await sain(b);

    await b.cliquer('onglet ecrans');
    await b.cliquer('ipad oui');
    await b.attendre('allumé', `document.body !== null && localStorage.getItem('aquarium') === 'oui'`);
    await b.image();
    await photo(b, 'ipad');
    await sain(b);
    await b.cliquer('ipad non');
    await b.attendre('éteint', `localStorage.getItem('aquarium') === 'non'`);
    await b.frapper('Escape');
    await b.image();
    expect(await b.app.page(FEUILLE)).toBe('songs');

    for (const [id, onglet] of [['ipad', 'ecrans'], ['apropos', 'apropos'], ['controleurs', 'horloge'], ['reglages', 'son']] as const) {
      await menu(b, id);
      await b.attendre(id, `${FEUILLE} === 'reglages' && ${ICI}.reglages.onglet === ${s(onglet)}`);
    } // prettier-ignore
    // Les flèches vont d'un onglet à l'autre.
    await b.frapper('ArrowRight');
    await b.image();
    expect(await b.app.page(`${ICI}.reglages.onglet`)).toBe('horloge');
    expect(await b.plaintes()).toEqual([]);
  });

  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les six à ${TAILLES[t].join(' × ')} : rien ne sort, tout se touche`, async () => {
      const b = await ouvrirLeBureau(`reglages-${t}`, TAILLES[t], { lieu: 'compose', env: greffons(t) });
      await menu(b, 'reglages');
      for (const o of Object.keys(T.onglets)) {
        await b.cliquer(`onglet ${o}`);
        if (o === 'greffons') await b.attendre('la liste', `${A}.plugins.liste?.cherche === 0`);
        await photo(b, `${o}-${t}`);
        await sain(b);
        expect(await noms(b)).toContain('DONE');
      }
    });
});

it('trois claviers : ce que chacun joue, un bras à lui, son horloge, une molette apprise puis oubliée', async () => {
  const b = await ouvrirLeBureau('reglages-claviers', TAILLES.portable, { lieu: 'compose', env: { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_MIDI: '1' } }); // prettier-ignore
  await menu(b, 'controleurs');
  await b.attendre('trois entrées', `${ICI}.midi.entrees.length === 3`);
  await b.image();
  const vers = (n: number): Promise<number> => b.app.page(`${ICI}.midi.entrees[${n - 1}].e.vers`);
  const qui = await b.app.page<number>(`${ICI}.midi.entrees.findIndex((x) => x.sert && x.appareil === null) + 1`);
  await b.cliquer(`entrée ${qui} canal`);
  await b.attendre('par canal', `${ICI}.midi.entrees[${qui - 1}].e.vers === 254`);
  await b.cliquer(`entrée ${qui} bras`);
  await b.attendre('un bras', `${ICI}.midi.entrees[${qui - 1}].e.vers === 0`);
  await b.cliquer(`entrée ${qui} bras`);
  await b.attendre('le suivant', `${ICI}.midi.entrees[${qui - 1}].e.vers === 1`);
  await b.cliquer(`entrée ${qui} choisie`);
  await b.attendre('le choisi', `${ICI}.midi.entrees[${qui - 1}].e.vers === 255`);
  expect(await vers(qui)).toBe(255);
  await b.cliquer('horloge reçue');
  await b.image();
  await photo(b, 'claviers');
  await b.cliquer(`entrée ${qui} mène`);
  await sain(b);
  await b.cliquer('molette 2');
  expect(await b.app.page(`${A}.claviers.apprend`)).toBe(1);
  // On s'en va : on ne l'apprend plus.
  await b.cliquer('onglet son');
  await b.image();
  expect(await b.app.page(`${A}.claviers.apprend`)).toBe(null);
});
