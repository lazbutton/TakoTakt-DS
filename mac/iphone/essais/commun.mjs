// Ce que fait le Mac pendant iphone.sh --commun (S651) : il écrit dans le dossier que les deux partagent, et y lit ce que
// l'iPhone a laissé.
//
//   node mac/iphone/essais/commun.mjs <iCloud> <Demo.atelier> [ouvert | deux | fin]
//
// Sans moment : le morceau du départ. Là où l'app du Mac sait déjà ranger ses morceaux (S650, principal/morceaux.ts), c'est
// elle qui lit et qui écrit, avec son moteur ; sinon, un remplacement d'un coup, comme iCloud.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [icloud, demo, moment = 'depart'] = process.argv.slice(2);
const MAC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(MAC, 'app');
const { createServer } = await import(pathToFileURL(createRequire(join(APP, 'package.json')).resolve('vite')).href);
const vite = await createServer({
  root: APP,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const egal = (quoi, a, b) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${quoi} : ${JSON.stringify(a)}, pas ${JSON.stringify(b)}`);
};
try {
  const { appliquer, auMorceau, ecrireProjet, lireProjet, valeurDe } = await vite.ssrLoadModule('/src/modele/index.ts');
  const TEMPO = auMorceau('morceau.tempo');
  const dossier = join(icloud, 'TakoTakt');
  mkdirSync(dossier, { recursive: true });
  const vraie = existsSync(join(APP, 'src', 'principal', 'morceaux.ts'));
  const { ouvrir } = vraie ? await import('./commun-app.mjs') : { ouvrir: null };
  const app = ouvrir === null ? null : await ouvrir(vite, icloud, join(MAC, 'build', 'moteur', 'atelier-moteur'));

  const lire = async (nom) => {
    const chemin = join(dossier, `${nom}.atelier`);
    if (app === null) return { texte: readFileSync(chemin, 'utf8') };
    const lu = await app.lire(chemin);
    if (!lu.ok) throw new Error(`${nom} : ${lu.raison}, ${lu.detail}`);
    return lu;
  };
  const tempoDe = async (nom) => valeurDe(lireProjet((await lire(nom)).texte), TEMPO);
  const ecrire = async (nom, tempo, avant) => {
    const base = lireProjet(avant?.texte ?? readFileSync(demo, 'utf8'));
    const texte = ecrireProjet(appliquer(base, { op: 'regler', adresse: TEMPO, valeur: tempo }).projet);
    const chemin = join(dossier, `${nom}.atelier`);
    if (app !== null && avant !== undefined) {
      const r = await app.ecrire(chemin, texte, avant.marque);
      egal(`${nom} écrit par l’app du Mac`, [r.ok, r.chemin, r.separe ?? false], [true, chemin, false]);
      return;
    }
    writeFileSync(join(icloud, 'pret'), texte);
    renameSync(join(icloud, 'pret'), chemin);
  };
  const noms = () => readdirSync(dossier).filter((n) => !n.startsWith('.')).sort();

  if (moment === 'depart') await ecrire('Low tide', 101);
  if (moment === 'ouvert') {
    egal('ce que l’iPhone a écrit', [noms(), await tempoDe('Low tide')], [['Low tide.atelier'], 118]);
    await ecrire('Low tide', 90, await lire('Low tide'));
  }
  if (moment === 'deux') await ecrire('Low tide', 95, await lire('Low tide'));
  if (moment === 'fin') {
    const second = noms().find((n) => n !== 'Low tide.atelier')?.replace('.atelier', '') ?? '';
    egal('les deux', [noms().length, await tempoDe('Low tide'), await tempoDe(second)], [2, 95, 130]);
  }
  console.log(`mac${app === null ? '' : ' (son app)'} : ${moment}, ${noms().join(', ')}`);
} finally {
  await vite.close();
}
