// Un synthé en plugin sur une piste (S641), dans la nouvelle fenêtre avec le vrai moteur et le synthé d'essai du dépôt, le seul
// qui se charge. Aucun écran n'en parle encore (S622) : l'essai passe par ce que cet écran appellera, atelier.plugins. Le poser,
// l'entendre à la place des voix, l'enregistrer, l'annuler, l'exporter ; et là où il manque, la piste joue ses voix.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/plugin-synthe
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import {
  appliquer,
  lesPlugins,
  lireProjet,
  pasDe,
  projetNeuf,
  SYNTHE,
  type Operation,
  type Projet,
} from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { MOTEUR } from './lancer';
import { MELODIE, s } from './parcours';

afterEach(toutFermer);

const PLUGINS = join(dirname(MOTEUR), 'plugins');
const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const A = `${ICI}.atelier`;
const P = `${A}.plugins`;
const LUI = { id: '54414B4F455353414953594E00000001', nom: 'Essai Synth' };
const ETAT = `${P}.etat(${MELODIE}, ${SYNTHE}, ${s(LUI.id)})`;
const SYNTHE_ICI = `${A}.projet.pistes[${MELODIE}].synthe`;

function morceau(): Projet {
  const pas = Array.from({ length: 16 }, (_, i) => pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 60 } : {}));
  const operations: Operation[] = [
    { op: 'poser_pas', tranche: MELODIE, rang: 0, pas },
    // Ses voix ne laissent rien passer : ce qu'on entendra de la piste sera le synthé.
    { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'ampli.volume' }, valeur: -60 },
  ];
  return operations.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Synth'));
}
let n = 0;
/** Ces dossiers de plugins ; et de quoi garder leur liste et ranger les morceaux, à cet essai seul. */
function ouvrir(nom: string, projet: Projet, ...dossiers: string[]): Promise<BureauOuvert> {
  const la = join(BUILD, 'essais-app', `plugin-synthe-${process.pid}-${++n}`);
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

it('posé, il joue la piste ; enregistré, annulé, exporté ; là où il manque, les voix reviennent', async () => {
  const b = await ouvrir('plugin-synthe', morceau(), 'essai', 'synthes');
  await b.app.page(`${A}.lire()`);
  const voix = await niveau(b);
  expect(voix).toBeLessThan(-50);

  await b.app.page(`${P}.chercher()`);
  await b.attendre('la liste des synthés', `${P}.synthes.some((x) => x.id === ${s(LUI.id)})`);
  // Aucun synthé parmi les effets.
  expect(await b.app.page(`${P}.liste.trouves.some((x) => x.genres.includes('Instrument'))`)).toBe(false);
  await b.app.page(`${P}.poserUnSynthe(${MELODIE}, ${P}.synthes.find((x) => x.id === ${s(LUI.id)}))`);
  await b.attendre('il est là', `${ETAT} === 'la'`);
  // La musique ne s'est pas arrêtée.
  const lui = await niveau(b);
  expect(lui).toBeGreaterThan(-30);

  // Son état revient au morceau de lui-même, qui s'enregistre seul, en version 7.
  await b.attendre('son état', `${SYNTHE_ICI}?.plugin.etat.length > 0`);
  await b.attendre('enregistré', `!${A}.modifie && ${A}.fichier !== null`);
  const texte = readFileSync(await b.app.page<string>(`${A}.fichier.chemin`), 'utf8');
  expect(texte).toContain('"version": 7,');
  const ecrit = lireProjet(texte);
  expect(lesPlugins(ecrit)).toMatchObject([{ tranche: MELODIE, rang: SYNTHE, plugin: LUI }]);

  // Un seul « défaire » rend les voix ; refait, le même son.
  await b.app.page(`${A}.annuler()`);
  expect(await b.app.page(`${SYNTHE_ICI} === undefined`)).toBe(true);
  expect(Math.abs((await niveau(b)) - voix)).toBeLessThan(1);
  await b.app.page(`${A}.refaire()`);
  await b.attendre('le revoilà', `${ETAT} === 'la'`);
  expect(Math.abs((await niveau(b)) - lui)).toBeLessThan(0.5);
  await b.app.page(`${A}.arreter()`);

  // L'export rend ce qu'on entend : la piste seule, avec lui.
  const ou = join(b.dossier, 'export');
  mkdirSync(ou, { recursive: true });
  await b.oublier();
  await b.app.demander({ faire: 'dialogues', chemins: [ou] });
  await b.app.page(`window.atelier.fichiers.exporter({ nom: 'x', quoi: 1, format: 1, frequence: 48000, mesures: 1,
    noms: [{ tranche: ${MELODIE}, nom: 'melodie' }] })`);
  await b.attendre('l’export fini', `window.recus.some((m) => m.type === 'export_fini')`);
  expect((await b.recus('export_fini'))[0]).toMatchObject({ ok: 1 });
  const o = readFileSync(join(ou, 'melodie.wav'));
  const debut = o.indexOf('data', 12, 'latin1') + 8;
  const son = new Float32Array(Uint8Array.from(o.subarray(debut, debut + o.readUInt32LE(debut - 4))).buffer);
  const crete = 20 * Math.log10(son.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
  console.info(
    `les voix : ${voix.toFixed(1)} dB ; le synthé : ${lui.toFixed(1)} dB ; exporté : ${crete.toFixed(1)} dB`,
  );
  expect(crete).toBeGreaterThan(-30);
  await b.sansReproche();

  // Un autre Mac, qui ne l'a pas : le morceau s'ouvre, le dit, joue ses voix, et ne perd rien.
  const sans = await ouvrir('plugin-synthe-absent', ecrit, 'essai');
  await sans.attendre('il manque', `${ETAT} === 'manque'`);
  await sans.app.page(`${A}.lire()`);
  expect(Math.abs((await niveau(sans)) - voix)).toBeLessThan(1);
  expect(await sans.app.page(`${SYNTHE_ICI}.plugin.etat`)).toBe(ecrit.pistes[MELODIE]?.synthe?.plugin?.etat);
  await sans.sansReproche();
});
