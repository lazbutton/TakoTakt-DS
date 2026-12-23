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
  // Les deux programmes, hors de l'archive, côte à côte (principal/apercu.ts cherche le second à côté du premier).
  extraResources: [
    { from: '../build/moteur/atelier-moteur', to: 'moteur/atelier-moteur' },
    { from: '../build/moteur/atelier-apercu', to: 'moteur/atelier-apercu' },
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
        'TakoTakt Atelier lit les projets de la carte de la DS, pour les importer. Il n’y écrit jamais.',
    },
    fileAssociations: [
      { ext: 'atelier', name: 'Projet TakoTakt Atelier', role: 'Editor', rank: 'Owner' },
      { ext: 'sds', name: 'Projet de TakoTakt DS', role: 'Viewer', rank: 'Alternate' },
    ],
  },
  // Une app publiée ne se lance pas comme un Node et ne se débogue pas de l'extérieur, et ne charge que son archive.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    onlyLoadAppFromAsar: true,
    enableEmbeddedAsarIntegrityValidation: true,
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
