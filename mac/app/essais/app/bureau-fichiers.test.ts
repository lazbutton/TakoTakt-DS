// FILES dans la banque du Mac, devant le vrai moteur et sous une vraie souris : un dossier fabriqué ici, choisi par le
// sélecteur ; un clic fait entendre sans écrire, BACK rend, DONE, Entrée et un double clic prennent d'un « défaire » ; les
// lettres cherchent ; CHOP coupe une boucle, KEYS fait un instrument de plusieurs notes, un fût prend un sample. Les
// dossiers choisis restent au même octet. Les photos : mac/build/bureau-photos/fichiers-…
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { aUnKit, ecrireProjet, lireProjet, sorteDe, sonDuFut, type Projet } from '../../src/modele';
import { LUE_PAR_L_IPHONE } from '../../src/modele/ecrire';
import { wav } from '../unitaires/futs-sons';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, s } from './parcours';

/** Le bord d’une section, sur la carte, se tire : plus étroit que 24 points à dessein. */
const BORD = /^bord \d+$/;

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await new Promise((ok) => setTimeout(ok, 250));
  await b.image();
  copyFileSync(await b.photo(`fichiers-${nom}`), join(PHOTOS, `fichiers-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const [BASSE, KIT] = [1, 4];
const F = 44_100;
const son = (secondes: number, g: (t: number) => number): number[] =>
  Array.from({ length: Math.round(F * secondes) }, (_, i) => g(i / F));
const note = (hz: number, secondes = 0.6) =>
  wav([son(secondes, (t) => 0.7 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-3 * t))], F);
/** Un coup à chaque croche, de hauteurs différentes : de quoi couper. */
const cassure = (tempo: number, mesures: number) =>
  wav([
    son((mesures * 240) / tempo, (t) => {
      const u = t % (30 / tempo);
      const k = Math.floor(t / (30 / tempo));
      return 0.8 * Math.sin(2 * Math.PI * (200 + 150 * (k % 5)) * u) * Math.exp(-u * 40);
    }),
  ]);

/** Le dossier choisi : deux sous-dossiers et un fichier à la racine, cinq cents en plus quand on le demande. */
function fabriquer(dossier: string, combien = 0): { readonly samples: string; readonly loops: string } {
  const [samples, loops] = [join(dossier, 'samples'), join(dossier, 'boucles')];
  const poser = (chemin: string, octets: Uint8Array): void => {
    mkdirSync(dirname(chemin), { recursive: true });
    writeFileSync(chemin, octets);
  };
  poser(join(samples, 'Notes', 'Bell A4.wav'), note(440));
  poser(join(samples, 'Notes', 'Bell C4.wav'), note(261.6));
  poser(
    join(samples, 'Coups', 'Clap 02.wav'),
    wav([son(0.2, (t) => (((t * 91_237) % 1) - 0.5) * Math.exp(-t * 20))], F),
  );
  poser(join(samples, 'Voix très longue du grenier de mamie au fond.wav'), note(196, 1.2));
  for (let i = 0; i < combien; i++) poser(join(samples, `Banc ${i % 12}`, `Banc_grain_${String(i).padStart(3, '0')}.wav`), note(300 + i, 0.05)); // prettier-ignore
  poser(join(loops, 'Break 120.wav'), cassure(120, 2));
  poser(join(loops, 'Quatre 140.wav'), cassure(140, 1));
  return { samples, loops };
}
/** Tout ce qu'il y a dans un dossier, avec ce que vaut chaque fichier : il ne doit pas bouger. */
function empreinte(racine: string): string {
  const voir = (d: string): string[] =>
    readdirSync(d)
      .toSorted()
      .flatMap((n) => {
        const c = join(d, n);
        return statSync(c).isDirectory()
          ? voir(c)
          : [`${c.slice(racine.length)} ${createHash('sha1').update(readFileSync(c)).digest('hex')}`];
      });
  return voir(racine).join('\n');
}

// Les clés rangées : une annulation les rend dans un autre ordre.
const range = `(_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v`;
const pistes = (b: BureauOuvert): Promise<string> => b.app.page(`JSON.stringify(${A}.projet.pistes, ${range})`);
const projetDe = (b: BureauOuvert): Promise<Projet> => b.app.page(`JSON.parse(JSON.stringify(${A}.projet))`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const fichiersVus = async (b: BureauOuvert): Promise<string[]> =>
  (await noms(b)).filter((n) => n.startsWith('fichier ')).map((n) => n.slice(8));
const essaye = (b: BureauOuvert): Promise<unknown> => b.attendre('un fichier s’entend', `${A}.essai !== null`);
const rendu = (b: BureauOuvert): Promise<unknown> => b.attendre('rien d’essayé', `${A}.essai === null`);
// La bande de COMPOSE ou la feuille : refermée, il ne reste ni l'une ni l'autre.
const fermee = (b: BureauOuvert): Promise<unknown> =>
  b.attendre('refermée', `${ICI}.bureau.feuille === null && !${ICI}.compose.banque`);
const rienDeTravers = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(BORD)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
async function ouvrir(nom: string, tranche = BASSE, combien = 0, taille: readonly [number, number] = TAILLES.portable) {
  const b = await ouvrirLeBureau(nom, taille, { lieu: 'compose' });
  const d = fabriquer(b.dossier, combien);
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
  await b.cliquer('la banque de sons');
  return { b, d };
}
/** FILES, le dossier choisi dans la boîte d'essai. */
async function choisir(b: BureauOuvert, dossier: string, sorte: 'SAMPLES' | 'LOOPS', premier: string): Promise<void> {
  await b.cliquer(`sorte ${sorte}`);
  await b.app.demander({ faire: 'dialogues', chemins: [dossier] });
  await b.cliquer('CHOOSE FOLDER');
  await b.ou(`fichier ${premier}`);
}
// Dans la bande de COMPOSE, FILES est derrière le mot des familles, et ouvre la feuille.
const versFiles = async (b: BureauOuvert): Promise<void> => {
  if ((await noms(b)).includes('les familles')) await b.cliquer('les familles');
  await b.cliquer('famille FILES');
  await b.ou('CHOOSE FOLDER');
};

describe('FILES dans la banque', () => {
  it('un clic fait entendre, BACK rend, DONE, Entrée et un double clic prennent ; les lettres cherchent', async () => {
    const { b, d } = await ouvrir('fichiers-banque', BASSE);
    await versFiles(b);
    await photo(b, 'vide');
    await choisir(b, d.samples, 'SAMPLES', 'Bell A4');
    const avant = empreinte(d.samples);
    const tout = await pistes(b);
    await photo(b, 'samples');
    await rienDeTravers(b);
    expect((await fichiersVus(b)).length).toBe(4);
    // Les sous-dossiers.
    await b.cliquer('dossier NOTES');
    await b.attendre('les deux notes', `${ICI}.ecran.cibles.filter((q) => q.nom.startsWith('fichier ')).length === 2`);
    await b.cliquer('dossier ALL');
    // Un clic : on l'entend, rien n'est écrit.
    await b.cliquer('fichier Bell A4');
    await essaye(b);
    expect(await pistes(b)).toBe(tout);
    await photo(b, 'essai');
    await b.cliquer('BACK');
    await rendu(b);
    await fermee(b);
    expect(await pistes(b)).toBe(tout);
    // DONE prend, d'un seul « défaire ».
    await b.cliquer('la banque de sons');
    await versFiles(b);
    await b.cliquer('fichier Bell A4');
    await essaye(b);
    await b.cliquer('DONE');
    await fermee(b);
    await b.attendre('il est pris', `${A}.projet.pistes[${BASSE}].son.nom === 'Bell A4'`);
    await b.cliquer('défaire');
    await b.attendre('rendu', `JSON.stringify(${A}.projet.pistes, ${range}) === ${s(tout)}`);
    // Double clic.
    await b.cliquer('la banque de sons');
    await versFiles(b);
    await b.cliquer('fichier Bell C4', { fois: 2 });
    await fermee(b);
    await b.attendre('pris au double clic', `${A}.projet.pistes[${BASSE}].son.nom === 'Bell C4'`);
    // La banque rouvre, et FILES montre ses fichiers, celui du bras parmi eux : la bande de COMPOSE, elle, n'a pas FILES.
    await b.cliquer('la banque de sons');
    await versFiles(b);
    await b.ou('fichier Bell C4');
    await photo(b, 'rouverte');
    // Les lettres cherchent, Entrée prend, la flèche passe au voisin.
    for (const t of ['c', 'l', 'a']) await b.frapper(t);
    await b.attendre('un seul', `${ICI}.ecran.cibles.filter((q) => q.nom.startsWith('fichier ')).length === 1`);
    await b.frapper('ArrowRight');
    await essaye(b);
    await b.frapper('Enter');
    await fermee(b);
    await b.attendre('le clap', `${A}.projet.pistes[${BASSE}].son.nom === 'Clap 02'`);
    await rienDeTravers(b);
    expect(empreinte(d.samples)).toBe(avant);
    // Ce qui s'écrit est ce que l'iPhone sait lire, au même octet après relecture.
    const p = await projetDe(b);
    const ecrit = ecrireProjet(p);
    expect(ecrireProjet(lireProjet(ecrit))).toBe(ecrit);
    expect((JSON.parse(ecrit) as { version: number }).version).toBeLessThanOrEqual(LUE_PAR_L_IPHONE);
  });

  it('CHOP coupe un break qui se joue ; KEYS fait un instrument de deux notes', async () => {
    const { b, d } = await ouvrir('fichiers-chop', BASSE);
    await versFiles(b);
    await choisir(b, d.loops, 'LOOPS', 'Break 120');
    const avant = empreinte(d.loops);
    await b.cliquer('CHOP');
    await b.cliquer('fichier Break 120');
    await essaye(b);
    await photo(b, 'chop');
    await b.cliquer('DONE');
    await fermee(b);
    await b.attendre('des pas écrits', `Object.keys(${A}.projet.pistes[${BASSE}].pas).length > 4`);
    const p = await projetDe(b);
    expect(sorteDe(p, BASSE)).toBe('melodie');
    expect(p.pistes[BASSE]?.son.sample).toBeDefined();
    await photo(b, 'coupe');
    // L'Intro, la première section, tait la basse : le break se joue dans le Refrain.
    await b.app.page(`${ICI}.compose.choisir(2)`);
    await b.image();
    await b.frapper(' ');
    await b.attendre('il joue', `${A}.joue`);
    await b.sonne(BASSE);
    await b.frapper(' ');
    await b.attendre('à l’arrêt', `!${A}.joue`);
    // Tout le son, à la place des notes : le break se recoupe à la souris, chaque geste d'un « défaire ».
    await b.cliquer('tous les réglages');
    await b.cliquer('étape osc');
    await b.ou('geste parts');
    // Seize tranches déjà : SPLIT est éteint, et JOIN tant qu'on est sur la première. La seconde fois, EVEN en fait moitié moins.
    for (const geste of ['parts', 'parts', 'ajouter', 'oter', 'coups', 'melanger']) {
      const deja = await pistes(b);
      await b.cliquer(`geste ${geste}`);
      await b.attendre(`${geste} a changé le morceau`, `JSON.stringify(${A}.projet.pistes, ${range}) !== ${s(deja)}`);
    }
    await photo(b, 'recoupe');
    await rienDeTravers(b);
    const ecrit = ecrireProjet(p);
    expect(ecrireProjet(lireProjet(ecrit))).toBe(ecrit);
    expect((JSON.parse(ecrit) as { version: number }).version).toBeLessThanOrEqual(LUE_PAR_L_IPHONE);
    expect(empreinte(d.loops)).toBe(avant);
    // KEYS : les deux notes, TAKE.
    await b.cliquer('rendre les notes');
    await b.cliquer('la banque de sons');
    await versFiles(b);
    await choisir(b, d.samples, 'SAMPLES', 'Bell A4');
    await b.cliquer('KEYS');
    await b.cliquer('fichier Bell A4');
    await essaye(b);
    await photo(b, 'keys');
    await b.cliquer('prendre les touches');
    await fermee(b);
    await b.attendre('un instrument', `${A}.projet.pistes[${BASSE}].son.nom === 'Bell'`);
    await rienDeTravers(b);
  });

  it('un fût prend un sample, sans toucher les autres', async () => {
    const { b, d } = await ouvrir('fichiers-fut', KIT);
    await photo(b, 'kit');
    await b.cliquer('FILES');
    await choisir(b, d.samples, 'SAMPLES', 'Bell A4');
    await b.cliquer('choisir Snare');
    const tout = await pistes(b);
    await b.cliquer('fichier Clap 02');
    await essaye(b);
    expect(await pistes(b)).toBe(tout);
    await photo(b, 'fut');
    await b.cliquer('DONE');
    await fermee(b);
    await b.attendre('écrit', `JSON.stringify(${A}.projet.pistes, ${range}) !== ${s(tout)}`);
    const p = await projetDe(b);
    expect(aUnKit(p, KIT)).toBe(true);
    const sorts = Array.from({ length: 8 }, (_, f) => sonDuFut(p, KIT, f).sorte);
    expect(sorts.filter((x) => x === 'sample')).toHaveLength(1);
    await rienDeTravers(b);
  });

  it('un fichier lâché du Finder sur un bras : il le prend en SAMPLE, d’un « défaire » ; un kit, à son fût choisi', async () => {
    const b = await ouvrirLeBureau('fichiers-lache', TAILLES.petite, { lieu: 'compose' });
    const tout = await pistes(b);
    const octets = [...note(440)];
    const tenir = async (type: string, ligne: string, nom: string, quoi = octets): Promise<void> => {
      const q = await b.ou(ligne);
      await b.app.page(`(() => { const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File([new Uint8Array(${s(quoi)})], ${s(nom)}, { type: 'audio/wav' }));
        document.querySelector('.bureau canvas').dispatchEvent(new DragEvent(${s(type)}, { dataTransfer, bubbles: true, cancelable: true, clientX: ${q.mx}, clientY: ${q.my} })); })()`);
      await b.image();
    };
    await b.app.page(`${ICI}.bureau.choisir(0)`);
    await tenir('dragover', 'ligne 2', 'Cloche A4.wav');
    await photo(b, 'lache-dessus');
    expect(await pistes(b)).toBe(tout);
    await tenir('drop', 'ligne 2', 'Cloche A4.wav');
    await b.attendre('la basse le joue', `${A}.projet.pistes[${BASSE}].son.nom === 'Cloche A4'`);
    let p = await projetDe(b);
    expect([sorteDe(p, BASSE), p.pistes[BASSE]?.son.sample?.nom]).toEqual(['basse', 'Cloche A4']);
    expect(await b.app.page(`${A}.piste`)).toBe(BASSE);
    expect(Object.keys(p.pistes[BASSE]?.pas ?? {})).toEqual(Object.keys((JSON.parse(tout) as Projet['pistes'])[BASSE]?.pas ?? {})); // prettier-ignore
    await photo(b, 'lache-bras');
    await rienDeTravers(b);
    const ecrit = ecrireProjet(p);
    expect(ecrireProjet(lireProjet(ecrit))).toBe(ecrit);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    // Le kit : le fût qu'on y a choisi.
    await b.app.page(`(() => { ${ICI}.bureau.choisir(${KIT}); ${ICI}.futs.choisir(1); })()`);
    await tenir('dragover', 'ligne 5', 'Cloche A4.wav');
    await photo(b, 'lache-kit');
    await tenir('drop', 'ligne 5', 'Cloche A4.wav');
    await b.attendre('la caisse le joue', `${A}.projet.pistes[${KIT}].futs[1].echantillon?.nom === 'Cloche A4'`);
    p = await projetDe(b);
    expect(Array.from({ length: 8 }, (_, f) => sonDuFut(p, KIT, f).sorte).filter((x) => x === 'sample')).toHaveLength(
      1,
    );
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    // Ce qui n'est pas un son le dit, et ne change rien.
    await tenir('drop', 'ligne 2', 'lisez.txt', [1, 2, 3, 4]);
    await b.attendre('elle le dit', `${ICI}.briques.passage?.ecran === 'annonce-oups'`);
    expect(await pistes(b)).toBe(tout);
    await rienDeTravers(b);
  });

  it('cinq cents fichiers : la liste reste fluide', async () => {
    const { b, d } = await ouvrir('fichiers-cinq-cents', BASSE, 500, TAILLES.grande);
    await versFiles(b);
    await choisir(b, d.samples, 'SAMPLES', 'Banc_grain_000');
    await photo(b, 'cinq-cents');
    await rienDeTravers(b);
    // Le temps d'une image après une lettre, au pire des sept. Une machine chargée en fige une par moments, une liste trop
    // lourde l'est à chaque mot tapé : trois fois au plus, Échap entre deux.
    const pire = await b.app.page<number>(`(async () => {
      const taper = (key) => window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      const image = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      let mieux = Infinity;
      for (let i = 0; i < 3 && mieux >= 150; i++) {
        if (i > 0) { taper('Escape'); await image(); }
        let pire = 0;
        for (const t of 'grain 1') { const de = performance.now(); taper(t); await image(); pire = Math.max(pire, performance.now() - de); }
        mieux = Math.min(mieux, pire);
      }
      return mieux;
    })()`);
    console.log(`FILES, 500 fichiers : ${pire.toFixed(1)} ms au pire entre une lettre et l'image`);
    expect(pire).toBeLessThan(150);
    await b.attendre(
      'la recherche en trouve',
      `${ICI}.ecran.cibles.filter((q) => q.nom.startsWith('fichier ')).length > 20`,
    );
    await b.frapper('Escape');
    await b.rouler('défiler les fichiers', 200);
    await b.image();
    expect(await b.plaintes()).toEqual([]);
  });
});
