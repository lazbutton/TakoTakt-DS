// L'app entière envoie un morceau à la vraie ROM, par le Wi-Fi de melonDS (S652) : ce que la fausse DS des essais ne peut pas
// montrer (la radio, le système de fichiers de la carte, la mémoire de la DS). La ROM dit ce que cela lui coûte, et ce qu'elle lit
// ensuite sur sa carte.
//
//   make MESURE=6                                                          (à la racine : takotakt-mesure6.nds)
//   node mac/app/outils/envoyer.ts <x.sds> [pertes] [couper] [rom]         ce morceau, et ses sons (../sons/) ; tant de paquets
//                                                                          perdus sur cent, dans les deux sens ; à tant pour cent,
//                                                                          la DS s'éteint, puis se rallume
//
// L'app est celle des essais : fenêtre cachée, pas de son, le port 5019 (celui des ROM de mesure) à la boucle locale seulement. melonDS, lui, ouvre sa
// fenêtre une dizaine de secondes (outils/mesurer.sh), sur une carte à lui. Rend 0 si la ROM a rangé le morceau à l'octet près, sans
// rien changer d'autre ; ou, éteinte au milieu, si elle retrouve sa carte comme avant.
import { execFileSync, spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { runnerImport } from 'vite';

import { lancerApp } from '../essais/app/lancer.ts';
import type * as Modele from '../src/modele';
import type * as Ds from '../src/principal/ds';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const BUILD = join(RACINE, 'mac', 'build');
const [sds, pertes = '0', couper = '0', rom = join(RACINE, 'takotakt-mesure6.nds')] = process.argv.slice(2);
if (sds === undefined || !existsSync(sds) || !existsSync(rom)) {
  console.error('usage : make MESURE=6 && node mac/app/outils/envoyer.ts <x.sds> [pertes %] [couper %] [rom]');
  process.exit(2);
}

const la = join(BUILD, 'envoyer');
const carte = join(la, 'carte');
const signal = join(la, 'eteinte');
rmSync(la, { recursive: true, force: true });
for (const d of ['projets', 'sons']) mkdirSync(join(carte, 'takotakt', d), { recursive: true });
// Ce que la carte porte déjà : un morceau du même nom, qui ne doit pas bouger.
const nom = /([^/]+)\.sds$/i.exec(sds)?.[1] ?? 'x';
const DEJA = readFileSync(join(RACINE, 'mac/contrats/vecteurs/import/demo.sds'));
writeFileSync(join(carte, 'takotakt', 'projets', `${nom}.sds`), DEJA);

/** La carte que la DS a laissée (melonDS, tué, ne la recopie pas dans le dossier) : montée en lecture seule, hors du Finder. */
function regarder<T>(voir: (takotakt: string) => T): T {
  // L'image de melonDS s'arrête au dernier octet écrit : à sa vraie taille, macOS veut bien l'ouvrir.
  const image = join(la, 'carte.img');
  copyFileSync(join(RACINE, 'build', 'melonds', 'carte.bin'), image);
  truncateSync(image, 256 * 1024 * 1024);
  // (hdiutil refuse un point de montage au chemin trop long : celui d'un worktree l'est.)
  const point = mkdtempSync(join(tmpdir(), 'carte-'));
  const classe = ['-imagekey', 'diskimage-class=CRawDiskImage'];
  execFileSync('hdiutil', ['attach', ...classe, '-readonly', '-nobrowse', '-mountpoint', point, image], {
    stdio: 'ignore',
  });
  try {
    return voir(join(point, 'takotakt'));
  } finally {
    execFileSync('hdiutil', ['detach', point, '-force'], { stdio: 'ignore' });
    rmSync(point, { recursive: true });
  }
}

/** Allume la DS ; rend ce qu'elle a dit. */
function allumer(garder: boolean): Promise<string[]> {
  const p = spawn(join(RACINE, 'outils', 'mesurer.sh'), [resolve(rom), garder ? '12' : '90'], {
    env: { ...process.env, CARTE: carte, VITESSE: '1', ...(garder ? { GARDER: '1' } : { COUPER: signal }) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let dit = '';
  p.stdout.on('data', (o: Buffer) => (dit += o.toString()));
  return new Promise((ok) =>
    p.on('close', () => ok(dit.split('\n').filter((l) => /^(Envoi|Mesure|Range|Memoire|Carte)/.test(l)))),
  );
}
const surLaCarte = (dit: readonly string[]): string[] => dit.filter((l) => l.startsWith('Carte'));

// Le modèle de l'app s'importe sans extensions : Vite les trouve, Node non.
const { importerProjet, versDs, sonsNommes } = (
  await runnerImport<typeof Modele>(join(import.meta.dirname, '../src/modele/index.ts'))
).module;
const { relireParLeMoteur } = (await runnerImport<typeof Ds>(join(import.meta.dirname, '../src/principal/ds.ts')))
  .module;
const lu = await relireParLeMoteur(join(BUILD, 'moteur', 'atelier-moteur'), sds);
if (!lu.ok) throw new Error(lu.detail);
const sons: Record<string, Uint8Array> = {};
for (const s of sonsNommes(lu.projet)) {
  const f = join(dirname(dirname(sds)), 'sons', `${s}.son`);
  if (existsSync(f)) sons[s] = new Uint8Array(readFileSync(f));
}
const { demande } = versDs(importerProjet(JSON.stringify(lu.projet), new Uint8Array(readFileSync(sds)), sons));

const app = lancerApp('envoyer', { ATELIER_RESTE: '1', ATELIER_WIFI: '5019', ATELIER_PERTES: pertes });
let bon: boolean;
try {
  await app.resultat();
  await app.page('void window.atelier.versDs.suivre((e) => (window.vers = e))');
  await app.page('window.atelier.versDs.chercher(true)');
  const pret = await app.page<{ pret: string; octets: number }>(
    `window.atelier.versDs.preparer(${JSON.stringify(demande)})`,
  );
  const rallumee = allumer(false);
  const la1 = await app.page<{ id: string; nom: string } | null>(`new Promise((ok) => {
    const fin = Date.now() + 60000; const voir = () => { const d = window.vers?.destinations.find((x) => x.sorte === 'console'); if (d || Date.now() > fin) ok(d ?? null); else setTimeout(voir, 50); };
    voir();
  })`);
  if (la1 === null) throw new Error('la ROM ne s’est pas annoncée en une minute');
  console.log(`l’app voit « ${la1.nom} » ; ${pret.octets} octets, ${pertes} % de pertes`);
  const t = Date.now();
  await app.page(
    `void (window.fin = window.atelier.versDs.envoyer(${JSON.stringify(pret.pret)}, ${JSON.stringify(la1.id)}))`,
  );
  if (couper !== '0') {
    await app.page(
      `new Promise((ok) => { const voir = () => (window.vers?.envoi?.part * 100 >= ${couper} ? ok(1) : setTimeout(voir, 5)); voir(); })`,
    );
    writeFileSync(signal, '');
    const avant = await rallumee;
    console.log(avant.join('\n'));
    console.log(`éteinte à ${couper} % ; l’app :`, JSON.stringify(await app.page('window.fin')));
    const apres = await allumer(true);
    const attendu = surLaCarte(avant);
    const reste = regarder((t) =>
      readdirSync(t, { recursive: true })
        .map(String)
        .filter((f) => !f.includes('._'))
        .sort()
        .join(' '),
    );
    console.log('la carte :', reste);
    bon =
      JSON.stringify(surLaCarte(apres)) === JSON.stringify(attendu) &&
      attendu.length === 1 &&
      reste === `import projets projets/${nom}.sds rendus sons`;
    console.log(`rallumée, elle lit : ${surLaCarte(apres).join(' ; ')} : ${bon ? 'comme avant' : 'AUTRE CHOSE'}`);
  } else {
    console.log('l’app :', JSON.stringify(await app.page('window.fin')), `en ${Date.now() - t} ms`);
    const dit = await rallumee;
    console.log(dit.join('\n'));
    bon = regarder((takotakt) => {
      console.log(
        'la carte :',
        readdirSync(takotakt)
          .map((d) => `${d}/ ${readdirSync(join(takotakt, d)).join(' ')}`)
          .join(' | '),
      );
      const de = (f: string): Buffer | null => (existsSync(join(takotakt, f)) ? readFileSync(join(takotakt, f)) : null);
      return (
        de(`projets/${nom}_2.sds`)?.equals(readFileSync(sds)) === true &&
        de(`projets/${nom}.sds`)?.equals(DEJA) === true &&
        Object.keys(sons).every((s) => de(`sons/${s}.son`) !== null)
      );
    });
    console.log(bon ? 'à l’octet près' : 'DIFFÉRENT');
  }
} finally {
  app.processus.kill('SIGKILL');
}
process.exit(bon ? 0 : 1);
