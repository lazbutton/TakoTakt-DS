// Un WAV posé sur une ligne (mac/PLAN-BATTERIE.md, S322), devant le vrai moteur : on tient deux fichiers sur la caisse, on
// lâche, ils jouent ; on taille, on retourne, on annule ; la boîte donne les autres formats ; ce qui n'est pas du son se dit
// et ne change rien ; enregistré et rouvert, l'export l'a. Une photo du portable, une du 27 pouces, à regarder.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

import { FUTS } from '../../src/interface/textes/futs';
import { FUTS_SAMPLE as T } from '../../src/interface/textes/futs-sample';
import { dureeDuSample, lireProjet, sonDuFut, type Projet } from '../../src/modele';
import { GRAND, lireWav } from './compo';
import { ouvrirFuts } from './futs';
import { MOTEUR } from './lancer';
import { BATTERIE, enTrames, s, toutFermer } from './parcours';

afterEach(toutFermer);

const [SNARE, HAT, OPEN, PERC] = [1, 2, 3, 6];

/** Un WAV de 16 bits en stéréo, à 44,1 kHz : un sinus qui meurt, après un dixième de seconde de silence. */
function wav(hz: number, secondes: number): Buffer {
  const [f, vide] = [44_100, 4410];
  const n = vide + Math.round(secondes * f);
  const o = Buffer.alloc(44 + 4 * n);
  o.write('RIFF', 0);
  o.writeUInt32LE(o.length - 8, 4);
  o.write('WAVEfmt ', 8);
  o.writeUInt32LE(16, 16);
  [1, 2].forEach((v, i) => o.writeUInt16LE(v, 20 + 2 * i));
  o.writeUInt32LE(f, 24);
  o.writeUInt32LE(4 * f, 28);
  [4, 16].forEach((v, i) => o.writeUInt16LE(v, 32 + 2 * i));
  o.write('data', 36);
  o.writeUInt32LE(4 * n, 40);
  for (let i = vide; i < n; i++) {
    const t = (i - vide) / f;
    const x = 24_000 * Math.exp((-5 * t) / secondes) * Math.sin(2 * Math.PI * hz * t);
    o.writeInt16LE(Math.round(x), 44 + 4 * i);
    o.writeInt16LE(Math.round(0.6 * x), 46 + 4 * i);
  }
  return o;
}

it('un WAV sur une ligne, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-sample');
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  const futDe = (p: Projet, i: number) => p.pistes[BATTERIE]?.futs[i];
  const nom = `document.querySelector('[data-nom-du-son] .nom')?.textContent`;
  const dit = (mot: string): Promise<unknown> =>
    f.attendre(`« ${mot} »`, `document.body.innerText.includes(${s(mot)})`);
  /** Des fichiers tenus au-dessus de cette ligne, puis lâchés : les événements que fait le Finder. */
  const tenir = (ligne: number, fichiers: Readonly<Record<string, Buffer>>): Promise<boolean> =>
    page(`(() => {
      const d = new DataTransfer();
      for (const [nom, o] of ${s(Object.entries(fichiers).map(([n, o]) => [n, o.toString('base64')]))})
        d.items.add(new File([Uint8Array.from(atob(o), (c) => c.charCodeAt(0))], nom));
      const r = document.querySelector('[data-depot]').getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + (r.height * ${ligne + 0.5}) / 8];
      const dire = (type) => {
        const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: d, clientX: x, clientY: y });
        document.elementFromPoint(x, y).dispatchEvent(e);
        return e.defaultPrevented;
      };
      window.lacher = () => dire('drop');
      return dire('dragover');
    })()`);
  const depart = await tout();

  // Tenus : les deux lignes s'éclairent et disent ce qu'elles joueront. Lâchés : ils y jouent, d'une annulation.
  expect(await tenir(SNARE, { 'snare_metal.wav': wav(330, 0.3), 'tss.wav': wav(5000, 0.1) })).toBe(true);
  await dit(T.ici([FUTS.nom(SNARE), FUTS.nom(HAT)]));
  await f.photo('sample-tenu-1440');
  await f.oublier();
  await page('window.lacher()');
  await f.attendre('le sample de la caisse', `${nom} === 'snare_metal'`);
  await f.attendre('la caisse sonne', `window.recus.some((m) => m.type === 'niveaux' && m.futs[${SNARE}] > -40)`);
  const pose = await tout();
  expect(sonDuFut(pose, BATTERIE, HAT)).toMatchObject({ nom: 'tss', sorte: 'sample' });
  const caisse = futDe(pose, SNARE)?.echantillon;
  expect([caisse?.frequence, caisse?.canaux]).toEqual([44_100, 2]);
  // Le silence du début est ôté, une milliseconde gardée.
  expect(caisse === undefined ? 0 : dureeDuSample(caisse)).toBeLessThan(310);
  expect(futDe(pose, 0)).toEqual(futDe(depart, 0));

  // Son onde est celle du moteur, à la place de la carte. Sa fin se tire, il se retourne ; tout s'annule.
  await f.attendre('son onde', `window.recus.some((m) => m.type === 'fut_onde' && m.crete > 0.2)`);
  await f.touche('ArrowLeft', { shiftKey: false }, '[data-bord=fin]');
  await f.cliquer('[data-aide=futs-sample-envers]');
  const taille = (await tout()).pistes[BATTERIE]?.futs[SNARE]?.reglages;
  expect(taille).toMatchObject({ 'fut_echantillon.fin': 99, 'fut_echantillon.sens': 1 });
  await f.releves(3);
  await f.photo('sample-1440');
  for (let i = 0; i < 3; i++) await f.annuler();
  expect((await tout()).pistes).toEqual(depart.pistes);

  // Par la boîte : les autres formats, chacun sur sa ligne, à partir du fût choisi.
  const source = join(f.dossier, 'source.wav');
  writeFileSync(source, wav(700, 0.25));
  const autres = (
    [
      ['cloche.aiff', ['-f', 'AIFF', '-d', 'BEI24']],
      ['souffle.m4a', ['-f', 'm4af', '-d', 'aac']],
      ['choc.flac', ['-f', 'flac', '-d', 'flac']],
    ] as const
  ).map(([n, options]) => {
    const vers = join(f.dossier, n);
    const r = spawnSync('afconvert', [source, vers, ...options], { encoding: 'utf8' });
    expect([n, r.status, r.stderr]).toEqual([n, 0, '']);
    return vers;
  });
  await f.cliquer(`[data-fut="${OPEN}"] .pad-du-fut`);
  await f.app.demander({ faire: 'dialogues', chemins: [autres.join('\n')] });
  await f.toucher(T.charger);
  await dit(T.jouent(3));
  const trois = await f.enregistrer();
  expect([OPEN, OPEN + 1, OPEN + 2].map((i) => sonDuFut(trois.projet, BATTERIE, i).nom)).toEqual([
    'cloche',
    'souffle',
    'choc',
  ]);
  for (const i of [OPEN, OPEN + 1, OPEN + 2]) {
    const e = futDe(trois.projet, i)?.echantillon;
    expect(e === undefined ? 0 : dureeDuSample(e), `${i}`).toBeGreaterThan(200);
  }
  // La page n'apprend aucun chemin : ni dans le morceau, ni à l'écran.
  expect(trois.texte).not.toContain(f.dossier);
  expect(await page('document.body.innerText')).not.toContain(f.dossier);

  // Ce qui n'est pas du son se dit, et ne change rien.
  for (const [fichier, octets, mot] of [
    ['notes.txt', Buffer.from('pas un son'.repeat(50)), T.refuses.illisible('notes.txt')],
    ['rien.wav', Buffer.alloc(0), T.refuses.vide('rien.wav')],
    ['coupe.wav', wav(300, 0.1).subarray(0, 30), T.refuses.illisible('coupe.wav')],
  ] as const) {
    await tenir(PERC, { [fichier]: octets });
    await page('window.lacher()');
    await dit(mot);
  }
  expect((await tout()).pistes).toEqual(trois.projet.pistes);

  // Rouvert, le morceau a ses samples ; l'export du moteur aussi : sans eux, il ne rend pas la même chose.
  await f.aLaTaille(...GRAND);
  await f.ouvrir(trois.chemin);
  await f.attendre('les samples', `document.querySelector('[data-fut="${OPEN}"] .son')?.textContent === 'cloche'`);
  await f.cliquer(`[data-fut="${OPEN}"] .pad-du-fut`);
  await f.attendre('son onde', `document.querySelector('[data-sample-du-fut]') !== null`);
  await f.releves(4);
  await f.photo('sample-2560');
  const rendre = (p: Projet, n: string): Buffer => {
    const vers = join(f.dossier, `${n}.wav`);
    const r = spawnSync(MOTEUR, ['--rendre', '-', vers, '--messages', '--mesures', '1'], {
      input: enTrames(p),
      encoding: 'utf8',
      maxBuffer: 1 << 26,
    });
    expect([r.status, r.stderr]).toEqual([0, '']);
    return readFileSync(vers);
  };
  const relu = lireProjet(readFileSync(trois.chemin, 'utf8'));
  const [un, sans] = [rendre(relu, 'un'), rendre(depart, 'sans')];
  expect(relu).toEqual(trois.projet);
  expect(un.equals(sans)).toBe(false);
  expect(lireWav(un).crete).toBeGreaterThan(-20);
  await f.sansReproche();
}, 300_000);
