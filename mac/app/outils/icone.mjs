// TakoTakt Atelier : fabrique l'icône de l'app (« npm run icone »), ressources/icone.icns, à partir de la pieuvre de
// ressources/icone/. Trois dessins, un par famille de tailles : le trait fin d'une grande icône ne se voit plus à seize
// points. Les outils du système font le reste (sips, iconutil) ; rien ne vient d'ailleurs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TRAVAIL = join(APP, '..', 'build', 'icone');
const JEU = join(TRAVAIL, 'icone.iconset');

/** Le dessin d'une image de `cote` points. */
const dessin = (cote) => (cote >= 128 ? 'grande' : cote >= 32 ? 'moyenne' : 'petite');

/** Une image de `cote` points : sips rend un SVG à la taille que dit sa première balise. */
function rendre(cote, sortie) {
  const svg = readFileSync(join(APP, 'ressources', 'icone', `${dessin(cote)}.svg`), 'utf8');
  const aRendre = join(TRAVAIL, 'a-rendre.svg');
  writeFileSync(aRendre, svg.replace(/width="\d+" height="\d+"/, `width="${cote}" height="${cote}"`));
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', aRendre, '--out', sortie], { stdio: 'ignore' });
}

rmSync(TRAVAIL, { recursive: true, force: true });
mkdirSync(JEU, { recursive: true });
for (const cote of [16, 32, 128, 256, 512]) {
  rendre(cote, join(JEU, `icon_${cote}x${cote}.png`));
  rendre(2 * cote, join(JEU, `icon_${cote}x${cote}@2x.png`));
}
const grande = join(TRAVAIL, 'icone-1024.png');
rendre(1024, grande);
execFileSync('/usr/bin/iconutil', ['-c', 'icns', JEU, '-o', join(APP, 'ressources', 'icone.icns')]);
console.log(`icône : ${join(APP, 'ressources', 'icone.icns')} (image : ${grande})`);
