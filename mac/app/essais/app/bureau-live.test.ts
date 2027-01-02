// LIVE sur le Mac (S630), devant le vrai moteur : ce que l'écran annonce part à la mesure annoncée, à la mesure, à 4 et à 8 ;
// une ligne, un bras seul ; écrire une case, KEEP, nommer, copier, ranger, ôter ; les gestes au hasard. Les photos :
// mac/build/bureau-photos/live-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, pasDe, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { MENU } from '../../src/interface/textes/compose-aide';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { s } from './parcours';
import { MESURER } from './vitesse';

afterEach(toutFermer);

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.app.page('new Promise((ok) => setTimeout(ok, 250))');
  copyFileSync(await b.photo(nom), join(PHOTOS, `live-${nom}.png`));
};
const A = `${ICI}.atelier`;
const [ACCORDS, BASSE, MELODIE, KIT] = [0, 1, 3, 4] as const;
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);

/** Quatre scènes ; la basse et la mélodie ont deux lettres. */
function chanson(tempo = 240, cycle = 16): Projet {
  const op: Operation[] = [
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: tempo },
    { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 4 },
  ];
  const pas = Array.from({ length: 32 }, (_, i) => pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 48 + (i >> 4) } : {})); // prettier-ignore
  for (const tranche of [ACCORDS, BASSE, MELODIE]) op.push({ op: 'poser_pas', tranche, rang: 0, pas });
  op.push({ op: 'regler', adresse: { tranche: KIT, rang: 0, id: 'frappe.actif' }, valeur: 1 });
  for (const [k, nom] of ['Intro', 'Verse', 'Break', 'Drop'].entries()) {
    op.push({ op: 'nommer', cible: { quoi: 'scene', rang: k }, nom });
    op.push({ op: 'regler', adresse: auMorceau('scene.cycle', k), valeur: cycle });
  }
  op.push({ op: 'regler', adresse: auMorceau('scene.basse', 0), valeur: 0 });
  op.push({ op: 'regler', adresse: auMorceau('scene.batterie', 2), valeur: 0 });
  op.push({ op: 'regler', adresse: auMorceau('scene.variation_melodie', 3), valeur: 2 });
  return op.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Live'));
}
async function ouvrir(
  nom: string,
  projet: Projet,
  taille: readonly [number, number] = TAILLES.portable,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { projet, lieu: 'compose' });
  await b.app.page(`${ICI}.bureau.aller('live')`);
  await b.image();
  return b;
}
const jusqua = (b: BureauOuvert, pas: number): Promise<unknown> =>
  b.attendre(`le pas ${pas}`, `${ICI}.magasin.position?.pas_morceau >= ${pas}`);
/** Relève ce que l'écran annonce, à chaque message, et la mesure où cela part. */
const RELEVER = `void (() => {
  const { magasin, atelier, enLive } = ${ICI};
  window.scenes = []; window.dites = []; window.bras = [];
  let scene = null, joue = null;
  magasin.entendre((m) => {
    if (m.type !== 'position' || m.lecture === 0) return;
    // Une fois le lot lu : c'est ce que l'image d'après montrera.
    queueMicrotask(() => relever(m));
  });
  const relever = (m) => {
    if (scene !== null && m.scene !== scene) window.scenes.push([m.scene, m.mesure]);
    scene = m.scene;
    if (atelier.demandee !== null) window.dites.push([atelier.demandee, m.mesure, enLive.avantLaScene()]);
    const oui = atelier.quiJouent[${BASSE}] === true;
    if (joue !== null && oui !== joue) window.bras.push(['part', m.mesure, m.pas_morceau % 16]);
    joue = oui;
    const n = enLive.avantLeBras(${BASSE});
    if (n !== null) window.bras.push(['dit', m.mesure, n]);
  };
})()`;

describe('ce que l’écran annonce part à la mesure annoncée', () => {
  for (const [nom, depart, attendu] of [
    ['à la mesure', 0, 2],
    ['à 4', 1, 4],
    ['à 8', 3, 8],
  ] as const)
    // prettier-ignore
    it(`une scène ${nom}, dans le morceau`, async () => {
      const b = await ouvrir(`live-depart-${depart}`, chanson());
      await b.app.page(RELEVER);
      await b.cliquer(`départ ${depart}`);
      expect(await b.valeur(auMorceau('morceau.depart'))).toBe(depart);
      await b.cliquer('lecture');
      await jusqua(b, 20);
      await b.cliquer('scène 3');
      if (depart === 3) await photo(b, 'attend');
      await b.attendre('elle est partie', 'window.scenes.length > 0');
      const [[scene, mesure] = [0, 0]] = await b.app.page<[number, number][]>('window.scenes');
      expect([scene, mesure]).toEqual([2, attendu]);
      const dites = await b.app.page<[number, number, number][]>('window.dites');
      expect(dites.length).toBeGreaterThan(5);
      expect(dites.filter(([k, m, n]) => k !== 2 || m + n !== attendu)).toEqual([]);
      await b.sansReproche();
    });

  it('dans une boucle venue d’ailleurs, plus courte que le départ', async () => {
    const b = await ouvrirLeBureau('live-boucle', TAILLES.portable, { projet: chanson(240, 3), lieu: 'compose' });
    await b.app.page(RELEVER);
    // COMPOSE rend sa boucle en arrivant dans LIVE : c'est de MIX, après LIVE, qu'on en prend une qui y reste.
    for (const lieu of ['live', 'mix']) {
      await b.app.page(`${ICI}.bureau.aller(${s(lieu)})`);
      await b.image();
    }
    await b.cliquer('lecture');
    await b.attendre('elle joue', `${A}.joue`);
    await b.app.page(`${ICI}.bureau.aller('live')`);
    await b.image();
    await b.cliquer('départ 3');
    await jusqua(b, 20);
    await b.cliquer('scène 2');
    await b.attendre('elle est partie', 'window.scenes.length > 0');
    expect((await b.app.page<number[][]>('window.scenes'))[0]).toEqual([1, 8]);
    const dites = await b.app.page<[number, number, number | null][]>('window.dites');
    expect(dites.length).toBeGreaterThan(5);
    expect(dites.filter(([, m, n]) => n === null || m + n !== 8)).toEqual([]);
    await b.sansReproche();
  });

  it('un bras seul, à 4 : lui part, pas la scène', async () => {
    const b = await ouvrir('live-bras', chanson());
    await b.app.page(RELEVER);
    await b.cliquer('départ 1');
    await b.cliquer('lecture');
    await jusqua(b, 20);
    // La basse se tait dans la première scène ; la deuxième la fait jouer.
    const place = await b.app.page<number>(`${A}.placeDe(${BASSE})`);
    await b.cliquer(`case 2.${place}`);
    await photo(b, 'bras-attend');
    await b.attendre('il est parti', `window.bras.some(([q]) => q === 'part')`);
    const bras = await b.app.page<[string, number, number][]>('window.bras');
    const part = bras.find(([q]) => q === 'part');
    expect(part?.[1]).toBe(4);
    const dites = bras.filter(([q]) => q === 'dit');
    expect(dites.length).toBeGreaterThan(5);
    expect(dites.filter(([, m, n]) => m + n !== 4)).toEqual([]);
    expect(await b.app.page('window.scenes')).toEqual([]);
    // Ce qu'on entend n'est plus ce que dit la scène : KEEP l'y écrit, et lui seul écrit.
    await b.image();
    await b.cliquer('garder la scène');
    expect(await b.valeur(auMorceau('scene.basse', 0))).toBe(1);
    await b.cliquer('défaire');
    expect(await b.valeur(auMorceau('scene.basse', 0))).toBe(0);
    await b.sansReproche();
  });
});

describe('écrire', () => {
  it('une case à l’arrêt, les mesures, nommer, copier, ranger, ôter, une de plus ; et tout se défait', async () => {
    const b = await ouvrir('live-ecrire', chanson());
    const tout = await morceau(b);
    await photo(b, 'arret');
    const place = await b.app.page<number>(`${A}.placeDe(${MELODIE})`);
    const dit = (k: number): Promise<number[]> =>
      b.app.page(
        `['scene.melodie', 'scene.variation_melodie'].map((id) => ${A}.valeur({ tranche: 255, rang: ${k}, id }))`,
      );
    // A, B (les deux écrites), se taire, A.
    await b.cliquer(`case 1.${place}`);
    expect(await dit(0)).toEqual([1, 2]);
    await b.cliquer(`case 1.${place}`);
    expect((await dit(0))[0]).toBe(0);
    await b.auMenu(`case 1.${place}`, MENU.caseSuivante);
    expect(await dit(0)).toEqual([1, 1]);
    await b.cliquer('durée 2');
    expect(await b.valeur(auMorceau('scene.cycle', 1))).toBe(32);
    await b.rouler('durée 2', -30);
    expect(await b.valeur(auMorceau('scene.cycle', 1))).toBe(33);
    const noms = (): Promise<string[]> =>
      b.app.page(`${A}.projet.morceau.scenes.slice(0, ${A}.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' })).map((x) => x.nom)`); // prettier-ignore
    // Deux clics nomment ; à l'arrêt, un clic dit d'où l'on partira : c'est celle que visent les mots du dessous.
    await b.cliquer('scène 3', { fois: 2 });
    for (const c of ['F', 'l', 'y']) await b.frapper(c);
    await b.frapper('Enter');
    expect(await noms()).toEqual(['Intro', 'Verse', 'Fly', 'Drop']);
    await b.cliquer('monter la scène');
    expect(await noms()).toEqual(['Intro', 'Fly', 'Verse', 'Drop']);
    await b.cliquer('descendre la scène');
    await b.cliquer('copier la scène');
    expect(await noms()).toEqual(['Intro', 'Verse', 'Fly', 'Fly', 'Drop']);
    await b.cliquer('ôter la scène');
    expect(await noms()).toEqual(['Intro', 'Verse', 'Fly', 'Drop']);
    await b.cliquer('une scène de plus');
    expect((await noms()).length).toBe(5);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);
    await b.app.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    await b.sansReproche();
  });
});

describe('seize scènes', () => {
  it('huit lignes à la fois ; le tempo et le son d’une scène, à elle seule ; et tout se défait', async () => {
    const b = await ouvrir('live-seize', appliquer(chanson(), { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 16 }).projet, TAILLES.petite); // prettier-ignore
    const tout = await morceau(b);
    const noms = async (): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
    expect(await noms()).toContain('scène 1');
    expect(await noms()).not.toContain('scène 9');
    await b.cliquer('les autres scènes');
    expect(await noms()).toContain('scène 16');
    expect(await noms()).not.toContain('scène 1');
    await b.cliquer('scène 10');
    await b.cliquer('le son de la scène');
    await b.rouler('réglage scene.tempo', 0);
    await b.tirer('réglage scene.tempo', 0, -90);
    expect(await b.valeur(auMorceau('scene.tempo', 9))).toBeGreaterThanOrEqual(40);
    const place = await b.app.page<number>(`${A}.placeDe(${BASSE})`);
    const basse = await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
    const retenu = (): Promise<number | null> =>
      b.app.page(`${A}.projet.morceau.scenes[9].sons?.[${BASSE}]?.['filtre1.coupure'] ?? null`);
    await b.cliquer(`bras ${place}`);
    await b.cliquer('groupe filtre');
    await b.tirer('réglage filtre1.coupure@0', 0, 60);
    expect(await retenu()).not.toBeNull();
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBe(basse);
    await photo(b, 'scene-feuille');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);
    await b.cliquer('GIVE BACK');
    expect(await retenu()).toBeNull();
    await b.app.page(`${A}.annuler()`);
    expect(await retenu()).not.toBeNull();
    await b.cliquer('DONE');
    await photo(b, 'seize');
    await b.app.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    await b.sansReproche();
  });
});

describe('à toutes les tailles', () => {
  for (const nom of ['petite', 'moyenne', 'grande'] as const)
    it(`${nom} : rien ne sort, rien n’est trop petit, une image tient dans son temps`, async () => {
      const b = await ouvrir(`live-${nom}`, chanson(), TAILLES[nom]);
      await b.cliquer('lecture');
      await jusqua(b, 4);
      await photo(b, nom);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, tout = ${MESURER}(e)(() => { e.rangees = ''; }), [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture': +((e.cout - c) / (e.images - n)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, `bureau-live-vitesse-${nom}.txt`), `${s(cout)} ms\n`);
      expect(cout['tout']).toBeLessThan(16);
      await b.sansReproche();
    });
});

describe('des gestes au hasard', () => {
  it('trois mille dans LIVE, en jouant, sans erreur', async () => {
    const b = await ouvrir(
      'live-hasard',
      appliquer(chanson(), { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 16 }).projet,
    );
    await b.cliquer('lecture');
    const r = await b.app.page<Bilan>(hasard(Number(process.env['BUREAU_GRAINE'] ?? 63), 3000));
    expect(r.erreurs).toEqual([]);
    expect(r.dehors).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});
