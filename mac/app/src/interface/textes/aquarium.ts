// TakoTakt Atelier : les textes de l'écran de l'iPad (Réglages › iPad).

export const AQUARIUM = {
  onglet: 'iPad',
  titre: 'iPad screen',
  dit: 'An octopus holds your song: one arm per track, one sucker per step. Turn a knob, and its drawing takes the stage.',
  allumer: 'Turn on',
  eteindre: 'Turn off',
  etat: {
    non: 'Off: nothing leaves this Mac',
    attend: 'On: waiting for an iPad',
    regarde: (n: number) => (n === 1 ? 'One screen is watching' : `${n} screens are watching`),
    sansReseau: 'This Mac is not on a network',
    pris: 'Another app is using its ports',
    refuse: 'macOS keeps the app from being reached',
  },
  brancher: 'On the iPad',
  etapes: [
    'Join the same Wi-Fi as this Mac.',
    'Open Aquarium: it finds this Mac by itself.',
    'No app? Point the camera at this code. In Safari, Share › Add to Home Screen makes it full screen.',
  ],
  adresse: (a: string) => `http://${a}`,
  code: (a: string) => `Code for ${a}`,
  autoriser: 'Click Allow if macOS asks whether the app may accept incoming connections.',
  toucher: 'Tap the iPad for the next view. It never changes your song.',
} as const;
