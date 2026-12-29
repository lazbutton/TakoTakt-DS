// Les bras du Mac sur l'iPhone debout, devant le vrai moteur : ce que l'écran dit de chacun, et qu'aucun geste n'y reste muet
// sans raison. Les deux morceaux sont ceux du contrat : un bras à plugin imprimé (v8), un qui ne l'est pas (v7). Les photos :
// mac/build/bras-photos/imprime-…
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { IMPRIME as T } from '../../src/interface/textes/bras-imprime';
import { lireProjet, type Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';

afterEach(toutFermerLesCoques);

const MAC = join(import.meta.dirname, '..', '..', '..');
const PHOTOS = join(MAC, 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const vecteur = (nom: string): Projet =>
  lireProjet(readFileSync(join(MAC, 'contrats', 'vecteurs', 'projets', `${nom}.atelier`), 'utf8'));
const [ACCORDS, BASSE, GENERAL] = [0, 1, 7];
const A = `${ETAT}.atelier`;
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
const photo = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `imprime-${nom}.png`));
};
const dit = (b: BrasOuverts, tranche = BASSE): Promise<string | null> => b.page(`${ETAT}.imprime.dit(${tranche})`);
const joue = (b: BrasOuverts): Promise<boolean> => b.page(`${A}.impressions.joue(${BASSE})`);
/** Ce que dit le bocal qui passe ; null : aucun. */
const bocal = (b: BrasOuverts): Promise<string | null> =>
  b.page(`(() => { const p = ${ETAT}.briques.sur('bras'); return p?.ecran === 'bocal' ? p.etat.quoi : null; })()`);
const oterLeBocal = (b: BrasOuverts): Promise<unknown> => b.page(`void (${ETAT}.briques.passage = null)`);
const attendreLeBocal = (b: BrasOuverts, quoi: string): Promise<unknown> =>
  b.attendre(`le bocal « ${quoi} »`, `${ETAT}.briques.sur('bras')?.etat.quoi === ${JSON.stringify(quoi)}`);

async function ouvrir(nom: string, projet: Projet, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { projet });
  await b.page(`${ETAT}.bras.choisir(${BASSE})`);
  await b.page(`(() => { window.C = []; window.atelier.moteur.recevoir((lot) => { for (const m of lot)
    if (m.type === 'niveaux') window.C.push(m.tranches.map((t) => Math.max(t.crete_g, t.crete_d))); }); })()`);
  return b;
}
const aller = async (b: BrasOuverts, onglet: string): Promise<void> => {
  await b.page(`${ETAT}.bras.aller('${onglet}')`);
  await b.image();
};
/** La plus haute crête de la basse, telle que le moteur la dit, sur quatre mesures de ce morceau et plus. */
async function crete(b: BrasOuverts, tranche = BASSE): Promise<number> {
  await b.page('void (window.C = [])');
  await b.attendre('des niveaux', 'window.C.length > 260', 30_000);
  return b.page(`Math.max(...window.C.slice(30).map((l) => l[${tranche}]))`);
}

describe('un bras imprimé', () => {
  it('se dit imprimé ; CUTOFF ne s’y entend pas, l’écran le dit ; un toucher lui rend ses voix, un « défaire » l’impression', async () => {
    const b = await ouvrir('imprime-son', vecteur('v8_imprime'));
    expect([await joue(b), await dit(b), await dit(b, ACCORDS)]).toEqual([true, T.cas.imprime, null]);
    await b.page(`${A}.lire()`);
    const avant = await crete(b);
    expect(avant).toBeGreaterThan(-60);
    await aller(b, 'sound');
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    await b.toucher('groupe filtre');
    const coupure = 'réglage filtre1.coupure@0';
    await b.glisser(coupure, -160);
    await attendreLeBocal(b, T.annonces.muet[0]);
    expect(await dit(b)).toBe(T.muet);
    // Il l'a dit, et il a raison : les mêmes boucles.
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBeLessThan(60);
    expect(Math.abs((await crete(b)) - avant)).toBeLessThan(0.5);
    // Il ne le répète pas sur le dessin tant qu'on reste à ce bras ; sous le nom, si.
    await oterLeBocal(b);
    await b.glisser(coupure, 20);
    expect([await dit(b), await bocal(b)]).toEqual([T.muet, null]);
    // Rien ne s'est ôté tout seul. Revenu au bras, il le redit, et un toucher en sort.
    expect(await joue(b)).toBe(true);
    await b.toucher('bras 1');
    await b.toucher('bras 2');
    await b.glisser(coupure, -30);
    await attendreLeBocal(b, T.annonces.muet[0]);
    const ecrit = await morceau(b);
    await b.page('new Promise((ok) => setTimeout(ok, 500))');
    await b.toucher('dessin');
    expect([await joue(b), await dit(b), await bocal(b)]).toEqual([false, T.cas.sans, null]);
    const siennes = await crete(b);
    expect(Math.abs(siennes - avant)).toBeGreaterThan(1);
    await b.toucher('défaire');
    expect([await morceau(b), await joue(b)]).toEqual([ecrit, true]);
    expect(Math.abs((await crete(b)) - avant)).toBeLessThan(0.5);
    // Par MORE aussi, à tête reposée.
    await b.page(`${ETAT}.bras.ouvrir('plus')`);
    await b.image();
    // Le son d'avant, sans son plug-in, ne serait pas ce qu'on entendait : COMPARE s'éteint.
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('COMPARE');
    await b.toucher(T.sortir[0]);
    expect(await joue(b)).toBe(false);
    const mots = (await b.cibles()).map((q) => q.nom);
    expect([mots.includes(T.sortir[0]), mots.includes('COMPARE')]).toEqual([false, true]);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(ecrit);
    expect(plaintes(b)).toEqual([]);
  });

  it('une note de plus, et il joue ses voix : la pieuvre le dit une fois ; défait, il rejoue l’impression', async () => {
    const b = await ouvrir('imprime-notes', vecteur('v8_imprime'));
    await b.page(`${A}.lire()`);
    const avant = await crete(b);
    await aller(b, 'steps');
    const vide = await b.page<number>(`${A}.projet.pistes[${BASSE}].pas.findIndex((p) => p.reglages['pas.actif'] !== 1) + 1`); // prettier-ignore
    await b.toucher(`pas ${vide}`);
    await attendreLeBocal(b, T.annonces.notes[0]);
    expect([await joue(b), await dit(b)]).toEqual([false, T.cas.notes]);
    expect(Math.abs((await crete(b)) - avant)).toBeGreaterThan(1);
    await oterLeBocal(b);
    await b.toucher('défaire');
    expect([await joue(b), await dit(b), await bocal(b)]).toEqual([true, T.cas.imprime, null]);
    expect(Math.abs((await crete(b)) - avant)).toBeLessThan(0.5);
    await b.toucher(`pas ${vide}`);
    await b.image();
    expect([await joue(b), await bocal(b)]).toEqual([false, null]);
    expect(plaintes(b)).toEqual([]);
  });

  it('le tempo le vieillit ; une variation pas imprimée joue ses voix ; une variante emporte le plug-in, et le dit', async () => {
    const b = await ouvrir('imprime-vieilli', vecteur('v8_imprime'));
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 200)`);
    // À un autre tempo que le sien, l'impression hache : il le dit, et une fois.
    await attendreLeBocal(b, T.annonces.tempo[0]);
    expect([await joue(b), await dit(b)]).toEqual([true, T.cas.vieilli]);
    await oterLeBocal(b);
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 190)`);
    await b.image();
    expect(await bocal(b)).toBe(null);
    for (let i = 0; i < 2; i++) await b.toucher('défaire');
    expect(await dit(b)).toBe(T.cas.imprime);
    await b.page(`${A}.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 4`);
    await b.page(`${A}.lancerVariation(${BASSE}, 3)`);
    await b.attendre('D joue', `${ETAT}.magasin.variations?.jouent[1] === 3`);
    await attendreLeBocal(b, T.annonces.lettre[0]);
    expect(await dit(b)).toBe(T.cas.lettre);
    await b.page(`${A}.lancerVariation(${BASSE}, null)`);
    await b.attendre('A rejoue', `${ETAT}.magasin.variations?.jouent[1] === 0`);
    expect(await dit(b)).toBe(T.cas.imprime);
    await oterLeBocal(b);
    const ecrit = await morceau(b);
    await b.page(`${ETAT}.bras.ouvrir('plus')`);
    await b.image();
    await b.toucher('VARY');
    await attendreLeBocal(b, T.annonces.parti[0]);
    expect([await dit(b), await b.page(`${A}.projet.pistes[${BASSE}].synthe === undefined`)]).toEqual([null, true]);
    await b.toucher('défaire');
    expect([await morceau(b), await dit(b)]).toEqual([ecrit, T.cas.imprime]);
    // La liste des sons : en parcourir un ne l'ôte pas encore ; le prendre, si.
    await b.page(`${ETAT}.briques.passage = null`);
    await b.page(`${ETAT}.bras.ouvrir('sons')`);
    expect(await b.page(`${A}.projet.pistes[${BASSE}].synthe !== undefined`)).toBe(true);
    expect(plaintes(b)).toEqual([]);
  });

  it('visé dans TOUCH, il s’entend : FILTER, sur les boucles comme sur des voix', async () => {
    const b = await ouvrir('imprime-touch', vecteur('v8_imprime'));
    await b.page(`${A}.lire()`);
    // Au général : le niveau d'une piste se mesure avant ses gestes. Rien d'autre que la basse ne joue.
    const avant = await crete(b, GENERAL);
    await aller(b, 'touch');
    await b.toucher('viser 2');
    const q = await b.ou('surface');
    // À droite : il ne reste que l'aigu, et c'est une basse.
    await b.doigts('touchStart', [[q.x + q.l - 6, q.my]]);
    const filtre = await crete(b, GENERAL);
    await b.doigts('touchEnd', []);
    expect(filtre).toBeLessThan(avant - 2);
    expect(await dit(b)).toBe(T.cas.imprime);
    expect(plaintes(b)).toEqual([]);
  });

  it('COPY, TYPE, REMOVE, COMPARE et CATCH : ce que devient l’impression', async () => {
    const b = await ouvrir('imprime-gestes', vecteur('v8_imprime'));
    const neuf = await morceau(b);
    const type = async (): Promise<void> => {
      await b.page(`(() => { const { bras } = ${ETAT}; bras.fermer(); bras.ouvrir('type'); })()`);
      await b.image();
    };
    // La copie est imprimée aussi.
    await type();
    await b.toucher('COPY');
    const copie = await b.page<number>(`${A}.piste`);
    expect([copie !== BASSE, await dit(b, copie), await dit(b)]).toEqual([true, T.cas.imprime, T.cas.imprime]);
    await type();
    await b.toucher('REMOVE');
    expect(await b.page(`${A}.places.includes(${copie})`)).toBe(false);
    // Un kit n'a pas d'impression ; redevenu basse, il retrouve la sienne.
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await type();
    await b.toucher('type batterie');
    await b.attendre('un kit', `${A}.estUnKit(${A}.piste)`);
    expect(await dit(b, await b.page<number>(`${A}.piste`))).toBe(null);
    await type();
    await b.toucher('type basse');
    await b.attendre('une basse', `!${A}.estUnKit(${A}.piste)`);
    expect(await dit(b)).toBe(T.cas.imprime);
    for (let i = 0; i < 8 && (await morceau(b)) !== neuf; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    // CATCH prend ce qu'on entend : les boucles du Mac deviennent huit tranches.
    await b.page(`${A}.lire()`);
    await b.attendre('trois mesures', `${ETAT}.magasin.position?.pas_morceau > 50`, 30_000);
    await type();
    await b.toucher('type boucle');
    await b.attendre('la boucle', `${A}.projet.pistes[${A}.piste]?.futs[0]?.echantillon !== undefined`, 30_000);
    expect(await dit(b, await b.page<number>(`${A}.piste`))).toBe(null);
    expect(plaintes(b)).toEqual([]);
  });
});

it('un bras à plug-in pas imprimé le dit, et ses gestes s’entendent ; un bras ordinaire ne dit rien', async () => {
  const b = await ouvrir('imprime-sans', vecteur('v7_synthe'));
  expect(await b.page(`${A}.places.map((t) => ${ETAT}.imprime.dit(t))`)).toEqual([null, T.cas.sans, null, null, null]);
  await aller(b, 'sound');
  await b.toucher('groupe filtre');
  await b.glisser('réglage filtre1.coupure@0', -40);
  await b.toucher('bras 1');
  await b.glisser('réglage filtre1.coupure@0', -40);
  await b.image();
  expect([await dit(b), await dit(b, ACCORDS), await bocal(b)]).toEqual([T.cas.sans, null, null]);
  expect(plaintes(b)).toEqual([]);
});

for (const [nom, iphone] of [
  ['petit', IPHONES.petit],
  ['grand', IPHONES.grand],
] as const)
  it(`les photos de chaque cas, puis des gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
    const b = await ouvrir(`imprime-photos-${nom}`, vecteur('v8_imprime'), iphone);
    const deux = async (cas: string): Promise<void> => {
      await oterLeBocal(b);
      await aller(b, 'tracks');
      await photo(b, `${cas}-tracks-${nom}`);
      await aller(b, 'sound');
      await photo(b, `${cas}-sound-${nom}`);
    };
    await deux('imprime');
    await b.toucher('groupe filtre');
    await b.glisser('réglage filtre1.coupure@0', -60);
    await attendreLeBocal(b, T.annonces.muet[0]);
    await b.page('new Promise((ok) => setTimeout(ok, 700))');
    await photo(b, `muet-${nom}`);
    await b.page(`${ETAT}.bras.ouvrir('plus')`);
    await oterLeBocal(b);
    await photo(b, `more-${nom}`);
    await b.page(`${ETAT}.bras.fermer()`);
    await b.attendre(
      'les mots de tous les jours',
      `${ETAT}.imprime.dit(${BASSE}) === ${JSON.stringify(T.cas.vieilli)}`,
    );
    await deux('vieilli');
    await b.toucher('défaire');
    await aller(b, 'steps');
    await b.toucher('pas 3');
    await attendreLeBocal(b, T.annonces.notes[0]);
    await b.page('new Promise((ok) => setTimeout(ok, 700))');
    await photo(b, `notes-${nom}`);
    await deux('notes');
    await b.toucher('défaire');
    await b.page(`${ETAT}.imprime.sortir(${BASSE})`);
    await deux('sans');
    await b.toucher('défaire');
    await b.page(`${ETAT}.bras.ouvrir('song')`);
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 200)`);
    await attendreLeBocal(b, T.annonces.tempo[0]);
    await b.page('new Promise((ok) => setTimeout(ok, 700))');
    await photo(b, `tempo-${nom}`);
    await b.page(`${ETAT}.bras.fermer()`);
    await b.toucher('défaire');
    const bilan = await auHasard(b, 'sound', BASSE, 2000);
    expect(bilan.erreurs).toEqual([]);
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    expect(plaintes(b)).toEqual([]);
  });
