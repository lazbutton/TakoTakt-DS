// TakoTakt Atelier : l'entrée de l'interface.
import './polices.css';
import './teintes.css';
import './base.css';

import { mount } from 'svelte';

import App from './App.svelte';
import { magasin } from './etat/magasin.svelte';

const cible = document.getElementById('app');
if (cible === null) throw new Error('pas de #app dans la page');
magasin.brancher(window.atelier);
mount(App, { target: cible });

// Les polices chargées et une image dessinée, la fenêtre peut se montrer (et se photographier).
void document.fonts.ready.then(() => requestAnimationFrame(() => window.atelier.prete()));
