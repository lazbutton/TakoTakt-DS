// Les images que l'essai des moments attend (moments.c) : chacun à son début, au milieu et à la fin ; des noms longs ; la bouteille à
// plusieurs avancements, le yo-yo dans les deux sens. L'état de chacun est redit en C : les deux vont ensemble.
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { NOTES, secondes } from '../maquette/dessins/musique.js';
import { CUITS } from '../outils/cuire.mjs';

for (const { nom } of CUITS) await O.charger(nom); await O.charger('bouteille'); await O.charger('yoyo'); NOTES.PEU = [{ p: 0, n: 60, l: 4 }, { p: 9, n: 60, l: 1 }];
const E = { 'annonce-coffre': { nom: 'NIGHT BUS' }, 'annonce-carillon': { ton: 'F#', gamme: 'MINOR' }, 'annonce-balai': { quoi: 'BASS' }, 'annonce-etire': { mesures: 2, piste: 'BASS' }, 'annonce-copie': { quoi: 'BMAJ7' }, 'annonce-oups': { quoi: 'NO WI-FI' }, 'annonce-oeuf': { nom: 'UNTITLED' }, 'annonce-casque': { nom: 'CARILLON GRAVE', piste: 'PHONES' }, 'annonce-loupe': { nom: 'VOX LOOP 2' },
  'pieuvre-enregistre': { mesures: 4, piste: 0 }, 'pieuvre-attend': { morceau: 'SODIUM' }, 'pieuvre-chut': { piste: 'MELODY' }, 'pieuvre-tape': { bpm: 124 }, bocal: { quoi: 'KEPT', nom: 'CHORUS' }, 'carton-intro': { nom: 'INTRO' }, 'carton-verse': { nom: 'VERSE' }, 'carton-break': { nom: 'BRIDGE' }, 'carton-drop': { nom: 'CHORUS' }, 'carton-outro': { nom: 'OUTRO' } };
const une = (fichier, nom, etat, p) => planche(`moment-${fichier}`, (Q) => O.dessin(Q, nom, 4, 18, { ...etat, t: secondes(p) }));
for (const { nom, dure } of CUITS) for (const p of [0, dure >> 1, dure - 1]) une(`${nom}-${p}`, nom, E[nom], p);
// d'autres mots, et ce qui bouge entre-temps
une('etire-peu', 'annonce-etire', { mesures: 16, piste: 'PEU' }, 5); une('apprend-1', 'pieuvre-enregistre', { mesures: 1, piste: 0 }, 5); une('tape-98', 'pieuvre-tape', { bpm: 98 }, 1); une('garde-long', 'bocal', { quoi: 'CAPTURED', nom: '2 BARS' }, 3);
une('drop-4', 'carton-drop', { nom: 'DROP' }, 4); une('drop-6', 'carton-drop', { nom: 'BIG CHORUS'.slice(0, 9) }, 6); une('drop-9', 'carton-drop', { nom: 'A' }, 9); une('drop-13', 'carton-drop', { nom: 'WAVES II' }, 13); une('break-1', 'carton-break', { nom: 'MOONLIGHT' }, 1); une('intro-long', 'carton-intro', { nom: 'MOONLIGHT' }, 12); une('outro-long', 'carton-outro', { nom: 'LAST ONE' }, 15); une('verse-long', 'carton-verse', { nom: 'SECOND' }, 9);
for (const [fait, p] of [[0, 0], [7, 5], [30, 11], [62, 20], [85, 33], [99, 50], [100, 4]]) une(`bouteille-${fait}`, 'bouteille', { film: 0, fait, nom: 'NIGHT BUS' }, p);
for (const p of [0, 3, 6, 9]) { une(`defait-${p}`, 'yoyo', { sens: -1, quoi: 'SCENE' }, p); une(`refait-${p}`, 'yoyo', { sens: 1, quoi: 'STEP 5' }, p); }
fini();
