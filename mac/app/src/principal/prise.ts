// TakoTakt Atelier : la prise des DS (UDP 5009). Deux la partagent : les morceaux qu'une DS envoie (wifi.ts) et ceux qu'on lui
// envoie (consoles.ts). Elle n'est ouverte que tant que l'un des deux, à la demande de l'utilisateur, la tient.
import { createSocket, type RemoteInfo, type Socket } from 'node:dgram';
import { networkInterfaces } from 'node:os';

import type { EtatWifi } from '../pont/api';
import { PORT_COLIS } from './colis';
import { codeDe } from './fichiers';

/** D'un réseau privé (RFC 1918), sans box, ou du Mac lui-même : jamais d'Internet. */
export const estPrivee = (ip: string): boolean => /^(10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ip);

export type EtatPrise = Pick<EtatWifi, 'ecoute' | 'adresses'>;
const FERMEE: EtatPrise = { ecoute: 'non', adresses: [] };

export interface ClientDeLaPrise {
  /** Un paquet d'un réseau privé. */
  recevoir(octets: Uint8Array, de: RemoteInfo): void;
  /** L'écoute change : macOS a dit non, ou oui ; le port est pris. « non » : la prise est tombée. */
  priseChange(etat: EtatPrise): void;
}

export class Prise {
  etat: EtatPrise = FERMEE;
  private prise: Socket | null = null;
  private ouverture: Promise<void> | null = null;
  private sonde: NodeJS.Timeout | null = null;
  private readonly clients = new Set<ClientDeLaPrise>();

  /** « essai » : à la boucle locale, et à ce port (0 : un port libre) ; « pertes » : tant de paquets sur cent s'y perdent. */
  constructor(
    private readonly essai?: number,
    private readonly pertes = 0,
  ) {}

  /** L'ouvre pour lui, ou relève encore où l'on en est. */
  async prendre(client: ClientDeLaPrise): Promise<void> {
    this.clients.add(client);
    if (this.prise !== null && this.ouverture === null) this.sonder();
    else await (this.ouverture ??= this.ouvrir().finally(() => (this.ouverture = null)));
    if (this.clients.has(client)) client.priseChange(this.etat);
  }

  /** Il n'en a plus besoin ; le dernier la ferme. */
  rendre(client: ClientDeLaPrise): void {
    this.clients.delete(client);
    if (this.clients.size === 0) this.fermer();
  }

  private fermer(): void {
    this.prise?.close();
    this.prise = null;
    if (this.sonde !== null) clearTimeout(this.sonde);
    this.sonde = null;
    this.changer(FERMEE);
  }

  private changer(etat: Partial<EtatPrise>): void {
    this.etat = { ...this.etat, ...etat };
    for (const c of this.clients) c.priseChange(this.etat);
  }

  private async ouvrir(): Promise<void> {
    const { essai } = this;
    // Sans « reuseAddr » : deux copies de l'app ne se partagent pas ce qui arrive.
    const prise = createSocket('udp4');
    this.prise = prise;
    try {
      await new Promise<void>((ok, non) => {
        prise.once('error', non);
        // Rendue avant d'être ouverte.
        prise.once('close', ok);
        prise.bind(essai ?? PORT_COLIS, essai === undefined ? '0.0.0.0' : '127.0.0.1', ok);
      });
    } catch (e) {
      prise.close();
      this.prise = null;
      this.changer({ ecoute: codeDe(e) === 'EADDRINUSE' ? 'pris' : 'refuse', adresses: [] });
      return;
    }
    if (this.prise !== prise) return;
    prise.removeAllListeners('error');
    prise.on('error', () => this.fermer());
    prise.on('message', (octets, de) => {
      if (estPrivee(de.address) && !this.perdu()) for (const c of this.clients) c.recevoir(octets, de);
    });
    this.changer({ ecoute: 'oui' });
    this.sonder();
  }

  /**
   * Relève les adresses du Mac, et touche au réseau : macOS ne demande l'accès qu'à la première chose qu'on y fait, autant
   * que ce soit sous les yeux de l'utilisateur plutôt qu'au premier envoi. Le port 9 : personne ne lit ce qui y va.
   */
  private sonder(): void {
    if (this.prise === null) return;
    if (this.essai !== undefined) {
      this.changer({ adresses: [`127.0.0.1:${this.prise.address().port}`] });
      return;
    }
    const adresses = Object.entries(networkInterfaces()).flatMap(([nom, l]) =>
      nom.startsWith('en') ? (l ?? []).filter((a) => a.family === 'IPv4' && estPrivee(a.address)) : [],
    );
    this.changer({ adresses: adresses.map((a) => a.address) });
    if (adresses.length === 0) return;
    this.prise.setBroadcast(true);
    this.envoyer(new Uint8Array(1), { address: '255.255.255.255', port: 9 });
  }

  private perdu(): boolean {
    return this.pertes > 0 && Math.random() * 100 < this.pertes;
  }

  envoyer(paquet: Uint8Array, a: { address: string; port: number }): void {
    const { prise } = this;
    if (this.perdu()) return;
    prise?.send(paquet, a.port, a.address, (e) => {
      if (this.prise !== prise) return;
      // C'est ainsi que macOS dit non : comme si le réseau n'existait pas. (Une DS qui s'éteint se dit EHOSTDOWN.)
      const refuse = ['EHOSTUNREACH', 'EPERM', 'EACCES'].includes(codeDe(e));
      if (refuse !== (this.etat.ecoute === 'refuse')) this.changer({ ecoute: refuse ? 'refuse' : 'oui' });
      // L'utilisateur répond à macOS, ou va dans ses réglages : on regarde s'il l'a fait.
      if (refuse) this.sonde ??= setTimeout(() => ((this.sonde = null), this.sonder()), 2000);
    });
  }
}
