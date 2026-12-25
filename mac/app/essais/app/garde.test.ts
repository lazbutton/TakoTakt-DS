// Le garde-fou du moteur a joué (son_ecarte) : l'app entière le dit sous la barre, en nommant la tranche, et l'annonce
// attend qu'on la ferme. Un faux moteur le dit : le vrai n'en a pas de raison (mac/moteur/essais/garde/).
import { join } from 'node:path';

import { afterAll, beforeAll, expect, it } from 'vitest';

import { GARDE } from '../../src/interface/textes/garde';
import { BATTERIE, nomDeLaPiste, projetNeuf } from '../../src/modele';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, type Lancee } from './lancer';

const PHRASE = JSON.stringify(GARDE.ecarte(nomDeLaPiste(projetNeuf('Song'), BATTERIE)));

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('garde', { ATELIER_RESTE: '1', ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_ECART: '4' });
  await app.resultat();
});
afterAll(async () => {
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

it('le dit en nommant la piste, sans couper la phrase, et la musique continue', async () => {
  const lecture = `document.querySelector('header .lecture')`;
  // Sans projet, le départ s'ouvre au lancement et la barre n'a pas de touche de lecture : Échap le referme.
  const depart = `document.querySelector('[data-feuille="depart"]')`;
  await app.quand(`${depart} !== null`);
  await app.page(
    `${depart}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
  );
  await app.quand(`${lecture} !== null && !${lecture}.disabled`);
  expect(await app.page(`document.body.innerText.includes(${PHRASE})`)).toBe(false);
  await app.page(`${lecture}.click()`);
  await app.quand(`document.body.innerText.includes(${PHRASE})`);
  await app.demander({ faire: 'capture', chemin: join(app.dossier, 'annonce.png') });
  // La phrase entière tient dans sa place.
  const entiere = `(() => { const e = [...document.querySelectorAll('body *')].filter((x) => x.innerText?.includes(${PHRASE})).at(-1);
    return e.scrollWidth <= e.clientWidth + 1; })()`;
  expect(await app.page(entiere)).toBe(true);
});
