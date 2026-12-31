// La DS envoie son morceau par le Wi-Fi, l'app entière, avec le vrai moteur ; la DS est son propre code, en vrai UDP, à la
// boucle locale (essais/unitaires/fausse-ds.ts). L'app n'écoute rien tant qu'on n'est pas venu à l'onglet ; ce qui arrive
// s'ouvre dans Importer, avec ses samples, et se reprend comme de la carte. Sans fenêtre : essais/unitaires/wifi.test.ts.
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { REPRISE } from '../../src/interface/textes/simple-reprise';
import { WIFI } from '../../src/interface/textes/wifi';
import { sampleDeLaPiste } from '../../src/modele';
import { fausseDs, VECTEURS } from '../unitaires/fausse-ds';
import { auDepartDeCompo, type Compo } from './compo';
import { ACCORDS, ARPEGE, BASSE, FICHIER_DEMO, MELODIE, s, toutFermer } from './parcours';
import { famille, prisesReseau } from './processus';

const SAMPLES = join(VECTEURS, 'samples.sds');
const FEUILLE = '[data-feuille="importer"]';
const PUCES = `[...document.querySelectorAll('${FEUILLE} section ul li')].map((l) => l.lastElementChild.innerText)`;

afterEach(toutFermer);

const prises = (p: Compo): string[] => prisesReseau(famille(p.app.processus.pid ?? 0));
const annonce = (p: Compo, texte: string): Promise<unknown> =>
  p.attendre(`« ${texte} »`, `document.querySelector('.annonces')?.innerText.includes(${s(texte)})`);

it('s’ouvre dans Importer avec ses samples, et se reprend comme de la carte', async () => {
  const p = await auDepartDeCompo('wifi', { carte: {} });
  await p.toucher(DEPART.reprendre.titre);
  await p.feuille('importer');
  expect(prises(p)).toEqual([]);

  // L'onglet : l'app écoute, à un port libre de la boucle locale (dans un essai), et le dit.
  await p.toucher(WIFI.source);
  const port = await p.attendre<string>(
    'l’écoute',
    `/127\\.0\\.0\\.1:(\\d+)/.exec(document.querySelector('${FEUILLE}').innerText)?.[1]`,
  );
  expect(prises(p)).toEqual([expect.stringMatching(new RegExp(`UDP 127\\.0\\.0\\.1:${port}$`))]);
  await p.photo('attend');

  // Avec dix paquets perdus sur cent, le morceau se lit, son sample trouvé.
  const ds = fausseDs(Number(port), SAMPLES, VECTEURS, 10);
  await p.attendre('l’avancement', `document.querySelector('${FEUILLE} [role=progressbar]') !== null`);
  await p.photo('arrive');
  expect(await ds.fin).toMatch(/^reçu/);
  await p.attendre('le morceau lu', `document.querySelector('[aria-label="Samples"] .nom') !== null`);
  // La basse lit un nuage d'un seul sample : l'Atelier le joue lui-même (S751). Seule la piste sans son fichier se distingue.
  const { manque } = REPRISE.sample;
  expect(await p.app.page(PUCES)).toEqual([
    REPRENDRE.telQuel,
    REPRENDRE.telQuel,
    manque,
    REPRENDRE.telQuel,
    REPRENDRE.telQuel,
  ]);
  await p.photo('arrivé');
  await p.toucher(REPRENDRE.reprendre);
  await p.feuille(null);
  await p.lire();
  for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE]) await p.sonne(t, 200);

  // Pendant qu'il joue, un autre arrive : rien ne couvre l'écran. À l'arrêt, renvoyé, il se montre.
  expect(await fausseDs(Number(port), FICHIER_DEMO).fin).toMatch(/^reçu/);
  await annonce(p, WIFI.annonces.recu('Démo'));
  expect(await p.app.page(`document.querySelector('[data-feuille]') === null`)).toBe(true);
  await p.arreter();
  expect(await fausseDs(Number(port), FICHIER_DEMO).fin).toMatch(/^reçu/);
  await p.feuille('importer');
  await p.attendre(
    'la démo choisie',
    `document.querySelector('${FEUILLE} [aria-selected=true]')?.innerText.includes('Démo')`,
  );
  expect(await p.app.page(`document.querySelectorAll('${FEUILLE} [data-ligne]').length`)).toBe(2);
  await p.photo('liste');

  // Éteint : plus aucune prise.
  await p.toucher(WIFI.eteindre);
  await p.attendre('éteint', `document.querySelector('${FEUILLE}').innerText.includes(${s(WIFI.etat.non)})`);
  expect(prises(p)).toEqual([]);
  await p.touche('Escape', {}, '[data-feuille]');
  await p.feuille(null);
  const { projet } = await p.enregistrer('garde');
  expect(sampleDeLaPiste(projet, ACCORDS)?.octets.length).toBeGreaterThan(20_000);
  await p.sansReproche();
});
