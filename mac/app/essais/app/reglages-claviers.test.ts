// La page Claviers des réglages dans l'app entière, devant un faux moteur qui a trois claviers : ce que chacun joue,
// l'horloge envoyée, et tout est redit à un moteur neuf. Le bouton appris : grille-reglages.test.ts. Aucun vrai port
// MIDI n'est ouvert.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Message } from '../../src/gen/protocole';
import { reglage } from '../../src/gen/registre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { REGLAGES } from '../../src/interface/textes/reglages';
import { ouvrirLaGrille, type Grille } from './grille';
import { BUILD, s, toutFermer } from './parcours';

const T = CLAVIERS.page;
const JOURNAL = join(BUILD, `claviers-faux-${process.pid}.jsonl`);

let g: Grille;
beforeAll(async () => {
  g = await ouvrirLaGrille('reglages-claviers', { faux: true, env: { FAUX_JOURNAL: JOURNAL, FAUX_MIDI: '1' } });
});
afterAll(toutFermer);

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
const nomme = (nom: string): string => `document.querySelector('[data-feuille] [aria-label=${s(nom)}]')`;
const montre = (texte: string): Promise<unknown> => g.attendre(texte, `document.body.innerText.includes(${s(texte)})`);
const choisir = async (groupe: string, nom: string): Promise<void> => {
  const code = `[...document.querySelectorAll('[data-feuille] [aria-label=${s(groupe)}] [role=radio]')].find((b) => b.innerText.trim().split('\\n')[0] === ${s(nom)})`;
  await g.attendre(`${groupe} : ${nom}`, `${code} !== undefined`);
  await g.app.page(`${code}.click()`);
};

describe('la page Claviers', () => {
  it('montre les claviers, et change ce que chacun joue', async () => {
    await g.app.demander({ faire: 'menu', id: 'reglages' });
    await g.attendre('les réglages', `document.querySelector('[data-feuille="reglages"]') !== null`);
    await choisir(REGLAGES.titre, REGLAGES.onglets[1]);
    await montre('nanoKEY2 (2)');
    // Une session réseau joue par canal, un clavier la piste choisie.
    expect(await g.app.page(`${nomme(T.joue('TakoTakt DS'))}.innerText.trim()`)).toBe(T.canal);
    expect(await g.app.page(`${nomme(T.joue('nanoKEY2'))}.innerText.trim()`)).toBe(T.choisie);

    await g.toucher(T.joue('nanoKEY2 (2)'));
    await g.toucher('Basse');
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, active: 1, horloge: 1 });
    await g.attendre('Basse', `${nomme(T.joue('nanoKEY2 (2)'))}.innerText.trim() === 'Basse'`);
    await g.toucher(T.mener('nanoKEY2 (2)'));
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, horloge: 0 });
    await g.toucher(T.ecouter('TakoTakt DS'));
    await recu({ type: 'midi_entree', id: 'ds', active: 0 });
    await g.attendre('plus de choix', `${nomme(T.joue('TakoTakt DS'))}.disabled`);
    await g.photo('claviers');
  });

  it('l’horloge du morceau : le port est à l’app, l’envoi au projet', async () => {
    await choisir(T.versOu, 'Boîte à rythmes');
    await recu({ type: 'midi_sortie', id: 's1' });
    await montre(T.portSansEnvoi);
    await choisir(T.envoiDuMorceau, T.nonOui[1]);
    await recu({ type: 'reglage', id: reglage('morceau.envoi_horloge').code, valeur: 1 });
    await g.attendre('envoyé', `!document.body.innerText.includes(${s(T.portSansEnvoi)})`);
  });

  it('un moteur neuf retrouve les choix, après le projet', async () => {
    const avant = recus().length;
    const pid = ((await g.app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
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
