// DS, PHONE, MAC, et l'écran d'avant l'envoi (S653), dans l'app entière. iCloud Drive est un dossier de l'essai
// (ATELIER_DOSSIER) : jamais celui de l'utilisateur. Les photos : mac/build/bureau-photos/ds-…
import { copyFileSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { VERS_LA_DS as T } from '../../src/interface/textes/bureau-ds';
import { appliquer, auMorceau, detacher, ecrireProjet, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise, s } from './parcours';
import { MESURER } from './vitesse';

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

/** Un faux envoi, dans la page (le frère de FauxVersDs) : une carte et une console ; l'essai mène chaque réponse. */
const FAUX = `(() => {
  const suites = new Set();
  const f = { demandes: [], envois: [], cherche: [], reponse: { pistes: [], sons: [], poids: 0, baisse: 0 }, refus: null, attend: null,
    etat: { ecoute: 'oui', envoi: null, destinations: [{ id: 'c1', sorte: 'carte', nom: 'NDS' }, { id: 'd1', sorte: 'console', nom: 'Tako' }] },
    changer(e) { f.etat = { ...f.etat, ...e }; for (const s of suites) s(f.etat); },
    finir(fin) { f.changer({ envoi: null }); f.attend(fin); } };
  window.fauxDs = f;
  ${ICI}.versLaDs.brancher({
    chercher: (oui) => { f.cherche.push(oui); return Promise.resolve(f.etat); },
    suivre: (s) => { suites.add(s); return () => suites.delete(s); },
    preparer: (d) => { f.demandes.push(d); return Promise.resolve(f.lent).then(() => (f.refus ? { ok: false, raison: f.refus, detail: '' } : { ok: true, pret: 'p' + f.demandes.length, reponse: f.reponse, octets: 1 })); },
    envoyer: (pret, vers) => { f.envois.push([pret, vers]); f.changer({ envoi: { vers: f.etat.destinations.find((d) => d.id === vers), part: 0 } }); return new Promise((ok) => (f.attend = ok)); },
    arreter: () => f.finir({ ok: false, raison: 'arret', detail: '' }),
  });
  return 0;
})()`;
const V = `${ICI}.versLaDs`;
/** La souris reste sur cette cible : son cadre se voit. */
const photoDessus = async (b: BureauOuvert, cible: string, nom: string): Promise<void> => {
  const q = await b.ou(cible);
  await b.souris('mouseMoved', q.mx, q.my, { button: 'none' });
  await b.image();
  copyFileSync(await b.photo(`ds-${nom}`), join(PHOTOS, `ds-${nom}.png`));
};
const nomsDe = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);

/** Le bouton qui mène à cet écran : SEND TO DS, ou ON THE DS tant que l'app ne sait pas envoyer. */
const versElle = async (b: BureauOuvert): Promise<string> =>
  (await nomsDe(b)).find((n) => n === T.envoyer || n === T.voir) ?? 'aucun';

/** Deux scènes, et la seconde a ses accords à elle. */
function apart(): Projet {
  const p = auTempo(120);
  const o = detacher(p, 1);
  if (o === null) throw new Error('rien à détacher');
  return faire(p, o);
}

async function ouvrir(
  nom: string,
  t: keyof typeof TAILLES,
  finesse = 1,
  plus: Readonly<Record<string, Projet>> = {},
): Promise<BureauOuvert> {
  // prettier-ignore
  const racine = join(BUILD, `${nom}-icloud-${process.pid}`);
  rmSync(racine, { recursive: true, force: true });
  mkdirSync(join(racine, 'TakoTakt'), { recursive: true });
  const morceaux: Readonly<Record<string, Projet | string>> = {
    'Night Bus': huit(),
    Kelp: auTempo(140),
    Cassé: '{"rien":1}',
    ...plus,
  };
  for (const [i, [titre, p]] of Object.entries(morceaux).entries()) {
    const chemin = join(racine, 'TakoTakt', `${titre}.atelier`);
    writeFileSync(chemin, typeof p === 'string' ? p : ecrireProjet(p));
    const quand = Date.now() / 1000 - (i + 1) * 86_400;
    utimesSync(chemin, quand, quand);
  }
  const b = await ouvrirLeBureau(nom, TAILLES[t], { lieu: 'compose', env: { ATELIER_DOSSIER: racine }, finesse }); // prettier-ignore
  await b.cliquer('le morceau');
  await b.attendre(
    'lus',
    `${ICI}.chansons.liste.length === ${Object.keys(morceaux).length + 1} && ${ICI}.chansons.liste.every((l) => l.lu !== null)`,
  );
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
    await b.cliquer(await versElle(b));
    await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
    // L'app ne sait pas envoyer : on voit ce qu'il deviendrait, et rien d'autre.
    if (!(await b.app.page<boolean>(`${V}.peut`))) expect(await nomsDe(b)).not.toContain('SEND');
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
    expect((await b.cibles()).some((q) => [T.envoyer, T.voir, 'Cassé vers la DS'].includes(q.nom))).toBe(false);
    expect(await b.plaintes()).toEqual([]);
  });

  it('SEND : ce que le moteur trouve de plus se dit d’abord ; puis il part, une fois, et la colonne DS le sait', async () => {
    const b = await ouvrir('ds-envoi', 'petite', 2);
    await b.app.page(FAUX);
    const presence = (nom: string): Promise<string> =>
      b.app.page(`${ICI}.chansons.presence(${ICI}.chansons.liste.find((l) => l.nom === ${JSON.stringify(nom)})).ds`);
    await b.cliquer('morceau Night Bus');
    await b.cliquer('SEND TO DS');
    await b.attendre('où', `${V}.destinations.length === 2`);
    // Deux endroits : rien ne part avant d'avoir choisi.
    expect(await nomsDe(b)).not.toContain('SEND');
    await b.cliquer('vers Tako');
    await photoDessus(b, 'SEND', 'survol-send');
    await photoDessus(b, 'BACK', 'survol-back');
    await b.app.page(`(window.fauxDs.reponse = { ...window.fauxDs.reponse, baisse: 3 }, 0)`);
    await b.cliquer('SEND');
    await b.attendre('dit', `${V}.deplus.length === 1`);
    expect(await b.app.page('window.fauxDs.envois')).toEqual([]);
    await photo(b, 'envoi-deplus');
    // Un bras changé : ce qui était écrit ne vaut plus, il se refait.
    await b.cliquer('fût 1');
    expect(await b.app.page(`${V}.deplus`)).toEqual([]);
    await b.app.page(`(window.fauxDs.reponse = { ...window.fauxDs.reponse, baisse: 0 }, 0)`);
    await b.cliquer('SEND');
    await b.attendre('parti', 'window.fauxDs.envois.length === 1');
    expect(await b.app.page('window.fauxDs.envois')).toEqual([['p2', 'd1']]);
    // Un second SEND ne passe pas.
    await b.app.page(`${V}.envoyer().then(() => 0)`);
    expect(await b.app.page('window.fauxDs.envois.length')).toBe(1);
    await b.app.page(`(window.fauxDs.changer({ envoi: { ...window.fauxDs.etat.envoi, part: 0.4 } }), 0)`);
    await photo(b, 'envoi-vole');
    // On s'en va : il continue, et la recherche avec lui.
    await b.cliquer('BACK');
    await b.image();
    expect(await b.app.page('window.fauxDs.cherche')).toEqual([true]);
    expect(await presence('Night Bus')).toBe('autre');
    await b.app.page(`(window.fauxDs.finir({ ok: true, fichier: 'night_bus_2' }), 0)`);
    await b.attendre('su', `${V}.moment.quoi === 'fini'`);
    await b.image();
    expect(await presence('Night Bus')).toBe('la');
    expect(await presence('Kelp')).toBe('autre');
    expect((await b.app.page<boolean[]>('window.fauxDs.cherche')).at(-1)).toBe(false);
    // C'est à l'app, pas au dossier.
    const garde = await b.app.page<string>(`localStorage.getItem('bureau.envoyes-ds')`);
    expect(garde).toContain('night_bus_2');

    // Renommé, celui qui est au dossier comme celui qui est ouvert : ce qu'on sait de lui le suit.
    const nommer = async (nom: string, neuf: string): Promise<void> => {
      await b.cliquer(`morceau ${nom}`);
      await b.cliquer('RENAME');
      await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: neuf } });
      await b.frapper('Enter');
      await b.attendre('renommé', `${ICI}.chansons.liste.some((l) => l.nom === ${JSON.stringify(neuf)} && l.lu !== null) && !${ICI}.chansons.enRoute`); // prettier-ignore
      await b.image();
    };
    await nommer('Night Bus', 'Harbour');
    expect(await presence('Harbour')).toBe('la');
    await b.cliquer('OPEN');
    await b.attendre('ouvert', `${ICI}.atelier.titre === 'Harbour'`);
    if ((await b.app.page(`${ICI}.bureau.feuille`)) !== 'songs') await b.cliquer('le morceau');
    await nommer('Harbour', 'Pier');
    expect(await presence('Pier')).toBe('la');

    // Ce qui rate se dit : trop lourd, arrêté.
    await b.cliquer('Kelp vers la DS');
    await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
    await b.app.page(`(window.fauxDs.refus = 'lourd', 0)`);
    await b.cliquer('SEND');
    await b.attendre('lourd', `${V}.lourd`);
    await b.image();
    expect(await nomsDe(b)).not.toContain('SEND');
    await photo(b, 'envoi-lourd');
    await b.app.page(`(window.fauxDs.refus = null, 0)`);
    await b.cliquer('place 1 personne');
    await b.cliquer('SEND');
    await b.attendre('parti', 'window.fauxDs.envois.length === 2');
    await b.image();
    await b.cliquer('STOP');
    await b.attendre('arrêté', `${V}.moment.raison === 'arret'`);
    expect(await presence('Kelp')).toBe('autre');
    // De nouveau, jusqu'au bout, sans quitter la feuille.
    await b.cliquer('SEND');
    await b.attendre('parti', 'window.fauxDs.envois.length === 3');
    await b.app.page(`(window.fauxDs.finir({ ok: true, fichier: 'kelp' }), 0)`);
    await b.attendre('arrivé', `${V}.moment.quoi === 'fini'`);
    await photo(b, 'envoi-arrive');
    expect(await presence('Kelp')).toBe('la');
    // Le moteur met du temps : l'attente se voit, STOP rend la main, et rien n'en part.
    await b.app.page(`(window.fauxDs.lent = new Promise((ok) => (window.fauxDs.prete = ok)), 0)`);
    await b.cliquer('place 2 personne');
    await b.cliquer('SEND');
    await b.attendre('l’attente', `${V}.attente >= 2`);
    await photo(b, 'envoi-prepare');
    await b.cliquer('STOP');
    await b.app.page(`(window.fauxDs.prete(), 0)`);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(await b.app.page(`[${V}.moment.raison, window.fauxDs.envois.length]`)).toEqual(['arret', 3]);
    // Elle s'en va : plus personne, plus de SEND.
    await b.app.page(`(window.fauxDs.changer({ destinations: [] }), 0)`);
    await photo(b, 'envoi-personne');
    expect(await nomsDe(b)).not.toContain('SEND');
    expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
  });

  it('des scènes ont leurs accords : une DS d’avant se dit avant que rien ne parte ; une carte prévient', async () => {
    for (const t of ['petite', 'portable', 'grande'] as const) {
      const b = await ouvrir(`ds-accords-${t}`, t, 2, { Tide: apart() });
      await b.app.page(FAUX);
      const la = (...l: readonly object[]): Promise<number> =>
        b.app.page(`(window.fauxDs.changer({ destinations: ${JSON.stringify(l)} }), 0)`);
      await la({ id: 'd1', sorte: 'console', nom: 'Tako', lit: 10 });
      await b.cliquer('morceau Tide');
      await b.cliquer('SEND TO DS');
      await b.attendre('la console', `${V}.tropVieille === 'oui'`);
      await photo(b, `${t}-trop-vieille`);
      expect(await nomsDe(b)).not.toContain('SEND');
      await b.app.page(`${V}.envoyer().then(() => 0)`);
      expect(await b.app.page('[window.fauxDs.demandes.length, window.fauxDs.envois.length]')).toEqual([0, 0]);
      await la({ id: 'c1', sorte: 'carte', nom: 'NDS' });
      await b.attendre('la carte', `${V}.tropVieille === 'peut-être'`);
      await photo(b, `${t}-sur-une-carte`);
      expect(await nomsDe(b)).toContain('SEND');
      await la({ id: 'd2', sorte: 'console', nom: 'Tako', lit: 11 });
      await b.attendre('à jour', `${V}.tropVieille === 'non'`);
      expect(await nomsDe(b)).toContain('SEND');
      expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
      await toutFermer();
    }
  });

  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[t].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(`ds-photos-${t}`, t, 2);
      await b.cliquer('morceau Night Bus');
      await photo(b, `${t}-morceaux`);
      await b.cliquer(await versElle(b));
      await b.attendre('l’écran', `${ICI}.bureau.feuille === 'ds'`);
      const solo = (await b.cibles()).map((q) => q.nom).filter((n) => /^place 3 bras/.test(n)).at(-1); // prettier-ignore
      await b.cliquer(solo ?? '');
      await photo(b, `${t}-avant`);
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      const cout = await b.app.page<number>(`${MESURER}(${ICI}.ecran)((i) => ${ICI}.versLaDs.changerLeFut(i % 3))`);
      writeFileSync(join(BUILD, '..', `bureau-ds-image-${t}.txt`), `en changeant un fût : ${s(cout)} ms\n`);
      expect(cout).toBeLessThan(16);
      expect(await b.plaintes()).toEqual([]);
    });
});
