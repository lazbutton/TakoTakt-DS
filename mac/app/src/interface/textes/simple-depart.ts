// TakoTakt Atelier, « au plus simple » : les textes du départ par style (S210). Le reste du départ : depart.ts.
import type { Style } from '../../modele';

export const SIMPLE_DEPART = {
  /** Un clic crée le morceau et le lit. */
  sous: 'Pick a style: it plays right away',
  /** Ce qu'on y entend ; leurs noms et leurs tempos : src/modele/departs.ts. */
  styles: {
    tekno: 'crushed kick, acid arp',
    techno: 'metal kit, deep bass',
    house: 'crisp kit, piano, organ',
    ambient: 'felt kit, wide pad',
  } satisfies Record<Style['id'], string>,
  empty: { nom: 'Empty', quoi: 'five tracks, no notes' },
  bpm: (tempo: number) => `${tempo} BPM`,
  /** Le dernier morceau, au lancement. */
  disparu: (nom: string) => `${nom} is no longer where it was`,
  refuse: (nom: string) => `${nom} could not be opened`,
} as const;
