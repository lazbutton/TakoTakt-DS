// TakoTakt Atelier, « au plus simple » : les textes du départ par style (S210). Le reste du départ : depart.ts.
import type { Style } from '../../modele';

export const SIMPLE_DEPART = {
  /** Un clic crée le morceau et le lit. */
  sous: 'Pick a style: it plays right away',
  styles: {
    tekno: { nom: 'Tekno', quoi: 'crushed kick, acid arp' },
    techno: { nom: 'Techno', quoi: 'metal kit, deep bass' },
    house: { nom: 'House', quoi: 'crisp kit, piano, organ' },
    ambient: { nom: 'Ambient', quoi: 'felt kit, wide pad' },
  } satisfies Record<Style['id'], { nom: string; quoi: string }>,
  empty: { nom: 'Empty', quoi: 'five tracks, no notes' },
  bpm: (tempo: number) => `${tempo} BPM`,
  /** Le dernier morceau, au lancement. */
  disparu: (nom: string) => `${nom} is no longer where it was`,
  refuse: (nom: string) => `${nom} could not be opened`,
} as const;
