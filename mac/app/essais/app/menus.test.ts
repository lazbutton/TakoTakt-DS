// Le menu de macOS dans l'app entière : chaque entrée choisie par son action (la fenêtre est cachée, un
// menu ne s'y ouvre pas), et ce que la fenêtre en fait. Le vrai moteur, sans carte son.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { attendreLaFin, lancerApp, montrerLInterface, type Lancee } from './lancer';

const DOSSIER = join(import.meta.dirname, '../../../build/essais-app', `menus-fichiers-${process.pid}`);
const PROJET = join(DOSSIER, 'Essai.atelier');
const WAV = join(DOSSIER, 'Essai.wav');
let app: Lancee;

beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  app = lancerApp('menus', { ATELIER_RESTE: '1' });
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
});
afterAll(async () => {
  // Le projet est modifié : demandée poliment, l'app attendrait qu'on dise s'il faut l'enregistrer.
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

const menu = (id: string): Promise<unknown> => app.demander({ faire: 'menu', id });
const q = (selecteur: string): string => `document.querySelector(${JSON.stringify(selecteur)})`;
const titre = (nom: string): Promise<unknown> => app.quand(`${q(`[aria-label="Projet : ${nom}"]`)} !== null`);
const onglet = (): Promise<string> => app.page(`${q('[role=tab][aria-selected=true]')}.textContent.trim()`);
const couper = 'nav [aria-label^="Couper "]';
const coupee = (): Promise<string> => app.page(`${q(couper)}.getAttribute('aria-pressed')`);
const attendre = async (fait: () => boolean): Promise<void> => {
  while (!fait()) await new Promise((suite) => setTimeout(suite, 50));
};

describe('le menu de macOS', () => {
  it('Présentation : chaque onglet et le mixage', async () => {
    for (const [id, nom] of [
      ['modulation', 'Modulation'],
      ['effets', 'Effets'],
      ['pas', 'Pas'],
      ['sonotheque', 'Sonothèque'],
      ['son', 'Son'],
    ] as const) {
      await menu(id);
      await app.quand(`${q('[role=tab][aria-selected=true]')}?.textContent.trim() === ${JSON.stringify(nom)}`);
      expect(await onglet()).toBe(nom);
    }
    await menu('mixage');
    await app.quand(`${q('nav .mixage')}.getAttribute('aria-current') === 'true'`);
    await menu('pas');
    await app.quand(`${q('nav .mixage')}.getAttribute('aria-current') === 'false'`);
    expect(await onglet()).toBe('Pas');
  });

  it('Morceau : lire, puis arrêter', async () => {
    await menu('lire');
    await app.quand(`${q('[aria-label="Arrêter"]')} !== null`);
    await menu('lire');
    await app.quand(`${q('[aria-label="Lire"]')} !== null`);
  });

  it('Fichier et Édition : annuler, refaire, enregistrer, nouveau, ouvrir', async () => {
    expect(await coupee()).toBe('false');
    await app.page(`${q(couper)}.click()`);
    await app.quand(`${q(couper)}.getAttribute('aria-pressed') === 'true'`);
    await menu('annuler');
    await app.quand(`${q(couper)}.getAttribute('aria-pressed') === 'false'`);
    await menu('refaire');
    await app.quand(`${q(couper)}.getAttribute('aria-pressed') === 'true'`);

    await app.demander({ faire: 'dialogues', chemins: [PROJET] });
    await menu('enregistrer-sous');
    await titre('Essai');
    const avant = readFileSync(PROJET, 'utf8');
    await menu('annuler');
    await menu('enregistrer');
    await attendre(() => readFileSync(PROJET, 'utf8') !== avant);

    await menu('nouveau');
    await titre('Sans titre');
    await app.demander({ faire: 'dialogues', chemins: [PROJET] });
    await menu('ouvrir');
    await titre('Essai');
  });

  it('⌘Z dans un champ de texte défait la frappe, pas le projet', async () => {
    await app.page(`${q(couper)}.click()`);
    const champ = q('#essai-champ');
    await app.page(`(() => {
      const c = document.body.appendChild(document.createElement('input'));
      c.id = 'essai-champ';
      c.focus();
      document.execCommand('insertText', false, 'abc');
    })()`);
    await menu('annuler');
    await app.quand(`${champ}.value === ''`);
    expect(await coupee()).toBe('true');
    await menu('refaire');
    await app.quand(`${champ}.value === 'abc'`);
    await app.page(`${champ}.remove()`);
  });

  it('Fichier : exporter en WAV, importer', async () => {
    await app.demander({ faire: 'dialogues', chemins: [WAV] });
    await menu('exporter');
    await attendre(() => existsSync(WAV) && statSync(WAV).size > 1000);
    await menu('importer');
    await app.quand(`${q('nav .importer')}.getAttribute('aria-current') === 'true'`);
  });

  it('les réglages : ⌘, les ouvre, À propos aussi, à sa page', async () => {
    const ouverts = `document.querySelectorAll('dialog[open]').length`;
    await menu('reglages');
    await app.quand(`${ouverts} === 1`);
    expect(await onglet0()).toBe('Son');
    await menu('apropos');
    await app.quand(`${q('dialog [role=tab][aria-selected=true]')}.textContent.trim() === 'À propos'`);
    expect(await app.page(ouverts)).toBe(1);
    // Une autre commande les referme.
    await menu('mixage');
    await app.quand(`${ouverts} === 0`);
  });
  const onglet0 = (): Promise<string> => app.page(`${q('dialog [role=tab][aria-selected=true]')}.textContent.trim()`);
});
