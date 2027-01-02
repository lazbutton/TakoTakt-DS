// Les accords par section (S822) devant le vrai moteur. Hors ligne : ce que dit la règle de chaque section est ce que rend le moteur, relevé
// en notes dans le son. Dans l'app, sous une vraie souris : chaque geste, un « défaire », et les autres sections à l'octet près. Les lois, sans
// fenêtre : essais/unitaires/compose-accords.test.ts. Les photos : mac/build/compose-photos/accords-….
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { lAccord } from '../../src/interface/bras/chords/loi';
import {
  bordDe,
  couper,
  ecrireDans,
  enA,
  regle as laRegle,
  reglerLAccord,
  tirerLeBord,
} from '../../src/interface/bureau/compose/accords/loi';
import { notesDe } from '../../src/interface/etat/accords';
import { appliquer, lesSections, prendreLaSuite, suiteDeLaScene, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';
import { MOTEUR } from './lancer';
import { morceauDesSections } from './morceau-des-sections';
import { auMorceauDe, enTrames, projetNu, regle } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(toutFermer);

// --- Hors ligne ---------------------------------------------------------------------------------------------------------

const TAUX = 48_000;
/** Le morceau entier, scène après scène, à gauche. */
async function rendre(projet: Projet, fichier: string): Promise<Float32Array> {
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32', '--deroule'], {
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let plaintes = '';
  moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
  moteur.stdin.end(enTrames(projet));
  const code = await new Promise<number | null>((ok, non) => {
    moteur.on('error', non);
    moteur.on('close', ok);
  });
  expect([code, plaintes]).toEqual([0, '']);
  const b = readFileSync(fichier);
  rmSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const deux = new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
  return deux.filter((_, i) => i % 2 === 0);
}
/** Les notes qu'on entend dans ce temps, d'une seconde, son attaque passée : à moins de vingt décibels de la plus forte. */
function lesNotes(x: Float32Array, temps: number): number[] {
  const [de, long] = [temps * TAUX + TAUX * 0.35, TAUX / 2];
  const forces = Array.from({ length: 48 }, (_, i) => {
    const w = (2 * Math.PI * 440 * 2 ** ((48 + i - 69) / 12)) / TAUX;
    let [re, im] = [0, 0];
    for (let k = 0; k < long; k++) {
      const v = (x[de + k] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / long));
      re += v * Math.cos(w * k);
      im += v * Math.sin(w * k);
    }
    return Math.hypot(re, im);
  });
  const haut = Math.max(...forces);
  return forces.flatMap((f, i) => (f > haut / 10 ? [48 + i] : []));
}
const faire = (p: Projet, o: Operation | null | undefined): Projet => (o ? appliquer(p, o).projet : p);
const NOMS = ['INTRO', 'VERSE', 'BREAK', 'DROP'];

it(
  'ce que dit la règle est ce que joue le moteur, relevé en notes, d’une section à l’autre',
  { timeout: 120_000 },
  async () => {
    // Un accord plaqué à chaque temps, d'un sinus par note ; une seconde par temps.
    const mesures = [1, 2, 1, 2];
    let p = projetNu(
      auMorceauDe('morceau.tempo', 60),
      auMorceauDe('morceau.nb_accords', 2),
      ...[0, 1].flatMap((k) => [auMorceauDe('accord.duree', 2, k), auMorceauDe('accord.fondamentale', 5 * k, k), auMorceauDe('accord.qualite', 0, k)]), // prettier-ignore
      auMorceauDe('morceau.nb_scenes', 4),
      ...mesures.map((m, k) => auMorceauDe('scene.cycle', m, k)),
      ...NOMS.map((nom, rang): Operation => ({ op: 'nommer', cible: { quoi: 'scene', rang }, nom })),
      regle(0, 'osc1.onde', reglage('osc1.onde').choix.indexOf('Sine')),
      ...[0, 4, 8, 12].flatMap((k) => [regle(0, 'pas.actif', 1, k), regle(0, 'pas.duree', 4, k)]),
    );
    const DOSSIER = join(BUILD, 'essais-app');
    mkdirSync(DOSSIER, { recursive: true });
    const dit: string[] = [];
    /** Chaque temps du morceau : les notes de l'accord que la règle y met, et celles qu'on entend. */
    const comparer = async (quoi: string): Promise<string[]> => {
      const x = await rendre(p, join(DOSSIER, `compose-accords-${process.pid}.wav`));
      const parSection = lesSections(p).map(({ rang, debut, mesures: m, nom }) => {
        const r = laRegle(p, rang, 4);
        const q = enA(p, r.suite);
        const temps = Array.from({ length: 4 * m }, (_, t) => {
          const la = r.accords.find((a) => t % r.temps >= a.de && t % r.temps < a.a);
          const notes = lesNotes(x, 4 * debut + t);
          expect(notes, `${quoi} : ${nom}, temps ${t + 1}`).toEqual(
            [...notesDe(lAccord(q, la?.k ?? 0))].sort((a, b) => a - b),
          );
          return notes.join(' ');
        });
        return `${nom} : ${temps.join(' | ')}`;
      });
      dit.push(quoi, ...parSection, '');
      return parSection;
    };

    const depart = await comparer('tel quel');
    // VERSE : son deuxième accord change, se coupe, et un bord se tire. Les trois autres sonnent comme avant.
    p = faire(
      p,
      ecrireDans(p, 1, false, 1, reglerLAccord({ 'accord.fondamentale': 9, 'accord.qualite': 1 }))?.operation,
    );
    p = faire(p, ecrireDans(p, 1, false, 1, couper)?.operation);
    const bord = bordDe(p, 1, false, 1);
    p = faire(p, bord && tirerLeBord(p, 1, false, bord, -1)?.operation);
    const verse = await comparer('VERSE a les siens');
    expect([0, 2, 3].map((k) => verse[k])).toEqual([0, 2, 3].map((k) => depart[k]));
    expect(verse[1]).not.toBe(depart[1]);
    // DROP prend ceux de VERSE.
    p = faire(p, prendreLaSuite(p, 1, 3));
    const drop = await comparer('DROP prend ceux de VERSE');
    expect(drop[3]?.split(' : ')[1]).toBe(verse[1]?.split(' : ')[1]);
    expect([0, 1, 2].map((k) => drop[k])).toEqual([0, 1, 2].map((k) => verse[k]));
    // ALSO IN : VERSE et DROP changent ensemble, pas INTRO ni BREAK.
    p = faire(p, ecrireDans(p, 3, true, 0, reglerLAccord({ 'accord.fondamentale': 2 }))?.operation);
    const aussi = await comparer('ALSO IN, de DROP à VERSE');
    expect([0, 2].map((k) => aussi[k])).toEqual([0, 2].map((k) => depart[k]));
    expect(aussi[1]).not.toBe(drop[1]);
    expect([0, 1, 2, 3].map((k) => suiteDeLaScene(p, k))).toEqual([0, 1, 0, 1]);
    writeFileSync(join(BUILD, 'compose-accords.txt'), dit.join('\n'));
  },
);

// --- Dans l'app -----------------------------------------------------------------------------------------------------------

const [A, C, L] = [`${ICI}.atelier`, `${ICI}.compose`, `${ICI}.lecture`];
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-accords-${nom}`), join(PHOTOS, `accords-${nom}.png`));
const attendre = (b: BureauOuvert, ms: number): Promise<unknown> =>
  b.app.page(`new Promise((ok) => setTimeout(() => ok(true), ${ms}))`);
/** Le morceau, clés rangées : un « défaire » les rend dans un autre ordre. */
const RANGER = `(x) => JSON.stringify(x, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`; // prettier-ignore
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app.page(`(${RANGER})([${A}.projet.morceau, ${A}.projet.pistes])`);
/** Ce que porte chaque section : sa scène, et les accords de sa suite. */
const sections = (b: BureauOuvert): Promise<string[]> =>
  b.app
    .page(`Array.from({ length: 4 }, (_, s) => { const m = ${A}.projet.morceau, q = m.scenes[s].reglages['scene.suite'] ?? 0;
    return (${RANGER})([m.scenes[s], m.accords.slice(q * 16, q * 16 + 16)]); })`);
const suites = (b: BureauOuvert): Promise<number[]> =>
  b.app.page(`Array.from({ length: 4 }, (_, s) => ${A}.projet.morceau.scenes[s].reglages['scene.suite'] ?? 0)`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
/** Ce geste change VERSE seule ; un « défaire » rend tout, à l'octet près. */
async function chezVerse(b: BureauOuvert, quoi: string, geste: () => Promise<unknown>): Promise<void> {
  const [avant, avantS] = [await morceau(b), await sections(b)];
  await geste();
  await b.image();
  const apres = await sections(b);
  expect(
    [0, 2, 3].map((k) => apres[k]),
    quoi,
  ).toEqual([0, 2, 3].map((k) => avantS[k]));
  expect(apres[1], quoi).not.toBe(avantS[1]);
  await b.app.page(`(${A}.annuler(), null)`);
  expect(await morceau(b), `${quoi}, défait`).toBe(avant);
  await b.image();
}
/** Le détecteur ne lit que la toile du fond : ce qui s'ouvre devant la cache. Chacune a le sien, et ne juge que ses cibles et ses mots. */
const DERRIERE = DETECTEUR.replaceAll('ecran.posees.values()', '[...ecran.posees.values()].filter((p) => p.z.dessus !== true)'); // prettier-ignore
const DEVANT = DETECTEUR.replaceAll(
  'ecran.posees.values()',
  '[...ecran.posees.values()].filter((p) => p.z.dessus === true)',
)
  .replace('const T = ecran.toile', 'const T = ecran.claire')
  .replaceAll("ecran.rangees = ''", "ecran.rangees = ecran.rangeesDevant = ''")
  .replace('window.releverLesMots', 'window.releverDevant');
const DEUX = `(${DERRIERE}, ${DEVANT}, null)`;
/** Ce qui ne va pas dans ce qu'on lit et ce qu'on touche, pour mes pièces ; les autres ont leur essai. « ouvert » : un panneau l'est. */
async function relever(b: BureauOuvert, quoi: string, ouvert = true): Promise<string[]> {
  const miennes = (l: readonly string[]): string[] =>
    l.filter((x) => /accord|harmonie|tonalit|degré|couleur|sorte|fondamentale|LINK|ANY|IN KEY|TAP|ici|autres/.test(x));
  const fond = await b.app.page<Releve>('window.releverLesMots()');
  const devant = await b.app.page<Releve>('window.releverDevant()');
  // Il lit bien ce qui est ouvert : sans cela, il ne trouverait jamais rien.
  if (ouvert) expect(devant.combien, quoi).toBeGreaterThan(6);
  return [...fond.mots, ...devant.mots, ...miennes([...fond.cibles, ...fond.cadres, ...devant.cadres])].map(
    (x) => `${quoi} : ${x}`,
  );
}
const ouvrir = (nom: string, taille: readonly [number, number] = TAILLES.portable, finesse = 1) =>
  ouvrirLeBureau(nom, taille, { lieu: 'compose', projet: morceauDesSections(4, 5), finesse });

describe('la règle et la ligne HARMONY, à la souris', () => {
  it('ouvrir, poser, tirer un bord, ajouter, couper, ôter, relier : VERSE seule change, et un « défaire » chacun', async () => {
    const b = await ouvrir('compose-accords-gestes');
    await b.app.page(`(${DEUX}, ${C}.choisir(1, 1), null)`);
    await b.image();
    const tout = await morceau(b);
    // Ouvrir, lire, changer de façon : rien ne s'écrit.
    // (Le deuxième n'est pas dans la gamme : il s'ouvrirait parmi tous les accords.)
    await b.cliquer('accord 1');
    expect(await b.app.page(`${C}.accord`)).toBe(0);
    await b.cliquer('ANY CHORD');
    await b.cliquer('IN KEY');
    await b.cliquer('aussi dans les autres');
    await b.cliquer('seulement ici');
    expect(await morceau(b)).toBe(tout);
    await attendre(b, 700);
    await photo(b, 'ouvert');

    const ouvert = (k: number) => async (): Promise<void> => {
      if ((await b.app.page(`${C}.accord`)) !== k - 1) await b.cliquer(`accord ${k}`);
    };
    for (const [nom, geste] of [
      ['degré 5', () => b.cliquer('degré 5')],
      ['couleur', () => b.cliquer('couleur 7TH')],
      ['BEATS', () => b.tirer('réglage accord.duree', 60, 0)],
      ['INVERT', () => b.tirer('réglage accord.renversement', 60, 0)],
      ['SPREAD', () => b.tirer('réglage accord.voicing', 60, 0)],
      ['OCTAVE', () => b.tirer('réglage accord.octave', 60, 0)],
      ['SPLIT', () => b.cliquer('couper l’accord')],
      ['LINK', () => b.cliquer('LINK')],
      ['REMOVE', () => b.cliquer('ôter l’accord')],
      ['Suppr', () => b.frapper('Backspace')],
    ] as const) {
      await ouvert(1)();
      await chezVerse(b, nom, geste);
    }
    await ouvert(1)();
    await b.cliquer('ANY CHORD');
    await chezVerse(b, 'une sorte', () => b.cliquer('sorte mMaj7'));
    // Un clic ailleurs le referme ; Échap aussi.
    await b.app.page(`(${C}.accord = null, null)`);
    await b.cliquer('accord 3');
    await b.cliquer('case 3.1');
    expect(await b.app.page(`${C}.accord`)).toBe(null);
    await b.cliquer('accord 3');
    await b.frapper('Escape');
    expect(await b.app.page(`${C}.accord`)).toBe(null);
    await chezVerse(b, '« + »', () => b.cliquer('un accord de plus'));
    await b.app.page(`(${C}.accord = null, null)`);
    await b.image();
    const q = await b.ou('bord de l’accord 3');
    await chezVerse(b, 'le bord', () => b.tirer('bord de l’accord 3', -90, 0));
    expect(q.mx).toBeGreaterThan(0);

    // ALSO IN : elles changent ensemble, et la carte les éclaire.
    await b.cliquer('accord 1');
    await b.cliquer('aussi dans les autres');
    await attendre(b, 400);
    await photo(b, 'aussi');
    await b.cliquer('degré 4');
    expect(await suites(b)).toEqual([0, 0, 0, 0]);
    await b.app.page(`(${A}.annuler(), null)`);
    expect(await morceau(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });

  it('HARMONY : cliquer montre, tirer une ligne sur une autre section lui donne ses accords ; la tonalité s’ouvre sur place', async () => {
    const b = await ouvrir('compose-accords-harmonie');
    await b.app.page(`(${DEUX}, ${C}.choisir(1, 1), null)`);
    await b.image();
    await b.cliquer('accord 1');
    await b.cliquer('degré 6');
    await b.frapper('Escape');
    expect(await suites(b)).toEqual([0, 1, 0, 0]);
    const avant = await morceau(b);
    const [p, v] = [await b.ou('harmonie 1'), await b.ou('harmonie 3')];
    await b.souris('mousePressed', p.mx, p.my);
    for (let i = 1; i <= 6; i++) await b.souris('mouseMoved', p.mx + ((v.mx - p.mx) * i) / 6, p.my + 6);
    await b.image();
    expect(await b.app.page(`${ICI}.carte.vise?.section`)).toBe(3);
    await photo(b, 'tirer');
    await b.souris('mouseReleased', v.mx, p.my + 6);
    await b.image();
    expect([await suites(b), await b.app.page(`${C}.tire`)]).toEqual([[0, 1, 0, 1], null]);
    await attendre(b, 300);
    await photo(b, 'donne');
    await b.app.page(`(${A}.annuler(), null)`);
    expect(await morceau(b)).toBe(avant);
    // Lâchée à côté : rien.
    await b.tirer('harmonie 1', -300, 300);
    expect([await morceau(b), await b.app.page(`${C}.tire`)]).toEqual([avant, null]);
    await b.cliquer('harmonie 2');
    expect(await b.app.page(`${C}.section`)).toBe(2);

    await b.cliquer('la tonalité, sous la barre');
    await attendre(b, 700);
    expect(await relever(b, 'la tonalité')).toEqual([]);
    await photo(b, 'tonalite');
    for (const id of ['morceau.tonique', 'morceau.mode', 'morceau.swing']) {
      await b.tirer(`réglage ${id}`, 45, 0);
      // Si, tout en haut de sa course, ne monte plus.
      if ((await morceau(b)) === avant) await b.tirer(`réglage ${id}`, -45, 0);
      expect(await morceau(b), id).not.toBe(avant);
      await b.app.page(`(${A}.annuler(), null)`);
      expect(await morceau(b), id).toBe(avant);
    }
    expect(await noms(b)).toContain('TAP');
    await b.frapper('Escape');
    await b.frapper('Escape');
    expect(await noms(b)).not.toContain('TAP');
    // Celle de la barre l'ouvre ici aussi, sans quitter la page.
    await b.cliquer('la tonalité');
    expect([await b.app.page(`${ICI}.bureau.lieu`), (await noms(b)).includes('TAP')]).toEqual(['compose', true]);
    expect(await b.plaintes()).toEqual([]);
  });
});

it('à l’œil, aux trois tailles ; et ce que coûte une image, en lecture, à 2560 × 1440', async () => {
  const b = await ouvrir('compose-accords-tailles', TAILLES.petite);
  await b.app.page(`(${DEUX}, ${C}.choisir(1, 1), null)`);
  await b.image();
  await b.cliquer('accord 1');
  await b.cliquer('degré 6');
  const ecarts: string[] = [];
  for (const taille of [TAILLES.petite, TAILLES.portable, TAILLES.grande]) {
    await b.aLaTaille(taille);
    await b.app.page(`(${C}.accord = null, null)`);
    await attendre(b, 800);
    ecarts.push(...(await relever(b, `la règle, ${taille[0]}`, false)));
    await photo(b, `regle-${taille[0]}`);
    for (const tous of [false, true]) {
      if ((await b.app.page(`${C}.accord`)) === null) await b.cliquer('accord 1');
      await b.cliquer(tous ? 'ANY CHORD' : 'aussi dans les autres').catch(() => undefined);
      await attendre(b, 800);
      ecarts.push(...(await relever(b, `${tous ? 'tous' : 'ouvert'}, ${taille[0]}`)));
      await photo(b, `${tous ? 'tous' : 'ouvert'}-${taille[0]}`);
    }
    await b.cliquer('IN KEY');
    expect(await b.hors()).toEqual([]);
  }
  expect(ecarts).toEqual([]);

  await b.app.page(`(${C}.accord = null, null)`);
  await b.aLaTaille(TAILLES.grande, 2);
  await b.cliquer('lecture');
  await b.attendre('la lecture', `${L}.joue !== null`);
  await attendre(b, 2000);
  const r = await b.app.page<{ fois: Record<string, number>; image: number; un: Record<string, number> }>(`(async () => {
    const e = ${ICI}.ecran, lu = () => structuredClone(e.releve), siennes = ['HARMONY', 'la règle d’accords'];
    const de = lu(); await new Promise((ok) => setTimeout(ok, 1500)); const a = lu();
    const mesurer = ${MESURER}(e);
    const image = mesurer(() => {});
    const avant = lu(); mesurer(() => { e.rangees = e.rangeesDevant = ''; }); const apres = lu();
    return { image, fois: Object.fromEntries(siennes.map((k) => [k, a[k][0] - de[k][0]])),
      un: Object.fromEntries(siennes.map((k) => [k, +((apres[k][1] - avant[k][1]) / (apres[k][0] - avant[k][0])).toFixed(3)])) };
  })()`); // prettier-ignore
  writeFileSync(join(BUILD, 'compose-accords-image.txt'), `Cinq bras, quatre sections, 2560 × 1440, deux pixels par point : ${JSON.stringify(r)}\n`); // prettier-ignore
  await photo(b, 'lecture');
  expect(r.image).toBeLessThan(4);
  // Elles ne se refont qu'à un accord qui change, jamais à chaque image.
  for (const k of ['HARMONY', 'la règle d’accords']) expect(r.fois[k], k).toBeLessThan(25);
  expect(await b.plaintes()).toEqual([]);
});

it('seize sections, dont trois d’une mesure : aucun degré n’en touche un autre, et une ligne tirée va où l’on vise', async () => {
  let p = morceauDesSections(16, 5);
  for (const rang of [2, 7, 11]) p = faire(p, auMorceauDe('scene.cycle', 1, rang));
  // Huit accords d'un temps ou deux, dont des degrés larges : la ligne n'a pas la place de tous.
  p = faire(p, auMorceauDe('morceau.nb_accords', 8));
  for (let k = 0; k < 8; k++)
    p = [auMorceauDe('accord.duree', 1 + (k % 2), k), auMorceauDe('accord.fondamentale', (11 + 2 * k) % 12, k)].reduce(faire, p); // prettier-ignore
  const b = await ouvrirLeBureau('compose-accords-seize', TAILLES.petite, { lieu: 'compose', projet: p });
  await b.app.page(`(${DEUX}, ${C}.choisir(2, 1), null)`);
  const ecarts: string[] = [];
  const SIX = [TAILLES.petite, [1280, 800], TAILLES.portable, [1728, 1117], TAILLES.moyenne, TAILLES.grande] as const;
  for (const taille of SIX) {
    await b.aLaTaille(taille);
    await attendre(b, 600);
    const r = await b.app.page<Releve>('window.releverLesMots()');
    ecarts.push(...[...r.mots, ...r.cibles, ...r.cadres].filter((x) => /HARMONY|harmonie/.test(x)).map((x) => `${taille[0]} : ${x}`)); // prettier-ignore
    await photo(b, `seize-${taille[0]}`);
    // D'une section étroite à une autre, et au loin.
    for (const [de, vers] of [
      [2, 7],
      [7, 11],
      [0, 15],
      [11, 2],
    ] as const) {
      await b.cliquer(`harmonie ${de}`);
      const avant = await morceau(b);
      await b.cliquer('accord 1');
      await b.tirer('réglage accord.renversement', 30, 0);
      await b.app.page(`(${C}.accord = null, null)`);
      await b.image();
      const [d, v] = [await b.ou(`harmonie ${de}`), await b.ou(`harmonie ${vers}`)];
      await b.tirer(`harmonie ${de}`, v.mx - d.mx, 3);
      const lues = await b.app.page<number[]>(`Array.from({ length: 16 }, (_, s) => ${A}.projet.morceau.scenes[s].reglages['scene.suite'] ?? 0)`); // prettier-ignore
      const sienne = lues[de] ?? 0;
      expect([taille[0], de, lues.flatMap((x, k) => (x === sienne ? [k] : []))]).toEqual([taille[0], de, [de, vers].sort((x, y) => x - y)]); // prettier-ignore
      await b.app.page(`(${A}.annuler(), ${A}.annuler(), null)`);
      expect(await morceau(b), `${taille[0]}, ${de} vers ${vers}`).toBe(avant);
      await b.image();
    }
  }
  expect(ecarts).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});
