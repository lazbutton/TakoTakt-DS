// Ce que la carte montre sans le Mac, gravé dans son logiciel : node outils/graver.mjs. Ses dessins viennent du Pupitre tels
// quels (../../ecrans-trait) ; chaque film ne garde que les lignes qui changent. Et ses lettres, pour écrire un nom ou un nombre.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { Toile, L, TOUR } from '../../../ecrans-trait/toile.js';
import { fin, largeurFin, largeurPetit, petit } from '../../../ecrans-trait/lettres.js';
import { secondes } from '../../../ecrans-trait/musique.js';
import { change, suites } from './suites.mjs';
const ICI = import.meta.dirname;
// la marge du prototype (MARGE, dans ecran.h) : les films se dessinent sur la toile rentrée de la maquette, dont les dessins sont ceux de
// sortie/ (node construire.mjs d'abord) ; à 0, sur la toile d'origine
const MARGE = +/#define MARGE (\d+)/.exec(readFileSync(`${ICI}/../pupitre/src/coeur/ecran.h`, 'utf8'))[1], V1 = `${ICI}/../..`, boite = MARGE ? vm.runInNewContext(`${readFileSync(`${V1}/sortie/ecrans.js`, 'utf8')}\n${readFileSync(`${V1}/page/marge.js`, 'utf8')}\n({ M, ToileRentree })`, { performance }) : null;
const dessin = (n) => (boite ? boite.M[n] : import(`../../../ecrans-trait/${n}.js`)), toileDeFilm = () => { if (!boite) return new Toile(); const T = new boite.ToileRentree(); T.marge = MARGE; return T.effacer(); };

// --- Les films : le dessin, son état, sa durée en doubles croches, ses images par seconde ; `muet` : sans ses mots, la carte écrit les siens
const FILMS = [
  ['ALLUMAGE', 'pieuvre', {}, 15.9, 25, { fini: true }], ['FICELLE', 'ficelle', { lien: 0 }, 32, 12.5], ['FICELLE_MAC', 'ficelle', { lien: 1 }, 0, 12.5], ['FICELLE_APP', 'ficelle', { lien: 2 }, 4, 25],
  ['PONT', 'pont', { jouent: [0, 0, 0, 0, 0], energie: 0.25 }, 32, 12.5, { h: 45 }], ['PONT_PASSE', 'pont', { jouent: [0, 0, 1, 0, 1], energie: 0.3 }, 32, 15, { h: 45 }],
  ['PIGEON', 'pigeon', { nom: '' }, 40, 15], ['TOC', 'veille-toc', { ou: 0.4 }, 20, 12.5], ['APPREND', 'pieuvre-apprend', { cible: '' }, 16, 12.5, { muet: true }],
  ['BRAVO', 'annonce-bravo', { quoi: '' }, 16, 12.5, { muet: true }], ['REVERBERE', 'reverbere', { v: [80, 40, 20, 0] }, 32, 12.5, { muet: true, h: 42 }], ['VEILLE', 'veille', {}, 93 + 1 / 3, 8],
];
const octets = [], films = [], images = [];
for (const [nom, f, etat, duree, cadence, o = {}] of FILMS) {
  const { FICHE: F, dessiner } = await dessin(f), n = Math.max(1, Math.round(secondes(duree) * cadence)), debut = images.length; let avant = null, clair = 0;
  for (let i = 0; i < n; i++) {
    const T = toileDeFilm(); T.sansTexte = !!o.muet; dessiner(T, { ...F.repos, actif: -1, ...etat }, duree ? (i / n) * secondes(duree) : (F.repos.t ?? 0)); const g = T.gris(); if (o.h) g.fill(0, (boite ? Math.round(T.y(o.h)) : o.h) * L);
    const [y, h] = avant ? change(g, avant) : [0, 64]; images.push(octets.length); octets.push(y, h, ...suites(g, y * L, (y + h) * L)); avant = g; clair = Math.max(clair, g.reduce((s, v) => s + v, 0) / 15 / 8192);
  }
  films.push({ nom, debut, n, ms: Math.round(1000 / cadence), fini: !!o.fini, f, clair });
}
images.push(octets.length);

// --- Les ronds du banc d'essai : 24 angles, vides puis pleins, de 24 points de côté
const COTE = 24, ANGLES = 24, ronds = [], rOctets = [];
for (const plein of [0, 1]) for (let a = 0; a < ANGLES; a++) {
  const T = new Toile(), c = 11.5, u = (a / ANGLES) * TOUR; T.rond(c, c, 10, 15);
  if (plein) for (let y = 4; y < 20; y++) { const w = Math.sqrt(Math.max(0, 56 - (y - c) ** 2)); if (w > 1) T.trait([[c - w, y], [c + w, y]], 9); }
  T.trait([[c + Math.sin(u) * 3, c - Math.cos(u) * 3], [c + Math.sin(u) * 9, c - Math.cos(u) * 9]], 15, { e: plein ? 2.2 : 1.6 });
  const g = T.gris(), s = []; for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) s.push(g[y * L + x]); ronds.push(rOctets.length); rOctets.push(...suites(s));
}

// --- Les lettres : quatre polices ; chaque signe, sa largeur, puis ses gris, deux par octet, avec un point de marge tout autour
const SIGNES = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.,%+-/?!'<>()#&", polices = [], lettres = [], ou = [], larges = [];
for (const r of [0, 2, 3, 4]) {
  const haut = r ? 4 * r + 1 : 5; polices.push({ haut, ecart: r ? (r <= 2 ? 2 : 3) : 1 });
  for (const c of SIGNES) {
    const T = new Toile(), l = c === ' ' ? (r ? r + 1 : 2) : r ? largeurFin(c, r) : largeurPetit(c); if (c !== ' ') r ? fin(T, 4, 4, c, r, 15) : petit(T, 4, 4, c, 15);
    const g = T.gris(), s = []; for (let y = 3; y < 5 + haut; y++) for (let x = 3; x < 5 + l; x++) s.push(g[y * L + x]); if (s.length % 2) s.push(0);
    larges.push(l); ou.push(lettres.length); for (let i = 0; i < s.length; i += 2) lettres.push(s[i] * 16 + s[i + 1]);
  }
}
const table = (t, nom, v, p = 24) => { const R = []; for (let i = 0; i < v.length; i += p) R.push('    ' + v.slice(i, i + p).join(',')); return `const ${t} ${nom}[${v.length}] = {\n${R.join(',\n')}\n};\n`; };
writeFileSync(`${ICI}/../pupitre/src/coeur/films.h`, `// Fabriqué par outils/graver.mjs, ne pas modifier à la main.
#ifndef FILMS_H
#define FILMS_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { ${films.map((f) => `FILM_${f.nom}`).join(', ')}, NB_FILMS };
typedef struct { uint16_t debut, nb, ms; uint8_t fini; } film_t;    // sa première image, combien, la durée de chacune ; fini : il s'arrête sur la dernière
extern const film_t FILMS[NB_FILMS];
extern const uint32_t FILMS_OU[${images.length}];
extern const uint8_t FILMS_OCTETS[${octets.length}];     // par image : la première ligne qui change, combien, puis les suites

#define ROND_COTE ${COTE}
#define ROND_ANGLES ${ANGLES}
extern const uint16_t RONDS_OU[${ronds.length}];
extern const uint8_t RONDS_OCTETS[${rOctets.length}];

enum { PETIT, FIN2, FIN3, FIN4, NB_POLICES };
#define NB_SIGNES ${SIGNES.length}
extern const char SIGNES[NB_SIGNES + 1];
typedef struct { uint8_t haut, ecart; } police_t;
extern const police_t POLICES[NB_POLICES];
extern const uint8_t LETTRES_LARGE[${larges.length}];
extern const uint16_t LETTRES_OU[${ou.length}];
extern const uint8_t LETTRES[${lettres.length}];

#ifdef __cplusplus
}
#endif
#endif
`);
writeFileSync(`${ICI}/../pupitre/src/coeur/films.c`, `// Fabriqué par outils/graver.mjs, ne pas modifier à la main.
#include "films.h"

const film_t FILMS[NB_FILMS] = {
${films.map((f) => `    { ${f.debut}, ${f.n}, ${f.ms}, ${f.fini ? 1 : 0} },    // ${f.nom} : ${f.f}`).join('\n')}
};
${table('uint32_t', 'FILMS_OU', images)}${table('uint8_t', 'FILMS_OCTETS', octets, 40)}${table('uint16_t', 'RONDS_OU', ronds)}${table('uint8_t', 'RONDS_OCTETS', rOctets, 40)}
const char SIGNES[NB_SIGNES + 1] = "${SIGNES}";
const police_t POLICES[NB_POLICES] = { ${polices.map((p) => `{ ${p.haut}, ${p.ecart} }`).join(', ')} };
${table('uint8_t', 'LETTRES_LARGE', larges)}${table('uint16_t', 'LETTRES_OU', ou)}${table('uint8_t', 'LETTRES', lettres, 40)}`);
for (const f of films) console.log(f.nom.padEnd(12), String(f.n).padStart(3), 'images', ((images[f.debut + f.n] - images[f.debut]) / 1024).toFixed(1).padStart(6), 'Ko', (f.clair * 100).toFixed(1).padStart(5), '% de lumière');
console.log(`films ${(octets.length / 1024).toFixed(0)} Ko, ronds ${(rOctets.length / 1024).toFixed(1)} Ko, lettres ${(lettres.length / 1024).toFixed(1)} Ko`);
if (octets.some((v) => v > 127) || rOctets.some((v) => v > 127)) throw new Error('un octet de plus de 7 bits');
