// La forme gardée du paquet : l'app à publier, sans témoin, telle quelle, mais qui finit à l'instant où elle créerait sa
// fenêtre, avant de la montrer et avant de lancer le moteur. Un essai peut donc la lancer pour voir ce qu'une app
// publiée écoute : même si la règle de principal/mode.ts cédait, rien ne se verrait ni ne s'entendrait.
//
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
// Créée cachée (show: false), elle ne se montrerait qu'une fois dessinée.
app.on('browser-window-created', () => {
  // ATELIER_DONNEES, écoutée, aurait changé ce dossier (principal/essai.ts).
  writeFileSync(join(dossier, 'ouverte.json'), JSON.stringify({ ecoute: app.getPath('userData') !== donnees }));
  process.exit(0);
});
await import('./principal/principal.js');
