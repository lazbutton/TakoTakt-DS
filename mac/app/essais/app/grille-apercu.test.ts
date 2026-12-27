// Les écrans de la DS dans la feuille Importer (S89), dans l'app entière, avec le vrai moteur et le vrai
// atelier-apercu : les deux écrans du projet regardé sont à l'écran à leur taille exacte, pixel pour pixel ceux de
// l'image que rend le programme ; ils changent avec le projet, jamais ceux de l'un sous le nom d'un autre ; leur
// emplacement tient pendant le calcul ; un aperçu qui manque se dit et n'empêche pas la reprise ; un fichier abîmé
// n'en a pas. Puis la plus petite fenêtre, et le clavier de la feuille.
//
// Le programme de l'aperçu est le vrai, derrière un script qui ne fait que deux choses de plus, pour l'essai : il
// attend tant qu'un fichier est là (voir l'emplacement pendant le calcul, sans horloge), et il refuse le projet nommé
// « Sans image » (un aperçu qui manque pour un projet qui se lit).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { APERCU } from '../../src/interface/textes/importer-apercu';
import { MOTEUR } from './lancer';
import { BUILD, FICHIER_DEMO, partir, s, toutFermer } from './parcours';

const DEMO = readFileSync(FICHIER_DEMO);
const PROGRAMMES = join(BUILD, `apercu-programmes-${process.pid}`);
const ATTENDS = join(PROGRAMMES, 'attends');
const VRAI_APERCU = join(dirname(MOTEUR), 'atelier-apercu');
/** L'image du programme : deux écrans de 256 × 192 au double, l'un sur l'autre, douze lignes entre eux. */
const [LARGEUR, HAUTEUR, ENTRE] = [256, 192, 12];

/** La démo sous un autre nom (les places : projet_t, source/coeur/projet.h). */
function nommee(nom: string): Buffer {
  const o = Buffer.from(DEMO);
  o.fill(0, 8, 32);
  o.write(nom, 8, 'utf8');
  return o;
}
/** Un autre morceau : 97 à la noire, 64 pas, le deuxième allumé. Ses écrans ne sont pas ceux de la démo. */
function mareeBasse(): Buffer {
  const o = nommee('Marée basse');
  o.writeUInt16LE(97, 32);
  const PISTES = 48 + 16 * 6;
  o[PISTES + 5] = 1;
  o[PISTES + 64 * 5] = 64;
  return o;
}
// Du plus récent au plus ancien : l'ordre de la liste.
const CARTE: readonly (readonly [string, string, Buffer | string])[] = [
  ['Démo', 'demo.sds', DEMO],
  ['Marée basse', 'maree_basse.sds', mareeBasse()],
  ['Sans image', 'sans_image.sds', nommee('Sans image')],
  ['casse', 'casse.sds', 'rien de bon'],
];

/** Ce que le vrai programme rend de ces octets : l'image que l'app doit montrer, et ses pixels. */
function rendu(nom: string, sds: Buffer): { src: string; image: PNG } {
  const [projet, png] = [join(PROGRAMMES, `${nom}.sds`), join(PROGRAMMES, `${nom}.png`)];
  writeFileSync(projet, sds);
  execFileSync(VRAI_APERCU, [projet, png]);
  const octets = readFileSync(png);
  return { src: `data:image/png;base64,${octets.toString('base64')}`, image: PNG.sync.read(octets) };
}

beforeAll(() => {
  rmSync(PROGRAMMES, { recursive: true, force: true });
  mkdirSync(PROGRAMMES, { recursive: true });
  // Le moteur tel quel : l'app cherche atelier-apercu à côté de lui.
  writeFileSync(join(PROGRAMMES, 'atelier-moteur'), `#!/bin/sh\nexec "${MOTEUR}" "$@"\n`, { mode: 0o755 });
  writeFileSync(
    join(PROGRAMMES, 'atelier-apercu'),
    `#!/bin/sh
while [ -e "${ATTENDS}" ]; do sleep 0.05; done
if grep -aq "Sans image" "$1"; then echo "refusé pour l'essai" >&2; exit 3; fi
exec "${VRAI_APERCU}" "$@"
`,
    { mode: 0o755 },
  );
});
afterEach(async () => {
  rmSync(ATTENDS, { force: true });
  await toutFermer();
});
afterAll(() => rmSync(PROGRAMMES, { recursive: true, force: true }));

const F = '[data-feuille="importer"]';
const GROUPE = `document.querySelector(${s(`${F} [role=group][aria-label="${APERCU.titre}"]`)})`;
const IMAGES = `[...document.querySelectorAll(${s(`${F} .ecran img`)})]`;
/** Le nom du projet regardé, dans la carte de droite. */
const NOM = `document.querySelector(${s(`${F} .tete .nom`)})?.textContent ?? null`;

interface Rect {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}
interface Place {
  etat: string | null;
  /** L'intérieur de chaque cadre : là où se voit un écran. */
  ecrans: Rect[];
  groupe: Rect;
  /** La carte du projet, la fin de ses sons, son pied et « Reprendre ». */
  carte: Rect;
  sons: Rect;
  pied: Rect;
  reprendre: Rect;
  /** Ce qui dépasse de la carte et qu'il faudrait faire défiler. */
  cache: number;
  fenetre: { largeur: number; hauteur: number; deborde: number };
  texte: string;
  images: number;
}
/** Où tout se pose, mesuré dans la page. */
const PLACE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, largeur: b.width, hauteur: b.height }; };
  const g = ${GROUPE};
  const carte = g.closest('section');
  return {
    etat: g.dataset.etat ?? null,
    ecrans: [...g.querySelectorAll('.ecran')].map((e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x + e.clientLeft, y: b.y + e.clientTop, largeur: e.clientWidth, hauteur: e.clientHeight };
    }),
    groupe: r(g),
    carte: r(carte),
    sons: r(carte.querySelector('ul')),
    pied: r(carte.querySelector('footer')),
    reprendre: r(window.bouton(${s(REPRENDRE.reprendre)})),
    cache: carte.scrollHeight - carte.clientHeight,
    fenetre: { largeur: innerWidth, hauteur: innerHeight, deborde: document.documentElement.scrollWidth - innerWidth },
    texte: g.innerText,
    images: g.querySelectorAll('img').length,
  };
})()`;

/**
 * Les pixels d'une capture là où se voit un écran, contre ceux de l'image du programme, réduite d'autant : un pixel
 * de l'écran pour « pas » de l'image. Hors des quatre coins, que le cadre arrondit. Rend le nombre de pixels qui
 * s'écartent de plus de « marge » sur une composante.
 */
function ecarts(capture: string, ou: Rect, image: PNG, bas: boolean, marge = 0): number {
  const vu = PNG.sync.read(readFileSync(capture));
  expect([ou.x % 1, ou.y % 1], 'un écran posé sur des pixels entiers').toEqual([0, 0]);
  const pas = image.width / ou.largeur;
  const depuis = bas ? HAUTEUR * 2 + ENTRE : 0;
  // Le coin intérieur du cadre : un rayon de 8, à toutes les tailles.
  const COIN = 8;
  let differents = 0;
  for (let y = 0; y < ou.hauteur; y++) {
    for (let x = 0; x < ou.largeur; x++) {
      if ((x < COIN || x >= ou.largeur - COIN) && (y < COIN || y >= ou.hauteur - COIN)) continue;
      // La moyenne du carré de l'image que couvre ce pixel de l'écran.
      const attendu = [0, 0, 0];
      for (let j = 0; j < pas; j++) {
        for (let i = 0; i < pas; i++) {
          const p = ((depuis + y * pas + j) * image.width + x * pas + i) * 4;
          for (let c = 0; c < 3; c++) attendu[c] = (attendu[c] ?? 0) + (image.data[p + c] ?? 0) / (pas * pas);
        }
      }
      const q = ((ou.y + y) * vu.width + ou.x + x) * 4;
      if (attendu.some((a, c) => Math.abs(a - (vu.data[q + c] ?? 0)) > marge)) differents++;
    }
  }
  return differents;
}

describe('les écrans de la DS dans la feuille Importer', () => {
  it('ceux du projet regardé, à leur taille, pixel pour pixel ; puis la plus petite fenêtre et le clavier', async () => {
    const rendus = new Map(CARTE.slice(0, 2).map(([nom, , sds]) => [nom, rendu(nom, sds as Buffer)] as const));
    const [demo, maree] = [rendus.get('Démo'), rendus.get('Marée basse')];
    if (demo === undefined || maree === undefined) throw new Error('pas de rendu');
    expect([demo.image.width, demo.image.height]).toEqual([LARGEUR * 2, HAUTEUR * 4 + ENTRE]);
    expect(maree.src).not.toBe(demo.src);

    // La carte est vide au lancement : ses projets s'y posent datés, un jour chacun, avant que la feuille ne la lise.
    const p = await partir('grille-apercu', {
      carte: {},
      env: { ATELIER_MOTEUR: join(PROGRAMMES, 'atelier-moteur') },
    });
    CARTE.forEach(([, fichier, contenu], i) => {
      writeFileSync(join(p.carte, fichier), contenu);
      const jour = new Date(Date.now() - i * 86_400_000);
      utimesSync(join(p.carte, fichier), jour, jour);
    });
    const avant = Object.fromEntries(
      readdirSync(p.carte).map((f) => [f, readFileSync(join(p.carte, f)).toString('hex')]),
    );
    // Tout ce que la feuille a montré, d'un bout à l'autre : le nom regardé, et de qui sont les écrans sous ce nom.
    await p.app.page(`(() => {
      const de = ${s(Object.fromEntries([...rendus].map(([nom, r]) => [r.src, nom])))};
      window.montres = new Set();
      new MutationObserver(() => {
        const nom = ${NOM};
        for (const i of ${IMAGES}) window.montres.add(JSON.stringify([nom, de[i.src] ?? 'une autre image']));
      }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    })()`);
    const dessine = (): Promise<unknown> =>
      p.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
    const place = (): Promise<Place> => p.app.page<Place>(PLACE);
    const regarder = async (nom: string): Promise<void> => {
      await p.toucher(nom);
      await p.attendre(`${nom} regardé`, `(${NOM}) === ${s(nom)}`);
    };
    /** Attend les deux écrans de cette image, décodés. */
    const ecransDe = (src: string): Promise<unknown> =>
      p.attendre(
        'les deux écrans',
        `${IMAGES}.length === 2 && ${IMAGES}.every((i) => i.src === ${s(src)} && i.complete && i.naturalWidth === ${LARGEUR * 2})`,
      );
    /** Rien ne se recouvre, rien ne sort de la carte ni de la fenêtre, et « Reprendre » se voit. */
    const tient = (l: Place): void => {
      expect(l.fenetre.deborde, 'rien ne dépasse de la fenêtre').toBeLessThanOrEqual(0);
      expect(l.cache, 'rien à faire défiler dans la carte').toBe(0);
      expect(l.groupe.y, 'sous les sons').toBeGreaterThanOrEqual(l.sons.y + l.sons.hauteur);
      expect(l.groupe.y + l.groupe.hauteur, 'au-dessus du pied').toBeLessThanOrEqual(l.pied.y);
      for (const e of l.ecrans) {
        expect(e.x, 'dans la carte').toBeGreaterThanOrEqual(l.carte.x);
        expect(e.x + e.largeur, 'dans la carte').toBeLessThanOrEqual(l.carte.x + l.carte.largeur);
      }
      expect(l.reprendre.y + l.reprendre.hauteur, '« Reprendre » dans la fenêtre').toBeLessThanOrEqual(
        l.fenetre.hauteur,
      );
      expect(l.reprendre.y + l.reprendre.hauteur, '« Reprendre » dans la carte').toBeLessThanOrEqual(
        l.carte.y + l.carte.hauteur,
      );
    };

    // 1440 × 900. Pendant le calcul : l'emplacement, à la taille des écrans, sans image.
    writeFileSync(ATTENDS, '');
    await p.toucher(DEPART.reprendre.titre);
    await regarder('Démo');
    await p.attendre('l’emplacement', `${GROUPE}?.dataset.etat === 'calcul'`);
    const enCalcul = await place();
    expect(enCalcul.images).toBe(0);
    expect(enCalcul.ecrans.map((e) => [e.largeur, e.hauteur])).toEqual([
      [LARGEUR, HAUTEUR],
      [LARGEUR, HAUTEUR],
    ]);
    // Côte à côte : celui du haut à gauche.
    expect(enCalcul.ecrans[0]?.y).toBe(enCalcul.ecrans[1]?.y);
    expect(enCalcul.ecrans[0]?.x).toBeLessThan(enCalcul.ecrans[1]?.x ?? 0);
    tient(enCalcul);
    rmSync(ATTENDS);

    // Les écrans de la démo : là où était l'emplacement, et ce sont les pixels de l'image du programme.
    await ecransDe(demo.src);
    const pret = await place();
    expect(pret.etat).toBe('pret');
    expect({ ...pret, etat: '', images: 0 }).toEqual({ ...enCalcul, etat: '' });
    expect(
      await p.app.page(`${IMAGES}.map((i) => [i.alt, getComputedStyle(i).imageRendering])`),
      'un nom pour chaque écran, et pas de lissage',
    ).toEqual([
      [APERCU.haut, 'pixelated'],
      [APERCU.bas, 'pixelated'],
    ]);
    await dessine();
    const grande = await p.photo('1440x900');
    const [haut, bas] = pret.ecrans as [Rect, Rect];
    expect(ecarts(grande, haut, demo.image, false), 'l’écran du haut').toBe(0);
    expect(ecarts(grande, bas, demo.image, true), 'l’écran du bas').toBe(0);
    // Et non l'un à la place de l'autre.
    expect(ecarts(grande, haut, demo.image, true)).toBeGreaterThan(2000);

    // Un autre projet : d'autres écrans, les siens.
    await regarder('Marée basse');
    await ecransDe(maree.src);
    await dessine();
    const autre = await p.photo('autre');
    expect(ecarts(autre, haut, maree.image, false), 'l’écran du haut').toBe(0);
    expect(ecarts(autre, bas, maree.image, true), 'l’écran du bas').toBe(0);
    expect(ecarts(autre, haut, demo.image, false) + ecarts(autre, bas, demo.image, true)).toBeGreaterThan(500);
    // Revenir au premier : il est gardé.
    await regarder('Démo');
    await ecransDe(demo.src);

    // Un fichier abîmé : rien.
    await p.toucher('casse');
    await p.attendre('casse regardé', `(${NOM}) === 'casse'`);
    expect(await p.app.page(`${GROUPE} === null && ${IMAGES}.length === 0`)).toBe(true);

    // Un projet qui se lit, et pas d'aperçu : c'est dit, les cadres restent, et il se reprend.
    await regarder('Sans image');
    await p.attendre('la mention', `${GROUPE}?.dataset.etat === 'manque'`);
    const sans = await place();
    expect(sans.texte).toContain(APERCU.manque);
    expect({ ...sans, etat: '', texte: '' }).toEqual({ ...enCalcul, etat: '', texte: '' });
    await dessine();
    await p.photo('sans-image');

    // D'autres fenêtres : toujours l'une des deux tailles exactes, sur des pixels entiers, les mêmes écrans, et tout tient.
    await regarder('Démo');
    await ecransDe(demo.src);
    const surface = (LARGEUR / 2) * (HAUTEUR / 2);
    const aCetteTaille = async (largeur: number, hauteur: number): Promise<Place> => {
      const nom = `${largeur}x${hauteur}`;
      await p.taille(largeur, hauteur);
      await dessine();
      const l = await place();
      tient(l);
      const [h, b] = l.ecrans as [Rect, Rect];
      expect([LARGEUR, LARGEUR / 2], nom).toContain(h.largeur);
      for (const e of l.ecrans)
        expect([e.largeur, e.hauteur], nom).toEqual([h.largeur, h.largeur * (HAUTEUR / LARGEUR)]);
      const photo = await p.photo(nom);
      if (h.largeur === LARGEUR) {
        expect(ecarts(photo, h, demo.image, false), `${nom}, l’écran du haut`).toBe(0);
        expect(ecarts(photo, b, demo.image, true), `${nom}, l’écran du bas`).toBe(0);
      } else {
        // Quatre pixels de l'image pour un de l'écran, fondus (un pixel par point, dans un essai) : à peu près leur
        // moyenne.
        expect(ecarts(photo, h, demo.image, false, 24) / surface, `${nom}, l’écran du haut`).toBeLessThan(0.02);
        expect(ecarts(photo, b, demo.image, true, 24) / surface, `${nom}, l’écran du bas`).toBeLessThan(0.02);
        expect(ecarts(photo, h, demo.image, true, 24) / surface).toBeGreaterThan(0.1);
      }
      return l;
    };
    for (const [largeur, hauteur, cote] of [
      [1920, 1100, LARGEUR],
      [1440, 860, LARGEUR],
      [1440, 800, LARGEUR / 2],
      // Plus étroite, la carte a une ligne d'explication de plus : les sons se tassent, les écrans gardent leur taille.
      [1320, 900, LARGEUR],
      [1320, 840, LARGEUR / 2],
    ] as const) {
      const vu = await aCetteTaille(largeur, hauteur);
      expect(vu.ecrans[0]?.largeur, `${largeur} × ${hauteur}`).toBe(cote);
    }
    // La plus petite fenêtre : les écrans à la moitié exacte, tout tient, « Reprendre » se voit.
    const petite = await aCetteTaille(1180, 760);
    expect(petite.ecrans[0]?.largeur).toBe(LARGEUR / 2);
    // Aucun nom de son n'y est coupé, ni celui de la DS ni celui d'ici.
    expect(
      await p.app.page(
        `[...document.querySelectorAll('[data-feuille="importer"] li :is(.avant, .apres)')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)`,
      ),
    ).toEqual([]);

    // Le clavier, comme avant : ↓ ↑ choisissent (les écrans suivent), Espace écoute, Échap ferme, Entrée reprend.
    await p.touche('ArrowDown', {}, F);
    await p.attendre('↓ : Marée basse', `(${NOM}) === 'Marée basse'`);
    await ecransDe(maree.src);
    await p.touche('ArrowUp', {}, F);
    await p.attendre('↑ : Démo', `(${NOM}) === 'Démo'`);
    await ecransDe(demo.src);
    await p.touche(' ', {}, F);
    await p.attendre('Espace : la démo qui joue', `window.bouton(${s(REPRENDRE.arreter)}) !== undefined`);
    await p.touche(' ', {}, F);
    await p.attendre('Espace : l’arrêt', `window.bouton(${s(REPRENDRE.ecouter)}) !== undefined`);
    await p.touche('Escape', {}, F);
    await p.attendre('Échap : le départ', `document.querySelector('[data-feuille="depart"]') !== null`);
    await p.toucher(DEPART.reprendre.titre);
    await regarder('Sans image');
    await p.attendre('la mention', `${GROUPE}?.dataset.etat === 'manque'`);
    tient(await place());

    // Jamais les écrans d'un projet sous le nom d'un autre, à aucun moment.
    const montres = (await p.app.page<string[]>('[...window.montres]')).map((m) => JSON.parse(m) as [string, string]);
    expect(montres.length).toBeGreaterThanOrEqual(2);
    expect(montres.filter(([nom, de]) => nom !== de)).toEqual([]);

    await p.touche('Enter', {}, F);
    await p.attendre('Entrée : la feuille fermée', `document.querySelector('[data-feuille]') === null`);
    await p.attendre('Composer', `document.querySelector('.fenetre').dataset.mode === 'compo'`);
    await p.attendre('le morceau repris', `document.querySelector('header').innerText.includes('Sans image')`);

    // Le moteur qui joue n'en a rien su, la carte n'est pas touchée, et rien ne reste du travail de l'aperçu.
    await p.sansReproche();
    expect(
      Object.fromEntries(readdirSync(p.carte).map((f) => [f, readFileSync(join(p.carte, f)).toString('hex')])),
    ).toEqual(avant);
    expect(readdirSync(join(p.app.dossier, 'donnees')).filter((n) => n.startsWith('atelier-apercu'))).toEqual([]);
  });
});
