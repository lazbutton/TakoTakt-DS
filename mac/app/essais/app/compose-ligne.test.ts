// La ligne de COMPOSE (S827) devant le vrai moteur : IDEA, VARY, le dé, les mesures, PATTERN, SELECT, la corbeille ; et ARRANGE,
// dont le mot et la proposition sont sur la carte. Rien ne s'écrit avant KEEP, et chaque KEEP se défait en une fois. Ses lois,
// sans fenêtre : essais/unitaires/compose-oreille.test.ts. Les photos : mac/build/compose-photos/ligne-….
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { appliquer, attraper, caseDuBras, oreille, versBase64, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';
import { morceauDesSections } from './morceau-des-sections';
import { ETALONS, lenteur, MESURER } from './vitesse';

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-ligne-${nom}`), join(PHOTOS, `ligne-${nom}.png`));
afterEach(toutFermer);

const [A, C, L] = [`${ICI}.atelier`, `${ICI}.compose`, `${ICI}.lecture`];
/** Le morceau, clés rangées : un « défaire » les rend dans un autre ordre. */
const range = (x: string): string => `JSON.stringify(['places', 'pistes', 'morceau', 'retours', 'general'].map((c) => ${x}[c]), (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`; // prettier-ignore
const morceau = (b: BureauOuvert): Promise<string> => b.app.page(range(`${A}.projet`));
const projet = (b: BureauOuvert): Promise<Projet> => b.app.page(`JSON.parse(JSON.stringify(${A}.projet))`);
/** Ce qu'on entend sans l'avoir écrit ; null : rien. */
const essai = (b: BureauOuvert): Promise<string | null> =>
  b.app.page(`${A}.essai === null ? null : ${range(`${A}.essai`)}`);
const noms = (b: BureauOuvert): Promise<string[]> =>
  b.app.page(`${A}.projet.morceau.scenes.slice(0, ${A}.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' })).map((x) => x.nom)`); // prettier-ignore
const section = (b: BureauOuvert): Promise<number> => b.app.page(`${C}.section`);
const calme = (b: BureauOuvert, ms = 500): Promise<unknown> => b.app.page(`new Promise((ok) => setTimeout(ok, ${ms}))`);
const defaire = async (b: BureauOuvert): Promise<void> => {
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
};
const aLa = async (b: BureauOuvert, nom: string): Promise<boolean> => (await b.cibles()).some((q) => q.nom === nom);
/** Ce qui ne va pas dans la ligne ; les autres pièces ont leur essai (ENERGY et FILL EVERY sont au kit, dans l'éditeur). */
const SIENNES = /la ligne|IDEA|VARY|DICE|RHYTHM|CHORDS|EFFECTS|SECTION|KEEP|ANOTHER|BACK|CLOSE|mesures$|PATTERN|SELECT|CATCH|SHUFFLE|vider|le motif|réglage motif\.(?!energie|relance)/; // prettier-ignore
async function relever(b: BureauOuvert, quoi: string): Promise<string[]> {
  const r = await b.app.page<Releve>('window.releverLesMots()');
  // (« 1 », « 2 », « 4 », « 8 » : vingt unités chacun, comme dans COMPO.)
  const l = [...r.mots, ...r.cibles, ...r.cadres].filter((x) => SIENNES.test(x) && !/^\d mesures/.test(x));
  return l.map((x) => `${quoi} : ${x}`);
}

const BOUCLE = {
  mesures: 2,
  mesure: 0,
  tempo: 120,
  frequence: 48_000,
  canaux: 1,
  gain: 0,
  tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(4800))),
} as const;
const [BASSE, KIT] = [2, 5] as const;
const ouvrir = (nom: string, p = morceauDesSections(4, 5), taille: readonly [number, number] = TAILLES.portable) =>
  ouvrirLeBureau(nom, taille, { lieu: 'compose', projet: p });

it('elle se lit aux trois tailles, sous la banque aussi : un bras, un kit, une boucle, ce qui attend', async () => {
  const p = morceauDesSections(4, 5);
  const avecBoucle = appliquer(p, attraper(p, BOUCLE)).projet;
  const b = await ouvrir('compose-ligne-tailles', avecBoucle);
  await b.app.page(`(${DETECTEUR}, ${C}.choisir(1), null)`);
  const ecarts: string[] = [];
  const voir = async (quoi: string): Promise<void> => {
    ecarts.push(...(await relever(b, quoi)));
    await photo(b, quoi);
  };
  for (const [taille, quoi] of [
    [TAILLES.petite, 'petite'],
    [TAILLES.portable, 'portable'],
    [TAILLES.grande, 'grande'],
  ] as const) {
    await b.aLaTaille(taille);
    for (const [place, nom] of [
      [BASSE, 'bras'],
      [KIT, 'kit'],
      [6, 'boucle'],
    ] as const) {
      await b.app.page(`(${ICI}.bureau.choisir(${A}.places[${place - 1}]), null)`);
      await calme(b);
      await voir(`${nom}-${quoi}`);
    }
    await b.app.page(`(${ICI}.bureau.choisir(${A}.places[${KIT - 1}]), ${C}.choisir(1), null)`);
    await calme(b);
    await b.cliquer('VARY');
    await calme(b);
    await voir(`vary-${quoi}`);
    await b.cliquer('BACK');
    await b.cliquer('DICE');
    await voir(`des-${quoi}`);
    await b.cliquer('EFFECTS');
    await calme(b, 700);
    await voir(`tire-${quoi}`);
    await b.cliquer('BACK');
    await b.cliquer('CLOSE');
    await b.cliquer('PATTERN');
    await calme(b);
    await voir(`motif-${quoi}`);
    await b.frapper('Escape');
    expect(await aLa(b, 'le motif')).toBe(false);
    await b.app.page(`(${C}.banque = true, null)`);
    await calme(b);
    await voir(`banque-${quoi}`);
    // Un bras qui se tait là : sous la banque aussi, on lit pourquoi rien ne vient.
    await b.app.page(`(${ICI}.bureau.choisir(${A}.places[3]), null)`);
    await b.image();
    await b.cliquer('VARY');
    await voir(`banque-muet-${quoi}`);
    await b.app.page(`(${C}.banque = false, null)`);
  }
  expect(ecarts).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});

it('VARY et chaque dé : rien n’est écrit avant KEEP ; une autre, rendue, gardée, défaite en une fois', async () => {
  const b = await ouvrir('compose-ligne-tirages');
  await b.cliquer('case 2.1');
  expect(await section(b)).toBe(1);
  const avant = await morceau(b);
  const p0 = await projet(b);

  for (const [mot, ouvre] of [
    ['VARY', false],
    ['RHYTHM', true],
    ['CHORDS', true],
    ['EFFECTS', true],
    ['SECTION', true],
  ] as const) {
    // prettier-ignore
    if (ouvre && !(await aLa(b, mot))) await b.cliquer('DICE');
    await b.cliquer(mot);
    await b.attendre(`${mot} s’entend`, `${A}.essai !== null`);
    const premiere = await essai(b);
    expect(premiere, mot).not.toBe(avant);
    expect(await morceau(b), `${mot} n'écrit rien`).toBe(avant);
    expect(await b.app.page(`${A}.aAnnuler === null`), mot).toBe(true);
    await calme(b, 600);
    await photo(b, `attend-${mot.toLowerCase()}`);

    await b.cliquer('ANOTHER');
    await b.image();
    const seconde = await essai(b);
    expect(seconde, `${mot}, une autre`).not.toBe(premiere);
    await b.cliquer('BACK');
    await b.image();
    expect(await essai(b), `${mot}, rendue`).toBeNull();
    expect(await morceau(b)).toBe(avant);

    if (ouvre && !(await aLa(b, mot))) await b.cliquer('DICE');
    await b.cliquer(mot);
    await b.attendre(`${mot} s’entend encore`, `${A}.essai !== null`);
    const tenue = await essai(b);
    await b.frapper('Enter');
    await b.attendre(`${mot} est gardé`, `${A}.essai === null && ${A}.aAnnuler !== null`);
    expect(await morceau(b), `${mot} : ce qu'on garde est ce qu'on entendait`).toBe(tenue);
    // Les autres sections jouent ce qu'elles jouaient : mêmes lettres, mêmes pas ; une chaîne, elle, est au bras.
    const p = await projet(b);
    for (const autre of [0, 2, 3])
      for (const t of p0.places) expect(caseDuBras(p, autre, t)).toEqual(caseDuBras(p0, autre, t));
    await defaire(b);
    expect(await morceau(b), `${mot}, défait en une fois`).toBe(avant);
    expect(await b.app.page(`${A}.aAnnuler === null`), mot).toBe(true);
  }

  // Aller ailleurs rend ce qui attendait : une autre section, un autre bras, un autre lieu.
  for (const ailleurs of ['section 2', 'case 1.1'] as const) {
    await b.cliquer('case 2.1');
    if (!(await aLa(b, 'VARY'))) await b.cliquer('CLOSE');
    await b.cliquer('VARY');
    await b.attendre('elle attend', `${A}.essai !== null`);
    await b.cliquer(ailleurs);
    await b.attendre(`rendue par ${ailleurs}`, `${A}.essai === null`);
  }
  expect(await morceau(b)).toBe(avant);

  // Un bras qui se tait là : rien, et c'est dit.
  const muet = p0.places.findIndex((t) => caseDuBras(p0, 1, t)?.joue === false);
  const ou = muet >= 0 ? 1 : 0;
  const rang = muet >= 0 ? muet : p0.places.findIndex((t) => caseDuBras(p0, 0, t)?.joue === false);
  expect(rang).toBeGreaterThanOrEqual(0);
  await b.cliquer(`case ${rang + 1}.${ou}`);
  await b.cliquer('VARY');
  expect(await essai(b)).toBeNull();
  await photo(b, 'muet');
  expect(await b.plaintes()).toEqual([]);
});

it('ARRANGE : en pointillé sur la carte, KEEP ou BACK ; le roulement est dit ; la lecture suit, un seul « défaire »', async () => {
  const b = await ouvrir('compose-ligne-arrange');
  await b.app.page(`(${DETECTEUR}, null)`);
  const avant = await morceau(b);
  const p0 = await projet(b);
  await b.cliquer('section 1');
  await b.cliquer('lecture');
  await b.attendre('la section 1', `${L}.joue === 1`);
  await b.cliquer('ARRANGE');
  await calme(b, 1100);
  await photo(b, 'arrange');
  expect(await relever(b, 'arrange')).toEqual([]);
  expect(await morceau(b), 'proposer n’écrit rien').toBe(avant);
  expect(await essai(b), 'et ne s’entend pas').toBeNull();
  await b.cliquer('BACK');
  expect(await b.app.page(`${ICI}.carte.propose`)).toBeNull();
  expect(await morceau(b)).toBe(avant);

  // Échap la rend aussi ; un changement du morceau l'efface.
  await b.cliquer('ARRANGE');
  await b.frapper('Escape');
  expect(await b.app.page(`${ICI}.carte.propose`)).toBeNull();
  await b.cliquer('ARRANGE');
  await b.app.page(`(${A}.regler({ tranche: 0, rang: 0, id: 'tranche.volume' }, -7), null)`);
  await b.attendre('elle ne vaut plus', `${ICI}.carte.propose === null`);
  await defaire(b);
  expect(await morceau(b)).toBe(avant);

  await b.app.page(`(window.rangs = new Set(), ${ICI}.magasin.entendre((m) => { if (m.type === 'deroule' && m.lecture === 1) window.rangs.add(m.scene); }), null)`); // prettier-ignore
  await b.cliquer('ARRANGE');
  await b.cliquer('KEEP');
  expect(await noms(b)).toEqual(['INTRO', 'BUILD', 'DROP', 'BREAK', 'OUTRO']);
  expect(await section(b)).toBe(2);
  await b.attendre('elle joue au rang 2', `${L}.joue === 2`);
  // Ce qui est écrit est ce que dit la loi, roulement compris.
  const x = oreille.arranger(p0, 1);
  expect(x?.roulement).toMatchObject({ section: 1, mesure: 7 });
  const attendu = x === null ? p0 : appliquer(p0, x.operation).projet;
  const p = await projet(b);
  expect(p.morceau.scenes).toEqual(JSON.parse(JSON.stringify(attendu.morceau.scenes)));
  expect(p.pistes).toEqual(JSON.parse(JSON.stringify(attendu.pistes)));
  await photo(b, 'arrange-garde');
  await defaire(b);
  expect(await morceau(b), 'un seul « défaire »').toBe(avant);
  await b.attendre('elle est revenue au rang 1', `${L}.joue === 1`);
  await calme(b, 1500);
  // Jamais une autre, entre les deux.
  expect(await b.app.page('[...window.rangs].sort()')).toEqual([1, 2]);
  expect(await b.plaintes()).toEqual([]);
});

it('les mesures, PATTERN sur place, SELECT, la corbeille', async () => {
  const b = await ouvrir('compose-ligne-reste');
  await b.cliquer('case 2.0');
  const t = await b.app.page<number>(`${A}.piste`);
  const avant = await morceau(b);
  const longueur = (): Promise<number> => b.valeur({ tranche: t, rang: 0, id: 'motif.longueur' });
  const l0 = await longueur();
  const vers = l0 === 16 ? 2 : 1;
  await b.cliquer(`${vers} mesures`);
  expect(await longueur()).toBe(16 * vers);
  await defaire(b);
  expect(await morceau(b)).toBe(avant);

  await b.cliquer('PATTERN');
  await calme(b);
  // Il couvre la grille et rien d'autre : le son du bras est toujours là.
  expect(await b.app.page(`${ICI}.cote.nom`)).toBe('son');
  const swing = await b.valeur({ tranche: t, rang: 0, id: 'motif.swing' });
  await b.tirer('réglage motif.swing', 40, 0);
  expect(await b.valeur({ tranche: t, rang: 0, id: 'motif.swing' })).toBeGreaterThan(swing);
  expect(await aLa(b, 'le motif')).toBe(true);
  // Échap : le cadre du réglage, puis lui.
  await b.frapper('Escape');
  await b.frapper('Escape');
  expect(await aLa(b, 'le motif')).toBe(false);
  await defaire(b);
  expect(await morceau(b)).toBe(avant);

  await b.cliquer('SELECT');
  expect(await b.app.page(`${ICI}.ecriture.choisit`)).toBe(true);
  await b.cliquer('SELECT');
  await b.cliquer('vider');
  expect(await morceau(b)).not.toBe(avant);
  await defaire(b);
  expect(await morceau(b)).toBe(avant);
  expect(await b.plaintes()).toEqual([]);
});

it('une image reste sous 4 ms à 2560 × 1440, en lecture, pendant qu’un dé attend ; un fader ne refait pas la ligne', async () => {
  const b = await ouvrirLeBureau('compose-ligne-vitesse', TAILLES.grande, {
    lieu: 'compose',
    projet: morceauDesSections(8, 8),
    finesse: 2,
  });
  await b.app.page(`(${C}.choisir(1), null)`);
  await b.cliquer('lecture');
  await b.attendre('elle joue', `${L}.joue === 1`);
  type Fois = Record<string, number>;
  const fois = (): Promise<Fois> =>
    b.app.page(`Object.fromEntries(Object.entries(${ICI}.ecran.releve).map(([k, v]) => [k, v[0]]))`);
  const cran = async (i: number): Promise<void> => {
    await b.app.page(`(${A}.regler({ tranche: 0, rang: 0, id: 'tranche.volume' }, ${-i}, 77), null)`);
    await b.image();
  };
  const refaites = (a: Fois, c: Fois): Fois =>
    Object.fromEntries(Object.entries(c).flatMap(([k, n]) => (n === (a[k] ?? 0) ? [] : [[k, n - (a[k] ?? 0)]])));
  await calme(b, 600);
  const de = await fois();
  await cran(1);
  const un = await fois();
  for (let i = 2; i < 22; i++) await cran(i);
  const vingt = await fois();
  const releve = { premier: refaites(de, un), vingt: refaites(un, vingt) };
  writeFileSync(join(PHOTOS, '../compose-ligne-fader.txt'), JSON.stringify(releve));
  expect((releve.premier['la ligne'] ?? 0) + (releve.vingt['la ligne'] ?? 0)).toBe(0);
  await b.cliquer('DICE');
  await b.cliquer('SECTION');
  await b.attendre('elle attend', `${A}.essai !== null`);
  await calme(b, 800);
  const r = await b.app.page<{ image: number; etalons: number[] }>(
    `(() => ({ image: ${MESURER}(${ICI}.ecran)(() => {}), etalons: ${ETALONS} }))()`,
  );
  writeFileSync(join(PHOTOS, '../compose-ligne.txt'), `Huit bras, huit sections, 2560 × 1440, deux pixels par point : ${JSON.stringify(r)}\n`); // prettier-ignore
  expect(r.image).toBeLessThan(4 * lenteur(r.etalons));
  expect(await b.plaintes()).toEqual([]);
});
