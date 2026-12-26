// Les planches pour la toile Design « TakoTakt Atelier — la nouvelle interface », et leurs photos.
//
//   node outils/maquettes_batterie/toile.js                    écrit build/maquettes-batterie/project/*.dc.html
//   node outils/maquettes_batterie/toile.js --photos           et leurs photos, dans build/maquettes-batterie/photos/
//   node outils/maquettes_batterie/toile.js --index a.json b.json   ajoute la page à l'index lu dans a.json, l'écrit dans b.json
//   … --index-seul                                               sans refaire les planches
//   … --jouable <adresse>                                        le lien vers la maquette jouable, une fois publiée
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./sons.js');

const ICI = __dirname;
const SORTIE = path.join(ICI, '..', '..', 'build', 'maquettes-batterie');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROFIL = path.join(os.tmpdir(), 'takotakt-planches-chrome');
const chrome = (nom, w, h, ...plus) => execFileSync(CHROME, ['--headless=new', `--user-data-dir=${PROFIL}`, '--allow-file-access-from-files', '--mute-audio', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--virtual-time-budget=8000', ...plus, `file://${path.join(ICI, 'essai.html')}#${nom}`], { maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }).toString();

const ordre = [...fs.readFileSync(path.join(ICI, 'planches.js'), 'utf8').matchAll(/nom: '(Drums\w*)',\s*titre: '((?:[^'\\]|\\.)*)'(?:, w: (\d+), h: (\d+))?/g)].map(([, nom, titre, w, h]) => ({ nom, titre, w: +(w ?? 1440), h: +(h ?? 900) }));
const RANGS = [
  ['Huit lignes, une loupe : le fût qu’on touche s’affiche en grand, et se règle à droite', ['Drums', 'DrumsHat', 'DrumsHit', 'DrumsEnergy']],
  ['Le son : on le cherche en glissant, on mélange les kits, on tire l’onde', ['DrumsMap', 'DrumsKits', 'DrumsShape', 'DrumsSample']],
  ['Sur scène, sous les doigts, au mixage', ['DrumsLive', 'DrumsDuo', 'DrumsMixer']],
  ['Sur le 27 pouces ; et la même, jouable : clique, tire, écoute', ['DrumsGrand']],
];

fs.mkdirSync(path.join(SORTIE, 'project'), { recursive: true });
fs.mkdirSync(path.join(SORTIE, 'photos'), { recursive: true });
for (const p of process.argv.includes('--index-seul') ? [] : ordre) {
  const dom = chrome(p.nom, p.w, p.h, '--dump-dom');
  const [a, b] = [dom.indexOf('<div id="f">') + 12, dom.indexOf('<script src="../../build')];
  let corps = dom.slice(a, b).trim().replace(/<\/div>$/, '');
  // Une planche ne garde que ce qui se voit et ce qui se lit : ni les accroches de la souris, ni ce qui bouge.
  corps = corps.replace(/ data-[a-z_]+="[^"]*"/g, '').replace(/ id="[^"]*"/g, '').replace(/<span class="eclat"[^>]*><\/span>/g, '').replace(/; touch-action: none/g, '').replace(/&quot;/g, "'");
  const props = JSON.stringify({ $preview: { width: p.w, height: p.h } });
  fs.writeFileSync(path.join(SORTIE, 'project', `${p.nom}.dc.html`), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${p.titre}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&amp;display=swap">
<style>
body { margin: 0 }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: inherit }
a { color: #ECECF4 }
a:hover { color: #FCFCFF }
</style>
</helmet>
${corps}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${props}'>
class Component extends DCLogic {
  renderVals() {
    return {};
  }
}
</script>
</body>
</html>
`);
  if (process.argv.includes('--photos')) chrome(p.nom, p.w, p.h, `--screenshot=${path.join(SORTIE, 'photos', `${p.nom}.png`)}`);
  console.log(p.nom.padEnd(13), `${p.w} × ${p.h}`, `${Math.round(fs.statSync(path.join(SORTIE, 'project', `${p.nom}.dc.html`)).size / 1024)} Ko`, p.titre);
}

const k = process.argv.indexOf('--index');
if (k > 0) {
  const index = JSON.parse(fs.readFileSync(process.argv[k + 1], 'utf8'));
  if (!index.pages.some((p) => p.id === 'batterie')) index.pages.unshift({ id: 'batterie', name: 'La batterie, repensée' });
  index.launch = { view: 'canvas', page: 'batterie' };
  let y = 0;
  RANGS.forEach(([titre, noms], r) => {
    let x = 0;
    for (const nom of noms) {
      const p = ordre.find((q) => q.nom === nom);
      index.boards[`${nom}.dc.html`] = { x, y, w: p.w, h: p.h, title: p.titre.replaceAll("\\'", "'"), page: 'batterie', radius: 12 };
      if (!index.order.includes(`${nom}.dc.html`)) index.order.push(`${nom}.dc.html`);
      x += p.w + 80;
    }
    index.notes[`batterie${r + 1}`] = { x: 0, y: y - 300, text: titre, kind: 'title1', maxW: Math.max(x - 80, 6000), page: 'batterie' };
    y += 1320;
  });
  // La maquette jouable, en lien, à côté du 27 pouces : son adresse se donne, elle n'est pas au dépôt.
  const jouable = process.argv.indexOf('--jouable');
  if (jouable > 0) index.notes.batterie_jouable = { kind: 'link', x: 2640, y: 3960, href: process.argv[jouable + 1], page: 'batterie' };
  fs.writeFileSync(process.argv[k + 2], JSON.stringify(index, null, 1));
  console.log('index :', Object.keys(index.boards).length, 'planches');
}
