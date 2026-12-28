// Les images que l'essai des dessins de Réglages › MIDI, Réseaux, Groupe attend (planche_midi.c) : la maquette les dessine elle-même.
//   node references-midi.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['ficelle', 'dessins'], ['coquillages', 'dessins-neufs'], ['canetons', 'dessins-neufs']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- La ficelle : le fil ; elle vibre au plus fort quand sin(60 t) vaut 1
pose('ficelle-seule', 'ficelle', { lien: 0, t: secondes(20) }); pose('ficelle-demi', 'ficelle', { lien: 1 }); pose('ficelle-vibre', 'ficelle', { lien: 2, t: Math.PI / 120 });

// --- Les coquillages : force, ouvert
const N = ['TAKOTAKT', 'STUDIO', 'CAFE 12', 'PORT'], R = (...l) => l.map(([force, ouvert], i) => ({ nom: N[i], force, ouvert })), neuf = (cachette) => ({ dossier: 'dessins-neufs', cachette });
const plage = (nom, etat, p, cachette = 0) => pose(`coquillages-${nom}`, 'coquillages', { choisi: -1, rejoint: -1, cherche: false, eteint: false, ...etat, t: secondes(p) }, neuf(cachette));
plage('choisi', { reseaux: R([3, true], [2, false], [1, true]), choisi: 1 }, 9, 1); plage('rejoint', { reseaux: R([1, false], [3, false], [2, true], [3, true]), rejoint: 1 }, 6.5); plage('cherche', { reseaux: R([3, true], [2, false], [1, true]), cherche: true }, 13);
plage('monte', { reseaux: R([3, true], [2, false], [1, true]), cherche: true }, 4); plage('eteint', { reseaux: [], eteint: true }, 0, 1); plage('rien', { reseaux: [] }, 2, 1); plage('quatre', { reseaux: R([1, false], [2, true], [3, false], [1, true]) }, 3, 1);

// --- Les canetons
const file = (nom, etat, p, cachette = 0) => pose(`canetons-${nom}`, 'canetons', { nb: 0, cherche: false, box: false, ...etat, t: secondes(p) }, neuf(cachette));
file('seul', { role: 'ALONE' }, 1, 1); file('mene', { role: 'LEAD', nb: 4, box: true }, 5); file('suit', { role: 'FOLLOW', nb: 3 }, 2.6, 1); file('miroir', { role: 'MIRROR', nb: 1, box: true }, 3); file('miroir-deux', { role: 'MIRROR', nb: 3 }, 9);
file('attend', { role: 'LEAD', nb: 2, cherche: true }, 7, 1); file('perdu', { role: 'FOLLOW', nb: 3, cherche: true }, 12);
fini();
