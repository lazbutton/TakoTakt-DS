// LOOP de l'iPhone debout devant le vrai moteur (S534), sous de vrais doigts : attraper ce qui vient de passer, trop tôt et à
// l'arrêt ; la boucle retombe où on l'a entendue, et le fichier rouvert sur le Mac rend le même son ; déplacer, tirer,
// mélanger, retourner ; changer de type et revenir ; quatre mille gestes au hasard ; les photos.
// Les photos : mac/build/bras-photos/boucle-…
import { execFile } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { compiler, estUneBoucle, lireProjet, poidsDesSamples, type Operation, type Projet } from '../../src/modele';
import { ETAT, hasard, IPHONES, ouvrirLesBras, toutFermerLesCoques, type Bilan, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { ARPEGE, BASSE, BATTERIE, laDemoReprise, projetNu, regle } from './parcours';

afterEach(toutFermerLesCoques);

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const PHOTOS = join(BUILD, 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `boucle-${nom}.png`));
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore

const A = `${ETAT}.atelier`;
const places = (b: BrasOuverts): Promise<number[]> => b.page(`${A}.places`);
const muets = (b: BrasOuverts): Promise<boolean[]> =>
  b.page(`${A}.places.map((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0)`);
/** La tranche que joue chacune des huit cases de A et B ; −1 : aucune. */
const cases = (b: BrasOuverts, tranche: number): Promise<number[]> =>
  b.page(`[0, 1, 2, 3, 4, 5, 6, 7].map((j) => ${A}.projet.pistes[${tranche}].futs.findIndex((f) => f.frappes[j * 4]?.reglages['frappe.actif'] === 1))`); // prettier-ignore

/** Lit, et attend d'être dans cette mesure (à partir de 0), pas à son bord. */
async function lireJusqua(b: BrasOuverts, mesure: number): Promise<void> {
  if (!(await b.page<boolean>(`${A}.joue`))) await b.toucher('lecture');
  await b.attendre(`la mesure ${mesure}`, `${ETAT}.magasin.position?.pas_morceau > ${mesure * 16 + 2}`);
}
/** Ajoute une boucle : la dernière place. Rend sa tranche. */
async function attraper(b: BrasOuverts, mesure = 2): Promise<number> {
  const n = (await places(b)).length;
  await lireJusqua(b, mesure);
  await b.toucher('un bras de plus');
  // Le temps entre le toucher et le bras, et la plus longue des images pendant ce temps.
  await b.page(`(() => { const de = performance.now(), n = ${n}; let avant = de, pire = 0;
    const image = (t) => { pire = Math.max(pire, t - avant); avant = t;
      if (${A}.places.length > n) window.priseEn = [performance.now() - de, pire]; else requestAnimationFrame(image); };
    requestAnimationFrame(image); })()`);
  await b.toucher('type boucle');
  await b.attendre('la boucle est là', `${A}.places.length === ${n + 1}`);
  await b.attendre('sa feuille se referme', `${ETAT}.bras.feuille === null`);
  await b.image();
  const [en, pire] = await b.page<[number, number]>('window.priseEn');
  appendFileSync(join(BUILD, 'bras-boucle.txt'), `attrapée en ${en.toFixed(0)} ms, la plus longue image ${pire.toFixed(0)} ms\n`); // prettier-ignore
  return b.page(`${A}.piste`);
}

/** Une basse seule, quatre mesures différentes : on entend de laquelle il s'agit. */
function quatreMesures(): Projet {
  const notes = [36, 43, 41, 48, 39, 46, 38, 45, 43, 50, 36, 41, 48, 38, 40, 47];
  return projetNu(
    regle(3, 'motif.longueur', 64),
    ...notes.flatMap((n, i): Operation[] => [
      regle(3, 'pas.actif', 1, i * 4),
      regle(3, 'pas.duree', 3, i * 4),
      regle(3, 'pas.note', n, i * 4),
    ]),
  );
}
const RENDUES = 8;
async function rendre(p: Projet, ou: string): Promise<Float32Array> {
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', String(RENDUES)];
    const e = execFile(join(BUILD, 'moteur', 'atelier-moteur'), options, (x) => (x === null ? ok() : non(new Error(x.message)))); // prettier-ignore
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  const wav = readFileSync(ou);
  const son = wav.subarray(wav.indexOf('data') + 8);
  return new Float32Array(son.buffer.slice(son.byteOffset, son.byteOffset + (son.length & ~3)));
}
/** L'écart entre deux mesures de deux rendus, sous le son de la première, en dB. */
function ecart(a: Float32Array, ma: number, b: Float32Array, mb: number, tempo: number): number {
  const l = Math.round((48_000 * 240) / tempo);
  let [juste, faux] = [0, 0];
  for (let i = 0; i < 2 * l; i++) {
    const [x, y] = [a[2 * l * ma + i] ?? 0, b[2 * l * mb + i] ?? 0];
    juste += x * x;
    faux += (x - y) ** 2;
  }
  return 10 * Math.log10(faux / Math.max(juste, 1e-12));
}

describe('attraper', () => {
  it('à l’arrêt, rien ; trop tôt, elle écoute et vient d’elle-même ; les autres se taisent ; un seul « défaire »', async () => {
    const b = await ouvrirLesBras('boucle-attraper', IPHONES.pro);
    const neuf = await morceau(b);
    const avant = await places(b);
    await b.toucher('ajouter un bras');
    await b.toucher('type boucle');
    await photo(b, 'presse-play');
    expect(await morceau(b)).toBe(neuf);
    await b.toucher('lecture');
    await b.attendre('elle joue', `${ETAT}.magasin.position?.pas_morceau > 6`);
    await b.toucher('type boucle');
    await b.page('new Promise((ok) => setTimeout(ok, 300))');
    await photo(b, 'ecoute');
    expect(await morceau(b)).toBe(neuf);
    await b.attendre('elle vient', `${A}.places.length === ${avant.length + 1}`);
    const pas = await b.page<number>(`${ETAT}.magasin.position.pas_morceau`);
    expect(pas).toBeGreaterThan(32);
    expect(pas).toBeLessThan(48);
    const t = await b.page<number>(`${A}.piste`);
    expect(await places(b)).toEqual([...avant, t]);
    expect(await muets(b)).toEqual([...avant.map(() => true), false]);
    // On l'entend, et elle seule.
    await b.attendre('elle sonne', `${ETAT}.battement.direct.niveaux[${t}] > 0.05`);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(await places(b)).toEqual(avant);
    // Un second toucher n'attend plus.
    await b.toucher('lecture');
    // Plus vite qu'un doigt (sous 40 ms), le second toucher croirait encore qu'elle joue, et l'arrêterait de nouveau.
    await b.attendre('arrêtée', `${ETAT}.magasin.position?.lecture === 0`);
    await b.toucher('lecture');
    // Sous deux mesures : on lit encore un instant la position d'avant l'arrêt.
    await b.attendre('elle repart', `((x) => x > 4 && x < 24)(${ETAT}.magasin.position?.pas_morceau)`);
    await b.toucher('ajouter un bras');
    await b.toucher('type boucle');
    await b.page('new Promise((ok) => setTimeout(ok, 200))');
    await b.toucher('type boucle');
    await lireJusqua(b, 3);
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  for (const mesure of [2, 3])
    it(`attrapée en mesure ${mesure + 1}, elle retombe où on l’a entendue ; rouverte sur le Mac, elle sonne pareil`, async () => {
      const depart = quatreMesures();
      const b = await ouvrirLesBras(`boucle-rendu-${mesure}`, IPHONES.pro, { projet: depart });
      await b.toucher('onglet sound');
      const t = await attraper(b, mesure);
      await b.toucher('lecture');
      const enPage = lireProjet(await b.page<string>(`(async () => { await ${A}.enregistrer(); return JSON.stringify(1); })()`).then(() => readFileSync(join(b.fichiers, 'Demo.atelier')))); // prettier-ignore
      expect(estUneBoucle(enPage, t)).toBe(true);
      expect(poidsDesSamples(enPage)).toBeLessThan(1.6e6);

      const tempo = await b.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' });
      const [original, boucle, encore] = [
        await rendre(depart, join(b.dossier, 'original.wav')),
        await rendre(enPage, join(b.dossier, 'boucle.wav')),
        await rendre(lireProjet(readFileSync(join(b.fichiers, 'Demo.atelier'))), join(b.dossier, 'encore.wav')),
      ];
      expect(Buffer.from(encore.buffer).equals(Buffer.from(boucle.buffer))).toBe(true);
      // Attrapée en mesure m, elle porte m − 2 et m − 1. À une mesure paire du morceau, elle joue la paire des deux.
      const [paire, impaire] = [mesure - 2, mesure - 1].sort((x, y) => (x % 2) - (y % 2)) as [number, number];
      const dit = [ecart(original, paire, boucle, 4, tempo), ecart(original, impaire, boucle, 5, tempo)];
      appendFileSync(join(BUILD, 'bras-boucle.txt'), `mesure ${mesure + 1} : ${dit.map((x) => x.toFixed(1)).join(' et ')} dB sous l'original\n`); // prettier-ignore
      expect(dit[0], `écarts ${dit.join(', ')}`).toBeLessThan(-30);
      expect(dit[1], `écarts ${dit.join(', ')}`).toBeLessThan(-30);
      // Et à l'envers, ce serait autre chose : la comparaison juge bien la place.
      expect(ecart(original, impaire, boucle, 4, tempo)).toBeGreaterThan(-6);
      expect(plaintes(b)).toEqual([]);
    });
});

describe('les tranches', () => {
  it('déplacer, tirer, mélanger, vider, à l’envers, la hauteur : un geste, un « défaire »', async () => {
    const b = await ouvrirLesBras('boucle-tranches', IPHONES.pro);
    await b.toucher('onglet sound');
    const t = await attraper(b);
    await b.toucher('lecture');
    await b.toucher('onglet steps');
    const neuf = await morceau(b);
    expect(await cases(b, t)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const un = (await b.ou('case 2')).mx - (await b.ou('case 1')).mx;
    await b.glisser('case 2', 3 * un + 6);
    expect(await cases(b, t)).toEqual([0, 4, 2, 3, 1, 5, 6, 7]);
    // Celle qu'on a emmenée est choisie : SLICE en tire une autre.
    await b.glisser('réglage tranche', 60);
    const tiree = await cases(b, t);
    expect(tiree[4]).toBeGreaterThan(1);
    expect(tiree.filter((_, i) => i !== 4)).toEqual([0, 4, 2, 3, 5, 6, 7]);
    await b.toucher('SHUFFLE');
    const melee = await cases(b, t);
    expect(melee).not.toEqual(tiree);
    expect([...melee].sort()).toEqual([...tiree].sort());
    await b.toucher('case 1');
    const choisie = (await cases(b, t))[0] ?? 0;
    await b.toucher('réglage fut_echantillon.sens');
    await b.toucher('réglage fut_echantillon.sens');
    expect(await b.valeur({ tranche: t, rang: choisie, id: 'fut_echantillon.sens' })).toBe(1);
    await b.glisser('réglage fut_huit.accord', 40);
    expect(await b.valeur({ tranche: t, rang: choisie, id: 'fut_huit.accord' })).toBeGreaterThan(2);
    await b.glisser('réglage frappe.velocite', -40);
    await photo(b, 'reglee');
    await b.toucher('case 1');
    expect((await cases(b, t))[0]).toBe(-1);
    await b.toucher('case 1');
    expect((await cases(b, t))[0]).toBe(0);
    // Déplacer, tirer, mélanger, le sens, la hauteur, la force, vider, remplir.
    for (let i = 0; i < 8; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    // Une autre, par-dessus : le même bras, et le même « défaire ».
    await lireJusqua(b, 3);
    const poids = `${A}.projet.pistes[${t}].futs[0].echantillon.octets`;
    const octets = await b.page<string>(poids);
    await b.toucher('CATCH');
    await b.attendre('une autre', `${poids} !== ${JSON.stringify(octets)}`);
    expect((await places(b)).filter((x) => x === t)).toHaveLength(1);
    await b.toucher('lecture');
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('un bras devient LOOP, un autre type, puis revient : chacun retrouve ce qu’il avait', async () => {
    const b = await ouvrirLesBras('boucle-type', IPHONES.pro);
    const place = (await places(b)).indexOf(ARPEGE) + 1;
    const ici = (): Promise<number> => b.page(`${A}.places[${place - 1}]`);
    /** Le son, les effets, les pas ou les fûts de ce bras, clés rangées. */
    const sien = async (): Promise<string> => b.page(`((p) => JSON.stringify([p.son, p.effets, p.futs, p.pas], (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v))(${A}.projet.pistes[${await ici()}])`); // prettier-ignore
    const arpege = await sien();
    await b.toucher('onglet sound');
    await b.toucher(`bras ${place}`);
    await lireJusqua(b, 2);
    await b.toucher(`bras ${place}`);
    await b.toucher('type boucle');
    await b.attendre('la boucle', `${A}.projet.pistes[${A}.places[${place - 1}]].futs[0]?.echantillon !== undefined`);
    await b.toucher('lecture');
    const boucle = await sien();
    // (Ce qui se touche est celui de l'image d'après.)
    const noms = async (): Promise<string[]> => {
      await b.image();
      return (await b.cibles()).map((q) => q.nom).filter((x) => x.startsWith('type '));
    };
    await b.toucher(`bras ${place}`);
    // DRUMS rendrait la boucle : il est éteint. LOOP l'est déjà.
    expect(await noms()).not.toContain('type batterie');
    await b.toucher('type arpege');
    await b.attendre('l’arpège', `${A}.projet.pistes[${A}.places[${place - 1}]].futs.length === 0`);
    expect(await sien()).toBe(arpege);
    // Ce qu'elle garde pèse encore dans le morceau.
    expect(await noms()).toContain('type boucle');
    expect(await noms()).not.toContain('type batterie');
    await b.toucher('type boucle');
    await b.attendre('la boucle', `${A}.projet.pistes[${A}.places[${place - 1}]].futs[0]?.echantillon !== undefined`);
    expect(await sien()).toBe(boucle);
    // La batterie, elle, ne se remplace pas par une boucle : on ne la retrouverait pas.
    await b.page(`${ETAT}.bras.choisir(${BATTERIE})`);
    await b.image();
    expect(await noms()).not.toContain('type boucle');
    expect(plaintes(b)).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  for (const [i, nom] of (['pro', 'petit'] as const).entries())
    it(`4 000 sur STEPS d’une boucle, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const { h, bas } = IPHONES[nom];
      const b = await ouvrirLesBras(`boucle-hasard-${nom}`, IPHONES[nom], { finesse: 1 });
      await b.toucher('onglet sound');
      await attraper(b);
      const onglet = nom === 'pro' ? 'steps' : 'sound';
      const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 3) + i, 4000, h - bas, onglet, nom === 'pro')); // prettier-ignore
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([4000, 'pret']);
    });
});

describe('à l’œil', () => {
  for (const nom of ['pro', 'petit'] as const)
    it(`les planches, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const b = await ouvrirLesBras(`boucle-photos-${nom}`, IPHONES[nom], { projet: laDemoReprise(), finesse: 3 });
      await b.toucher('onglet sound');
      await attraper(b);
      await b.page('new Promise((ok) => setTimeout(ok, 2200))');
      for (const onglet of ['steps', 'sound', 'tracks'] as const) {
        await b.toucher(`onglet ${onglet}`);
        if (onglet === 'steps') await b.toucher('case 5');
        await b.image();
        await photo(b, `${onglet}-${nom}`);
        expect(await b.hors()).toEqual([]);
        if (onglet !== 'tracks') expect(await b.petites()).toEqual([]);
      }
      expect(plaintes(b)).toEqual([]);
      expect(await b.page(`${ETAT}.atelier.valeur({ tranche: ${BASSE}, rang: 0, id: 'tranche.muet' })`)).toBe(1);
    });
});
