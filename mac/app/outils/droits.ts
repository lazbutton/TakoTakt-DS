// TakoTakt Atelier : à qui le paquet donne des droits, sous une vraie signature (outils/paquet.mjs). À l'app et à ses aides
// d'Electron, qui font du JavaScript ; et au moteur, le seul droit d'écouter une entrée son, sans lequel macOS la lui donne
// muette, même quand l'utilisateur a permis le micro à l'app. L'autre programme du moteur n'en a aucun : ni le son, ni Core MIDI,
// ni un fichier que l'app lui nomme n'en demandent.

/** Le fichier des droits (dans ressources/) de ce qui se signe, ou null. « chemin » : dans l'app ; vide, l'app elle-même. */
export function droitsDe(chemin: string): string | null {
  const app = chemin === '' || /^Contents\/MacOS\/[^/]+$/.test(chemin);
  const aide = /^Contents\/Frameworks\/[^/]+ Helper( \([A-Za-z]+\))?\.app(\/Contents\/MacOS\/[^/]+)?$/.test(chemin);
  if (chemin === 'Contents/Resources/moteur/atelier-moteur') return 'droits-moteur.plist';
  return app || aide ? 'droits.plist' : null;
}
