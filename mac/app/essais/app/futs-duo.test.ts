// L'APC mini et le MiniLab 3 dans un kit (S330, planche batterie/DrumsDuo) : l'app entière, le vrai moteur et deux faux
// appareils. Un parcours court : chaque geste arrive au moteur, et rien ne reste tenu quand on débranche. Ligne par ligne,
// sans moteur : src/modele/manettes/compo/essais/kit.test.ts et essais/unitaires/futs-duo.test.ts.
import { afterEach, describe, expect, it } from 'vitest';

import { GESTES, reglage } from '../../src/gen/registre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { apc, minilab, type Envoi } from '../unitaires/duo';
import { avecShift, lampeADroite, lampeDeLaPlace, pad, place, tenant } from '../unitaires/duo-compo';
import { GRAND, morceauDesFuts, PORTABLE } from './futs';
import { ecrit, ouvrirCompoDuo } from './compo-duo';
import type { Arrive } from './faux-ports';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const [SNARE, HAT, CLAP] = [1, 2, 4] as const;
const bande = (v: number): Envoi => ['mini', [0xb0, 1, v]];
const ENERGIE = GESTES.find((g) => g.id === 'energie')?.n;
const roule = (pas: number) => (m: Arrive): boolean => m.type === 'fut_rouler' && m.fut === HAT && m.pas === pas; // prettier-ignore
const energie = (dose: number) => (m: Arrive): boolean =>
  m.type === 'live_dose' && m.geste === ENERGIE && m.dose === dose; // prettier-ignore
const verrou = (id: 'fut_huit.declin' | 'fut_huit.accord') => (m: Arrive): boolean =>
  m.type === 'verrou' && m.cible_id === reglage(id).code && m.cible_rang === SNARE; // prettier-ignore

describe('le duo dans un kit', () => {
  it('les pads, DRUM, un verrou, une note, un roulement, Energy ; débranchés, plus rien n’est tenu', async () => {
    const d = await ouvrirCompoDuo('futs-duo', PORTABLE, { projet: morceauDesFuts() });
    const n = 4;
    d.jouer(...place(n + 1));
    await d.jusqua('la batterie choisie', () => d.lampes().apc.has(lampeDeLaPlace(n + 1)));

    // Une frappe tenue : la molette la verrouille ; puis une touche, que le moteur donne alors à l'app, lui donne sa note.
    d.jouer(minilab.molette(5, 40));
    await d.geste([apc.pad(SNARE, 1)], 'la frappe posée', ecrit(BATTERIE));
    await d.jusqua('l’écran du MiniLab dit le fût', () => d.lampes().ecran.includes('Snare'));
    await d.geste([minilab.molette(5, 80)], 'le déclin verrouillé', verrou('fut_huit.declin'));
    await d.geste([minilab.touche(64, 90)], 'la note verrouillée', verrou('fut_huit.accord'));
    d.jouer(minilab.touche(64, 0), apc.lever(SNARE, 1));

    // DRUM : le bas est aux fûts, MUTE tenu coupe le Clap, et DRUM clignote.
    d.jouer(...tenant('DRUM'));
    await d.jusqua('DRUM clignote', () => d.lampes().apc.get(lampeADroite('DRUM'))?.[1] === 2);
    const coupe = reglage('fut_jeu.muet').code;
    await d.geste(tenant('MUTE', ...place(CLAP + 1)), 'le Clap coupé', (m) => m.type === 'reglage' && m.id === coupe && m.rang === CLAP); // prettier-ignore

    // La bande, puis un roulement tenu ; on débranche tout.
    d.jouer(...tenant('STOP ALL'));
    await d.entendre(BATTERIE, true);
    await d.geste([bande(127)], 'Energy en haut', energie(1));
    d.jouer(...tenant('NOTE'));
    await d.geste([apc.pad(HAT, 5)], 'le Charley roule à 1/24', roule(2));
    const depuis = d.faux.arrives().length;
    await d.brancher();
    await d.jusqua('tout rendu', () => {
      const l = d.faux.arrives().slice(depuis);
      return l.some(roule(0)) && l.some(energie(0));
    });
    await d.sansReproche();
  });

  it('en Live, Shift + DRUM ouvre les scènes par fût : l’écran et les pads les montrent, un pad en ôte un', async () => {
    const d = await ouvrirCompoDuo('futs-duo-live', PORTABLE, { projet: morceauDesFuts() });
    const zone = (nom: string): string => `document.querySelector('section[data-zone="${nom}"]') !== null`;
    d.jouer(...place(5));
    await d.jusqua('la batterie choisie', () => d.lampes().apc.has(lampeDeLaPlace(5)));
    await d.mode('live');
    d.jouer(...avecShift('DRUM'));
    await d.attendre('les scènes par fût', zone('scenes-futs'));
    // Le Clap de la deuxième scène : le moteur le reçoit, sa case à l'écran suit, son pad aussi.
    const casier = `document.querySelector('section[data-zone="scenes-futs"] [data-case="1-${CLAP}"]')`;
    const etat = `${casier}.ariaPressed ?? ${casier}.ariaChecked`;
    const avant = await d.app.page<string>(etat);
    const leClap = (m: Arrive): boolean =>
      m.type === 'reglage' && m.id === reglage('scene.fut5').code && m.rang === 1; // prettier-ignore
    await d.jusqua('les pads des scènes', () => d.lampes().apc.has(6 * 8 + CLAP) === (avant === 'true'));
    await d.geste(pad(1, CLAP), 'le Clap dans la scène 2', leClap);
    await d.attendre('la case', `(${etat}) !== ${s(avant)}`);
    await d.jusqua('le pad', () => d.lampes().apc.has(6 * 8 + CLAP) !== (avant === 'true'));
    // En bas, sans rien tenir, un fût se coupe.
    const muet = (m: Arrive): boolean =>
      m.type === 'reglage' && m.id === reglage('fut_jeu.muet').code && m.rang === HAT; // prettier-ignore
    await d.geste(place(HAT + 1), 'le Charley coupé', muet);
    await d.photo('live');
    d.jouer(...avecShift('DRUM'));
    await d.attendre('les pistes', zone('scenes'));
    await d.annulerTout(2);
    await d.sansReproche();
  });

  it('les pages Contrôleurs, devant un kit : photographiées', async () => {
    const d = await ouvrirCompoDuo('futs-duo-pages', PORTABLE, { projet: morceauDesFuts() });
    d.jouer(...place(5), ...pad(HAT, 1));
    await d.jusqua('le Charley au MiniLab', () => d.lampes().ecran.includes('Hat'));
    // Au panneau du fût, le cadre du MiniLab est autour des huit molettes, et celle qu'on tourne se montre tenue.
    d.jouer(minilab.molette(5, 40), minilab.molette(5, 90));
    await d.attendre(
      'le cadre des huit',
      `document.querySelector('[data-huit="5"]')?.closest('.huit.repere') !== null`,
    );
    await d.photo('ecran-1440');
    await d.aLaTaille(...GRAND);
    await d.photo('ecran-2560');
    await d.aLaTaille(...PORTABLE);
    await d.app.page(`document.querySelector('header [aria-label=${s(FENETRE.barre.manettes)}]').click()`);
    // Les kits d'usine sur les pads : une rangée par kit.
    d.jouer(...avecShift('NOTE'));
    await d.jusqua('les kits sur les pads', () => [...d.lampes().apc.keys()].filter((k) => k < 64).length === 64);
    for (const taille of [PORTABLE, GRAND]) {
      if (taille === GRAND) await d.aLaTaille(...GRAND);
      for (const [rang, page] of (['duo', 'apc', 'minilab'] as const).entries()) {
        await d.attendre('les onglets', `document.querySelector('[data-feuille="manettes"] [data-page]') !== null`);
        await d.app.page(`document.querySelectorAll('[role=radiogroup][aria-label=${s(MANETTES_PAGES.ongletsDit)}] [role=radio]')[${rang}].click()`); // prettier-ignore
        await d.attendre(
          page,
          `document.querySelector('[data-feuille="manettes"] [data-page]').dataset.page === ${s(page)}`,
        );
        await d.photo(`${page}-${taille[0]}`);
        const deborde = `(() => { const c = document.querySelector('[data-feuille="manettes"] [data-page]').getBoundingClientRect();
          return [...document.querySelectorAll('[data-feuille="manettes"] [data-page] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.bottom > c.bottom + 1 || r.right > c.right + 1); }).map((e) => e.textContent.trim().slice(0, 40)); })()`;
        expect(await d.app.page(deborde), `${page} à ${taille[0]}`).toEqual([]);
      }
    }
    await d.sansReproche();
  });
});
