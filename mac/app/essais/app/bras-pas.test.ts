// STEPS de l'iPhone debout devant le vrai moteur (S520), sous de vrais doigts : poser et ôter un pas, tenir un pas d'un
// doigt et tourner le dessin de l'autre, le verrou qui s'entend à son pas et là seulement, une lettre qui part à la
// mesure annoncée, la longueur, vider ; quatre mille gestes au hasard ; les photos des quatre planches.
// Les photos : mac/build/bras-photos/steps-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Projet } from '../../src/modele';
import { reglage } from '../../src/gen/registre';
import { ETAT, hasard, IPHONES, ouvrirLesBras, toutFermerLesCoques, type Bilan, type BrasOuverts } from './bras';
import { laDemoReprise, projetFait, projetNu, regle } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `steps-${nom}.png`));

const A = `${ETAT}.atelier`;
const BASSE = 1;
const COUPURE = 'filtre1.coupure';
/** Le projet entier, ses clés rangées : une annulation les rend dans un autre ordre. */
const projet = (b: BrasOuverts): Promise<string> =>
  b.page(`JSON.stringify(${A}.projet, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
interface PasLu {
  reglages: Record<string, number>;
  verrous: Record<string, number>;
}
const lePas = (b: BrasOuverts, k: number, tranche = BASSE): Promise<PasLu> =>
  b.page(`${A}.projet.pistes[${tranche}].pas[${k}]`);
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore

/** Une basse d'un seul son, une scie sous un filtre presque fermé : quatre notes par mesure. */
function basseSourde(): Projet {
  const notes = [0, 4, 8, 12].flatMap((k) => [
    regle(BASSE, 'pas.actif', 1, k),
    regle(BASSE, 'pas.duree', 2, k),
    // Une octave plus haut dans la mesure B : elle ne joue pas les mêmes pas.
    regle(BASSE, 'pas.actif', 1, 16 + k + 2),
  ]);
  return projetNu(regle(BASSE, 'osc1.onde', 0), regle(BASSE, COUPURE, 25), ...notes);
}
async function ouvrirLaBasse(nom: string): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, IPHONES.pro, { projet: basseSourde() });
  await b.page(`${ETAT}.bras.choisir(${BASSE})`);
  await b.toucher('onglet steps');
  return b;
}

describe('les seize pas', () => {
  it('poser, choisir, ôter : un geste, un « défaire »', async () => {
    const b = await ouvrirLaBasse('steps-poser');
    const neuf = await projet(b);
    await b.toucher('pas 3');
    expect((await lePas(b, 2)).reglages['pas.actif']).toBe(1);
    await b.toucher('réglage pas.roulement');
    await b.toucher('réglage pas.roulement');
    expect((await lePas(b, 2)).reglages['pas.roulement']).toBe(2);
    // Un pas écrit se choisit ; choisi, il s'ôte, avec tout ce qu'il portait.
    await b.toucher('pas 5');
    expect((await lePas(b, 4)).reglages['pas.actif']).toBe(1);
    await b.glisser('réglage pas.velocite', -30);
    expect((await lePas(b, 4)).reglages['pas.velocite']).toBeLessThan(100);
    await b.toucher('pas 5');
    expect(await lePas(b, 4)).toEqual({ reglages: {}, verrous: {} });
    // Poser, rouler, glisser, ôter : quatre gestes, quatre « défaire ».
    for (let i = 0; i < 4; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
    expect(plaintes(b)).toEqual([]);
  });

  it('LENGTH descend sous un pas : 0.4 se règle et se lit ; 2.75 se montre tel quel', async () => {
    const b = await ouvrirLaBasse('steps-longueur-courte');
    const neuf = await projet(b);
    await b.toucher('pas 5');
    const tenue = async (): Promise<number> => {
      const { reglages: r } = await lePas(b, 4);
      return (r['pas.duree'] ?? 1) - 1 + (r['pas.part'] ?? 100) / 100;
    };
    expect(await tenue()).toBe(2);
    for (let i = 0; i < 12 && Math.abs((await tenue()) - 0.4) > 0.01; i++) {
      const crans = (await tenue()) > 1 ? 7 : Math.round((0.4 - (await tenue())) * 10);
      await b.glisser('réglage pas.duree', (await tenue()) > 1 ? -12 : Math.sign(crans) * (5 + 4 * Math.abs(crans)));
    }
    expect(await tenue()).toBeCloseTo(0.4, 5);
    await photo(b, 'longueur-0.4');
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    // Entre deux crans, elle se lit telle quelle.
    await b.page(
      `[['pas.duree', 3], ['pas.part', 75]].forEach(([id, v]) => ${A}.regler({ tranche: ${BASSE}, rang: 4, id }, v))`,
    );
    await b.image();
    await photo(b, 'longueur-2.75');
    // Sur la grille de la mélodie, le trait d'une note très courte, à côté d'un pas entier et de deux et demi.
    await b.page(`[[0, 1, 10], [2, 1, 40], [4, 1, 100], [6, 3, 50]].forEach(([rang, duree, part]) =>
      Object.entries({ 'pas.actif': 1, 'pas.note': 60 + rang, 'pas.duree': duree, 'pas.part': part }).forEach(([id, v]) => ${A}.regler({ tranche: 3, rang, id }, v)))`);
    await b.page(`${ETAT}.bras.choisir(3)`);
    await b.image();
    await photo(b, 'longueur-grille');
    await b.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await projet(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('une piste de sept pas : un trait dit où elle finit, ce qui vient après s’éteint sans s’effacer', async () => {
    const b = await ouvrirLaBasse('steps-fin');
    const tout = await projet(b);
    for (const [tranche, pas] of [
      [BASSE, 7],
      [3, 7],
      [3, 20],
    ] as const) {
      await b.page(`${ETAT}.bras.choisir(${tranche})`);
      await b.page(`[0, 4, 9].forEach((rang) => ${A}.regler({ tranche: ${tranche}, rang, id: 'pas.actif' }, 1))`);
      await b.page(`${A}.regler({ tranche: ${tranche}, rang: 0, id: 'motif.longueur' }, ${pas})`);
      await b.image();
      await photo(b, `fin-${tranche}-${pas}`);
      expect((await lePas(b, 9, tranche)).reglages['pas.actif']).toBe(1);
    }
    await b.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await projet(b)).toBe(tout);
    expect(plaintes(b)).toEqual([]);
  });

  it('un pas tenu, le dessin tourné : le réglage n’est qu’à lui, et il s’entend là seulement', async () => {
    const b = await ouvrirLaBasse('steps-verrou');
    const neuf = await projet(b);
    const p9 = await b.ou('pas 9');
    await b.doigts('touchStart', [[p9.mx, p9.my, 1]]);
    await new Promise((ok) => setTimeout(ok, 450));
    await b.image();
    const d = await b.ou('dessin');
    // Deux glissés de l'autre doigt, le premier toujours posé.
    for (let g = 0; g < 2; g++) {
      const [x, y] = [d.x + 40, d.y + d.h - 20];
      await b.doigts('touchStart', [[p9.mx, p9.my, 1], [x, y, 2]]); // prettier-ignore
      for (let i = 1; i <= 8; i++) await b.doigts('touchMove', [[p9.mx, p9.my, 1], [x + 35 * i, y - 15 * i, 2]]); // prettier-ignore
      await b.image();
      if (g === 1) await photo(b, 'verrou-vrai');
      // Le second doigt se lève, le premier reste.
      await b.doigts('touchEnd', [[x + 280, y - 120, 2]]);
    }
    await b.doigts('touchEnd', []);
    await b.image();
    const verrou = (await lePas(b, 8)).verrous[COUPURE] ?? 0;
    // Deux glissés, presque toute la course : de 25 Hz à plus de 5 kHz.
    expect(verrou).toBeGreaterThan(5000);
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: COUPURE })).toBe(25);
    expect((await b.cibles()).filter((q) => q.nom === 'pas 9')).toHaveLength(1);

    // Le niveau de la piste, relevé à chaque image pendant deux tours, rangé par temps.
    await b.toucher('lecture');
    const crete = await b.page<number[]>(`(async () => {
      const b = ${ETAT}.battement, crete = [-120, -120, -120, -120];
      while (b.direct.pas < 48) {
        await new Promise((ok) => requestAnimationFrame(ok));
        const { pas } = b.direct;
        const db = Math.max(...(${A}.niveaux.tranches[${BASSE}] ?? [-120]));
        if (pas % 4 > 0.7 && pas % 4 < 2) crete[Math.floor(pas / 4) % 4] = Math.max(crete[Math.floor(pas / 4) % 4], db);
      }
      return crete;
    })()`);
    await b.toucher('lecture');
    // En décibels : le pas verrouillé s'ouvre, les trois autres restent sourds.
    const autres = Math.max(crete[0] ?? 0, crete[1] ?? 0, crete[3] ?? 0);
    expect(crete[2]).toBeGreaterThan(autres + 6);

    // Chaque glissé fut un « défaire ».
    await b.toucher('défaire');
    const moins = (await lePas(b, 8)).verrous[COUPURE] ?? 0;
    expect(moins).toBeGreaterThan(25);
    expect(moins).toBeLessThan(verrou);
    await b.toucher('refaire');
    // L'ôter : tenir le pas, toucher le dessin sur la molette qu'il porte.
    await b.doigts('touchStart', [[p9.mx, p9.my, 1]]);
    await new Promise((ok) => setTimeout(ok, 450));
    await b.image();
    await b.doigts('touchStart', [[p9.mx, p9.my, 1], [d.x + 30, d.my, 2]]); // prettier-ignore
    await b.doigts('touchEnd', [[d.x + 30, d.my, 2]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect((await lePas(b, 8)).verrous).toEqual({});
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('un pas vide qu’on tient et qu’on règle se pose du même geste', async () => {
    const b = await ouvrirLaBasse('steps-vide');
    const neuf = await projet(b);
    const [q, d] = [await b.ou('pas 2'), await b.ou('dessin')];
    await b.doigts('touchStart', [[q.mx, q.my, 1]]);
    await new Promise((ok) => setTimeout(ok, 450));
    await b.image();
    expect(await projet(b)).toBe(neuf);
    await b.doigts('touchStart', [[q.mx, q.my, 1], [d.mx, d.my, 2]]); // prettier-ignore
    for (let i = 1; i <= 5; i++) await b.doigts('touchMove', [[q.mx, q.my, 1], [d.mx + 20 * i, d.my, 2]]); // prettier-ignore
    await b.doigts('touchEnd', []);
    await b.image();
    const pose = await lePas(b, 1);
    expect([pose.reglages['pas.actif'], Object.keys(pose.verrous)]).toEqual([1, [COUPURE]]);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
  });
});

describe('garder et revenir', () => {
  const actifs = (b: BrasOuverts, ou = `${A}.projet`): Promise<number[]> =>
    b.page(`${ou}.pistes[${BASSE}].pas.slice(0, 16).flatMap((x, j) => x.reglages['pas.actif'] ? [j] : [])`);
  it('SPREAD s’entend avant de s’écrire ; KEEP l’écrit d’un « défaire », BACK le rend', async () => {
    const b = await ouvrirLaBasse('steps-spread');
    const neuf = await projet(b);
    await b.toucher('SPREAD');
    await b.toucher('HITS');
    expect(await projet(b)).toBe(neuf);
    expect(await actifs(b, `${A}.essai`)).toEqual([0, 4, 7, 10, 13]);
    await photo(b, 'spread-vrai');
    await b.toucher('KEEP');
    expect(await actifs(b)).toEqual([0, 4, 7, 10, 13]);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    await b.toucher('SPREAD');
    await b.toucher('OVER');
    await b.toucher('BACK');
    expect(await projet(b)).toBe(neuf);
    expect(await b.page(`${A}.essai`)).toBeNull();
    expect(plaintes(b)).toEqual([]);
  });

  it('un pas tenu qui a son réglage : KEEP range son son dans « My sounds »', async () => {
    const b = await ouvrirLaBasse('steps-garder');
    await b.page(`${A}.faire({ op: 'verrouiller', tranche: ${BASSE}, pas: 8, cible: '${COUPURE}', valeur: 3000 })`);
    await b.image();
    const miens = (): Promise<string[]> =>
      b.page(`JSON.parse(localStorage.getItem('mes-sons') ?? '[]').map((m) => m.fichier)`);
    const avant = (await miens()).length;
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('keep step sound');
    const p9 = await b.ou('pas 9');
    await b.doigts('touchStart', [[p9.mx, p9.my, 1]]);
    await new Promise((ok) => setTimeout(ok, 450));
    await b.image();
    await photo(b, 'garder-vrai');
    const k = await b.ou('keep step sound');
    await b.doigts('touchStart', [[p9.mx, p9.my, 1], [k.mx, k.my, 2]]); // prettier-ignore
    await b.doigts('touchEnd', [[k.mx, k.my, 2]]);
    await b.doigts('touchEnd', []);
    await b.image();
    const apres = await miens();
    expect(apres).toHaveLength(avant + 1);
    expect(apres.at(-1)).toMatch(/"filtre1\.coupure": ?3000/);
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: COUPURE })).toBe(25);
    expect(plaintes(b)).toEqual([]);
  });

  it('le point de retour : posé, puis le morceau y revient en jouant, d’un seul « défaire »', async () => {
    const b = await ouvrirLaBasse('steps-retour');
    const neuf = await projet(b);
    const passes = (): Promise<number> => b.page(`${ETAT}.battement.direct.pas`);
    await b.toucher('lecture');
    await b.toucher('return point');
    await b.toucher('pas 3');
    await b.toucher('réglage pas.roulement');
    await b.toucher('réglage pas.roulement');
    const change = await projet(b);
    await b.page(`new Promise((ok) => setTimeout(ok, 1200))`);
    await photo(b, 'retour-vrai');
    const avant = await passes();
    await b.toucher('return point');
    expect(await projet(b)).toBe(neuf);
    await b.page(`new Promise((ok) => setTimeout(ok, 600))`);
    // Au tempo de 120, huit pas font une seconde : la lecture a continué d'avancer, sans repartir.
    expect(await b.page(`${A}.joue`)).toBe(true);
    expect(await passes()).toBeGreaterThan(avant + 3);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(change);
    await b.toucher('lecture');
    expect(plaintes(b)).toEqual([]);
  });
});

describe('les variations', () => {
  it('quand joue un pas : la case WHEN le pose, le change, l’ôte et le défait ; le tour s’y lit', async () => {
    const b = await ouvrirLaBasse('steps-quand');
    const neuf = await projet(b);
    const condition = async (): Promise<number> => (await lePas(b, 4)).reglages['pas.condition'] ?? 0;
    await b.toucher('pas 5');
    // La choisir, puis le choix suivant : First.
    await b.toucher('réglage pas.condition');
    await b.toucher('réglage pas.condition');
    expect(await condition()).toBe(1);
    await photo(b, 'quand-arret');
    // Glissée, elle avance ; ramenée au bout, plus de condition.
    await b.glisser('réglage pas.condition', 50);
    expect(await condition()).toBeGreaterThan(1);
    await b.glisser('réglage pas.condition', -200);
    expect(await condition()).toBe(0);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    // Au premier tour il joue ; au deuxième, plus : le moteur dit d'où compter, et l'écran s'en sert.
    // La case est restée choisie : un toucher donne le choix suivant.
    await b.toucher('réglage pas.condition');
    expect(await condition()).toBe(1);
    await b.toucher('lecture');
    await b.attendre('le premier tour', `${ETAT}.battement.direct.pas > 5`);
    await photo(b, 'quand-tour-1');
    await b.attendre('le deuxième', `${ETAT}.battement.direct.pas > 21`);
    await photo(b, 'quand-tour-2');
    expect(await b.page(`${ETAT}.magasin.tours?.depuis ?? 0`)).toBe(0);
    await b.toucher('lecture');
    expect(plaintes(b)).toEqual([]);
  });

  it('en jouant, une lettre part à la mesure annoncée ; à l’arrêt, la piste part d’elle', async () => {
    const b = await ouvrirLaBasse('steps-lettres');
    // À l'arrêt.
    await b.toucher('variation B');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.depart' })).toBe(1);
    await b.attendre('elle en part', `${ETAT}.magasin.variations?.jouent[${BASSE}] === 1`);
    await b.toucher('défaire');
    await b.attendre('défait', `${ETAT}.magasin.variations?.jouent[${BASSE}] === 0`);
    await b.page(`${ETAT}.ici.montrer(0)`);

    await b.toucher('lecture');
    await b.attendre('elle joue', `${ETAT}.battement.direct.pas > 2`);
    await b.toucher('variation B');
    const attend = await b.attendre<number>('elle attend', `${ETAT}.magasin.variations?.attendent[${BASSE}] === 1 && ${ETAT}.magasin.variations.mesures[${BASSE}]`); // prettier-ignore
    await photo(b, 'lettre-attend');
    const pas = await b.page<number>(`(async () => {
      while (${ETAT}.magasin.variations.jouent[${BASSE}] !== 1) await new Promise((ok) => requestAnimationFrame(ok));
      return ${ETAT}.magasin.position.pas_morceau;
    })()`);
    // La télémétrie suit la musique d'une image ou deux.
    expect(pas).toBeGreaterThanOrEqual(attend * 16 - 0.5);
    expect(pas).toBeLessThan(attend * 16 + 2);
    // Rien ne s'en est écrit.
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.depart' })).toBe(0);
    await b.toucher('onglet tracks');
    await photo(b, 'lettres-des-lignes');
    await b.toucher('lecture');
    expect(plaintes(b)).toEqual([]);
  });

  it('la longueur : une mesure vide redit la phrase, une mesure écrite se joue telle quelle ; vider n’ôte que la sienne', async () => {
    const b = await ouvrirLaBasse('steps-longueur');
    const neuf = await projet(b);
    const actifs = (): Promise<number[]> =>
      b.page(`${A}.projet.pistes[${BASSE}].pas.flatMap((p, i) => (p.reglages['pas.actif'] ? [i] : []))`);
    await b.toucher('longueur');
    // B était écrite : elle reste. C et D, vides, redisent A et B.
    expect(await actifs()).toEqual([0, 4, 8, 12, 18, 22, 26, 30]);
    await b.toucher('longueur');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.longueur' })).toBe(64);
    expect(await actifs()).toEqual([0, 4, 8, 12, 18, 22, 26, 30, 32, 36, 40, 44, 50, 54, 58, 62]);
    // Dans la phrase, une lettre se montre sans rien lancer.
    await b.toucher('variation C');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.depart' })).toBe(0);
    await b.toucher('vider');
    expect(await actifs()).toEqual([0, 4, 8, 12, 18, 22, 26, 30, 50, 54, 58, 62]);
    await b.glisser('longueur', -60);
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.longueur' })).toBeLessThan(64);
    for (let i = 0; i < 4; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
  });
});

describe('huit lettres', () => {
  it('128 pas : retoucher la lettre qu’on regarde montre E à H, où l’on écrit comme ailleurs', async () => {
    const b = await ouvrirLaBasse('steps-huit');
    const neuf = await projet(b);
    const variations = async (): Promise<string[]> =>
      (await b.cibles()).flatMap((q) => (q.nom.startsWith('variation ') ? [q.nom.slice(10)] : []));
    const pas = (k: number): Promise<number> => b.valeur({ tranche: BASSE, rang: k, id: 'pas.actif' });
    expect(await variations()).toEqual(['A', 'B', 'C', 'D']);
    await b.toucher('variation A');
    expect(await variations()).toEqual(['E', 'F', 'G', 'H']);
    // E ne se lit pas encore : la montrer n'a rien lancé. On y écrit : c'est le pas 65.
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.depart' })).toBe(0);
    await b.toucher('pas 2');
    expect(await pas(65)).toBe(1);
    await photo(b, 'lettres-e-h');
    await b.toucher('défaire');
    await b.toucher('variation E');
    expect(await variations()).toEqual(['A', 'B', 'C', 'D']);
    for (let i = 0; i < 3; i++) await b.toucher('longueur');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'motif.longueur' })).toBe(128);
    expect(await pas(64)).toBe(1);
    expect(await pas(126)).toBe(1);
    // Les touches noires du piano, en bas, sont étroites depuis toujours.
    expect((await b.petites()).filter((x) => !x.startsWith('touche '))).toEqual([]);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('un morceau de la DS', () => {
  it('une mesure dont les notes sont au repos se compte vide : allonger y redit la phrase', async () => {
    // La mélodie de la démo garde quinze notes au repos par mesure ; on lui ôte le seul pas de la seconde.
    const MELODIE = 3;
    const p = projetFait(laDemoReprise(), [regle(MELODIE, 'motif.longueur', 16), regle(MELODIE, 'pas.actif', 0, 16)]);
    const b = await ouvrirLesBras('steps-de-la-ds', IPHONES.pro, { projet: p });
    await b.page(`${ETAT}.bras.choisir(${MELODIE})`);
    await b.toucher('onglet steps');
    const actifs = (): Promise<number[]> =>
      b.page(`${A}.projet.pistes[${MELODIE}].pas.flatMap((x, i) => (x.reglages['pas.actif'] ? [i] : []))`);
    expect(await actifs()).toEqual([0, 32, 48]);
    await b.toucher('longueur');
    expect(await actifs()).toEqual([0, 16, 32, 48]);
    expect(await b.page(`${A}.projet.pistes[${MELODIE}].pas[16]`)).toEqual(await b.page(`${A}.projet.pistes[${MELODIE}].pas[0]`)); // prettier-ignore
    expect(plaintes(b)).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  for (const [i, nom] of (['pro', 'petit'] as const).entries())
    it(`4 000 sur STEPS, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const { h, bas } = IPHONES[nom];
      const b = await ouvrirLesBras(`steps-hasard-${nom}`, IPHONES[nom], { finesse: 1 });
      const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 5) + i, 4000, h - bas, 'steps'));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([4000, 'pret']);
    });
});

describe('à l’œil', () => {
  for (const nom of ['pro', 'petit'] as const)
    it(`les planches, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      // La démo, avec de quoi voir une chance, un roulement, une durée, un degré, un réglage à soi.
      const projetDesPhotos = projetFait(laDemoReprise(), [
        regle(0, 'pas.chance', 60, 5),
        regle(0, 'pas.duree', 3, 8),
        regle(0, 'pas.condition', reglage('pas.condition').choix?.indexOf('3:4') ?? 0, 6),
        regle(BASSE, 'pas.roulement', 3, 6),
        regle(BASSE, 'pas.degre', 2, 12),
        { op: 'verrouiller', tranche: BASSE, pas: 3, cible: COUPURE, valeur: 900 },
      ]);
      const b = await ouvrirLesBras(`steps-photos-${nom}`, IPHONES[nom], { projet: projetDesPhotos, finesse: 3 });
      await b.toucher('onglet steps');
      await b.toucher('lecture');
      await b.attendre('la première mesure', `${ETAT}.battement.direct.pas > 6`);
      for (const [bras, vue] of [
        [1, 'accords'],
        [2, 'basse'],
        [3, 'arpege'],
      ] as const) {
        // prettier-ignore
        // Toucher le bras déjà choisi ouvrirait ses types.
        if (bras !== 1) await b.toucher(`bras ${bras}`);
        // Et toucher le pas déjà choisi l'ôterait.
        if (bras === 1) await b.toucher('pas 7');
        await photo(b, `${vue}-${nom}`);
        expect(await b.hors()).toEqual([]);
        expect(await b.petites(/^touche .*#/)).toEqual([]);
        // Un seul cadre par écran : celui du pas, ou celui d'une case.
        await b.toucher('réglage pas.velocite');
        // Compté dans l'image même : en lecture, celle d'après n'en refait qu'une part.
        expect(await b.page(`(() => { ${ETAT}.ecran.posee = ''; ${ETAT}.ecran.image(); return ${ETAT}.ecran.cadres; })()`)).toBe(1); // prettier-ignore
      }
      expect(plaintes(b)).toEqual([]);
    });
});
