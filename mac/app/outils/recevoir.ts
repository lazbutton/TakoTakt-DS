// La vraie ROM envoie son morceau à l'app entière, par le Wi-Fi de melonDS : ce que la fausse DS des essais ne peut pas
// montrer (la radio, la carte, l'adresse du Mac vue d'un émulateur). La ROM dit aussi ce que l'envoi coûte à la DS.
//
//   make MESURE=5                                              (à la racine : takotakt-mesure5.nds)
//   node mac/app/outils/recevoir.ts <dossier d'une carte>      le projet en cours de cette carte, et ses samples
//
// L'app est celle des essais : fenêtre cachée, pas de son, le port 5019 (celui des ROM de mesure) à la boucle locale seulement. melonDS, lui, ouvre
// sa fenêtre une dizaine de secondes (outils/mesurer.sh). Rend 0 si chaque octet reçu est celui de la carte.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { lancerApp } from '../essais/app/lancer.ts';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const ROM = join(RACINE, 'takotakt-mesure5.nds');
const carte = process.argv[2];
if (carte === undefined || !existsSync(join(carte, 'takotakt', 'projets')) || !existsSync(ROM)) {
  console.error('usage : make MESURE=5 && node mac/app/outils/recevoir.ts <dossier qui porte takotakt/projets/>');
  process.exit(2);
}

const app = lancerApp('recevoir', { ATELIER_RESTE: '1', ATELIER_WIFI: '5019' });
let bon: boolean;
try {
  await app.resultat();
  await app.page('void window.atelier.ds.suivreLeWifi((e) => (window.wifi = e))');
  await app.page('window.atelier.ds.ecouterLeWifi(true)');
  const rom = spawn(join(RACINE, 'outils', 'mesurer.sh'), [ROM, '60'], {
    env: { ...process.env, CARTE: carte, VITESSE: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let dit = '';
  rom.stdout.on('data', (o: Buffer) => (dit += o.toString()));
  await new Promise((ok) => rom.on('close', ok));
  for (const l of dit.split('\n')) if (/^(Envoi|Mesure)/.test(l)) console.log(l);
  const recus = join(app.dossier, 'donnees', 'from-ds');
  console.log('l’app :', await app.page('JSON.stringify(window.wifi?.fini)'));
  const morceaux = existsSync(recus) ? readdirSync(recus) : [];
  bon = morceaux.length === 1;
  for (const m of morceaux) {
    for (const d of ['projets', 'sons']) {
      for (const f of readdirSync(join(recus, m, d))) {
        const octets = readFileSync(join(recus, m, d, f));
        const pareil = octets.equals(readFileSync(join(carte, 'takotakt', d, f)));
        console.log(`${d}/${f} : ${octets.length} octets, ${pareil ? 'les mêmes' : 'DIFFÉRENTS'}`);
        bon &&= pareil;
      }
    }
  }
} finally {
  app.processus.kill('SIGKILL');
}
process.exit(bon ? 0 : 1);
