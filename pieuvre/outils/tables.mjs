// Les tables du crayon : source/trait/tables.c. Tout ce qu'un dessin aurait demandé à la virgule flottante est ici, calculé
// d'avance ; la DS ne fait que lire.
//   node tables.mjs             les refait
//   node tables.mjs --verifier  échoue si le fichier n'est plus celui que l'outil écrit
import { ecrireOuVerifier } from './ecrire.mjs';

const lignes = (T, n = 20) => { let s = ''; for (let i = 0; i < T.length; i += n) s += `    ${T.slice(i, i + n).join(', ')},\n`; return s; };
const table = (sorte, nom, T, dit) => `// ${dit}\nconst ${sorte} ${nom}[${T.length}] = {\n${lignes(T)}};\n`;
const suite = (n, f) => Array.from({ length: n }, (_, i) => Math.round(f(i)));

const c = `// Fabriqué par outils/tables.mjs : ne pas modifier à la main.
#include "tables.h"

${table('int16_t', 'TABLE_SINUS', suite(258, (i) => 16384 * Math.sin((Math.min(i, 256) / 256) * Math.PI / 2)), 'Un quart de tour, 16384 pour 1 (une case de plus pour la lecture entre deux)')}
${table('uint8_t', 'T_CLARTE', suite(241, (i) => 248 * (i / 240) ** 0.82), 'La lumière d’un gris (en 1/16, de 0 à 240), en 1/8 de clarté : « lumiere » de toile-hd.js')}
${table('uint8_t', 'T_RACINE', suite(256, (i) => Math.min(255, 128 * Math.sqrt(i / 64))), 'Une distance (1/128 de pixel) d’après son carré (1/64 de pixel carré), jusqu’à deux pixels')}
${table('uint16_t', 'T_COSINUS', suite(65, (i) => 256 / Math.hypot(1, i / 64)), 'Le cosinus d’une pente de 0 à 1 (par 1/64), 256 pour 1')}
${table('uint16_t', 'T_SECANTE', suite(65, (i) => 256 * Math.hypot(1, i / 64)), 'Et son inverse')}
${table('uint32_t', 'T_INVERSE', Array.from({ length: 512 }, (_, i) => (i < 2 ? 0 : Math.ceil(2 ** 32 / i))), 'L’inverse d’une longueur (en 1/16 de pixel, jusqu’à trente-deux pixels), arrondi au-dessus, 2 puissance 32 pour 1')}
${table('uint16_t', 'T_DECROIT', suite(34, (i) => 65535 * 2 ** (-i / 32)), 'Deux puissance moins i/32, 65535 pour 1')}`;
ecrireOuVerifier(new URL('../source/trait/tables.c', import.meta.url).pathname, c);
