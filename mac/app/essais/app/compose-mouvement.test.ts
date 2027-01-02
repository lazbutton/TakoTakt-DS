// Les cinq mouvements dans une vraie page, à côté de la maquette (S803) : la même heure des deux côtés, photographiés à trois
// instants, et ce qui est peint mesuré au pixel. Les lois, point par point : essais/unitaires/compose-mouvement.test.ts. Les
// photos vont dans mac/build/compose-photos/.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { build } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { lancerGalerie, type GalerieOuverte } from '../../outils/galerie';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

const APP = join(import.meta.dirname, '..', '..');
const BUILD = join(APP, '..', 'build');
const DOSSIER = join(BUILD, 'essais-app', `mouvement-${process.pid}`);
const PHOTOS = join(BUILD, 'compose-photos');
const MAQUETTE = join(APP, '..', '..', 'outils', 'maquette_compose');

let g: GalerieOuverte;
/** La maquette, sans son démarrage : c'est l'essai qui dit l'heure. */
const laMaquette = (): string =>
  ['son.js', 'morceau.js', 'vivant.js']
    .map((f) => readFileSync(join(MAQUETTE, f), 'utf8'))
    .join('\n')
    .replace(/const partir = [\s\S]*$/, '');

afterEach(toutFermer);
beforeAll(async () => {
  mkdirSync(DOSSIER, { recursive: true });
  mkdirSync(PHOTOS, { recursive: true });
  const root = join(import.meta.dirname, 'compose-mouvement');
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    base: './',
    build: {
      outDir: DOSSIER,
      emptyOutDir: true,
      target: 'chrome140',
      rolldownOptions: { input: join(root, 'galerie', 'index.html') },
    },
  });
  g = await lancerGalerie(DOSSIER);
  await g.ouvrir('', 2880, 900);
  await g.executer(`${laMaquette()}; tailler(); 0`);
  await g.executer('document.fonts.ready.then(() => 0)');
});
afterAll(async () => {
  await g.fermer();
  rmSync(DOSSIER, { recursive: true, force: true });
});

describe('les cinq mouvements, à côté de la maquette', () => {
  it('se photographient ensemble à trois instants', async () => {
    await g.executer(`
      window.morceau = {
        bras: U.M.bras.length,
        sections: colonnes(U.M.sections),
        notes: U.M.bras[1].motifs[U.M.sections[1].joue[1]].map((e) => ({ p: e.p, l: e.l, y: Y.grille + (LIGNES - 1 - rangDe(U.M, U.M.bras[1], e, 1) + 0.5) * (Y.bas - Y.grille) / LIGNES })),
      };
      maintenant = 100; debut = -99; essuie = 100; dt = 0; U.dernier = 100; U.joue = true; U.attente = 2; U.bras = 1; U.section = 1; U.pop = 1; lisse.set('pop', 0);
      for (let i = 0; i < 5; i++) { pincer('rang' + i, 0.9); lisse.set('bras' + i, 1); }
      for (let k = 0; k < 4; k++) pincer('sec' + k, 1.4);
      essai.a(100); essai.partir(morceau); 0`);
    for (const [i, t] of [0.035, 0.2, 0.42].entries()) {
      await g.executer(`
        maintenant = ${100 + t}; essai.a(maintenant);
        { const niv = [0.1, 0.9, 0.5, 0.3, 0.7].map((v) => v * Math.exp(-${t} / 0.3));
          niv.forEach((v, i) => { lisse.set('niv' + i, v); niveaux[i] = v; });
          lisse.set('pop', 1 - Math.exp(-${t} / 0.06));
          impulsions.length = 0;
          const departs = [[0, 200], [-0.12, 500], [-0.25, 800]];
          for (const [d, x] of departs) if (${t} - d < 0.55) impulsions.push({ t0: 100 + d, x, c: TEINTES[1], v: 1 });
          c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, LARG, HAUT); cibles = [];
          bras(); carte(2); pieuvre(); editeur(2); panneau(); courant(); popover();
          essai.tout(morceau, niv, departs.map(([d, x]) => ({ age: ${t} - d, de: x / 1.5, force: 1 })), 2); } 0`);
      await g.photographier(join(PHOTOS, `mouvements-${i + 1}.png`), 2880, 900);
    }
    await g.executer('U.pop = null; U.attente = null; U.joue = false; essai.a(200); 0');
  });

  it('la corde peinte bat de la même hauteur que la sienne, au même instant', async () => {
    const releve = await g.executer<[number, number][]>(`(() => {
      const faits = [];
      for (const l of [150, 700]) {
        essai.a(200); essai.pincer(); maintenant = 200; pincer('seule');
        for (let i = 0; i <= 72; i++) {
          maintenant = 200 + i / 40; essai.a(maintenant);
          c.fillStyle = '#000'; c.fillRect(0, 0, 1440, 200); corde('seule', 30, 30 + l, 90, '#fff', 1.6);
          essai.corde(l);
          const x = 30 + Math.round(l / 2);
          faits.push(['ecran', 'nous'].map((ou) => essai.milieu(ou, x, 70, 1, 40, 'y')));
        }
      }
      return faits; })()`);
    const ecarts = releve.map(([sien, notre]) => Math.abs(sien - notre));
    const hauteur = (q: 0 | 1): number => Math.max(...releve.map((r) => r[q])) - Math.min(...releve.map((r) => r[q]));
    console.log('corde, en pixels : sa course', hauteur(0).toFixed(2), 'la nôtre', hauteur(1).toFixed(2), 'écart au pire', Math.max(...ecarts).toFixed(2)); // prettier-ignore
    expect(hauteur(0)).toBeGreaterThan(6);
    expect(Math.max(...ecarts)).toBeLessThan(0.5);
  });

  it('l’ambre peint marche de vingt-six pixels par seconde, et s’arrête avec la lecture', async () => {
    // Un tiret suivi du regard, sur une fraction de son chemin.
    const ou = (t: number, joue: boolean): Promise<number> =>
      g.executer(`(essai.a(${t}), essai.ambre(${joue}), (() => {
        const d = document.querySelector('#nous').getContext('2d').getImageData(100, 90, 200, 1).data;
        for (let i = 1; i < 200; i++) if (d[4 * i] > 120 && d[4 * i - 4] <= 120) return i + (120 - d[4 * i]) / 256;
        return -1; })())`);
    const places: number[] = [];
    for (let i = 0; i < 20; i++) places.push(await ou(300 + i * 0.05, true));
    const pas = places.slice(1).map((p, i) => (((p - (places[i] ?? 0)) % 14) + 14) % 14);
    const vitesse = (pas.reduce((s, x) => s + x, 0) / pas.length) * 20;
    console.log('ambre, pixels par seconde :', vitesse.toFixed(2));
    expect(Math.abs(vitesse - 26)).toBeLessThan(1);
    expect(await ou(310, false)).toBe(await ou(311, false));
  });

  it('dix cordes et trois courants à la fois coûtent moins d’une milliseconde', async () => {
    for (const [l, h, d] of [
      [1440, 900, 2],
      [2560, 1440, 1],
      [2560, 1440, 2],
    ] as const) {
      // prettier-ignore
      const c = await g.executer<{ calcul: number; peint: number }>(`essai.cout(${l}, ${h}, ${d})`);
      console.log(`${l} × ${h}, finesse ${d} : calcul ${c.calcul.toFixed(3)} ms, peint ${c.peint.toFixed(3)} ms`);
      expect(c.calcul).toBeLessThan(1);
    }
  });

  it('« réduire les animations », demandé à la page, les arrête tous', async () => {
    await g.commande('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const photo = (t: number, niveau: number): Promise<string> =>
      g.executer(`(essai.a(${t}), essai.partir(morceau),
        essai.tout(morceau, [${niveau}, ${niveau}, 0, 0, ${niveau}], [{ age: 0.2, de: 200, force: 1 }], 2),
        document.querySelector('#nous').toDataURL())`);
    const a = await photo(400.03, 0.1);
    expect(await photo(400.3, 0.9)).toBe(a);
    await g.commande('Emulation.setEmulatedMedia', { features: [] });
    expect(await photo(400.33, 0.1)).not.toBe(a);
    // Le navigateur conseille une autre toile à qui relit souvent ses pixels : c'est l'essai qui les relit.
    expect((await g.erreurs()).filter((x) => !x.startsWith('Canvas2D: Multiple readback'))).toEqual([]);
  });
});

// Une pièce d'essai à la place de la carte : des cordes, chacune sa zone, l'ambre, une voisine qui ne bouge pas, et trois
// courants sur la toile du dessus.
const PIECE = `(() => {
  const { mouvement: m, poserUnePiece, battement } = ${ICI};
  window.courent = [];
  const zone = (C, nom, y, dessiner, plus = {}) => ({ nom, x: C.carte.x, y: C.carte.y + y, l: C.carte.l, h: 8, dessiner, ...plus });
  poserUnePiece('carte', { zones: (C) => [
    ...Array.from({ length: 10 }, (_, i) => zone(C, 'corde ' + i, 10 * i, (X, l) => m.corde(X, 'essai ' + i, 0, l, 4, 11))),
    zone(C, 'ambre', 100, (X, l) => m.ambre(X, 0, l / 4, 4)),
    zone(C, 'voisine', 110, (X, l) => m.corde(X, 'personne', 0, l, 4, 4)),
    ...[0, 1, 2].map((i) => zone(C, 'courant ' + i, 20 * i, (X, l) => {
      const age = X.age('note ' + i, 0.55);
      m.courant(X, [{ x: 0, y: 4 }, { x: l, y: 4 }], age === null ? [] : [{ age, de: 0, force: 1 }], null);
    }, { dessus: true })),
  ] });
})()`;
type Releve = Readonly<Record<string, readonly [number, number]>>;
const releve = (b: BureauOuvert): Promise<Releve> => b.app.page(`${ICI}.ecran.releve`);
const images = (b: BureauOuvert): Promise<number> => b.app.page(`${ICI}.ecran.images`);
const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
/** Attend que plus rien ne se dessine ; rend combien d'images en tout. Après une lecture, la réverbe met une vingtaine de
 * secondes à se taire, et les niveaux la montrent jusqu'au bout. */
async function auRepos(b: BureauOuvert): Promise<number> {
  for (let i = 0, avant = -1; i < 120; i++) {
    const ici = await images(b);
    if (ici === avant) return ici;
    avant = ici;
    await attendre(300);
  }
  throw new Error('la fenêtre ne se repose jamais');
}
/** Les zones refaites entre deux relevés, et combien de fois. */
const refaites = (avant: Releve, apres: Releve): Record<string, number> =>
  Object.fromEntries(
    Object.entries(apres)
      .map(([nom, [fois]]) => [nom, fois - (avant[nom]?.[0] ?? 0)] as const)
      .filter(([, n]) => n > 0),
  );

describe('dans la vraie fenêtre', () => {
  it('une corde ne refait que sa zone, puis tout se repose ; au calme, rien ne part', async () => {
    const b = await ouvrirLeBureau('mouvement', TAILLES.grande, { lieu: 'compose' });
    await b.app.page(PIECE);
    await auRepos(b);

    const avant = await releve(b);
    await b.app.page(`${ICI}.mouvement.pincer('essai 3')`);
    await auRepos(b);
    const vues = refaites(avant, await releve(b));
    console.log('une corde pincée refait :', JSON.stringify(vues));
    expect(Object.keys(vues)).toEqual(['corde 3']);
    expect(vues['corde 3']).toBeGreaterThan(10);
    // Une seconde huit, à soixante images par seconde au plus.
    expect(vues['corde 3']).toBeLessThanOrEqual(112);

    // Dix cordes et trois courants à la fois : ce que coûte une image d'eux tous.
    const a = await releve(b);
    await b.app.page(`(() => { const m = ${ICI}.mouvement;
      for (let i = 0; i < 10; i++) m.pincer('essai ' + i);
      for (let i = 0; i < 3; i++) m.lancer('note ' + i, 0.55); })()`);
    await auRepos(b);
    const z = await releve(b);
    const parImage = Object.keys(refaites(a, z)).map((nom) => {
      const [[f0, c0], [f1, c1]] = [a[nom] ?? [0, 0], z[nom] ?? [0, 0]];
      return (c1 - c0) / (f1 - f0);
    });
    const cout = parImage.reduce((s, x) => s + x, 0);
    console.log(
      `dix cordes et trois courants à 2560 × 1440 : ${cout.toFixed(3)} ms par image, ${parImage.length} zones`,
    );
    expect(parImage).toHaveLength(13);
    expect(cout).toBeLessThan(1);

    await b.moinsDeMouvement(true);
    const calme = await auRepos(b);
    await b.app.page(`(() => { const m = ${ICI}.mouvement; m.pincer('essai 3'); m.lancer('note 1', 0.55); })()`);
    await attendre(400);
    expect(await images(b)).toBe(calme);
    // Rendus, ils repartent aussitôt, sans que rien d'autre ait dû se redessiner.
    await b.moinsDeMouvement(false);
    await auRepos(b);
    const rendus = await releve(b);
    await b.app.page(`${ICI}.mouvement.pincer('essai 3')`);
    await auRepos(b);
    expect(refaites(rendus, await releve(b))['corde 3']).toBeGreaterThan(10);
    expect(await b.plaintes()).toEqual([]);
  });

  it('l’ambre marche tant que la lecture tourne, et s’arrête avec elle', async () => {
    const b = await ouvrirLeBureau('mouvement-ambre', TAILLES.portable, { lieu: 'compose' });
    await b.app.page(PIECE);
    await auRepos(b);
    const a = await releve(b);
    await b.app.page(`${ICI}.atelier.faireJouer()`);
    await b.attendre(
      'la lecture',
      `${ICI}.atelier.joue && ${ICI}.ecran.releve.ambre[0] > ${(a['ambre']?.[0] ?? 0) + 20}`,
    );
    const vues = refaites(a, await releve(b));
    expect(vues['voisine'] ?? 0).toBeLessThanOrEqual(1);
    await b.frapper(' ');
    await b.attendre('l’arrêt', `!${ICI}.atelier.joue`);
    await auRepos(b);
    expect(await b.plaintes()).toEqual([]);
  });
});
