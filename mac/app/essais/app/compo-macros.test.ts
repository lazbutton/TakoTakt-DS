// Les macros posées d'office et réassignables (S120), avec le vrai moteur. Un morceau repris de la DS a ses huit macros
// dès qu'il s'ouvre, et chacune s'entend ; en tourner une fait passer sa piste à l'Atelier. Une macro s'assigne depuis le
// panneau du son et depuis le son en grand, mène son nouveau réglage, s'entend et s'annule ; au MiniLab, une molette
// tournée pendant l'attente la désigne. Un son d'usine garde les siennes. La règle elle-même : src/modele/macros.test.ts.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { COMPO_MACROS } from '../../src/interface/textes/compo-macros';
import { COMPO_SON_EN_GRAND } from '../../src/interface/textes/compo-son-en-grand';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import {
  avecLesMacrosDOffice,
  chargerSon,
  lesPistes,
  lireFichierSon,
  valeurDe,
  type Projet,
  type Son,
} from '../../src/modele';
import { HUIT_D_UN_INSTRUMENT } from '../../src/modele/huit';
import { minilab } from '../unitaires/duo';
import { place } from '../unitaires/duo-compo';
import { auDepartDeCompo, morceauCompo, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ouvrirCompoDuo, regle_ } from './compo-duo';
import { MOTEUR } from './lancer';
import { BASSE, BUILD, enTrames, importer, laDemo, MELODIE, projetFait, regle, s, toutFermer } from './parcours';

const T = COMPO_MACROS;
const VOLET = '[data-volet-des-macros]';
const TIROIR = 'section[data-tiroir="son"]';
const molette = (rang: number): string => `section[data-zone="son"] [data-macro="${rang}"]`;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;

afterEach(toutFermer);

const DOSSIER = join(BUILD, `compo-macros-${process.pid}`);
let rendus = 0;
/** Deux mesures rendues par le moteur, sans carte ni app. */
async function rendre(projet: Projet): Promise<Float32Array> {
  mkdirSync(DOSSIER, { recursive: true });
  const fichier = join(DOSSIER, `rendu-${++rendus}.wav`);
  const options = ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', '2'];
  const moteur = spawn(MOTEUR, options, { stdio: ['pipe', 'ignore', 'pipe'] });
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
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
const energie = (a: Float32Array): number => a.reduce((e, x) => e + x * x, 0);
/** Ce qui les sépare, en dB sous le premier ; −∞ : rien, au bit près. */
function ecart(a: Float32Array, b: Float32Array): number {
  let e = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
  return 10 * Math.log10(e / energie(a));
}
/** Quatre à la fois : d'autres sessions se partagent la machine. */
async function parQuatre<A, B>(liste: readonly A[], f: (a: A) => Promise<B>): Promise<B[]> {
  const sortie: B[] = [];
  let suivant = 0;
  const mener = async (): Promise<void> => {
    for (let i = suivant++; i < liste.length; i = suivant++) sortie[i] = await f(liste[i] as A);
  };
  await Promise.all(Array.from({ length: 4 }, mener));
  return sortie;
}

/** La même opération avec des pistes en moins : une seule piste, à l'Atelier. */
const seule = (p: Projet, tranche: number): Projet =>
  projetFait(p, [
    ...lesPistes(p).filter((x) => x.tranche !== tranche).map((x) => ({ op: 'retirer_piste', tranche: x.tranche }) as const), // prettier-ignore
    regle(tranche, 'piste.cote', 1),
  ]);

describe('hors ligne, sur la démo de la DS', () => {
  it('au repos rien ne change, et chacune des quarante macros s’entend', async () => {
    const [nue, p] = [laDemo(), avecLesMacrosDOffice(laDemo())];
    const pistes = lesPistes(p).map((x) => x.tranche);
    const bases = await parQuatre(pistes, (t) => rendre(seule(p, t)));
    const nues = await parQuatre(pistes, (t) => rendre(seule(nue, t)));
    // Une piste que les molettes ne font que câbler rend au bit près. Une piste à qui elles posent un effet muet (S212)
    // ne le peut pas toujours : la latence de l'effet décale le son devant ce qui se calcule par lots, et les arrondis
    // changent dans les queues. Mesuré : −413 dB sur la mélodie de la démo (tranche 3), par sa saturation muette
    // (194 échantillons sur 1 094 080, vers 10⁻¹⁸ ; sans elle, au bit près). −150 dB : le même WAV en 24 bits.
    pistes.forEach((t, i) => {
      const effetPose = p.pistes[t]?.effets.some((e, rang) => e !== null && !nue.pistes[t]?.effets[rang]);
      const d = ecart(nues[i] as Float32Array, bases[i] as Float32Array);
      if (effetPose) expect(d, `piste ${t}`).toBeLessThan(-150);
      else expect(d, `piste ${t}`).toBe(-Infinity);
    });
    const macros = pistes.flatMap((tranche, i) => Array.from({ length: 8 }, (_, rang) => ({ tranche, i, rang })));
    const vus = await parQuatre(macros, async ({ tranche, i, rang }) => {
      // Le bout le plus loin de son repos ; vers le bas, quand elle va des deux côtés.
      const repos = valeurDe(p, { tranche, rang, id: 'macro.valeur' });
      const base = bases[i] as Float32Array;
      const son = await rendre(seule(projetFait(p, [regle(tranche, 'macro.valeur', repos < 50 ? 100 : 0, rang)]), tranche)); // prettier-ignore
      const nom = p.pistes[tranche]?.son.macros[rang]?.nom ?? '';
      return { quoi: `${tranche} ${nom}`, ecart: ecart(base, son), niveau: 10 * Math.log10(energie(son) / energie(base)) }; // prettier-ignore
    });
    rmSync(DOSSIER, { recursive: true, force: true });
    expect(vus.length).toBe(40);
    for (const v of vus) {
      // Le charley, seul à l'écho dans tout le kit, est le plus discret.
      expect(v.ecart, v.quoi).toBeGreaterThan(-40);
      expect(v.niveau, v.quoi).toBeLessThan(13);
    }
  });
});

/** Les noms des huit macros, tels que le panneau les montre. */
const noms = (c: Compo): Promise<string[]> =>
  c.app.page(`[...document.querySelectorAll('section[data-zone="son"] [data-macro] .nom')].map((e) => e.innerText)`);
const bulle = (c: Compo, rang: number): Promise<string> => c.app.page(`${q(molette(rang))}.title`);
/** Tourne la macro au clavier, comme l'écran la montre. */
const tourner = (c: Compo, rang: number, ...touches: string[]): Promise<void> =>
  touches.reduce((p, t) => p.then(() => c.touche(t, {}, `${molette(rang)} [role=slider]`)), Promise.resolve());
const valeur = (c: Compo, rang: number): Promise<number> =>
  c.app.page(`Number(${q(`${molette(rang)} [role=slider]`)}.getAttribute('aria-valuenow'))`);
/** Appuie sur cet élément, comme un doigt. */
const appuyer = (c: Compo, selecteur: string): Promise<unknown> =>
  c.app.page(
    `${q(selecteur)}.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true, pointerId: 1 }))`,
  );
const dansLeVolet = (c: Compo, texte: string): Promise<unknown> =>
  c.app.page(`[...document.querySelectorAll('${VOLET} button')].find((b) => window.nom(b) === ${s(texte)}).click()`);
const ouvrirLeVolet = async (c: Compo, rang: number): Promise<void> => {
  // Assigner n'est qu'à Expert (S220).
  await c.expert(true);
  await c.app.page(
    `${q(molette(rang))}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
  );
  await c.attendre('le volet', `${q(VOLET)}?.matches(':popover-open') === true`);
};
const buts = (c: Compo): Promise<string[]> =>
  c.app.page(`[...document.querySelectorAll('${VOLET} [data-but]')].map((e) => e.dataset.but)`);
const choisir = async (c: Compo, tranche: number): Promise<void> => {
  await c.cliquer(`section [data-tranche="${tranche}"] .choisir`);
  await c.attendre(
    `la piste ${tranche}`,
    `${q(`section [data-tranche="${tranche}"] .choisir`)}.ariaPressed === 'true'`,
  );
};
const son = (p: Projet, tranche: number): Son => p.pistes[tranche]?.son as Son;
const menes = (p: Projet, tranche: number, rang: number): string[] =>
  son(p, tranche).fils.flatMap((f) => (f?.source === `macro${rang + 1}` ? [f.cible] : []));

describe('dans l’app, avec le vrai moteur', () => {
  it('un morceau repris de la DS a ses macros, et en tourner une s’entend sans qu’une piste change de côté', async () => {
    const c = await auDepartDeCompo('macros-reprise');
    await importer(c);
    await choisir(c, BASSE);
    expect(await noms(c)).not.toContain('');
    expect(await noms(c)).toHaveLength(8);
    await c.lire();
    await c.entendre(BASSE, true);
    await tourner(c, 0, 'PageDown', 'PageDown');
    const { projet } = await c.enregistrer('tournée');
    expect(valeurDe(projet, { tranche: BASSE, rang: 0, id: 'macro.valeur' })).not.toBe(50);
    expect(valeurDe(projet, { tranche: BASSE, rang: 0, id: 'piste.cote' })).toBe(1);
    await c.entendre(BASSE, true);
    await c.sansReproche();
  });

  it('un morceau resté à la console : tourner une macro passe sa piste à l’Atelier, d’une annulation', async () => {
    // Un morceau repris avant S217 : ses pistes sont restées du côté de la DS.
    const c = await ouvrirCompo('macros-ds', undefined, { projet: avecLesMacrosDOffice(laDemo()) });
    await choisir(c, BASSE);
    expect(await noms(c)).toEqual([...HUIT_D_UN_INSTRUMENT]);
    expect(await bulle(c, 0)).toContain('Cutoff');
    await c.photo('macros-ds');
    const avant = (await c.enregistrer('avant')).projet;
    expect(valeurDe(avant, { tranche: BASSE, rang: 0, id: 'piste.cote' })).toBe(0);
    await c.lire();
    await c.sonne(BASSE, 20).catch(() => undefined);
    await tourner(c, 0, 'PageDown', 'PageDown');
    await c.attendre('l’annonce', `document.body.innerText.includes(${s(T.annonces.aLAtelier('Bass'))})`);
    await c.entendre(BASSE, true);
    const apres = (await c.enregistrer('apres')).projet;
    expect([valeurDe(apres, { tranche: BASSE, rang: 0, id: 'piste.cote' }), await valeur(c, 0)]).toEqual([1, 30]);
    await c.annuler();
    await c.annuler();
    expect(son((await c.enregistrer('rendu')).projet, BASSE)).toEqual(son(avant, BASSE));
    expect(valeurDe((await c.enregistrer('rendu')).projet, { tranche: BASSE, rang: 0, id: 'piste.cote' })).toBe(0);
    await c.sansReproche();
  });

  it('assignée du panneau, puis du son en grand : à la place, en plus ; elle s’entend, se dose, se vide, se remet', async () => {
    const c = await ouvrirCompo('macros-assigner');
    await choisir(c, MELODIE);
    const depart = await noms(c);
    await ouvrirLeVolet(c, 5);
    await dansLeVolet(c, T.assigner);
    await c.attendre('elle attend', `${q(`${VOLET} .attente`)} !== null && ${q(`${molette(5)}.attend`)} !== null`);
    await c.photo('attend');
    await c.app.page(`${q(`${VOLET} [data-propose="tranche.volume"]`)}.click()`);
    await c.attendre('elle mène le volume', `${q(`${VOLET} [data-but="tranche.volume"]`)} !== null`);
    expect([await buts(c), await valeur(c, 5)]).toEqual([['tranche.volume'], 0]);
    await c.photo('assignee');

    // Elle s'entend : tournée à fond, la piste se tait presque ; annulée, elle revient.
    await c.lire();
    await c.sonne(MELODIE, 20);
    // Deux mesures de suite : aucun silence de la mélodie ne passe pour une baisse.
    const haut = `window.haut(${MELODIE}, 240)`;
    await c.oublier();
    const avant = await c.attendre<number>('deux mesures', `${haut} || undefined`);
    await tourner(c, 5, 'End');
    await c.attendre('la piste s’efface', `${haut} < ${avant - 10}`);
    await c.annuler();
    await c.attendre('elle revient', `${haut} > ${avant - 3}`);
    expect(await valeur(c, 5)).toBe(0);
    await c.annuler();
    expect(await noms(c)).toEqual(depart);

    // Le son en grand : elle attend d'une page à l'autre, et le réglage touché s'y ajoute.
    await dansLeVolet(c, T.ajouter);
    await dansLeVolet(c, T.sonEnGrand);
    await c.attendre('le son en grand', `${q(TIROIR)} !== null`);
    await c.etage(SCULPTER.fil.etages.filtres, 'filtres');
    await c.attendre('ses réglages s’allument', `${q(`${TIROIR} .reglage.lie`)} !== null`);
    await c.photo('attend-en-grand');
    // Une attaque ne se mène pas : elle ne bouge pas, et l'attente reste.
    await c.etage(SCULPTER.fil.etages.essentiel, 'essentiel');
    await appuyer(c, `${TIROIR} [data-reglage="env_ampli.attaque"] .corps`);
    await c.attendre('le refus', `document.body.innerText.includes(${s(T.annonces.pas('Attack'))})`);
    await appuyer(c, `${TIROIR} [data-reglage="filtre1.reso"] .corps`);
    await c.attendre('elle mène aussi la résonance', `${q(`${VOLET} [data-but="filtre1.reso"]`)} !== null`);
    expect((await buts(c)).length).toBe(2);
    await c.photo('en-grand');

    // Échap ferme le volet avant de replier le tiroir.
    await c.touche('Escape', {}, `${VOLET} button`);
    await c.attendre('le volet fermé', `${q(VOLET)} === null && ${q(TIROIR)} !== null`);
    await c.tiroir(null);
    const { projet } = await c.enregistrer();
    expect(menes(projet, MELODIE, 5)).toContain('filtre1.reso');
    expect(son(projet, MELODIE).macros[5]?.nom).toBe(depart[5]);

    // Renommée, vidée, remise comme d'office : une annulation chacune.
    await ouvrirLeVolet(c, 5);
    await c.app.page(`${q(`${VOLET} input.nom`)}.value = 'À moi'`);
    await c.touche('Enter', {}, `${VOLET} input.nom`);
    await c.attendre('son nom', `${q(`${molette(5)} .nom`)}.innerText === 'À moi'`);
    await dansLeVolet(c, T.vider);
    await c.attendre('elle est vide', `${q(`${VOLET} .rien`)} !== null`);
    expect(await bulle(c, 5)).toContain(T.rien);
    await dansLeVolet(c, T.dOffice);
    await c.attendre('elle mène de nouveau', `${q(`${VOLET} [data-but]`)} !== null`);
    for (let k = 0; k < 4; k++) await c.annuler();
    expect(son((await c.enregistrer('rendu')).projet, MELODIE)).toEqual(son(morceauCompo(), MELODIE));
    await c.sansReproche();
  });

  it('dans la plus petite fenêtre, le volet se lit ; Échap renonce, puis le ferme ; changer de piste le ferme', async () => {
    const c = await ouvrirCompo('macros-petite', [1180, 760]);
    await choisir(c, MELODIE);
    await ouvrirLeVolet(c, 7);
    await dansLeVolet(c, T.assigner);
    const dedans = `((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(${q(VOLET)}.getBoundingClientRect())`;
    expect(await c.app.page(dedans)).toBe(true);
    await c.photo('petite');
    // Toucher une autre macro la désigne.
    await appuyer(c, `${molette(2)} [role=slider]`);
    await c.attendre('la macro 3', `${q(`${molette(2)}.attend`)} !== null`);
    await c.touche('Escape');
    await c.attendre('elle n’attend plus', `${q(`${VOLET} .attente`)} === null && ${q(VOLET)} !== null`);
    await c.touche('Escape');
    await c.attendre('fermé', `${q(VOLET)} === null`);
    await ouvrirLeVolet(c, 0);
    await choisir(c, BASSE);
    await c.attendre('fermé avec sa piste', `${q(VOLET)} === null`);
    // Du son en grand, il ne s'ouvre qu'en Expert (S213) ; le quitter le ferme.
    await c.expert(false);
    await c.cliquer('section[data-zone="son"] .sculpter');
    expect(await c.app.page(`${q(`${TIROIR} [aria-label=${s(T.ouvrirToutes)}]`)} === null`)).toBe(true);
    await c.expert(true);
    await c.cliquer(`${TIROIR} [aria-label=${s(T.ouvrirToutes)}]`);
    await c.attendre('le volet, dans le son en grand', `${q(VOLET)}?.matches(':popover-open') === true`);
    expect(await c.app.page(dedans)).toBe(true);
    await c.photo('petite-en-grand');
    expect(await c.app.page(`${q(`[aria-label=${s(COMPO_SON_EN_GRAND.replier)}]`)} !== null`)).toBe(true);
    await c.expert(false);
    await c.attendre('fermé avec Expert', `${q(VOLET)} === null`);
    await c.sansReproche();
  });

  it('un projet d’avant, sans macros, s’ouvre sans se dire modifié ; en tourner une les pose', async () => {
    const plein = morceauCompo();
    const nu = son(plein, MELODIE);
    const vide = projetFait(plein, [
      { op: 'poser_son', tranche: MELODIE, son: { ...nu, fils: nu.fils.map(() => null), macros: nu.macros.map(() => ({ nom: '', reglages: {} })) } }, // prettier-ignore
    ]);
    const c = await ouvrirCompo('macros-avant', PORTABLE, { projet: vide });
    await choisir(c, MELODIE);
    expect(await noms(c)).toEqual(Array.from({ length: 8 }, (_, k) => `Macro ${k + 1}`));
    expect(await bulle(c, 0)).toContain(T.toutesVides);
    expect(son((await c.enregistrer('tel')).projet, MELODIE)).toEqual(son(vide, MELODIE));
    await tourner(c, 0, 'ArrowUp');
    await c.attendre(
      'elles sont posées',
      `!document.querySelector('${molette(0)} .nom').innerText.startsWith('Macro')`,
    );
    // Elle part de son repos : un cran, pas un saut.
    const [ici, repos] = [await valeur(c, 0), son((await c.enregistrer('pose')).projet, MELODIE).macros[0]?.reglages];
    expect([ici, repos]).toEqual([51, { 'macro.valeur': 51 }]);
    await c.annuler();
    expect(son((await c.enregistrer('rendu')).projet, MELODIE)).toEqual(son(vide, MELODIE));
    await c.sansReproche();
  });

  it('un son d’usine chargé garde ses macros telles quelles', async () => {
    const c = await ouvrirCompo('macros-usine');
    await choisir(c, MELODIE);
    await c.cliquer('section[data-zone="son"] [data-aide="son-suivant"]');
    await c.attendre('un autre son', `${q('section[data-zone="son"] .dit .nom')}.innerText !== ${s(son(morceauCompo(), MELODIE).nom)}`); // prettier-ignore
    const { projet } = await c.enregistrer();
    const id = son(projet, MELODIE).origine;
    const usine = lireFichierSon(readFileSync(join(import.meta.dirname, `../../../sons/${id}.json`), 'utf8'));
    const voulu = projetFait(projet, [chargerSon(projet, MELODIE, id, usine)]);
    expect([son(projet, MELODIE).macros, son(projet, MELODIE).fils]).toEqual([son(voulu, MELODIE).macros, son(voulu, MELODIE).fils]); // prettier-ignore
    await c.sansReproche();
  });
});

it('au MiniLab : pendant qu’une macro attend, la molette tournée la désigne ; ensuite elle la règle', async () => {
  const d = await ouvrirCompoDuo('macros');
  d.jouer(...place(4), minilab.molette(4, 60));
  await d.attendre('la piste 4', `${q(`section [data-tranche="${MELODIE}"] .choisir`)}.ariaPressed === 'true'`);
  await ouvrirLeVolet(d, 0);
  await dansLeVolet(d, T.assigner);
  const avant = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => valeur(d, k));
  d.jouer(minilab.molette(4, 80));
  await d.attendre('la macro 5 désignée', `${q(`${molette(4)}.attend`)} !== null`);
  await d.photo('minilab');
  expect(await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map((k) => valeur(d, k)))).toEqual(await Promise.all(avant));
  await d.app.page(`${q(`${VOLET} [data-propose="tranche.pano"]`)}.click()`);
  await d.attendre('elle mène le pano', `${q(`${VOLET} [data-but="tranche.pano"]`)} !== null`);
  await d.geste([minilab.molette(4, 100)], 'la macro 5 réglée', regle_('macro.valeur', MELODIE, 4));
  expect(await valeur(d, 4)).toBeGreaterThan(5);
  const { projet } = await d.enregistrer();
  expect(menes(projet, MELODIE, 4)).toEqual(['tranche.pano']);
  await d.annulerTout(2);
  await d.sansReproche();
});
