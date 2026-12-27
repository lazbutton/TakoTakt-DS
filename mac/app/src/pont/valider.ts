// TakoTakt Atelier : vérifie un message venu de la fenêtre avant de le donner au moteur. La forme de
// chaque message est lue dans mac/contrats/messages.json, la source du protocole : rien n'est
// recopié à la main, et un message ajouté là est vérifié ici sans rien écrire.
//
// Le message rendu est neuf, avec ses seuls champs : ce que la page aurait glissé en plus est laissé.
import protocole from '../../../contrats/messages.json';
import type { MessageDeLInterface } from './api';

interface Champ {
  nom: string;
  type: string;
}

const STRUCTURES = new Map<string, readonly Champ[]>(protocole.structures.map((s) => [s.nom, s.champs]));
// Le bonjour (le secret), l'au revoir et les pings sont à l'app ; l'export aussi, qui nomme un chemin.
const RESERVES = new Set(['bonjour', 'au_revoir', 'ping', 'exporter', 'exporter_deroule']);
const MESSAGES = new Map<string, readonly Champ[]>(
  protocole.messages.filter((m) => m.vers === 'moteur' && !RESERVES.has(m.nom)).map((m) => [m.nom, m.champs]),
);
const ENTIERS: Readonly<Record<string, number>> = { u8: 0xff, u16: 0xffff, u32: 0xffffffff };
/** Une chaîne porte sa longueur sur 16 bits, une liste aussi. */
const LONGUEUR_MAX = 0xffff;
/** La plus grande valeur d'un f32 ; au-delà, elle deviendrait infinie dans la trame. */
const F32_MAX = 3.4028234663852886e38;

export class MessageRefuse extends Error {}

function valeur(v: unknown, type: string, ou: string): unknown {
  const refuser = (pourquoi: string): never => {
    throw new MessageRefuse(`${ou} : ${pourquoi}`);
  };
  if (type.endsWith('[]')) {
    if (!Array.isArray(v)) return refuser('une liste est attendue');
    if (v.length > LONGUEUR_MAX) return refuser(`${v.length} éléments, ${LONGUEUR_MAX} au plus`);
    return Array.from(v as unknown[], (x, i) => valeur(x, type.slice(0, -2), `${ou}[${i}]`));
  }
  const structure = STRUCTURES.get(type);
  if (structure !== undefined) return champs(v, structure, ou);
  const max = ENTIERS[type];
  if (max !== undefined) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > max) return refuser(`pas un ${type}`);
    return v;
  }
  switch (type) {
    case 'f32':
    case 'f64':
      // Ni infini ni « pas un nombre » : rien de tel n'entre dans le calcul du son.
      if (typeof v !== 'number' || !Number.isFinite(v)) return refuser('pas un nombre fini');
      if (type === 'f32' && Math.abs(v) > F32_MAX) return refuser('trop grand pour un f32');
      return v;
    case 'chaine':
      if (typeof v !== 'string') return refuser('une chaîne est attendue');
      if (new TextEncoder().encode(v).length > LONGUEUR_MAX) return refuser('chaîne trop longue');
      return v;
    case 'octets':
      if (!(v instanceof Uint8Array)) return refuser('des octets sont attendus');
      if (v.length > protocole.trame_max - 64) return refuser('trop d’octets pour une trame');
      return v;
    default:
      return refuser(`type ${type} inconnu de l’app`);
  }
}

function champs(v: unknown, attendus: readonly Champ[], ou: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null) throw new MessageRefuse(`${ou} : un objet est attendu`);
  const lu = v as Record<string, unknown>;
  return Object.fromEntries(attendus.map((c) => [c.nom, valeur(lu[c.nom], c.type, `${ou}.${c.nom}`)]));
}

/** Le message, vérifié champ par champ ; lève MessageRefuse sinon. */
export function valider(m: unknown): MessageDeLInterface {
  const type = typeof m === 'object' && m !== null ? (m as { type?: unknown }).type : undefined;
  const attendus = typeof type === 'string' ? MESSAGES.get(type) : undefined;
  if (typeof type !== 'string' || attendus === undefined) {
    throw new MessageRefuse(`« ${String(type)} » : pas un message que l’interface envoie`);
  }
  return { type, ...champs(m, attendus, type) } as unknown as MessageDeLInterface;
}
