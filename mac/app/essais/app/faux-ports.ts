// Les deux contrôleurs devant l'app entière et le vrai moteur (S73) : celui que lance l'app prend de faux ports
// (atelier-moteur --faux-midi, mac/moteur/src/materiel/midi_essai.h), menés d'ici. Aucun vrai port ne s'ouvre. L'app n'en
// sait rien : son moteur est un script, qui devient le vrai avec deux options de plus. Seul le mode d'essai prend un autre
// moteur que le sien (ATELIER_MOTEUR, src/principal/mode.ts).
//
// Le moteur note, avec sa trame, ce que joue chaque appareil et ce qu'il reçoit (dit.txt), et chaque message de l'app
// (messages-<son numéro>.txt, le journal de S49) : de quoi compter en trames ce que met un pad à faire ce qu'il fait.
import {
  closeSync,
  constants,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { decoder, type MessageVersMoteur } from '../../src/gen/protocole';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { Lampes, ports, type Envoi, type Qui } from '../unitaires/duo';
import { ouvrirLaGrille, type DepartDeGrille, type Grille } from './grille';
import { MOTEUR } from './lancer';
import { BUILD, s } from './parcours';

/** Ce que le moteur a noté des appareils. « joue » : l'appareil a joué ; « envoi » : il a reçu ; « perdu » : absent. */
export interface Dit {
  readonly quoi: 'ouvert' | 'joue' | 'envoi' | 'perdu';
  readonly trame: number;
  /** L'heure du Mac, en millisecondes. */
  readonly heure: number;
  readonly port: string;
  readonly octets: readonly number[];
}
/** Un message de l'app, la trame du moteur où il est arrivé, et l'heure du Mac (ms). */
export type Arrive = MessageVersMoteur & { readonly trame: number; readonly heure: number };

export interface FauxPorts {
  readonly env: Readonly<Record<string, string>>;
  /** Ce qui est branché : le moteur le relit quand il s'ouvre, et tout de suite s'il l'est. */
  brancher(...qui: readonly Qui[]): void;
  /** Ces messages, à la suite, comme si l'appareil les disait. */
  jouer(...l: readonly Envoi[]): void;
  dits(): Dit[];
  /** Ce que l'app a dit au moteur ; « lancement » : son rang, le dernier sans rien. */
  arrives(lancement?: number): Arrive[];
  /** Ce que montrent les appareils, d'après tout ce qu'ils ont reçu. */
  lampes(): Lampes;
}

const hexa = (octets: readonly number[]): string => octets.map((o) => o.toString(16).padStart(2, '0')).join('');
/** Les lignes entières : le moteur est peut-être en train d'écrire la dernière. */
const lignes = (chemin: string): string[] =>
  existsSync(chemin) ? readFileSync(chemin, 'utf8').split('\n').slice(0, -1) : [];

export function fauxPorts(nom: string): FauxPorts {
  const dossier = join(BUILD, `ports-${nom}-${process.pid}`);
  mkdirSync(dossier, { recursive: true });
  const moteur = join(dossier, 'moteur.sh');
  writeFileSync(
    moteur,
    `#!/bin/sh
if [ "$1" = --prise ]; then set -- "$@" --faux-midi "${dossier}" --journal "${dossier}/messages-$(date +%s)-$$.txt"; fi
exec "${MOTEUR}" "$@"
`,
    { mode: 0o755 },
  );
  const ordres = (l: readonly string[]): void => {
    // Sans personne au bout, un tube s'ouvre quand même s'il l'est dans les deux sens : rien n'attend jamais.
    const f = openSync(join(dossier, 'ordres'), constants.O_RDWR | constants.O_NONBLOCK);
    try {
      writeFileSync(f, l.map((x) => `${x}\n`).join(''));
    } finally {
      closeSync(f);
    }
  };
  const f: FauxPorts = {
    env: { ATELIER_MOTEUR: moteur },
    brancher: (...qui) => {
      const { entrees, sorties } = ports(...qui);
      const l = [...entrees.map((e) => ['e', e.id, e.nom]), ...sorties.map((e) => ['s', e.id, e.nom])];
      writeFileSync(join(dossier, 'ports.txt'), l.map((x) => `${x.join('\t')}\n`).join(''));
      if (existsSync(join(dossier, 'ordres'))) ordres(['ports']);
    },
    jouer: (...l) => ordres(l.map(([id, o]) => `joue\t${id}\t${hexa(o)}`)),
    dits: () =>
      lignes(join(dossier, 'dit.txt')).map((l) => {
        const [quoi = '', trame = '', us = '', port = '', o = ''] = l.split('\t');
        return {
          quoi: quoi as Dit['quoi'],
          trame: Number(trame),
          heure: Number(us) / 1000,
          port,
          octets: [...Buffer.from(o, 'hex')],
        };
      }),
    arrives: (lancement = -1) => {
      const journal = readdirSync(dossier).filter((x) => x.startsWith('messages-')).sort().at(lancement); // prettier-ignore
      let heure = 0;
      return (journal === undefined ? [] : lignes(join(dossier, journal))).flatMap((l) => {
        const [trame = '', , o] = l.split(' ');
        // « # heure 123 » : celle du message qui suit.
        if (trame === '#') heure = Number(o) / 1000;
        if (trame === '#' || o === undefined) return [];
        // Les quatre premiers octets disent la longueur de la trame.
        return [{ ...(decoder(Buffer.from(o, 'hex').subarray(4)) as MessageVersMoteur), trame: Number(trame), heure }];
      });
    },
    lampes: () => {
      const l = new Lampes();
      for (const d of f.dits()) if (d.quoi === 'envoi') l.recevoir(d.port, d.octets);
      return l;
    },
  };
  f.brancher();
  return f;
}

export interface VraiDuo extends Grille {
  readonly faux: FauxPorts;
  jouer(...l: readonly Envoi[]): void;
  /** Branche ces appareils, et attend que l'app le dise. */
  brancher(...qui: readonly Qui[]): Promise<void>;
  /** Attend que ce qu'ont dit les ports, ou ce que montrent les appareils, vérifie ceci ; la page peut y répondre. */
  jusqua(quoi: string, vrai: () => boolean | Promise<boolean>): Promise<void>;
}

const PATIENCE = Number(process.env['ATELIER_PATIENCE'] ?? 60_000);
export async function attendreUnFait(quoi: string, vrai: () => boolean | Promise<boolean>): Promise<void> {
  for (let t = 0; t < PATIENCE; t += 20) {
    if (await vrai()) return;
    await new Promise((ok) => setTimeout(ok, 20));
  }
  throw new Error(`jamais vu : ${quoi}`);
}

/** La nouvelle fenêtre devant le vrai moteur, les deux appareils branchés (ou ceux que dit « qui »). */
export async function ouvrirLeDuo(
  nom: string,
  { qui = ['apc', 'minilab'], ...depart }: DepartDeGrille & { qui?: readonly Qui[] } = {},
): Promise<VraiDuo> {
  const faux = fauxPorts(nom);
  const g = await ouvrirLaGrille(`duo-${nom}`, { ...depart, env: { ...faux.env, ...depart.env } });
  const T = FENETRE.barre;
  const d: VraiDuo = {
    ...g,
    faux,
    jouer: faux.jouer,
    brancher: async (...l) => {
      const depuis = faux.dits().length;
      faux.brancher(...l);
      const dits = [
        l.includes('apc') ? T.branche(T.apc) : T.absent(T.apc),
        l.includes('minilab') ? T.branche(T.minilab) : T.absent(T.minilab),
      ];
      await g.attendre(
        `branchés : ${l.join(', ')}`,
        `${s(dits)}.every((x) => document.querySelector('header .manettes[title]').title.includes(x))`,
      );
      // La barre le montre avant que l'appareil ne s'allume.
      const { apc, minilab } = { apc: l.includes('apc'), minilab: l.includes('minilab') };
      await attendreUnFait('les lumières de ce qui est branché', () => {
        const vus = faux.dits().slice(depuis);
        const la = (port: string): boolean => vus.some((x) => x.quoi === 'envoi' && x.port === port && x.octets.length > 100); // prettier-ignore
        return (!apc || la('apc-s')) && (!minilab || la('mini-s'));
      });
    },
    jusqua: attendreUnFait,
  };
  await d.jusqua('les ports ouverts', () => faux.dits().some((x) => x.quoi === 'ouvert'));
  await d.brancher(...qui);
  return d;
}
