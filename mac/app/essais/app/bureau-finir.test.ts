// Ce qui manquait à COMPOSE (S834) et à LIVE sur le Mac, devant le vrai moteur, sous une vraie souris et un vrai clavier : taper une
// valeur ; CAPTURE ; l’énergie et le fill tenu de LIVE ; tout rendre. Les photos : mac/build/bureau-photos/finir-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import {
  ICI,
  ouvrirLeBureau,
  SUR_LE_MOT,
  TAILLES,
  toutFermer,
  type BureauOuvert,
  type OptionsDuBureau,
} from './bureau';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`finir-${nom}`), join(PHOTOS, `finir-${nom}.png`));
};
const A = `${ICI}.atelier`;
const [BASSE, MELODIE, KIT] = [1, 3, 4] as const;
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;
/** Le premier des pas que COMPOSE montre : la lettre de la section qu'on regarde, qui a son motif à elle dès qu'on y écrit. */
const debut = (tranche: number): string => `16 * ${ICI}.ecriture.depart(${tranche})`;
const choisir = async (b: BureauOuvert, t: number): Promise<void> => {
  await b.app.page(`void ${ICI}.bureau.choisir(${t})`);
  await b.image();
};
const ecrire = async (b: BureauOuvert, texte: string): Promise<void> => {
  await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: texte } });
  await b.image();
};
const annulable = async (b: BureauOuvert): Promise<boolean> => (await b.cibles()).some((q) => q.nom === 'défaire');

it('taper une valeur : un clic sur le nombre ou Entrée ouvre, Entrée écrit, Échap laisse ; un seul « défaire »', async () => {
  const b = await ouvrir('finir-taper', TAILLES.portable, { finesse: 2 });
  await choisir(b, BASSE);
  const saisie = (): Promise<string | null> => b.app.page(`${ICI}.bureau.saisie?.texte ?? null`);
  const macro = (rang: number) => ({ tranche: BASSE, rang, id: 'macro.valeur' as IdReglage });
  // Rien d'encadré : Entrée n'ouvre rien.
  await b.frapper('Enter');
  expect(await saisie()).toBe(null);
  const avant = await b.valeur(macro(0));
  // Son mot le choisit, et n'ouvre rien : Entrée le fait.
  await b.cliquer('réglage macro.valeur@0', SUR_LE_MOT);
  expect(await saisie()).toBe(null);
  await b.frapper('Enter');
  expect(await saisie()).toBe(String(avant));
  await b.frapper('Escape');
  await b.image();
  // Son nombre l'ouvre d'un clic.
  await b.cliquer('réglage macro.valeur@0');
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
  await b.cliquer('réglage macro.valeur@1', SUR_LE_MOT);
  expect(await b.valeur(macro(0))).toBe(64);
  await b.cliquer('réglage macro.valeur@0', { ...SUR_LE_MOT, fois: 2 });
  expect(await b.valeur(macro(0))).toBe(avant);

  // Sous la grille : la force d'un pas, et sa longueur sous un pas.
  await choisir(b, MELODIE);
  await b.app.page(`(() => { const { ecriture } = ${ICI}; const v = ecriture.vue;
    const k = v.motif.findIndex((e) => (e.p.reglages['pas.actif'] ?? 0) === 1); ecriture.prendre([k]); })()`);
  await b.image();
  const [k] = await b.app.page<number[]>(`${ICI}.ecriture.sel`);
  const pas = (id: string): Promise<number> =>
    b.app.page(`${A}.projet.pistes[${MELODIE}].pas[${debut(MELODIE)} + ${k}].reglages['${id}'] ?? 1`);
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
  await ecrire(b, '80');
  await b.frapper('Enter');
  await b.image();
  await b.frapper('Enter');
  expect(await saisie()).toBe('80');
  expect(await b.plaintes()).toEqual([]);
});

it('CAPTURE : jouée sans REC, la phrase s’écrit d’un clic, là où on l’a jouée ; un seul « défaire »', async () => {
  const b = await ouvrir('finir-reprendre', TAILLES.portable, { finesse: 2 });
  await choisir(b, MELODIE);
  // Une mesure vide : ce qui s'y écrit vient de CAPTURE.
  await b.app.page(`void ${A}.faire({ op: 'vider_motif', tranche: ${MELODIE} })`);
  await b.app.page(`void ${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'motif.longueur' }, 16)`);
  await b.image();
  const la = async (): Promise<boolean> => (await b.cibles()).some((q) => q.nom === 'CAPTURE');
  const ou = async (): Promise<number> => (await b.ou('REC')).mx;
  const avantLui = [await ou(), (await b.ou('défaire')).mx];
  expect(await la()).toBe(false);
  // À l'arrêt, ce qu'on joue ne se reprend pas.
  await b.app.page(`(async () => { ${A}.jeu.jouer(${MELODIE}, 60, 90); await new Promise((ok) => setTimeout(ok, 80)); ${A}.jeu.lever(60); })()`); // prettier-ignore
  expect(await la()).toBe(false);
  await b.cliquer('lecture');
  await b.attendre('elle avance', `${ICI}.magasin.position?.pas_morceau > 1`);
  const jouees = await b.app.page<number[]>(`(async () => {
    const { magasin, atelier } = ${ICI}, debuts = [];
    const fin = magasin.entendre((m) => { if (m.type === 'note_jouee' && m.velocite > 0) debuts.push(m.pas_morceau); });
    for (const n of [64, 67, 71]) {
      atelier.jeu.jouer(${MELODIE}, n, 90); await new Promise((ok) => setTimeout(ok, 120));
      atelier.jeu.lever(n); await new Promise((ok) => setTimeout(ok, 230));
    }
    fin(); return debuts;
  })()`);
  expect(jouees).toHaveLength(3);
  await b.attendre('CAPTURE', `${ICI}.ecran.cibles.some((q) => q.nom === 'CAPTURE')`);
  // Rien n'a bougé autour.
  expect([await ou(), (await b.ou('défaire')).mx]).toEqual(avantLui);
  await photo(b, 'capture');
  const pas = (): Promise<number[]> => b.app.page(`${A}.projet.pistes[${MELODIE}].pas.slice(${debut(MELODIE)}).slice(0, 16).flatMap((p, i) => (p.reglages['pas.actif'] ?? 0) === 1 ? [i] : [])`); // prettier-ignore
  await b.cliquer('CAPTURE');
  const attendus = [...new Set(jouees.map((d) => Math.round(d) % 16))].toSorted((x, y) => x - y);
  // Le swing du morceau peut rendre une note au pas d'à côté : au plus un pas.
  const ecrits = await pas();
  expect(ecrits).toHaveLength(attendus.length);
  for (const [i, k] of ecrits.entries()) expect(Math.abs(k - (attendus[i] ?? 99))).toBeLessThanOrEqual(1);
  expect(await la()).toBe(false);
  await photo(b, 'capture-ecrite');
  await b.cliquer('défaire');
  expect(await pas()).toEqual([]);
  // Une prise de REC finie ne laisse rien à reprendre.
  await b.cliquer('REC');
  await b.app.page(`(async () => { ${A}.jeu.jouer(${MELODIE}, 64, 90); await new Promise((ok) => setTimeout(ok, 120)); ${A}.jeu.lever(64); await new Promise((ok) => setTimeout(ok, 300)); })()`); // prettier-ignore
  expect(await la()).toBe(false);
  await b.cliquer('REC');
  await b.image();
  expect(await la()).toBe(false);
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(BORDS)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});

it('LIVE : l’énergie de la scène, celle de la main, un fill tenu ; le bouton droit sur un M rend tout', async () => {
  const b = await ouvrir('finir-live', TAILLES.petite, { finesse: 2 });
  await b.app.page(`void ${ICI}.bureau.aller('live')`);
  await b.image();
  const scene = (): Promise<number> => b.valeur({ tranche: 255, rang: 0, id: 'scene.energie' });
  const main = (): Promise<number> => b.app.page(`${ICI}.live.energie`);
  const fill = (): Promise<number | null> => b.app.page(`${ICI}.live.fill`);
  await b.tirer('réglage scene.energie', 50, 0);
  expect(await scene()).toBeGreaterThan(20);
  await b.cliquer('défaire');
  expect([await scene(), await annulable(b)]).toEqual([0, false]);
  // La main n'écrit rien.
  await b.tirer('réglage live.energie', -50, 0);
  expect(await main()).toBeLessThan(-0.4);
  expect(await annulable(b)).toBe(false);
  await b.frapper('Enter');
  await ecrire(b, '30');
  await b.frapper('Enter');
  await b.image();
  expect(await main()).toBeCloseTo(0.6, 6);
  await photo(b, 'live-energie');
  await b.cliquer('réglage live.energie', { fois: 2 });
  expect(await main()).toBe(0);
  // Tenu, puis lâché hors du mot.
  const { mx, my } = await b.ou('tenir un fill');
  await b.souris('mousePressed', mx, my);
  await b.image();
  expect(await fill()).not.toBe(null);
  await photo(b, 'live-fill');
  await b.souris('mouseMoved', mx, my + 200);
  await b.souris('mouseReleased', mx, my + 200);
  await b.image();
  expect(await fill()).toBe(null);

  // Deux bras coupés : un clic droit sur n'importe quel M.
  const muets = (): Promise<number[]> => b.app.page(`${A}.places.map((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }))`); // prettier-ignore
  for (const lieu of ['live', 'mix']) {
    await b.app.page(`void ${ICI}.bureau.aller('${lieu}')`);
    await b.image();
    await b.cliquer('couper 1');
    await b.cliquer('couper 3');
    expect((await muets()).filter((v) => v === 1)).toHaveLength(2);
    await b.cliquer('couper 2', { droit: true });
    expect((await muets()).every((v) => v === 0)).toBe(true);
    await b.cliquer('défaire');
    expect((await muets()).filter((v) => v === 1)).toHaveLength(2);
    await b.cliquer('couper 1', { droit: true });
  }
  await b.app.page(`void ${ICI}.bureau.aller('live')`);
  for (const taille of Object.values(TAILLES)) {
    await b.aLaTaille(taille);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
  }
  // Sans batterie, la rangée n'y est pas.
  await b.app.page(`void ${A}.faire({ op: 'retirer_piste', tranche: ${KIT} })`);
  await b.image();
  expect((await b.cibles()).some((q) => /energie|tenir un fill/.test(q.nom))).toBe(false);
  expect(await b.plaintes()).toEqual([]);
});

it('REC sur huit mesures : ce qu’on joue et ce qu’on tourne dans la cinquième s’écrit dans la cinquième', async () => {
  const b = await ouvrir('finir-rec-long');
  await choisir(b, MELODIE);
  await b.app.page(`void ${A}.faire({ op: 'vider_motif', tranche: ${MELODIE} })`);
  await b.app.page(`void ${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'motif.longueur' }, 128)`);
  await b.app.page(`void ${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 240)`);
  await b.cliquer('lecture');
  await b.attendre('la cinquième mesure', `${ICI}.magasin.position?.pas_morceau > 65`);
  await b.cliquer('REC');
  await b.app.page(`(async () => {
    const { atelier } = ${ICI}, attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
    atelier.jeu.jouer(${MELODIE}, 67, 90); await attendre(100); atelier.jeu.lever(67); await attendre(200);
    for (let i = 0; i < 12; i++) { atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'macro.valeur' }, 20 + i, 9e7); await attendre(50); }
    await attendre(600);
  })()`);
  await b.cliquer('REC');
  const ecrits = await b.app.page<
    [number, boolean, boolean][]
  >(`${A}.projet.pistes[${MELODIE}].pas.slice(${debut(MELODIE)}).flatMap((p, i) => {
    const [note, verrou] = [(p.reglages['pas.actif'] ?? 0) === 1, Object.keys(p.verrous).length > 0];
    return note || verrou ? [[i, note, verrou]] : []; })`);
  expect(ecrits.filter(([, note]) => note)).toHaveLength(1);
  expect(ecrits.filter(([, , verrou]) => verrou).length).toBeGreaterThan(3);
  // Rien dans les quatre premières : c'est là que tout tombait.
  expect(ecrits.filter(([i]) => i < 64)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});
