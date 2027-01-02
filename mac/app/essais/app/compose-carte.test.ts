// La carte du morceau (S820) devant le vrai moteur : elle se lit aux trois tailles, chaque geste se fait à la souris et se
// défait en une fois, le moteur suit la section qui joue, et une image reste sous 4 ms. Ses lois, sans fenêtre :
// essais/unitaires/compose-carte.test.ts. Les photos : mac/build/compose-photos/carte-….
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { caseDuBras, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { DETECTEUR, type Releve } from './bureau-mots';
import { morceauDesSections } from './morceau-des-sections';
import { s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-carte-${nom}`), join(PHOTOS, `carte-${nom}.png`));

afterEach(toutFermer);

const [A, C, L] = [`${ICI}.atelier`, `${ICI}.compose`, `${ICI}.lecture`];
const N = `${A}.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' })`;
/** Le morceau, clés rangées : un « défaire » les rend dans un autre ordre. */
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app.page(`JSON.stringify(['places', 'pistes', 'morceau', 'retours', 'general'].map((x) => ${A}.projet[x]), (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`); // prettier-ignore
const projet = (b: BureauOuvert): Promise<Projet> => b.app.page(`JSON.parse(JSON.stringify(${A}.projet))`);
const noms = (b: BureauOuvert): Promise<string[]> =>
  b.app.page(`${A}.projet.morceau.scenes.slice(0, ${N}).map((x) => x.nom)`);
const mesures = (b: BureauOuvert): Promise<number[]> =>
  b.app.page(`Array.from({ length: ${N} }, (_, rang) => ${A}.valeur({ tranche: 255, rang, id: 'scene.cycle' }))`);
const section = (b: BureauOuvert): Promise<number> => b.app.page(`${C}.section`);
/** Un mot du clic droit : sa liste, telle que la donne la cible, et ce que fait celui-là. « u » : où l'on clique, de 0 à 1. */
const menu = (b: BureauOuvert, cible: string, mot: RegExp, u = 0.5): Promise<string[]> =>
  b.app.page(`(() => {
    const q = ${ICI}.ecran.cibles.find((x) => x.nom === ${s(cible)}), p = q.vers(q.x + q.l * ${u}, q.y + q.h / 2);
    const l = q.menu({ ...p, maj: false, alt: false, cmd: false, numero: 0, dx: 0, dy: 0, sens: null });
    l.find((x) => ${String(mot)}.test(x.mot)).faire();
    return l.map((x) => x.mot);
  })()`);

/** Ce geste change le morceau ; un « défaire » le rend, à l'octet près, et un « refaire » le refait. */
async function enUneFois(b: BureauOuvert, quoi: string, geste: () => Promise<unknown>): Promise<void> {
  const avant = await morceau(b);
  await geste();
  await b.image();
  const apres = await morceau(b);
  expect(apres, quoi).not.toBe(avant);
  await b.app.page(`(${A}.annuler(), null)`);
  expect(await morceau(b), `${quoi}, défait`).toBe(avant);
  await b.app.page(`(${A}.refaire(), null)`);
  expect(await morceau(b), `${quoi}, refait`).toBe(apres);
  await b.image();
}

const TROIS = [TAILLES.petite, TAILLES.portable, TAILLES.grande] as const;
/** Ce qui ne va pas dans ce qu'on lit et ce qu'on touche sur la carte ; les autres pièces ont leur essai. Une case, et un bord
 * qu'on tire tout le long de la carte, échappent aux 24 points. */
async function relever(b: BureauOuvert, quoi: string): Promise<string[]> {
  const r = await b.app.page<Releve>('window.releverLesMots()');
  const siennes = (l: readonly string[]): string[] =>
    l.filter((x) => /carte|section|mesures \d|case |séparation|ARRANGE|KEEP|BACK/.test(x) && !/^bord/.test(x));
  return [...r.mots, ...siennes(r.cibles), ...siennes(r.cadres)].map((x) => `${quoi} : ${x}`);
}
const ouvrir = (nom: string, sections: number, bras: number, taille: readonly [number, number] = TAILLES.portable) =>
  ouvrirLeBureau(nom, taille, { lieu: 'compose', projet: morceauDesSections(sections, bras) });

it('cinq bras et quatre sections, aux trois tailles ; une section de plus ; en proposition', async () => {
  const b = await ouvrir('compose-carte-quatre', 4, 5);
  await b.app.page(`(${DETECTEUR}, ${C}.choisir(1, 1), null)`);
  const ecarts: string[] = [];
  for (const taille of TROIS) {
    await b.aLaTaille(taille);
    await b.app.page('new Promise((ok) => setTimeout(ok, 700))');
    ecarts.push(...(await relever(b, `quatre, ${taille[0]}`)));
    await photo(b, `quatre-${taille[0]}`);
  }
  // Ce qu'ARRANGE propose, en pointillé : rien n'est écrit tant qu'on n'a pas gardé.
  await b.aLaTaille(TAILLES.portable);
  const avant = await morceau(b);
  await b.app.page(`(${ICI}.carte.arranger = () => ${ICI}.carte.proposer({
    projet: ${s(morceauDesSections(6, 5))}, garder: () => (window.dit = 'garde'), rendre: () => (${ICI}.carte.propose = null) }), null)`);
  // Le mot se redessine avec ce qu'on vient de lui donner : avant cette image, il ferait encore le vrai ARRANGE.
  await b.image();
  await b.cliquer('ARRANGE');
  await b.app.page('new Promise((ok) => setTimeout(ok, 1100))');
  ecarts.push(...(await relever(b, 'proposé')));
  await photo(b, 'propose');
  expect((await b.cibles()).some((q) => q.nom.startsWith('case '))).toBe(false);
  await b.cliquer('KEEP');
  expect(await b.app.page('window.dit')).toBe('garde');
  await b.cliquer('BACK');
  expect((await b.cibles()).some((q) => q.nom === 'case 1.0')).toBe(true);
  expect(await morceau(b)).toBe(avant);
  expect.soft(ecarts).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});

it('huit bras et seize sections, aux trois tailles, et repliée ; une image sous 4 ms, en lecture', async () => {
  const b = await ouvrir('compose-carte-seize', 16, 8, TAILLES.petite);
  await b.app.page(`(${DETECTEUR}, ${C}.choisir(5, 2), null)`);
  const ecarts: string[] = [];
  for (const taille of TROIS) {
    await b.aLaTaille(taille);
    await b.app.page('new Promise((ok) => setTimeout(ok, 700))');
    ecarts.push(...(await relever(b, `seize, ${taille[0]}`)));
    await photo(b, `seize-${taille[0]}`);
  }
  // La séparation se tire, et deux clics la remettent ; au plus haut, il reste le bras choisi.
  await b.aLaTaille(TAILLES.petite);
  await b.tirer('la séparation', 0, -400);
  expect((await b.cibles()).filter((q) => q.nom.startsWith('case ')).every((q) => q.nom.startsWith('case 3.'))).toBe(true); // prettier-ignore
  await b.app.page('new Promise((ok) => setTimeout(ok, 700))');
  ecarts.push(...(await relever(b, 'repliée')));
  await photo(b, 'repliee');
  await b.cliquer('la séparation', { fois: 2 });
  expect(await b.app.page(`${C}.partage`)).toBe(0);
  expect((await b.cibles()).filter((q) => q.nom.startsWith('case ')).length).toBe(8 * 16);
  expect.soft(ecarts).toEqual([]);

  // En lecture, à 2560 × 1440, deux pixels par point : les noms et les cases ne se refont pas.
  await b.aLaTaille(TAILLES.grande, 2);
  await b.cliquer('lecture');
  await b.attendre('la lecture', `${L}.joue !== null`);
  await b.app.page('new Promise((ok) => setTimeout(ok, 2500))');
  const r = await b.app.page<{ fois: Record<string, number>; image: number; tout: number; un: Record<string, number> }>(`(async () => {
    const e = ${ICI}.ecran, lu = () => structuredClone(e.releve);
    const de = lu(); await new Promise((ok) => setTimeout(ok, 1500)); const a = lu();
    const siennes = Object.keys(a).filter((k) => k.startsWith('carte'));
    const mesurer = ${MESURER}(e);
    const image = mesurer(() => {});
    const avant = lu(); const tout = mesurer(() => { e.rangees = e.rangeesDevant = ''; }); const apres = lu();
    return { image, tout,
      fois: Object.fromEntries(siennes.map((k) => [k, a[k][0] - de[k][0]])),
      un: Object.fromEntries(siennes.map((k) => [k, +((apres[k][1] - avant[k][1]) / (apres[k][0] - avant[k][0])).toFixed(3)])) };
  })()`); // prettier-ignore
  writeFileSync(join(BUILD, 'compose-carte.txt'), `Huit bras, seize sections, 2560 × 1440, deux pixels par point : ${JSON.stringify(r)}\n`); // prettier-ignore
  expect(r.fois['carte, les cases']).toBe(0);
  expect(r.fois['carte, les noms']).toBe(0);
  expect(r.fois['carte, la lecture']).toBeGreaterThan(20);
  expect(r.image).toBeLessThan(4);
  expect(await b.plaintes()).toEqual([]);
});

it('dupliquer, ranger, nommer, copier, allonger, couper, retirer : à la souris, et un « défaire » chacun', async () => {
  const b = await ouvrir('compose-carte-gestes', 4, 5);
  const depart = ['INTRO', 'VERSE', 'BREAK', 'DROP'];
  expect(await noms(b)).toEqual(depart);

  // Un clic montre la section et le bras, et n'écrit rien.
  const avant = await morceau(b);
  await b.cliquer('case 4.3');
  expect([await section(b), await b.app.page(`${A}.piste`)]).toEqual([3, 3]);
  await b.cliquer('section 1');
  expect([await section(b), await b.app.page(`${A}.piste`)]).toEqual([1, 3]);
  expect(await morceau(b)).toBe(avant);

  // Le cadre glisse d'une case à l'autre : lancé pendant le dessin, il va jusqu'au bout, puis plus rien ne tourne.
  await b.app.page('new Promise((ok) => setTimeout(ok, 2200))');
  const fois = (): Promise<number> => b.app.page(`${ICI}.ecran.releve['carte, la case'][0]`);
  const f0 = await fois();
  await b.cliquer('case 1.3');
  await b.app.page('new Promise((ok) => setTimeout(ok, 2200))');
  const f1 = await fois();
  expect(f1 - f0).toBeGreaterThan(8);
  // (La pieuvre, elle, bouge encore un peu : deux secondes et demie après un geste.)
  await b.app.page('new Promise((ok) => setTimeout(ok, 1300))');
  expect(await fois()).toBe(f1);
  const images = await b.app.page<number>(`${ICI}.ecran.images`);
  await b.app.page('new Promise((ok) => setTimeout(ok, 400))');
  expect(await b.app.page(`${ICI}.ecran.images`)).toBe(images);
  await b.cliquer('section 1');

  await enUneFois(b, 'le +', () => b.cliquer('une section de plus'));
  expect(await noms(b)).toEqual(['INTRO', 'VERSE', 'VERSE 2', 'BREAK', 'DROP']);
  await b.app.page(`(${A}.annuler(), ${C}.choisir(0), null)`);
  await enUneFois(b, '⌘D', () => b.frapper('d', { cmd: true } as never));
  expect(await noms(b)).toEqual(['INTRO', 'INTRO 2', 'VERSE', 'BREAK', 'DROP']);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();

  // Un nom tiré sur la fin : elle y va, et on la montre encore.
  const loin = async (de: string, vers: string, u: number): Promise<number> => {
    const [p, q] = [await b.ou(de), await b.ou(vers)];
    return q.x + q.l * u - p.mx;
  };
  await b.cliquer('section 0');
  await enUneFois(b, 'ranger', async () => b.tirer('section 0', await loin('section 0', 'section 2', 0.95), 4));
  expect(await noms(b)).toEqual(['VERSE', 'BREAK', 'INTRO', 'DROP']);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  // En tenant ⌥ : sa copie y va.
  await enUneFois(b, '⌥ et tirer', async () => b.tirer('section 0', await loin('section 0', 'section 2', 0.95), 4, { alt: true })); // prettier-ignore
  expect(await noms(b)).toEqual(['INTRO', 'VERSE', 'BREAK', 'INTRO 2', 'DROP']);
  expect(await section(b)).toBe(3);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  // Lâchée sur elle-même, ou Échap en route : rien.
  await b.tirer('section 1', 6, 0);
  const q = await b.ou('section 1');
  await b.souris('mousePressed', q.mx, q.my);
  for (const dx of [20, 90, 160]) await b.souris('mouseMoved', q.mx + dx, q.my);
  await b.image();
  await photo(b, 'ranger');
  await b.frapper('Escape');
  await b.souris('mouseMoved', q.mx + 170, q.my);
  await b.souris('mouseReleased', q.mx + 170, q.my);
  expect(await morceau(b)).toBe(avant);

  await enUneFois(b, 'nommer', async () => {
    await b.cliquer('section 2', { fois: 2 });
    await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: 'Bridge' } });
    await b.image();
    await photo(b, 'nommer');
    await b.frapper('Enter');
  });
  expect(await noms(b)).toEqual(['INTRO', 'VERSE', 'Bridge', 'DROP']);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();

  // Le bord : douze mesures de plus, un seul « défaire » ; par le nombre, puis le long de la carte.
  for (const bord of ['mesures 1', 'bord 1'])
    await enUneFois(b, bord, () => b.tirer(bord, 60, 0)).then(async () => {
      expect((await mesures(b))[1]).toBeGreaterThan(18);
      expect((await mesures(b)).toSpliced(1, 1)).toEqual([8, 8, 16]);
      await b.app.page(`(${A}.annuler(), null)`);
      await b.image();
    });
  expect(await morceau(b)).toBe(avant);

  // Une case sur une autre : elle y joue la même chose, et le silence se copie aussi.
  const p0 = await projet(b);
  const places = p0.places;
  const rang = places.findIndex((t) => caseDuBras(p0, 0, t)?.joue !== caseDuBras(p0, 3, t)?.joue);
  expect(rang).toBeGreaterThanOrEqual(0);
  const t = places[rang] ?? 0;
  for (const [de, vers] of [
    [0, 3],
    [3, 0],
  ] as const) {
    // prettier-ignore
    await enUneFois(b, `case ${de} sur ${vers}`, async () => b.tirer(`case ${rang + 1}.${de}`, await loin(`case ${rang + 1}.${de}`, `case ${rang + 1}.${vers}`, 0.5), 0)); // prettier-ignore
    const p = await projet(b);
    expect(caseDuBras(p, vers, t)).toEqual(caseDuBras(p0, de, t));
    for (const autre of places) if (autre !== t) expect(caseDuBras(p, vers, autre)).toEqual(caseDuBras(p0, vers, autre)); // prettier-ignore
    await b.app.page(`(${A}.annuler(), null)`);
    await b.image();
  }

  // Un son amené d'ailleurs : son bras s'éclaire, et la carte dit où on l'a lâché. Hors d'elle, elle n'y touche pas.
  const [vide, la] = [await b.app.page<[number, number]>(`(() => { const e = ${ICI}.ecran, z = e.zones.find((x) => x.nom === 'carte, les noms'); return [(z.x - 60) * e.place.s, (z.y + 9) * e.place.s]; })()`), await b.ou('case 2.2')]; // prettier-ignore
  const tirer = `(window.lache = null, ${C}.tire = { sorte: 'son', dessiner() {}, lacher: (x) => (window.lache = x) }, null)`;
  await b.souris('mousePressed', ...vide);
  await b.app.page(tirer);
  await b.souris('mouseMoved', la.mx, la.my);
  await b.image();
  expect(await b.app.page(`${ICI}.carte.vise`)).toEqual({ section: 2, tranche: places[1] });
  await photo(b, 'un-son');
  await b.souris('mouseReleased', la.mx, la.my);
  expect(await b.app.page(`[window.lache, ${C}.tire, ${ICI}.carte.vise]`)).toEqual([{ section: 2, tranche: places[1] }, null, null]); // prettier-ignore
  await b.souris('mousePressed', ...vide);
  await b.app.page(tirer);
  await b.souris('mouseReleased', ...vide);
  expect(await b.app.page(`[window.lache, ${C}.tire !== null]`)).toEqual([null, true]);
  await b.app.page(`(${C}.tire = null)`);
  expect(await morceau(b)).toBe(avant);

  // Le clic droit.
  const joue = caseDuBras(p0, 0, t)?.joue === true;
  await enUneFois(b, 'la taire, la rendre', () => menu(b, `case ${rang + 1}.0`, joue ? /SILENCE/ : /PLAY/));
  expect(caseDuBras(await projet(b), 0, t)?.joue).toBe(!joue);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  await enUneFois(b, 'couper', () => menu(b, 'case 1.1', /CUT HERE · BAR 5/, 4.5 / 17));
  expect(await mesures(b)).toEqual([8, 4, 12, 8, 16]);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  // À sa deuxième mesure, INTRO n'est plus au début de ses boucles ; rien n'y peut quand les sections repartent sous une phrase
  // plus longue qu'elles : la ligne le dit, entier.
  await b.app.page(`(${A}.regler({ tranche: 255, rang: 0, id: 'morceau.repart' }, 1), ${A}.regler({ tranche: 255, rang: 0, id: 'accord.duree' }, 5), null)`); // prettier-ignore
  await b.image();
  await enUneFois(b, 'couper ailleurs', () => menu(b, 'section 0', /CUT HERE/));
  for (const t of [TAILLES.petite, TAILLES.portable]) {
    await b.app.page(`(${A}.annuler(), null)`);
    await b.aLaTaille(t);
    await menu(b, 'section 0', /CUT HERE/);
    await b.image();
    // Ce que la toile écrit, pendant une image.
    const dits = await b.app.page<string[]>(`(() => {
      const { ecran } = ${ICI}, v = ecran.toile.crayon, finir = v.finir, l = [];
      v.finir = function () { l.push(...v.textes.map((m) => String(m.s).trim())); return finir.call(v); };
      try { ecran.rangees = ''; ecran.image(); } finally { v.finir = finir; }
      return l;
    })()`);
    await photo(b, `ailleurs-${t[0]}`);
    expect.soft(dits, `${t[0]}`).toContain('INTRO 2: ITS LOOP MOVED');
  }
  for (let i = 0; i < 3; i++) await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  expect(await morceau(b)).toBe(avant);
  await enUneFois(b, 'retirer', () => menu(b, 'section 1', /REMOVE/));
  expect(await noms(b)).toEqual(['INTRO', 'BREAK', 'DROP']);
  await b.app.page(`(${A}.annuler(), null)`);
  await b.image();
  for (const [mot, n] of [
    [/TWICE/, 32],
    [/HALF/, 8],
  ] as const) {
    // prettier-ignore
    await enUneFois(b, String(mot), () => menu(b, 'section 1', mot));
    expect((await mesures(b))[1]).toBe(n);
    await b.app.page(`(${A}.annuler(), null)`);
    await b.image();
  }
  expect(await morceau(b)).toBe(avant);
  expect(await b.plaintes()).toEqual([]);
});

it('en lecture : ce qui attend la barre se voit, et le moteur suit la section qu’on range, puis qu’on défait', async () => {
  const b = await ouvrir('compose-carte-lecture', 4, 5);
  await b.cliquer('section 1');
  await b.cliquer('lecture');
  await b.attendre('la section 1', `${L}.joue === 1`);
  // Au début d'une mesure, pour avoir le temps de la voir attendre.
  await b.attendre('le début d’une mesure', `${ICI}.magasin.position.pas_morceau % 16 < 3`);
  await b.cliquer('section 3');
  const attend = await b.app.page<{ section: number; temps: number } | null>(`${L}.attend`);
  await photo(b, 'attend');
  expect(attend?.section).toBe(3);
  await b.attendre('la section 3', `${L}.joue === 3 && ${L}.attend === null`);

  // Celle qui joue, tirée au début : on entend toujours la même, à son nouveau rang, et le « défaire » la ramène.
  const [p, q] = [await b.ou('section 3'), await b.ou('section 0')];
  await b.tirer('section 3', q.x + 4 - p.mx, 0);
  expect(await noms(b)).toEqual(['DROP', 'INTRO', 'VERSE', 'BREAK']);
  await b.attendre('elle joue au rang 0', `${L}.joue === 0`);
  expect(await section(b)).toBe(0);
  await b.app.page(`(window.rangs = new Set(), ${ICI}.magasin.entendre((m) => { if (m.type === 'deroule' && m.lecture === 1) window.rangs.add(m.scene); }), null)`); // prettier-ignore
  // Le moteur l'a dit au moins une fois à ce rang : sans cela, on n'aurait relevé que l'après.
  await b.attendre('elle joue au rang 0, relevée', 'window.rangs.has(0)');
  await b.app.page(`(${A}.annuler(), null)`);
  await b.attendre('elle est revenue au rang 3', `${L}.joue === 3`);
  await b.app.page('new Promise((ok) => setTimeout(ok, 2500))');
  // Jamais une autre, entre les deux : ni INTRO, ni VERSE.
  expect(await b.app.page('[...window.rangs].sort()')).toEqual([0, 3]);

  // Une copie d'une section d'avant la décale d'un rang : elle joue toujours.
  await menu(b, 'section 0', /DUPLICATE/);
  await b.attendre('la copie, à la barre', `${L}.joue === 1 && ${L}.attend === null`);
  expect(await noms(b)).toEqual(['INTRO', 'INTRO 2', 'VERSE', 'BREAK', 'DROP']);
  await photo(b, 'copie');
  expect(await b.plaintes()).toEqual([]);
});

it('trois mille gestes au hasard, dont un sur deux sur la carte : rien ne casse, tout se défait', async () => {
  const b = await ouvrir('compose-carte-hasard', 6, 8);
  const avant = await morceau(b);
  for (let i = 0; i < 3; i++) {
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 820) + i;
    // Une cible de la carte au hasard, et non toujours la même.
    const code = hasard(graine, 1000, 'la carte').replace(
      'C.find((x) => x.nom === "la carte")',
      '((l) => l[Math.floor(al() * l.length)])(C.filter((x) => /^(section|mesures|case|bord|une section|la sép|sous la)/.test(x.nom)))',
    );
    expect(code).toContain('une section|');
    const r = await b.app.page<Bilan>(code);
    expect(r.erreurs, `graine ${graine}`).toEqual([]);
    expect(r.dehors, `graine ${graine}`).toEqual([]);
    expect(r.n).toBe(1000);
  }
  for (let i = 0; i < 60; i++)
    if (await b.app.page<boolean>(`(() => { for (let i = 0; i < 100; i++) { if (${A}.aAnnuler === null) return true; ${A}.annuler(); } return false; })()`)) break; // prettier-ignore
  expect(await morceau(b)).toBe(avant);
  expect(await b.plaintes()).toEqual([]);
});
