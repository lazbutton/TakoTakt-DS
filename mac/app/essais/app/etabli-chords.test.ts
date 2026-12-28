// COMPOSE › CHORDS, CHORD, LENGTH, ARP (S431), devant le vrai moteur, à 844 × 390, avec de vrais doigts : la corde qu'on
// tire change l'accord, et la basse le joue, mesuré au spectre ; l'arc et la flûte règlent le même ; l'accord proposé se
// prend et s'annule. Les photos vont dans mac/build/etabli-photos/, à côté des planches ComposePartsIphone et Compose de
// mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { main } from '../../src/interface/etabli/ecrans/arc';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_ACCORDS as T } from '../../src/interface/textes/etabli-chords';
import { ETABLI_PARTS } from '../../src/interface/textes/etabli-parts';
import { appliquer, auMorceau, oreille, type Projet } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { BASSE, laDemoReprise, regle, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));
const ETAT = 'window.etabliOuvert';
const morceau = (e: EtabliOuvert): Promise<string> => e.page(`JSON.stringify(${ETAT}.atelier.projet)`);

/** La démo, où la Basse est un sinus qui joue la fondamentale à chaque pas : le spectre dit alors quel accord elle suit. */
const SINUS: Projet = [
  regle(BASSE, 'osc1.onde', 3),
  regle(BASSE, 'osc1.phase', 1),
  regle(BASSE, 'melange.osc2', 0),
  regle(BASSE, 'melange.osc3', 0),
  regle(BASSE, 'filtre1.actif', 0),
  regle(BASSE, 'env_ampli.attaque', 5),
  regle(BASSE, 'env_ampli.relache', 5),
  regle(BASSE, 'motif.longueur', 16),
  ...Array.from({ length: 16 }, (_, i) => regle(BASSE, 'pas.actif', 1, i)),
  ...Array.from({ length: 16 }, (_, i) => regle(BASSE, 'pas.degre', 0, i)),
].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
/** Les bandes du spectre font un sixième d'octave. */
const [BANDES, DE_HZ, A_HZ] = [64, 20, 20_000];
const bande = (note: number): number =>
  Math.floor((BANDES * Math.log((440 * 2 ** ((note - 69) / 12)) / DE_HZ)) / Math.log(A_HZ / DE_HZ));
/** Attend que la basse joue cette fondamentale pendant l'accord de ce rang. */
async function basseSur(e: EtabliOuvert, fondamentale: number, rang: number): Promise<void> {
  const voulues = [1, 2, 3, 4, 5].map((o) => bande(12 * o + 12 + fondamentale));
  await e.page('void (window.entendus = [])');
  await e.attendre(
    `la basse sur ${fondamentale} au rang ${rang}`,
    `window.entendus.some(({ accord, basse }) => { if (accord !== ${rang}) return false;
      const haut = Math.max(...basse); return haut > -60 && ${s(voulues)}.some((b) => Math.abs(basse.indexOf(haut) - b) <= 1); })`,
  );
}
interface Arc {
  x: number;
  y: number;
  l: number;
  accords: string[];
  choisi: number;
  mieux: string;
}
const arc = (e: EtabliOuvert): Promise<Arc> =>
  e.attendre<Arc>(
    "l'arc",
    `(() => { const d = document.querySelector('[data-accords]'); const c = d?.querySelector('canvas'); if (!c) return null;
      const r = c.getBoundingClientRect();
      return { x: r.left, y: r.top, l: r.width, accords: d.dataset.accords.split(' '), choisi: +d.dataset.choisi, mieux: d.dataset.mieux }; })()`,
  );
async function tirer(e: EtabliOuvert, x: number, y: number, dx: number): Promise<void> {
  const p = (d: number): { x: number; y: number }[] => [{ x: x + d, y }];
  await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(0) });
  for (let i = 1; i <= 8; i++)
    await e.commande('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p((dx * i) / 8) });
  await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const laLigne = (a: Arc, i: number): [number, number] => [
  a.x + ((16 + 32 * (i % 4)) * a.l) / 128,
  a.y + (52 * a.l) / 128,
];

describe('COMPOSE, les accords', () => {
  it('tirer la corde change l’accord, et la basse joue celui-là ; la flûte le suit', async () => {
    const e = await ouvrirEtabli('etabli-chords', TAILLES.iphone, { projet: SINUS });
    await e.section('compose');
    await e.nom(T.accords);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'chords-iphone');
    await e.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }])`);
    await e.page(`(() => { window.entendus = []; window.atelier.moteur.recevoir((lot) => { for (const m of lot)
      if (m.type === 'spectres') window.entendus.push({ accord: window.ici?.lecture === 1 ? window.ici.accord : null, basse: [...m.tranches[${BASSE}].points] }); }); })()`);
    // La boucle, toutes pistes : la grille d'abord, puis l'arc.
    const avant = await morceau(e);
    let a = await arc(e);
    await e.doigt(...laLigne(a, 1));
    a = await arc(e);
    expect(a.choisi).toBe(1);
    const fondamentale = (): Promise<number> => e.valeur(auMorceau('accord.fondamentale', 1));
    const depart = await fondamentale();
    // À fond, puis relâchée : la dominante, puis la tonique.
    await tirer(e, a.x + (main(0.5) * a.l) / 128, a.y + (30 * a.l) / 128, -a.l * 0.3);
    const tendue = await fondamentale();
    expect([tendue === depart, (await arc(e)).accords[1] === a.accords[1]]).toEqual([false, false]);
    await photographier(e, 'chords-iphone-tendu');
    await tirer(e, a.x + (main(0.5) * a.l) / 128, a.y + (30 * a.l) / 128, a.l * 0.4);
    expect(await fondamentale()).toBe(await e.valeur(auMorceau('morceau.tonique')));
    await e.annuler();
    expect(await fondamentale()).toBe(tendue);

    await e.page(`${ETAT}.atelier.lire()`);
    await basseSur(e, tendue, 1);
    // La flûte règle le même : ROOT d'un demi-ton, et la basse suit.
    await e.nom(T.accord);
    await e.glisser('flute', 1, tendue > 0 ? -1 : 1, 22);
    const autre = await fondamentale();
    expect(autre).toBe(tendue > 0 ? tendue - 1 : 1);
    await photographier(e, 'chords-iphone-flute');
    await basseSur(e, autre, 1);
    await e.annuler();
    await basseSur(e, tendue, 1);
    await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));
  });

  it('l’accord proposé se prend et s’annule ; LENGTH et ARP règlent le motif de la piste', async () => {
    // Une progression où l'oreille a quelque chose à dire à un rang au moins : on la cherche, sans moteur.
    const base = laDemoReprise();
    const essais = oreille
      .accordsDuTon(base)
      .flatMap((x) => [0, 1, 2, 3].map((rang) => appliquer(base, oreille.poserLAccord(rang, x)).projet));
    const ou = essais.flatMap((projet) =>
      [0, 1, 2, 3].flatMap((rang) => (oreille.accordQuiIraitMieux(projet, rang) === null ? [] : [{ projet, rang }])),
    )[0];
    if (ou === undefined) throw new Error('l’oreille ne propose rien, sur aucune');
    const e = await ouvrirEtabli('etabli-chords-propose', TAILLES.iphone, { projet: ou.projet });
    await e.section('compose');
    await e.nom(T.accords);
    const avant = await morceau(e);
    await e.doigt(...laLigne(await arc(e), ou.rang));
    let a = await arc(e);
    expect([a.choisi, a.mieux !== '']).toEqual([ou.rang, true]);
    await photographier(e, 'chords-iphone-propose');
    // Le cadre est à gauche de la corde, à la hauteur de la flèche : on le cherche de droite à gauche.
    const nom = a.mieux;
    for (let x = main(0) - 6; x > 4 && a.accords[ou.rang] !== nom; x -= 4) {
      await e.doigt(a.x + (x * a.l) / 128, a.y + (23 * a.l) / 128);
      a = await arc(e);
    }
    expect(a.accords[ou.rang]).toBe(nom);
    await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));

    await e.nom(T.longueur);
    const longueur = { tranche: 0, rang: 0, id: 'motif.longueur' } as const;
    const l = await e.valeur(longueur);
    await e.toucher('escargot', 0);
    expect(await e.valeur(longueur)).toBe(l + 16 > 64 ? 16 : l + 16);
    await photographier(e, 'chords-iphone-longueur');
    await e.annuler();
    expect(await e.valeur(longueur)).toBe(l);
    await e.piste(3);
    await e.nom(T.arpege);
    const octaves = { tranche: 2, rang: 0, id: 'motif.octaves' } as const;
    const o = await e.valeur(octaves);
    await e.glisser('grenouille', 1, o < 4 ? 1 : -1, 22);
    expect(await e.valeur(octaves)).toBe(o < 4 ? o + 1 : o - 1);
    await photographier(e, 'chords-iphone-arpege');
    await e.nom(ETABLI_PARTS.nom);
    expect(await e.debordements()).toEqual([]);
  });

  it.each(['ipad', 'mac'] as const)('la page entière, %s', async (nom) => {
    const e = await ouvrirEtabli(`etabli-chords-${nom}`, TAILLES[nom]);
    await e.section('compose');
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `chords-${nom}`);
    expect(await e.page(`document.querySelector('[aria-label=${s(ETABLI.dire.lire)}]') !== null`)).toBe(true);
  });
});
