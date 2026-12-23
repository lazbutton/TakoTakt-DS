// L'app entière, avec le vrai moteur : on change ce que montrent les écrans Pas, Son, Modulation et Batterie, on
// enregistre, on ouvre un projet neuf (tout y est au départ), on rouvre : chaque écran est comme on l'avait laissé.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { MODULATION } from '../../src/interface/textes/modulation';
import { SON } from '../../src/interface/textes/son';
import { ecrireProjet, importerProjet } from '../../src/modele';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const s = JSON.stringify;
const ouvertes: Lancee[] = [];
afterEach(() => {
  for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
});

it('un projet rouvert retrouve ses pages et ses voies', async () => {
  const dossier = join(BUILD, `projets-ecran-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const fichier = join(dossier, 'Vue.atelier');
  writeFileSync(fichier, ecrireProjet(importerProjet(DEMO, DEMO_SDS)));
  const app = lancerApp('ecran-garde', { ATELIER_RESTE: '1' });
  ouvertes.push(app);
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
  await app.page(`(() => {
    window.tous = () => [...document.querySelectorAll('button, [role=slider], [role=option]')];
    window.bouton = (nom) => window.tous().find(
      (b) => !b.disabled && (b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0]) === nom);
    window.touche = (key, plus) => window.dispatchEvent(new KeyboardEvent('keydown', { key, metaKey: true, ...plus }));
  })()`);
  const toucher = async (nom: string): Promise<void> => {
    await app.quand(`window.bouton(${s(nom)}) !== undefined`);
    await app.page(`window.bouton(${s(nom)}).click()`);
  };
  const onglet = CADRE.onglets.noms;
  const photo = (nom: string): Promise<unknown> =>
    app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });

  /** Ce que montrent les écrans, d'une piste à l'autre. */
  async function regarder(): Promise<Record<string, unknown>> {
    const vu: Record<string, unknown> = {};
    await toucher('Basse');
    await toucher(onglet.pas);
    await app.quand(`document.querySelectorAll('button.voie').length === 2`);
    vu['derriere'] = await app.page(
      `[...document.querySelectorAll('.ecran .outils button[aria-pressed]')].map((b) => b.innerText.trim() + b.ariaPressed)`,
    );
    vu['voies'] = await app.page(`[...document.querySelectorAll('button.voie .nom')].map((b) => b.innerText)`);
    await toucher(onglet.son);
    await app.quand(`document.querySelector('.ecran-son') !== null`);
    vu['face'] = await app.page(`window.bouton(${s(SON.filtres.moins)}) !== undefined`);
    vu['lfo'] = await app.page(`document.querySelector('.ecran-son [data-dessin]').dataset.dessin`);
    await toucher(onglet.modulation);
    await app.quand(`window.bouton('Macros') !== undefined`);
    vu['grille'] = await app.page(`window.bouton(${s(MODULATION.grille.vues[1])}).ariaChecked`);
    await toucher('Batterie');
    await toucher(onglet.son);
    await app.quand(`/^(Kick|Caisse|Charley)/.test(document.querySelector('.entete .nom')?.innerText)`);
    vu['fut'] = await app.page(`document.querySelector('.entete .nom')?.innerText?.trim()`);
    return vu;
  }

  await app.demander({ faire: 'dialogues', chemins: [fichier, fichier] });
  await app.page(`window.touche('o')`);
  await app.quand(`document.body.innerText.includes('Vue')`);
  const depart = await regarder();
  expect(depart).toMatchObject({ face: false, lfo: 'lfo1', grille: 'false', fut: 'Kick Rond' });

  // On change tout.
  await app.page(
    `[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Caisse')).click()`,
  );
  await app.quand(`document.querySelector('.entete .nom')?.innerText?.trim() === 'Caisse Claire'`);
  await toucher('Basse');
  await app.quand(`document.querySelector('.ecran-son') !== null`);
  await toucher(SON.filtres.plus);
  await app.page(`[...document.querySelectorAll('.ecran-son [data-module=lfo] [role=radio]')][2].click()`);
  await toucher(onglet.modulation);
  await toucher(MODULATION.grille.vues[1]);
  await toucher(onglet.pas);
  await app.quand(`document.querySelectorAll('button.voie').length === 2`);
  await app.page(`document.querySelectorAll('.ecran .outils button[aria-pressed]')[1].click()`);
  await app.page(`document.querySelectorAll('button.voie')[1].click()`);
  await app.quand(`document.querySelectorAll('[role=option]').length > 3`);
  await app.page(`[...document.querySelectorAll('[role=option]')].find((o) => /Réso/.test(o.innerText)).click()`);
  const change = await regarder();
  await photo('change');
  expect(change).toMatchObject({ face: true, lfo: 'lfo3', grille: 'true', fut: 'Caisse Claire' });
  expect(change['derriere']).not.toEqual(depart['derriere']);
  expect(change['voies']).not.toEqual(depart['voies']);

  // Rien de tout cela n'est une modification : ⌘S l'écrit, et le projet neuf s'ouvre sans rien demander.
  await app.page(`window.touche('s')`);
  await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.enregistre('Vue'))})`);
  await app.page(`window.touche('n')`);
  await app.quand(`document.body.innerText.includes(${s(CADRE.sansTitre)})`);
  const neuf = await regarder();
  expect(neuf).toEqual(depart);
  await photo('neuf');

  await app.page(`window.touche('o')`);
  await app.quand(`document.body.innerText.includes('Vue')`);
  // Il se rouvre sur la piste et l'onglet qu'on avait en l'enregistrant.
  await app.quand(`document.querySelector('.entete .nom')?.innerText?.trim() === 'Caisse Claire'`);
  expect(await regarder()).toEqual(change);
  await photo('rouvert');
  expect(app.journal()).not.toMatch(/message refusé|Uncaught/);
  rmSync(dossier, { recursive: true, force: true });
});
