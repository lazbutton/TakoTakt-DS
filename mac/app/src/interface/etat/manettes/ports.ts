// Quels contrôleurs sont branchés, d'après les ports MIDI du Mac ; et ce qu'il faut dire au moteur de chacun.
import type { MsgMidiPorts } from '../../../gen/protocole';
import { APPAREILS, reconnaitre, SURFACE, type NomAppareil } from '../../../modele/manettes';
import type { MessageDeLInterface } from '../../../pont/api';
import type { Choix } from './choix';

/** Un contrôleur branché. */
export interface Appareil {
  readonly nom: string;
  /** Ses entrées : l'APC en a deux (ses pads, et ceux de son mode Note). */
  readonly entrees: readonly string[];
  /** Le port de ses lumières ; null : il n'en a pas. */
  readonly sortie: string | null;
}
export type Presents = Readonly<Record<NomAppareil, Appareil | null>>;
export const AUCUN: Presents = { apc: null, minilab: null };

/** Ceux que le moteur écoute. Une entrée coupée dans Réglages › Claviers ne dit rien : elle n'est pas là. Une session
 * réseau n'est jamais un contrôleur. */
export function presentsDans(ports: MsgMidiPorts | null): Presents {
  if (ports === null) return AUCUN;
  const de = (a: NomAppareil): Appareil | null => {
    const siennes = ports.entrees.filter((e) => e.active !== 0 && e.reseau === 0 && reconnaitre(e.nom)?.appareil === a);
    const principale = siennes.find((e) => reconnaitre(e.nom)?.port === undefined);
    if (principale === undefined) return null;
    const sortie = ports.sorties.find((s) => {
      const r = reconnaitre(s.nom);
      return r?.appareil === a && r.port === undefined;
    });
    return { nom: principale.nom, entrees: siennes.map((e) => e.id), sortie: sortie?.id ?? null };
  };
  return { apc: de('apc'), minilab: de('minilab') };
}

export const memeAppareil = (a: Appareil | null, b: Appareil | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Les entrées reconnues parmi ces ports, par leur identifiant ; les mêmes que « connus » si rien n'est nouveau. */
export function reconnues(connus: Choix['connus'], ports: MsgMidiPorts): Choix['connus'] {
  const neuves = ports.entrees.filter((e) => reconnaitre(e.nom) !== null && connus[e.id] !== e.nom);
  return neuves.length === 0 ? connus : { ...connus, ...Object.fromEntries(neuves.map((e) => [e.id, e.nom])) };
}

/** Ce qui, de cette entrée, va à l'app au lieu de jouer, et si ses notes se ramènent dans la gamme. « actif » : la
 * nouvelle fenêtre est montrée ; sans elle, un contrôleur n'est qu'un clavier, comme avant. Un contrôleur dont on ne se
 * sert pas est à l'app en entier, qui n'en fait rien : ses pads ne jouent pas des notes au hasard. */
export function roleDeLEntree(id: string, nom: string, actif: boolean, c: Choix): MessageDeLInterface[] {
  const appareil = reconnaitre(nom)?.appareil;
  if (appareil === undefined) return [];
  const sert = c.utilises[appareil];
  const { canaux, controles } = !actif
    ? { canaux: 0, controles: [] }
    : sert
      ? SURFACE[appareil]
      : { canaux: 0xffff, controles: [] };
  const ramener = actif && sert && appareil === 'minilab' && c.reglages.ramene ? 1 : 0;
  return [
    { type: 'midi_surface', id, canaux, controles: [...controles] },
    { type: 'midi_gamme', id, ramener },
  ];
}

export { APPAREILS };
