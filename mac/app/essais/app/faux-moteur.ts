#!/usr/bin/env -S node --experimental-transform-types --no-warnings
// Le faux moteur : un vrai processus qui se lance comme atelier-moteur (--prise, --sans-son,
// --importer, --version), parle le même protocole, et rejoue une télémétrie écrite d'avance
// (src/interface/etat/telemetrie-essai.json). Il ne fait aucun son. Node le lance tel quel.
//
//   FAUX_JOURNAL=fichier   y note, une ligne de JSON par fait, ses lancements et ce qu'il reçoit
//   FAUX_PANNE=…           depart   : finit avant d'ouvrir sa prise
//                          bonjour  : finit dès le bonjour
//                          sourd    : ouvre sa prise et ne répond à rien
//                          fige     : dit bonjour, puis ne répond plus (son processus vit encore)
//                          illisible: répond au bonjour par une trame impossible
//
// Une fois lancé, il finit comme le vrai : entrée standard fermée, « au revoir », ou un signal.
import { appendFileSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import { basename, dirname, join } from 'node:path';

import { coder, decoder, Decoupeur, VERSION_PROTOCOLE, type Message } from '../../src/gen/protocole.ts';

const VERSION = '0.0.0-faux';
const args = process.argv.slice(2);
const apres = (nom: string): string | undefined => {
  const i = args.indexOf(nom);
  return i < 0 ? undefined : args[i + 1];
};
const panne = process.env['FAUX_PANNE'];

function noter(fait: Record<string, unknown>): void {
  const ou = process.env['FAUX_JOURNAL'];
  if (ou !== undefined) appendFileSync(ou, JSON.stringify({ pid: process.pid, ...fait }) + '\n');
}

function importer(fichier: string): never {
  const octets = readFileSync(fichier);
  noter({ fait: 'importer', fichier });
  // Un faux .sds : « FAUX » puis le nom du projet. Le reste, le faux moteur le refuse, comme le vrai.
  const texte = octets.toString('utf8');
  if (texte.startsWith('FIGE')) for (;;) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  if (!texte.startsWith('FAUX')) {
    process.stderr.write(`${basename(fichier)} : pas un projet de la DS\n`);
    process.exit(1);
  }
  process.stdout.write(
    JSON.stringify({ format: 'takotakt-ds', version: 7, fichier: basename(fichier), nom: texte.slice(4).trim() }),
  );
  process.exit(0);
}

function servir(chemin: string): void {
  const { arret, lecture, pas_ms } = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../src/interface/etat/telemetrie-essai.json'), 'utf8'),
  ) as { arret: Message[]; lecture: Message[][]; pas_ms: number };
  let secret = '';
  let app: Socket | null = null;
  let horloge: NodeJS.Timeout | undefined;

  const finir = (code: number): never => {
    try {
      unlinkSync(chemin);
      rmdirSync(dirname(chemin));
    } catch {
      // L'app l'a déjà retiré.
    }
    process.exit(code);
  };
  const dire = (...messages: Message[]): void => {
    app?.write(Buffer.concat(messages.map((m) => coder(m))));
  };

  function recu(m: Message): void {
    switch (m.type) {
      case 'bonjour':
        noter({ fait: 'bonjour', juste: m.secret === secret && m.protocole === VERSION_PROTOCOLE });
        if (m.secret !== secret) finir(3);
        if (panne === 'bonjour') finir(4);
        if (panne === 'illisible') {
          app?.write(Buffer.from([255, 255, 255, 255, 0, 0]));
          return;
        }
        dire({ type: 'bonjour_retour', protocole: VERSION_PROTOCOLE, moteur: VERSION, reglages: 495 }, ...arret);
        return;
      case 'ping':
        if (panne !== 'fige') dire({ type: 'pong', jeton: m.jeton });
        return;
      case 'au_revoir':
        noter({ fait: 'au_revoir' });
        finir(0);
        return;
      case 'transport': {
        clearInterval(horloge);
        let pas = 0;
        if (m.lecture === 1) {
          const image = (): void => dire(...(lecture[pas++ % lecture.length] ?? []));
          image();
          horloge = setInterval(image, pas_ms);
        } else dire(...arret);
        break;
      }
      case 'exporter':
        dire({ type: 'export_avance', part: 0.5 }, { type: 'export_fini', ok: 1, chemin: m.chemin, texte: '' });
        break;
    }
    noter({ fait: 'recu', message: m });
  }

  process.stdin.on('data', (d: Buffer) => {
    if (secret !== '') return;
    secret = d.toString('utf8').split('\n')[0] ?? '';
    if (panne === 'depart') finir(5);
    const serveur = createServer((prise) => {
      app = prise;
      const decoupeur = new Decoupeur();
      prise.on('error', () => undefined);
      prise.on('data', (octets: Buffer) => {
        if (panne === 'sourd') return;
        for (const corps of decoupeur.ajouter(octets)) {
          const m = decoder(corps);
          if (m.type !== 'inconnu') recu(m);
        }
      });
    });
    serveur.listen(chemin, () => process.stdout.write('pret\n'));
  });
  process.stdin.on('end', () => finir(0));
  process.on('SIGTERM', () => finir(0));
}

noter({ fait: 'lance', args });
const fichier = apres('--importer');
const prise = apres('--prise');
if (args.includes('--version')) process.stdout.write(VERSION + '\n');
else if (fichier !== undefined) importer(fichier);
else if (prise !== undefined) servir(prise);
else process.exit(2);
