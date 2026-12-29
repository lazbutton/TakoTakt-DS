// TakoTakt Atelier : reprendre un morceau de la DS, dans la fenêtre du Mac (S660).
const s = (n: number): string => (n === 1 ? '' : 'S');
/** Le bouton de la DS qui envoie son morceau, et le chemin pour y venir (pieuvre/source/ui/page_projet.h). */
const SUR_LA_DS = 'SETUP · SONG · MAC';

export const IMPORT_DU_BUREAU = {
  titre: 'FROM THE DS',
  sources: { carte: 'CARD', dossier: 'FOLDER', wifi: 'WI-FI' },
  autre: 'OTHER FOLDER',
  fermer: 'BACK',
  morceaux: (n: number): string => `${n} SONG${s(n)}`,

  /** Quand la liste est vide : quoi faire. */
  vide: {
    carte: ['NO CARD HERE', 'PUT THE CARD OF THE DS IN THIS MAC'],
    sansMorceau: ['NO SONG HERE'],
    dossier: ['CHOOSE A FOLDER OF DS SONGS'],
    wifi: ['NOTHING CAME YET', `ON THE DS: ${SUR_LA_DS}`, 'SAME WI-FI AS THIS MAC'],
    cherche: ['LOOKING'],
  },
  wifi: {
    oui: 'ON',
    non: 'OFF',
    etat: {
      non: 'THE DS CANNOT FIND THIS MAC',
      oui: (adresses: readonly string[]): string => `READY · ${adresses.join(' · ')}`,
      sansReseau: 'THIS MAC IS NOT ON A NETWORK',
      pris: 'ANOTHER COPY OF THE APP RECEIVES',
      refuse: 'MACOS KEEPS THE APP OFF YOUR NETWORK',
    },
    autoriser: 'SYSTEM SETTINGS · PRIVACY · LOCAL NETWORK',
    arrive: (morceau: string, console: string, pour100: number): string => `${morceau} FROM ${console} · ${pour100} %`,
  },

  lit: 'READING',
  scenes: (n: number): string => `${n} SCENE${s(n)}`,
  sons: 'ITS SOUNDS',
  telsQuels: 'AS THEY ARE',
  pousses: 'PUSHED',
  /** Ce que vaut chaque choix. */
  sonsAide: ['THE SOUNDS OF THE DS', 'WIDER AND CLEANER'],
  kit: 'DS KIT',
  manque: (fichiers: string): string => `NO SAMPLE: ${fichiers}`,
  console: 'PLAYED AS ON THE DS',
  surLaDs: 'ON THE DS',
  sansApercu: 'NO PICTURE',
  ecouter: 'LISTEN',
  arreter: 'STOP',
  prendre: 'IMPORT',
} as const;
