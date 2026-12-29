// DS, PHONE, MAC, et l'écran d'avant l'envoi (S653), dans l'app entière. iCloud Drive est un dossier de l'essai
// (ATELIER_DOSSIER) : jamais celui de l'utilisateur. Les photos : mac/build/bureau-photos/ds-…
import { copyFileSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, ecrireProjet, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise, s } from './parcours';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 220));
  await b.image();
  copyFileSync(await b.photo(`ds-${nom}`), join(PHOTOS, `ds-${nom}.png`));
};
afterEach(toutFermer);

const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const plugin = { id: '00112233445566778899AABBCCDDEEFF', nom: 'Essai', editeur: '', etat: '' };
const auTempo = (v: number, p = laDemoReprise()): Projet =>
  faire(p, { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: v });
/** Huit bras, dont une seconde mélodie qui a un effet et des glisses, un second kit, une basse à plugin ; un tempo entre deux. */
function huit(): Projet {
  let p = faire(auTempo(124.5), { op: 'ajouter_piste', sorte: 'melodie' }, { op: 'ajouter_piste', sorte: 'batterie' }, { op: 'ajouter_piste', sorte: 'basse' }); // prettier-ignore
  const [solo = 0, , basse = 0] = p.places.slice(5);
  p = faire(
    p,
    { op: 'regler', adresse: { tranche: solo, rang: 0, id: 'pas.actif' }, valeur: 1 },
    { op: 'regler', adresse: { tranche: solo, rang: 18, id: 'pas.actif' }, valeur: 1 },
    { op: 'regler', adresse: { tranche: solo, rang: 0, id: 'pas.glisse' }, valeur: 1 },
    { op: 'poser_effet', tranche: solo, emplacement: 0, effet: { sorte: 'echo', reglages: {} } },
    { op: 'poser_effet', tranche: basse, emplacement: 0, effet: { sorte: 'plugin', reglages: {}, plugin } },
    { op: 'nommer', cible: { quoi: 'piste', tranche: solo }, nom: 'Solo' },
  );
  return p;
}
const A = `${ICI}.atelier`;
const pistes = (b: BureauOuvert): Promise<string> => b.app.page(`JSON.stringify(${A}.projet)`);
const devient = (b: BureauOuvert): Promise<{ tranche: number; place: number | null; sort: string }[]> =>
  b.app.page(`${ICI}.versLaDs.devient.bras`);

async function ouvrir(nom: string, t: keyof typeof TAILLES, finesse = 1): Promise<BureauOuvert> {
  const racine = join(BUILD, `${nom}-icloud-${process.pid}`);
  rmSync(racine, { recursive: true, force: true });
  mkdirSync(join(racine, 'TakoTakt'), { recursive: true });
  const morceaux: Readonly<Record<string, Projet | string>> = {
    'Night Bus': huit(),
    Kelp: auTempo(140),
    Cassé: '{"rien":1}',
  };
  for (const [i, [titre, p]] of Object.entries(morceaux).entries()) {
    const chemin = join(racine, 'TakoTakt', `${titre}.atelier`);
    writeFileSync(chemin, typeof p === 'string' ? p : ecrireProjet(p));
    const quand = Date.now() / 1000 - (i + 1) * 86_400;
    utimesSync(chemin, quand, quand);
  }
  const b = await ouvrirLeBureau(nom, TAILLES[t], { env: { ATELIER_DOSSIER: racine }, finesse });
  await b.cliquer('le morceau');
  await b.attendre('lus', `${ICI}.chansons.liste.length === 4 && ${ICI}.chansons.liste.every((l) => l.lu !== null)`);
  return b;
}

describe('avant d’envoyer', () => {
  it('la feuille dit où en est chacun ; vers la DS, on choisit les cinq, et rien ne s’écrit au morceau', async () => {
    const b = await ouvrir('ds-choisir', 'portable');
    const presences = await b.app.page<Record<string, unknown>>(`Object.fromEntries(${ICI}.chansons.liste.map((l) => [l.nom, Object.values(${ICI}.chansons.presence(l)).join(' ')]))`); // prettier-ignore
    // Repris de la DS, elle a celui d'où il est parti ; celui qui a un plugin ne s'ouvre qu'avec une app plus neuve, ou s'ouvre sans.
    expect(presences).toMatchObject({ Kelp: 'autre la la', Cassé: 'non autre la' });
    const tout = await pistes(b);
    await b.cliquer('morceau Night Bus');
    await b.cliquer('SEND TO DS');
    await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
    expect(await b.app.page(`${ICI}.versLaDs.nom`)).toBe('Night Bus');
    expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
    const noms = (await b.cibles()).map((q) => q.nom);
    const melodies = noms.filter((n) => /^place 3 bras/.test(n));
    expect(melodies).toHaveLength(2);
    for (const n of melodies) {
      await b.cliquer(n);
      const la = (await devient(b)).filter((x) => x.place === 3);
      expect(la.map((x) => x.tranche)).toEqual([Number(n.split(' ').at(-1))]);
    }
    expect((await devient(b)).find((x) => x.place === 3)?.sort).toBe('sans_effets');
    await b.cliquer('place 1 personne');
    expect((await devient(b)).filter((x) => x.place === 1)).toEqual([]);
    const futs = await b.app.page<number[]>(`${ICI}.versLaDs.choix[4].futs`);
    await b.cliquer('fût 1');
    expect((await b.app.page<number[]>(`${ICI}.versLaDs.choix[4].futs`))[1]).not.toBe(futs[1]);
    // BACK ramène où l'on était ; le morceau ouvert, lui, n'a pas bougé.
    await b.cliquer('BACK');
    expect(await b.app.page(`[${ICI}.bureau.feuille, ${ICI}.chansons.ici.nom]`)).toEqual(['songs', 'Night Bus']);
    expect(await pistes(b)).toBe(tout);
    // Par son anneau, sur sa ligne ; Échap ramène aussi.
    await b.cliquer('Kelp vers la DS');
    await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
    expect(await b.app.page(`${ICI}.versLaDs.nom`)).toBe('Kelp');
    await b.frapper('Escape');
    await b.image();
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe('songs');
    // Celui qui ne s'ouvre pas ne part pas.
    await b.cliquer('morceau Cassé');
    expect((await b.cibles()).some((q) => q.nom === 'SEND TO DS' || q.nom === 'Cassé vers la DS')).toBe(false);
    expect(await b.plaintes()).toEqual([]);
  });

  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[t].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(`ds-photos-${t}`, t, 2);
      await b.cliquer('morceau Night Bus');
      await photo(b, `${t}-morceaux`);
      await b.cliquer('SEND TO DS');
      await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
      const solo = (await b.cibles()).map((q) => q.nom).filter((n) => /^place 3 bras/.test(n)).at(-1); // prettier-ignore
      await b.cliquer(solo ?? '');
      await photo(b, `${t}-avant`);
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      const cout = await b.app.page<number>(`(() => { const e = ${ICI}.ecran; let t = 0;
        for (let i = 0; i < 100; i++) { ${ICI}.versLaDs.changerLeFut(i % 3); const de = performance.now(); e.image(); t += performance.now() - de; }
        return +(t / 100).toFixed(2); })()`);
      writeFileSync(join(BUILD, '..', `bureau-ds-image-${t}.txt`), `en changeant un fût : ${s(cout)} ms\n`);
      expect(cout).toBeLessThan(16);
      expect(await b.plaintes()).toEqual([]);
    });
});
