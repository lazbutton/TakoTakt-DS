// L'iPhone debout, le type d'un bras (S512 dans la feuille de S501), devant le vrai moteur : chaque type se prend d'un
// toucher, ses pas restent, sa place aussi, et chaque passage se défait d'un coup. Le moteur joue pendant tout ce temps.
import { afterEach, expect, it } from 'vitest';

import { ETAT, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';

afterEach(toutFermerLesCoques);

const A = `${ETAT}.atelier`;
/** Combien de pas allumés a le bras choisi : ceux d'un instrument, ou toutes les frappes d'un kit. */
const PAS = `(() => { const p = ${A}.projet.pistes[${A}.piste]; return [...p.pas, ...p.futs.flatMap((f) => f.frappes)].filter((x) => x.reglages?.['pas.actif'] || x.reglages?.['frappe.actif']).length; })()`;
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore

it('un bras change de type en jouant ; ses pas et sa place restent, et tout se défait', async () => {
  const b = await ouvrirLesBras('bras-type');
  await b.toucher('lecture');
  await b.attendre('la lecture avance', `${ETAT}.battement.direct.pas > 2`);
  await b.toucher('ligne 3');
  const place = await b.page<number>(`${A}.placeDe(${A}.piste)`);
  const depart = await b.page<object>(`${A}.projet`);
  const pas = await b.page<number>(PAS);
  expect(pas).toBeGreaterThan(0);

  await b.toucher('TYPE');
  expect(await b.page(`${ETAT}.bras.feuille`)).toBe('type');
  const noms = (await b.cibles()).filter((q) => q.nom.startsWith('type ')).map((q) => q.nom);
  // Cinq types, LOOP attend S511 ; le sien ne se reprend pas.
  expect(noms.length).toBeGreaterThanOrEqual(4);
  let passages = 0;
  for (const nom of ['type accords', 'type basse', 'type melodie', 'type batterie', 'type arpege']) {
    if (!(await b.cibles()).some((q) => q.nom === nom)) continue;
    await b.page(`window.avant = ${A}.projet`);
    await b.toucher(nom);
    await b.attendre(`${nom} est pris`, `${A}.projet !== window.avant`);
    expect(await b.page(`${A}.placeDe(${A}.piste)`), nom).toBe(place);
    expect(await b.page<number>(PAS), nom).toBe(pas);
    passages++;
  }
  expect(passages).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < passages; i++) await b.toucher('défaire');
  expect(await b.page<object>(`${A}.projet`)).toEqual(depart);
  expect(await b.page(`${A}.joue`)).toBe(true);
  // MORE est là, au doigt : c'est le seul chemin vers le reste d'un bras. BACK en revient.
  if ((await b.page(`${ETAT}.bras.feuille`)) !== 'type') await b.toucher('TYPE');
  await b.toucher('MORE');
  expect(await b.page(`${ETAT}.bras.feuille`)).toBe('plus');
  await b.toucher('BACK');
  expect(await b.page(`${ETAT}.bras.feuille`)).toBe('type');
  expect(plaintes(b)).toEqual([]);
});
