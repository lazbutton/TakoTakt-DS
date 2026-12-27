// TakoTakt Atelier : les morceaux qu'une DS envoie par le Wi-Fi (Réglages › Projet › Mac, sur la DS). Avec
// l'écran de l'iPad (aquarium.ts), c'est tout ce qui touche au réseau dans l'app : elle n'écoute que si l'utilisateur l'a
// demandé, sur un seul port, et ne répond qu'à qui lui écrit d'un réseau privé.
//
// Un envoi à la fois : une autre DS offre encore, elle aura son tour. Ce qui arrive se range comme sur une carte, un dossier
// par morceau (<morceau>/projets/, <morceau>/sons/), et l'import le relit comme un autre (ds.ts).
import { randomBytes } from 'node:crypto';
import { createSocket, type RemoteInfo, type Socket } from 'node:dgram';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';

import type { DossierSds, EtatWifi } from '../pont/api';
import { Colis, fini, lirePaquet, PORT_COLIS, type Offre } from './colis';
import { listerSds } from './ds';
import { codeDe } from './fichiers';

/** Sans un morceau de la DS pendant ce temps, elle est partie. */
const PATIENCE = 8000;
/** Combien de morceaux reçus on garde : les plus récents. */
const RECUS_MAX = 50;
/** D'un réseau privé (RFC 1918), sans box, ou du Mac lui-même : jamais d'Internet. */
export const estPrivee = (ip: string): boolean => /^(10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ip);

export const SOURD: EtatWifi = { ecoute: 'non', adresses: [], arrive: null, fini: null };

export interface OptionsWifi {
  /** Où ranger ce qui arrive. */
  dossier: string;
  /** Cette app sait-elle lire ce `.sds` ? */
  juger: (chemin: string) => Promise<boolean>;
  change: (etat: EtatWifi) => void;
  /** Dans un essai : à la boucle locale, et à ce port (0 : un port libre). */
  essai?: number | undefined;
  patience?: number;
}

interface Envoi {
  readonly colis: Colis;
  readonly de: RemoteInfo;
  /** L'heure du dernier paquet de la DS. */
  vu: number;
  /** Tout est là : il se range. */
  range: boolean;
}

export class Wifi {
  private etat: EtatWifi = SOURD;
  private prise: Socket | null = null;
  private envoi: Envoi | null = null;
  private minuterie: NodeJS.Timeout | null = null;
  private sonde: NodeJS.Timeout | null = null;
  /** Ce qu'on a dit du dernier : une DS qui ne l'a pas entendu l'offre encore. */
  private dit: { numero: number; paquet: Uint8Array } | null = null;

  constructor(private readonly o: OptionsWifi) {}

  /** Écoute, ou cesse ; rend où l'on en est. */
  async ecouter(oui: boolean): Promise<EtatWifi> {
    if (!oui) this.fermer();
    else if (this.prise === null) await this.ouvrir();
    else this.sonder();
    return this.etat;
  }

  /** Les morceaux reçus, comme une carte. */
  async lister(): Promise<DossierSds> {
    const entrees = await readdir(this.o.dossier, { withFileTypes: true }).catch(() => []);
    const listes = await Promise.all(
      entrees
        .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
        .map((e) => listerSds(join(this.o.dossier, e.name, 'projets'))),
    );
    return { nom: '', chemin: this.o.dossier, fichiers: listes.flatMap((l) => (l.ok ? l.dossier.fichiers : [])) };
  }

  fermer(): void {
    this.prise?.close();
    this.prise = null;
    if (this.sonde !== null) clearTimeout(this.sonde);
    this.sonde = null;
    this.oublier();
    this.changer(SOURD);
  }

  private changer(etat: Partial<EtatWifi>): void {
    this.etat = { ...this.etat, ...etat };
    this.o.change(this.etat);
  }

  private async ouvrir(): Promise<void> {
    const { essai } = this.o;
    // Sans « reuseAddr » : deux copies de l'app ne se partagent pas ce qui arrive.
    const prise = createSocket('udp4');
    this.prise = prise;
    try {
      await new Promise<void>((ok, non) => {
        prise.once('error', non);
        prise.bind(essai ?? PORT_COLIS, essai === undefined ? '0.0.0.0' : '127.0.0.1', ok);
      });
    } catch (e) {
      prise.close();
      this.prise = null;
      this.changer({ ...SOURD, ecoute: codeDe(e) === 'EADDRINUSE' ? 'pris' : 'refuse' });
      return;
    }
    prise.removeAllListeners('error');
    prise.on('error', () => this.fermer());
    prise.on('message', (octets, de) => this.recevoir(octets, de));
    this.changer({ ecoute: 'oui' });
    this.sonder();
  }

  /**
   * Relève les adresses du Mac, et touche au réseau : macOS ne demande l'accès qu'à la première chose qu'on y fait, autant
   * que ce soit sous les yeux de l'utilisateur plutôt qu'au premier envoi. Le port 9 : personne ne lit ce qui y va.
   */
  private sonder(): void {
    if (this.prise === null) return;
    if (this.o.essai !== undefined) {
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

  private envoyer(paquet: Uint8Array, a: { address: string; port: number }): void {
    const { prise } = this;
    prise?.send(paquet, a.port, a.address, (e) => {
      if (this.prise !== prise) return;
      // C'est ainsi que macOS dit non : comme si le réseau n'existait pas. (Une DS qui s'éteint se dit EHOSTDOWN.)
      const refuse = ['EHOSTUNREACH', 'EPERM', 'EACCES'].includes(codeDe(e));
      if (refuse !== (this.etat.ecoute === 'refuse')) this.changer({ ecoute: refuse ? 'refuse' : 'oui' });
      // L'utilisateur répond à macOS, ou va dans ses réglages : on regarde s'il l'a fait.
      if (refuse) this.sonde ??= setTimeout(() => ((this.sonde = null), this.sonder()), 2000);
    });
  }

  private recevoir(octets: Uint8Array, de: RemoteInfo): void {
    const p = estPrivee(de.address) ? lirePaquet(octets) : null;
    if (p === null) return;
    const numero = p.sorte === 'offre' ? p.offre.numero : p.numero;
    if (p.sorte === 'offre' && this.dit?.numero === numero) this.envoyer(this.dit.paquet, de);
    else if (p.sorte === 'offre' && this.envoi === null) this.commencer(p.offre, de);
    const e = this.envoi;
    if (e === null || e.colis.offre.numero !== numero || e.de.address !== de.address || e.de.port !== de.port) return;
    e.vu = performance.now();
    if (p.sorte === 'adieu') {
      if (!e.range) this.finir('coupe');
      return;
    }
    if (p.sorte === 'morceau') e.colis.recevoir(p, e.vu);
    // Elle offre encore, tout étant là : on range, elle attend.
    else if (e.range) this.envoyer(e.colis.patienter(), de);
    this.avancer();
  }

  private commencer(offre: Offre, de: RemoteInfo): void {
    this.envoi = { colis: new Colis(offre), de, vu: performance.now(), range: false };
    this.minuterie = setInterval(() => this.avancer(), 50);
    this.changer({ arrive: { morceau: offre.morceau, console: offre.console, part: 0 } });
  }

  private avancer(): void {
    const e = this.envoi;
    if (e === null || e.range) return;
    if (e.colis.complet) {
      e.range = true;
      void this.ranger(e);
    } else if (performance.now() - e.vu > (this.o.patience ?? PATIENCE)) {
      this.finir('coupe');
    } else {
      const d = e.colis.demander(performance.now());
      if (d !== null) this.envoyer(d, e.de);
      const part = Math.floor(e.colis.part * 100) / 100;
      const { arrive } = this.etat;
      if (arrive !== null && arrive.part !== part) this.changer({ arrive: { ...arrive, part } });
    }
  }

  /** À côté d'abord, puis d'un coup à la place du morceau du même nom : la DS l'a renvoyé. */
  private async ranger(e: Envoi): Promise<void> {
    const [projet, ...sons] = e.colis.offre.fichiers;
    const provisoire = join(this.o.dossier, `.${randomBytes(6).toString('hex')}`);
    const ou = join(this.o.dossier, projet.nom);
    const sds = join('projets', `${projet.nom}.sds`);
    try {
      await mkdir(join(provisoire, 'projets'), { recursive: true });
      await mkdir(join(provisoire, 'sons'));
      await writeFile(join(provisoire, sds), e.colis.octets(0) ?? '');
      for (const [i, son] of sons.entries()) {
        const octets = e.colis.octets(i + 1);
        if (octets !== null) await writeFile(join(provisoire, 'sons', `${son.nom}.son`), octets);
      }
      const lisible = await this.o.juger(join(provisoire, sds));
      if (lisible) {
        await rm(ou, { recursive: true, force: true });
        await rename(provisoire, ou);
        const recus = (await this.lister()).fichiers.sort((a, b) => b.modifie - a.modifie);
        for (const f of recus.slice(RECUS_MAX)) await rm(dirname(dirname(f.chemin)), { recursive: true, force: true });
      }
      if (this.envoi !== e) return;
      this.dit = { numero: e.colis.offre.numero, paquet: fini(e.colis.offre.numero, lisible) };
      this.envoyer(this.dit.paquet, e.de);
      this.finir(lisible ? 'recu' : 'illisible', join(ou, sds));
    } catch (erreur) {
      // Le disque plein, le dossier refusé : la DS dira qu'on ne répond plus.
      console.error(erreur);
      if (this.envoi === e) this.finir('coupe');
    } finally {
      await rm(provisoire, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private finir(comment: 'recu' | 'illisible' | 'coupe', chemin = ''): void {
    const offre = this.envoi?.colis.offre;
    this.oublier();
    if (offre === undefined) return;
    const n = (this.etat.fini?.n ?? 0) + 1;
    this.changer({ arrive: null, fini: { n, morceau: offre.morceau, console: offre.console, comment, chemin } });
  }

  private oublier(): void {
    if (this.minuterie !== null) clearInterval(this.minuterie);
    this.minuterie = null;
    this.envoi = null;
  }
}
