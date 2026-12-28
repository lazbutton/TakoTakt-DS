// Les images que l'essai de la pieuvre attend (poulpe.c) : ses humeurs, ses poses, la nageuse, les huit bras, la petite dans toutes ses
// poses ; petites et grandes. Ce que chacune contient est redit en C dans poulpe.c : les deux vont ensemble.
import { fini, planche, poser } from './planche.mjs';
import { bras, corps, huitBras, mini, nageuse, onde, pieuvre, place, regard, souple, tete, yeux } from '../maquette/dessins/poulpe.js';

const HUMEURS = ['ouverts', 'clos', 'rire', 'effort', 'etourdi', 'surpris', 'mefiant', 'amour', 'clin', 'lunettes', 'vide'];
planche('poulpe-humeurs', (E) => {
  poser(E, 4, 2, (T) => HUMEURS.slice(0, 10).forEach((h, i) => { const C = { x: 12.3 + (i % 5) * 25.4, y: 29.2 + Math.floor(i / 5) * 32, rot: i < 5 ? 0 : 0.03 * (i - 7) }; T.trait(tete(C), 15); regard(T, C, h, i % 3 === 1 ? { du: 1.5, dv: -1 } : {}); }));
  poser(E, 4, 128, (T) => { HUMEURS.forEach((h, i) => { const C = { x: 5 + i * 11.6, y: 11.4, r: 3.6 }, D = { x: 7 + i * 11.6, y: 27, r: 5 }; T.trait(tete(C), 15); regard(T, C, h); if (i < 10) { T.trait(tete(D), 11); regard(T, D, h, { n: 9, ecart: 5.2 }); } }); });
});
planche('poulpe-poses', (E) => {
  poser(E, 4, 2, (T) => {
    pieuvre(T, { x: 18, y: 30.5 }); pieuvre(T, { x: 58, y: 24, r: 8, rot: 0.03 }, { g: { main: [40, 6] }, d: { main: [76.5, 30], coude: 3 }, sol: 36, humeur: 'clin', du: 1 });
    T.trait([[82, 40], [127, 8]], 7); T.trait([[82, 6], [127, 38]], 7); pieuvre(T, { x: 104, y: 24, r: 9.4, ex: 1.12, ey: 0.9 }, { g: { pied: -2 }, d: { pied: 3, hanche: 6 }, humeur: 'rire', cache: true, n: 11 });
    pieuvre(T, { x: 20, y: 57, r: 4 }, { sol: 63 }); pieuvre(T, { x: 46, y: 56, r: 5.5 }, { g: { main: [30, 45], coude: -3 }, sol: 63, humeur: 'clos' });
  });
  poser(E, 4, 98, (T) => {
    const C = { x: 30, y: 44, r: 17, rot: -0.02 }; pieuvre(T, C, { d: { main: [70, 20], coude: 6 }, g: { sol: 60 }, sol: 60, humeur: 'ouverts', dv: 1 });
    const D = { x: 100, y: 58, r: 22 }; T.trait(tete(D), 15); yeux(T, D, { og: 1, od: 0, du: 1, l: 4 }); T.trait([place(D, -8, 20), place(D, 0, 10), place(D, 8, 20)], 7);
    // un bras qui ne part pas du cou y est ramené
    const F = { x: 66, y: 50, r: 9, rot: 0.04 }; T.trait(corps(F, onde([[63, 51], [58, 61], [52, 54]]), souple([[69.5, 51], [73, 60], [78, 50], [84, 52]])), 15); regard(T, F, 'ouverts');
  });
});
planche('poulpe-nage', (E) => {
  poser(E, 4, 2, (T) => { nageuse(T, { x: 24, y: 26 }, { elan: 1, phase: 0.3 }); T.trait([[50, 10], [100, 10]], 7); nageuse(T, { x: 66, y: 24, r: 8, rot: 0.2 }, { elan: 0, phase: 0.6, humeur: 'effort', cache: true }); nageuse(T, { x: 104, y: 22, r: 6, rot: -0.15 }, { elan: 0.5, phase: 1.1, long: 34, n: 11, humeur: 'clos', du: 1 }); nageuse(T, { x: 92, y: 50, r: 4 }, { phase: 0.1, long: 24, humeur: 'vide' }); });
  poser(E, 4, 118, (T) => { const C = { x: 64, y: 22, r: 7.5 }, M = [[3, 30], [20, 34], [38, 32], [55, 36], [72, 36], [90, 20], [107, 32], [124, 4]]; huitBras(C, M).forEach((P, i) => T.trait(P, 15 - (i % 4) * 2)); T.cacher(tete(C)); T.trait(tete(C), 15); regard(T, C, 'ouverts'); });
});
planche('poulpe-mini', (E) => {
  poser(E, 4, 2, (T) => {
    const L = [['debout', {}], ['marche', { temps: 0.5 }], ['marche', { temps: 1.5, du: 0.4 }], ['saute', { temps: 0.5 }], ['saute', { temps: 0.2 }], ['assise', { temps: 0.5, du: -0.4 }], ['assise', {}], ['dort', { temps: 0.5 }], ['dort', { temps: 1.5 }]];
    L.forEach(([pose, o], i) => { const x = 8 + i * 13.9; T.trait([[x - 6, 18], [x + 6, 18]], 5); mini(T, x, 17, { pose, ...o }); });
    [['pend', {}], ['pend', { c: -1, temps: 0.5, du: 0.3 }], ['pend', { temps: 1.5 }], ['monte', { dv: -0.3 }], ['monte', { c: -1, temps: 0.5, humeur: 'clos' }], ['monte', { temps: 1.5 }], ['guette', {}], ['guette', { r: 4.4, du: 0.4, cache: false }]].forEach(([pose, o], i) => { const x = 12 + i * 15.2, y = pose === 'monte' ? 38 : pose === 'guette' ? 36.4 : 22; if (pose === 'monte') T.trait([[x, 24], [x, 42]], 5); if (pose === 'guette') T.trait([[x - 7, 36.4], [x + 7, 36.4]], 5); mini(T, x, y, { pose, ...o }); });
    HUMEURS.forEach((humeur, i) => mini(T, 7 + i * 11.5, 61, { r: i % 2 ? 3 : 3.8, humeur, rot: i > 7 ? 0.03 : 0 }));
  });
  poser(E, 4, 128, (T) => { mini(T, 14, 30, { r: 8, pose: 'debout' }); mini(T, 42, 30, { r: 6, pose: 'marche', temps: 0.5, n: 9 }); mini(T, 66, 30, { r: 6.5, pose: 'dort', temps: 0.5 }); mini(T, 90, 24, { r: 5, pose: 'assise', temps: 0.5 }); mini(T, 104, 22, { r: 1.6 }); mini(T, 118, 24, { r: 2.4, pose: 'guette' }); });
});
fini();
