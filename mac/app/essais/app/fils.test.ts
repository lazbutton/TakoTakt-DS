// « Des fils de calcul ne sont pas prioritaires » dans l'app entière, devant un faux moteur dont une carte n'admet pas
// tous ses fils : dit dans la barre et dans Réglages › Son dès la carte ouverte, su d'une page qui a planté et qu'on
// recharge, effacé quand la carte se rouvre sans cela. Le vrai moteur, sans carte son, ne le dit jamais.
import { join } from 'node:path';

import { afterAll, beforeAll, expect, it } from 'vitest';

import { CHARGE } from '../../src/interface/textes/charge';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, montrerLInterface, type Lancee } from './lancer';

const s = JSON.stringify;
const PHRASE = CHARGE.filsEtQuoiFaire(1, 4);
const ALERTE = `document.querySelector('header [aria-label=${s(CHARGE.fils)}]')`;
const BULLE = `document.querySelector('header .charge').title`;
const LECTURE = `document.querySelector('header .lecture')`;

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('fils', { ATELIER_RESTE: '1', ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_FILS: '1' });
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
});
afterAll(async () => {
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

const photo = (nom: string): Promise<unknown> =>
  app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
const sortie = async (nom: string): Promise<void> => {
  const code = `[...document.querySelectorAll('dialog [role=option]')].find((o) => o.textContent.trim() === ${s(nom)})`;
  await app.quand(`${code} !== undefined`);
  await app.page(`${code}.click()`);
};
const dansLesReglages = `document.querySelector('dialog[open]')?.textContent.includes(${s(PHRASE)}) === true`;

it('rien avant que la carte ne s’ouvre ; à la lecture, la barre le dit sans que rien ne bouge', async () => {
  await app.quand(`${LECTURE} !== null && !${LECTURE}.disabled`);
  expect(await app.page(`${ALERTE} === null && !${BULLE}.includes(${s(CHARGE.fils)})`)).toBe(true);
  const ou = `(() => [...document.querySelectorAll('header button, header .voix')]
    .map((e) => Math.round(10 * e.getBoundingClientRect().x)).join())()`;
  const avant = await app.page(ou);
  await app.page(`${LECTURE}.click()`);
  await app.quand(`${ALERTE} !== null && ${BULLE}.includes(${s(CHARGE.fils)})`);
  expect(await app.page(ou)).toBe(avant);
  await photo('barre');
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
  await app.quand(`document.querySelector('dialog[open]').textContent.includes('En cours : Carte A')`);
  await photo('reglages');
  await sortie('Carte B');
  await app.quand(`${ALERTE} === null && !(${dansLesReglages})`);
  await sortie('Carte A');
  await app.quand(`${ALERTE} !== null && ${dansLesReglages}`);
});
