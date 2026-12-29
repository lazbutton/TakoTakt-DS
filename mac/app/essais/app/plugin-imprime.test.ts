// Un bras imprimé (PRINT, S642), avec le vrai moteur et le synthé d'essai du dépôt, le seul qui se charge. L'imprimer pendant que
// la musique joue, comparer ses boucles au vivant, l'enregistrer ; puis l'ouvrir là où le plugin manque, sur un autre Mac et dans
// l'app d'un téléphone : on y entend le bras, pas ses voix. Aucun écran n'en parle encore (S622) : l'essai passe par ce que cet
// écran appellera, atelier.impressions.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/plugin-imprime
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { appliquer, auMorceau, lireProjet, ecrireProjet, pasDe, projetNeuf, SYNTHE, type Operation, type Projet } from '../../src/modele'; // prettier-ignore
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { ouvrirEtabli, TAILLES as SUR_TELEPHONE } from './etabli';
import { toutFermerLesCoques } from './coque-essai';
import { MOTEUR } from './lancer';
import { MELODIE, s } from './parcours';

afterEach(async () => {
  await toutFermer();
  await toutFermerLesCoques();
});

const PLUGINS = join(dirname(MOTEUR), 'plugins');
const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const A = `${ICI}.atelier`;
const LUI = { id: '54414B4F455353414953594E00000001', nom: 'Essai Synth' };

/** Une note par noire au synthé, deux accords : une boucle courte. Une autre phrase en B, que rien ne joue. Ses voix, elles, ne
 * laissent rien passer. */
function morceau(): Projet {
  const pas = Array.from({ length: 32 }, (_, i) =>
    pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': i < 16 ? 60 : 72 } : {}),
  );
  const operations: Operation[] = [
    { op: 'poser_pas', tranche: MELODIE, rang: 0, pas },
    { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'ampli.volume' }, valeur: -60 },
    { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'tranche.volume' }, valeur: -6 },
    { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: 2 },
    ...[0, 1].map((k): Operation => ({ op: 'regler', adresse: auMorceau('accord.duree', k), valeur: 4 })),
  ];
  return operations.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Print'));
}
let n = 0;
function ouvrir(nom: string, projet: Projet, ...dossiers: string[]): Promise<BureauOuvert> {
  const la = join(BUILD, 'essais-app', `plugin-imprime-${process.pid}-${++n}`);
  rmSync(la, { recursive: true, force: true });
  const [garde, icloud] = [join(la, 'garde'), join(la, 'icloud')];
  for (const d of [garde, icloud]) mkdirSync(d, { recursive: true });
  const env = {
    ATELIER_PLUGINS: dossiers.map((d) => join(PLUGINS, d)).join(':'),
    ATELIER_PLUGINS_GARDE: garde,
    ATELIER_DOSSIER: icloud,
  };
  return ouvrirLeBureau(nom, TAILLES.portable, { projet, env });
}
/** Le niveau de la piste : la plus haute crête de quarante relevés neufs, en dB. */
async function niveau(b: BureauOuvert): Promise<number> {
  await b.releves(10);
  await b.oublier();
  return b.attendre<number>('quarante relevés', `(window.releves.length >= 40 && window.haut(${MELODIE}, 40))`);
}

it('imprimé pendant qu’il joue, il s’entend pareil là où son plugin manque, sur un Mac et sur un téléphone', async () => {
  const b = await ouvrir('plugin-imprime', morceau(), 'essai', 'synthes');
  await b.app.page(`${A}.lire()`);
  await b.app.page(`${A}.plugins.chercher()`);
  await b.attendre('la liste des synthés', `${A}.plugins.synthes.some((x) => x.id === ${s(LUI.id)})`);
  await b.app.page(`${A}.plugins.poserUnSynthe(${MELODIE}, ${A}.plugins.synthes.find((x) => x.id === ${s(LUI.id)}))`);
  await b.attendre('il est là', `${A}.plugins.etat(${MELODIE}, ${SYNTHE}, ${s(LUI.id)}) === 'la'`);
  const vivant = await niveau(b);
  expect(vivant).toBeGreaterThan(-40);

  // L'imprimer : la musique ne s'arrête pas, et le morceau ne gagne qu'une annulation.
  const avant = await b.app.page<{ poids: number; pourquoi: null }>(`${A}.impressions.avant(${MELODIE})`);
  expect(avant.pourquoi).toBeNull();
  const fin = await b.app.page<{ ok: boolean; poids: number }>(`${A}.impressions.imprimer(${MELODIE})`);
  expect(fin).toMatchObject({ ok: true });
  expect(await b.app.page(`${A}.joue`)).toBe(true);
  expect(await b.app.page(`${A}.impressions.etat(${MELODIE})`)).toEqual({
    perime: false,
    autresNotes: false,
    manque: [],
    poids: fin.poids,
  });

  // Ses boucles à la place du plugin, sur place : le même niveau.
  await b.app.page(`${A}.impressions.ecouter(${MELODIE}, true)`);
  const boucles = await niveau(b);
  await b.app.page(`${A}.impressions.ecouter(${MELODIE}, false)`);
  await b.attendre('le revoilà', `${A}.plugins.etat(${MELODIE}, ${SYNTHE}, ${s(LUI.id)}) === 'la'`);
  expect(Math.abs((await niveau(b)) - vivant)).toBeLessThan(0.5);
  await b.attendre('enregistré', `!${A}.modifie && ${A}.fichier !== null`);
  const texte = readFileSync(await b.app.page<string>(`${A}.fichier.chemin`), 'utf8');
  expect(texte).toContain('"version": 8,');
  // Un pas de plus : elle n'est plus à jour, et le dit.
  await b.app.page(
    `${A}.faire({ op: 'regler', adresse: { tranche: ${MELODIE}, rang: 5, id: 'pas.actif' }, valeur: 1 })`,
  );
  expect(await b.app.page(`${A}.impressions.etat(${MELODIE}).perime`)).toBe(true);
  await b.app.page(`${A}.annuler()`);
  expect(await b.app.page(`${A}.impressions.etat(${MELODIE}).perime`)).toBe(false);
  await b.sansReproche();
  await b.app.page(`${A}.arreter()`);

  // Un autre Mac, qui n'a pas le plugin.
  const ecrit = lireProjet(texte);
  const sans = await ouvrir('plugin-imprime-absent', ecrit, 'essai');
  await sans.attendre('ses boucles', `${A}.impressions.joue(${MELODIE})`);
  await sans.app.page(`${A}.lire()`);
  const ailleurs = await niveau(sans);
  expect(await sans.app.page(`${A}.projet.pistes[${MELODIE}].synthe.plugin.id`)).toBe(LUI.id);
  await sans.sansReproche();

  // L'app d'un téléphone : le même moteur, embarqué, et jamais de plugin.
  const t = await ouvrirEtabli('plugin-imprime-telephone', SUR_TELEPHONE.iphone, { projet: ecrit });
  await t.page('window.etabliOuvert.atelier.lire()');
  await t.attendre('la lecture', 'window.ici?.lecture === 1');
  await t.page('window.oublier()');
  const telephone = await t.attendre<number>('quarante relevés', `window.releves.length >= 40 && window.haut(${MELODIE}, 40)`); // prettier-ignore
  // Ses pas effacés là : on n'entend plus l'ancien bras, qui n'est plus à l'écran. Défait, il revient, ses boucles avec lui.
  const surLui = 'window.etabliOuvert.atelier';
  const entendu = async (): Promise<number> => {
    await t.page('window.oublier()');
    return t.attendre<number>('quarante relevés', `window.releves.length >= 40 && window.haut(${MELODIE}, 40)`);
  };
  await t.page(`${surLui}.faire({ op: 'vider_motif', tranche: ${MELODIE} })`);
  expect(await t.page(`${surLui}.impressions.joue(${MELODIE})`)).toBe(false);
  await t.attendre('le silence', `${surLui}.impressions.etat(${MELODIE}).autresNotes`);
  await entendu();
  expect(await entendu()).toBeLessThan(telephone - 30);
  await t.page(`${surLui}.annuler()`);
  expect(await t.page(`${surLui}.impressions.joue(${MELODIE})`)).toBe(true);
  await entendu();
  expect(Math.abs((await entendu()) - telephone)).toBeLessThan(1);

  // La lettre B, qui n'est pas imprimée : ses notes, par ses voix. Sans elles, elle se tairait ; puis A, et ses boucles.
  await t.page(`${surLui}.lancerVariation(${MELODIE}, 1)`);
  const enB = `window.etabliOuvert.atelier.magasin.variations?.jouent[${MELODIE}] === 1`;
  await t.attendre('la lettre B', enB);
  await entendu();
  expect(await entendu()).toBeLessThan(telephone - 30);
  await t.page(`${surLui}.regler({ tranche: ${MELODIE}, rang: 0, id: 'ampli.volume' }, 100)`);
  expect(await t.page(`${surLui}.impressions.joue(${MELODIE})`)).toBe(true);
  await entendu();
  const sesVoix = await entendu();
  expect(sesVoix).toBeGreaterThan(-40);
  await t.page(`${surLui}.lancerVariation(${MELODIE}, 0)`);
  await t.attendre('la lettre A', enB.replace('=== 1', '=== 0'));
  await entendu();
  expect(Math.abs((await entendu()) - telephone)).toBeLessThan(1);

  expect(ecrireProjet(lireProjet(texte))).toBe(texte);
  console.info(`vivant ${vivant.toFixed(1)} dB ; imprimé ${boucles.toFixed(1)}, sans le plugin ${ailleurs.toFixed(1)}, sur un téléphone ${telephone.toFixed(1)} ; ${Math.round(fin.poids / 1000)} Ko, ${Math.round(avant.poids / 1000)} prévus`); // prettier-ignore
  for (const x of [boucles, ailleurs, telephone]) expect(Math.abs(x - vivant)).toBeLessThan(1);
});
