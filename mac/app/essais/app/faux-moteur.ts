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
//   FAUX_MIDI=1            deux claviers du même nom et la DS sont branchés, un port peut recevoir l'horloge ; la
//                          molette de modulation de l'app y fait tourner le bouton 74 du premier clavier
//   FAUX_DUO=1             l'APC mini mk2 et le MiniLab 3 peuvent se brancher ; « midi_envoyer » vers « essai: » les mène :
//                          « essai:ports » (un octet : 1 l'APC, 2 le MiniLab, 3 les deux) les branche et les débranche ;
//                          « essai:<entrée> » envoie ces octets comme si l'appareil les disait. Comme le vrai, il donne
//                          à l'app ce qui est une surface (midi_surface) et joue le reste (note_jouee, sur midi_piste)
//   FAUX_FILS=1            il a une carte, qui s'ouvre à la première lecture ou à « sortie » ; un de ses quatre fils de
//                          calcul n'entre pas dans le groupe de travail de la carte « a », tous dans celui de « b »
//   FAUX_ECART=4           à la lecture, le garde-fou a joué dans cette tranche
//
// Une fois lancé, il finit comme le vrai : entrée standard fermée, « au revoir », ou un signal.
import { appendFileSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import { basename, dirname, join } from 'node:path';

import {
  coder,
  decoder,
  Decoupeur,
  VERSION_PROTOCOLE,
  type Message,
  type MsgMidiPorts,
} from '../../src/gen/protocole.ts';
import { fausseOnde } from '../../src/interface/etat/fausse-onde.ts';
import { ports as portsDuDuo } from '../unitaires/duo-ports.ts';

const VERSION = '0.0.0-faux';
const args = process.argv.slice(2);
const apres = (nom: string): string | undefined => {
  const i = args.indexOf(nom);
  return i < 0 ? undefined : args[i + 1];
};
const panne = process.env['FAUX_PANNE'];
const UN_PLUGIN_SE_CHARGE = {
  type: 'plugin_dit',
  tranche: 0,
  emplacement: 0,
  id: '',
  presence: 4,
  nom: '',
  editeur: '',
  retard: 0,
  pourquoi: '',
} as const;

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

  // Les ports MIDI qu'on lui invente, et ce que l'app en a choisi.
  const clavier = (id: string, nom: string, reseau: 0 | 1) => ({
    id,
    nom,
    reseau,
    active: 1,
    vers: reseau === 1 ? 254 : 255,
    horloge: 1,
  });
  const ports = {
    type: 'midi_ports' as const,
    entrees: [clavier('k1', 'nanoKEY2', 0), clavier('k2', 'nanoKEY2', 0), clavier('ds', 'TakoTakt DS', 1)],
    sorties: [{ id: 's1', nom: 'Boîte à rythmes' }],
    sortie: '',
  };

  // Le duo de contrôleurs (FAUX_DUO), et le rôle que l'app a donné à chacune de leurs entrées.
  const aLeDuo = process.env['FAUX_DUO'] === '1';
  const surfaces = new Map<string, { canaux: number; controles: readonly number[] }>();
  let pisteJouee = 0;
  let duo: MsgMidiPorts = portsDuDuo();
  /** Ce qu'un appareil envoie : à l'app si c'est une surface, sinon c'est une note du clavier. */
  function jouerDuDuo(entree: string, message: Uint8Array): void {
    if (!duo.entrees.some((e) => e.id === entree)) return;
    const [etat = 0, numero = 0, valeur = 0] = message;
    const s = surfaces.get(entree) ?? { canaux: 0, controles: [] };
    const aLApp = ((s.canaux >> (etat & 15)) & 1) === 1 || ((etat & 0xf0) === 0xb0 && s.controles.includes(numero));
    if (aLApp || etat === 0xf0) dire({ type: 'surface_midi', entree, heure: performance.now() / 1000, message });
    else if ((etat & 0xe0) === 0x80) {
      const velocite = (etat & 0xf0) === 0x90 ? valeur : 0;
      dire({ type: 'note_jouee', tranche: pisteJouee, note: numero, velocite, midi: 1, lecture: 0, pas_morceau: 0 });
    }
  }

  // La carte qu'on lui invente (FAUX_FILS), comme le vrai : dite à la demande, ouverte au premier son.
  const carte = (id: string, nom: string) => ({ id, nom, frequences: [48000] });
  let ouverte = false;
  let choisie = 'a';
  const direSorties = (): void =>
    dire({
      type: 'sorties',
      liste: [carte('a', 'Carte A'), carte('b', 'Carte B')],
      id: choisie,
      frequence: 48000,
      bloc: 256,
    });
  const ouvrir = (): void => {
    ouverte = true;
    if (choisie === 'a') dire({ type: 'fils_du_son', fils: 4, hors_groupe: 1 });
  };
  const aUneCarte = process.env['FAUX_FILS'] === '1';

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
        if (panne === 'charge') dire(UN_PLUGIN_SE_CHARGE);
        return;
      case 'ping':
        if (panne !== 'fige' && panne !== 'charge') dire({ type: 'pong', jeton: m.jeton });
        return;
      case 'au_revoir':
        noter({ fait: 'au_revoir' });
        finir(0);
        return;
      case 'sorties_lire':
        if (aUneCarte) direSorties();
        break;
      case 'sortie':
        if (!aUneCarte) break;
        choisie = m.id === '' ? 'a' : m.id;
        ouvrir();
        direSorties();
        break;
      case 'transport': {
        clearInterval(horloge);
        if (aUneCarte && m.lecture === 1 && !ouverte) ouvrir();
        let pas = 0;
        if (m.lecture === 1) {
          const image = (): void => dire(...(lecture[pas++ % lecture.length] ?? []));
          image();
          horloge = setInterval(image, pas_ms);
          const ecart = process.env['FAUX_ECART'];
          if (ecart !== undefined) dire({ type: 'son_ecarte', tranche: Number(ecart), etage: 0 });
        } else dire(...arret);
        break;
      }
      case 'fut_onde_lire':
        dire(fausseOnde(m));
        break;
      case 'midi_entree':
        ports.entrees = ports.entrees.map((e) =>
          e.id === m.id ? { ...e, active: m.active, vers: m.vers, horloge: m.horloge } : e,
        );
        break;
      case 'midi_sortie':
        ports.sortie = m.id;
        break;
      case 'midi_lire':
        if (process.env['FAUX_MIDI'] === '1') dire(ports);
        else if (aLeDuo) dire(duo);
        break;
      case 'midi_piste':
        pisteJouee = m.tranche;
        break;
      case 'midi_surface':
        surfaces.set(m.id, m);
        break;
      case 'midi_envoyer':
        if (!aLeDuo || !m.id.startsWith('essai:')) break;
        if (m.id === 'essai:ports') {
          const qui = m.messages[0] ?? 0;
          duo = portsDuDuo(...(['apc', 'minilab'] as const).filter((_, k) => ((qui >> k) & 1) === 1));
          dire(duo);
        } else jouerDuDuo(m.id.slice('essai:'.length), m.messages);
        break;
      case 'molette':
        if (process.env['FAUX_MIDI'] === '1' && m.quoi === 1)
          dire({ type: 'controle_midi', entree: 'k1', canal: 0, numero: 74, valeur: m.valeur });
        break;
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
