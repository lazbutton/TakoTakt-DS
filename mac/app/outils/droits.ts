// TakoTakt Atelier : à qui le paquet donne des droits, sous une vraie signature (outils/paquet.mjs). À l'app et à ses aides
// d'Electron, qui font du JavaScript ; à personne d'autre. Les deux programmes du moteur n'en ont aucun : ni le son, ni
// Core MIDI, ni un fichier que l'app leur nomme n'en demandent.

/** Le fichier des droits (dans ressources/) de ce qui se signe, ou null. « chemin » : dans l'app ; vide, l'app elle-même. */
export function droitsDe(chemin: string): string | null {
  const app = chemin === '' || /^Contents\/MacOS\/[^/]+$/.test(chemin);
  const aide = /^Contents\/Frameworks\/[^/]+ Helper( \([A-Za-z]+\))?\.app(\/Contents\/MacOS\/[^/]+)?$/.test(chemin);
  return app || aide ? 'droits.plist' : null;
}
