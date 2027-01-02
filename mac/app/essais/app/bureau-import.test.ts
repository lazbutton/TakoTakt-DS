// Reprendre un morceau de la DS dans la fenêtre du Mac (S660) : d'une carte, et de la DS elle-même par le Wi-Fi (son propre
// code, en vrai UDP, à la boucle locale : essais/unitaires/fausse-ds.ts). Les photos : mac/build/bureau-photos/import-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { fausseDs, VECTEURS } from '../unitaires/fausse-ds';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, FICHIER_DEMO } from './parcours';

afterEach(toutFermer);
const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 260));
  await b.image();
  copyFileSync(await b.photo(`import-${nom}`), join(PHOTOS, `import-${nom}.png`));
};
const A = `${ICI}.atelier`;
const I = `${ICI}.imports`;
const FEUILLE = `${ICI}.bureau.feuille`;
const sain = async (b: BureauOuvert): Promise<void> => {
  expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
  expect(await b.app.page(`document.querySelector('.fenetre.modes')`)).toBe(null);
};

describe('de la carte', () => {
  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`à ${TAILLES[t].join(' × ')} : on le regarde, on l’écoute, on le prend`, async () => {
      const b = await ouvrirLeBureau(`import-${t}`, TAILLES[t], { lieu: 'compose' });
      await b.app.demander({ faire: 'menu', id: 'importer' });
      await b.attendre('lu', `${FEUILLE} === 'importer' && ${I}.lecture.etat === 'lu'`);
      await b.attendre('ses deux écrans', `${ICI}.reprise.image !== null`);
      await photo(b, t);
      await sain(b);
      if (t !== 'petite') return;

      await b.cliquer('sons poussés');
      await photo(b, 'pousses');
      // L'écouter ne touche pas au morceau ouvert ; en partir le fait taire.
      const avant = await b.app.page<string>(`JSON.stringify(${A}.projet)`);
      await b.frapper(' ');
      await b.attendre('on l’entend', `${I}.enEcoute`);
      await b.image();
      await b.cliquer('LISTEN');
      expect(await b.app.page(`${I}.enEcoute`)).toBe(false);
      await b.cliquer('LISTEN');
      await b.frapper('Escape');
      await b.image();
      expect(await b.app.page(`[${FEUILLE}, ${A}.ecoute]`)).toEqual([null, null]);
      expect(await b.app.page(`JSON.stringify(${A}.projet)`)).toBe(avant);

      // Par la feuille des morceaux ; tel quel ; Entrée le prend.
      await b.cliquer('le morceau');
      await b.cliquer('FROM THE DS');
      await b.cliquer('sons tels quels');
      await b.frapper('Enter');
      await b.attendre('pris', `${FEUILLE} === null && ${A}.titre === 'Démo'`);
      expect(await b.app.page(`${A}.places.length`)).toBe(5);
      expect(await b.plaintes()).toEqual([]);
    });
});

it('par le Wi-Fi : rien n’écoute avant qu’on y vienne ; il se montre à l’arrêt, il ne couvre rien quand on joue', async () => {
  const b = await ouvrirLeBureau('import-wifi', TAILLES.portable, { lieu: 'compose' });
  await b.cliquer('le morceau');
  await b.cliquer('FROM THE DS');
  await b.attendre('la feuille', `${FEUILLE} === 'importer'`);
  expect(await b.app.page(`${I}.wifi.ecoute`)).toBe('non');
  await b.cliquer('source wifi');
  const port = await b.attendre<string>('l’écoute', `/:(\\d+)/.exec(${I}.wifi.adresses[0] ?? '')?.[1]`);
  await photo(b, 'wifi-attend');
  await sain(b);

  // Pendant qu'il arrive (le vrai va trop vite pour la photo).
  await b.app.page(`(${I}.wifi = { ...${I}.wifi, arrive: { morceau: 'Moon', console: 'Tako', part: 0.42 } }, 0)`);
  await photo(b, 'wifi-arrive');
  await b.app.page(`(${I}.wifi = { ...${I}.wifi, arrive: null }, 0)`);
  const ds = fausseDs(Number(port), join(VECTEURS, 'samples.sds'), VECTEURS, 10);
  expect(await ds.fin).toMatch(/^reçu/);
  await b.attendre('lu', `${I}.fichiers.length === 1 && ${I}.lecture.etat === 'lu'`);
  await b.attendre('ses écrans', `${ICI}.reprise.image !== null`);
  await photo(b, 'wifi-la');
  await sain(b);
  await b.cliquer('IMPORT');
  await b.attendre('pris', `${FEUILLE} === null`);

  // Pendant qu'il joue, un autre arrive : l'écran ne bouge pas. À l'arrêt, renvoyé, il se montre.
  await b.cliquer('lecture');
  await b.attendre('la lecture', `${A}.joue`);
  expect(await fausseDs(Number(port), FICHIER_DEMO).fin).toMatch(/^reçu/);
  await b.attendre('reçu', `${I}.recus.fichiers.length === 2`);
  expect(await b.app.page(FEUILLE)).toBe(null);
  await b.cliquer('lecture');
  await b.attendre('l’arrêt', `!${A}.joue`);
  expect(await fausseDs(Number(port), FICHIER_DEMO).fin).toMatch(/^reçu/);
  await b.attendre('montré', `${FEUILLE} === 'importer' && ${I}.source === 'wifi'`);
  await b.cliquer('wifi non');
  await b.attendre('éteint', `${I}.wifi.ecoute === 'non'`);
  expect(await b.plaintes()).toEqual([]);
});
