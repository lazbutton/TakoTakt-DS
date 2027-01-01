// Ce qui manquait à COMPO et à LIVE sur le Mac, devant le vrai moteur, sous une vraie souris et un vrai clavier : taper une
// valeur. Les photos : mac/build/bureau-photos/finir-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`finir-${nom}`), join(PHOTOS, `finir-${nom}.png`));
};
const A = `${ICI}.atelier`;
const [BASSE, MELODIE, KIT] = [1, 3, 4] as const;
const choisir = async (b: BureauOuvert, t: number): Promise<void> => {
  await b.app.page(`void ${ICI}.bureau.choisir(${t})`);
  await b.image();
};
const ecrire = async (b: BureauOuvert, texte: string): Promise<void> => {
  await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: texte } });
  await b.image();
};
const annulable = async (b: BureauOuvert): Promise<boolean> => (await b.cibles()).some((q) => q.nom === 'défaire');

it('taper une valeur : Entrée ouvre, Entrée écrit, Échap laisse ; un seul « défaire »', async () => {
  const b = await ouvrirLeBureau('finir-taper', TAILLES.portable, { finesse: 2 });
  await choisir(b, BASSE);
  const saisie = (): Promise<string | null> => b.app.page(`${ICI}.bureau.saisie?.texte ?? null`);
  const macro = (rang: number) => ({ tranche: BASSE, rang, id: 'macro.valeur' as IdReglage });
  // Rien d'encadré : Entrée n'ouvre rien.
  await b.frapper('Enter');
  expect(await saisie()).toBe(null);
  const avant = await b.valeur(macro(0));
  await b.cliquer('réglage macro.valeur@0');
  await b.frapper('Enter');
  expect(await saisie()).toBe(String(avant));
  await photo(b, 'taper');
  await ecrire(b, '37');
  await photo(b, 'taper-37');
  await b.frapper('Enter');
  await b.image();
  expect([await saisie(), await b.valeur(macro(0))]).toEqual([null, 37]);
  await b.cliquer('défaire');
  expect([await b.valeur(macro(0)), await annulable(b)]).toEqual([avant, false]);
  // Échap n'écrit rien, et garde le cadre.
  await b.frapper('Enter');
  await ecrire(b, '12');
  await b.frapper('Escape');
  await b.image();
  expect([await saisie(), await b.valeur(macro(0)), await annulable(b)]).toEqual([null, avant, false]);
  expect(await b.app.page(`${ICI}.bureau.croix`)).toBe('macro.valeur@0');
  // Un clic ailleurs écrit ; les deux clics remettent toujours.
  await b.frapper('Enter');
  await ecrire(b, '64');
  await b.cliquer('réglage macro.valeur@1');
  expect(await b.valeur(macro(0))).toBe(64);
  await b.cliquer('réglage macro.valeur@0', { fois: 2 });
  expect(await b.valeur(macro(0))).toBe(avant);

  // Sous la grille : la force d'un pas, et sa longueur sous un pas.
  await choisir(b, MELODIE);
  await b.app.page(`(() => { const { ecriture } = ${ICI}; const v = ecriture.vue;
    const k = v.motif.findIndex((e) => (e.p.reglages['pas.actif'] ?? 0) === 1); ecriture.prendre([k]); })()`);
  await b.image();
  const [k] = await b.app.page<number[]>(`${ICI}.ecriture.sel`);
  const pas = (id: string): Promise<number> => b.app.page(`${A}.projet.pistes[${MELODIE}].pas[${k}].reglages['${id}']`);
  await b.cliquer('réglage pas.velocite');
  await b.frapper('Enter');
  await ecrire(b, '71');
  await b.frapper('Enter');
  await b.cliquer('réglage pas.duree');
  await b.frapper('Enter');
  await photo(b, 'taper-pas');
  await ecrire(b, '0.4');
  await b.frapper('Enter');
  await b.image();
  expect([await pas('pas.velocite'), await pas('pas.duree'), await pas('pas.part')]).toEqual([71, 1, 40]);

  // Un fût : sa molette se lit autrement que ce qu'elle écrit.
  await choisir(b, KIT);
  await b.cliquer('réglage fut_huit.declin@0');
  await b.frapper('Enter');
  await ecrire(b, '80');
  await b.frapper('Enter');
  await b.image();
  await b.frapper('Enter');
  expect(await saisie()).toBe('80');
  expect(await b.plaintes()).toEqual([]);
});
