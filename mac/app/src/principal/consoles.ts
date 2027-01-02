// TakoTakt Atelier : les DS du réseau qui attendent un morceau, et leur en envoyer un (S652). Le protocole : colis.ts. L'envoi
// tout entier, et la carte : vers-ds.ts.
//
// L'app ne cherche personne : une DS ne paraît ici que tant que son utilisateur lui a demandé d'attendre, et rien ne part que
// vers celle qui a été choisie, à l'adresse d'où elle l'a dit. C'est elle qui demande chaque octet.
import type { RemoteInfo } from 'node:dgram';

import type { DestinationDs, EtatVersDs, FinVersDs, RaisonVersDs } from '../pont/api';
import { adieu, lireArrivee, morceauDe, placesVoulues, proposer, type Attente, type FichierPropose } from './colis';
import { NOM_DE_SON } from './ds';
import type { ClientDeLaPrise, EtatPrise, Prise } from './prise';

/** Elle dit qu'elle attend toutes les 400 ms : sans un mot d'elle pendant ce temps, elle n'attend plus. */
const VUE = 2500;
/** Sans un mot d'elle pendant ce temps, l'envoi est perdu. */
const PATIENCE = 8000;
/** On propose, jusqu'à ce qu'elle demande. */
const REDITE = 300;
/** Au-delà, ce n'est plus un groupe d'amis : quelqu'un du réseau en invente. */
const VUES_MAX = 16;
/** Un arrêt se redit : la radio en perd. */
const ADIEUX = 5;

export interface OptionsConsoles {
  prise: Prise;
  /** L'écoute change, ou une console vient, ou s'en va. */
  change: () => void;
  patience?: number | undefined;
}
interface Vue {
  readonly attente: Attente;
  readonly de: RemoteInfo;
  vu: number;
}
interface Envoi {
  readonly jeton: number;
  readonly de: RemoteInfo;
  readonly fichiers: readonly FichierPropose[];
  readonly avancer: (part: number) => void;
  readonly finir: (fin: FinVersDs) => void;
  /** Ce qu'il reste de sa dernière demande : le fichier, et des places dedans. */
  places: { fichier: number; ou: number[] };
  ecart: number;
  entendue: boolean;
  vu: number;
  /** Ce qu'elle a dit avoir, et ce qui est parti depuis ; ce qu'elle veut en tout. */
  acquis: number;
  total: number;
  part: number;
}

const FINS: Record<number, RaisonVersDs> = { 2: 'refuse', 3: 'pleine', 4: 'protegee' };

export class Consoles implements ClientDeLaPrise {
  ecoute: EtatVersDs['ecoute'] = 'non';
  private readonly vues = new Map<string, Vue>();
  private menage: NodeJS.Timeout | null = null;
  private envoi: Envoi | null = null;

  constructor(private readonly o: OptionsConsoles) {}

  /** Celles qui attendent, par leur nom. */
  get destinations(): DestinationDs[] {
    return [...this.vues]
      .map(([id, v]): DestinationDs => ({
        id,
        sorte: 'console',
        nom: v.attente.console.replace(/\p{Cc}/gu, '').trim() || 'DS',
        lit: v.attente.projet,
      }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'en') || a.id.localeCompare(b.id));
  }

  async chercher(oui: boolean): Promise<void> {
    if (oui) {
      this.menage ??= setInterval(() => this.trier(), 500);
      await this.o.prise.prendre(this);
      return;
    }
    if (this.menage !== null) clearInterval(this.menage);
    this.menage = null;
    this.vues.clear();
    this.ecoute = 'non';
    // Un envoi en route garde la prise jusqu'à sa fin.
    if (this.envoi === null) this.o.prise.rendre(this);
  }

  priseChange({ ecoute }: EtatPrise): void {
    if (ecoute === 'non') {
      this.vues.clear();
      this.envoi?.finir({ ok: false, raison: 'partie', detail: 'the network is gone' });
    }
    this.ecoute = this.menage === null ? 'non' : ecoute;
    this.o.change();
  }

  /** Celles qui se sont tues s'en vont. */
  private trier(): void {
    const t = performance.now();
    const avant = this.vues.size;
    // Celle à qui l'on envoie ne dit plus qu'elle attend : elle reste.
    for (const [id, v] of this.vues) if (t - v.vu > VUE && v.attente.jeton !== this.envoi?.jeton) this.vues.delete(id);
    if (this.vues.size !== avant) this.o.change();
  }

  recevoir(octets: Uint8Array, de: RemoteInfo): void {
    const p = lireArrivee(octets);
    if (p === null) return;
    if (p.sorte === 'attend') {
      if (this.menage === null) return;
      // L'adresse et le jeton : la même console qui recommence en est une autre.
      const id = `console:${de.address}:${p.attente.jeton.toString(16)}`;
      const vue = this.vues.get(id);
      if (vue !== undefined) {
        vue.vu = performance.now();
        return;
      }
      for (const [autre, v] of this.vues)
        if (v.de.address === de.address && v.de.port === de.port) this.vues.delete(autre);
      if (this.vues.size >= VUES_MAX) return;
      this.vues.set(id, { attente: p.attente, de, vu: performance.now() });
      this.o.change();
      return;
    }
    const e = this.envoi;
    if (e === null || p.jeton !== e.jeton || de.address !== e.de.address || de.port !== e.de.port) return;
    e.vu = performance.now();
    if (p.sorte === 'adieu') {
      e.finir({ ok: false, raison: 'partie', detail: 'stopped on the DS' });
    } else if (p.sorte === 'range') {
      // Le nom qu'elle dit se montre : un vrai nom de fichier, ou celui qu'on lui portait.
      const fichier = NOM_DE_SON.test(p.nom) ? p.nom : (e.fichiers[0]?.nom ?? '');
      if (p.comment === 1) e.finir({ ok: true, fichier });
      else e.finir({ ok: false, raison: FINS[p.comment] ?? 'moteur', detail: `the DS says ${p.comment}` });
    } else {
      e.entendue = true;
      e.ecart = p.ecart;
      // Sa demande remplace celle d'avant : elle redit tout ce qui lui manque.
      e.places = { fichier: p.fichier, ou: placesVoulues(p.position, p.voulus) };
      e.acquis = p.acquis;
      e.total = p.total;
      this.avancer(e);
    }
  }

  /** Sa demande ne vient que toutes les 32 places : entre deux, on compte ce qui est parti. Ce que la radio a perdu ne fait pas reculer. */
  private avancer(e: Envoi): void {
    const part = e.total === 0 ? 0 : Math.min(1, Math.floor((e.acquis / e.total) * 100) / 100);
    if (part > e.part) e.avancer((e.part = part));
  }

  /** L'envoie à cette console, et répond quand elle l'a rangé, ou pourquoi non. */
  envoyer(
    id: string,
    morceau: string,
    fichiers: readonly FichierPropose[],
    avancer: (part: number) => void,
    arret: AbortSignal,
  ): Promise<FinVersDs> {
    const vue = this.vues.get(id);
    if (vue === undefined) return Promise.resolve({ ok: false, raison: 'partie', detail: `${id}: not there` });
    const { attente, de } = vue;
    const rate = (raison: RaisonVersDs, detail: string): Promise<FinVersDs> =>
      Promise.resolve({ ok: false, raison, detail });
    const [projet] = fichiers;
    // Une DS d'avant ne lirait pas ce projet : inutile de le lui porter.
    const version =
      projet === undefined ? 0 : new DataView(projet.octets.buffer, projet.octets.byteOffset).getUint16(4, true);
    if (version > attente.projet) return rate('refuse', `song version ${version}, the DS reads ${attente.projet}`);
    const { jeton } = attente;
    const { prise } = this.o;
    return new Promise((ok) => {
      const minuteries: NodeJS.Timeout[] = [];
      let prochain: NodeJS.Timeout | null = null;
      const stopper = (): void => {
        for (let i = 0; i < ADIEUX; i++) setTimeout(() => prise.envoyer(adieu(jeton), de), i * 60);
        e.finir({ ok: false, raison: 'arret', detail: '' });
      };
      const e: Envoi = {
        jeton,
        de,
        fichiers,
        avancer,
        places: { fichier: 0, ou: [] },
        ecart: 6,
        entendue: false,
        vu: performance.now(),
        acquis: 0,
        total: 0,
        part: 0,
        finir: (fin) => {
          if (this.envoi !== e) return;
          this.envoi = null;
          for (const m of minuteries) clearInterval(m);
          if (prochain !== null) clearTimeout(prochain);
          arret.removeEventListener('abort', stopper);
          // Elle n'attend plus : pour en recevoir un autre, on le lui redemande.
          this.vues.delete(id);
          this.o.change();
          // (Les adieux partent encore, s'il y en a.)
          if (this.menage === null) setTimeout(() => this.menage === null && prise.rendre(this), ADIEUX * 60);
          ok(fin);
        },
      };
      this.envoi = e;
      if (arret.aborted) {
        stopper();
        return;
      }
      arret.addEventListener('abort', stopper);
      const proposition = proposer(jeton, morceau, fichiers);
      const dire = (): void => {
        if (!e.entendue) prise.envoyer(proposition, de);
        if (performance.now() - e.vu > (this.o.patience ?? PATIENCE))
          e.finir({ ok: false, raison: 'partie', detail: 'the DS stopped answering' });
      };
      dire();
      minuteries.push(setInterval(dire, REDITE));
      const porter = (): void => {
        const { fichier, ou } = e.places;
        const octets = fichiers[fichier]?.octets;
        const place = ou.shift();
        const m = octets === undefined || place === undefined ? null : morceauDe(jeton, fichier, octets, place);
        if (m !== null) {
          prise.envoyer(m, de);
          e.acquis += m.length - 16;
          this.avancer(e);
        }
        prochain = setTimeout(porter, m === null ? 2 : e.ecart);
      };
      porter();
    });
  }
}
