// MIX (S440), devant le vrai moteur, à 844 × 390, avec de vrais doigts : une bougie soufflée coupe sa piste, à la sortie ;
// sa flamme dit son niveau ; une piste tenue sur la bande s'écoute seule, puis plus ; ALL tire tous les volumes d'un
// geste ; ECHO règle le retour ; huit pistes sur deux pages. Les photos vont dans mac/build/etabli-photos/, à côté des
// planches Mix… de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CHAINE } from '../../src/interface/textes/etabli-effects';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_MIX as T } from '../../src/interface/textes/etabli-mix';
import { huitPistes } from '../unitaires/compo-raccords-morceau';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  ECHO,
  GENERAL,
  laDemoReprise,
  MELODIE,
  MUETTE,
  projetFait,
  regle,
  REVERBE,
  SONNE,
} from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
/** Plus d'un tour du motif. */
const RELEVES = 60;
async function crete(e: EtabliOuvert, tranche: number, combien = RELEVES): Promise<number> {
  await e.page('window.oublier()');
  return e.attendre<number>(
    `${combien} relevés du moteur`,
    `window.releves.length >= ${combien} && window.haut(${tranche}, ${combien})`,
  );
}
const seTait = (e: EtabliOuvert, tranche: number): Promise<unknown> =>
  e.attendre(`la tranche ${tranche} se tait`, `window.haut(${tranche}, 10) < ${MUETTE}`);
const sonne = (e: EtabliOuvert, tranche: number): Promise<unknown> =>
  e.attendre(`la tranche ${tranche} s'entend`, `window.haut(${tranche}, 10) > ${SONNE}`);
/** Le milieu du rond de cette place, sur la bande. */
const rond = (e: EtabliOuvert, place: number): Promise<[number, number]> =>
  e.page(`(() => { const r = document.querySelector('.jeu [data-cible="${place}"]').getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const sansPassage = (e: EtabliOuvert): Promise<unknown> =>
  e.attendre(
    'plus rien ne passe',
    `(() => { const p = ${ETAT}.briques.passage; return p === null || performance.now() / 1000 > p.debut + p.duree + 0.2; })()`,
  );

describe('MIX, devant le vrai moteur', () => {
  it('une bougie soufflée coupe sa piste à la sortie ; tenue sur la bande, une piste est seule ; ALL et ECHO règlent', async () => {
    const e = await ouvrirEtabli('mix', TAILLES.iphone);
    await e.section('mix');
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'mix-iphone');
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');

    // La flamme : le niveau que lit le dessin suit celui de la piste.
    await e.attendre('la flamme de la Basse', `${ETAT}.battement.direct.niveaux[${BASSE}] > 0.2`);
    expect(await crete(e, BASSE)).toBeGreaterThan(SONNE);
    const muet = { tranche: BASSE, rang: 0, id: 'tranche.muet' } as const;
    await e.toucher('bougies', 1);
    expect(await e.valeur(muet)).toBe(1);
    await seTait(e, BASSE);
    await e.attendre('la flamme éteinte', `${ETAT}.battement.direct.niveaux[${BASSE}] === 0`);
    await sonne(e, ACCORDS);
    await photographier(e, 'mix-iphone-chut');
    await sansPassage(e);
    await photographier(e, 'mix-iphone-soufflee');
    await e.annuler();
    expect(await e.valeur(muet)).toBe(0);
    await sonne(e, BASSE);

    // Tenue sur la bande, la Basse est seule ; levé, tout revient, et rien n'est à annuler.
    const annulable = `${ETAT}.atelier.aAnnuler`;
    expect(await e.page(annulable)).toBeNull();
    const [x, y] = await rond(e, 1);
    await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await seTait(e, ACCORDS);
    await sonne(e, BASSE);
    await photographier(e, 'mix-iphone-seule');
    await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sonne(e, ACCORDS);
    expect(await e.page(annulable)).toBeNull();
    expect(await e.valeur(muet)).toBe(0);

    // SPACE : le pano de la piste choisie. ALL : tous les volumes d'un geste, une seule annulation.
    await e.glisser('phare', 0, 20);
    expect(await e.valeur({ tranche: ACCORDS, rang: 0, id: 'tranche.pano' })).not.toBe(0);
    await e.nom(T.toutes);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'plafond']);
    const volumes = (): Promise<number[]> =>
      e.page(
        `${ETAT}.atelier.places.map((tranche) => ${ETAT}.atelier.valeur({ tranche, rang: 0, id: 'tranche.volume' }))`,
      );
    const avant = await volumes();
    const fort = await crete(e, GENERAL);
    await e.glisser('bras-mixage', 3, -48);
    const apres = await volumes();
    apres.forEach((v, i) => expect(v - (avant[i] ?? NaN)).toBeCloseTo(-12, 1));
    expect(await crete(e, GENERAL)).toBeLessThan(fort - 6);
    await e.annuler();
    expect(await volumes()).toEqual(avant);
    await sansPassage(e);
    await photographier(e, 'mix-iphone-toutes');

    // ECHO prend la place de MASTER. Le morceau repris de la DS n'a pas toujours son effet : l'app propose de le poser.
    await e.nom(T.retours.echo);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'echo-retour']);
    if (await e.page(`window.bouton(${JSON.stringify(T.poserDit.echo)}) !== undefined`)) {
      await photographier(e, 'mix-iphone-poser');
      await e.nom(T.poserDit.echo);
    }
    const retour = { tranche: 5, rang: 0, id: 'echo.retour' } as const;
    const lu = await e.valeur(retour);
    await e.glisser('echo-retour', 1, 10);
    expect(await e.valeur(retour)).toBeGreaterThan(lu);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'mix-iphone-echo');

    // Le plan mène à REVERB en un toucher.
    await e.nom(ETABLI.dire.plan);
    await e.nom(`MIX, ${T.retours.reverbe}`);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'reverbe-retour']);
  }, 240_000);

  it('CHAIN ouvre la chaîne du général et des retours : poser, régler, ôter s’entend à la sortie et s’annule', async () => {
    const e = await ouvrirEtabli('mix-chaine', TAILLES.iphone);
    await e.section('mix');
    await e.nom(T.general);
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    const effets = (): Promise<(string | null)[]> =>
      e.page(`${ETAT}.atelier.projet.general.effets.map((x) => x?.sorte ?? null)`);
    const avant = await effets();
    expect(avant.every((x) => x === null)).toBe(true);
    const nu = await crete(e, GENERAL);

    await e.nom(T.chaineDit.general);
    expect(await e.ecrans()).toEqual(['lampions.general', 'effet.sortie']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'mix-iphone-chaine-vide');
    // Un filtre, presque fermé d'AMOUNT : la sortie baisse. La feuille se referme sur la chaîne, pas sur MASTER.
    await e.nom(CHAINE.ajouter);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    const [x, y] = await e.attendre<[number, number]>(
      'le filtre, dans la feuille',
      `(() => { const r = document.querySelector('[data-pose-effet=fx_filtre]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`,
    );
    await e.doigt(x, y);
    expect(await e.ecrans()).toEqual(['lampions.general', 'effet.sortie']);
    expect((await effets())[0]).toBe('fx_filtre');
    await e.glisser('lampions.general', 2, -50);
    await e.glisser('lampions.general', 2, -50);
    expect(await crete(e, GENERAL)).toBeLessThan(nu - 12);
    await photographier(e, 'mix-iphone-chaine');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await e.nom(CHAINE.retirerDit('Filter'));
    expect(await effets()).toEqual(avant);
    expect(await crete(e, GENERAL)).toBeGreaterThan(nu - 6);
    await e.annuler();
    expect((await effets())[0]).toBe('fx_filtre');
    for (let i = 0; i < 3; i++) await e.annuler();
    expect(await effets()).toEqual(avant);

    // BACK revient à MASTER ; ECHO a la sienne, où son écho est à la première place, et les deux se suivent.
    await e.nom(T.retour);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'plafond']);
    await e.nom(T.retours.echo);
    if (await e.page(`window.bouton(${JSON.stringify(T.poserDit.echo)}) !== undefined`)) await e.nom(T.poserDit.echo);
    await photographier(e, 'mix-iphone-echo');
    await e.nom(T.chaineDit.echo);
    expect(await e.page(`document.querySelector('[data-effet]').dataset.effet`)).toBe('echo');
    await photographier(e, 'mix-iphone-chaine-echo');
    // Les bougies ramènent leur rangée sans refermer la chaîne ; quitter MIX la referme.
    await e.nom(T.espace);
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    await e.section('live');
    await e.section('mix');
    await e.nom(T.toutes);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'echo-retour']);
  }, 240_000);

  // Le retour écouté seul tait le son direct : ce qui sort du général n'est plus que lui, sa chaîne comprise.
  it.each([
    ['echo', ECHO, 'tranche.envoi_echo'],
    ['reverbe', REVERBE, 'tranche.envoi_reverbe'],
  ] as const)(
    'la chaîne du retour « %s » s’entend à la sortie, et s’annule',
    async (retour, tranche, envoi) => {
      const e = await ouvrirEtabli(`mix-chaine-${retour}`, TAILLES.iphone, {
        projet: projetFait(laDemoReprise(), [
          // Les accords seuls : un filtre fermé laisse passer le fond d'une basse ou d'un kick, pas eux.
          ...[ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE].map((t) => regle(t, envoi, t === ACCORDS ? 100 : 0)),
          regle(tranche, 'tranche.solo', 1),
        ]),
      });
      await e.section('mix');
      await e.nom(T.retours[retour]);
      // La démo reprise de la DS a son écho, pas de réverbe : l'app propose de la poser.
      if (await e.page(`window.bouton(${JSON.stringify(T.poserDit[retour])}) !== undefined`))
        await e.nom(T.poserDit[retour]);
      await e.nom(ETABLI.dire.lire);
      await e.attendre('la lecture', 'window.ici?.lecture === 1');
      await sonne(e, GENERAL);
      /**
       * La sortie une fois le geste passé : les vingt premiers relevés portent encore ce qui le précède, et sa queue. Puis le tour
       * entier des accords, quatre mesures : de l'une à l'autre, la crête de la réverbe change de près de 4 dB.
       */
      const etablie = async (): Promise<number> => {
        await e.page('window.oublier()');
        await e.attendre('le geste passé', 'window.releves.length >= 20');
        await e.page('window.oublier()');
        return e.attendre<number>(
          'le tour des accords',
          `window.releves.reduce((n, r) => n + (r.de === null ? 0 : Math.max(0, r.pas - r.de)), 0) >= 64
            && window.haut(${GENERAL}, window.releves.length)`,
        );
      };
      const nu = await etablie();
      // Un filtre à la deuxième place, après l'écho ou la réverbe, puis presque fermé.
      await e.nom(T.chaineDit[retour]);
      const guirlande = `lampions.${retour}`;
      await e.toucher(guirlande, 0);
      await e.nom(CHAINE.ajouter);
      await e.doigt(
        ...(await e.attendre<[number, number]>(
          'le filtre, dans la feuille',
          `(() => { const r = document.querySelector('[data-pose-effet=fx_filtre]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`,
        )),
      );
      const effets = (): Promise<(string | null)[]> =>
        e.page(`${ETAT}.atelier.projet.retours[${tranche - ECHO}].effets.map((x) => x?.sorte ?? null).slice(0, 2)`);
      expect(await effets()).toEqual([retour, 'fx_filtre']);
      await e.glisser(guirlande, 2, -50);
      await e.glisser(guirlande, 2, -50);
      const filtre = await etablie();
      await e.nom(CHAINE.retirerDit('Filter'));
      const ote = await etablie();
      await e.annuler();
      expect(await effets()).toEqual([retour, 'fx_filtre']);
      const rendu = await etablie();
      expect(filtre).toBeLessThan(nu - 30);
      expect(Math.abs(ote - nu)).toBeLessThan(2);
      expect(rendu).toBeLessThan(nu - 30);
    },
    120_000,
  );

  it('huit pistes tiennent sur deux pages', async () => {
    const e = await ouvrirEtabli('mix-huit', TAILLES.iphone, { projet: huitPistes() });
    await e.section('mix');
    await e.nom(T.pistes[1]);
    const huitieme = await e.page<number>(`${ETAT}.atelier.places[7]`);
    await e.glisser('bougies', 3, -20);
    expect(await e.valeur({ tranche: huitieme, rang: 0, id: 'tranche.volume' })).toBeLessThan(0);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'mix-iphone-huit');
  }, 120_000);

  it.each(['ipad', 'mac'] as const)(
    '%s : les quatre places, sans rien qui défile',
    async (taille) => {
      const e = await ouvrirEtabli(`mix-${taille}`, TAILLES[taille]);
      await e.section('mix');
      expect(await e.ecrans()).toEqual(['bougies', 'phare', 'bras-mixage', 'plafond']);
      expect(await e.debordements()).toEqual([]);
      await photographier(e, `mix-${taille}`);
      await e.nom(T.chaineDit.general);
      expect(await e.ecrans()).toEqual(['bougies', 'phare', 'lampions.general', 'effet.sortie']);
      expect(await e.debordements()).toEqual([]);
      await photographier(e, `mix-${taille}-chaine`);
    },
    120_000,
  );
});
