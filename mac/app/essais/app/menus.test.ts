// Le menu de macOS dans l'app entière : chaque entrée choisie par son action (la fenêtre est cachée, un
// menu ne s'y ouvre pas), et ce que la fenêtre en fait. Le vrai moteur, sans carte son.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { REGLAGES as T } from '../../src/interface/textes/reglages';
import { attendreLaFin, lancerApp, type Lancee } from './lancer';

const DOSSIER = join(import.meta.dirname, '../../../build/essais-app', `menus-fichiers-${process.pid}`);
const PROJET = join(DOSSIER, 'Essai.atelier');
let app: Lancee;

beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  app = lancerApp('menus', { ATELIER_RESTE: '1' });
  await app.resultat();
  await app.quand(`document.querySelector('[data-feuille="depart"]') !== null`);
  // « Nouveau » referme le départ sur le projet neuf : on est à Composer.
  await app.page(
    `document.querySelector('[data-feuille]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
  );
  await app.quand(`document.querySelector('[data-feuille]') === null`);
});
afterAll(async () => {
  // Le projet est modifié : demandée poliment, l'app attendrait qu'on dise s'il faut l'enregistrer.
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

const menu = (id: string): Promise<unknown> => app.demander({ faire: 'menu', id });
const q = (selecteur: string): string => `document.querySelector(${JSON.stringify(selecteur)})`;
const titre = (nom: string): Promise<unknown> =>
  app.quand(`${q(`[aria-label="${CADRE.barre.projet(nom)}"]`)} !== null`);
const couper = `[aria-label^="${CADRE.pistes.couper('')}"]`;
const coupee = (): Promise<string> => app.page(`${q(couper)}.getAttribute('aria-pressed')`);
const attendre = async (fait: () => boolean): Promise<void> => {
  while (!fait()) await new Promise((suite) => setTimeout(suite, 50));
};

describe('le menu de macOS', () => {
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
    await app.enregistre();

    // « Nouveau » mène au départ ; « Empty » y crée le morceau.
    await menu('nouveau');
    await app.quand(`${q('[data-depart="empty"]')} !== null`);
    await app.page(`${q('[data-depart="empty"]')}.click()`);
    await titre(CADRE.sansTitre);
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

  it('les réglages : ⌘, les ouvre, À propos aussi, à sa page ; une autre commande les referme', async () => {
    const ouverts = `document.querySelectorAll('[data-feuille="reglages"]').length`;
    const page = `document.querySelector('[data-feuille="reglages"] .corps')?.dataset.page`;
    await menu('reglages');
    await app.quand(`${page} === 'son'`);
    await menu('apropos');
    await app.quand(`${page} === 'apropos'`);
    expect(await app.page(ouverts)).toBe(1);
    expect(await app.page(`${q('[data-feuille] [aria-checked=true]')}.innerText.trim()`)).toBe(T.onglets[3]);
    await menu('mixer');
    await app.quand(`${ouverts} === 0`);
  });
});
