// La mini-fenêtre du Pupitre dans l'app entière, avec le vrai moteur : elle s'ouvre du menu, montre ce qui joue et ce
// qu'on touche, se manie à la souris, et part avec l'app. La page ne peut rien ouvrir d'autre. Ce que lisent les
// dessins : essais/unitaires/pupitre.test.ts.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { PIEUVRE, VUES } from '../../src/interface/pupitre/ecrans/pages.js';
import { morceauCompo } from '../unitaires/compo-morceau';
import { partir, s, toutFermer, type Parcours } from './parcours';

afterEach(toutFermer);

/** La mini, retrouvée par son nom : la page l'a ouverte, elle la revoit. */
const MINI = `window.open('', 'mini')`;
const TOUTES = [...PIEUVRE.vues, ...VUES];
const ecran = (p: Parcours): Promise<string> => p.app.page(`${MINI}.document.body.dataset.ecran`);
const passe = (p: Parcours, quoi: string, noms: readonly string[]): Promise<unknown> =>
  p.attendre(quoi, `${s(noms)}.includes(${MINI}.document.body.dataset.ecran)`);

/** Une photo de ce qu'elle montre ; rend la part des points allumés. */
async function photo(p: Parcours, nom: string): Promise<number> {
  const { url, part } = await p.app.page<{ url: string; part: number }>(`(() => {
    const c = [...${MINI}.document.querySelectorAll('canvas')].at(-1);
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 40) n++;
    return { url: c.toDataURL('image/png'), part: n / (data.length / 4) };
  })()`);
  writeFileSync(join(p.app.dossier, `mini-${nom}.png`), Buffer.from(url.split(',')[1] ?? '', 'base64'));
  return part;
}
/** La souris, au milieu de la mini : appuyer, glisser de (dx, dy), lâcher. */
const souris = (p: Parcours, dx = 0, dy = 0): Promise<unknown> =>
  p.app.page(`(() => {
    const f = ${MINI}, b = f.document.body;
    b.setPointerCapture = () => {};
    const dire = (type, x, y) => b.dispatchEvent(new f.PointerEvent(type, {
      bubbles: true, pointerId: 1, button: 0, screenX: x, screenY: y }));
    const [x, y] = [f.screenX + 100, f.screenY + 50];
    dire('pointerdown', x, y);
    for (let k = 1; k <= 4; k++) if (${dx} || ${dy}) dire('pointermove', x + (${dx} * k) / 4, y + (${dy} * k) / 4);
    dire('pointerup', x + ${dx}, y + ${dy});
  })()`);

describe('la mini-fenêtre', () => {
  it('s’ouvre du menu, suit le morceau et les gestes, et se referme', async () => {
    const p = await partir('mini', { projet: morceauCompo() });
    const menu = (): Promise<unknown> => p.app.demander({ faire: 'menu', id: 'mini' });
    await menu();
    await p.attendre('ses dessins', `${MINI}.document.querySelectorAll('canvas').length === 2`);
    // La pieuvre dit bonjour.
    await passe(p, 'le bonjour', ['pieuvre', ...PIEUVRE.allumages]);
    expect(await p.app.page(`[${MINI}.innerWidth, ${MINI}.innerHeight]`)).toEqual([448, 224]);
    // Elle n'a rien du pont : rien à demander à l'app.
    expect(await p.app.page(`typeof ${MINI}.atelier`)).toBe('undefined');
    // Et la page n'ouvre rien d'autre, ni une seconde mini.
    expect(await p.app.page(`window.open('about:blank', 'autre') === null`)).toBe(true);
    expect(await p.app.page(`window.open('about:blank', '_blank') === null`)).toBe(true);

    // Ça joue : ses yeux le disent, puis une vue.
    await p.lire();
    await passe(p, 'ses yeux', ['lance-yeux']);
    await passe(p, 'une vue', TOUTES);
    await p.sonne(0);
    await p.releves(20);
    expect(await photo(p, 'vue')).toBeGreaterThan(0.01);

    // Un clic : la vue d'après.
    const avant = await ecran(p);
    await souris(p);
    await p.attendre('une autre vue', `${MINI}.document.body.dataset.ecran !== ${s(avant)}`);
    await passe(p, 'une vue', TOUTES);

    // Un réglage qu'on tourne : son dessin, puis la vue revient.
    await p.regler('macro.valeur', 'ArrowUp', 'ArrowUp', 'ArrowUp');
    await passe(p, 'l’iris', ['iris']);
    await p.releves(20);
    expect(await photo(p, 'reglage')).toBeGreaterThan(0.01);
    await passe(p, 'une vue', TOUTES);

    // Annuler le dit.
    await p.annuler();
    await passe(p, 'le yo-yo', ['yoyo']);
    await p.releves(12);
    await photo(p, 'annuler');

    // On la déplace : elle suit la souris, et ne change pas de vue.
    const [x, y] = await p.app.page<[number, number]>(`[${MINI}.screenX, ${MINI}.screenY]`);
    await souris(p, -60, -40);
    await p.attendre('sa nouvelle place', `${MINI}.screenX === ${x - 60} && ${MINI}.screenY === ${y - 40}`);

    // À l'arrêt, ses yeux encore, puis elle nous suit : d'un côté de la mini, puis de l'autre, elle ne montre pas la même
    // chose. On clique : elle rit, et reste là.
    await p.arreter();
    await passe(p, 'ses yeux', ['lance-yeux']);
    await passe(p, 'elle nous suit', ['veille-suit']);
    const pause = (ms: number): Promise<unknown> => p.app.page(`new Promise((ok) => setTimeout(ok, ${ms}))`);
    const vers = (dx: number): Promise<unknown> =>
      p.app.page(`window.dispatchEvent(new PointerEvent('pointermove', {
        screenX: ${MINI}.screenX + ${dx}, screenY: ${MINI}.screenY + 100 }))`);
    // Le temps que le passage s'achève.
    await pause(900);
    const milieu = async (nom: string): Promise<number> => {
      expect(await photo(p, nom)).toBeGreaterThan(0.004);
      return p.app.page<number>(`(() => {
        const c = [...${MINI}.document.querySelectorAll('canvas')].at(-1);
        const { data } = c.getContext('2d').getImageData(0, 0, c.width, Math.round(c.height * 0.8));
        let [n, s] = [0, 0];
        for (let i = 0; i < data.length; i += 4) if (data[i] > 150) { n++; s += (i / 4) % c.width; }
        return s / n / c.width;
      })()`);
    };
    await vers(-300);
    await pause(700);
    const gauche = await milieu('suit-gauche');
    await vers(800);
    await pause(700);
    expect((await milieu('suit-droite')) - gauche).toBeGreaterThan(0.03);
    await souris(p);
    await pause(250);
    await photo(p, 'rit');
    expect(await ecran(p)).toBe('veille-suit');

    await p.app.page(`(window.laMini = ${MINI}, 0)`);
    await menu();
    await p.attendre('sa fermeture', 'window.laMini.closed');
    // Elle se rouvre là où on l'a laissée.
    await menu();
    await p.attendre('sa place d’avant', `${MINI}.screenX === ${x - 60} && ${MINI}.screenY === ${y - 40}`);
    await p.sansReproche();
    expect(p.app.journal()).not.toMatch(/pupitre, /);
  });

  it('part avec la page qui plante, et avec la fenêtre qui se ferme', async () => {
    const p = await partir('mini-fin');
    await p.app.demander({ faire: 'menu', id: 'mini' });
    await p.attendre('ses dessins', `${MINI}.document.querySelectorAll('canvas').length === 2`);
    await p.app.demander({ faire: 'tuer-la-page' });
    // La page d'après n'est pas là tout de suite : on redemande.
    const la = `document.querySelector('.fenetre.grille') !== null && document.documentElement.dataset.moteur === 'pret'`;
    while ((await p.app.page(la).catch(() => false)) !== true) await new Promise((suite) => setTimeout(suite, 100));
    // Rechargée, la page peut en ouvrir une autre : celle d'avant n'est plus là.
    await p.app.demander({ faire: 'menu', id: 'mini' });
    await p.app.quand(`${MINI}.document.querySelectorAll('canvas').length === 2`);
    await p.app.demander({ faire: 'fermer' });
    expect(await p.app.fin).toBe(0);
  });
});
