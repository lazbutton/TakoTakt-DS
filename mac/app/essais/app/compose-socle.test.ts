// Le socle de COMPOSE (S800) devant le vrai moteur : chaque pièce à sa place aux six tailles, LOOP et SONG, et ce qui bouge
// sans tout redessiner. Les pièces d'ici sont fausses, des boîtes et leur nom : elles jugent la place, pas le dessin. Les lois
// de la place, sans fenêtre : essais/unitaires/compose-place.test.ts. Les photos : mac/build/compose-photos/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { auMorceauDe, laDemoReprise, s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-${nom}`), join(PHOTOS, `socle-${nom}.png`));

afterEach(toutFermer);

const SIX = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1440]] as const; // prettier-ignore

/** Une fausse pièce par nom : chacune de ses boîtes, son contour et ce qu'elle est. Une ligne par bras là où il y en a. */
const FAUSSES = `(() => {
  const P = { poulpe: ['poulpe'], console: ['console'], carte: ['noms', 'carte'], accords: ['harmonie', 'accords'], ligne: ['ligne'], editeur: ['editeur'], son: ['son'], banque: ['banque'], mesures: ['mesures'] };
  const trait = (X, p, n) => X.E.vue({ z: 1, gras: 0.6 }).trait(p, n).finir();
  for (const [nom, parts] of Object.entries(P))
    ${ICI}.poserUnePiece(nom, { zones: (C) => parts.filter((k) => C[k] !== null).map((k) => ({ nom: 'boîte ' + k, ...C[k], dessiner(X, l, h) {
      trait(X, [[1, 1], [l - 1, 1], [l - 1, h - 1], [1, h - 1], [1, 1]], 6);
      if (k === 'console' || k === 'carte') for (let y = C.r; y < h - 1; y += C.r) trait(X, [[1, y], [l - 1, y]], 3);
      if (k === 'editeur') { const g = C.grille; trait(X, [[g.x - C.editeur.x, 4], [g.x - C.editeur.x, g.h], [g.x - C.editeur.x + g.l - 2, g.h]], 9); }
      const c = X.E.prendre(X.E.vue({ z: 1 })); c.fillStyle = '#aaa'; c.font = '9px sans-serif'; c.fillText(k.toUpperCase(), 6, 12);
      X.cible(0, 0, l, h, { nom: k, faire: () => undefined });
    } })) });
})()`;

/** La démo, quatre sections : de deux, une, une et deux mesures. */
function quatreSections(): Projet {
  let p = laDemoReprise();
  const mesures = [2, 1, 1, 2];
  for (const o of [
    auMorceauDe('morceau.nb_scenes', mesures.length),
    auMorceauDe('morceau.depart', 0),
    auMorceauDe('morceau.tempo', 180),
    ...mesures.map((m, k) => auMorceauDe('scene.cycle', m, k)),
  ])
    p = appliquer(p, o).projet;
  return p;
}
/** Dans la page : chaque position que dit le moteur, avec sa scène, et le premier moment du déroulé depuis qu'on l'a oublié.
 * Un pas se compte depuis le début du morceau, même quand on part du milieu. */
const RELEVER = `(window.dites = [], ${ICI}.magasin.entendre((m) => {
  if (m.type === 'position' && m.lecture === 1) window.dites.push({ pas: m.pas_morceau, scene: m.scene, section: ${ICI}.compose.section });
  if (m.type === 'deroule' && m.lecture === 1) window.deroule ??= m;
}), null)`;
const L = `${ICI}.lecture`;
const C = `${ICI}.compose`;
interface Dite {
  readonly pas: number;
  readonly scene: number;
  readonly section: number;
}
/** Chaque passage d'une scène à l'autre : le dernier pas entendu de l'une, le premier de l'autre. */
const passages = (dites: readonly Dite[]): { de: number; vers: number; fin: number; debut: number }[] =>
  dites.flatMap((d, i) => {
    const avant = dites[i - 1];
    return avant === undefined || avant.scene === d.scene || d.pas < avant.pas
      ? []
      : [{ de: avant.scene, vers: d.scene, fin: avant.pas, debut: d.pas }];
  });

describe('chaque pièce à sa place', () => {
  it('aux six tailles, les notes puis le son et la banque : rien ne se couvre, rien ne sort', async () => {
    const b = await ouvrirLeBureau('compose-place', TAILLES.portable, { lieu: 'compose' });
    await b.app.page(`(${FAUSSES}, null)`);
    for (const taille of SIX) {
      await b.aLaTaille(taille);
      for (const [vue, faire, attendues] of [
        ['notes', `${C}.etage = 'notes', ${C}.banque = false`, ['accords', 'editeur', 'ligne']],
        ['banque', `${C}.banque = true`, ['accords', 'banque', 'editeur', 'ligne']],
        ['son', `${C}.banque = false, ${C}.etage = 'son'`, ['son']],
      ] as const) {
        await b.app.page(`(${faire}, null)`);
        await b.image();
        const ou = `${taille.join(' × ')}, ${vue}`;
        const faux = await b.app.page<string[]>(`(() => {
          const z = ${ICI}.ecran.zones.filter((x) => x.dessus !== true), e = 1e-6, mal = [];
          const { L, H } = ${ICI}.ecran.place;
          z.forEach((p, i) => {
            if (p.x < -e || p.y < -e || p.x + p.l > L + e || p.y + p.h > H + e) mal.push(p.nom + ' sort');
            for (const q of z.slice(i + 1)) if (p.x + p.l > q.x + e && q.x + q.l > p.x + e && p.y + p.h > q.y + e && q.y + q.h > p.y + e) mal.push(p.nom + ' sur ' + q.nom);
          });
          return mal;
        })()`);
        expect(faux, ou).toEqual([]);
        expect(await b.hors(), ou).toEqual([]);
        const noms = new Set((await b.cibles()).map((q) => q.nom));
        for (const k of ['poulpe', 'console', 'noms', 'carte', 'harmonie', 'mesures', ...attendues]) expect(noms, ou).toContain(k); // prettier-ignore
        for (const k of ['accords', 'ligne', 'editeur', 'son', 'banque'])
          expect(noms.has(k), `${ou}, ${k}`).toBe((attendues as readonly string[]).includes(k));
        if (vue === 'notes' || taille[0] === 1180 || taille[0] === 1440) await photo(b, `${vue}-${taille[0]}`);
      }
    }
    // Échap rend les notes ; la barre et la bande du bas, elles, sont toujours là.
    await b.frapper('Escape');
    expect(await b.app.page(`${C}.etage`)).toBe('notes');
    expect((await b.cibles()).some((q) => q.nom === 'lecture')).toBe(true);
    expect(await b.app.page(`${ICI}.bureau.ecrit && ${ICI}.atelier.modifie === false`)).toBe(true);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('LOOP et SONG', () => {
  it('LOOP : la section tourne, une autre part à la barre, et elle tourne encore dans MIX', async () => {
    const b = await ouvrirLeBureau('compose-loop', TAILLES.portable, { lieu: 'compose', projet: quatreSections() });
    await b.app.page(RELEVER);
    // À l'arrêt, choisir dit d'où l'on partira ; « lire » part de son début.
    await b.app.page(`(${C}.choisir(1), null)`);
    await b.cliquer('lecture');
    await b.attendre('la section 1', `${L}.joue === 1`);
    expect((await b.app.page<Dite[]>('window.dites'))[0]).toMatchObject({ scene: 1 });
    // D'une mesure, elle se redit : trois tours plus loin, c'est encore elle.
    expect(await b.app.page('[window.deroule.scene, window.deroule.mesure, window.deroule.pas_scene < 4]')).toEqual([1, 0, true]); // prettier-ignore
    await b.attendre('trois tours', 'window.dites.at(-1).pas > window.dites[0].pas + 50');
    expect(new Set((await b.app.page<Dite[]>('window.dites')).map((d) => d.scene))).toEqual(new Set([1]));

    // Trois passages, demandés au milieu d'une mesure : chacun tombe sur la barre.
    const attentes: unknown[] = [];
    for (const vers of [2, 0, 3]) {
      await b.attendre(
        'le milieu d’une mesure',
        'window.dites.at(-1).pas % 16 > 5 && window.dites.at(-1).pas % 16 < 9',
      );
      await b.app.page(`(${C}.choisir(${vers}), null)`);
      // Montrée tout de suite, entendue à la barre.
      attentes.push(await b.app.page(`({ section: ${C}.section, attend: ${L}.attend, joue: ${L}.joue })`));
      await b.attendre(`la section ${vers}`, `${L}.joue === ${vers} && ${L}.attend === null`);
    }
    for (const [i, vers] of [2, 0, 3].entries()) {
      expect(attentes[i]).toMatchObject({ section: vers, attend: { section: vers } });
      const { temps } = (attentes[i] as { attend: { temps: number } }).attend;
      expect([1, 2, 3]).toContain(temps);
    }
    const vus = passages(await b.app.page<Dite[]>('window.dites'));
    expect(vus.map((p) => p.vers)).toEqual([2, 0, 3]);
    // Entre le dernier pas de l'une et le premier de l'autre, il y a une barre, et rien qu'elle.
    for (const p of vus) {
      expect(Math.floor(p.debut / 16)).toBe(Math.floor(p.fin / 16) + 1);
      expect(p.fin % 16).toBeGreaterThan(15);
      expect(p.debut % 16).toBeLessThan(1);
    }
    writeFileSync(join(BUILD, 'compose-passages.txt'), vus.map((p) => `${p.de} → ${p.vers} : ${p.fin.toFixed(2)} puis ${p.debut.toFixed(2)}\n`).join('')); // prettier-ignore

    // Revenir à celle qu'on entend : celle qui attendait n'attend plus.
    await b.attendre('le début d’une mesure', 'window.dites.at(-1).pas % 16 > 1 && window.dites.at(-1).pas % 16 < 6');
    await b.app.page(`(${C}.choisir(1), ${C}.choisir(3), null)`);
    const ici = await b.app.page<number>('window.dites.at(-1).pas');
    await b.attendre('deux mesures', `window.dites.at(-1).pas > ${ici + 32}`);
    expect(await b.app.page(`[${L}.joue, ${L}.attend, ${C}.section]`)).toEqual([3, null, 3]);

    // Dans MIX, deux mesures et plus : toujours elle. Arrêtée et relue de là, elle repart de son début.
    await b.cliquer('MIX');
    const la = await b.app.page<number>('window.dites.at(-1).pas');
    await b.attendre('trois mesures de MIX', `window.dites.at(-1).pas > ${la + 48}`);
    expect(await b.app.page(`${L}.joue`)).toBe(3);
    await b.cliquer('lecture');
    await b.attendre('l’arrêt', `${L}.joue === null`);
    await b.app.page('(window.dites = [], window.deroule = undefined, null)');
    await b.cliquer('lecture');
    await b.attendre('la reprise', 'window.dites.length > 2');
    expect(await b.app.page('[window.deroule.scene, window.deroule.mesure, window.deroule.pas_scene < 4]')).toEqual([3, 0, true]); // prettier-ignore
    expect(await b.app.page(`${ICI}.atelier.modifie`)).toBe(false);
    expect(await b.plaintes()).toEqual([]);
  });

  it('SONG : le morceau d’un bout à l’autre, et la page le suit ; LIVE lit comme avant', async () => {
    const b = await ouvrirLeBureau('compose-song', TAILLES.portable, { lieu: 'compose', projet: quatreSections() });
    await b.app.page(RELEVER);
    await b.app.page(`(${L}.mode = 'song', null)`);
    await b.frapper(' ');
    // Une section et demie plus loin, LOOP : celle qu'on entend se met à tourner ; SONG de nouveau : elle passe à la suite.
    await b.attendre('la section 1', `${L}.joue === 1`);
    await b.app.page(`(${L}.mode = 'loop', null)`);
    const ici = await b.app.page<number>('window.dites.at(-1).pas');
    await b.attendre('deux tours', `window.dites.at(-1).pas > ${ici + 36}`);
    expect(await b.app.page(`${L}.joue`)).toBe(1);
    await b.app.page(`(${L}.mode = 'song', null)`);
    await b.attendre('la dernière section', `${L}.joue === 3`);
    await b.attendre('où l’on en est', `${L}.avance > 0.4 && ${L}.avance < 0.9`);
    const dites = await b.app.page<Dite[]>('window.dites');
    expect(passages(dites).map((p) => [p.de, p.vers])).toEqual([[0, 1], [1, 2], [2, 3]]); // prettier-ignore
    expect(await b.app.page(`${C}.section`)).toBe(3);
    // Regarder ailleurs ne change pas ce qu'on entend.
    await b.app.page(`(${C}.choisir(0), null)`);
    expect(await b.app.page(`[${L}.attend, ${C}.section]`)).toEqual([null, 0]);
    await b.attendre('la fin du morceau', `${L}.joue === null`);
    // À l'arrêt, LIVE repart d'où s'arrête COMPOSE, et le morceau y suit son cours même si COMPOSE est à LOOP.
    await b.app.page(`(${L}.mode = 'loop', ${C}.choisir(1), null)`);
    await b.image();
    await b.cliquer('LIVE');
    await b.app.page('(window.dites = [], null)');
    await b.cliquer('lecture');
    await b.attendre('la suite', `window.dites.some((d) => d.scene === 2)`);
    expect(await b.app.page('window.dites[0].scene')).toBe(1);
    expect(await b.app.page(`${ICI}.atelier.modifie`)).toBe(false);
    expect(await b.valeur(auMorceau('morceau.nb_scenes'))).toBe(4);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('bouger sans tout redessiner', () => {
  /** Deux fausses pièces : une corde qui lit son âge, une grille lourde ; et sur la seconde toile, une tête de lecture. */
  const VIVANTES = `(() => {
    const E = ${ICI};
    const trait = (X, p, n) => X.E.vue({ z: 1, gras: 0.6 }).trait(p, n).finir();
    E.poserUnePiece('console', { zones: (C) => [{ nom: 'corde', ...C.console, dessiner(X, l, h) {
      const a = X.age('essai', 0.5); window.ages = [...(window.ages ?? []), a];
      trait(X, [[0, h / 2], [l / 2, h / 2 + (a === null ? 0 : 6 * Math.sin(a * 52))], [l, h / 2]], 12);
    } }] });
    // Elle se lance elle-même en dessinant, avant ou après avoir demandé son âge.
    E.poserUnePiece('poulpe', { zones: (C) => [{ nom: 'nee', ...C.poulpe, dessiner(X) {
      const quand = window.naitre; window.naitre = null;
      if (quand === 'avant') E.mouvements.lancer('nee', 0.3);
      const a = X.age('nee', 0.3);
      if (quand === 'apres') E.mouvements.lancer('nee', 0.3);
      window.nees = [...(window.nees ?? []), a];
      X.age('reveil', 0.01);
    } }] });
    E.poserUnePiece('editeur', { zones: (C) => [
      { nom: 'grille', ...C.editeur, dessiner(X, l, h) { for (let x = 0; x < l; x += 20) trait(X, [[x, 0], [x, h]], 5); X.cible(0, 0, l, h, { nom: 'dessous', faire: () => (window.clic = 'dessous') }); } },
      { nom: 'tete', ...C.grille, dessus: true, dessiner(X, l, h) { if (!X.joue) return; const x = ((X.pas % 16) / 16) * l; trait(X, [[x, 0], [x, h]], 15); } },
    ] });
  })()`;
  const RELEVE = `Object.fromEntries(Object.entries(${ICI}.ecran.releve).map(([k, v]) => [k, v[0]]))`;

  it('une corde qui vibre ne refait qu’elle ; une tête de lecture ne refait pas la grille', async () => {
    const b = await ouvrirLeBureau('compose-vivre', TAILLES.portable, { lieu: 'compose' });
    await b.app.page(`(${VIVANTES}, null)`);
    await b.image();
    // (Les accords de la section s'écrivent l'un après l'autre en arrivant : une seconde et demie au plus.)
    await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
    const r0 = await b.app.page<Record<string, number>>(RELEVE);
    await b.app.page(`(${ICI}.mouvements.lancer('essai', 0.5), null)`);
    await b.app.page('new Promise((ok) => setTimeout(ok, 900))');
    const r1 = await b.app.page<Record<string, number>>(RELEVE);
    const refaites = Object.keys(r1).filter((k) => r1[k] !== r0[k]);
    expect(refaites).toEqual(['corde']);
    expect((r1['corde'] ?? 0) - (r0['corde'] ?? 0)).toBeGreaterThan(8);
    // Elle finit sur sa forme au repos, et plus rien ne tourne.
    const ages = await b.app.page<(number | null)[]>('window.ages');
    expect(ages.at(-1)).toBeNull();
    const dAvant = ages.filter((a): a is number => a !== null);
    expect(Math.max(...dAvant)).toBeLessThan(0.5);
    expect([...dAvant].sort((x, y) => x - y)).toEqual(dAvant);
    const images = await b.app.page<number>(`${ICI}.ecran.images`);
    await b.app.page('new Promise((ok) => setTimeout(ok, 400))');
    expect(await b.app.page(`${ICI}.ecran.images`)).toBe(images);

    // Lancé pendant le dessin qui en lit l'âge, il va jusqu'au bout aussi.
    for (const quand of ['avant', 'apres']) {
      await b.app.page(
        `(window.nees = [], window.naitre = ${s(quand)}, ${ICI}.mouvements.lancer('reveil', 0.01), null)`,
      );
      await b.app.page('new Promise((ok) => setTimeout(ok, 600))');
      const nees = await b.app.page<(number | null)[]>('window.nees');
      expect(nees.filter((a) => a !== null).length, quand).toBeGreaterThan(5);
      expect(nees.at(-1), quand).toBeNull();
    }

    // En lecture : la tête à chaque image, la grille pas une fois.
    await b.cliquer('lecture');
    await b.attendre('la lecture', `${ICI}.battement.direct.pas > 3`);
    const r2 = await b.app.page<Record<string, number>>(RELEVE);
    await b.app.page('new Promise((ok) => setTimeout(ok, 1000))');
    const r3 = await b.app.page<Record<string, number>>(RELEVE);
    expect((r3['tete'] ?? 0) - (r2['tete'] ?? 0)).toBeGreaterThan(15);
    expect((r3['grille'] ?? 0) - (r2['grille'] ?? 0)).toBe(0);
    await photo(b, 'vivre');

    // Ce que cela coûte à 2560 × 1440, deux pixels par point, le panneau du son et la bande du bas compris.
    await b.aLaTaille(TAILLES.grande, 2);
    const cout = await b.app.page<Record<string, number>>(`(() => {
      const e = ${ICI}.ecran, mesurer = ${MESURER}(e);
      const dit = { 'en lecture': mesurer(() => {}), tout: mesurer(() => { e.rangees = e.rangeesDevant = ''; }) };
      dit['la tête, peinte'] = (() => { const c = document.querySelector('canvas.dessus').getContext('2d'); let t = 0; for (let i = 0; i < 20; i++) { const de = performance.now(); e.image(); c.getImageData(0, 0, 1, 1); t += performance.now() - de; } return +(t / 20).toFixed(2); })();
      return dit;
    })()`);
    writeFileSync(
      join(BUILD, 'compose-image.txt'),
      `${JSON.stringify(cout)} ms, à 2560 × 1440, deux pixels par point\n`,
    );
    expect(cout['en lecture']).toBeLessThan(4);
    expect(await b.plaintes()).toEqual([]);
  });

  it('à l’arrêt, personne n’y touchant, aucune vraie pièce ne se refait', async () => {
    const b = await ouvrirLeBureau('compose-repos', TAILLES.portable, { lieu: 'compose' });
    for (const [vue, faire] of [
      ['notes', `${C}.etage = 'notes'`],
      ['son', `${C}.etage = 'son'`],
      ['banque', `${C}.etage = 'notes', ${C}.banque = true`],
    ] as const) {
      await b.app.page(`(${faire}, null)`);
      // Le temps que finisse ce qu'ouvrir a lancé (la pieuvre regarde deux secondes et demie).
      await b.app.page('new Promise((ok) => setTimeout(ok, 3500))');
      const r0 = await b.app.page<Record<string, number>>(RELEVE);
      await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
      const r1 = await b.app.page<Record<string, number>>(RELEVE);
      const refaites = Object.keys(r1).filter((k) => r1[k] !== r0[k]);
      expect(
        refaites.map((k) => `${k} : ${(r1[k] ?? 0) - (r0[k] ?? 0)} fois`),
        vue,
      ).toEqual([]);
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('ce qui est dessus laisse voir dessous, prend le clic et le clavier, et s’en va sans rien refaire', async () => {
    const b = await ouvrirLeBureau('compose-dessus', TAILLES.portable, { lieu: 'compose' });
    await b.app.page(`(${VIVANTES}, null)`);
    await b.image();
    await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
    // Une bulle, et une autre qui la recouvre à moitié : la première se refait, la seconde reste devant.
    await b.app.page(`(() => {
      const E = ${ICI}, pave = (X, l, h, n) => { const T = X.E.vue({ z: 1 }); T.carre(l / 2 - 0.5, h / 2 - 0.5, l, n, h); T.finir(); };
      const ou = E.ecran.zones.find((z) => z.nom === 'grille');
      window.bulle = { x: ou.x + 60, y: ou.y + 40 };
      E.poserUnDessus('a', { zones: () => [{ nom: 'bulle a', ...window.bulle, l: 60, h: 40, dessiner(X, l, h) { X.age('bulle', 0.3); pave(X, l, h, 4); X.cible(0, 0, l, h, { nom: 'bulle a', nue: true, faire: () => (window.clic = 'bulle a') }); } }],
        touche: (e) => e.key === 'Escape' && (window.echap = true) });
      E.poserUnDessus('b', { zones: () => [{ nom: 'bulle b', x: window.bulle.x + 30, y: window.bulle.y + 20, l: 60, h: 40, dessiner(X, l, h) { pave(X, l, h, 12); } }] });
    })()`);
    await b.image();
    await b.image();
    const r0 = await b.app.page<Record<string, number>>(RELEVE);
    await b.app.page(`(${ICI}.mouvements.lancer('bulle', 0.3), null)`);
    await b.app.page('new Promise((ok) => setTimeout(ok, 600))');
    const r1 = await b.app.page<Record<string, number>>(RELEVE);
    // Devant, ce que touche la bulle se refait avec elle, de proche en proche (la tête, et ce qu'y posent les vraies pièces).
    // Dessous, rien ; ni devant, ce qu'aucune d'elles ne touche.
    const refaites = Object.keys(r1).filter((k) => r1[k] !== r0[k]);
    const devant = await b.app.page<{ tout: string[]; deProche: string[] }>(`(() => {
      const tout = ${ICI}.ecran.zones.filter((z) => z.dessus === true), de = new Set(tout.filter((z) => z.nom === 'bulle a'));
      // « air » : à gauche, en haut, à droite, en bas.
      const bord = (z) => { const [g, h, d, b] = z.air ?? [0, 0, 0, 0]; return [z.x - g, z.y - h, z.x + z.l + d, z.y + z.h + b]; };
      const touche = (p, q) => { const [a, b, c, d] = bord(p), [e, f, g, h] = bord(q); return a <= g && e <= c && b <= h && f <= d; };
      for (const p of de) for (const q of tout) if (touche(p, q)) de.add(q);
      return { tout: tout.map((z) => z.nom), deProche: [...de].map((z) => z.nom) };
    })()`);
    writeFileSync(join(BUILD, 'compose-dessus.txt'), `refaites : ${refaites.join(', ')}\ndevant : ${devant.tout.join(', ')}\n`); // prettier-ignore
    expect(refaites.filter((k) => !devant.tout.includes(k))).toEqual([]);
    expect(refaites.filter((k) => !devant.deProche.includes(k))).toEqual([]);
    for (const k of ['bulle a', 'bulle b', 'tete']) expect(refaites).toContain(k);
    // Les pixels de la seconde toile : rien à côté, l'une, l'autre devant.
    const pixels = await b.app.page<number[][]>(`(() => {
      const c = document.querySelector('canvas.dessus'), x = c.getContext('2d'), { s } = ${ICI}.ecran.place, k = s * devicePixelRatio;
      return [[-10, 10], [10, 10], [45, 30], [80, 50]].map(([u, v]) => [...x.getImageData(Math.round((window.bulle.x + u) * k), Math.round((window.bulle.y + v) * k), 1, 1).data]);
    })()`);
    expect(pixels[0]?.[3]).toBe(0);
    expect(pixels[1]?.[3]).toBe(255);
    expect(pixels[2]).toEqual(pixels[3]);
    expect(pixels[2]?.[0]).toBeGreaterThan(pixels[1]?.[0] ?? 255);
    await b.cliquer('bulle a', { ou: [0.2, 0.2] });
    expect(await b.app.page('window.clic')).toBe('bulle a');
    await b.frapper('Escape');
    expect(await b.app.page('window.echap')).toBe(true);
    expect(await b.plaintes()).toEqual([]);
  });
});
