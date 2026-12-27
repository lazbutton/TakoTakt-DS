// Les éléments de la nouvelle interface : ce qu'importent la fenêtre, les lieux et les feuilles. Le mode d'emploi :
// LISEZMOI.md. Ceux de l'ancienne interface qui servent tels quels sont redits ici, pour n'avoir qu'une porte.
import '../composants.css';
import './teintes.css';

export { default as Bouton } from './Bouton.svelte';
export { default as BoutonMS } from './BoutonMS.svelte';
export { default as BoutonNu } from './BoutonNu.svelte';
export { default as Cap } from './Cap.svelte';
export { default as Carte } from './Carte.svelte';
export { default as Couronne } from './Couronne.svelte';
export { default as Etiquette } from './Etiquette.svelte';
export { default as FaderDePlace } from './FaderDePlace.svelte';
export { default as FaderDroit } from './FaderDroit.svelte';
export { default as Feuille } from './Feuille.svelte';
export { default as Glissiere } from './Glissiere.svelte';
export { default as Icone } from './Icone.svelte';
export { default as Miniature } from './Miniature.svelte';
export { default as Molette } from './Molette.svelte';
export { default as NiveauDePlace } from './NiveauDePlace.svelte';
export { default as Numero } from './Numero.svelte';
export { default as Pad } from './Pad.svelte';
export { default as PetitFader } from './PetitFader.svelte';
export { default as Puce } from './Puce.svelte';
export { default as Repere } from './Repere.svelte';
export { default as Segments } from './Segments.svelte';
export { default as Touche } from './Touche.svelte';
export { ICONES, type NomIcone } from './icones';

// De l'ancienne interface, tels quels.
export { default as Logo } from '../Logo.svelte';
export { default as Menu } from '../Menu.svelte';
export { default as Saisie } from '../Saisie.svelte';
export { default as Toile } from '../Toile.svelte';
export { default as Voyant } from '../Voyant.svelte';
export * from '../boucle';
export { nouveauGeste, type Changer } from '../gestes';
export { enTeinte, teinte } from '../teintes';
export { nomDeNote } from '../touches';
