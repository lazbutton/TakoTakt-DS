// COMPOSE › NOTES et PATTERN (S432), devant le vrai moteur, à 844 × 390, avec de vrais doigts : poser, allonger, déplacer,
// ôter une note, puis ⌘Z quatre fois ; une note posée s'entend au tour suivant ; un coup d'un kit ; tenir une note amène
// THIS NOTE ; ce qu'on joue sur les touches se propose en pointillé, puis KEEP. Les photos vont dans
// mac/build/etabli-photos/, à côté des planches Compose… de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { mesures } from '../../src/interface/etabli/ecrans/grille';
import { MARGES } from '../../src/interface/etabli/sections/compose/notes/vignette';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_NOTES as T } from '../../src/interface/textes/etabli-notes';
import { appliquer, type Operation } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { laDemoReprise, MELODIE, s } from './parcours';

afterEach(toutFermerLesCoques);

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const PHOTOS = join(BUILD, 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
/** Les places des pistes de la démo. */
const [LES_ACCORDS, LA_BASSE, LA_MELODIE, LA_BATTERIE] = [1, 2, 4, 5];
const morceau = (e: EtabliOuvert): Promise<string> => e.page(`JSON.stringify(${ETAT}.atelier.projet)`);

interface Vue {
  x: number;
  y: number;
  l: number;
  h: number;
  genre: keyof typeof MARGES;
  lignes: number;
  pas: number;
  page: string;
  mots: string;
}
const grille = (e: EtabliOuvert): Promise<Vue> =>
  e.attendre<Vue>(
    'la grille',
    `(() => { const g = document.querySelector('[data-grille]'); const c = g?.querySelector('canvas'); if (!c) return null;
      const r = c.getBoundingClientRect(); const d = g.dataset;
      return { x: r.left, y: r.top, l: r.width, h: r.height, genre: d.grille, lignes: +d.lignes, pas: +d.pas, page: d.page, mots: d.mots }; })()`,
  );
type Point = [number, number];
/** Le point de la fenêtre au milieu d'une case ; « dans » : où dans le pas. */
async function ici(e: EtabliOuvert, p: number, r: number, dans = 0.5): Promise<Point> {
  const g = await grille(e);
  const k = Math.min(g.l, 2 * g.h) / 172;
  const m = mesures(g.l / k, g.h / k, g.lignes, g.pas, MARGES[g.genre]);
  return [g.x + (m.x0 + (p + dans) * m.cw) * k, g.y + m.y(r) * k];
}
/** Attend que la lecture entre dans la première page : la grille montre celle qui joue, et un geste
 * doit tenir avant qu'elle ne tourne. Elles se comptent de zéro. */
const premierePage = (e: EtabliOuvert): Promise<unknown> =>
  e.attendre(
    'le début de la première page',
    `document.querySelector('[data-grille]')?.dataset.page.startsWith('0/') && window.ici.pas_morceau % 16 < 4`,
  );
/** Un mot de la grille : le premier compté de la droite. */
async function mot(e: EtabliOuvert, texte: string): Promise<void> {
  const g = await e
    .attendre<Vue>(
      `le mot ${texte}`,
      `(() => { const g = document.querySelector('[data-grille]'); return g.dataset.mots.split(' ').includes(${s(texte)}) || g.dataset.mots === ${s(texte)}; })()`,
    )
    .then(() => grille(e));
  const k = Math.min(g.l, 2 * g.h) / 172;
  const L = g.l / k;
  const aDroite = texte === T.revenir ? 38 : 12;
  await e.doigt(g.x + (L - aDroite) * k, g.y + 5.5 * k);
}
/** Un doigt d'un point à un autre ; « tenu » : combien de temps il reste avant de se lever. */
async function tirer(e: EtabliOuvert, de: Point, vers: Point | null, tenu = 0): Promise<void> {
  const p = ([x, y]: Point): { x: number; y: number }[] => [{ x, y }];
  await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(de) });
  if (vers !== null)
    for (let i = 1; i <= 8; i++)
      await e.commande('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: p([de[0] + ((vers[0] - de[0]) * i) / 8, de[1] + ((vers[1] - de[1]) * i) / 8]),
      });
  if (tenu > 0) await new Promise((suite) => setTimeout(suite, tenu));
  await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
/** Les notes de la piste choisie, telles qu'écrites : le pas, la durée. */
const notes = (e: EtabliOuvert): Promise<number[][]> =>
  e.page(`(() => { const a = ${ETAT}.atelier; const p = (a.essai ?? a.projet).pistes[a.piste];
    return p.pas.slice(0, a.valeur({ tranche: a.piste, rang: 0, id: 'motif.longueur' }))
      .flatMap((x, k) => (x.reglages['pas.actif'] === 1 ? [[k, x.reglages['pas.duree'] ?? 1, x.reglages['pas.note'] ?? 60]] : [])); })()`);

describe('COMPOSE, la grille', () => {
  it('poser, allonger, déplacer, ôter une note, puis ⌘Z quatre fois ; elle s’entend au tour suivant', async () => {
    // Une mélodie vide : ce qu'on y entend est ce qu'on y pose.
    const projet = appliquer(laDemoReprise(), { op: 'vider_motif', tranche: MELODIE }).projet;
    const e = await ouvrirEtabli('etabli-notes', TAILLES.iphone, { projet });
    await e.piste(LA_MELODIE);
    await e.section('compose');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    await e.page('window.oublier()');
    await e.attendre('la mélodie se tait', `window.releves.length > 60 && window.haut(${MELODIE}, 40) < -100`);
    const avant = await morceau(e);

    await premierePage(e);
    await e.doigt(...(await ici(e, 4, 3)));
    expect((await notes(e)).map(([k, l]) => [k, l])).toEqual([[4, 1]]);
    await e.page('window.oublier()');
    await e.attendre('la note posée s’entend', `window.haut(${MELODIE}, 2) > -60`);
    await premierePage(e);
    await tirer(e, await ici(e, 4, 3, 0.85), await ici(e, 7, 3));
    expect((await notes(e)).map(([k, l]) => [k, l])).toEqual([[4, 4]]);
    const [[, , haute = 0] = []] = await notes(e);
    await premierePage(e);
    await tirer(e, await ici(e, 4, 3, 0.4), await ici(e, 8, 5, 0.4));
    const [[k, l, basse = 0] = []] = await notes(e);
    expect([k, l]).toEqual([8, 4]);
    expect(basse).toBeLessThan(haute);
    await premierePage(e);
    await e.doigt(...(await ici(e, 9, 5)));
    expect(await notes(e)).toEqual([]);
    for (let i = 0; i < 4; i++) await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));
  });

  it('une autre variation joue : la grille est la sienne, la note qu’on y pose s’entend', async () => {
    // Seize pas, qui partent de C : A et B ne s'entendent pas.
    const projet = [
      { op: 'vider_motif', tranche: MELODIE },
      { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.longueur' }, valeur: 16 },
      { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.depart' }, valeur: 2 },
    ].reduce((p, o) => appliquer(p, o as Operation).projet, laDemoReprise());
    const e = await ouvrirEtabli('etabli-notes-variation', TAILLES.iphone, { projet });
    await e.piste(LA_MELODIE);
    await e.section('compose');
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    await e.attendre('la mélodie se tait', `window.releves.length > 60 && window.haut(${MELODIE}, 40) < -100`);
    await e.doigt(...(await ici(e, 4, 3)));
    const ecrites = await e.page<number[]>(
      `${ETAT}.atelier.projet.pistes[${MELODIE}].pas.flatMap((x, k) => (x.reglages['pas.actif'] === 1 ? [k] : []))`,
    );
    expect(ecrites).toEqual([36]);
    await e.page('window.oublier()');
    await e.attendre('elle s’entend', `window.haut(${MELODIE}, 2) > -60`);
  });

  it('un kit : poser un coup, l’ôter ; CLEAR ; la grille d’un accord, d’une basse', async () => {
    const e = await ouvrirEtabli('etabli-notes-kit', TAILLES.iphone);
    // Toucher la piste déjà choisie mène à son son : les accords le sont en ouvrant.
    await e.piste(LA_BASSE);
    await e.section('compose');
    await e.piste(LES_ACCORDS);
    await photographier(e, 'compose-iphone-accords');
    await e.piste(LA_BASSE);
    await photographier(e, 'compose-iphone-basse');
    await e.piste(LA_MELODIE);
    await photographier(e, 'compose-iphone-melodie');
    await e.piste(LA_BATTERIE);
    expect((await grille(e)).lignes).toBe(8);
    await photographier(e, 'compose-iphone-kit');
    const avant = await morceau(e);
    const coup = (k: number, fut: number): Promise<number> =>
      e.page(
        `(() => { const a = ${ETAT}.atelier; return a.valeur({ tranche: a.piste, rang: ${fut * 64 + k}, id: 'frappe.actif' }); })()`,
      );
    expect(await coup(3, 1)).toBe(0);
    await e.doigt(...(await ici(e, 3, 6)));
    expect(await coup(3, 1)).toBe(1);
    await e.doigt(...(await ici(e, 3, 6)));
    expect(await coup(3, 1)).toBe(0);
    await e.nom(T.vider);
    expect(await coup(0, 0)).toBe(0);
    for (let i = 0; i < 3; i++) await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));
  });

  it('tenir une note amène THIS NOTE ; jouer sur les touches propose, KEEP garde', async () => {
    const e = await ouvrirEtabli('etabli-notes-tenir', TAILLES.iphone);
    await e.piste(LA_MELODIE);
    await e.section('compose');
    const [premiere] = await notes(e);
    const avant = await morceau(e);
    const r = await e.page<number>(`document.querySelector('[data-grille]').dataset.lignes`).then(Number);
    // On la cherche ligne par ligne : la bonne est celle qui, tenue, amène THIS NOTE.
    let tenue = false;
    for (let i = 0; i < r && !tenue; i++) {
      const p = await ici(e, premiere?.[0] ?? 0, i, 0.3);
      await tirer(e, p, null, 520);
      tenue = await e.page<boolean>(`${ETAT}.etabli.voletDe('compose.1') === 4`);
      if (!tenue) await e.annuler();
    }
    expect(tenue).toBe(true);
    expect(await morceau(e)).toBe(avant);
    await photographier(e, 'compose-iphone-tenue');
    await e.nom(T.cetteNote);
    await e.attendre('le nid', `document.querySelector('canvas[data-ecran="nid"]') !== null`);
    await e.glisser('nid', 0, -30);
    expect(await e.valeur({ tranche: MELODIE, rang: premiere?.[0] ?? 0, id: 'pas.chance' })).toBeCloseTo(70, -1);
    await photographier(e, 'compose-iphone-nid');
    await e.annuler();
    await e.nom(T.notes);

    // Trois touches, à l'arrêt : une seconde plus tard, la phrase est en pointillé, et le morceau n'a pas changé.
    const touches = await e.page<Point[]>(`[...document.querySelectorAll('.jeu [data-cible]')]
      .filter((b) => !b.getAttribute('aria-label').includes('#')).slice(4, 7)
      .map((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.85]; })`);
    for (const t of touches) {
      await tirer(e, t, null, 120);
      await new Promise((suite) => setTimeout(suite, 200));
    }
    await e.attendre(
      'KEEP',
      `document.querySelector('[data-grille]').dataset.mots === ${s(`${T.revenir} ${T.garder}`)}`,
    );
    expect(await morceau(e)).toBe(avant);
    await photographier(e, 'compose-iphone-phrase');
    await mot(e, T.revenir);
    expect(await e.page(`${ETAT}.atelier.essai === null`)).toBe(true);
    for (const t of touches) await tirer(e, t, null, 60);
    await e.attendre(
      'KEEP',
      `document.querySelector('[data-grille]').dataset.mots === ${s(`${T.revenir} ${T.garder}`)}`,
    );
    await mot(e, T.garder);
    expect(await morceau(e)).not.toBe(avant);
    await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));
  });

  it('un vrai doigt au milieu d’une ligne ne tombe jamais à côté', async () => {
    const e = await ouvrirEtabli('etabli-notes-lignes', TAILLES.iphone);
    await e.section('compose');
    await e.piste(LA_BATTERIE);
    const g = await grille(e);
    let bons = 0;
    for (let i = 0; i < 24; i++) {
      const [p, r] = [(i * 5) % 16, i % 8];
      const rang = (7 - r) * 64 + p;
      const lire = (): Promise<number> =>
        e.page(
          `(() => { const a = ${ETAT}.atelier; return a.valeur({ tranche: a.piste, rang: ${rang}, id: 'frappe.actif' }); })()`,
        );
      const avant = await lire();
      await e.doigt(...(await ici(e, p, r)));
      if ((await lire()) !== avant) bons++;
    }
    expect(bons).toBe(24);
    const k = Math.min(g.l, 2 * g.h) / 172;
    const m = mesures(g.l / k, g.h / k, g.lignes, g.pas, MARGES[g.genre]);
    writeFileSync(
      join(BUILD, 'etabli-notes-lignes.txt'),
      `une ligne ${(m.rh * k).toFixed(1)} points, un pas ${(m.cw * k).toFixed(1)}\n`,
    );
  });

  it.each(['ipad', 'mac'] as const)('la page entière, %s', async (nom) => {
    const e = await ouvrirEtabli(`etabli-notes-${nom}`, TAILLES[nom]);
    await e.section('compose');
    await e.piste(LA_MELODIE);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `compose-${nom}`);
  });
});
