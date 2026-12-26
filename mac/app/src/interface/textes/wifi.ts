// TakoTakt Atelier : les textes d'un morceau que la DS envoie par le Wi-Fi.

/** Le chemin du bouton sur la DS, tel qu'elle l'écrit : en français. */
export const SUR_LA_DS = 'Réglages › Projet › Mac';

export const WIFI = {
  source: 'Wi-Fi',
  titre: 'Sent by the DS',
  intact: 'The DS keeps its song',
  allumer: 'Turn on',
  eteindre: 'Turn off',
  etat: {
    non: 'Off: the DS can’t find this Mac',
    oui: (adresses: readonly string[]) => `Ready to receive · ${adresses.join(' · ')}`,
    sansReseau: 'This Mac is not on a network',
    pris: 'Another copy of the app is already receiving',
    refuse: 'macOS keeps the app off your network',
  },
  commentFaire: `On the DS: ${SUR_LA_DS}. The song opens here, with its samples.`,
  memeReseau: 'The DS and this Mac must be on the same Wi-Fi.',
  autoriser: 'Click Allow when macOS asks, or turn the app on in System Settings › Privacy & Security › Local Network.',
  arrive: (morceau: string, console: string) => `“${morceau}”, from ${console}`,
  annonces: {
    arrive: (morceau: string) => `“${morceau}” is coming from the DS…`,
    recu: (morceau: string) => `“${morceau}” arrived from the DS: Import from the DS… in the File menu`,
    illisible: (morceau: string) =>
      `“${morceau}” comes from a newer TakoTakt DS: update the Atelier, then send it again`,
    coupe: (morceau: string) => `“${morceau}” did not arrive in full: send it again`,
  },
} as const;
