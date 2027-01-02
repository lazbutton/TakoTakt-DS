// SOUND › EFFECTS (S424), devant le vrai moteur, à 844 × 390 : poser un effet, le régler, en changer, le déplacer, l'ôter,
// chaque geste mesuré au spectre de la piste et défait d'un ⌘Z ; un morceau à plugins s'ouvre, s'enregistre, et les garde
// à l'octet près. Les photos vont dans mac/build/etabli-photos/.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CHAINE as T } from '../../src/interface/textes/etabli-effects';
import { ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { appliquer, lireProjet, type Effet, type Operation, type Projet } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { laDemoReprise, passe, regle } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
const BASSE = 1;
const PLACE_DE_LA_BASSE = 2;
const PLACE_DU_KIT = 5;

/** La démo, sa basse réduite à une seule scie dans un passe-bas à 500 Hz, tenue tant qu'on la tient, sans fil ni effet. */
function morceau(...plus: Operation[]): Projet {
  const p = laDemoReprise();
  const basse = p.pistes[BASSE];
  if (basse === undefined) throw new Error('la démo a une basse');
  return [
    ...basse.son.fils.map((_, rang): Operation => ({ op: 'poser_fil', tranche: BASSE, rang, fil: null })),
    ...basse.effets.map((_, i): Operation => ({ op: 'poser_effet', tranche: BASSE, emplacement: i, effet: null })),
    regle(BASSE, 'osc1.onde', 0),
    regle(BASSE, 'filtre1.actif', 1),
    regle(BASSE, 'filtre1.type', 1),
    regle(BASSE, 'filtre1.coupure', 500),
    regle(BASSE, 'filtre1.env', 0),
    regle(BASSE, 'filtre1.reso', 0),
    regle(BASSE, 'filtre2.actif', 0),
    regle(BASSE, 'env_ampli.maintien', 100),
    // Une seule voix : deux oscillateurs désaccordés battent, et les aigus avec eux.
    regle(BASSE, 'osc1.unisson', 1),
    ...(['osc2', 'osc3', 'sub', 'bruit'] as const).map((x) => regle(BASSE, `melange.${x}`, 0)),
    ...plus,
  ].reduce((q, o) => appliquer(q, o).projet, p);
}

/** Les aigus de la note tenue (de 1,5 à 6 kHz), en décibels : la moyenne de quinze spectres du moteur, les dix d'avant
 * oubliés, qui portent encore ce qui précède. */
async function aigus(e: EtabliOuvert): Promise<number> {
  await e.page(passe(`${ETAT}.magasin`));
  await e.page('window.oublier()');
  return e.attendre<number>(
    'vingt-cinq spectres',
    `(() => {
      const l = window.recus.filter((m) => m.type === 'spectres').slice(10, 25);
      if (l.length < 15) return null;
      const s = l.map((m) => { const p = m.tranches[${BASSE}].points, a = (f) => Math.round((Math.log(f / 20) / Math.log(1000)) * p.length);
        const b = p.slice(a(1500), a(6000)); return b.reduce((x, y) => x + y, 0) / b.length; });
      return s.reduce((x, y) => x + y, 0) / s.length;
    })()`,
  );
}
const chaine = (e: EtabliOuvert): Promise<(string | null)[]> =>
  e.page(`${ETAT}.atelier.projet.pistes[${BASSE}].effets.map((x) => x?.sorte ?? null)`);
const tenir = async (e: EtabliOuvert): Promise<void> => {
  await e.page(`${ETAT}.atelier.regards.ajouter({ spectres: true })`);
  await e.page(`${ETAT}.atelier.jeu.jouer(${BASSE}, 45, 110)`);
};
/** Touche cet effet dans la feuille. */
async function prendre(e: EtabliOuvert, sorte: string): Promise<void> {
  const [x, y] = await e.attendre<[number, number]>(
    `« ${sorte} » dans la feuille`,
    `(() => { const r = document.querySelector('[data-pose-effet="${sorte}"]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`,
  );
  await e.doigt(x, y);
}
/** Tire le lampion de la place « de » jusqu'à la place « vers », d'un vrai doigt. */
async function tirer(e: EtabliOuvert, de: number, vers: number): Promise<void> {
  const b = await e.brique('lampions');
  const en = (place: number, choisi: number): number =>
    b.x + (b.l * (8 + 14 * place + (place === choisi ? 7 : place > choisi ? 14 : 0))) / 128;
  const y = b.y + b.h * 0.5;
  const [a, z] = [en(de, de), en(vers, de)];
  await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a, y }] });
  for (let i = 1; i <= 12; i++)
    await e.commande('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: a + ((z - a) * i) / 12, y }],
    });
  await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

describe('SOUND › EFFECTS', () => {
  it('poser, régler, changer, déplacer, ôter : chaque geste s’entend, et se défait d’un ⌘Z', async () => {
    const e = await ouvrirEtabli('effects', TAILLES.iphone, { projet: morceau() });
    await e.piste(PLACE_DE_LA_BASSE);
    await e.nom(ETAPES_DU_SON.effects);
    await tenir(e);
    const nu = await aigus(e);

    // Une place vide propose d'en mettre un ; la feuille tient, sans défiler, chaque effet sous un vrai doigt.
    expect(await e.ecrans()).toEqual(['lampions', 'effet']);
    await e.nom(T.ajouter);
    await photographier(e, 'effects-iphone-feuille');
    // Les vingt-six effets, et rien.
    expect(await e.page(`document.querySelectorAll('[data-pose-effet]').length`)).toBe(27);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await prendre(e, 'distorsion');
    expect(await chaine(e)).toEqual(['distorsion', ...Array<null>(7).fill(null)]);
    const sale = await aigus(e);
    expect(sale).toBeGreaterThan(nu + 8);

    // Son gain, tiré sur son dessin.
    const gain = { tranche: BASSE, rang: 0, id: 'distorsion.gain' } as const;
    const g0 = await e.valeur(gain);
    await e.glisser('effet', 1, 40);
    expect(await e.valeur(gain)).toBeGreaterThan(g0 + 10);
    const fort = await aigus(e);
    expect(fort).toBeGreaterThan(sale + 3);
    await e.annuler();
    expect(await e.valeur(gain)).toBe(g0);
    expect(Math.abs((await aigus(e)) - sale)).toBeLessThan(2);

    // Un filtre à la place d'après, à demi fermé : il coupe ce que la distorsion a mis. AMOUNT est sa coupure.
    await e.toucher('lampions', 0);
    await e.nom(T.ajouter);
    await prendre(e, 'fx_filtre');
    await e.glisser('lampions', 2, -15);
    const filtre = await aigus(e);
    expect(filtre).toBeLessThan(sale - 8);
    await photographier(e, 'effects-iphone');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // Tiré devant elle, il ne coupe plus rien de ce qu'elle ajoute.
    await tirer(e, 1, 0);
    expect((await chaine(e)).slice(0, 2)).toEqual(['fx_filtre', 'distorsion']);
    expect(await e.page(`${ETAT}.etabli.quelDe('lampions')`)).toBe(0);
    expect(await aigus(e)).toBeGreaterThan(filtre + 6);
    await e.annuler();
    expect((await chaine(e)).slice(0, 2)).toEqual(['distorsion', 'fx_filtre']);
    expect(Math.abs((await aigus(e)) - filtre)).toBeLessThan(2);

    // ON l'éteint, CHANGE en met un autre, REMOVE l'ôte ; la place choisie est la première.
    await e.nom(T.allumeDit('Distortion'));
    expect(await e.valeur({ tranche: BASSE, rang: 0, id: 'emplacement.actif' })).toBe(0);
    expect(await aigus(e)).toBeLessThan(filtre - 3);
    await e.annuler();
    await e.nom(T.changer);
    await prendre(e, 'bits');
    expect((await chaine(e)).slice(0, 2)).toEqual(['bits', 'fx_filtre']);
    await e.annuler();
    expect((await chaine(e)).slice(0, 2)).toEqual(['distorsion', 'fx_filtre']);
    await e.nom(T.retirerDit('Distortion'));
    expect((await chaine(e)).slice(0, 2)).toEqual([null, 'fx_filtre']);
    expect(await aigus(e)).toBeLessThan(filtre - 3);
    await e.annuler();
    expect(Math.abs((await aigus(e)) - filtre)).toBeLessThan(2);
  });

  it('un kit a la même étape ; un morceau à plugins s’ouvre, les montre éteints, et les enregistre tels quels', async () => {
    const plugin: Effet = {
      sorte: 'plugin',
      reglages: { 'plugin.melange': 60 },
      plugin: { id: '0123456789ABCDEF0123456789ABCDEF', nom: 'EchoBoy', editeur: 'Soundtoys', etat: 'QUJDRA==' },
    };
    const projet = morceau({ op: 'poser_effet', tranche: BASSE, emplacement: 1, effet: plugin });
    const e = await ouvrirEtabli('effects-plugin', TAILLES.iphone, { projet });
    await e.piste(PLACE_DE_LA_BASSE);
    await e.nom(ETAPES_DU_SON.effects);
    await e.toucher('lampions', 0);
    expect(await e.page(`document.querySelector('canvas[data-ecran=effet]').getAttribute('aria-label')`)).toBe(
      `EchoBoy, ${T.surLeMac}`,
    );
    await photographier(e, 'effects-iphone-plugin');
    // Ni CHANGE, ni REMOVE ; ses molettes et celles de la guirlande ne font rien.
    for (const nom of [T.changer, T.retirerDit('EchoBoy'), T.allumeDit('EchoBoy')])
      expect(await e.page(`window.bouton(${JSON.stringify(nom)}) === undefined`), nom).toBe(true);
    for (const id of ['effet', 'lampions'])
      for (const i of [1, 2, 3]) {
        await e.glisser(id, i, 6);
        await e.toucher(id, i, 2);
      }
    expect(await e.page(`${ETAT}.atelier.projet.pistes[${BASSE}].effets[1]`)).toEqual(plugin);
    expect(await e.page(`${ETAT}.atelier.aAnnuler`)).toBeNull();

    // Un effet posé à côté, le morceau enregistré : le fichier a les deux, le plugin intact.
    await e.page(`${ETAT}.etabli.regler('lampions', 0)`);
    await e.nom(T.ajouter);
    await prendre(e, 'chorus');
    expect(await e.page(`${ETAT}.atelier.enregistrer()`)).toBe(true);
    const lu = lireProjet(readFileSync(join(e.fichiers, 'Demo.atelier'), 'utf8'));
    expect(lu.pistes[BASSE]?.effets.slice(0, 2).map((x) => x?.sorte)).toEqual(['chorus', 'plugin']);
    expect(lu.pistes[BASSE]?.effets[1]).toEqual(plugin);

    await e.piste(PLACE_DU_KIT);
    await e.nom(ETAPES_DU_SON.effects);
    expect(await e.ecrans()).toEqual(['lampions', 'effet']);
    await photographier(e, 'effects-iphone-kit');
    expect(await e.debordements()).toEqual([]);
  });

  it('sur l’iPad et le Mac, la chaîne, l’effet et la feuille tiennent', async () => {
    for (const taille of ['ipad', 'mac'] as const) {
      const e = await ouvrirEtabli(`effects-${taille}`, TAILLES[taille]);
      await e.nom(ETAPES_DU_SON.effects);
      await photographier(e, `effects-${taille}`);
      expect(await e.debordements()).toEqual([]);
      await e.page(`${ETAT}.etabli.ouvrir('effets:lampions')`);
      await e.attendre('la feuille', `document.querySelector('[data-pose-effet]') !== null`);
      await photographier(e, `effects-${taille}-feuille`);
      expect(await e.debordements()).toEqual([]);
    }
  });
});
