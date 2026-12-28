// Les raccourcis d'un clavier branché, en plus de ceux du socle. ⌘Z, ⇧⌘Z, espace et Échap sont à Etabli.svelte, qui les
// essaie d'abord et passe ici le reste (jamais depuis un champ de texte) : 1 à 5 les sections, ↑ ↓ les pistes, ← → les
// étapes du son. Les flèches sont celles de la maquette ; 1 à 5 sont pour les sections (elle y choisissait une piste).
import { atelier } from '../etat/atelier.svelte';
import { etabli, SECTIONS } from '../etat/etabli.svelte';
import { ETAPES, etapeDe } from './sections/sound/etapes';

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** La piste d'avant (−1) ou d'après (+1), sans faire le tour. */
function autrePiste(sens: number): void {
  const { places } = atelier;
  const la = places[borne(places.indexOf(atelier.piste) + sens, 0, places.length - 1)];
  if (la !== undefined && la !== atelier.piste) atelier.choisirPiste(la);
}

/** L'étape d'avant ou d'après du son de la piste, sans faire le tour ; ce qui était ouvert à la place des écrans se
 * referme. */
function autreEtape(sens: number): void {
  const etapes = ETAPES[etabli.sorte];
  const ici = etapes.indexOf(etapeDe(etabli.sorte, etabli.etape));
  const la = etapes[borne(ici + sens, 0, etapes.length - 1)];
  if (la !== undefined) etabli.passerA(la);
}

/** Rend vrai si la touche a fait son geste. */
export function raccourci(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  // Par la place de la touche : sur un clavier français, la rangée des chiffres écrit « & é " » sans Maj.
  const chiffre = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
  if (chiffre !== null) {
    const la = SECTIONS[Number(chiffre[1]) - 1];
    if (la !== undefined && !e.repeat) etabli.aller(la);
    return true;
  }
  if (e.shiftKey) return false;
  switch (e.key) {
    case 'ArrowUp':
      autrePiste(-1);
      return true;
    case 'ArrowDown':
      autrePiste(1);
      return true;
    case 'ArrowLeft':
    case 'ArrowRight':
      if (etabli.section !== 'sound') return false;
      autreEtape(e.key === 'ArrowLeft' ? -1 : 1);
      return true;
    default:
      return false;
  }
}
