// Du morceau à la carte de la DS, l'app entière et le vrai moteur (S652) : ce que la page demande à window.atelier.versDs, la
// carte qui vient et s'en va, le morceau relu sur elle comme un autre ; puis une DS qui attend sur le réseau. Sans fenêtre :
// essais/unitaires/vers-ds-carte.test.ts et vers-ds-wifi.test.ts.
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { importerProjet, versDs } from '../../src/modele';
import type { EtatVersDs, FinVersDs } from '../../src/pont/api';
import { relireParLeMoteur } from '../../src/principal/ds';
import { BUILD } from '../unitaires/dossier';
import { dsQuiAttend } from '../unitaires/fausse-ds';
import { FICHIER_DEMO, partir, s, toutFermer } from './parcours';
import { famille, prisesReseau } from './processus';

afterEach(toutFermer);

it('la page l’envoie sur la carte, et l’y retrouve', async () => {
  const p = await partir('vers-ds');
  const lu = await relireParLeMoteur(join(BUILD, 'moteur', 'atelier-moteur'), FICHIER_DEMO);
  if (!lu.ok) throw new Error(lu.detail);
  const { demande } = versDs(importerProjet(JSON.stringify(lu.projet), new Uint8Array(readFileSync(FICHIER_DEMO))));

  await p.app.page(`window.vus = []; void window.atelier.versDs.suivre((e) => window.vus.push(e))`);
  const etat = await p.app.page<EtatVersDs>('window.atelier.versDs.chercher(true)');
  expect(etat.destinations).toEqual([{ id: 'carte:R4', sorte: 'carte', nom: 'R4' }]);
  const fin = await p.app.page<FinVersDs>(`(async () => {
    const pret = await window.atelier.versDs.preparer(${s(demande)});
    return pret.ok ? window.atelier.versDs.envoyer(pret.pret, 'carte:R4') : pret;
  })()`);
  // La carte porte déjà la démo : elle reste, celle-ci prend un autre nom.
  expect(fin).toEqual({ ok: true, fichier: 'demo_2' });
  expect(readdirSync(p.carte).sort()).toEqual(['demo.sds', 'demo_2.sds']);
  expect(readFileSync(join(p.carte, 'demo_2.sds')).equals(readFileSync(FICHIER_DEMO))).toBe(true);
  expect(
    await p.app.page(`window.atelier.ds.cartes().then((c) => c.flatMap((x) => x.fichiers.map((f) => f.nom)))`),
  ).toEqual(['demo', 'demo_2']);
  expect(await p.app.page('window.vus.some((e) => e.envoi?.part === 1) && window.vus.at(-1).envoi === null')).toBe(
    true,
  );

  // Une carte arrive, l'autre s'en va : la page l'apprend sans rien demander.
  const volumes = join(p.dossier, 'volumes');
  mkdirSync(join(volumes, 'NO NAME', 'takotakt', 'projets'), { recursive: true });
  rmSync(join(volumes, 'R4'), { recursive: true });
  await p.attendre('l’autre carte', `window.vus.at(-1).destinations.map((d) => d.nom).join() === 'NO NAME'`);

  // Une DS du réseau attend : elle paraît, reçoit, et s'en va. L'app n'a de prise que tant qu'elle cherche.
  const prises = (): string[] => prisesReseau(famille(p.app.processus.pid ?? 0));
  const [port] = prises().map((x) => Number(x.split(':').at(-1)));
  const ds = dsQuiAttend(port ?? 0, join(p.dossier, 'ds'), { pertes: 10, nom: 'Laz' });
  await p.attendre(
    'la console',
    `window.vus.at(-1).destinations.map((d) => d.sorte + d.nom).join() === 'carteNO NAME,consoleLaz'`,
  );
  const recu = await p.app.page<FinVersDs>(`(async () => {
    const pret = await window.atelier.versDs.preparer(${s(demande)});
    return pret.ok ? window.atelier.versDs.envoyer(pret.pret, window.vus.at(-1).destinations[1].id) : pret;
  })()`);
  expect([recu, await ds.fin]).toEqual([{ ok: true, fichier: 'demo' }, 'rangé demo']);
  expect(readFileSync(join(p.dossier, 'ds/takotakt/projets/demo.sds')).equals(readFileSync(FICHIER_DEMO))).toBe(true);
  await p.app.page('window.atelier.versDs.chercher(false)');
  expect(prises()).toEqual([]);
});
