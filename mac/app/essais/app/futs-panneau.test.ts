// Le panneau d'un kit (mac/PLAN-BATTERIE.md, S312), devant le vrai moteur : glisser sur la carte, tourner une molette, la
// verrouiller sur une frappe, baisser la basse, passer de kit avec une épingle ; chaque geste vaut une annulation. Puis
// tout tient aux trois largeurs, sans défiler. Une photo du portable, une du 27 pouces, à regarder.
import { afterEach, expect, it } from 'vitest';

import { FUTS_PANNEAU as T } from '../../src/interface/textes/futs-panneau';
import { FUTS } from '../../src/interface/textes/futs';
import { colleDuKit, pousseeDeLaBasse, sonDuFut, type Projet } from '../../src/modele';
import { entreLesSons, GRAND, MOYEN, ouvrirFuts, PORTABLE, type Futs } from './futs';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const ZONE = 'section[data-zone="fut"]';
const q = (selecteur: string): string => `document.querySelector(${s(`${ZONE} ${selecteur}`)})`;
const huit = (rang: number): string => `[data-huit="${rang}"] [role=slider]`;
/** La grille des pas, celle des huit lignes ou celle d'avant. */
const SURFACE = 'section[data-zone=futs] .surface, section[data-zone=grille] .surface';
const [TOM, KICK] = [5, 0];

/** Ce qui défile, ce qui sort du panneau, un mot coupé dans un choix. */
const COUPES = `(() => {
  const p = ${q('.panneau')};
  const b = p.getBoundingClientRect();
  const l = p.scrollHeight > p.clientHeight + 1 ? ['défile de ' + (p.scrollHeight - p.clientHeight)] : [];
  for (const e of p.querySelectorAll('button, [role=slider], .valeur, .nom')) {
    const r = e.getBoundingClientRect();
    if (r.width > 0 && (r.bottom > b.bottom + 0.5 || r.right > b.right + 0.5)) l.push('dehors : ' + (e.getAttribute('aria-label') ?? e.innerText));
    if (e.matches('[role=radio], .valeur') && e.scrollWidth > e.clientWidth + 1) l.push('coupé : ' + e.innerText);
  }
  return l;
})()`;

async function tout(f: Futs): Promise<Projet> {
  return (await f.enregistrer()).projet;
}

it('le panneau d’un kit, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-panneau');
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const depart = await tout(f);
  const nom = `${q('[data-nom-du-son] .nom')}?.textContent`;
  await f.attendre('le nom du kick', `${nom} === ${s(sonDuFut(depart, BATTERIE, KICK).nom)}`);

  // Glisser sur la carte, en lecture : un mélange, d'une annulation. La capture d'un pointeur d'essai n'existe pas.
  await f.lire();
  const [l, h] = await page<[number, number]>(
    `((r) => [r.width, r.height])(${q('[data-carte-du-fut]')}.getBoundingClientRect())`,
  );
  const [fx, fy] = entreLesSons(KICK, l, h, [0.72, 0.42]);
  await page(`(() => {
    const c = ${q('[data-carte-du-fut]')};
    c.setPointerCapture = () => {};
    const r = c.getBoundingClientRect();
    const dire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: r.left + x * r.width, clientY: r.top + y * r.height }));
    dire('pointerdown', 0.4, 0.4);
    window.finir = () => dire('pointerup', ${fx}, ${fy});
    window.aller = (x, y) => dire('pointermove', x, y);
  })()`);
  for (let i = 1; i <= 12; i++)
    await page(`window.aller(${0.4 + ((fx - 0.4) * i) / 12}, ${0.42 + ((fy - 0.42) * i) / 12})`);
  await page('window.finir()');
  await f.sonne(BATTERIE, 4);
  await f.attendre('un mélange', `${q('[data-nom-du-son] .dessous')}.textContent === ${s(T.mele)}`);
  await f.attendre('le dernier mélange posé', `${q('[data-carte-du-fut]')}.ariaBusy === 'false'`);
  const mele = await tout(f);
  expect(sonDuFut(mele, BATTERIE, KICK).sorte).toBe('mele');
  expect(mele.pistes[BATTERIE]?.futs[TOM]).toEqual(depart.pistes[BATTERIE]?.futs[TOM]);
  await f.annuler();
  await f.arreter();
  expect((await tout(f)).pistes).toEqual(depart.pistes);

  // Une molette, puis la même sur une seule frappe ; un double-clic l'en délivre.
  await f.touche('ArrowRight', {}, `${ZONE} ${huit(5)}`);
  expect((await tout(f)).pistes[BATTERIE]?.futs[KICK]?.reglages['fut_huit.declin']).toBeGreaterThan(1);
  await f.annuler();
  await f.touche('ArrowRight', {}, SURFACE);
  await f.attendre('une frappe tenue', `${q(`[data-rangee=${s(T.coups)}]`)} !== null`);
  await f.touche('ArrowRight', {}, `${ZONE} ${huit(0)}`);
  const verrous = async (): Promise<unknown> => (await tout(f)).pistes[BATTERIE]?.futs[KICK]?.frappes[0]?.verrous;
  expect(await verrous()).toEqual({ 'fut_huit.accord': expect.any(Number) as number });
  await f.photo('panneau-frappe-1440');
  expect(await page(COUPES)).toEqual([]);
  await page(`${q(huit(0))}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))`);
  expect(await verrous()).toEqual({});
  await f.toucher(T.fini);
  await f.photo('panneau-1440');

  // La basse baisse sous le kick, d'un vrai effet.
  await f.touche('End', {}, `${ZONE} [data-rangee=${s(T.pousse)}] [role=slider]`);
  expect(pousseeDeLaBasse(await tout(f), BATTERIE)).toBe(100);
  await f.annuler();

  // Le kit : une épingle, la colle, le kit d'à côté.
  await page(`[...${q('.tete')}.querySelectorAll('[role=radio]')][1].click()`);
  await f.cliquer(`${ZONE} [data-epingle="${KICK}"]`);
  await f.touche('PageUp', {}, `${ZONE} [data-rangee=${s(T.colle)}] [role=slider]`);
  const kit = `${q('.dit .nom')}.textContent`;
  const avant = await page<string>(kit);
  await f.toucher(T.kitSuivant);
  await f.attendre('un autre kit', `${kit} !== ${s(avant)}`);
  const apres = await tout(f);
  expect(apres.pistes[BATTERIE]?.futs[KICK]?.reglages).toEqual(depart.pistes[BATTERIE]?.futs[KICK]?.reglages);
  expect(apres.pistes[BATTERIE]?.futs[TOM]?.reglages).not.toEqual(depart.pistes[BATTERIE]?.futs[TOM]?.reglages);
  expect(colleDuKit(apres, BATTERIE)).toBeGreaterThan(0);
  await f.photo('panneau-kit-1440');

  // Tout tient aux trois largeurs, dans la plus petite fenêtre aussi.
  for (const [l, h] of [PORTABLE, [1180, 760], MOYEN, GRAND] as const) {
    await f.aLaTaille(l, h);
    for (const onglet of [1, 0]) {
      await page(`[...${q('.tete')}.querySelectorAll('[role=radio]')][${onglet}].click()`);
      await f.releves(2);
      expect(await page(COUPES), `${l} × ${h}, ${onglet === 1 ? T.kit : FUTS.nom(KICK)}`).toEqual([]);
    }
  }
  await f.photo('panneau-2560');
  await f.sansReproche();
});
