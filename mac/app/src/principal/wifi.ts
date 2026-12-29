// TakoTakt Atelier : les morceaux qu'une DS envoie par le Wi-Fi (Réglages › Projet › Mac, sur la DS). Avec
// l'écran de l'iPad (aquarium.ts), c'est tout ce qui touche au réseau dans l'app : elle n'écoute que si l'utilisateur l'a
// demandé, sur un seul port, et ne répond qu'à qui lui écrit d'un réseau privé.
//
// Un envoi à la fois : une autre DS offre encore, elle aura son tour. Ce qui arrive se range comme sur une carte, un dossier
// par morceau (<morceau>/projets/, <morceau>/sons/), et l'import le relit comme un autre (ds.ts).
import { randomBytes } from 'node:crypto';
import type { RemoteInfo } from 'node:dgram';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { DossierSds, EtatWifi } from '../pont/api';
import { Colis, fini, lirePaquet, type Offre } from './colis';
import { listerSds } from './ds';
import { Prise, type ClientDeLaPrise, type EtatPrise } from './prise';

/** Sans un morceau de la DS pendant ce temps, elle est partie. */
const PATIENCE = 8000;
/** Combien de morceaux reçus on garde : les plus récents. */
const RECUS_MAX = 50;
export { estPrivee } from './prise';

export const SOURD: EtatWifi = { ecoute: 'non', adresses: [], arrive: null, fini: null };

export interface OptionsWifi {
  /** Où ranger ce qui arrive. */
  dossier: string;
  /** Cette app sait-elle lire ce `.sds` ? */
  juger: (chemin: string) => Promise<boolean>;
  change: (etat: EtatWifi) => void;
  /** Celle qu'elle partage avec ce qui part vers la DS ; sans elle, une à elle. */
  prise?: Prise;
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

export class Wifi implements ClientDeLaPrise {
  private etat: EtatWifi = SOURD;
  private readonly prise: Prise;
  private envoi: Envoi | null = null;
  private minuterie: NodeJS.Timeout | null = null;
  /** Ce qu'on a dit du dernier : une DS qui ne l'a pas entendu l'offre encore. */
  private dit: { numero: number; paquet: Uint8Array } | null = null;

  constructor(private readonly o: OptionsWifi) {
    this.prise = o.prise ?? new Prise(o.essai);
  }

  /** Écoute, ou cesse ; rend où l'on en est. */
  async ecouter(oui: boolean): Promise<EtatWifi> {
    if (oui) await this.prise.prendre(this);
    else this.fermer();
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
    this.prise.rendre(this);
    this.oublier();
    this.changer(SOURD);
  }

  priseChange(etat: EtatPrise): void {
    // Tombée : ce qui arrivait ne viendra plus.
    if (etat.ecoute === 'non') this.oublier();
    this.changer(etat.ecoute === 'non' ? SOURD : etat);
  }

  private changer(etat: Partial<EtatWifi>): void {
    this.etat = { ...this.etat, ...etat };
    this.o.change(this.etat);
  }

  recevoir(octets: Uint8Array, de: RemoteInfo): void {
    const p = lirePaquet(octets);
    if (p === null) return;
    const numero = p.sorte === 'offre' ? p.offre.numero : p.numero;
    if (p.sorte === 'offre' && this.dit?.numero === numero) this.prise.envoyer(this.dit.paquet, de);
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
    else if (e.range) this.prise.envoyer(e.colis.patienter(), de);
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
      if (d !== null) this.prise.envoyer(d, e.de);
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
      this.prise.envoyer(this.dit.paquet, e.de);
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
