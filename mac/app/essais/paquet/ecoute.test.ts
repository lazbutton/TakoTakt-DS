// Ce qu'un paquet écoute du dehors (S44), sur les vraies formes, avec leurs fusibles et leur archive scellée. La forme à
// publier n'est pas lancée : c'est la forme gardée, la même sans témoin, qui finit au moment de créer sa fenêtre. La forme
// d'essai, elle, se lance toujours avec une option : si elle ne se savait plus d'essai, elle refuserait de s'ouvrir.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { ResultatEssai } from '../../src/principal/essai';
import { lancerGardee, ouverture } from '../app/gardee';
import { BUILD, partir, toutFermer } from '../app/parcours';
import { vivant } from '../app/processus';
import { ARCHIVE, DEPOT, ESSAI, GARDEE, lireArchive, NOM_APP, PROGRAMME, recrire, sha256, TEMOIN } from './formes';

const DOSSIER = join(BUILD, `ecoute-${process.pid}`);
const TRAVAIL = join(DOSSIER, 'travail');
const TRACE = join(DOSSIER, 'trace.txt');
const OPTION = '--force-device-scale-factor=1';

/** Une copie à abîmer, qui ne prend pas de place. */
function copier(app: string, nom: string): string {
  const copie = join(DOSSIER, nom, NOM_APP);
  rmSync(join(copie, '..'), { recursive: true, force: true });
  mkdirSync(join(copie, '..'), { recursive: true });
  execFileSync('/bin/cp', ['-Rc', app, copie]);
  return copie;
}

/** Un programme et un module qui laissent leur trace : s'ils ont tourné, on le voit. */
const intrus = join(DOSSIER, 'intrus.sh');
const module_ = join(DOSSIER, 'intrus.cjs');
const vu = (): boolean => existsSync(TRACE);

beforeAll(() => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(intrus, `#!/bin/sh\necho lancé >> '${TRACE}'\n`);
  chmodSync(intrus, 0o755);
  writeFileSync(module_, `require('node:fs').appendFileSync(${JSON.stringify(TRACE)}, 'chargé');\n`);
});
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
afterEach(async () => {
  await toutFermer();
  rmSync(TRACE, { force: true });
});

describe('sans témoin', () => {
  const programme = join(GARDEE, PROGRAMME);

  it('n’écoute aucune variable de l’essai', () => {
    expect(lancerGardee(programme, TRAVAIL)).toMatchObject({ ecoute: false });
  });

  it('ni sous le nom d’Electron, ni avec un témoin posé à côté de l’archive', () => {
    const copie = copier(GARDEE, 'renommee');
    writeFileSync(join(copie, 'Contents', 'Resources', TEMOIN), '');
    expect(lancerGardee(join(copie, PROGRAMME), TRAVAIL)).toMatchObject({ ecoute: false });
    const electron = join(copie, 'Contents', 'MacOS', 'Electron');
    execFileSync('/bin/ln', [join(copie, PROGRAMME), electron]);
    expect(lancerGardee(electron, TRAVAIL)).toMatchObject({ ecoute: false });
  });

  it('refuse toute option, et ne lance rien pour elle', () => {
    for (const o of [
      OPTION,
      '--remote-debugging-port=0',
      '-remote-debugging-port=0',
      '--no-sandbox',
      `--gpu-launcher=${intrus}`,
      `--browser-subprocess-path=${intrus}`,
      '--inspect=0',
      '--inspect-brk=0',
    ]) {
      const r = lancerGardee(programme, TRAVAIL, [o]);
      expect(r, o).toMatchObject({ ferme: 64 });
      expect(r.dit, o).not.toContain('Debugger listening');
    }
    expect(vu()).toBe(false);
  });

  it('refuse de s’ouvrir sans bac à sable', () => {
    expect(lancerGardee(programme, TRAVAIL, [], { ELECTRON_DISABLE_SANDBOX: '1' })).toMatchObject({ ferme: 64 });
  });

  it('n’est pas un Node, et ne charge rien pour lui', () => {
    // En Node, l'app exécuterait ce fichier et rien d'autre ; ici, elle s'ouvre comme si de rien n'était.
    expect(lancerGardee(programme, TRAVAIL, [module_], { ELECTRON_RUN_AS_NODE: '1' })).toMatchObject({ ecoute: false });
    expect(vu()).toBe(false);
    expect(lancerGardee(programme, TRAVAIL, [], { NODE_OPTIONS: `--require ${module_}` })).toMatchObject({
      ecoute: false,
    });
    expect(vu()).toBe(false);
  });
});

describe('une archive retouchée', () => {
  /** La copie, son archive changée ; intacte, la même s'ouvre. */
  function retoucher(nom: string, changer: (app: string) => Buffer): string {
    const copie = copier(GARDEE, nom);
    expect(lancerGardee(join(copie, PROGRAMME), TRAVAIL)).toMatchObject({ ecoute: false });
    writeFileSync(join(copie, ARCHIVE), changer(copie));
    return join(copie, PROGRAMME);
  }
  /** Elle a fini d'elle-même, en le disant, sans ouvrir de fenêtre. */
  function neSeLancePas(programme: string): void {
    const r = lancerGardee(programme, TRAVAIL, [], { ELECTRON_ENABLE_LOGGING: '1' });
    expect(r).toHaveProperty('ferme');
    expect(r).not.toMatchObject({ ferme: 0 });
    expect(r.dit).toMatch(/[Ii]ntegrity/);
  }

  it('dans le code de l’app : elle ne se lance pas', () => {
    neSeLancePas(
      retoucher('code', (app) => {
        const a = lireArchive(app);
        const code = a.fichiers.get('principal/principal.js')?.octets;
        // Un seul octet, dans un commentaire : le code reste juste, seule son empreinte change.
        const ou = code?.indexOf('// ') ?? -1;
        expect(ou).toBeGreaterThanOrEqual(0);
        code?.write('/', ou + 2);
        return a.octets;
      }),
    );
  });

  it('avec le témoin ajouté dans son en-tête : elle ne se lance pas non plus', () => {
    neSeLancePas(
      retoucher('temoin', (app) => {
        const a = lireArchive(app);
        const vide = sha256('');
        const temoin = {
          size: 0,
          offset: '0',
          integrity: { algorithm: 'SHA256', hash: vide, blockSize: 4 << 20, blocks: [vide] },
        };
        return recrire(a, { files: { ...a.entete.files, [TEMOIN]: temoin } });
      }),
    );
  });
});

describe('le cache de code de Node', () => {
  const combien = (dossier: string): number =>
    existsSync(dossier)
      ? readdirSync(dossier, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length
      : 0;

  it('n’est pas lu par une app lancée par macOS, même demandé', async () => {
    // LaunchServices retient toute app qu'il lance, et ce qu'elle dit ouvrir : cette copie a un autre identifiant, n'ouvre
    // aucun fichier, et s'oublie après.
    const copie = copier(GARDEE, 'cache');
    const plist = join(copie, 'Contents', 'Info.plist');
    execFileSync('/usr/bin/plutil', [
      '-replace',
      'CFBundleIdentifier',
      '-string',
      `local.essai.p${process.pid}`,
      plist,
    ]);
    execFileSync('/usr/bin/plutil', ['-remove', 'CFBundleDocumentTypes', plist]);
    execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', copie], { stdio: 'ignore' });
    const cache = join(DOSSIER, 'cache-de-code');
    // Lancée par son programme, sans macOS, elle le lit et y écrit : aucun fusible ne le ferme, et l'essai le verrait.
    expect(lancerGardee(join(copie, PROGRAMME), TRAVAIL, [], { NODE_COMPILE_CACHE: cache })).toMatchObject({
      ecoute: false,
    });
    expect(combien(cache)).toBeGreaterThan(0);
    rmSync(cache, { recursive: true, force: true });

    const lsregister =
      '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';
    const env = [`GARDE_DOSSIER=${TRAVAIL}`, `NODE_COMPILE_CACHE=${cache}`, 'NODE_DISABLE_COMPILE_CACHE='];
    const args = ['-n', '-g', '-j', ...env.flatMap((e) => ['--env', e]), copie];
    try {
      // Relancée juste après, il arrive que macOS retienne l'app avant sa première ligne : on recommence alors.
      for (let fois = 0; fois < 4 && ouverture(TRAVAIL) === null; fois++) {
        rmSync(TRAVAIL, { recursive: true, force: true });
        mkdirSync(TRAVAIL, { recursive: true });
        execFileSync('/usr/bin/open', args);
        for (let t = 0; t < 60 && ouverture(TRAVAIL) === null; t++) await new Promise((ok) => setTimeout(ok, 100));
        // Celle de cette copie, et elle seule : son chemin porte le numéro de cet essai.
        const restes = spawnSync('/usr/bin/pgrep', ['-f', join(copie, PROGRAMME)], { encoding: 'utf8' }).stdout;
        for (const pid of restes.split('\n').filter(Boolean).map(Number)) if (vivant(pid)) process.kill(pid, 'SIGKILL');
      }
    } finally {
      execFileSync(lsregister, ['-u', copie]);
    }
    expect(ouverture(TRAVAIL)).toEqual({ ecoute: false });
    expect(combien(cache)).toBe(0);
  });
});

describe('la forme d’essai, lancée', () => {
  it('ne s’ouvre pas à un débogueur sur un signal', async () => {
    // Node y répond d'office : « kill -USR1 » ouvrirait une prise d'où tout se commande. Sans lui, le signal n'est plus
    // que ce qu'il est pour macOS : il arrête l'app, ce que tout programme de l'utilisateur sait déjà faire.
    const p = await partir('sans-debogueur');
    process.kill(p.app.processus.pid ?? 0, 'SIGUSR1');
    await p.app.fin;
    expect(p.app.processus.signalCode).toBe('SIGUSR1');
    expect(p.app.journal()).not.toContain('Debugger');
  });

  /** Signe une copie comme le ferait une vraie identité, au nom de personne, puis la lance ; rend ce qu'elle a vu. */
  function durcie(nom: string, avecJit: boolean): ResultatEssai | null {
    const copie = copier(ESSAI, nom);
    const droits = join(DOSSIER, `${nom}.plist`);
    writeFileSync(droits, readFileSync(join(DEPOT, 'mac/app/ressources/droits.plist')));
    const plutil = (...args: string[]): void => void execFileSync('/usr/bin/plutil', [...args, droits]);
    // « Ad hoc », rien n'a d'équipe, et macOS veut que l'app et ses bibliothèques aient la même : il faut ici, et ici
    // seulement, lever cette vérification-là.
    plutil('-insert', 'com\\.apple\\.security\\.cs\\.disable-library-validation', '-bool', 'true');
    if (!avecJit) plutil('-remove', 'com\\.apple\\.security\\.cs\\.allow-jit');
    const signer = (cible: string, ...plus: string[]): void => {
      const args = ['--force', '--sign', '-', '--timestamp=none', '--options', 'runtime', ...plus, cible];
      execFileSync('/usr/bin/codesign', args, { stdio: 'ignore' });
      const dit = spawnSync('/usr/bin/codesign', ['-dv', cible], { encoding: 'utf8' }).stderr;
      expect(dit, cible).toMatch(/flags=0x[0-9a-f]+\(.*runtime.*\)/);
    };
    for (const n of ['atelier-moteur', 'atelier-apercu']) signer(join(copie, 'Contents/Resources/moteur', n));
    signer(copie, '--deep', '--entitlements', droits);
    const resultat = join(DOSSIER, `${nom}.json`);
    spawnSync(join(copie, PROGRAMME), [OPTION], {
      env: {
        ...process.env,
        ATELIER_ESSAI: '1',
        ATELIER_DONNEES: join(DOSSIER, `${nom}-donnees`),
        ATELIER_RESULTAT: resultat,
      },
      stdio: 'ignore',
      timeout: 30_000,
      killSignal: 'SIGKILL',
    });
    return existsSync(resultat) ? (JSON.parse(readFileSync(resultat, 'utf8')) as ResultatEssai) : null;
  }

  it('marche sous le temps d’exécution durci avec le seul droit « allow-jit », et le moteur sans aucun', () => {
    expect(durcie('durcie', true)).toMatchObject({ fenetreVisible: false, moteur: { etat: 'pret' } });
    // Et ce droit-là ne peut pas s'ôter.
    expect(durcie('sans-jit', false)).toBeNull();
  });
});
