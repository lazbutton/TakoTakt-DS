// Un clic sur ce qui bouge mène à son réglage. D'office, dans SOUND ; qui pose la vue ailleurs donne son propre chemin.
import { bureau } from '../../etat.svelte';
import { son } from '../etat.svelte';
import type { OuCa } from '../liens';

export type Aller = (ou: OuCa) => void;
export const allerVoir: Aller = ({ etape, page, id }) => {
  if (bureau.lieu !== 'sound' && !bureau.aller('sound')) return;
  son.aller(etape, page);
  bureau.croix = id;
};
