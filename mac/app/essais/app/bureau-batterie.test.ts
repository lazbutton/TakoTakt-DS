// La batterie dans COMPOSE (S611, S834), devant le vrai moteur et sous une vraie souris : poser, adoucir,
// rouler, prendre, pousser ; ENERGY, FILL, WRITE IT DOWN ; un fichier de son lâché sur un fût ; des gestes au hasard, qui se
// défont tous ; ce que coûte une image. Que la grille et le moteur disent la même chose se juge sans l'app, à l'octet près
// (unitaires/bureau-batterie.test.ts). Les photos : mac/build/bureau-photos/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import type { Projet } from '../../src/modele';
import { MENU } from '../../src/interface/textes/compose-aide';
import {
  ICI,
  ouvrirLeBureau,
  SUR_LE_MOT,
  TAILLES,
  toutFermer,
  type BureauOuvert,
  type OptionsDuBureau,
} from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { laDemoReprise, projetFait, regle, s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `compose-${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const E = `${ICI}.ecriture`;
/** La page où l'on compose : on y écrit dans une section, pas dans une lettre (S824). */
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;
/** Dans la plus petite fenêtre, M et S de huit fûts font une vingtaine de points au lieu de vingt-quatre (S805, au plan). */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;
const KIT = 4;
const [KICK, SNARE, HAT, PERC] = [0, 1, 2, 6] as const;
const vide = (): Projet =>
  projetFait(laDemoReprise(), [{ op: 'vider_motif', tranche: KIT }, regle(KIT, 'motif.longueur', 16)]);
/** « fût.pas:force », et « ×coups » s'il roule. */
const coups = (b: BureauOuvert): Promise<string> =>
  b.app.page(`${E}.notes.map((x) => x.hauteur + '.' + x.k + ':' + x.velocite + (x.roulement > 1 ? '×' + x.roulement : '')).join(' ')`); // prettier-ignore
const dans = (f: number, k: number, n = 16): [number, number] => [(k + 0.5) / n, (f + 0.5) / 8];
const valeur = (b: BureauOuvert, id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang: 0, id });
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);

describe('un kit, à la souris', () => {
  it('poser, adoucir, rouler, pousser, prendre, ôter : chaque geste, un seul « défaire »', async () => {
    const b = await ouvrir('bureau-kit', TAILLES.portable, { projet: vide() });
    await b.cliquer('ligne 5');
    const { l } = await b.ou('grille');
    const w = l / 16;
    const geste = async (faire: () => Promise<void>, attendu: string): Promise<void> => {
      const avant = await coups(b);
      await faire();
      expect(await coups(b)).toBe(attendu);
      await b.cliquer('défaire');
      expect(await coups(b)).toBe(avant);
      await b.cliquer('refaire');
      expect(await coups(b)).toBe(attendu);
    };
    await geste(() => b.cliquer('grille', { ou: dans(KICK, 0) }), '0.0:100');
    // De côté, un coup à chaque pas traversé, sur le même fût.
    await geste(() => b.tirer('grille', 3 * w, 40, { ou: dans(HAT, 0) }), '0.0:100 2.0:100 2.1:100 2.2:100 2.3:100');
    // Vers le bas, plus doux ; le fût et le pas restent.
    await b.tirer('grille', 0, 30, { ou: dans(HAT, 1) });
    const doux = await b.app.page<number>(`${E}.notes.find((x) => x.k === 1 && x.hauteur === 2).velocite`);
    expect(doux).toBeGreaterThan(40);
    expect(doux).toBeLessThan(90);
    await b.cliquer('défaire');
    // Posé et adouci d'un seul geste.
    await b.tirer('grille', 0, 20, { ou: dans(SNARE, 4) });
    expect(await b.app.page<number>(`${E}.notes.find((x) => x.hauteur === 1).velocite`)).toBeLessThan(100);
    // ROLL porte sur le dernier coup touché : un clic le choisit, les suivants passent au choix d'après.
    for (let i = 0; i < 3; i++) await b.cliquer('réglage frappe.roulement');
    expect(await coups(b)).toMatch(/1\.4:\d+×3/);
    // Il se pousse, avec tout ce qu'il porte.
    await b.tirer('grille', 2 * w, 0, { ou: dans(SNARE, 4) });
    expect(await coups(b)).toMatch(/1\.6:\d+×3/);
    // Recliquer l'ôte ; le bouton droit aussi.
    await b.cliquer('grille', { ou: dans(SNARE, 6) });
    await b.auMenu('grille', MENU.oterIci, { ou: dans(HAT, 3) });
    expect(await coups(b)).toBe('0.0:100 2.0:100 2.1:100 2.2:100');
    // Plusieurs à la fois : un rectangle, un autre fût aux flèches, DOUBLE, VEL.
    await b.cliquer('SELECT');
    await b.tirer('grille', 3 * w, 20, { ou: [0.002, 2.1 / 8] });
    expect(await b.app.page(`${E}.sel.length`)).toBe(3);
    await b.frapper('ArrowDown');
    expect(await coups(b)).toBe('0.0:100 3.0:100 3.1:100 3.2:100');
    await b.cliquer('DOUBLE');
    expect(await coups(b)).toBe('0.0:100 3.0:100 3.1:100 3.2:100 3.4:100 3.5:100 3.6:100');
    await b.tirer('réglage frappe.velocite', -45, 0);
    expect((await coups(b)).match(/3\.[456]:(?!100)\d+/g)).toHaveLength(3);
    await b.frapper('Escape');
    // Le nom d'un fût le choisit, le même que celui du panneau de droite.
    await b.cliquer('fûts', { ou: [0.5, 5.5 / 8] });
    expect(await b.app.page(`[${ICI}.futs.choisi, ${A}.jeu.futs]`)).toEqual([5, [5]]);
    // En lecture aussi, il s'entend, puis se lâche.
    await b.app.page(`${A}.lire()`);
    await b.attendre('la lecture', `${A}.joue`);
    await b.cliquer('fûts', { ou: [0.5, 6.5 / 8] });
    await b.attendre('le fût lâché', `${ICI}.futs.choisi === 6 && ${A}.jeu.futs.length === 0`);
    await b.app.page(`${A}.arreter()`);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });

  it('ENERGY, HOLD FOR A FILL, FILL EVERY, WRITE IT DOWN', async () => {
    const b = await ouvrir('bureau-energie');
    // La batterie se tait dans l'intro de la démo : le refrain, où tout joue.
    await b.cliquer('section 2');
    await b.cliquer('ligne 5');
    const J = `${ICI}.jeu`;
    const compte = (genre: string): Promise<number> =>
      b.app.page(`(${J}.ici?.futs ?? []).flat().filter((x) => x?.genre === ${s(genre)} && !x.redit).length`);
    const ecrit = await coups(b);
    await b.tirer('réglage motif.energie', 60, 0);
    expect(await valeur(b, 'motif.energie')).toBeGreaterThan(20);
    expect(await compte('ajoute')).toBeGreaterThan(2);
    expect(await coups(b)).toBe(ecrit);
    await photo(b, 'kit-energie');
    // Tout en bas : le charley ne s'entend plus, à l'oreille comme à l'écran.
    await b.tirer('réglage motif.energie', -300, 0);
    expect(await valeur(b, 'motif.energie')).toBe(-50);
    expect(await compte('retire')).toBeGreaterThan(5);
    await b.cliquer('lecture');
    await b.attendre('deux mesures', `${ICI}.battement.direct.pas > 20`);
    await b.oublier();
    await b.attendre('deux secondes de niveaux', `window.recus.filter((m) => m.type === 'niveaux').length > 60`);
    const cretes = await b.app.page<number[]>(`[0, 2].map((k) => Math.max(...window.recus.filter((m) => m.type === 'niveaux').slice(20).map((m) => m.futs[k])))`); // prettier-ignore
    expect(cretes[0]).toBeGreaterThan(-40);
    expect(cretes[1]).toBeLessThan(-60);
    await b.cliquer('lecture');
    await b.attendre('elle s’arrête', `${A}.joue === false`);
    await b.cliquer('réglage motif.energie', { ...SUR_LE_MOT, fois: 2 });
    expect(await valeur(b, 'motif.energie')).toBe(0);
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('écrire l’énergie');

    // Tenu, puis perdu : la fenêtre n'a plus la main. Il se montre, et ne s'écrit pas.
    // COMPOSE ne dessine le fill que sur la section qu'on entend : il joue le temps de ce geste.
    await b.cliquer('lecture');
    await b.attendre('la section joue', `${ICI}.ecriture.sEntend`);
    const f = await b.ou('tenir un fill');
    await b.souris('mousePressed', f.x + 20, f.my);
    await b.image();
    expect(await compte('fill')).toBeGreaterThan(6);
    await photo(b, 'kit-fill');
    await b.app.page(`void window.dispatchEvent(new Event('blur'))`);
    expect(await b.app.page(`${ICI}.live.fill`)).toBe(null);
    await b.souris('mouseReleased', f.x + 20, f.my);
    expect(await coups(b)).toBe(ecrit);
    await b.cliquer('lecture');
    await b.attendre('elle s’arrête', `${A}.joue === false`);

    // WRITE IT DOWN : ce qu'on entendait devient le motif, d'un seul « défaire ».
    await b.tirer('réglage motif.energie', 200, 0);
    const entendu = await b.app.page<string>(`${J}.ici.futs.flatMap((l, f) => l.slice(0, ${E}.vue.lus).flatMap((x, k) => x === null || x.genre === 'retire' ? [] : [f + '.' + k + ':' + x.force + (x.coups > 1 ? '×' + x.coups : '')])).join(' ')`); // prettier-ignore
    await b.cliquer('écrire l’énergie');
    expect(await valeur(b, 'motif.energie')).toBe(0);
    expect(await coups(b)).toBe(entendu);
    await b.cliquer('défaire');
    expect(await valeur(b, 'motif.energie')).toBe(50);
    expect(await coups(b)).toBe(ecrit);

    // Un fill toutes les quatre mesures : il se montre dans la quatrième, qui joue.
    await b.cliquer('réglage motif.energie', { ...SUR_LE_MOT, fois: 2 });
    await b.cliquer('réglage motif.relance');
    await b.cliquer('réglage motif.relance');
    expect(await valeur(b, 'motif.relance')).toBe(1);
    await b.cliquer('lecture');
    await b.attendre('le fill qui vient', `${J}.fill !== null`, 20_000);
    expect(await b.app.page(`Math.floor(window.ici.pas_morceau / 16) % 4`)).toBe(3);
    await b.image();
    await photo(b, 'kit-fill-vient');
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });

  it('une idée : on écrit dessus, on la règle, et rien n’est au morceau avant KEEP', async () => {
    const b = await ouvrir('bureau-idee-kit');
    await b.cliquer('ligne 5');
    const tout = await morceau(b);
    const pas = (): Promise<string | null> =>
      b.app.page(`${A}.essai === null ? null : JSON.stringify(${A}.essai.pistes[4])`);
    /** Une case où l'idée ne joue rien : y cliquer pose un coup. */
    const poser = async (): Promise<void> => {
      const [k, n] = await b.app.page<[number, number]>(`(() => { const pris = new Set(${E}.notes.filter((x) => x.hauteur === ${PERC}).map((x) => x.k)), n = ${E}.vue.n; let k = 1; while (pris.has(k)) k++; return [k, n]; })()`); // prettier-ignore
      await b.cliquer('grille', { ou: dans(PERC, k, n) });
    };
    await b.cliquer('IDEA');
    const une = await pas();
    await poser();
    const deux = await pas();
    expect(deux).not.toBe(une);
    await b.tirer('réglage frappe.velocite', -40, 0);
    expect(await pas()).not.toBe(deux);
    expect(await b.app.page(`${E}.notes.length > ${E}.ecrites(${E}.vue).length`)).toBe(true);
    await photo(b, 'kit-idee');
    // Doubler, ou changer de longueur, l'écrirait : cela attend qu'elle soit gardée. Dans COMPOSE, ⌘D ne double que ce qu'on a pris
    // (sans rien de pris, il copie la section).
    await b.app.page(`void ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'a', code: 'KeyA', metaKey: true }))`); // prettier-ignore
    expect(await b.app.page(`${E}.sel.length`)).toBeGreaterThan(0);
    await b.app.page(
      `void ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'd', code: 'KeyD', metaKey: true }))`,
    );
    expect(await morceau(b)).toBe(tout);
    // Lâcher ce qu'on a pris : la ligne au-dessus de la grille redit IDEA.
    await b.frapper('Escape');
    await b.cliquer('BACK');
    expect([await pas(), await morceau(b)]).toEqual([null, tout]);
    await b.cliquer('IDEA');
    await poser();
    await b.cliquer('KEEP');
    expect(await morceau(b)).not.toBe(tout);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // La suite et son panneau, sur un kit aussi ; PATTERN ne redit pas ce qui est sous la grille.
    await b.cliquer('PATTERN');
    expect((await b.cibles()).filter((q) => q.nom === 'réglage motif.energie')).toHaveLength(1);
    await photo(b, 'kit-motif');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('un fichier de son lâché sur un fût ; deux vont au suivant', async () => {
    const b = await ouvrir('bureau-depot', TAILLES.portable, { projet: vide() });
    await b.cliquer('ligne 5');
    const q = await b.ou('grille');
    /** Un WAV d'un dixième de seconde, fabriqué dans la page, et tenu au-dessus de la grille. */
    const tenir = (type: string, noms: string[], f: number): Promise<unknown> =>
      b.app.page(`(() => {
        const wav = () => { const n = 4800, d = new DataView(new ArrayBuffer(44 + 2 * n)), t = (o, x) => [...x].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
          t(0, 'RIFF'); d.setUint32(4, 36 + 2 * n, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
          d.setUint32(24, 48000, true); d.setUint32(28, 96000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, 2 * n, true);
          for (let i = 0; i < n; i++) d.setInt16(44 + 2 * i, 20000 * Math.sin(i / 9) * Math.exp(-i / 900), true); return d.buffer; };
        const dataTransfer = new DataTransfer();
        for (const nom of ${s(noms)}) dataTransfer.items.add(new File([wav()], nom, { type: 'audio/wav' }));
        document.querySelector('.bureau canvas').dispatchEvent(new DragEvent(${s(type)}, { dataTransfer, bubbles: true, cancelable: true, clientX: ${q.mx}, clientY: ${q.y + ((f + 0.5) * q.h) / 8} }));
      })()`);
    await tenir('dragover', ['clap boite.wav', 'x.wav'], 4);
    await b.image();
    await photo(b, 'kit-depot');
    await tenir('drop', ['clap boite.wav', 'porte.wav'], 4);
    await b.attendre('les deux samples', `[4, 5].every((f) => ${A}.projet.pistes[4].futs[f].echantillon !== undefined)`); // prettier-ignore
    await b.image();
    expect(await b.app.page(`[4, 5].map((f) => ${A}.projet.pistes[4].futs[f].echantillon.nom)`)).toEqual(['clap boite', 'porte']); // prettier-ignore
    expect(await b.app.page(`${ICI}.futs.choisi`)).toBe(4);
    await photo(b, 'kit-samples');
    await b.cliquer('défaire');
    expect(await b.app.page(`${A}.projet.pistes[4].futs.some((f) => f.echantillon !== undefined)`)).toBe(false);
    // Hors des fûts, il ne fait rien.
    await b.app.page(`void 0`);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  it('six mille sur un kit, sans erreur ; et tout défaire rend le morceau de départ', async () => {
    const b = await ouvrir('bureau-hasard-kit', TAILLES.portable, {
      projet: projetFait(laDemoReprise(), [regle(KIT, 'fut_jeu.longueur', 6, HAT)]),
    });
    await b.cliquer('ligne 5');
    const de = await morceau(b);
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 31);
    for (let i = 0; i < 8; i++) {
      const r = await b.app.page<Bilan>(hasard(graine + i, 60, 'grille'));
      expect(r.erreurs).toEqual([]);
      await b.app.page(`(() => { for (let n = 0; n < 2000 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
      expect((await morceau(b)) === de, `tirage ${i}`).toBe(true);
      await b.app.page(`void ${ICI}.bureau.choisir(4)`);
    }
    for (let i = 0; i < 3; i++) {
      // Le hasard d'avant a pu ôter le kit.
      await b.app.page(`(() => { for (let n = 0; n < 20000 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); ${ICI}.bureau.choisir(4); })()`); // prettier-ignore
      const r = await b.app.page<Bilan>(hasard(graine + 50 + i, 2000, 'grille'));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect(r.vues.some((x) => x.endsWith('kit'))).toBe(true);
    }
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const [nom, taille] of Object.entries(TAILLES))
    it(`la photo à ${taille.join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(`bureau-kit-${nom}`, taille, { finesse: 2 });
      await b.cliquer('ligne 5');
      await b.cliquer('lecture');
      await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 5`);
      await photo(b, `kit-${nom}`);
      // Après une copie, la ligne a cinq mots de plus à tenir : aucun ne couvre son voisin.
      await b.app.page(
        `(() => { ${E}.toucher(0); ${E}.prendre([0], true); ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', metaKey: true })); ${E}.lacher(); })()`,
      );
      await b.ou('PASTE');
      const y = (await b.ou('PASTE')).y;
      const ligne = (await b.cibles()).filter((q) => Math.abs(q.y - y) < 2).toSorted((p, q) => p.x - q.x);
      const seCouvrent = ligne.flatMap((q, i) => {
        const avant = ligne[i - 1];
        return avant !== undefined && q.x < avant.x + avant.l - 0.6 ? [`${avant.nom} et ${q.nom}`] : [];
      });
      expect(seCouvrent).toEqual([]);
      await photo(b, `kit-coller-${nom}`);
      expect(await b.hors()).toEqual([]);
      const petites = await b.petites(BORDS);
      expect(nom === 'petite' ? petites.filter((x) => !SERRES.test(x)) : petites).toEqual([]);
      if (nom !== 'grande') return;
      // Le pire : quatre mesures, l'énergie au plus haut.
      await b.cliquer('4 mesures');
      await b.tirer('réglage motif.energie', 400, 0);
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, mesurer = ${MESURER}(e);
        const tout = mesurer(() => { e.rangees = ''; }), [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture, en moyenne': +((e.cout - c) / (e.images - n)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, 'bureau-kit-vitesse.txt'), `${s(cout)} ms, à 2560 × 1440, deux pixels par point, quatre mesures, énergie +50\n`); // prettier-ignore
      expect(cout['tout']).toBeLessThan(16);
      expect(await b.plaintes()).toEqual([]);
    });
});
