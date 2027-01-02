// De la feuille des morceaux à la carte d'une DS, par le vrai écran, le vrai moteur et la vraie ROM (S652, S653) : ce que fait
// l'utilisateur, d'un bout à l'autre. melonDS ouvre sa fenêtre le temps d'un envoi : cet essai ne se lance que si on lui donne la
// ROM, celle qui attend un morceau (make -C pieuvre MESURE=6 ; elle parle au port 5019).
//
//   ATELIER_ROM=../../pieuvre/takotakt-pieuvre-mesure6.nds ATELIER_ESSAIS=app npx vitest run essais/app/bureau-ds-rom.test.ts
//
// Un paquet perdu sur cinq, dans les deux sens. Les photos : mac/build/bureau-photos/rom-…
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { allumer, carteNeuve, lus, regarder } from '../../outils/rom';
import { VERS_LA_DS as T } from '../../src/interface/textes/bureau-ds';
import { appliquer, ecrireProjet, importerProjet, type Operation, type Projet } from '../../src/modele';
import { relireParLeMoteur } from '../../src/principal/ds';
import { VECTEURS } from '../unitaires/fausse-ds';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD } from './parcours';

const ROM = process.env.ATELIER_ROM ?? '';
const MOTEUR = join(BUILD, '..', 'moteur', 'atelier-moteur');
const PHOTOS = join(BUILD, '..', 'bureau-photos');
const V = `${ICI}.versLaDs`;
afterEach(toutFermer);

const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  mkdirSync(PHOTOS, { recursive: true });
  copyFileSync(await b.photo(`rom-${nom}`), join(PHOTOS, `rom-${nom}.png`));
};
const plugin = { id: '00112233445566778899AABBCCDDEEFF', nom: 'Essai', editeur: '', etat: '' };

it.skipIf(ROM === '')('un morceau du Mac se range sur la DS, par son écran', { timeout: 240_000 }, async () => {
  // Un morceau repris de la DS, avec son sample ; et un du Mac : un second kit, une basse à plug-in, un fût changé.
  const lu = await relireParLeMoteur(MOTEUR, join(VECTEURS, 'samples.sds'));
  if (!lu.ok) throw new Error(lu.detail);
  const sds = readFileSync(join(VECTEURS, 'samples.sds'));
  const essai = new Uint8Array(readFileSync(join(VECTEURS, 'essai.son')));
  const repris = importerProjet(JSON.stringify(lu.projet), new Uint8Array(sds), { essai });
  const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
  let neuf = faire(repris, { op: 'ajouter_piste', sorte: 'batterie' }, { op: 'ajouter_piste', sorte: 'basse' });
  neuf = faire(neuf, { op: 'poser_effet', tranche: neuf.places.at(-1) ?? 0, emplacement: 0, effet: { sorte: 'plugin', reglages: {}, plugin } }); // prettier-ignore

  const icloud = join(BUILD, `rom-icloud-${process.pid}`);
  rmSync(icloud, { recursive: true, force: true });
  mkdirSync(join(icloud, 'TakoTakt'), { recursive: true });
  for (const [nom, p] of Object.entries({ Repris: repris, 'Night Bus': neuf }))
    writeFileSync(join(icloud, 'TakoTakt', `${nom}.atelier`), ecrireProjet({ ...p, nom }));
  const env = { ATELIER_DOSSIER: icloud, ATELIER_WIFI: '5019', ATELIER_PERTES: '20' };
  const b = await ouvrirLeBureau('ds-rom', TAILLES.portable, { env, lieu: 'compose', finesse: 2, carte: {} });
  await b.cliquer('le morceau');
  await b.attendre('lus', `${ICI}.chansons.liste.length >= 2 && ${ICI}.chansons.liste.every((l) => l.lu !== null)`);

  const la = join(BUILD, 'ds-rom');
  const deja = readFileSync(join(VECTEURS, 'demo.sds'));
  for (const [titre, fichier] of [
    ['Night Bus', 'night_bus'],
    ['Repris', 'repris'],
  ] as const) {
    await b.cliquer(`morceau ${titre}`);
    await b.cliquer(T.envoyer);
    await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
    // La carte de R4 qui sert aux autres essais est là ; la DS, pas encore.
    await photo(b, `${fichier}-attend`);
    const eteinte = allumer(ROM, carteNeuve(la, { [fichier]: deja }));
    await b.attendre('la DS', `${V}.destinations.some((d) => d.sorte === 'console')`, 60_000);
    const nom = await b.app.page<string>(`${V}.destinations.find((d) => d.sorte === 'console').nom`);
    await b.cliquer(`vers ${nom}`);
    await b.cliquer('SEND');
    // Ce que le moteur a trouvé de plus se dit d'abord ; un second SEND l'envoie.
    await b.attendre('parti, ou dit', `${V}.moment.quoi === 'part' || ${V}.deplus.length > 0`, 60_000);
    if ((await b.app.page<string[]>(`${V}.deplus`)).length > 0) {
      await photo(b, `${fichier}-deplus`);
      await b.cliquer('SEND');
    }
    await b.attendre('en vol', `${V}.part > 0.3 || ${V}.moment.quoi === 'fini'`, 60_000);
    await photo(b, `${fichier}-vole`);
    await b.attendre('arrivé', `${V}.moment.quoi === 'fini' || ${V}.moment.quoi === 'rate'`, 60_000);
    await photo(b, `${fichier}-arrive`);
    expect(await b.app.page(`${V}.moment`)).toEqual({ quoi: 'fini', fichier: `${fichier}_2`, vers: nom });
    const dit = await eteinte;
    console.log(
      `${titre} :`,
      dit
        .filter((l) => /^(Mesure|Memoire)/.test(l))
        .slice(-2)
        .join(' | '),
      lus(dit).join(' ; '),
    );
    // La DS le lit, à côté de celui qu'elle avait, qui n'a pas bougé ; et l'app le relit sur sa carte.
    expect(lus(dit)).toContain(`Carte : projet ${fichier}_2`);
    const copie = join(la, `${fichier}_2.sds`);
    const sons = regarder(la, (t) => {
      expect(readFileSync(join(t, 'projets', `${fichier}.sds`)).equals(deja)).toBe(true);
      expect(readdirSync(t)).not.toContain('arrive');
      copyFileSync(join(t, 'projets', `${fichier}_2.sds`), copie);
      return readdirSync(join(t, 'sons')).filter((f) => !f.startsWith('.'));
    });
    expect(sons.length).toBeGreaterThan(0);
    expect((await relireParLeMoteur(MOTEUR, copie)).ok).toBe(true);
    expect(await b.app.page(`${ICI}.chansons.presence(${ICI}.chansons.liste.find((l) => l.nom === ${JSON.stringify(titre)})).ds`)).toBe('la'); // prettier-ignore
    await b.cliquer(T.annuler);
  }
  expect(await b.plaintes()).toEqual([]);
});
