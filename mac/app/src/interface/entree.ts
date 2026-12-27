// TakoTakt Atelier : l'entrée de l'interface.
import './polices.css';
import './teintes.css';
import './base.css';

import { mount } from 'svelte';

import App from './App.svelte';
import { aquarium } from './etat/aquarium.svelte';
import { atelier } from './etat/atelier.svelte';
import { imports } from './etat/import.svelte';
import { noterOuLOnEst } from './etat/laisse.svelte';
import { lieux } from './etat/lieux.svelte';
import { magasin } from './etat/magasin.svelte';
import { manettes } from './etat/manettes.svelte';
import { Reception } from './etat/recus';
import { auLancement, rechargee } from './feuilles/depart/ouvrir';
import { brancherReglages } from './modes/commandes';

const cible = document.getElementById('app');
if (cible === null) throw new Error('pas de #app dans la page');
// L'atelier d'abord : il donne au magasin de quoi redonner le projet entier au premier moteur.
atelier.brancher(window.atelier);
// Les réglages et le menu de macOS, avant le premier moteur.
brancherReglages(window.atelier);
imports.brancher(window.atelier);
// Après l'atelier : ce qu'il sait d'un moteur neuf, les contrôleurs le lisent.
manettes.brancher();
// Le dernier morceau, ou le départ : avant le moteur, qui ne reçoit que lui, et avant la fenêtre, qui ne montre que lui.
await auLancement(
  window.atelier,
  rechargee(performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]),
);
noterOuLOnEst();
magasin.brancher(window.atelier);
// L'iPad qui regardait, s'il était allumé.
aquarium.brancher(window.atelier);
mount(App, { target: cible });
// La fenêtre posée : le fichier qui a lancé l'app s'ouvre à la place de ce qu'elle montre.
new Reception(atelier, imports, lieux).brancher(window.atelier);

// Les polices chargées et une image dessinée, la fenêtre peut se montrer (et se photographier).
void document.fonts.ready.then(() => requestAnimationFrame(() => window.atelier.prete()));
