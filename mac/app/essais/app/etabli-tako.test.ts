// COMPOSE › ASK TAKO (S434), devant le vrai moteur, à 844 × 390, avec de vrais doigts : les quatre demandes font leur
// geste, leur dessin se joue une fois, ce qui vient s'entend sans être écrit, BACK rend le motif d'avant, KEEP l'écrit,
// UNDO défait. Les photos vont dans mac/build/etabli-photos/, à côté des planches Compose… de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_NOTES as N } from '../../src/interface/textes/etabli-notes';
import { ETABLI_TAKO as T } from '../../src/interface/textes/etabli-tako';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { MELODIE, MUETTE, s, SONNE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
const [A_LA_MELODIE, A_LA_BATTERIE] = [4, 5];
const morceau = (e: EtabliOuvert): Promise<string> => e.page(`JSON.stringify(${ETAT}.atelier.projet.pistes)`);
const propose = (e: EtabliOuvert, oui: boolean): Promise<unknown> =>
  e.attendre(oui ? 'une proposition' : 'plus de proposition', `(${ETAT}.atelier.essai !== null) === ${oui}`);
/** Un mot de la grille, BACK ou KEEP : « rang » compté de la droite. */
async function mot(e: EtabliOuvert, texte: string): Promise<void> {
  const [x, y] = await e.attendre<[number, number]>(
    `le mot ${texte}`,
    `(() => { const g = document.querySelector('[data-grille]'); if (!g.dataset.mots.split(' ').includes(${s(texte)})) return null;
      const r = g.querySelector('canvas').getBoundingClientRect(); const k = Math.min(r.width, 2 * r.height) / 172;
      return [r.right - ${texte === N.revenir ? 38 : 12} * k, r.top + 5.5 * k]; })()`,
  );
  await e.doigt(x, y);
}

describe('ASK TAKO, devant le vrai moteur', () => {
  it('chacune des quatre fait son geste ; BACK rend, KEEP écrit, UNDO défait', async () => {
    const e = await ouvrirEtabli('tako', TAILLES.iphone);
    await e.section('compose');
    await e.piste(A_LA_MELODIE);
    expect(await e.ecrans()).toEqual(['grille', 'tako']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'tako-iphone');
    const avant = await morceau(e);

    // IDEAS, à l'arrêt : le dessin se joue, puis plus une image ne se dessine.
    await e.nom(T.idees);
    await propose(e, true);
    expect(await morceau(e)).toBe(avant);
    await photographier(e, 'tako-iphone-idee');
    const images = `${ETAT}.battement.images`;
    const avantImages = await e.page<number>(images);
    await e.attendre('le chapeau se joue', `${images} > ${avantImages + 10}`);
    await e.attendre(
      'puis se repose',
      `(() => { const n = ${images}; const la = window.la ??= { n, quand: performance.now() };
        if (la.n !== n) window.la = { n, quand: performance.now() }; return performance.now() - window.la.quand > 500; })()`,
    );
    await mot(e, N.revenir);
    await propose(e, false);
    expect(await morceau(e)).toBe(avant);

    // VARY s'entend sans être écrit, puis KEEP l'écrit ; UNDO rend le morceau d'avant.
    await e.nom(T.varier);
    await propose(e, true);
    await mot(e, N.garder);
    await propose(e, false);
    expect(await morceau(e)).not.toBe(avant);
    await e.nom(T.defaire);
    expect(await morceau(e)).toBe(avant);

    // DOUBLE, puis UNDO pendant qu'elle propose : c'est la proposition qui s'en va.
    await e.nom(T.doubler);
    await propose(e, true);
    await photographier(e, 'tako-iphone-double');
    await e.nom(T.defaire);
    await propose(e, false);
    expect(await morceau(e)).toBe(avant);

    // Une idée s'entend : le motif de la mélodie vidé, elle se tait ; l'idée proposée, elle sonne, et rien n'est écrit.
    await e.nom(N.vider);
    const vide = await morceau(e);
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    await e.attendre('la mélodie se tait', `window.haut(${MELODIE}, 20) < ${MUETTE}`);
    await e.nom(T.idees);
    await e.attendre("l'idée s'entend", `window.haut(${MELODIE}, 10) > ${SONNE}`);
    expect(await morceau(e)).toBe(vide);

    // Un kit : DOUBLE est éteinte.
    await e.piste(A_LA_BATTERIE);
    await propose(e, false);
    expect(await e.page(`document.querySelector('[data-demande=doubler]').getAttribute('aria-disabled')`)).toBe('true');
    await e.nom(T.idees);
    await propose(e, true);
    await photographier(e, 'tako-iphone-kit');
  }, 240_000);

  it.each(['ipad', 'debout', 'mac'] as const)(
    '%s : les quatre demandes, sans rien qui défile',
    async (taille) => {
      const e = await ouvrirEtabli(`tako-${taille}`, TAILLES[taille]);
      await e.section('compose');
      await e.piste(A_LA_MELODIE);
      expect(await e.page(`document.querySelectorAll('[data-demande]').length`)).toBe(4);
      expect(await e.debordements()).toEqual([]);
      await photographier(e, `tako-${taille}`);
    },
    120_000,
  );
});
