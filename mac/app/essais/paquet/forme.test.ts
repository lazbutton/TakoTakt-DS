// Le paquet fini, regardé sans le lancer (« npm run essai:paquet » l'a fait juste avant, mac/build/paquet/) : les deux
// formes sont les mêmes au témoin et à la signature près, les fusibles sont fermés, rien ne vient de la machine, tout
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
import { basename, join, relative, resolve, sep } from 'node:path';

import { FuseState, FuseV1Options, getCurrentFuseWire } from '@electron/fuses';
import { describe, expect, it } from 'vitest';

const DEPOT = resolve(import.meta.dirname, '../../../..');
const PAQUET = join(DEPOT, 'mac/build/paquet');
const TRAVAIL = join(DEPOT, 'mac/build/essais-app', `forme-${process.pid}`);
const nomApp = 'TakoTakt Atelier.app';
const PUBLIER = join(PAQUET, 'publier/mac-arm64', nomApp);
const ESSAI = join(PAQUET, 'essai/mac-arm64', nomApp);
const TEMOIN = join('Contents', 'Resources', 'essais-permis');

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
  it('a ses deux formes : pareilles, au témoin et à la signature près', () => {
    mkdirSync(TRAVAIL, { recursive: true });
    expect(existsSync(join(PUBLIER, TEMOIN))).toBe(false);
    expect(existsSync(join(ESSAI, TEMOIN))).toBe(true);
    expect(fichiers(ESSAI).sort()).toEqual([...fichiers(PUBLIER), TEMOIN].sort());
    const autres = fichiers(PUBLIER).filter((f) => {
      const [a, b] = [join(PUBLIER, f), join(ESSAI, f)];
      if (empreinte(a) === empreinte(b)) return false;
      // La signature de l'app scelle la liste de ses ressources : avec le témoin, elle change.
      if (f === join('Contents', '_CodeSignature', 'CodeResources')) return false;
      return !estMachO(a) || sansSignature(a) !== sansSignature(b);
    });
    expect(autres).toEqual([]);
    rmSync(TRAVAIL, { recursive: true, force: true });
  });

  it.each([
    ['à publier', PUBLIER],
    ['d’essai', ESSAI],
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
  });

  it('dit ce qu’il est à macOS : nom, version visée, types de fichier, une seule demande d’accès', () => {
    const p = plist(PUBLIER);
    expect(p['CFBundleIdentifier']).toBe('com.takotakt.atelier');
    expect(p['CFBundleName']).toBe('TakoTakt Atelier');
    expect(p['LSMinimumSystemVersion']).toBe('13.0');
    expect(p['LSApplicationCategoryType']).toBe('public.app-category.music');
    expect(Object.keys(p).filter((k) => k.endsWith('UsageDescription'))).toEqual([
      'NSRemovableVolumesUsageDescription',
    ]);
    expect(p['NSRemovableVolumesUsageDescription']).toContain('carte de la DS');
    expect(p['NSAppTransportSecurity']).toBeUndefined();
    const types = p['CFBundleDocumentTypes'] as { CFBundleTypeExtensions: string[]; CFBundleTypeRole: string }[];
    expect(types.map((t) => [t.CFBundleTypeExtensions[0], t.CFBundleTypeRole])).toEqual([
      ['atelier', 'Editor'],
      ['sds', 'Viewer'],
    ]);
    const icone = join(PUBLIER, 'Contents/Resources', String(p['CFBundleIconFile']));
    expect(readFileSync(icone).subarray(0, 4).toString()).toBe('icns');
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
    const asar = readFileSync(join(PUBLIER, 'Contents/Resources/app.asar'));
    // L'en-tête d'une archive asar : sa longueur à l'octet 12, puis le JSON des fichiers.
    const entete = asar.subarray(16, 16 + asar.readUInt32LE(12)).toString('utf8');
    expect(entete).toContain('principal.js');
    expect(entete).not.toMatch(/\.map"/);
    expect(existsSync(join(PUBLIER, 'Contents/Resources/default_app.asar'))).toBe(false);
  });

  it('se monte depuis le DMG, se copie, et Gatekeeper dit ce qu’il en est', () => {
    const dmg = join(PAQUET, 'publier', 'TakoTakt Atelier-0.0.0-arm64.dmg');
    const montage = join(TRAVAIL, 'montage');
    rmSync(TRAVAIL, { recursive: true, force: true });
    mkdirSync(montage, { recursive: true });
    dire('/usr/bin/hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', montage, dmg]);
    const copie = join(TRAVAIL, nomApp);
    try {
      expect(readlinkSync(join(montage, 'Applications'))).toBe('/Applications');
      const dedans = join(montage, nomApp);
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
