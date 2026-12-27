// Écrire un fichier fabriqué, ou (avec --verifier) s'assurer qu'il est bien celui que l'outil écrirait.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
export function ecrireOuVerifier(fichier, texte) {
  const nom = fichier.split('/').at(-1), pareil = existsSync(fichier) && readFileSync(fichier, 'utf8') === texte;
  if (process.argv.includes('--verifier')) { console.log(`${nom} : ${pareil ? 'à jour' : 'PAS à jour, relancer son outil'}`); if (!pareil) process.exitCode = 1; return; }
  if (!pareil) writeFileSync(fichier, texte); console.log(`${nom} : ${pareil ? 'inchangé' : 'écrit'}`);
}
