// Ce qu'on a choisi pour les contrôleurs : à l'app, pas au projet. Gardé dans le rangement de la fenêtre
// (localStorage, clé « manettes »), relu avec méfiance : ce qui ne se lit pas prend sa valeur par défaut.
import { APPAREILS, REGLAGES, type Appris, type NomAppareil, type Reglages } from '../../../modele/manettes';

export interface Choix {
  /** Ceux des rôles : les pads suivent l'écran, leur lumière, ce que joue le clavier, la gamme, liés, les appris. */
  readonly reglages: Reglages;
  /** S'en sert-on ? Non : branché, il ne fait rien et reste éteint. */
  readonly utilises: Readonly<Record<NomAppareil, boolean>>;
  /** Entourer et nommer à l'écran ce que tient chacun. */
  readonly reperes: boolean;
  /** Les entrées MIDI déjà reconnues, par leur identifiant : un moteur neuf sait aussitôt ce qui est une surface. */
  readonly connus: Readonly<Record<string, string>>;
}
export const CHOIX: Choix = {
  reglages: REGLAGES,
  utilises: { apc: true, minilab: true },
  reperes: true,
  connus: {},
};

export type Rangement = Pick<Storage, 'getItem' | 'setItem'>;
const CLE = 'manettes';

const objet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const bool = (v: unknown, defaut: boolean): boolean => (typeof v === 'boolean' ? v : defaut);
const octet = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 127;
const estAppris = (v: unknown): v is Appris =>
  objet(v) &&
  APPAREILS.some((a) => a === v['appareil']) &&
  ['note', 'controle', 'pression', 'pression_canal'].includes(String(v['sorte'])) &&
  octet(v['canal']) &&
  octet(v['numero']) &&
  objet(v['commande']) &&
  typeof v['commande']['nom'] === 'string' &&
  octet(v['commande']['n']);

export function relire(rangement: Rangement | null): Choix {
  let lu: unknown;
  try {
    lu = JSON.parse(rangement?.getItem(CLE) ?? 'null');
  } catch {
    return CHOIX;
  }
  if (!objet(lu)) return CHOIX;
  const r = objet(lu['reglages']) ? lu['reglages'] : {};
  const u = objet(lu['utilises']) ? lu['utilises'] : {};
  const connus = objet(lu['connus']) ? Object.entries(lu['connus']) : [];
  const lumiere = r['lumiere'];
  return {
    reglages: {
      padsSuivent: bool(r['padsSuivent'], REGLAGES.padsSuivent),
      lumiere: typeof lumiere === 'number' ? Math.min(Math.max(lumiere, 0), 1) : REGLAGES.lumiere,
      clavier: r['clavier'] === 'melodie' ? 'melodie' : 'choisie',
      ramene: bool(r['ramene'], REGLAGES.ramene),
      lies: bool(r['lies'], REGLAGES.lies),
      appris: Array.isArray(r['appris']) ? (r['appris'] as unknown[]).filter(estAppris) : [],
    },
    utilises: { apc: bool(u['apc'], true), minilab: bool(u['minilab'], true) },
    reperes: bool(lu['reperes'], true),
    connus: Object.fromEntries(connus.filter((c): c is [string, string] => typeof c[1] === 'string')),
  };
}

export function ranger(rangement: Rangement | null, choix: Choix): void {
  try {
    rangement?.setItem(CLE, JSON.stringify(choix));
  } catch (e) {
    console.warn(`${CLE} : ${String(e)}`);
  }
}
