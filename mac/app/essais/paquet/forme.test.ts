// Le paquet fini, regardé sans le lancer (« npm run essai:paquet » l'a fait juste avant, mac/build/paquet/) : ses formes
// sont les mêmes, à un fichier de leur archive près, les fusibles sont fermés, rien ne vient de la machine, tout
// est pour une puce Apple et macOS 13, le DMG se monte et contient l'app. La forme à publier n'est jamais lancée.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, sep } from 'node:path';

import { FuseState, FuseV1Options, getCurrentFuseWire } from '@electron/fuses';
import { describe, expect, it } from 'vitest';

import { droitsDe } from '../../outils/droits';
import {
  ARCHIVE,
  DEPOT,
  ESSAI,
  GARDEE,
  lireArchive,
  NOM_APP,
  PAQUET,
  PROGRAMME,
  PUBLIER,
  sha256,
  TEMOIN,
} from './formes';

const TRAVAIL = join(DEPOT, 'mac/build/essais-app', `forme-${process.pid}`);

const dire = (programme: string, args: string[]): string => execFileSync(programme, args, { encoding: 'utf8' });

/** Chaque fichier et lien d'un dossier, par son chemin relatif. */
function fichiers(dossier: string, racine = dossier): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dossier, e.name);
    return e.isDirectory() ? fichiers(chemin, racine) : [relative(racine, chemin)];
  });
}

const empreinte = (chemin: string): string =>
  lstatSync(chemin).isSymbolicLink()
    ? `lien ${readlinkSync(chemin)}`
    : createHash('sha256').update(readFileSync(chemin)).digest('hex');

function estMachO(chemin: string): boolean {
  if (lstatSync(chemin).isSymbolicLink()) return false;
  const tete = readFileSync(chemin).subarray(0, 4);
  return tete.length === 4 && [0xfeedfacf, 0xcffaedfe, 0xcafebabe].includes(tete.readUInt32BE(0));
}

/** Les programmes et bibliothèques de l'app, chacun par son chemin relatif. */
const programmes = (app: string): string[] => fichiers(app).filter((f) => estMachO(join(app, f)));

/** Ce fichier Mach-O sans sa signature (une copie). */
function sansSignature(chemin: string): string {
  const copie = join(TRAVAIL, 'sans-signature');
  copyFileSync(chemin, copie);
  dire('/usr/bin/codesign', ['--remove-signature', copie]);
  return empreinte(copie);
}

const plist = (app: string): Record<string, unknown> =>
  JSON.parse(dire('/usr/bin/plutil', ['-convert', 'json', '-o', '-', join(app, 'Contents/Info.plist')])) as Record<
    string,
    unknown
  >;

describe('le paquet', () => {
  it.each([
    ['d’essai', ESSAI, TEMOIN],
    ['gardée', GARDEE, 'garde.mjs'],
  ])('la forme %s est celle à publier, à un fichier de son archive et à la signature près', (_, forme, enPlus) => {
    mkdirSync(TRAVAIL, { recursive: true });
    // Hors de l'archive : les mêmes fichiers, et trois seulement qui diffèrent, chacun regardé plus bas.
    expect(fichiers(forme).sort()).toEqual(fichiers(PUBLIER).sort());
    const autres = fichiers(PUBLIER).filter((f) => {
      const [a, b] = [join(PUBLIER, f), join(forme, f)];
      if (empreinte(a) === empreinte(b)) return false;
      return !estMachO(a) || sansSignature(a) !== sansSignature(b);
    });
    // La signature de l'app scelle la liste de ses ressources, donc l'archive.
    expect(autres.sort()).toEqual(
      [ARCHIVE, join('Contents', 'Info.plist'), join('Contents', '_CodeSignature', 'CodeResources')].sort(),
    );

    // Dans l'Info.plist : l'empreinte de l'archive, rien d'autre.
    const [p, q] = [plist(PUBLIER), plist(forme)];
    expect({ ...q, ElectronAsarIntegrity: null }).toEqual({ ...p, ElectronAsarIntegrity: null });

    // Dans l'archive : un fichier de plus, et tous les autres les mêmes, octet pour octet.
    const [a, b] = [lireArchive(PUBLIER), lireArchive(forme)];
    expect([...b.fichiers.keys()].sort()).toEqual([...a.fichiers.keys(), enPlus].sort());
    const differents = [...a.fichiers].filter(([f, x]) => b.fichiers.get(f)?.octets.equals(x.octets) !== true);
    if (forme === ESSAI) expect(differents.map(([f]) => f)).toEqual([]);
    else {
      // La gardée commence par son garde, qui charge le reste.
      expect(differents.map(([f]) => f)).toEqual(['package.json']);
      const paquet = (x: typeof a): object => JSON.parse(String(x.fichiers.get('package.json')?.octets)) as object;
      expect(paquet(b)).toEqual({ ...paquet(a), main: 'garde.mjs' });
    }
    rmSync(TRAVAIL, { recursive: true, force: true });
  });

  it('à publier : ni témoin ni garde, dans l’archive comme à côté', () => {
    const tout = [...lireArchive(PUBLIER).fichiers.keys(), ...fichiers(PUBLIER)].map((f) => basename(f));
    expect(tout).toContain('principal.js');
    expect(tout.filter((f) => f === TEMOIN || f === 'garde.mjs')).toEqual([]);
  });

  it.each([
    ['à publier', PUBLIER],
    ['d’essai', ESSAI],
    ['gardée', GARDEE],
  ])('%s : l’empreinte de l’archive est dans l’Info.plist, et celle de chaque fichier dans l’archive', (_, app) => {
    const a = lireArchive(app);
    expect(plist(app)['ElectronAsarIntegrity']).toEqual({
      'Resources/app.asar': { algorithm: 'SHA256', hash: sha256(a.texte) },
    });
    expect([...a.fichiers].filter(([, x]) => sha256(x.octets) !== x.empreinte).map(([f]) => f)).toEqual([]);
  });

  it.each([
    ['à publier', PUBLIER],
    ['d’essai', ESSAI],
    ['gardée', GARDEE],
  ])('%s : signé « ad hoc » en entier, fusibles fermés', async (_, app) => {
    dire('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
    for (const f of programmes(app)) {
      const r = spawnSync('/usr/bin/codesign', ['-dvv', join(app, f)], { encoding: 'utf8' });
      expect(r.stderr, f).toContain('Signature=adhoc');
    }
    const fusibles = await getCurrentFuseWire(app);
    const etat = (f: FuseV1Options): FuseState => fusibles[f] as FuseState;
    expect(etat(FuseV1Options.RunAsNode)).toBe(FuseState.DISABLE);
    expect(etat(FuseV1Options.EnableNodeOptionsEnvironmentVariable)).toBe(FuseState.DISABLE);
    expect(etat(FuseV1Options.EnableNodeCliInspectArguments)).toBe(FuseState.DISABLE);
    expect(etat(FuseV1Options.OnlyLoadAppFromAsar)).toBe(FuseState.ENABLE);
    expect(etat(FuseV1Options.EnableEmbeddedAsarIntegrityValidation)).toBe(FuseState.ENABLE);
    expect(etat(FuseV1Options.EnableCookieEncryption)).toBe(FuseState.DISABLE);
    expect(etat(FuseV1Options.LoadBrowserProcessSpecificV8Snapshot)).toBe(FuseState.DISABLE);
    expect(etat(FuseV1Options.GrantFileProtocolExtraPrivileges)).toBe(FuseState.ENABLE);
  });

  it('dit ce qu’il est à macOS : nom, version visée, types de fichier, trois demandes d’accès', () => {
    const p = plist(PUBLIER);
    expect(p['CFBundleIdentifier']).toBe('com.takotakt.atelier');
    expect(p['CFBundleName']).toBe('TakoTakt Atelier');
    expect(p['LSMinimumSystemVersion']).toBe('13.0');
    expect(p['LSApplicationCategoryType']).toBe('public.app-category.music');
    expect(
      Object.keys(p)
        .filter((k) => k.endsWith('UsageDescription'))
        .sort(),
    ).toEqual([
      'NSLocalNetworkUsageDescription',
      'NSMicrophoneUsageDescription',
      'NSRemovableVolumesUsageDescription',
    ]);
    expect(p['NSRemovableVolumesUsageDescription']).toContain('DS card');
    expect(p['NSLocalNetworkUsageDescription']).toContain('your DS sends');
    expect(p['NSLocalNetworkUsageDescription']).toContain('your iPad');
    expect(p['NSAppTransportSecurity']).toBeUndefined();
    const types = p['CFBundleDocumentTypes'] as { CFBundleTypeExtensions: string[]; CFBundleTypeRole: string }[];
    expect(types.map((t) => [t.CFBundleTypeExtensions[0], t.CFBundleTypeRole])).toEqual([
      ['atelier', 'Editor'],
      ['sds', 'Viewer'],
    ]);
    const icone = join(PUBLIER, 'Contents/Resources', String(p['CFBundleIconFile']));
    expect(readFileSync(icone).subarray(0, 4).toString()).toBe('icns');
  });

  // macOS tient l'accès au réseau local par cet UUID : partagé avec une autre app d'Electron, il s'y perd (outils/uuid.ts).
  it('a un UUID à lui, pas celui que portent toutes les apps du même Electron', () => {
    const uuid = (chemin: string): string =>
      /^UUID: ([0-9A-F-]{36}) \(arm64\)/.exec(dire('/usr/bin/dwarfdump', ['--uuid', chemin]))?.[1] ?? 'aucun';
    const electron = uuid(join(DEPOT, 'mac/app/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'));
    const nous = uuid(join(PUBLIER, PROGRAMME));
    expect([electron, nous]).not.toContain('aucun');
    expect(nous).not.toBe(electron);
  });

  it('ferme le cache de code de Node, que rien d’autre ne ferme, sans rien ôter à Electron', () => {
    expect(plist(PUBLIER)['LSEnvironment']).toEqual({ MallocNanoZone: '0', NODE_DISABLE_COMPILE_CACHE: '1' });
  });

  it('ne donnerait de droits qu’à l’app, à ses aides d’Electron et au moteur, et pas plus qu’il n’en faut', () => {
    const droits = (fichier: string): unknown =>
      JSON.parse(dire('/usr/bin/plutil', ['-convert', 'json', '-o', '-', join(DEPOT, 'mac/app/ressources', fichier)]));
    expect(droits('droits.plist')).toEqual({
      'com.apple.security.cs.allow-jit': true,
      'com.apple.security.device.audio-input': true,
    });
    expect(droits('droits-moteur.plist')).toEqual({ 'com.apple.security.device.audio-input': true });
    const enOnt = programmes(PUBLIER).filter((f) => droitsDe(f) !== null);
    const aides = ['', ' (GPU)', ' (Plugin)', ' (Renderer)'].map((x) => `TakoTakt Atelier Helper${x}`);
    expect(enOnt.sort()).toEqual(
      [
        'Contents/MacOS/TakoTakt Atelier',
        'Contents/Resources/moteur/atelier-moteur',
        ...aides.map((x) => `Contents/Frameworks/${x}.app/Contents/MacOS/${x}`),
      ].sort(),
    );
    expect(droitsDe('Contents/Resources/moteur/atelier-apercu')).toBeNull();
    expect(droitsDe('')).toBe('droits.plist');
  });

  it('n’a que des programmes pour puce Apple, pour macOS 13 au plus, qui ne dépendent que du système et de lui', () => {
    const liste = programmes(PUBLIER);
    expect(liste.map((f) => basename(f))).toEqual(expect.arrayContaining(['atelier-moteur', 'atelier-apercu']));
    for (const f of liste) {
      const chemin = join(PUBLIER, f);
      expect(dire('/usr/bin/lipo', ['-archs', chemin]).trim(), f).toBe('arm64');
      const minos = [...dire('/usr/bin/vtool', ['-show-build', chemin]).matchAll(/minos (\d+)\.(\d+)/g)];
      expect(minos.length, f).toBeGreaterThan(0);
      for (const m of minos) expect(Number(m[1]), f).toBeLessThanOrEqual(13);
      // La première ligne d'otool -L est le fichier lui-même.
      const dehors = dire('/usr/bin/otool', ['-m', '-L', chemin])
        .split('\n')
        .slice(1)
        .map((l) => l.trim().split(' (')[0] ?? '')
        .filter((l) => l !== '' && !/^(\/usr\/lib\/|\/System\/|@rpath\/|@executable_path\/|@loader_path\/)/.test(l));
      expect(dehors, f).toEqual([]);
    }
    for (const n of ['atelier-moteur', 'atelier-apercu']) {
      const f = liste.find((x) => basename(x) === n) ?? '';
      expect(f.split(sep).slice(0, 3).join('/')).toBe('Contents/Resources/moteur');
    }
  });

  it('porte la licence des interfaces VST3, telle quelle, à côté du moteur qui les contient', () => {
    const licence = readFileSync(join(PUBLIER, 'Contents/Resources/moteur/LICENCE-VST3.txt'), 'utf8');
    expect(licence).toBe(readFileSync(join(DEPOT, 'mac/moteur/tiers/vst3/LICENSE.txt'), 'utf8'));
    expect(licence).toContain('MIT License');
  });

  it('ne porte aucun chemin de la machine', () => {
    const interdits = [homedir(), DEPOT, '/opt/homebrew'];
    const trouves: string[] = [];
    for (const f of fichiers(PUBLIER)) {
      const chemin = join(PUBLIER, f);
      if (lstatSync(chemin).isSymbolicLink()) continue;
      const contenu = readFileSync(chemin);
      // Ce que le projet a fait lui-même (l'archive et les deux programmes) n'en dit aucun, d'où qu'il vienne.
      const aNous = f.endsWith('app.asar') || f.includes(join('Resources', 'moteur'));
      for (const motif of aNous ? [...interdits, '/Users/', '/private/'] : interdits) {
        if (contenu.includes(motif)) trouves.push(`${f} : ${motif}`);
      }
    }
    expect(trouves).toEqual([]);
  });

  it('n’embarque ni carte de sources ni l’app d’exemple d’Electron', () => {
    const noms = [...lireArchive(PUBLIER).fichiers.keys()];
    expect(noms).toContain('principal/principal.js');
    expect(noms.filter((f) => f.endsWith('.map'))).toEqual([]);
    expect(existsSync(join(PUBLIER, 'Contents/Resources/default_app.asar'))).toBe(false);
  });

  it('se monte depuis le DMG, se copie, et Gatekeeper dit ce qu’il en est', () => {
    const dmg = join(PAQUET, 'publier', 'TakoTakt Atelier-0.0.0-arm64.dmg');
    const montage = join(TRAVAIL, 'montage');
    rmSync(TRAVAIL, { recursive: true, force: true });
    mkdirSync(montage, { recursive: true });
    dire('/usr/bin/hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', montage, dmg]);
    const copie = join(TRAVAIL, NOM_APP);
    try {
      expect(readlinkSync(join(montage, 'Applications'))).toBe('/Applications');
      const dedans = join(montage, NOM_APP);
      expect(fichiers(dedans).sort()).toEqual(fichiers(PUBLIER).sort());
      expect(fichiers(dedans).filter((f) => empreinte(join(dedans, f)) !== empreinte(join(PUBLIER, f)))).toEqual([]);
      cpSync(dedans, copie, { recursive: true, verbatimSymlinks: true });
    } finally {
      dire('/usr/bin/hdiutil', ['detach', montage]);
    }
    dire('/usr/bin/codesign', ['--verify', '--deep', '--strict', copie]);
    // Comme venue d'un téléchargement : « ad hoc », sans notarisation, macOS la refuse au premier lancement.
    dire('/usr/bin/xattr', ['-w', 'com.apple.quarantine', '0083;00000000;Safari;', copie]);
    const avis = spawnSync('/usr/sbin/spctl', ['--assess', '--type', 'execute', '-vv', copie], { encoding: 'utf8' });
    expect(avis.status).not.toBe(0);
    expect(avis.stderr).toContain('rejected');
    rmSync(TRAVAIL, { recursive: true, force: true });
  });
});
