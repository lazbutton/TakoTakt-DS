// Le téléphone couché, devant le vrai moteur (S533) : le tourner dix fois dans les deux sens ne coupe ni le son, ni une
// scène ou une lettre qui attend ; un toucher passe à la vue suivante ; VIEW choisit ; l'établi, jamais, même choisi avant ; ce que coûte une
// image à 852 × 393, à trois pixels par point. Les photos : mac/build/bras-photos/view-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { VIEW as T } from '../../src/interface/textes/bras-view';
import { appliquer, auMorceau, valeurDe, type Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { DEUX_SINUS } from './bras-sinus';
import { BASSE, MELODIE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `view-${nom}.png`));
};
/** La Mélodie, un sinus sans fin, joue dans toutes les scènes : tant que rien ne coupe le son, sa crête ne bouge pas. */
const SANS_FIN: Projet = Array.from({ length: valeurDe(DEUX_SINUS, auMorceau('morceau.nb_scenes')) }, (_, s) => ({
  op: 'regler' as const,
  adresse: auMorceau('scene.melodie', s),
  valeur: 1,
})).reduce((p, o) => appliquer(p, o).projet, DEUX_SINUS);
const SHOW = 'window.spectacleOuvert';
async function ouvrir(nom: string, projet?: Projet, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { finesse: 3, ...(projet === undefined ? {} : { projet }) });
  await b.page(`${ETAT}.bras.aller('view')`);
  await b.image();
  return b;
}
const montre = (b: BrasOuverts): Promise<string> =>
  b.page(`[['bras', window.brasOuverts], ['spectacle', window.spectacleOuvert], ['établi', window.etabliOuvert]]
    .filter(([, x]) => x !== undefined).map(([n]) => n).join(' ')`);
async function coucher(b: BrasOuverts, oui: boolean, attendu = oui ? 'spectacle' : 'bras'): Promise<void> {
  await b.tourner(oui);
  for (let i = 0; i < 60 && (await montre(b)) !== attendu; i++) await b.image();
  expect(await montre(b)).toBe(attendu);
}

describe('le téléphone couché', () => {
  it('le tourner dix fois en jouant ne coupe ni le son, ni ce qui attend', { timeout: 110_000 }, async () => {
    const b = await ouvrir('view-tourner', SANS_FIN);
    const avant = await morceau(b);
    // Tout ce que dit le moteur, d'un bout à l'autre : la position, et la crête de la Mélodie.
    await b.page(`(() => { window.P = []; window.C = []; window.atelier.moteur.recevoir((lot) => { for (const m of lot) {
      if (m.type === 'position') window.P.push([m.lecture, m.pas_morceau, m.scene, m.scene_suivante]);
      if (m.type === 'niveaux') window.C.push(Math.max(m.tranches[${MELODIE}].crete_g, m.tranches[${MELODIE}].crete_d));
      if (m.type === 'variations') window.V = m;
    } }); })()`);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', 'window.P.at(-1)?.[1] > 6');
    await b.page('void (window.P = [], window.C = [])');
    await b.attendre('la suite', 'window.P.length > 3 && window.C.length > 3');
    for (let k = 0; k < 10; k++) {
      // Une scène, puis une lettre, demandées juste avant de tourner : elles partent à leur mesure, écran tourné ou non.
      const dedans = k % 2 === 0 ? 'scène' : 'lettre';
      if (dedans === 'scène') await b.page(`${ETAT}.atelier.lancerScene((window.P.at(-1)[2] + 1) % 4)`);
      else await b.page(`${ETAT}.atelier.lancerVariation(${BASSE}, ${1 + (k % 3)})`);
      await b.page(`(window.brasOuverts ?? window.spectacleOuvert).magasin.presser()`);
      if (dedans === 'lettre') await b.attendre('la lettre attend', `window.V?.attendent.some((v) => v !== 255)`);
      else await b.attendre('la scène attend', 'window.P.at(-1)[3] !== 255');
      const visee = await b.page<number>('window.P.at(-1)[3]');
      await coucher(b, true);
      if (dedans === 'scène') await b.attendre('la scène est partie', `window.P.at(-1)[2] === ${visee}`, 20_000);
      else await b.attendre('la lettre est partie', 'window.V.attendent.every((v) => v === 255)', 20_000);
      await coucher(b, false);
    }
    const [P, C] = [await b.page<number[][]>('window.P'), await b.page<number[]>('window.C')];
    expect(P.every(([lecture]) => lecture === 1)).toBe(true);
    // Le morceau n'a ni sauté ni reculé : d'une position à la suivante, moins d'un temps.
    const sauts = P.slice(1).map((p, i) => (p[1] ?? 0) - (P[i]?.[1] ?? 0));
    const [recul, saut] = [Math.min(...sauts), Math.max(...sauts)];
    const [bas, haut] = [Math.min(...C), Math.max(...C)];
    writeFileSync(join(PHOTOS, 'view-tourner.txt'), `vingt fois tourné, ${P.length} positions : ${recul.toFixed(2)} à ${saut.toFixed(2)} pas de l'une à l'autre ; la Mélodie, de ${bas.toFixed(1)} à ${haut.toFixed(1)} dB\n`); // prettier-ignore
    expect([recul >= 0, saut < 4, haut - bas < 3]).toEqual([true, true, true]);
    expect(await morceau(b)).toBe(avant);
  });

  it('un toucher, la vue suivante ; VIEW choisit ; le moteur parti se relance d’un toucher', async () => {
    const b = await ouvrir('view-choisir');
    const avant = await morceau(b);
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await b.toucher(`vue ${T.vues['vue-surf']}`);
    await coucher(b, true);
    const vue = (): Promise<string> => b.page(`${SHOW}.couche.vue`);
    const vues = [await vue()];
    for (let i = 0; i < 12; i++) {
      await b.doigts('touchStart', [[400, 200]]);
      await b.doigts('touchEnd', []);
      await b.image();
      vues.push(await vue());
    }
    expect(vues[0]).toBe('vue-surf');
    expect(new Set(vues).size).toBe(12);
    expect(vues.at(-1)).toBe('vue-surf');
    // Ce que l'app annonce passe aussi sur le spectacle.
    await b.page(`${SHOW}.briques.passer('annonce-casque', { nom: 'HEADPHONES' }, 1.5)`);
    expect(await b.page(`${SHOW}.briques.passage.sur`)).toBe('spectacle');
    await photographier(b, 'annonce');
    // Le moteur parti pour de bon le dit à la place de la vue ; un toucher le relance, et ne change pas de vue.
    await b.page(`(() => { window.R = 0; const m = window.atelier.moteur, r = m.relancer; m.relancer = () => { window.R++; return r(); };
      ${SHOW}.briques.passage = null; ${SHOW}.etabli.ouvrir('panne'); })()`);
    await photographier(b, 'panne');
    await b.doigts('touchStart', [[400, 200]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect([await b.page('window.R'), await vue()]).toEqual([1, 'vue-surf']);
    expect(await b.page(`document.querySelector('#spectacle button').getAttribute('aria-label')`)).toBe(T.panne);
    await b.page(`${SHOW}.etabli.fermer()`);
    await coucher(b, false);
    expect(await morceau(b)).toBe(avant);
    expect(b.journal()).not.toMatch(/Erreur|TypeError/);
  });

  it('un iPhone qui avait choisi TOOLS, ou un neuf : jamais l’établi, dans aucun sens', async () => {
    for (const neuf of [false, true]) {
      const b = await ouvrirLesBras(`view-tools-${neuf ? 'neuf' : 'avant'}`, IPHONES.pro, { neuf });
      await b.page(`localStorage.setItem('bras.couche', 'etabli')`);
      await b.page('window.avant = true');
      await b.commande('Page.reload');
      await b.attendre('la page neuve', `window.avant === undefined && window.brasOuverts?.ecran.images > 0`);
      expect(await b.page(`localStorage.getItem('bras.couche')`)).toBe(null);
      // Tout ce que montre la page, d'un bout à l'autre : l'établi n'y passe pas un instant.
      await b.page(
        `(() => { window.E = 0; new MutationObserver(() => { if (document.querySelector('#etabli, .etabli-page')) window.E++; }).observe(document.body, { childList: true, subtree: true }); })()`,
      );
      for (let i = 0; i < 2; i++) {
        await coucher(b, true);
        expect(await b.page(`document.querySelector('#spectacle canvas').width`)).toBeGreaterThan(0);
        await coucher(b, false);
      }
      expect([await b.page('window.E'), await b.page(`document.querySelector('.etabli-page')`)]).toEqual([0, null]);
      expect(await b.page(`typeof window.brasCouche.montrer`)).toBe('undefined');
      expect((await b.cibles()).some((q) => /TOOLS/.test(q.nom))).toBe(false);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
    }
  });

  it('couché, la barre d’espace d’un clavier lit et arrête, sans changer de vue', async () => {
    const b = await ouvrir('view-espace');
    const espace = (): Promise<void> =>
      b.page(`['keydown', 'keyup'].forEach((t) => window.dispatchEvent(new KeyboardEvent(t, { key: ' ', code: 'Space', bubbles: true })))`); // prettier-ignore
    await coucher(b, true);
    const vue = await b.page<string>(`${SHOW}.couche.vue`);
    await espace();
    await b.attendre('la lecture', `${SHOW}.atelier.joue`);
    // Couché depuis LIVE : le morceau, scène après scène, et non la boucle.
    await b.attendre('le déroulé', `${SHOW}.atelier.deroule?.lecture === 1`);
    await espace();
    await b.attendre('l’arrêt', `!${SHOW}.atelier.joue`);
    expect(await b.page(`${SHOW}.couche.vue`)).toBe(vue);
  });
  it('ce que coûte une image, vue par vue, et les photos', { timeout: 110_000 }, async () => {
    const b = await ouvrir('view-cout');
    await b.toucher(`vue ${T.vues['vue-platines']}`);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 6`);
    await photographier(b, 'view');
    await coucher(b, true);
    // Le calcul, puis la même image avec ce que la toile a mis à la peindre (on la relit : elle doit être finie).
    const l = await b.page<[string, number, number][]>(`(async () => {
      const { spectacle: s, couche } = ${SHOW}, c = document.querySelector('#spectacle canvas'), l = [];
      // Relire une toile noire de cette taille : ce que l'essai lui-même ajoute.
      const noir = [];
      for (let i = 0; i < 40; i++) { await new Promise((ok) => requestAnimationFrame(ok)); const de = performance.now();
        s.toile.noircir(); c.getContext('2d').getImageData(0, 0, 1, 1); noir.push(performance.now() - de); }
      window.noir = noir.sort((a, b) => a - b)[20];
      const milieu = (x) => x.sort((a, b) => a - b)[Math.floor(x.length / 2)];
      for (const vue of ${JSON.stringify(Object.keys(T.vues))}) {
        couche.choisir(vue); const calcul = [], tout = [];
        for (let i = 0; i < 40; i++) {
          await new Promise((ok) => requestAnimationFrame(ok));
          const de = performance.now(); s.image(); calcul.push(performance.now() - de);
          c.getContext('2d').getImageData(0, 0, 1, 1); tout.push(performance.now() - de);
        }
        l.push([vue, milieu(calcul), milieu(tout)]);
      }
      return l;
    })()`);
    expect(await b.page(`document.querySelector('#spectacle canvas').width`)).toBe(852 * 3);
    const rangees = [...l].sort((x, y) => y[2] - x[2]);
    const noir = await b.page<number>('window.noir');
    writeFileSync(join(PHOTOS, 'view-cout.txt'), `rien, relu : ${noir.toFixed(1)} ms\n${rangees.map(([v, c, t]) => `${v} : calcul ${c.toFixed(1)} ms, peinte ${t.toFixed(1)} ms`).join('\n')}\n`); // prettier-ignore
    expect(l.length).toBe(12);
    expect(Math.max(...l.map((x) => x[1]))).toBeLessThan(8);
    for (const vue of ['vue-chef', 'vue-platines', rangees[0]?.[0] ?? '']) {
      await b.page(`${SHOW}.couche.choisir('${vue}')`);
      await photographier(b, `couche-${vue}`);
    }
  });

  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    it(`quatre mille gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`view-hasard-${nom}`, undefined, iphone);
      const avant = await morceau(b);
      const bilan = await auHasard(b, 'view', BASSE, 4000);
      expect(bilan.erreurs).toEqual([]);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
      expect([await b.hors(), await b.petites(), await morceau(b)]).toEqual([[], [], avant]);
      await photographier(b, `hasard-${nom}`);
    });
});
