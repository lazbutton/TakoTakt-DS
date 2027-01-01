// TakoTakt Atelier : ce qu'electron-builder met dans le paquet. outils/paquet.mjs s'en sert, puis signe.
// Le nom est « productName » de package.json, l'identifiant « atelier.identifiant » : ils ne sont écrits que là.
// Ce fichier est en CommonJS : electron-builder le lit par « require ».
// eslint-disable-next-line @typescript-eslint/no-require-imports
const paquet = require('./package.json');

module.exports = {
  appId: paquet.atelier.identifiant,
  productName: paquet.productName,
  // L'Electron des dépendances, pas un autre téléchargé.
  electronVersion: paquet.devDependencies.electron,
  electronDist: 'node_modules/electron/dist',
  // Aucune dépendance à recompiler, aucune publication, aucun fichier de mise à jour.
  npmRebuild: false,
  publish: null,
  directories: { app: '../build/app', buildResources: 'ressources' },
  // Sans les cartes de sources : elles redisent le code et pèsent plus que lui.
  files: ['**/*', '!**/*.map'],
  // Les trois programmes (et une licence), hors de l'archive, côte à côte (principal/apercu.ts et cuire.ts cherchent le leur à
  // côté d'atelier-moteur).
  extraResources: [
    { from: '../build/moteur/atelier-moteur', to: 'moteur/atelier-moteur' },
    { from: '../build/moteur/atelier-apercu', to: 'moteur/atelier-apercu' },
    { from: '../build/moteur/atelier-lab', to: 'moteur/atelier-lab' },
    // Le moteur porte les interfaces VST3 de Steinberg : leur licence (MIT) veut que son texte parte avec elles.
    { from: '../moteur/tiers/vst3/LICENSE.txt', to: 'moteur/LICENCE-VST3.txt' },
  ],
  electronLanguages: ['en', 'fr'],
  mac: {
    target: [{ target: 'dir', arch: 'arm64' }],
    // La signature est faite par outils/paquet.mjs, après les fusibles.
    identity: null,
    icon: 'ressources/icone.icns',
    category: 'public.app-category.music',
    // Celle d'Electron, et du moteur (mac/moteur/CMakeLists.txt).
    minimumSystemVersion: '13.0',
    extendInfo: {
      NSRemovableVolumesUsageDescription:
        'TakoTakt Atelier reads the songs on the DS card, to import them. It never writes to it.',
      NSLocalNetworkUsageDescription:
        'TakoTakt Atelier receives the songs your DS sends over Wi-Fi, and shows on your iPad what plays.',
      NSMicrophoneUsageDescription:
        'TakoTakt Atelier records the microphone, or the machine you plugged in, when you ask it to.',
      // Cette clé remplace celle d'Electron en entier : MallocNanoZone est à lui, et se redit. L'autre : Node lit sinon un
      // dossier de code compilé d'avance (NODE_COMPILE_CACHE) sans savoir d'où il vient, et aucun fusible ne le ferme. Un
      // cache retouché ferait exécuter autre chose que l'app. macOS pose ces valeurs après celles de « open --env ».
      LSEnvironment: { MallocNanoZone: '0', NODE_DISABLE_COMPILE_CACHE: '1' },
    },
    fileAssociations: [
      { ext: 'atelier', name: 'TakoTakt Atelier song', role: 'Editor', rank: 'Owner' },
      { ext: 'sds', name: 'TakoTakt DS song', role: 'Viewer', rank: 'Alternate' },
    ],
  },
  // Une app publiée ne se lance pas comme un Node et ne se débogue pas de l'extérieur (ni par --inspect, ni par un signal),
  // et ne charge que son archive, intacte. Tous sont dits, ceux qui gardent la valeur d'Electron compris.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    onlyLoadAppFromAsar: true,
    enableEmbeddedAsarIntegrityValidation: true,
    // L'app n'a pas de cookie ; allumé, macOS demanderait l'accès au trousseau.
    enableCookieEncryption: false,
    // Aucun instantané de V8 à nous.
    loadBrowserProcessSpecificV8Snapshot: false,
    // L'interface se charge de file:// : sans lui, la fenêtre reste vide. La page n'y gagne rien : la CSP et
    // principal/securite.ts ne lui laissent que ses propres fichiers.
    grantFileProtocolExtraPrivileges: true,
  },
  dmg: {
    title: '${productName} ${version}',
    artifactName: '${productName}-${version}-${arch}.${ext}',
    contents: [
      { x: 150, y: 200 },
      { x: 390, y: 200, type: 'link', path: '/Applications' },
    ],
    window: { width: 540, height: 380 },
  },
};
