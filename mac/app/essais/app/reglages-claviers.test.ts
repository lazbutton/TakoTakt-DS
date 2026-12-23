// La page Claviers des réglages dans l'app entière, devant un faux moteur qui a trois claviers : ce que chacun joue,
// l'horloge envoyée, un bouton appris (aux réglages, puis d'un clic droit sur une macro) ; et tout est redit à un
// moteur neuf. Aucun vrai port MIDI n'est ouvert.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Message } from '../../src/gen/protocole';
import { MOLETTES, reglage } from '../../src/gen/registre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, montrerLInterface, type Lancee } from './lancer';

const T = CLAVIERS.page;
const s = JSON.stringify;
const JOURNAL = join(import.meta.dirname, `../../../build/essais-app/claviers-faux-${process.pid}.jsonl`);

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('reglages-claviers', {
    ATELIER_RESTE: '1',
    ATELIER_MOTEUR: FAUX_MOTEUR,
    FAUX_JOURNAL: JOURNAL,
    FAUX_MIDI: '1',
  });
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
});
afterAll(async () => {
  // Le projet est modifié : demandée poliment, l'app attendrait qu'on dise s'il faut l'enregistrer.
  app.processus.kill('SIGKILL');
  await attendreLaFin(app.processus.pid ?? 0);
});

/** Ce que le faux moteur a reçu, dans l'ordre. */
const recus = (): Message[] =>
  (existsSync(JOURNAL) ? readFileSync(JOURNAL, 'utf8').trim().split('\n') : [])
    .map((l) => JSON.parse(l) as { fait: string; message?: Message })
    .flatMap((f) => (f.fait === 'recu' && f.message !== undefined ? [f.message] : []));
/** Attend que le dernier message de cette sorte soit celui-là. */
async function recu(attendu: Partial<Message> & { type: Message['type'] }): Promise<void> {
  for (;;) {
    const m = recus().findLast((x) => x.type === attendu.type);
    if (
      m !== undefined &&
      Object.entries(attendu).every(([k, v]) => (m as unknown as Record<string, unknown>)[k] === v)
    )
      return;
    await new Promise((suite) => setTimeout(suite, 20));
  }
}
const nomme = (nom: string): string => `document.querySelector('[aria-label=${s(nom)}]')`;
const cliquer = async (nom: string): Promise<void> => {
  await app.quand(`${nomme(nom)} !== null && !${nomme(nom)}.disabled`);
  await app.page(`${nomme(nom)}.click()`);
};
const option = async (texte: string): Promise<void> => {
  const code = `[...document.querySelectorAll('[role=option]')].find((o) => o.textContent.trim() === ${s(texte)})`;
  await app.quand(`${code} !== undefined`);
  await app.page(`${code}.click()`);
};
const montre = (texte: string): Promise<unknown> => app.quand(`document.body.innerText.includes(${s(texte)})`);
const photo = (nom: string): Promise<unknown> =>
  app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
/** La molette de modulation du dock : le faux moteur en fait tourner le bouton d'un clavier. */
const tourner = (touche: string): Promise<unknown> =>
  app.page(`(() => {
    const m = document.querySelector('footer [role=slider][aria-label*=${s(MOLETTES[1].nom)}]');
    m.dispatchEvent(new KeyboardEvent('keydown', { key: ${s(touche)}, bubbles: true }));
  })()`);

describe('la page Claviers', () => {
  it('montre les claviers, et change ce que chacun joue', async () => {
    await app.demander({ faire: 'menu', id: 'reglages' });
    await app.page(
      `[...document.querySelectorAll('dialog [role=tab]')].find((b) => b.innerText === 'Claviers').click()`,
    );
    await montre('nanoKEY2 (2)');
    // Une session réseau joue par canal, un clavier la piste choisie.
    expect(await app.page(`${nomme(T.joue('TakoTakt DS'))}.textContent.trim()`)).toBe(T.canal);
    expect(await app.page(`${nomme(T.joue('nanoKEY2'))}.textContent.trim()`)).toBe(T.choisie);

    await cliquer(T.joue('nanoKEY2 (2)'));
    await option('Basse');
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, active: 1, horloge: 1 });
    await app.quand(`${nomme(T.joue('nanoKEY2 (2)'))}.textContent.trim() === 'Basse'`);
    await cliquer(T.mener('nanoKEY2 (2)'));
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, horloge: 0 });
    await cliquer(T.ecouter('TakoTakt DS'));
    await recu({ type: 'midi_entree', id: 'ds', active: 0 });
    await app.quand(`${nomme(T.joue('TakoTakt DS'))}.disabled`);
    await photo('claviers');
  });

  it('l’horloge du morceau : le port est à l’app, l’envoi au projet', async () => {
    await option('Boîte à rythmes');
    await recu({ type: 'midi_sortie', id: 's1' });
    await montre(T.portSansEnvoi);
    await app.page(`[...${nomme(T.envoiDuMorceau)}.querySelectorAll('button')].at(-1).click()`);
    await recu({ type: 'reglage', id: reglage('morceau.envoi_horloge').code, valeur: 1 });
    await app.quand(`!document.body.innerText.includes(${s(T.portSansEnvoi)})`);
  });

  it('un bouton s’apprend, mène sa macro, et s’oublie', async () => {
    await cliquer(T.apprendreLa(3));
    await montre(T.tourne);
    await photo('apprendre');
    // Le dock est derrière la fenêtre des réglages : la molette y tourne quand même, comme un vrai bouton.
    await tourner('End');
    await montre(T.bouton(74, 'nanoKEY2'));
    await recu({ type: 'reglage', rang: 2, id: reglage('macro.valeur').code, valeur: 100 });
    await photo('appris');
    await cliquer(T.oublier(3));
    await app.quand(`!document.body.innerText.includes(${s(T.bouton(74, 'nanoKEY2'))})`);
  });

  it('d’un clic droit sur une macro du dock, aussi', async () => {
    await app.page(
      `[...document.querySelectorAll('dialog header button')].find((b) => b.innerText === 'Fermer').click()`,
    );
    await app.quand(`document.querySelector('dialog') === null`);
    const macro = `document.querySelectorAll('footer .macro')[4]`;
    const clicDroit = `${macro}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`;
    await app.page(clicDroit);
    await option(CLAVIERS.macro.apprendre);
    await app.quand(`${macro}.innerText.includes(${s(T.tourne)})`);
    await photo('dock-apprendre');
    // Échap renonce ; on recommence.
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await app.quand(`!${macro}.innerText.includes(${s(T.tourne)})`);
    await app.page(clicDroit);
    await option(CLAVIERS.macro.apprendre);
    await tourner('Home');
    await app.quand(`${macro}.title === ${s(T.bouton(74, 'nanoKEY2'))}`);
    await tourner('End');
    await recu({ type: 'reglage', rang: 4, id: reglage('macro.valeur').code, valeur: 100 });
    await photo('dock-appris');
  });

  it('un moteur neuf retrouve les choix, après le projet', async () => {
    const avant = recus().length;
    const pid = ((await app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
    // Le moteur de cette app, lancé par elle : tué par son numéro.
    process.kill(pid, 'SIGKILL');
    for (;;) {
      if (
        recus()
          .slice(avant)
          .some((m) => m.type === 'midi_lire')
      )
        break;
      await new Promise((suite) => setTimeout(suite, 20));
    }
    const suite = recus().slice(avant);
    const fin = suite.findIndex((m) => m.type === 'projet_fin');
    // La suite répond aux ports qu'il a dits : la piste choisie, encore.
    const midi = suite.filter((m) => m.type.startsWith('midi_')).slice(0, 5);
    expect(suite.findIndex((m) => m.type === 'midi_entree')).toBeGreaterThan(fin);
    expect(midi).toMatchObject([
      { type: 'midi_entree', id: 'k2', active: 1, vers: 1, horloge: 0 },
      { type: 'midi_entree', id: 'ds', active: 0 },
      { type: 'midi_sortie', id: 's1' },
      { type: 'midi_piste', tranche: 0 },
      { type: 'midi_lire' },
    ]);
  });
});
