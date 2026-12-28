// TakoTakt Atelier : l'entrée de l'établi, à côté de celle de la fenêtre du Mac (../entree.ts), qui ne change pas. C'est
// la page d'une coque (l'iPhone, l'iPad : pont-coque/page/) ; window.atelier y est déjà posé quand ce fichier se charge.
// Elle branche l'app comme l'autre entrée, moins ce qu'un téléphone n'a pas : le menu de macOS, les contrôleurs, la
// carte de la DS, l'écran de l'iPad.
import '../polices.css';
import '../teintes.css';
import '../base.css';

import { choisirLInterface, estUnIPhone } from '../bras/poser';
import { atelier } from '../etat/atelier.svelte';
import { noterOuLOnEst } from '../etat/laisse.svelte';
import { magasin } from '../etat/magasin.svelte';
import { auLancement, rechargee } from '../feuilles/depart/ouvrir';
import { prendreLesFichiers } from './recus';
import { vivreAvecLApp } from './vie.svelte';

// L'atelier d'abord : il donne au magasin de quoi redonner le projet entier au premier moteur.
atelier.brancher(window.atelier);
// Le dernier morceau, ou un neuf : avant le moteur, qui ne reçoit que lui, et avant la page, qui ne montre que lui.
await auLancement(
  window.atelier,
  rechargee(performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]),
);
noterOuLOnEst();
magasin.brancher(window.atelier);
// « ?nu » : sans aucune section, chaque place dit son nom (les essais du socle jugent ainsi la page seule).
const options = new URLSearchParams(location.search);
// Un iPhone tenu debout a la sienne (../bras/) ; couché, et partout ailleurs, c'est l'établi. « ?iphone » : pour les
// essais, qui n'ont pas d'iPhone.
choisirLInterface({ iPhone: estUnIPhone(navigator.userAgent) || options.has('iphone'), nue: options.has('nu') });
// Ce qui arrive à l'app, et ce qui ne va pas (S452). « ?calme » : sans l'annonce du démarrage, pour les essais.
vivreAvecLApp(window.atelier, { reveil: !options.has('calme') });
// La page posée : le fichier que le système donne à l'app (« Ouvrir avec ») s'ouvre à la place de ce qu'elle montre.
prendreLesFichiers(window.atelier);

// Les polices chargées et une image dessinée, la coque peut ôter ce qui cachait la page.
void document.fonts.ready.then(() => requestAnimationFrame(() => window.atelier.prete()));
