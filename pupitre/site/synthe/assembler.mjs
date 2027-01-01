// Le moteur du son en un seul texte : moteur.js, effets.js, et les seize motifs de l'écran CHOP, pris dans cet écran.
import { readFileSync } from 'node:fs';
const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
export function moteur() {
  const motifs = lire('../../ecrans-trait/persienne.js').match(/const MOTIFS = (\[[^\]]+\])/)?.[1]; if (!motifs) throw new Error('persienne.js : ses motifs ont changé de forme');
  return lire('../source/moteur.js').replace('//EFFETS', () => lire('../source/effets.js').replace(/HACHES = \[[^\]]+\]/, () => `HACHES = ${motifs}`));
}
