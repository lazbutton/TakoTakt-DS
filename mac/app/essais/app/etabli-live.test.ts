// LIVE (S441), devant le vrai moteur, à 844 × 390, avec de vrais doigts : un effet tenu s'entend et se lâche quoi qu'il
// arrive ; une scène touchée part à sa mesure, et son carton passe ; ce qu'on dose, tient ou lance n'est pas au morceau ;
// les vues tournent. Les photos vont dans mac/build/etabli-photos/, à côté des planches Live… de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_LIVE as T } from '../../src/interface/textes/etabli-live';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { BASSE, MUETTE, s, SONNE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
type Point = readonly [number, number];
const milieu = (e: EtabliOuvert, selecteur: string): Promise<Point> =>
  e.attendre<Point>(
    selecteur,
    `(() => { const b = document.querySelector(${s(selecteur)}); if (!b) return null;
      const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`,
  );
const zone = (nom: string): string => `[data-tenir][aria-label=${s(nom)}]`;
const doigts = (e: EtabliOuvert, type: string, ...points: Point[]): Promise<unknown> =>
  e.commande('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
/** La dose d'un effet, telle que la lisent les dessins. */
const DOSE = (effet: string): string => `${ETAT}.battement.direct.doses[${s(effet)}]`;
const doseVaut = (e: EtabliOuvert, effet: string, test: string): Promise<unknown> =>
  e.attendre(`${effet} ${test}`, `${DOSE(effet)} ${test}`);
const seTait = (e: EtabliOuvert): Promise<unknown> =>
  e.attendre('la Basse se tait', `window.haut(${BASSE}, 10) < ${MUETTE}`);
const sonne = (e: EtabliOuvert): Promise<unknown> =>
  e.attendre("la Basse s'entend", `window.haut(${BASSE}, 10) > ${SONNE}`);
const scene = (rang: number): string => `.jeu [data-cible="${rang}"]`;
interface Deroule {
  readonly scene: number;
  readonly suivante: number;
  readonly demandee: number;
  readonly pas_scene: number;
}

describe('LIVE, devant le vrai moteur', () => {
  it('un effet tenu s’entend, et se lâche quoi qu’il arrive ; rien n’en va au morceau', async () => {
    const e = await ouvrirEtabli('live', TAILLES.iphone);
    await e.section('live');
    expect(await e.ecrans()).toEqual(['mobile', 'roue']);
    const morceau = (): Promise<string> =>
      e.page(`JSON.stringify(${ETAT}.atelier.projet.morceau) + JSON.stringify(${ETAT}.atelier.projet.pistes)`);
    const avant = await morceau();

    // À l'arrêt aussi, le mobile montre la dose qu'on tire ; elle reste où on la laisse, deux touchers la rendent.
    await e.glisser('mobile', 1, 40);
    await doseVaut(e, 'echo', '> 0.3');
    await photographier(e, 'live-iphone');
    await e.toucher('mobile', 1, 2);
    await doseVaut(e, 'echo', '=== 0');

    // HOLD et HOLD 2, l'autre rangée.
    await e.nom(T.tenir);
    expect(await e.ecrans()).toEqual(['ruban', 'vue']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    const [gel, infini] = [await milieu(e, zone(T.dire.tenus.gel)), await milieu(e, zone(T.dire.tenus.infini))];
    await doigts(e, 'touchStart', gel, infini);
    await doseVaut(e, 'gel', '=== 0.5');
    await doseVaut(e, 'infini', '=== 0.5');
    await doigts(e, 'touchMove', [gel[0], gel[1] - 48], infini);
    await doseVaut(e, 'gel', '=== 0.8');
    await photographier(e, 'live-iphone-tenir');
    // Un seul doigt se lève (celui que nomme la commande) : l'autre tient toujours.
    await doigts(e, 'touchEnd', gel);
    await doseVaut(e, 'gel', '=== 0');
    await doseVaut(e, 'infini', '=== 0.5');
    await doigts(e, 'touchEnd');
    await doseVaut(e, 'infini', '=== 0');

    await e.nom(T.tenir2);
    // Le refrain : la basse n'est pas de l'intro, et ici on lit le morceau.
    await e.doigt(...(await milieu(e, scene(2))));
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    await sonne(e);
    const coupure = await milieu(e, zone(T.dire.tenus.break));
    // BREAK ôte la basse ; le doigt levé la rend.
    await doigts(e, 'touchStart', coupure);
    await seTait(e);
    await doigts(e, 'touchEnd');
    await sonne(e);
    // Quoi qu'il arrive : le doigt sort de l'écran, le système le reprend, la page perd la main, l'écran s'en va.
    const partir: readonly (readonly [string, () => Promise<unknown>])[] = [
      ['sorti', () => doigts(e, 'touchMove', [2000, -50]).then(() => doigts(e, 'touchEnd'))],
      ['repris', () => doigts(e, 'touchCancel')],
      ['sans la main', () => e.page(`window.dispatchEvent(new Event('blur'))`)],
      ['page quittée', () => e.page(`window.dispatchEvent(new Event('pagehide'))`)],
      ['écran parti', () => e.page(`${ETAT}.etabli.aller('mix')`)],
    ];
    for (const [quoi, faire] of partir) {
      await doigts(e, 'touchStart', coupure);
      await e.attendre(`${quoi} : tenu`, `${DOSE('break')} === 0.5`);
      await faire();
      await e.attendre(`${quoi} : lâché`, `${DOSE('break')} === 0`);
      // Le doigt, lui, est encore posé, sauf s'il vient de partir.
      if (!['sorti', 'repris'].includes(quoi)) await doigts(e, 'touchEnd');
    }
    await sonne(e);
    expect(await morceau()).toBe(avant);
    expect(await e.page(`${ETAT}.atelier.aAnnuler`)).toBeNull();
  }, 240_000);

  it('une scène touchée part à sa mesure, et son carton passe ; FILL, TRACKS et les vues', async () => {
    const e = await ouvrirEtabli('live-scenes', TAILLES.iphone);
    await e.section('live');
    const avant = await e.page(`JSON.stringify(${ETAT}.atelier.projet.morceau)`);
    // À l'arrêt, elle lance le morceau.
    await e.doigt(...(await milieu(e, scene(0))));
    await e.attendre('la scène 1 joue', `window.recus.findLast((m) => m.type === 'deroule')?.lecture === 1`);
    await e.page('window.oublier()');
    await e.doigt(...(await milieu(e, scene(2))));
    const DEROULES = `window.recus.filter((m) => m.type === 'deroule')`;
    await e.attendre(
      'la scène 3 attend',
      `${DEROULES}.some((m) => m.demandee === 1 && m.suivante === 2 && m.scene === 0)`,
    );
    await e.attendre('la scène 3 joue', `${DEROULES}.at(-1)?.scene === 2`);
    await e.attendre('son carton', `${ETAT}.briques.passage !== null && ${ETAT}.briques.passage.sur === 'roue'`);
    await photographier(e, 'live-iphone-carton');
    const l = await e.page<Deroule[]>(DEROULES);
    const k = l.findIndex((m) => m.scene === 2);
    // Elle est partie sur une mesure : la première a fini la sienne, la troisième commence la sienne.
    expect((l[k - 1]?.pas_scene ?? 0) % 16).toBeGreaterThan(12);
    expect(l[k]?.pas_scene).toBeLessThan(4);

    // NEXT, tournée, demande la suivante ; la toucher y renonce.
    await e.glisser('roue', 0, -1, 22);
    await e.attendre('NEXT demande la scène 2', `${DEROULES}.at(-1)?.demandee === 1`);
    await e.toucher('roue', 0);
    await e.attendre('NEXT y renonce', `${DEROULES}.at(-1)?.demandee === 0`);
    expect(await e.page(`JSON.stringify(${ETAT}.atelier.projet.morceau)`)).toBe(avant);

    await e.nom(T.relance);
    const relance = await milieu(e, zone(T.dire.relance));
    await doigts(e, 'touchStart', relance);
    await e.attendre(
      'la relance',
      `document.querySelector(${s(zone(T.dire.relance))}).getAttribute('aria-pressed') === 'true'`,
    );
    // Un autre écran amené pendant qu'on tient : le premier doigt tient toujours, chacun a sa place.
    await e.page(`window.bouton(${s(T.pistes)}).click()`);
    await e.attendre('un bras par piste', `document.querySelector('[data-ecran=bras-pistes]') !== null`);
    await doigts(e, 'touchEnd');
    await e.attendre(
      'lâchée',
      `document.querySelector(${s(zone(T.dire.relance))}).getAttribute('aria-pressed') === 'false'`,
    );
    const solo = { tranche: await e.page<number>(`${ETAT}.atelier.piste`), rang: 0, id: 'tranche.solo' } as const;
    await e.toucher('bras-pistes', 2);
    expect(await e.valeur(solo)).toBe(1);
    await photographier(e, 'live-iphone-solo');
    await e.toucher('bras-pistes', 2);
    expect(await e.valeur(solo)).toBe(0);
    await photographier(e, 'live-iphone-pistes');

    // VIEW : un toucher, la suivante ; après la vingt-quatrième, la première.
    await e.nom(T.vue);
    const vue = await milieu(e, '[data-ecran=vue]');
    const vues = new Set<string>();
    for (let i = 0; i < 24; i++) {
      vues.add((await e.brique('vue')).dessin);
      await e.doigt(...vue);
    }
    expect(vues.size).toBe(24);
    expect(vues.has((await e.brique('vue')).dessin)).toBe(true);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'live-iphone-vue');
    await e.nom(ETABLI.dire.plan);
    await photographier(e, 'live-iphone-plan');
    await e.nom(`LIVE, ${T.relance}`);
    expect(await e.ecrans()).toEqual(['bras-pistes', 'bras-relance']);
  }, 240_000);

  it.each(['ipad', 'mac'] as const)(
    '%s : les quatre places, sans rien qui défile',
    async (taille) => {
      const e = await ouvrirEtabli(`live-${taille}`, TAILLES[taille]);
      await e.section('live');
      expect(await e.ecrans()).toEqual(['mobile', 'roue', 'ruban', 'vue']);
      expect(await e.debordements()).toEqual([]);
      await photographier(e, `live-${taille}`);
    },
    120_000,
  );
});
