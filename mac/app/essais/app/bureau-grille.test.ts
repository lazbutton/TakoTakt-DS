// La grille, dans COMPOSE (S610, S834), devant le vrai moteur et sous une vraie souris : écrire une mélodie, une basse, des
// accords, une boucle ; prendre, copier, pousser ; les sections et les mesures ; le temps qu'une note met à se voir ; des
// gestes au hasard, qui se défont tous. Les photos aux quatre tailles : mac/build/bureau-photos/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { attraper, auMorceau, reglageDeScene, variationDeScene, type Operation, type Projet } from '../../src/modele';
import { MENU } from '../../src/interface/textes/compose-aide';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert, type OptionsDuBureau } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { laDemoReprise, projetFait, regle, s } from './parcours';
import { ETALON, lenteur, MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `compose-${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const E = `${ICI}.ecriture`;
const C = `${ICI}.compose`;
/** La page où l'on compose : on y écrit dans une section, pas dans une lettre (S824). */
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });
/** Le rang, dans le bras, du pas « k » de la phrase que la section montre : elle a pu prendre un motif à elle. */
const rang = (b: BureauOuvert, k: number): Promise<number> => b.app.page(`16 * ${E}.depart() + ${k}`);
/** La barre n'a pas encore COMPOSE (S832) : des gestes au hasard qui la quittent y sont ramenés. */
const RAMENER = `void (window.ramener ??= setInterval(() => { const { bureau } = ${ICI}; if (bureau.lieu !== 'compose') bureau.aller('compose'); }, 0))`;
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;
/** Dans la plus petite fenêtre, M et S de huit fûts font une vingtaine de points au lieu de vingt-quatre (S805, au plan). */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;
const [BASSE, MELODIE, BATTERIE] = [1, 3, 4] as const;
/** La démo, sa mélodie vidée sur une mesure ; et sa batterie changée en boucle, si on veut. */
function leMorceau(boucle = false): Projet {
  const p = projetFait(laDemoReprise(), [
    { op: 'vider_motif', tranche: MELODIE },
    regle(MELODIE, 'motif.longueur', 16),
  ]);
  if (!boucle) return p;
  const tranches = Array.from({ length: 8 }, () => Buffer.alloc(48_000).toString('base64'));
  return projetFait(p, [attraper(p, { mesures: 2, mesure: 0, tempo: 124, frequence: 48_000, canaux: 1, gain: 0, tranches }, { tranche: BATTERIE })]); // prettier-ignore
}
/** Les notes de la phrase : « pas:hauteur×durée ». */
const notes = (b: BureauOuvert): Promise<string> =>
  b.app.page(`${E}.notes.map((x) => x.k + ':' + x.hauteur + '×' + x.duree).join(' ')`);
const pas = async (b: BureauOuvert): Promise<number[]> => (await notes(b)).split(' ').filter((x) => x !== '').map((x) => parseInt(x, 10)); // prettier-ignore
const prises = (b: BureauOuvert): Promise<number[]> => b.app.page(`[...${E}.sel]`);
/** Le milieu de cette case, de 0 à 1 dans la cible : le pas k sur n, la ligne l sur nb. */
const dans = (k: number, l: number, n = 16, nb = 1): [number, number] => [(k + 0.5) / n, (l + 0.5) / nb];
const lignes = async (b: BureauOuvert): Promise<number> => {
  const h = (await b.ou('grille')).h / (await b.app.page<number>(`${ICI}.ecran.place.s`));
  return Math.min(Math.max(Math.floor(h / 17), 9), 22);
};
/** Le morceau, clés rangées : un « défaire » les rend dans un autre ordre. */
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);

describe('une mélodie, à la souris seule', () => {
  it('poser, allonger, pousser, ôter : chaque geste, un seul « défaire »', async () => {
    const b = await ouvrir('bureau-melodie', TAILLES.portable, { projet: leMorceau() });
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    const { l, h } = await b.ou('grille');
    const [w, r] = [l / 16, h / nb];
    expect(await notes(b)).toBe('');
    /** Fait ce geste, vérifie ce qu'il donne, le défait d'un coup, le refait. */
    const geste = async (
      faire: () => Promise<void>,
      attendu: (avant: string, apres: string) => void,
    ): Promise<void> => {
      const avant = await notes(b);
      await faire();
      const apres = await notes(b);
      attendu(avant, apres);
      await b.cliquer('défaire');
      expect(await notes(b)).toBe(avant);
      await b.cliquer('refaire');
      expect(await notes(b)).toBe(apres);
    };
    // Cliquer pose ; tirer du même geste allonge.
    await geste(() => b.cliquer('grille', { ou: dans(2, 5, 16, nb) }), (_, x) => expect(x).toMatch(/^2:\d+×1$/)); // prettier-ignore
    await geste(() => b.tirer('grille', 2.1 * w, 0, { ou: dans(6, 3, 16, nb) }), (_, x) => expect(x).toMatch(/ 6:\d+×3$/)); // prettier-ignore
    // Par son milieu, elle se pousse : deux pas, une ligne plus haut. Le premier clic l'a déjà choisie, tirer ne l'ôte pas.
    await geste(() => b.tirer('grille', 2 * w, -r, { ou: dans(6, 3, 16, nb) }), (_, x) => expect(x).toMatch(/ 8:\d+×3$/)); // prettier-ignore
    // Par son bout droit, elle s'allonge.
    await geste(() => b.tirer('grille', 2 * w, 0, { ou: [(11 - 0.1) / 16, 2.5 / nb] }), (_, x) => expect(x).toMatch(/ 8:\d+×5$/)); // prettier-ignore
    // Recliquer l'ôte ; le bouton droit aussi.
    await b.cliquer('grille', { ou: dans(2, 5, 16, nb) });
    await geste(() => b.cliquer('grille', { ou: dans(2, 5, 16, nb) }), (_, x) => expect(x).toMatch(/^8:\d+×5$/)); // prettier-ignore
    await geste(() => b.auMenu('grille', MENU.oterIci, { ou: dans(8, 2, 16, nb) }), (_, x) => expect(x).toBe('')); // prettier-ignore
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });

  it('LENGTH sous un pas : par sa case, et par le bout de la note', async () => {
    const b = await ouvrir('bureau-note-courte', TAILLES.petite, { projet: leMorceau() });
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    const w = (await b.ou('grille')).l / 16;
    await b.cliquer('grille', { ou: dans(2, 5, 16, nb) });
    const posee = await notes(b);
    const tenue = async (): Promise<number> => Number((await notes(b)).split('×')[1]);
    for (let i = 0; i < 12 && (await tenue()) !== 0.4; i++) {
      const crans = Math.round((0.4 - (await tenue())) * 10);
      await b.tirer('réglage pas.duree', Math.sign(crans) * (3 + 3 * Math.abs(crans)), 0);
    }
    expect(await tenue()).toBe(0.4);
    await photo(b, 'note-0.4');
    // Deux clics la rendent à un pas ; puis le bout de la note, tiré vers la gauche.
    await b.cliquer('réglage pas.duree', { fois: 2 });
    expect(await notes(b)).toBe(posee);
    await b.tirer('grille', -0.5 * w, 0, { ou: [(3 - 0.06) / 16, 5.5 / nb] });
    expect(await tenue()).toBeGreaterThan(0.2);
    expect(await tenue()).toBeLessThan(0.8);
    const deux = await rang(b, 2);
    await b.app.page(
      `[['pas.duree', 3], ['pas.part', 75]].forEach(([id, v]) => ${A}.regler({ tranche: ${MELODIE}, rang: ${deux}, id }, v))`,
    );
    await b.image();
    expect(await tenue()).toBe(2.75);
    await photo(b, 'note-2.75');
    await b.app.page(
      `[['pas.duree', 1], ['pas.part', 10]].forEach(([id, v]) => ${A}.regler({ tranche: ${MELODIE}, rang: ${deux}, id }, v))`,
    );
    await b.cliquer('8 mesures');
    await photo(b, 'note-0.1-huit-mesures');
    expect([await b.hors(), await b.petites(BORDS), await b.plaintes()]).toEqual([[], [], []]);
  });

  it('quand joue une note : la case WHEN à la souris la pose, la change, l’ôte et la défait', async () => {
    const b = await ouvrir('bureau-quand', TAILLES.portable, { projet: leMorceau() });
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    const condition = (): Promise<number> =>
      b.app.page<number>(
        `Math.max(0, ...${ICI}.atelier.projet.pistes[3].pas.map((x) => x.reglages['pas.condition'] ?? 0))`,
      );
    await b.cliquer('grille', { ou: dans(2, 5, 16, nb) });
    const posee = await notes(b);
    // Un clic la choisit, un autre donne le choix suivant : First.
    await b.cliquer('réglage pas.condition');
    await b.cliquer('réglage pas.condition');
    expect(await condition()).toBe(1);
    await b.tirer('réglage pas.condition', 0, -60);
    expect(await condition()).toBeGreaterThan(1);
    await b.tirer('réglage pas.condition', 0, 400);
    expect(await condition()).toBe(0);
    for (let i = 0; i < 3; i++) await b.cliquer('défaire');
    expect(await condition()).toBe(0);
    expect(await notes(b)).toBe(posee);
    // La case est restée choisie : First, qui joue au premier tour et s'éteint au suivant.
    await b.cliquer('réglage pas.condition');
    expect(await condition()).toBe(1);
    await b.cliquer('lecture');
    await b.attendre('le premier tour', `${ICI}.battement.direct.pas > 5`);
    await photo(b, 'grille-quand-tour-1');
    await b.attendre('le deuxième', `${ICI}.battement.direct.pas > 21`);
    await photo(b, 'grille-quand-tour-2');
    await b.cliquer('lecture');
    expect(await b.plaintes()).toEqual([]);
  });

  it('SELECT prend plusieurs notes ; COPY, DOUBLE, une autre section, PASTE, vider ; et le clavier fait pareil', async () => {
    const b = await ouvrir('bureau-prendre', TAILLES.portable, { projet: leMorceau() });
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    const { l, h } = await b.ou('grille');
    for (const [k, i] of [[0, 4], [1, 3], [2, 5]] as const) await b.cliquer('grille', { ou: dans(k, i, 16, nb) }); // prettier-ignore
    const trois = await notes(b);
    await b.cliquer('SELECT');
    await b.tirer('grille', l * 0.2, h * 0.9, { ou: [0.002, 0.02] });
    expect(await prises(b)).toEqual([0, 1, 2]);
    expect(await notes(b)).toBe(trois);
    await photo(b, 'grille-prises');
    // Doublées au temps suivant, et prises à leur tour.
    await b.cliquer('DOUBLE');
    expect(await pas(b)).toEqual([0, 1, 2, 4, 5, 6]);
    expect(await prises(b)).toEqual([4, 5, 6]);
    // Tirer l'une les pousse toutes ; un seul « défaire ».
    await b.tirer('grille', (4 * l) / 16, 0, { ou: dans(5, 3, 16, nb) });
    expect(await pas(b)).toEqual([0, 1, 2, 8, 9, 10]);
    await b.cliquer('COPY');
    await b.cliquer('DONE');
    // Dans une autre section, à la même place : les lettres n'y sont plus (S824, S827), le motif est celui de la section.
    const deLIntro = await b.app.page<number>(`${E}.depart()`);
    await b.cliquer('section 2');
    await b.attendre('le refrain', `${C}.section === 2`);
    expect(await notes(b)).toBe('');
    await b.cliquer('PASTE');
    expect(await pas(b)).toEqual([8, 9, 10]);
    // Il est à elle : l'intro garde les siennes, et ce qui est collé ne s'y voit pas.
    expect(await b.app.page<number>(`${E}.depart()`)).not.toBe(deLIntro);
    // Les réglages valent pour toutes, écarts gardés.
    await b.tirer('réglage pas.velocite', -30, 0);
    const forces = await b.app.page<number[]>(`${E}.notes.map((x) => x.velocite)`);
    expect(new Set(forces).size).toBe(1);
    expect(forces[0]).toBeLessThan(100);
    await b.frapper('z', { cmd: true });
    expect(await b.app.page(`${E}.notes.every((x) => x.velocite === 100)`)).toBe(true);

    // Au clavier : pousser, d'une octave avec ⇧, copier, coller, doubler, ôter, tout prendre, lâcher.
    const avant = await notes(b);
    await b.frapper('ArrowRight');
    expect(await pas(b)).toEqual([9, 10, 11]);
    await b.frapper('ArrowUp', { maj: true });
    const hautes = await b.app.page<number[]>(`${E}.notes.map((x) => x.hauteur)`);
    expect(hautes.map((n, i) => n - Number(avant.split(' ')[i]?.split(/[:×]/)[1]))).toEqual([12, 12, 12]);
    await b.frapper('ArrowLeft', { maj: true });
    expect(await pas(b)).toEqual([5, 6, 7]);
    await b.frapper('d', { cmd: true });
    expect(await pas(b)).toEqual([5, 6, 7, 9, 10, 11]);
    await b.frapper('x', { cmd: true });
    expect(await pas(b)).toEqual([5, 6, 7]);
    await b.frapper('v', { cmd: true });
    expect(await pas(b)).toEqual([5, 6, 7, 9, 10, 11]);
    await b.frapper('a', { cmd: true });
    expect(await prises(b)).toHaveLength(6);
    await b.frapper('Escape');
    expect(await prises(b)).toEqual([]);
    await b.frapper('a', { cmd: true });
    await b.frapper('Backspace');
    expect(await notes(b)).toBe('');
    for (let i = 0; i < 7; i++) await b.frapper('z', { cmd: true });
    expect(await notes(b)).toBe(avant);

    // La phrase s'allonge et redit ce qu'elle a ; vider n'ôte que ce qu'on voit.
    await b.cliquer('section 0');
    await b.attendre('l’intro', `${C}.section === 0`);
    await b.cliquer('2 mesures');
    expect(await pas(b)).toEqual([0, 1, 2, 8, 9, 10, 16, 17, 18, 24, 25, 26]);
    await b.cliquer('vider');
    expect(await notes(b)).toBe('');
    await b.cliquer('1 mesures');
    await b.cliquer('section 2');
    await b.attendre('le refrain', `${C}.section === 2`);
    expect(await notes(b)).toBe(avant);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });
});

describe('huit lettres, huit mesures', () => {
  // La page n'a plus de lettres : une section joue la sienne. Ici le couplet joue E, écrit d'avance dans le morceau, et lui
  // seul joue la mélodie : deux phrases de 128 pas ne tiennent pas, et la page refuse alors d'allonger (S824).
  it('128 pas : une section en E s’écrit comme les autres ; et tout se défait', async () => {
    const v = variationDeScene(MELODIE);
    if (v === null) throw new Error('pas un bras');
    const joue = reglageDeScene(MELODIE);
    if (joue === null) throw new Error('pas un bras');
    const projet = projetFait(leMorceau(), [
      { op: 'regler', adresse: auMorceau(v, 1), valeur: 5 },
      ...[0, 2, 3, 4, 5].map((k): Operation => ({ op: 'regler', adresse: auMorceau(joue, k), valeur: 0 })),
    ]);
    const b = await ouvrir('bureau-huit', TAILLES.petite, { projet });
    const tout = await morceau(b);
    await b.cliquer('ligne 4');
    await b.cliquer('section 1');
    await b.attendre('la section est en E', `${E}.depart() === 4`);
    const nb = await lignes(b);
    await b.cliquer('grille', { ou: dans(2, 5, 16, nb) });
    expect(await b.valeur({ tranche: MELODIE, rang: 66, id: 'pas.actif' })).toBe(1);
    await b.cliquer('8 mesures');
    expect(await b.valeur({ tranche: MELODIE, rang: 0, id: 'motif.longueur' })).toBe(128);
    expect(await b.valeur({ tranche: MELODIE, rang: 66, id: 'pas.actif' })).toBe(1);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    await photo(b, 'huit');
    await b.app.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    await b.sansReproche();
  });
});

describe('une longueur au pas près', () => {
  it('tirer sur les mesures : sept pas pour une mélodie, onze pour un kit ; un seul « défaire », rien ne s’écrit', async () => {
    const b = await ouvrir('bureau-sept-onze', TAILLES.petite, { projet: leMorceau() });
    const tout = await morceau(b);
    const lus = (tranche: number): Promise<number> => b.valeur({ tranche, rang: 0, id: 'motif.longueur' });
    /** Tire jusqu'à tant de pas : quatre unités chacun, passé les trois points du seuil. */
    const jusqua = async (pas: number, tranche: number): Promise<void> => {
      const e = await b.app.page<number>(`${ICI}.ecran.place.s`);
      const d = (pas - (await lus(tranche))) * 4 * e;
      await b.tirer('2 mesures', d + 3 * Math.sign(d), 0);
      expect(await lus(tranche)).toBe(pas);
    };
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    for (const [k, i] of [[0, 4], [5, 3], [9, 5]] as const) await b.cliquer('grille', { ou: dans(k, i, 16, nb) }); // prettier-ignore
    const trois = await notes(b);
    const avant = await morceau(b);
    await jusqua(7, MELODIE);
    expect(await notes(b)).toBe(trois);
    await photo(b, 'longueur-7');
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(avant);
    await b.cliquer('refaire');
    await b.cliquer('ligne 5');
    await jusqua(11, BATTERIE);
    await photo(b, 'longueur-11');
    expect([await lus(MELODIE), await lus(BATTERIE)]).toEqual([7, 11]);
    expect(await b.hors()).toEqual([]);
    expect((await b.petites(BORDS)).filter((x) => !SERRES.test(x))).toEqual([]);
    // D'un bout à l'autre, et un clic revient aux mesures entières.
    await b.tirer('1 mesures', 900, 0);
    expect(await lus(BATTERIE)).toBe(128);
    await b.tirer('1 mesures', -400, 300);
    await b.tirer('1 mesures', -400, 300);
    expect(await lus(BATTERIE)).toBe(1);
    await b.cliquer('1 mesures');
    expect(await lus(BATTERIE)).toBe(16);
    await b.app.page(`(() => { for (let n = 0; n < 60 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });
});

describe('les autres bras', () => {
  it('une basse par degrés, des accords, un arpège, une boucle', async () => {
    const b = await ouvrir('bureau-bandes', TAILLES.portable, { projet: leMorceau(true) });
    // La basse : ses degrés, l'octave en haut.
    await b.cliquer('ligne 2');
    await b.cliquer('vider');
    await b.cliquer('grille', { ou: dans(3, 0, 16, 6) });
    await b.cliquer('grille', { ou: dans(5, 5, 16, 6) });
    expect(await notes(b)).toBe('3:4×1 5:5×1');
    // NOTE, au panneau : un choix de plus.
    await b.cliquer('réglage pas.degre');
    await b.cliquer('réglage pas.degre');
    expect(await b.app.page(`${A}.valeur({ tranche: ${BASSE}, rang: ${await rang(b, 5)}, id: 'pas.degre' })`)).toBe(0);
    // Les accords et l'arpège : la hauteur est la force, tirer la règle.
    for (const place of [1, 3]) {
      await b.cliquer(`ligne ${place}`);
      await b.cliquer('vider');
      const { l, h } = await b.ou('grille');
      await b.tirer('grille', (2 * l) / 16, 0, { ou: dans(4, 0.1) });
      expect(await notes(b)).toBe('4:0×3');
      const v0 = await b.app.page<number>(`${E}.notes[0].velocite`);
      await b.tirer('grille', 0, -h * 0.2, { ou: dans(4, 0.2) });
      expect(await b.app.page<number>(`${E}.notes[0].velocite`)).toBeGreaterThan(v0);
      await b.tirer('grille', (3 * l) / 16, 0, { ou: dans(5, 0.2) });
      expect(await notes(b)).toBe('7:0×3');
    }
    // La boucle : huit tranches ; en pousser une prend la place d'une autre, SLICE la change.
    await b.cliquer('ligne 5');
    expect(await notes(b)).toBe('0:0×4 4:1×4 8:2×4 12:3×4 16:4×4 20:5×4 24:6×4 28:7×4');
    const { l } = await b.ou('grille');
    await b.tirer('grille', (4 * l) / 32, 0, { ou: dans(0, 0.2, 32) });
    expect(await notes(b)).toBe('4:0×4 8:2×4 12:3×4 16:4×4 20:5×4 24:6×4 28:7×4');
    await b.cliquer('défaire');
    expect(await pas(b)).toHaveLength(8);
    await b.cliquer('grille', { ou: dans(28, 0.4, 32) });
    await b.tirer('réglage tranche', -60, 0);
    expect((await notes(b)).endsWith('28:4×4')).toBe(true);
    await photo(b, 'grille-boucle');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });

  it('la grille montre la section choisie ; une section demandée attend la mesure, puis part', async () => {
    const b = await ouvrir('bureau-lettres', TAILLES.portable, { projet: leMorceau() });
    const L = `${ICI}.lecture`;
    await b.cliquer('ligne 4');
    const nb = await lignes(b);
    await b.cliquer('section 2');
    await b.attendre('le refrain', `${C}.section === 2`);
    await b.cliquer('grille', { ou: dans(7, 4, 16, nb) });
    await b.cliquer('section 0');
    await b.attendre('l’intro', `${C}.section === 0`);
    expect(await notes(b)).toBe('');
    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `window.ici?.pas_morceau > 1`);
    await b.cliquer('section 2');
    // On voit déjà le refrain, qui attend ; ce qui joue est encore l'intro.
    await b.attendre('le refrain attend', `${L}.attend?.section === 2 && ${L}.joue === 0`);
    expect(await pas(b)).toEqual([7]);
    await photo(b, 'grille-attend');
    await b.attendre('le refrain joue', `${L}.joue === 2 && ${L}.attend === null`);
    expect(await pas(b)).toEqual([7]);
    // Et c'est bien cette note-là que joue le moteur : la mélodie sonne dans son pas, pas avant.
    await b.oublier();
    await b.attendre('un tour', `window.releves.filter((r) => r.pas !== null).length > 60`);
    expect(await b.crete(MELODIE, 7, 9)).toBeGreaterThan(-60);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('vite', () => {
  it('une note posée se voit en moins de 20 ms, à 2560 × 1440 sur quatre mesures', async () => {
    const b = await ouvrir('bureau-vite-grille', TAILLES.grande, { projet: leMorceau(), finesse: 2 });
    await b.cliquer('ligne 4');
    await b.cliquer('4 mesures');
    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 2`);
    // De l'événement de la souris, daté par le système, à la première image qui porte la note, peinte.
    const l = await b.app.page<{
      note: [number, number][];
      etalons: number[];
      image: number;
      tout: number;
    }>(`(async () => {
      const e = ${ICI}.ecran, c = document.querySelector('.bureau canvas'), q = () => e.cibles.find((x) => x.nom === 'grille');
      const { s } = e.place, note = [], etalons = [], etalonner = ${ETALON};
      for (let i = 0; i < 40; i++) {
        const g = q(), x = (g.x + ((i * 7) % 64 + 0.5) * g.l / 64) * s, y = (g.y + g.h * (0.2 + 0.015 * i)) * s;
        const ev = (t) => new PointerEvent(t, { clientX: x, clientY: y, button: 0, pointerId: 1, bubbles: true, cancelable: true });
        const n = ${E}.notes.length, de = performance.now();
        c.setPointerCapture = () => {};
        c.dispatchEvent(ev('pointerdown'));
        const fait = performance.now();
        const peinte = await new Promise((ok) => requestAnimationFrame(() => ok(performance.now())));
        c.dispatchEvent(ev('pointerup'));
        if (${E}.notes.length > n) note.push([fait - de, peinte - de]);
        if (i % 4 === 0) etalons.push(Math.min(etalonner(), etalonner(), etalonner()));
        // Un écart qui change : toujours le même, il tombait toujours au même moment de l'image, et l'attente de la suivante
        // valait 1 ms ou 14 selon la chance.
        await new Promise((ok) => setTimeout(ok, 30 + ((i * 5) % 17)));
      }
      const mesurer = ${MESURER}(e);
      const [n, k] = [e.images, e.cout];
      await new Promise((ok) => setTimeout(ok, 1500));
      const image = (e.cout - k) / (e.images - n);
      const tout = mesurer(() => { e.rangees = ''; });
      return { note, etalons, image, tout };
    })()`);
    const [calcul, peinte] = ([0, 1] as const).map((i) => l.note.map((x) => x[i]).toSorted((x, y) => x - y));
    if (calcul === undefined || peinte === undefined) throw new Error('rien de mesuré');
    const lente = lenteur(l.etalons);
    const milieu = (x: number[]): number => Number((x[Math.floor(x.length / 2)] ?? 0).toFixed(1));
    const dit = { posees: calcul.length, 'dessinée, ms (milieu, pire)': [milieu(calcul), Number((calcul.at(-1) ?? 0).toFixed(1))], 'à l’image suivante, ms': [milieu(peinte), Number((peinte.at(-1) ?? 0).toFixed(1))], 'une image en lecture, ms': Number(l.image.toFixed(2)), 'tout redessiner, ms': Number(l.tout.toFixed(2)), 'machine, combien de fois plus lente que le Mac': Number(lente.toFixed(2)) }; // prettier-ignore
    console.log(`une note posée : ${s(dit)}`);
    writeFileSync(join(BUILD, 'bureau-grille-vitesse.txt'), `${s(dit)}\n2560 × 1440, deux pixels par point, quatre mesures, en lecture\n`); // prettier-ignore
    expect(calcul.length).toBeGreaterThan(20);
    // Les visées valent sur le Mac ; une machine plus lente en a d'autant plus. Ce que l'app calcule, puis jusqu'à l'image.
    expect(milieu(calcul)).toBeLessThan(8 * lente);
    expect(milieu(peinte)).toBeLessThan(20 * lente);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  it('huit mille sur la grille, sans erreur', async () => {
    const b = await ouvrir('bureau-hasard-grille', TAILLES.portable, { projet: leMorceau(true) });
    await b.app.page(RAMENER);
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 11);
    for (let i = 0; i < 4; i++) {
      const r = await b.app.page<Bilan>(hasard(graine + i, 2000, 'grille'));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([2000, 'pret']);
    }
    expect(await b.plaintes()).toEqual([]);
  });
  it('tout défaire rend le morceau d’où l’on est parti, chaque fois', async () => {
    const b = await ouvrir('bureau-defaire', TAILLES.portable, { projet: leMorceau(true) });
    const de = await morceau(b);
    await b.app.page(RAMENER);
    for (let i = 0; i < 12; i++) {
      const r = await b.app.page<Bilan>(hasard(100 + i, 60, 'grille'));
      expect(r.erreurs).toEqual([]);
      await b.app.page(`(() => { for (let n = 0; n < 2000 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
      expect((await morceau(b)) === de, `tirage ${i}`).toBe(true);
    }
  });
});

describe('à l’œil', () => {
  for (const [nom, taille] of Object.entries(TAILLES))
    it(`les photos à ${taille.join(' × ')}`, async () => {
      const b = await ouvrir(`bureau-grille-${nom}`, taille, { projet: leMorceau(), finesse: 2 });
      await b.cliquer('lecture');
      await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 5`);
      await photo(b, `grille-accords-${nom}`);
      for (const place of [2, 4]) {
        await b.cliquer(`ligne ${place}`);
        if (place === 4) {
          const nb = await lignes(b);
          await b.cliquer('2 mesures');
          for (const [k, i, d] of [
            [0, 5, 3],
            [4, 3, 1],
            [8, 2, 6],
            [16, 4, 2],
            [22, 6, 1],
            [26, 1, 4],
          ] as const) {
            // prettier-ignore
            const { l } = await b.ou('grille');
            await b.tirer('grille', ((d - 1) * l) / 32, 0, { ou: dans(k, i, 32, nb) });
          }
        }
        await photo(b, `grille-${place === 2 ? 'basse' : 'melodie'}-${nom}`);
        expect(await b.hors()).toEqual([]);
        expect(await b.petites(BORDS)).toEqual([]);
      }
      expect(await b.plaintes()).toEqual([]);
    });
});
