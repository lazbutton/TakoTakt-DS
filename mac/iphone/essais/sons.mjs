// Des sons à soi pour « iphone.sh --lab », posés dans le dossier de l'app comme depuis Fichiers : un par format que la page doit
// lire, une boucle de deux mesures à 120, et un son du Lab (celui des essais de l'import, fait par le code de la DS).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { aiff, FLAC, M4A, MP3, wav } from '../../app/essais/unitaires/futs-sons.ts';

const [dossier] = process.argv.slice(2);
const F = 44_100;
const son = (secondes, g) => Array.from({ length: Math.round(F * secondes) }, (_, i) => g(i / F));
const cloche = [son(0.8, (t) => 0.7 * Math.sin(2 * Math.PI * 440 * t) * Math.exp(-3 * t))];
const clics = son(4, (t) => 0.8 * Math.sin(2 * Math.PI * 900 * (t % 0.5)) * Math.exp(-(t % 0.5) * 50));
const poser = (nom, octets) => {
  mkdirSync(join(dossier, nom, '..'), { recursive: true });
  writeFileSync(join(dossier, nom), octets);
};
poser('Samples/Bell.wav', wav(cloche, F));
poser('Samples/Bell aiff.aif', aiff(cloche, { frequence: F }));
poser('Samples/Kit/Bip mp3.mp3', MP3);
poser('Samples/Kit/Bip m4a.m4a', M4A);
poser('Samples/Kit/Bip flac.flac', FLAC);
poser('Loops/Break 120.wav', wav([clics, clics.map((x) => -x)], F));
mkdirSync(join(dossier, 'takotakt', 'sons'), { recursive: true });
copyFileSync(new URL('../../contrats/vecteurs/import/essai.son', import.meta.url), join(dossier, 'takotakt', 'sons', 'essai.son'));
