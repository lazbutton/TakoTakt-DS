// La compression multibande (PLAN-POSTS.md, fil A) sur les deux apps, devant le vrai moteur : on la pose, on la règle, le
// moteur dit de combien elle baisse ; son écran est celui de l'EQ, sous ses mots. Les photos : mac/build/bras-photos/ et
// mac/build/bureau-photos/, multi-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer } from './bureau';
import { BUILD } from './parcours';

afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});
const BASSE = 1;
const ranger = (dossier: string, de: string, nom: string): void => {
  mkdirSync(join(BUILD, '..', dossier), { recursive: true });
  copyFileSync(de, join(BUILD, '..', dossier, `multi-${nom}.png`));
};

describe('Multi', () => {
  it.each(['pro', 'petit'] as const)('sur l’iPhone (%s) : de la liste à ses quatre molettes', async (taille) => {
    const b = await ouvrirLesBras(`multi-${taille}`, IPHONES[taille]);
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await b.toucher('onglet sound');
    await b.toucher('groupe fx');
    const libre = await b.page<number>(`${ETAT}.atelier.projet.pistes[${BASSE}].effets.findIndex((e) => e === null)`);
    await b.toucher(`effet ${libre + 1}`);
    await b.toucher('prendre multibande');
    expect(await b.page(`${ETAT}.atelier.projet.pistes[${BASSE}].effets[${libre}].sorte`)).toBe('multibande');
    // NONE et DONE se touchent chacun à sa place.
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    ranger('bras-photos', await b.photo('multi-liste'), `liste-${taille}`);
    await b.toucher('prendre rien');
    expect(await b.page(`${ETAT}.atelier.projet.pistes[${BASSE}].effets[${libre}]`)).toBeNull();
    await b.toucher(`effet ${libre + 1}`);
    await b.toucher('prendre multibande');
    await b.toucher('fini');
    const depth = { tranche: BASSE, rang: libre, id: 'multibande.quantite' } as const;
    expect(await b.valeur(depth)).toBe(50);
    await b.toucher(`réglage multibande.quantite@${libre}`);
    await b.glisser(`réglage multibande.quantite@${libre}`, 40);
    expect(await b.valeur(depth)).toBeGreaterThan(50);
    await b.glisser(`réglage multibande.aigus@${libre}`, 30);
    await b.glisser(`réglage multibande.graves@${libre}`, -30);
    await b.toucher(`réglage multibande.quantite@${libre}`);
    expect(await b.hors()).toEqual([]);
    ranger('bras-photos', await b.photo('multi-effet'), taille);
  });

  it('sur le Mac : dans COMP, ses réglages, et le moteur qui dit sa baisse', async () => {
    const b = await ouvrirLeBureau('multi', TAILLES.portable, { finesse: 2 });
    const A = `${ICI}.atelier`;
    await b.app.page(`(() => { const a = ${A}; ${ICI}.bureau.choisir(${BASSE});
      a.projet.pistes[${BASSE}].effets.forEach((e, i) => e && a.faire({ op: 'poser_effet', tranche: ${BASSE}, emplacement: i, effet: null })); })()`);
    await b.cliquer('SOUND');
    await b.cliquer('un effet de plus');
    // Le fondu d'une page à l'autre fini.
    await new Promise((ok) => setTimeout(ok, 220));
    await b.image();
    ranger('bureau-photos', await b.photo('multi-choix'), 'choix');
    await b.cliquer('prendre multibande');
    const lignes = (await b.cibles()).map((q) => q.nom).filter((n) => n.startsWith('réglage multibande.'));
    expect(lignes).toHaveLength(10);
    await b.app.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'multibande.quantite' }, 100, 1)`);
    await b.cliquer('lecture');
    await b.attendre('le moteur la joue', `Math.abs(${ICI}.battement.direct.baisses[${BASSE}]?.points[0] ?? 0) > 1`);
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await b.image();
    ranger('bureau-photos', await b.photo('multi-effet'), 'effet');
    expect(await b.plaintes()).toEqual([]);
  });
});
