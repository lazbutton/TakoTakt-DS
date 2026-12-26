// La maquette jouable en une seule page, et les planches de la toile.
//
//   node outils/maquettes_batterie/construire.js      écrit build/maquettes-batterie/index.html
const fs = require('node:fs');
const path = require('node:path');
require('./sons.js');
const ICI = __dirname;
const SORTIE = path.join(ICI, '..', '..', 'build', 'maquettes-batterie');
const SCRIPTS = ['synthe.js', 'base.js', 'musique.js', 'etat.js', 'ecrans.js', 'suite.js', 'fenetre.js', 'son.js', 'app.js'];
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8').replace(/\nif \(typeof module !== 'undefined'\)[^\n]*\n/, '\n');
const donnees = fs.readFileSync(path.join(SORTIE, 'sons-donnees.js'), 'utf8');
const scripts = [['sons-donnees.js', donnees], ...SCRIPTS.map((f) => [f, lire(f)])].map(([f, t]) => `<script>\n// ${f}\n${t.replace(/<\/script/g, '<\\/script')}</script>`).join('\n');
const page = fs.readFileSync(path.join(ICI, 'page.html'), 'utf8').replace('<!-- SCRIPTS -->', () => scripts);
fs.writeFileSync(path.join(SORTIE, 'index.html'), page);
console.log('index.html', Math.round(page.length / 1024), 'Ko');
