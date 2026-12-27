// La baisse d'un effet de dynamique, sur le rail à droite de son écran : de combien il retient le son, en dB, de
// haut en bas. Le moteur la dit au plus fort depuis la dernière fois, trente fois par seconde (« baisses »).
import type { MsgBaisses } from '../../../../../../../gen/protocole';

/** Tout le rail, en dB : au-delà (une Porte fermée, une Pompe à fond), il est plein. */
export const RAIL_DB = 24;

/** Ce que retient l'effet de cet emplacement, en dB (0 : rien). */
export const baisseDe = (m: MsgBaisses | null, tranche: number, rang: number): number =>
  Math.max(m?.tranches[tranche]?.points[rang] ?? 0, 0);

/** La part du rail que remplit une baisse. Les premiers dB en prennent plus que les derniers : c'est là qu'on règle. */
export const partDuRail = (db: number): number => Math.sqrt(Math.min(Math.max(db, 0) / RAIL_DB, 1));
