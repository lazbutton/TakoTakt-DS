// « Des fils de calcul ne sont pas prioritaires » dans l'app entière, devant un faux moteur dont une carte n'admet pas
// tous ses fils : dit dans la barre et dans Réglages › Son dès la carte ouverte, su d'une page qui a planté et qu'on
// recharge, effacé quand la carte se rouvre sans cela. Le vrai moteur, sans carte son, ne le dit jamais.
import { join } from 'node:path';

import { afterAll, beforeAll, expect, it } from 'vitest';

import { CHARGE } from '../../src/interface/textes/charge';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, type Lancee } from './lancer';

const s = JSON.stringify;
const PHRASE = CHARGE.filsEtQuoiFaire(1, 4);
const ALERTE = `document.querySelector('header [aria-label=${s(CHARGE.fils)}]')`;
const BULLE = `(document.querySelector('header .alerte')?.title ?? '')`;
const LECTURE = `document.querySelector('header .lecture')`;

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('fils', { ATELIER_RESTE: '1', ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_FILS: '1' });
  await app.resultat();
  await app.quand(`document.querySelector('.fenetre.grille') !== null`);
  // Sans projet, l'app s'ouvre au départ : on le referme.
  await app.quand(`document.querySelector('[data-feuille="depart"]') !== null`);
  await app.page(
    `document.querySelector('[data-feuille]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
  );
  await app.quand(`document.querySelector('[data-feuille]') === null`);
});
afterAll(async () => {
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

/** Où sont les boutons de la barre. */
const OU = `(() => [...document.querySelectorAll('header button')]
  .map((e) => Math.round(10 * e.getBoundingClientRect().x)).join())()`;
let avant = '';
let apres = '';
const photo = (nom: string): Promise<unknown> =>
  app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
const sortie = async (nom: string): Promise<void> => {
  const code = `[...document.querySelectorAll('[data-feuille] [role=radio]')].find((o) => o.innerText.trim().split('\\n')[0] === ${s(nom)})`;
  await app.quand(`${code} !== undefined`);
  await app.page(`${code}.click()`);
};
const dansLesReglages = `document.querySelector('[data-feuille="reglages"]')?.textContent.includes(${s(PHRASE)}) === true`;

it('rien avant que la carte ne s’ouvre ; à la lecture, la barre le dit', async () => {
  await app.quand(`${LECTURE} !== null && !${LECTURE}.disabled`);
  expect(await app.page(`${ALERTE} === null && !${BULLE}.includes(${s(CHARGE.fils)})`)).toBe(true);
  avant = await app.page(OU);
  await app.page(`${LECTURE}.click()`);
  await app.quand(`${ALERTE} !== null && ${BULLE}.includes(${s(CHARGE.fils)})`);
  apres = await app.page(OU);
  await photo('barre');
});

// Défaut : la pastille d'alerte, en apparaissant, pousse de 10 px des boutons de la barre (Barre.svelte). L'ancienne
// barre ne bougeait pas. Un essai qui « échoue comme prévu » : corrigé, il se plaint et se retourne en « it ».
it.fails('la pastille d’alerte ne déplace rien dans la barre', () => {
  expect(apres).toBe(avant);
});

it('une page qui plante et se recharge le sait encore', async () => {
  await app.page('window.avant = true');
  await app.demander({ faire: 'tuer-la-page' });
  for (;;) {
    const la = await app
      .page<boolean>(`window.avant === undefined && document.documentElement.dataset.moteur === 'pret'`)
      .catch(() => false);
    if (la) break;
    await new Promise((suite) => setTimeout(suite, 100));
  }
  await app.quand(`${ALERTE} !== null`);
});

it('Réglages › Son le dit, et ce qui aide ; une autre carte l’efface, la première le ramène', async () => {
  await app.demander({ faire: 'menu', id: 'reglages' });
  await app.quand(dansLesReglages);
  await app.quand(`document.querySelector('[data-feuille="reglages"]').textContent.includes('Carte A · ')`);
  await photo('reglages');
  await sortie('Carte B');
  await app.quand(`${ALERTE} === null && !(${dansLesReglages})`);
  await sortie('Carte A');
  await app.quand(`${ALERTE} !== null && ${dansLesReglages}`);
});
