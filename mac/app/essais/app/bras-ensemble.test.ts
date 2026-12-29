// Plusieurs doigts qui règlent ensemble, devant le vrai moteur (S541) : dans TRACKS, SOUND et CHORDS, chacun s'entend tout
// de suite, et ne laisse qu'un « défaire ». MIX a le sien : bras-mix.test.ts.
import { afterEach, describe, expect, it } from 'vitest';

import { ETAT, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { BASSE } from './parcours';

afterEach(toutFermerLesCoques);

const A = `${ETAT}.atelier`;
/** Deux doigts sur deux cibles, qui bougent tour à tour, douze fois : « dx » et « dy » par passage, en unités. */
const tourATour = (b: BrasOuverts, un: string, deux: string, dx: number, dy: number): Promise<unknown> =>
  b.page(`(() => { const e = ${ETAT}.ecran, q = ['${un}', '${deux}'].map((n) => e.cibles.find((c) => c.nom === n));
    if (q.includes(undefined)) throw new Error(e.cibles.map((c) => c.nom).join(', '));
    const p = q.map((c) => [c.x + c.l / 2, c.y + c.h / 2]);
    p.forEach(([x, y], i) => e.doigts.poser(i + 1, x, y));
    for (let k = 1; k <= 12; k++) p.forEach(([x, y], i) => e.doigts.bouger(i + 1, x + k * ${dx}, y + k * ${dy})); })()`);
const lever = (b: BrasOuverts, i: number): Promise<unknown> => b.page(`${ETAT}.ecran.doigts.lever(${i})`);
const essai = (b: BrasOuverts): Promise<boolean> => b.page(`${A}.essai !== null`);

describe('plusieurs doigts règlent ensemble', () => {
  it.each([
    ['TRACKS', 'tracks', 'ligne 1', 'ligne 2', -5, 0],
    ['SOUND', 'sound', 'réglage filtre1.coupure@0', 'réglage filtre1.reso@0', 0, 3],
    ['CHORDS', 'chords', 'réglage accord.duree', 'réglage accord.renversement', 0, -3],
  ] as const)('%s : deux doigts qui alternent, un « défaire » chacun', async (_, onglet, un, deux, dx, dy) => {
    const b = await ouvrirLesBras(`ensemble-${onglet}`);
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await b.page(`${ETAT}.bras.aller('${onglet}')`);
    await b.image();
    if (onglet === 'sound') await b.toucher('groupe filtre');
    if (onglet === 'chords') await b.toucher('accord 2');
    const avant = await morceau(b);
    await tourATour(b, un, deux, dx, dy);
    // Tenus, on les entend ; rien n'est écrit.
    expect([await essai(b), await morceau(b)]).toEqual([true, avant]);
    await lever(b, 1);
    const premier = await morceau(b);
    expect([premier === avant, await essai(b)]).toEqual([false, true]);
    await lever(b, 2);
    const second = await morceau(b);
    expect([second === premier, await essai(b)]).toEqual([false, false]);
    await b.image();
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(premier);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    // Partis et revenus : rien à défaire. (Une coupure, en hertz, ne se retrouve jamais au chiffre près sous un doigt.)
    if (onglet === 'sound') return;
    const n = await b.page(`${A}.aAnnuler`);
    await tourATour(b, un, deux, dx, dy);
    await b.page(`(() => { const e = ${ETAT}.ecran; ['${un}', '${deux}'].forEach((nom, i) => { const c = e.cibles.find((q) => q.nom === nom);
      const [x, y] = [c.x + c.l / 2, c.y + c.h / 2], s = Math.hypot(${dx}, ${dy}), k = 5 / e.place.s; e.doigts.bouger(i + 1, x + ${dx} / s * k, y + ${dy} / s * k); e.doigts.lever(i + 1); }); })()`);
    expect([await morceau(b), await essai(b), await b.page(`${A}.aAnnuler`)]).toEqual([avant, false, n]);
  });

  it('couper un bras, en changer pendant qu’on tient : le volume tenu ne retombe pas', async () => {
    const b = await ouvrirLesBras('ensemble-pendant');
    const volume = (ou: 'projet' | 'essai'): Promise<number> =>
      b.page(`${A}.${ou}?.pistes[${A}.places[0]].tranche['tranche.volume'] ?? 0`);
    const depart = await volume('projet');
    await b.page(`(() => { const e = ${ETAT}.ecran, c = e.cibles.find((q) => q.nom === 'ligne 1'), x = c.x + c.l / 2, y = c.y + c.h / 2;
      e.doigts.poser(1, x, y); for (let k = 1; k <= 10; k++) e.doigts.bouger(1, x - 6 * k, y); })()`);
    const tenu = await volume('essai');
    expect(tenu).toBeLessThan(depart - 3);
    const taper = (nom: string): Promise<unknown> =>
      b.page(`(async () => { const e = ${ETAT}.ecran, c = e.cibles.find((q) => q.nom === '${nom}'); e.doigts.poser(9, c.x + c.l / 2, c.y + c.h / 2); e.doigts.lever(9);
        for (let i = 0; i < 3; i++) await new Promise((ok) => requestAnimationFrame(ok)); })()`);
    for (const nom of ['couper 3', 'couper 3', 'ligne 2']) {
      await taper(nom);
      expect([nom, await volume('essai'), await volume('projet')]).toEqual([nom, tenu, depart]);
    }
    // Défaire, le doigt encore posé : c'est ce réglage-là, le dernier geste, qui s'en va.
    await taper('défaire');
    expect([await volume('projet'), await essai(b)]).toEqual([depart, false]);
    await b.page(`${ETAT}.ecran.doigts.toutLever()`);
    expect(await volume('projet')).toBe(depart);
  });

  it('pendant une prise de REC, chaque réglage s’écrit tout de suite : c’est elle, le « défaire »', async () => {
    const b = await ouvrirLesBras('ensemble-rec');
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await b.page(`${ETAT}.bras.aller('sound')`);
    await b.image();
    await b.toucher('groupe filtre');
    await b.toucher('REC');
    await b.toucher('lecture');
    await b.attendre('la prise', `${ETAT}.rec.ouverte`);
    const avant = await morceau(b);
    await tourATour(b, 'réglage filtre1.coupure@0', 'réglage filtre1.reso@0', 0, 3);
    expect([await essai(b), (await morceau(b)) === avant]).toEqual([false, false]);
    await b.page(`${ETAT}.ecran.doigts.toutLever()`);
  });
});
