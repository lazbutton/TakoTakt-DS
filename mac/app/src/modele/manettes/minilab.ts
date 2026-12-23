// Le MiniLab 3 : quel message est quelle commande, ses lumières et son écran. Les faits et leurs sources, et ce qui
// reste à vérifier à la main : mac/contrats/MANETTES.md. Un numéro faux se corrige ici, nulle part ailleurs.
import { TRANCHES } from '../../gen/registre';
import type { Rvb } from './palette';
import { affaiblir, BLANC, CITRON, ROUGE, TEINTES_TENUS, VERT } from './teintes';
import type { Commande, Etat, Image, Lumiere, Message, Octets, Reglages } from './types';
import { nbScenes, pisteDuMinilab } from './vues';

const CANAL_PADS = 9;
const PREMIER_PAD = 36;
const NB_PADS = 16;

const chacun = (nom: Commande['nom'], numeros: readonly number[], premier = 0): [number, Commande][] =>
  numeros.map((numero, k) => [numero, { nom, n: premier + k }]);

/** Ses contrôles, par programme. Ceux de la molette centrale, de Shift et du transport ne sont connus qu'en DAW. */
const CONTROLES = {
  daw: new Map<number, Commande>([
    ...chacun('molette', [86, 87, 89, 90, 110, 111, 116, 117]),
    ...chacun('fader', [14, 15, 30, 31]),
    ...chacun('centrale', [28, 29]),
    ...chacun('pousser', [118, 119]),
    ...chacun('shift', [27]),
    ...chacun('shift_pad', [105, 106, 107, 108, 109], 3),
  ]),
  arturia: new Map<number, Commande>([
    ...chacun('molette', [74, 71, 76, 77, 93, 18, 19, 16]),
    ...chacun('fader', [82, 83, 85, 17]),
  ]),
} as const;

/** Tous ses contrôles qui sont à l'app. La modulation (1) et la pédale (64) n'en sont pas : elles sont au clavier. */
export const CONTROLES_DE_L_APP: readonly number[] = [...CONTROLES.daw.keys(), ...CONTROLES.arturia.keys()].sort(
  (a, b) => a - b,
);

export function commandeMinilab(m: Message): Commande | null {
  if (m.sorte === 'controle') return CONTROLES.daw.get(m.numero) ?? CONTROLES.arturia.get(m.numero) ?? null;
  if (m.sorte === 'pression_canal' || m.canal !== CANAL_PADS) return null;
  const n = m.numero - PREMIER_PAD;
  return n >= 0 && n < NB_PADS ? { nom: 'pad', n } : null;
}

/** Le programme que l'appareil annonce : « … 02 00 40 62 01 » Arturia, « … 62 02 » DAW ; null : autre chose. */
export function programmeAnnonce(o: readonly number[]): 'daw' | 'arturia' | null {
  const [fin, programme] = [[0x00, 0x20, 0x6b, 0x7f, 0x42, 0x02, 0x00, 0x40, 0x62], o[10]];
  if (o.length !== 12 || !fin.every((x, k) => o[k + 1] === x)) return null;
  return programme === 1 ? 'arturia' : programme === 2 ? 'daw' : null;
}

/** Le programme que trahit ce message ; null : il ne dit rien. */
export function programmeDe(m: Message): 'daw' | 'arturia' | null {
  if (m.sorte !== 'controle') return null;
  return CONTROLES.daw.has(m.numero) ? 'daw' : CONTROLES.arturia.has(m.numero) ? 'arturia' : null;
}

/** La pression de tout le canal des pads, pour un appareil réglé ainsi. */
export const pressionDesPads = (m: Message): boolean => m.sorte === 'pression_canal' && m.canal === CANAL_PADS;

/** La dose d'un effet tenu sans appuyer. Appuyer la mène jusqu'à 1. */
export const DOSE_AU_REPOS_DU_DOIGT = 0.5;
export const doseDeLaPression = (pression: number): number =>
  DOSE_AU_REPOS_DU_DOIGT + (1 - DOSE_AU_REPOS_DU_DOIGT) * (pression / 127);

/** Sur la molette centrale : à droite au-dessus de ce nombre, à gauche en dessous. */
export const MILIEU = 64;

// --- Les lumières et l'écran ----------------------------------------------------------------------------

const systeme = (...octets: number[]): Octets => [0xf0, 0x00, 0x20, 0x6b, 0x7f, 0x42, ...octets, 0xf7];

/** « L'ordinateur est là. » */
export const ACCUEIL_MINILAB: readonly Octets[] = [systeme(0x02, 0x02, 0x40, 0x6a, 0x21)];

/** Le numéro de chaque lumière : les pads A, les pads B, puis les pads 4 à 8 quand Shift est tenu. */
const LUMIERES = { a: 0x34, b: 0x44, shift: 0x57 } as const;

const allumer = (numero: number, [r, v, b]: Rvb): Octets => systeme(0x02, 0x02, 0x16, numero, r >> 1, v >> 1, b >> 1);

const LIGNE_MAX = 31;
/** L'écran ne connaît que l'ASCII : les accents tombent, le reste devient « ? ». */
export function enAscii(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘]/g, "'")
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/[^\x20-\x7e]/gu, '?')
    .slice(0, LIGNE_MAX);
}
const octetsDe = (texte: string): number[] => [...enAscii(texte)].map((c) => c.charCodeAt(0));

export const ecranMinilab = (ligne1: string, ligne2: string): Octets =>
  systeme(0x04, 0x02, 0x60, 0x1f, 0x02, 0x01, 0x00, 0x01, ...octetsDe(ligne1), 0x00, 0x02, ...octetsDe(ligne2), 0x00);

const FAIBLE = 0.3;
const FORT = 0.75;

function padScene(k: number, i: Image): Rvb {
  if (k >= nbScenes(i.projet)) return [0, 0, 0];
  if (k === i.scene) return affaiblir(VERT, FORT);
  return k === i.demandee ? affaiblir(CITRON, FORT) : affaiblir(VERT, FAIBLE);
}

/** Les pads A, les pads B, les cinq pads de Shift, l'écran, toujours dans cet ordre. L'appareil choisit lui-même la
 * banque qu'il montre : on lui donne les deux. */
export function lumieresMinilab(e: Etat, i: Image, r: Reglages): Lumiere[] {
  const piste = pisteDuMinilab(e, i, r);
  const l: Lumiere[] = [];
  const poser = (cle: string, numero: number, c: Rvb): void => void l.push({ cle, octets: allumer(numero, c) });
  TEINTES_TENUS.forEach((t, k) => {
    poser(`a ${k}`, LUMIERES.a + k, affaiblir(e.minilab.tenus.includes(k) ? BLANC : t, 1));
  });
  for (let k = 0; k < 8; k++) poser(`b ${k}`, LUMIERES.b + k, padScene(k, i));
  const transport: readonly Rvb[] = [
    affaiblir(BLANC, 0.5),
    affaiblir(BLANC, 0.15),
    affaiblir(VERT, i.lit ? 0.8 : 0.25),
    affaiblir(ROUGE, i.aGarder ? 0.8 : 0.25),
    affaiblir(BLANC, 0.15),
  ];
  transport.forEach((c, k) => poser(`shift ${k + 3}`, LUMIERES.shift + k, c));
  l.push({ cle: 'ecran', octets: ecranMinilab(TRANCHES[piste]?.nom ?? '', i.sons[piste] ?? '') });
  return l;
}

/** Éteindre, vider l'écran, puis « l'ordinateur s'en va ». */
export const ADIEU_MINILAB: readonly Octets[] = [
  ...[LUMIERES.a, LUMIERES.b].flatMap((b) => Array.from({ length: 8 }, (_, k) => allumer(b + k, [0, 0, 0]))),
  ...Array.from({ length: 5 }, (_, k) => allumer(LUMIERES.shift + k, [0, 0, 0])),
  ecranMinilab('', ''),
  systeme(0x02, 0x02, 0x40, 0x6a, 0x20),
];
