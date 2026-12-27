// La forme gardée du paquet : l'app à publier, sans témoin, telle quelle, mais qui finit à l'instant où elle créerait sa
// fenêtre, avant de la montrer et avant de lancer le moteur. Un essai peut donc la lancer pour voir ce qu'une app
// publiée écoute : même si la règle de principal/mode.ts cédait, rien ne se verrait ni ne s'entendrait.
//
// GARDE_FICHIER : un fichier que macOS lui donnerait (un double-clic dans le Finder), avant qu'elle ne soit prête.
// GARDE_DOSSIER : où elle dit qu'elle s'ouvrait (« ouverte.json »), et ses données. Sans lui, elle ne fait rien.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { app } from 'electron';

const dossier = process.env.GARDE_DOSSIER;
if (dossier === undefined || dossier === '') process.exit(97);
const donnees = join(dossier, 'donnees');
mkdirSync(donnees, { recursive: true });
app.dock?.hide();
app.setPath('userData', donnees);
/** Les fichiers que macOS a donnés avant la fenêtre, et ce que l'app en a fait. */
const fichiers = [];
// Créée cachée (show: false), elle ne se montrerait qu'une fois dessinée.
app.on('browser-window-created', () => {
  // ATELIER_DONNEES, écoutée, aurait changé ce dossier (principal/essai.ts).
  const vu = { ecoute: app.getPath('userData') !== donnees, ...(fichiers.length > 0 ? { fichiers } : {}) };
  writeFileSync(join(dossier, 'ouverte.json'), JSON.stringify(vu));
  process.exit(0);
});
await import('./principal/principal.js');
// Après l'écoute de l'app : « pris », elle s'en charge ; « prete », il est arrivé trop tard pour dire quoi que ce soit.
app.on('open-file', (e, chemin) => fichiers.push({ chemin, pris: e.defaultPrevented, prete: app.isReady() }));
if (process.env.GARDE_FICHIER) {
  const e = { defaultPrevented: false, preventDefault: () => (e.defaultPrevented = true) };
  app.emit('open-file', e, process.env.GARDE_FICHIER);
}
