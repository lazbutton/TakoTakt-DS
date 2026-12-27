// TakoTakt Atelier : l'écran de l'iPad (src/aquarium/). L'app sert elle-même sa page sur le Wi-Fi, puis lui dit, soixante
// fois par seconde, où en est le morceau et ce qui passe : du JSON que la fenêtre écrit (interface/etat/aquarium.svelte.ts)
// et qu'on transmet tel quel.
//
// Rien ne s'écoute tant que l'utilisateur ne l'a pas demandé. On ne répond qu'à un réseau privé, qu'à une page venue d'ici,
// et de ce que dit l'iPad on n'entend que deux choses : il a été touché, ou un dessin a échoué. Rien n'agit sur le morceau.
//
// L'app s'annonce (Bonjour) : celle de l'iPad la trouve toute seule. Sans elle, l'adresse s'ouvre dans Safari.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { hostname, networkInterfaces } from 'node:os';
import type { Duplex } from 'node:stream';

import type { EtatAquarium, ReponseDeLIPad } from '../pont/api';
import { accord, Oreille, trame } from './fil';
import { codeDe } from './fichiers';
import { estPrivee } from './wifi';

export const PORT = 8420;
/** Une autre copie de l'app, ou autre chose, peut le tenir. */
const PORTS = 5;
export const SERVICE = '_takotakt._tcp';
const ECRANS_MAX = 4;
/** Ce qui attend de partir, en octets : au-delà, l'iPad saute des images ; bien au-delà, il n'est plus là. */
const TROP = 48 * 1024;
const PERDU = 1024 * 1024;

export const ETEINT: EtatAquarium = { ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 };

/** Une adresse d'ici : un réseau privé, ou le lien lui-même ; IPv4 dite en IPv6 comprise. */
export function estDIci(ip: string | undefined): boolean {
  if (ip === undefined) return false;
  const v4 = ip.replace(/^::ffff:/i, '');
  return v4 === '::1' || /^f(e80|[cd][0-9a-f]{2}):/i.test(ip) || estPrivee(v4);
}
/** Le nom par lequel on nous appelle : une adresse, ou un nom du réseau local. Un site qui se ferait passer pour nous
 * (son nom de domaine mené à notre adresse) garderait le sien. */
export const estNotreNom = (hote: string | undefined): boolean =>
  /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.%a-z]+\]|[a-z0-9-]+\.local|localhost)(:\d+)?$/i.test(hote ?? '');

/** Ce que l'iPad a le droit de dire. */
export function lireReponse(texte: string): ReponseDeLIPad | null {
  let x: unknown;
  try {
    x = JSON.parse(texte);
  } catch {
    return null;
  }
  if (typeof x !== 'object' || x === null || !('quoi' in x)) return null;
  if (x.quoi === 'suivante') return { quoi: 'suivante' };
  if (x.quoi !== 'refus' || !('ecran' in x) || !('raison' in x)) return null;
  const { ecran, raison } = x;
  return typeof ecran === 'string' && /^[a-z0-9-]{1,40}$/.test(ecran) && typeof raison === 'string'
    ? { quoi: 'refus', ecran, raison: raison.slice(0, 200) }
    : null;
}

export interface OptionsAquarium {
  /** La page et son icône, telles que outils/aquarium.mjs les a faites. */
  page: string;
  icone: string;
  change: (etat: EtatAquarium) => void;
  repondre: (r: ReponseDeLIPad) => void;
  /** Dans un essai : à la boucle locale, à ce port (0 : un port libre), sans s'annoncer. */
  essai?: number | undefined;
}
interface EcranBranche {
  readonly prise: Duplex;
  /** Le morceau a changé pendant qu'il était en retard : il faut tout lui redire. */
  manque: boolean;
}

export class Aquarium {
  private etat: EtatAquarium = ETEINT;
  private serveur: Server | null = null;
  private annonce: ChildProcess | null = null;
  private readonly prises = new Set<Socket>();
  private readonly ecrans = new Set<EcranBranche>();

  constructor(private readonly o: OptionsAquarium) {}

  /** Écoute, ou cesse ; rend où l'on en est. */
  async ecouter(oui: boolean): Promise<EtatAquarium> {
    if (!oui) this.fermer();
    else if (this.serveur === null) await this.ouvrir();
    return this.etat;
  }

  /** Une nouvelle pour tous les écrans ; « tout » : le morceau y est. */
  dire(texte: string, tout: boolean): void {
    if (this.ecrans.size === 0) return;
    const t = trame(texte);
    let redire = false;
    for (const e of this.ecrans) {
      const attend = e.prise.writableLength;
      if (attend > PERDU) e.prise.destroy();
      else if (attend > TROP) e.manque ||= tout;
      else {
        redire ||= e.manque && !tout;
        e.manque = false;
        e.prise.write(t);
      }
    }
    if (redire) this.changer({ neuf: this.etat.neuf + 1 });
  }

  fermer(): void {
    this.annonce?.stdin?.end();
    this.annonce = null;
    this.serveur?.close();
    this.serveur = null;
    for (const p of this.prises) p.destroy();
    this.prises.clear();
    this.ecrans.clear();
    if (this.etat.ecoute !== 'non') this.changer({ ...ETEINT, neuf: this.etat.neuf });
  }

  private changer(etat: Partial<EtatAquarium>): void {
    this.etat = { ...this.etat, ...etat };
    this.o.change(this.etat);
  }

  // --- La page ------------------------------------------------------------------------------------

  private async ouvrir(): Promise<void> {
    const [page, icone] = await Promise.all([readFile(this.o.page, 'utf8'), readFile(this.o.icone)]);
    // La page n'exécute que son programme à elle, et ne joint que nous.
    const programme = /<script>([\s\S]*)<\/script>/.exec(page)?.[1] ?? '';
    const empreinte = createHash('sha256').update(programme).digest('base64');
    const regle = `default-src 'none'; script-src 'sha256-${empreinte}'; style-src 'unsafe-inline'; img-src 'self'; connect-src ws:; base-uri 'none'; form-action 'none'`;
    const servir = (q: IncomingMessage, r: ServerResponse): void => {
      const chemin = (q.url ?? '').split('?')[0];
      const bon = estDIci(q.socket.remoteAddress) && estNotreNom(q.headers.host) && q.method === 'GET';
      const corps = !bon ? null : chemin === '/' ? page : chemin === '/icone.png' ? icone : null;
      r.writeHead(corps === null ? 404 : 200, {
        'Content-Type': corps === icone ? 'image/png' : 'text/html; charset=utf-8',
        'Content-Security-Policy': regle,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
      });
      r.end(corps ?? '');
    };
    const { essai } = this.o;
    const serveur = createServer({ requestTimeout: 10_000, headersTimeout: 10_000 }, servir);
    this.serveur = serveur;
    serveur.on('connection', (p) => {
      this.prises.add(p);
      p.once('close', () => this.prises.delete(p));
    });
    serveur.on('upgrade', (q, p) => this.brancher(q, p));
    let port = essai ?? PORT;
    for (;;) {
      const erreur = await ecouterA(serveur, port, essai === undefined ? '::' : '127.0.0.1');
      // Éteint pendant qu'il s'ouvrait.
      if (this.serveur !== serveur) {
        serveur.close();
        return;
      }
      if (erreur === null) break;
      if (erreur === 'EADDRINUSE' && essai === undefined && ++port < PORT + PORTS) continue;
      this.serveur = null;
      this.changer({ ...ETEINT, neuf: this.etat.neuf, ecoute: erreur === 'EADDRINUSE' ? 'pris' : 'refuse' });
      return;
    }
    const adresse = serveur.address();
    port = typeof adresse === 'object' && adresse !== null ? adresse.port : port;
    const nom = essai === undefined ? await nomDuMac() : '127.0.0.1';
    if (this.serveur !== serveur) return;
    const ip = essai === undefined ? adressesDuMac() : [];
    this.changer({ ecoute: 'oui', adresses: [nom, ...ip].map((a) => `${a}:${port}`) });
    if (essai === undefined) this.annonce = annoncer(nom.replace(/\.local$/, ''), port);
  }

  // --- Le fil -------------------------------------------------------------------------------------

  private brancher(q: IncomingMessage, prise: Duplex): void {
    const cle = q.headers['sec-websocket-key'];
    const { host, origin } = q.headers;
    const bon =
      estDIci(q.socket.remoteAddress) &&
      estNotreNom(host) &&
      // La page vient d'ici : un site ouvert sur ce réseau n'écoute pas.
      origin === `http://${host ?? ''}` &&
      (q.url ?? '').startsWith('/fil') &&
      typeof cle === 'string' &&
      this.ecrans.size < ECRANS_MAX;
    if (!bon) {
      prise.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    // Chaque nouvelle part tout de suite.
    q.socket.setNoDelay(true);
    q.socket.setTimeout(0);
    prise.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accord(cle)}\r\n\r\n`,
    );
    const ecran: EcranBranche = { prise, manque: false };
    const oreille = new Oreille();
    this.ecrans.add(ecran);
    const partir = (): void => {
      if (this.ecrans.delete(ecran)) this.changer({ ecrans: this.ecrans.size });
    };
    prise.on('data', (octets: Buffer) => {
      const l = oreille.entendre(octets);
      if (l === null) return void prise.destroy();
      for (const m of l) {
        if (m.code === 'adieu') return void prise.end(trame(m.octets, 'adieu'));
        if (m.code === 'ping') prise.write(trame(m.octets, 'pong'));
        else {
          const r = lireReponse(m.octets.toString('utf8'));
          if (r !== null) this.o.repondre(r);
        }
      }
    });
    prise.on('error', () => prise.destroy());
    prise.on('close', partir);
    prise.on('end', () => prise.end());
    // Il arrive : la fenêtre lui dit tout.
    this.changer({ ecrans: this.ecrans.size, neuf: this.etat.neuf + 1 });
  }
}

/** Rend le code de l'erreur ; null : il écoute. */
function ecouterA(serveur: Server, port: number, hote: string): Promise<string | null> {
  return new Promise((ok) => {
    const non = (e: Error): void => ok(codeDe(e));
    serveur.once('error', non);
    serveur.listen({ port, host: hote }, () => {
      serveur.off('error', non);
      serveur.on('error', () => undefined);
      ok(null);
    });
  });
}

/** Le nom du Mac sur le réseau local, celui de Réglages Système › Général › Partage. */
function nomDuMac(): Promise<string> {
  return new Promise((ok) => {
    execFile('/usr/sbin/scutil', ['--get', 'LocalHostName'], (e, dit) => {
      const nom = e === null ? dit.trim() : hostname().replace(/\..*$/, '');
      ok(`${nom}.local`);
    });
  });
}
const adressesDuMac = (): string[] =>
  Object.entries(networkInterfaces()).flatMap(([nom, l]) =>
    nom.startsWith('en')
      ? (l ?? []).flatMap((a) => (a.family === 'IPv4' && estPrivee(a.address) ? [a.address] : []))
      : [],
  );

/** L'app s'annonce par le programme de macOS. Le nôtre meurt-il sans le dire, son entrée se ferme, et l'annonce avec. */
function annoncer(nom: string, port: number): ChildProcess {
  const p = spawn(
    '/bin/sh',
    [
      '-c',
      '/usr/bin/dns-sd -R "$1" "$2" local "$3" >/dev/null 2>&1 & p=$!; read -r _; kill $p',
      'sh',
      nom,
      SERVICE,
      String(port),
    ],
    { stdio: ['pipe', 'ignore', 'ignore'] },
  );
  p.on('error', () => undefined);
  p.stdin?.on('error', () => undefined);
  return p;
}
