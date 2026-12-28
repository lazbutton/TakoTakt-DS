// Le clavier dans la grille : ⌘A prend tout, ⌘C ⌘X ⌘V ⌘D, les flèches poussent (⇧ : d'un temps, d'une octave), Retour arrière
// ôte, Échap lâche. Tout cela se fait aussi à la souris (souris.ts, ligne.ts).
import { nouveauGeste } from '../../composants/gestes';
import { coller, copier, couper, doubler, effacer, pousser, seColle, toutPrendre } from './actes';
import { ecriture } from './etat.svelte';

const FLECHES: Readonly<Record<string, readonly [dk: number, dl: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
/** Une flèche tenue fait un seul « défaire ». */
let numero = 0;

/** Vrai : elle est prise. */
export function touche(e: KeyboardEvent): boolean {
  if (ecriture.vue === null) return false;
  const prises = ecriture.sel.length > 0;
  if (e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    switch (e.key.toLowerCase()) {
      case 'a':
        toutPrendre();
        return true;
      case 'c':
        if (prises) copier();
        return prises;
      case 'x':
        if (prises) couper();
        return prises;
      case 'v':
        if (seColle()) coller();
        return seColle();
      case 'd':
        if (prises) doubler();
        return prises;
    }
    return false;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  if (e.key === 'Escape') return ecriture.lacher();
  if (!prises) return false;
  if (e.key === 'Backspace' || e.key === 'Delete') {
    effacer();
    return true;
  }
  const f = FLECHES[e.key];
  if (f === undefined) return false;
  if (!e.repeat) numero = nouveauGeste();
  const [dk, dl] = f;
  pousser(dk * (e.shiftKey ? 4 : 1), dl * (e.shiftKey ? (ecriture.sorte === 'note' ? 7 : 1) : 1), numero);
  return true;
}
