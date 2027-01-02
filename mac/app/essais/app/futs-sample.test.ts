// Un fichier de son posé sur une ligne, devant le vrai moteur (mac/PLAN-BATTERIE.md, S322), en un seul essai court : un WAV
// du Finder éclaire la ligne visée, puis s'y joue ; un MP3, un M4A, un FLAC et un AIFF d'un coup prennent les suivantes,
// d'une annulation ; ce qui n'est pas du son donne un mot et ne change rien ; « Load a sample… » passe par une boîte ; ses
// bords se tirent ; « Keep » garde ses molettes, et ‹ › le reprennent ; Shape montre le sien ; la feuille Exporter le joue. Comment il se taille : unitaires/futs-fichier.test.ts. Deux photos, à regarder :
// mac/build/essais-app/futs-sample-<pid>/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { dureeDuSample } from '../../src/interface/ecrans/batterie/sample';
import { CLE_DES_FUTS } from '../../src/interface/ecrans/batterie/miens';
import { FUTS_FORME } from '../../src/interface/textes/futs-forme';
import { FUTS_LIGNES as LIGNES } from '../../src/interface/textes/futs-lignes';
import { FUTS_PANNEAU as PANNEAU } from '../../src/interface/textes/futs-panneau';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FUTS_SAMPLE as T } from '../../src/interface/textes/futs-sample';
import { reglage } from '../../src/gen/registre';
import { valeurParmi, type Fut } from '../../src/modele';
import { comparer } from '../captures/comparer';
import { aiff, FLAC, M4A, MP3, note, wav } from '../unitaires/futs-sons';
import { GRAND, ouvrirFuts } from './futs';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

it('des fichiers du Mac se posent sur les lignes, se taillent et s’entendent', async () => {
  const f = await ouvrirFuts('futs-sample');
  const dossier = join(f.dossier, 'sons');
  mkdirSync(dossier, { recursive: true });
  // Une queue qui meurt en trois dixièmes, comme une vraie caisse.
  const queue = (hz: number): number[] => note(0.4, { hz, silence: 0.05 }).map((x, i) => x * Math.exp(-i / 5000));
  const fichiers: Readonly<Record<string, Uint8Array>> = {
    'snare_metal_12.wav': wav([queue(210), queue(310)]),
    'un.mp3': MP3,
    'deux.m4a': M4A,
    'trois.flac': FLAC,
    'quatre.aiff': aiff([queue(180)], { bits: 24, frequence: 96_000 }),
    'hey_take_07.wav': wav([queue(420)]),
    'lisez.txt': new TextEncoder().encode('ce n’est pas du son'),
  };
  const chemins = Object.fromEntries(Object.keys(fichiers).map((nom) => [nom, join(dossier, nom)]));
  for (const [nom, octets] of Object.entries(fichiers)) writeFileSync(join(dossier, nom), octets);

  const page = <V>(js: string): Promise<V> => f.app.page<V>(js);
  const futs = async (): Promise<readonly Fut[]> => (await f.enregistrer()).projet.pistes[BATTERIE]?.futs ?? [];
  const noms = async (): Promise<(string | undefined)[]> => (await futs()).map((x) => x.echantillon?.nom);
  const annonce = (texte: string): Promise<unknown> =>
    f.attendre(texte, `document.querySelector('.annonces').innerText.includes(${s(texte)})`);
  /** De vrais fichiers, tenus au-dessus d'une ligne, puis lâchés si on le demande. */
  const poser = async (fut: number, noms: readonly string[], ...types: readonly string[]): Promise<void> => {
    const [x, y] = await page<[number, number]>(
      `((r) => [r.x + 300, r.y + r.height / 2])(document.querySelector('[data-fut="${fut}"]').getBoundingClientRect())`,
    );
    const data = { items: [], files: noms.map((n) => chemins[n]), dragOperationsMask: 1 };
    for (const type of types)
      await f.app.demander({ faire: 'commande', nom: 'Input.dispatchDragEvent', parametres: { type, x, y, data } });
  };

  // Tenu au-dessus de la caisse, il l'éclaire et le dit ; ailleurs, rien ; lâché, elle le joue.
  await poser(1, ['snare_metal_12.wav'], 'dragEnter', 'dragOver');
  await f.attendre('la ligne le dit', `document.querySelector('[data-depot]').innerText === ${s(T.joue(['Snare']))}`);
  await f.photo('sample-1440');
  await f.oublier();
  await poser(1, ['snare_metal_12.wav'], 'drop');
  await f.attendre('son onde', `document.querySelector('[data-sample]') !== null`);
  await f.attendre('la caisse', `window.recus.some((m) => m.type === 'niveaux' && m.futs[1] > -40)`);
  const [, caisse] = await futs();
  expect(caisse?.echantillon).toMatchObject({ nom: 'snare_metal_12', frequence: 44_100, canaux: 2 });
  expect(await f.fut()).toBe(1);

  // Quatre formats d'un coup, sur le charley et les trois lignes d'après.
  await poser(2, ['un.mp3', 'deux.m4a', 'trois.flac', 'quatre.aiff'], 'dragEnter', 'dragOver', 'drop');
  await f.attendre('les quatre', `document.querySelector('[data-fut="5"]').innerText.includes('quatre')`);
  expect(await noms()).toEqual([undefined, 'snare_metal_12', 'un', 'deux', 'trois', 'quatre', undefined, undefined]);
  for (const x of (await futs()).slice(2, 5)) {
    if (x.echantillon === undefined) throw new Error('pas de sample');
    expect(x.echantillon.frequence).toBe(44_100);
    // Deux dixièmes de son, le silence du début ôté ; un son comprimé en déborde un peu.
    expect(dureeDuSample(x.echantillon)).toBeGreaterThan(190);
    expect(dureeDuSample(x.echantillon)).toBeLessThan(260);
  }
  // À 96 kHz, il est ramené à 48.
  expect((await futs())[5]?.echantillon?.frequence).toBe(48_000);
  await f.annuler();
  expect(await noms()).toEqual([undefined, 'snare_metal_12', ...Array<undefined>(6).fill(undefined)]);

  // Un fichier qui n'est pas du son : un mot, et rien ne change.
  await poser(0, ['lisez.txt'], 'dragEnter', 'dragOver', 'drop');
  await annonce(T.pasDuSon('lisez'));
  expect((await noms())[0]).toBeUndefined();

  // « Load a sample… », dans le menu du son de Perc : deux fichiers d'un coup, pour lui et la ligne d'après.
  await f.souris('[data-fut="6"] .pad-du-fut');
  await f.app.demander({
    faire: 'dialogues',
    chemins: [[chemins['hey_take_07.wav'], chemins['snare_metal_12.wav']].join('\n')],
  });
  await f.cliquer('[data-aide="futs-son"]');
  await page(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.includes(${s(T.charger)})).click(), undefined`); // prettier-ignore
  await f.attendre('son nom', `document.querySelector('[data-nom-du-son]').innerText.includes('hey_take_07')`);
  await f.attendre('son onde', `document.querySelector('[data-bord=fin]') !== null`);
  expect((await noms()).slice(6)).toEqual(['hey_take_07', 'snare_metal_12']);

  // La fin se tire, au quart de sa course ; ⌘Z la rend. « Reverse » le joue à l'envers.
  const large = await page<number>(`document.querySelector('[data-sample]').clientWidth`);
  await f.souris('[data-bord=fin]', [-large / 4, 0]);
  const fin = async (): Promise<number> =>
    valeurParmi((await futs())[6]?.reglages ?? {}, reglage('fut_echantillon.fin'));
  expect(await fin()).toBeGreaterThan(70);
  expect(await fin()).toBeLessThan(80);
  await f.aLaTaille(...GRAND);
  await f.photo('sample-2560');
  await f.annuler();
  expect(await fin()).toBe(100);
  await f.cliquer('[data-aide="futs-sample-envers"]');
  expect(valeurParmi((await futs())[6]?.reglages ?? {}, reglage('fut_echantillon.sens'))).toBe(1);

  // « Keep » garde ce qu'on entend : Tune, tourné, est dans le sample rangé.
  await f.touche('ArrowUp', {}, '[data-huit="0"] [role=slider]');
  const accord = valeurParmi((await futs())[6]?.reglages ?? {}, reglage('fut_huit.accord'));
  expect(accord).toBeGreaterThan(0);
  await f.toucher(PANNEAU.keep);
  await f.attendre('gardé', `localStorage.getItem(${s(CLE_DES_FUTS)}) !== null`);
  const [garde] = await page<{ echantillon: { frequence: number } }[]>(`JSON.parse(localStorage.getItem(${s(CLE_DES_FUTS)}))`); // prettier-ignore
  expect(garde?.echantillon.frequence).toBe(Math.round(44_100 * 2 ** (accord / 12)));

  // Le fût passe à un son d'usine, et le sample s'en va ; ‹ › le retrouvent parmi les siens, Tune dedans et molettes au
  // repos. (« My drums » est à chaque fût : gardé sur Perc, il ne se montre que là.)
  const nom = `document.querySelector('[data-nom-du-son] .nom').textContent`;
  await f.toucher(PANNEAU.suivant);
  await f.attendre('un son d’usine', `${nom} !== 'hey_take_07'`);
  expect((await futs())[6]?.echantillon).toBeUndefined();
  // Ils sont rangés par leur place sur la carte, et le sien est à quelques sons de là : en arrière, on y revient.
  for (let i = 0; i < 20 && (await page<string>(nom)) !== 'hey_take_07'; i++) await f.toucher(PANNEAU.precedent);
  const repris = (await futs())[6];
  expect(repris?.echantillon?.frequence).toBe(garde?.echantillon.frequence);
  expect(valeurParmi(repris?.reglages ?? {}, reglage('fut_huit.accord'))).toBe(0);
  expect(valeurParmi(repris?.reglages ?? {}, reglage('fut_echantillon.sens'))).toBe(1);

  // Shape montre l'onde du sample qu'on entend : un second, sous les mêmes réglages, la change ; ⌘Z la rend.
  const dessin = `document.querySelector('[data-forme] .dessin canvas').toDataURL()`;
  /** Le dessin, une fois qu'il ne bouge plus depuis un quart de seconde. */
  const pose = (): Promise<string> =>
    page(`(async () => {
      let [avant, depuis] = ['', performance.now()];
      for (const debut = depuis; performance.now() - debut < 8000;) {
        await new Promise((ok) => setTimeout(ok, 40));
        const la = ${dessin};
        if (la !== avant) [avant, depuis] = [la, performance.now()];
        else if (performance.now() - depuis > 250) return la;
      }
      throw new Error('le dessin bouge encore');
    })()`);
  const image = (url: string): Buffer => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  /**
   * Combien de points s'y voient changés depuis ce dessin-là : aucun si c'est le même, des milliers si c'en est un
   * autre ; huit secondes pour y venir. Jamais les deux images octet par octet : d'une fois à l'autre, la carte
   * graphique ne lisse pas toujours un bord de la même façon, et personne ne le voit.
   */
  const changes = async (depuis: string, leMeme: boolean): Promise<number> => {
    for (const debut = Date.now(); ;) {
      const { differents } = comparer(image(await pose()), image(depuis));
      if ((leMeme ? differents === 0 : differents > 1000) || Date.now() - debut > 8000) return differents;
    }
  };
  await poser(6, ['hey_take_07.wav'], 'dragEnter', 'dragOver', 'drop');
  await f.attendre('le sample nu', `document.querySelector('[data-aide=futs-sample-envers]')?.ariaPressed === 'false'`);
  await f.cliquer('[data-aide="futs-loupe-forme"]');
  await f.attendre('Shape', `document.querySelector('[data-forme="6"] .dessin canvas') !== null`);
  const premier = await pose();
  // La première carte est celle du sample : son sens se choisit là, et s'entend.
  const carte = `document.querySelector('[data-forme] [data-couche=corps]')`;
  expect(await page<string>(`${carte}.querySelector('.nom b').innerText`)).toBe(FUTS_FORME.leSample);
  await f.photo('sample-shape');
  await page(`[...${carte}.querySelectorAll('[role=radio]')].at(-1).click(), undefined`);
  expect(valeurParmi((await futs())[6]?.reglages ?? {}, reglage('fut_echantillon.sens'))).toBe(1);
  expect(await changes(premier, false)).toBeGreaterThan(1000);
  await f.annuler();
  expect(await changes(premier, true)).toBe(0);
  const avant = (await futs())[6]?.reglages;
  await poser(6, ['snare_metal_12.wav'], 'dragEnter', 'dragOver', 'drop');
  await f.attendre('le second', `${nom} === 'snare_metal_12'`);
  expect((await futs())[6]?.reglages).toEqual(avant);
  expect(await changes(premier, false)).toBeGreaterThan(1000);
  await f.annuler();
  await f.attendre('le premier', `${nom} === 'hey_take_07'`);
  expect(await changes(premier, true)).toBe(0);
  await f.touche('Escape');
  await f.attendre('les lignes', `document.querySelector('[data-forme]') === null`);

  // L'export par sa feuille, la caisse seule : c'est le sample qu'on y entend, un sinus de 210 Hz à gauche.
  await f.souris('[data-fut="1"] .pad-du-fut');
  await f.toucher(LIGNES.seul('Snare'));
  await f.touche('e', { metaKey: true });
  await f.feuille('exporter');
  await f.cliquer('[data-choix=boucle]');
  await f.attendre('où', `document.querySelector('[data-chemin]').innerText !== ''`);
  await page(`[...document.querySelectorAll('[data-feuille] button')].findLast((b) => b.innerText.trim() === ${s(EXPORTER.exporter)}).click()`); // prettier-ignore
  await f.attendre('l’export', `window.recus.some((m) => m.type === 'export_fini')`, 60_000);
  const [fini] = await f.recus('export_fini');
  expect(fini).toMatchObject({ ok: 1 });
  await f.feuille(null);
  const o = readFileSync(fini?.chemin ?? '');
  const la = o.indexOf('data') + 8;
  const gauche = Array.from(
    { length: Math.floor((o.length - la) / 6) },
    (_, i) => o.readIntLE(la + 6 * i, 3) / 2 ** 23,
  );
  const haut = gauche.reduce((m, x, i) => (Math.abs(x) > Math.abs(gauche[m] ?? 0) ? i : m), 0);
  expect(Math.abs(gauche[haut] ?? 0)).toBeGreaterThan(0.05);
  const dixieme = gauche.slice(haut, haut + 4800);
  const tours = dixieme.filter((x, i) => x >= 0 && (dixieme[i - 1] ?? 0) < 0).length;
  expect(tours).toBeGreaterThanOrEqual(20);
  expect(tours).toBeLessThanOrEqual(22);

  // La page n'a appris aucun chemin.
  expect(await page<boolean>(`document.body.innerText.includes(${s(dossier)})`)).toBe(false);
  expect(JSON.stringify((await f.enregistrer()).projet)).not.toContain(dossier);
  await f.sansReproche();
});
