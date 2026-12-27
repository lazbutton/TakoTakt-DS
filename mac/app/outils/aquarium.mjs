// TakoTakt Atelier : la page de l'iPad, en un seul fichier (src/aquarium/).
//
//   node outils/aquarium.mjs                    mac/build/app/aquarium/aquarium.html, que l'Atelier sert sur le Wi-Fi
//   node outils/aquarium.mjs --demo <fichier>   la même, qui joue toute seule : pour la montrer sans Mac
//
// Un iPad mini 2 s'arrête à iOS 12 : son Safari ne lit pas la syntaxe d'après 2018. Le programme y est ramené, puis relu
// par un analyseur qui n'en connaît pas plus : une page qu'il refuserait ne sort pas d'ici. Et son moteur est lent là où
// celui d'un Mac ne l'est plus : ios12.mjs lui dit la même chose par des chemins courts.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'acorn';
import { build } from 'vite';

import { parRangs } from './ios12.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = join(APP, 'src', 'aquarium');

/** Les dessins du Pupitre lisent « ../morceau » : ici, ce que l'iPad a reçu, sans rien de l'app. */
export const lecture = {
  name: 'lecture',
  enforce: 'pre',
  resolveId: (id, de) =>
    id === '../morceau' && /pupitre\/ecrans\//.test(de ?? '')
      ? join(APP, 'src', 'interface', 'pupitre', 'lecture.ts')
      : null,
};

/** Chaque module, une fois ses types enlevés. */
export const pourIOS12 = {
  name: 'ios12',
  enforce: 'post',
  transform: (code, id) => (/\.[jt]s$/.test(id.split('?')[0]) ? { code: parRangs(code), map: null } : null),
};

/** La page, en texte. */
export async function aquarium({ demo = false } = {}) {
  const sorties = await build({
    root: SOURCES,
    configFile: false,
    logLevel: 'warn',
    plugins: [lecture, pourIOS12],
    define: { DEMO: String(demo) },
    build: {
      write: false,
      target: 'safari12',
      lib: { entry: join(SOURCES, 'page.ts'), formats: ['iife'], name: 'Aquarium', fileName: 'page' },
    },
  });
  const [{ output }] = [sorties].flat();
  const programme = output[0].code;
  parse(programme, { ecmaVersion: 2018 });
  const page = await readFile(join(SOURCES, 'page.html'), 'utf8');
  // « $ » : dans un texte de remplacement, il voudrait dire autre chose.
  return page.replace('/* PROGRAMME */', () => programme.trim().replaceAll('</script', '<\\/script'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--demo');
  const vers = i < 0 ? join(APP, '..', 'build', 'app', 'aquarium', 'aquarium.html') : process.argv[i + 1];
  if (vers === undefined) throw new Error('--demo <fichier>');
  const page = await aquarium({ demo: i >= 0 });
  await mkdir(dirname(vers), { recursive: true });
  await writeFile(vers, page);
  console.log(`${vers} : ${Math.round(page.length / 1024)} Ko`);
}
