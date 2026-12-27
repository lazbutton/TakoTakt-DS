// La galerie des composants : une page à part de l'app, pour les voir, les essayer et les photographier.
import '../polices.css';
import '../teintes.css';
import '../base.css';

import { mount } from 'svelte';

import Galerie from './Galerie.svelte';

const cible = document.getElementById('app');
if (cible === null) throw new Error('pas de #app dans la page');
mount(Galerie, { target: cible });

void document.fonts.ready.then(() =>
  requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset['prete'] = 'oui'))),
);
