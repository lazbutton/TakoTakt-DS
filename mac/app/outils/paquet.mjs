// TakoTakt Atelier : le paquet de l'app (« npm run paquet »), dans mac/build/paquet/.
//
//   publier/   la forme à publier : l'app et son DMG
//   essai/     la forme d'essai (--essai) : la même, avec le témoin « essais-permis » dans son archive, sans DMG ;
//              jamais publiée, celle que les essais lancent
//   gardee/    la forme gardée (--gardee) : celle à publier, sans témoin, qui finit au moment d'ouvrir sa fenêtre
//              (essais/paquet/formes/gardee/garde.mjs) ; jamais publiée, elle dit ce qu'une app publiée écoute
//
// electron-builder monte l'app sans la signer (electron-builder.cjs), et met lui-même dans l'archive ce qu'une forme a de
// plus : son empreinte, dans l'Info.plist, le couvre. Ce script retire les demandes d'accès qu'Electron écrit d'avance,
// donne au programme principal un UUID à lui (uuid.ts), signe « ad hoc » de l'intérieur vers l'extérieur, puis fait le DMG.
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build, Platform, Arch } from 'electron-builder';

import { droitsDe } from './droits.ts';
import { avecUuidDe } from './uuid.ts';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = join(APP, '..', 'build');
const forme = process.argv.includes('--essai') ? 'essai' : process.argv.includes('--gardee') ? 'gardee' : 'publier';
const SORTIE = join(BUILD, 'paquet', forme);
const paquet = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'));
const config = createRequire(import.meta.url)(join(APP, 'electron-builder.cjs'));

for (const f of [
  'app/principal/principal.js',
  'moteur/atelier-moteur',
  'moteur/atelier-apercu',
  'moteur/atelier-lab',
]) {
  if (!existsSync(join(BUILD, f))) {
    console.error(`paquet : ${f} manque dans mac/build. D'abord « make -C mac moteur app ».`);
    process.exit(1);
  }
}

/** Les demandes d'accès qu'Electron écrit d'avance : l'app n'en fait aucune de celles-là. */
const DEMANDES_A_RETIRER = [
  'NSAppTransportSecurity',
  'NSAudioCaptureUsageDescription',
  'NSBluetoothAlwaysUsageDescription',
  'NSBluetoothPeripheralUsageDescription',
  'NSCameraUsageDescription',
  'NSMicrophoneUsageDescription',
];

// Ce que dit un programme n'est montré que s'il échoue (codesign annonce chaque signature remplacée).
const lancer = (programme, args) => execFileSync(programme, args, { stdio: ['ignore', 'inherit', 'pipe'] });

/** Ce fichier est-il un programme ou une bibliothèque (Mach-O, seul ou universel) ? */
function machO(chemin) {
  const fd = openSync(chemin, 'r');
  const tete = Buffer.alloc(4);
  const lus = readSync(fd, tete, 0, 4, 0);
  closeSync(fd);
  return lus === 4 && [0xfeedfacf, 0xcffaedfe, 0xcafebabe].includes(tete.readUInt32BE(0));
}

/** Tout ce qui se signe dans l'app, le plus profond d'abord : les programmes, puis les paquets qui les contiennent. */
function aSigner(dossier) {
  const faits = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) {
      faits.push(...aSigner(chemin));
      if (/\.(app|framework)$/.test(e.name)) faits.push(chemin);
    } else if (e.isFile() && machO(chemin)) faits.push(chemin);
  }
  return faits;
}

/** L'identité de signature : « - » (ad hoc, sans compte Apple), sauf ATELIER_SIGNATURE. */
const IDENTITE = process.env['ATELIER_SIGNATURE'] ?? '-';

/** Signe tout, de l'intérieur vers l'extérieur. Avec une vraie identité (ressources/LISEZMOI.md), le temps
 * d'exécution durci et l'horodatage que la notarisation demande, et leurs droits à ceux qui en ont (droits.ts). */
function signer(app) {
  const vraie = IDENTITE !== '-';
  const codesign = (cible) => {
    const droits = droitsDe(relative(app, cible));
    lancer('/usr/bin/codesign', [
      '--force',
      '--sign',
      IDENTITE,
      vraie ? '--timestamp' : '--timestamp=none',
      ...(vraie ? ['--options', 'runtime'] : []),
      ...(vraie && droits !== null ? ['--entitlements', join(APP, 'ressources', droits)] : []),
      cible,
    ]);
  };
  for (const cible of [...aSigner(join(app, 'Contents')), app]) codesign(cible);
  lancer('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
}

/** Ce qu'une forme a de plus dans son archive ; celle à publier, rien. */
const DE_PLUS = {
  publier: {},
  essai: { fichiers: ['essais-permis'] },
  gardee: { fichiers: ['garde.mjs'], extraMetadata: { main: 'garde.mjs' } },
}[forme];
const plus = (DE_PLUS.fichiers ?? []).map((f) => ({
  from: join(APP, 'essais', 'paquet', 'formes', forme),
  to: '.',
  filter: [f],
}));

rmSync(SORTIE, { recursive: true, force: true });
const cible = Platform.MAC.createTarget(['dir'], Arch.arm64);
await build({
  projectDir: APP,
  targets: cible,
  config: {
    ...config,
    files: [...config.files, ...plus],
    ...(DE_PLUS.extraMetadata === undefined ? {} : { extraMetadata: DE_PLUS.extraMetadata }),
    directories: { ...config.directories, output: SORTIE },
  },
});
const app = join(SORTIE, 'mac-arm64', `${paquet.productName}.app`);

const plist = join(app, 'Contents', 'Info.plist');
for (const cle of DEMANDES_A_RETIRER) lancer('/usr/bin/plutil', ['-remove', cle, plist]);
// L'app d'exemple d'Electron, que rien ne lance : retirée, avec son empreinte.
rmSync(join(app, 'Contents', 'Resources', 'default_app.asar'), { force: true });
lancer('/usr/bin/plutil', ['-remove', 'ElectronAsarIntegrity.Resources/default_app\\.asar', plist]);
const programme = join(app, 'Contents', 'MacOS', paquet.productName);
writeFileSync(programme, avecUuidDe(paquet.atelier.identifiant, readFileSync(programme)));
signer(app);

if (forme === 'publier') {
  await build({
    projectDir: APP,
    prepackaged: app,
    targets: Platform.MAC.createTarget(['dmg'], Arch.arm64),
    config: { ...config, directories: { ...config.directories, output: SORTIE } },
  });
}
// La carte des blocs sert aux mises à jour, que l'app n'a pas ; le relevé d'electron-builder porte des chemins de la machine.
for (const f of readdirSync(SORTIE)) if (f.endsWith('.blockmap') || f === 'builder-debug.yml') rmSync(join(SORTIE, f));
console.log(`paquet : ${app}`);
