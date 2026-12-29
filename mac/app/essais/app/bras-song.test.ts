// La feuille du morceau de l'iPhone debout devant le vrai moteur (S540), sous de vrais doigts et sans jamais se coucher :
// d'un iPhone neuf, commencer un morceau, le nommer, le rouvrir ; reprendre un morceau de la DS ; partager le morceau, son WAV,
// ses pistes ; l'app tuée puis rouverte. La liste à quarante morceaux ; le temps, la lumière, l'horloge ; des gestes au
// hasard ; les photos. Les photos : mac/build/bras-photos/song-…
import { copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ecrireProjet, lireProjet } from '../../src/modele';
import type { EntreeCommune } from '../../src/pont-coque/coque';
import { ETAT, hasard, IPHONES, ouvrirLesBras, toutFermerLesCoques, type Bilan, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { plein, poserLeJuge, TAILLES, type Releve } from './bras-tailles';
import { auMorceauDe, FICHIER_DEMO, laDemoReprise, projetFait } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `song-${nom}.png`));
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
const A = `${ETAT}.atelier`;
const MORCEAU = 255;
const dossier = (b: BrasOuverts): string[] =>
  readdirSync(b.fichiers)
    .filter((n) => !n.startsWith('.'))
    .sort();
const ouvert = (b: BrasOuverts): Promise<string | null> => b.page(`${A}.fichier?.chemin ?? null`);
const noms = async (b: BrasOuverts): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
/** Tape ce nom au clavier, à la place de celui du champ. */
async function taper(b: BrasOuverts, nom: string, touche = 'Enter'): Promise<void> {
  expect(await b.page(`document.activeElement?.tagName`)).toBe('INPUT');
  await b.commande('Input.insertText', { text: nom });
  for (const type of ['keyDown', 'keyUp'])
    await b.commande('Input.dispatchKeyEvent', { type, key: touche, code: touche, windowsVirtualKeyCode: touche === 'Enter' ? 13 : 27 }); // prettier-ignore
  await b.image();
  expect(await b.page(`document.querySelector('input') === null`)).toBe(true);
}
const annoncee = (b: BrasOuverts, dessin: string): Promise<unknown> =>
  b.attendre(`« ${dessin} »`, `${ETAT}.briques.passage?.ecran === '${dessin}'`, 60_000);

describe('d’un iPhone neuf, sans se coucher', () => {
  it('commencer, nommer, rouvrir ; reprendre de la DS ; partager ; l’app tuée retrouve le même morceau', async () => {
    const b = await ouvrirLesBras('song-neuf', IPHONES.pro, { neuf: true });
    expect(dossier(b)).toEqual([]);
    // Commencer.
    await b.toucher('le morceau');
    await b.toucher('NEW');
    await b.toucher('TEKNO');
    await b.attendre('il joue', `${ETAT}.magasin.position?.lecture === 1`);
    await b.attendre('la feuille se referme', `${ETAT}.bras.feuille === null`);
    expect(await b.valeur({ tranche: MORCEAU, rang: 0, id: 'morceau.tempo' })).toBe(170);
    await b.toucher('lecture');
    // Le nommer : le fichier porte ce nom.
    await b.glisser('ligne 1', 40);
    await b.page(`${A}.enregistrer()`);
    await b.toucher('le morceau');
    await b.toucher('NAME');
    await photo(b, 'clavier');
    await taper(b, 'Night bus');
    await b.attendre('renommé', `${A}.fichier?.chemin === 'Night bus.atelier'`);
    expect(dossier(b)).toEqual(['Night bus.atelier']);
    // CANCEL ne change rien, et la barre d'espace n'a rien lancé.
    await b.toucher('NAME');
    for (const type of ['keyDown', 'keyUp'])
      await b.commande('Input.dispatchKeyEvent', {
        type,
        key: ' ',
        code: 'Space',
        text: ' ',
        windowsVirtualKeyCode: 32,
      });
    await b.page('new Promise((ok) => setTimeout(ok, 200))');
    await taper(b, 'Other', 'Escape');
    expect(await b.page(`${A}.titre`)).toBe('Night bus');
    expect(await b.page(`${A}.joue`)).toBe(false);
    const nuit = await morceau(b);

    // Un autre, puis rouvrir le premier.
    await b.toucher('NEW');
    await b.toucher('EMPTY');
    await b.attendre('vide', `${A}.titre !== 'Night bus'`);
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.attendre('la liste', `${ETAT}.ecran.cibles.some((q) => q.nom === 'morceau Night bus.atelier')`);
    await b.toucher('morceau Night bus.atelier');
    await b.attendre('rouvert', `${A}.fichier?.chemin === 'Night bus.atelier'`);
    expect(await morceau(b)).toBe(nuit);
    expect(await b.page(`${ETAT}.bras.feuille`)).toBeNull();

    // Un morceau de la DS.
    b.systeme.choisir({ nom: 'Pluie.sds', contenu: readFileSync(FICHIER_DEMO) });
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.toucher('FROM THE DS');
    await b.attendre('repris', `${A}.projet.origine !== null`);
    await b.attendre('la feuille se referme', `${ETAT}.bras.feuille === null`);
    await b.toucher('lecture');
    await b.attendre('il joue', `${ETAT}.battement.direct.niveaux.some((x) => x > 0.05)`);
    await b.toucher('lecture');

    // Court : le rendre prend à peu près ce qu'il dure.
    await b.page(
      `(() => { const a = ${A}, m = (rang, id, v) => a.regler({ tranche: 255, rang, id }, v); m(0, 'morceau.nb_scenes', 2); m(0, 'scene.cycle', 2); m(1, 'scene.cycle', 1); })()`,
    );
    // Partager : le morceau, son WAV, ses pistes.
    await b.toucher('le morceau');
    await b.toucher('SHARE');
    await b.toucher('THE SONG');
    await b.attendre('il a son fichier', `${A}.fichier !== null`);
    const chemin = (await ouvert(b)) ?? '';
    await expect.poll(() => b.systeme.partages().at(-1)).toBe(chemin);
    expect(lireProjet(readFileSync(join(b.fichiers, chemin))).places).toHaveLength(5);
    await b.toucher('WAV');
    await b.attendre('il avance', `${A}.exporte === false || ${ETAT}.ecran.fois.page > 0`);
    await photo(b, 'partage-en-route');
    await b.attendre('le WAV', `!${A}.exporte`, 60_000);
    await expect.poll(() => b.systeme.partages().at(-1)).toMatch(/\.wav$/);
    await b.toucher('TRACKS');
    await b.attendre('les pistes', `!${A}.exporte`, 90_000);
    const pistes = b.systeme.partages().at(-1) ?? '';
    const ecrites = readdirSync(join(b.fichiers, pistes)).sort();
    // Une piste que ces deux scènes taisent ne s'écrit pas.
    expect(ecrites.filter((n) => /^[1-5] .+\.wav$/.test(n)).length).toBeGreaterThanOrEqual(4);
    await annoncee(b, 'annonce-bravo');

    // Tuée sans prévenir, puis relancée : le même morceau, debout.
    await b.toucher('BACK');
    await b.toucher('DONE');
    const laisse = await morceau(b);
    expect(plaintes(b)).toEqual([]);
    await b.tuer();
    const c = await ouvrirLesBras('song-relancee', IPHONES.pro, { reprendre: b });
    expect(await ouvert(c)).toBe(chemin);
    expect(await morceau(c)).toBe(laisse);
    expect(plaintes(c)).toEqual([]);
  });

  it('doubler, ôter après une question, ouvert ou non ; un fichier d’ailleurs ; un .sds de travers', async () => {
    const b = await ouvrirLesBras('song-ranger', IPHONES.pro, {
      fichiers: { 'Slow tide.atelier': ecrireProjet(laDemoReprise()) },
    });
    const depart = (await ouvert(b)) ?? '';
    const nom = depart.replace('.atelier', '');
    await b.toucher('le morceau');
    await b.toucher('COPY');
    await b.attendre('doublé', `window.atelier.morceaux.lister().then((l) => l.length === 3)`);
    expect(dossier(b)).toContain(`${nom} 2.atelier`);
    expect(await ouvert(b)).toBe(depart);
    // Le seul d'une ligne de la liste.
    await b.toucher('OPEN');
    await b.toucher(`plus ${nom} 2.atelier`);
    await photo(b, 'un');
    await b.toucher('REMOVE');
    await photo(b, 'question');
    await b.toucher('KEEP IT');
    expect(dossier(b)).toContain(`${nom} 2.atelier`);
    await b.toucher('REMOVE');
    await b.toucher('YES, REMOVE');
    await b.attendre('ôté', `window.atelier.morceaux.lister().then((l) => l.length === 2)`);
    expect(await ouvert(b)).toBe(depart);
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('song');
    // Le morceau ouvert : un autre prend sa place, et rien ne le récrit.
    await b.toucher('BACK');
    await b.toucher('REMOVE');
    await b.toucher('YES, REMOVE');
    await b.attendre('un autre', `${A}.fichier !== null && ${A}.fichier.chemin !== '${depart}'`);
    await b.attendre('ôté', `window.atelier.morceaux.lister().then((l) => l.length === 1)`);
    await b.vie('derriere');
    await b.vie('devant');
    expect(dossier(b)).not.toContain(depart);
    // D'ailleurs.
    b.systeme.choisir({ nom: 'Gift.atelier', contenu: ecrireProjet(laDemoReprise()) });
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.toucher('FROM FILES');
    await b.attendre('reçu', `${A}.fichier?.chemin === 'Gift.atelier'`);
    // De travers : rien ne change, et cela se dit.
    b.systeme.choisir({ nom: 'Bad.sds', contenu: 'SYDS' + 'x'.repeat(40) });
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.toucher('FROM THE DS');
    await annoncee(b, 'annonce-oups');
    expect(await ouvert(b)).toBe('Gift.atelier');
    // Refermé sans rien choisir : rien à dire.
    await b.toucher('FROM THE DS');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('song');
  });

  it('un morceau d’une app plus neuve se refuse, dit pourquoi, et n’empêche pas d’ôter celui qu’on a', async () => {
    const neuf = JSON.stringify({ ...(JSON.parse(ecrireProjet(laDemoReprise())) as object), version: 99 });
    const b = await ouvrirLesBras('song-trop-neuf', IPHONES.pro);
    const depart = await ouvert(b);
    writeFileSync(join(b.fichiers, 'From the Mac.atelier'), neuf);
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    // Tout ce que la pieuvre dit, dans l'ordre : la raison n'est pas recouverte.
    await b.page(
      `void (window.dits = [], window.guet = setInterval(() => { const p = ${ETAT}.briques.passage; if (p?.ecran === 'annonce-oups' && window.dits.at(-1) !== p.etat.quoi) window.dits.push(p.etat.quoi); }, 8))`,
    );
    await b.toucher('morceau From the Mac.atelier');
    await annoncee(b, 'annonce-oups');
    await photo(b, 'trop-neuf');
    await b.page('new Promise((ok) => setTimeout(ok, 5000))');
    expect(await b.page('clearInterval(window.guet), window.dits')).toEqual(['Made by a newer app']);
    expect(await ouvert(b)).toBe(depart);
    // Il est le seul autre : ôter le nôtre laisse un morceau vide, pas un refus.
    await b.toucher('plus ' + String(depart));
    await b.toucher('REMOVE');
    await b.toucher('YES, REMOVE');
    await b.attendre('ôté', `window.atelier.morceaux.lister().then((l) => !l.some((r) => r.chemin === '${String(depart)}'))`); // prettier-ignore
    expect(dossier(b)).not.toContain(depart);
    expect(readFileSync(join(b.fichiers, 'From the Mac.atelier'), 'utf8')).toBe(neuf);
  });
});

describe('le dossier que voit aussi le Mac', () => {
  const ecrit = (tempo: number): string =>
    ecrireProjet(projetFait(laDemoReprise(), [auMorceauDe('morceau.tempo', tempo)]));
  const listes = async (b: BrasOuverts): Promise<string[]> =>
    (await noms(b)).filter((n) => n.startsWith('morceau ')).map((n) => n.slice(8));
  const texte = (b: BrasOuverts): Promise<string> => b.page(`${ETAT}.etagere.liste.map((d) => d.nom).join()`);

  it('une ligne tant qu’on n’a rien choisi ; ses morceaux arrivent, s’ouvrent, s’ôtent ; perdu, rechoisi, laissé', async () => {
    const b = await ouvrirLesBras('song-commun', IPHONES.pro, {
      fichiers: { 'Night bus.atelier': ecrireProjet(laDemoReprise()) },
    });
    const la = (): string[] => readdirSync(b.commun.dossier).sort();
    const duMac = (nom: string, tempo: number): void =>
      writeFileSync(join(b.commun.dossier, `${nom}.atelier`), ecrit(tempo));
    // Celui-là est encore dans iCloud.
    const servir = b.commun.servir.bind(b.commun);
    b.commun.servir = (d) => {
      const r = servir(d);
      if (!r.ok || !('entrees' in r)) return r;
      return { ...r, entrees: (r.entrees as EntreeCommune[]).map((e) => (e.nom === 'Far.atelier' ? { ...e, la: false } : e)) }; // prettier-ignore
    };
    duMac('Low tide', 101);
    duMac('Far', 88);
    duMac('Night bus', 99);
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.attendre('la liste', `${ETAT}.ecran.cibles.some((q) => q.nom === 'morceau Night bus.atelier')`);
    expect((await listes(b)).filter((n) => n.startsWith('commun/'))).toEqual([]);
    await photo(b, 'dossier-aucun');

    // Choisi : la feuille reste, ses morceaux y sont ; deux du même nom se distinguent.
    await b.toucher('dossier partagé');
    await b.attendre(
      'les siens',
      `${ETAT}.ecran.cibles.filter((q) => q.nom.startsWith('morceau commun/')).length === 3`,
    );
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('song');
    expect(await texte(b)).toContain('SHARED/NIGHT BUS');
    expect(await texte(b)).toContain('HERE/NIGHT BUS');
    await b.attendre('tout lu', `${ETAT}.etagere.liste.every((d) => d.ton !== '-')`);
    expect(await b.page(`${ETAT}.etagere.liste.find((d) => d.chemin === 'commun/Far.atelier').ton`)).toBe('ICLOUD');
    await photo(b, 'dossier-liste');

    // Le Mac en ajoute un : la liste, ouverte, le montre d'elle-même.
    duMac('New one', 120);
    await b.attendre('arrivé', `${ETAT}.ecran.cibles.some((q) => q.nom === 'morceau commun/New one.atelier')`);

    // L'ouvrir ; ce qu'on y change va dans le dossier.
    await b.toucher('morceau commun/Low tide.atelier');
    await b.attendre('ouvert', `${A}.fichier?.chemin === 'commun/Low tide.atelier'`);
    await b.attendre('la feuille se referme', `${ETAT}.bras.feuille === null`);
    expect(await b.valeur({ tranche: MORCEAU, rang: 0, id: 'morceau.tempo' })).toBe(101);
    // Celui d'iCloud : la pieuvre attend avec nous.
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.toucher('morceau commun/Far.atelier');
    await b.attendre('descendu', `${A}.fichier?.chemin === 'commun/Far.atelier'`);

    // L'ôter : la question dit que le Mac le perd aussi ; celui de l'app, non.
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.toucher('plus commun/Night bus.atelier');
    await b.toucher('REMOVE');
    await photo(b, 'dossier-question');
    await poserLeJuge(b, IPHONES.pro.bas);
    const ecrits = (): Promise<string[]> => b.page(`window.juger('').then(() => window.mots)`);
    expect(await ecrits()).toContain('IT LEAVES YOUR MAC TOO');
    await b.toucher('YES, REMOVE');
    await b.attendre('ôté', `window.atelier.morceaux.lister().then((l) => !l.some((r) => r.chemin === 'commun/Night bus.atelier'))`); // prettier-ignore
    expect([la(), dossier(b).includes('Night bus.atelier')]).toEqual([['Far.atelier', 'Low tide.atelier', 'New one.atelier'], true]); // prettier-ignore

    // Celui de l'app, lui, ne s'en va que d'ici.
    await b.toucher('plus Night bus.atelier');
    await b.toucher('REMOVE');
    expect(await ecrits()).toContain('REMOVE IT FOR GOOD ?');
    await b.toucher('KEEP IT');
    await b.toucher('BACK');

    // En changer : le sélecteur rend le même, rien ne bouge.
    await b.toucher('dossier partagé');
    await photo(b, 'dossier');
    await b.toucher('CHANGE');
    await b.attendre('la liste', `${ETAT}.ecran.cibles.some((q) => q.nom === 'ordre NAME')`);
    expect(await ouvert(b)).toBe('commun/Far.atelier');

    // Il s'en va : cela se dit, et le morceau ouvert n'a pas bougé.
    const avant = await morceau(b);
    renameSync(b.commun.dossier, `${b.commun.dossier} ailleurs`);
    await b.toucher('BACK');
    await b.toucher('OPEN');
    await b.attendre('perdu', `${ETAT}.etagere.commun?.perdu === true`);
    await annoncee(b, 'annonce-oups');
    await photo(b, 'dossier-perdu-liste');
    await b.toucher('dossier partagé');
    await photo(b, 'dossier-perdu');
    expect(await morceau(b)).toBe(avant);
    // Revenu, on le rechoisit.
    renameSync(`${b.commun.dossier} ailleurs`, b.commun.dossier);
    await b.toucher('CHOOSE');
    await b.attendre('retrouvé', `${ETAT}.etagere.commun?.perdu === false && ${ETAT}.ecran.cibles.some((q) => q.nom === 'morceau commun/Low tide.atelier')`); // prettier-ignore

    // Laissé : ses morceaux y restent, et sortent de la liste.
    await b.toucher('dossier partagé');
    await b.toucher('STOP');
    await b.attendre('laissé', `${ETAT}.etagere.commun === null && ${ETAT}.ecran.cibles.some((q) => q.nom === 'ordre NAME')`); // prettier-ignore
    expect(la()).toHaveLength(3);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('le temps, les réglages', () => {
  it('tempo, swing, tonalité, TAP : un geste, un « défaire » ; la lumière, l’horloge', async () => {
    const b = await ouvrirLesBras('song-temps', IPHONES.pro);
    const neuf = await morceau(b);
    const v = (id: 'morceau.tempo' | 'morceau.swing' | 'morceau.tonique' | 'morceau.horloge'): Promise<number> =>
      b.valeur({ tranche: MORCEAU, rang: 0, id });
    await b.toucher('le morceau');
    const tempo = await v('morceau.tempo');
    await b.glisser('réglage morceau.tempo', 60);
    expect(await v('morceau.tempo')).toBeGreaterThan(tempo + 5);
    expect(Number.isInteger(await v('morceau.tempo'))).toBe(true);
    await b.glisser('réglage morceau.swing', 40);
    await b.toucher('réglage morceau.tonique');
    await b.glisser('réglage morceau.tonique', -30);
    // Cinq coups, un quart de seconde d'écart : autour de 240.
    for (let i = 0; i < 5; i++) {
      await b.page(`new Promise((ok) => setTimeout(ok, 220))`);
      await b.toucher('TAP');
    }
    expect(await v('morceau.tempo')).toBeGreaterThan(120);
    for (let i = 0; i < 4; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(await noms(b)).not.toContain('défaire');

    await b.toucher('SETTINGS');
    await b.glisser('réglage lumiere.clair', 0, 60);
    expect(await b.page(`document.querySelector('.bras canvas').style.filter`)).toMatch(/^brightness\(/);
    await b.toucher('réglage lumiere.clair');
    expect(await b.page(`document.querySelector('.bras canvas').style.filter`)).toBe('');
    await b.toucher('réglage morceau.horloge');
    await b.toucher('réglage morceau.horloge');
    expect(await v('morceau.horloge')).toBe(1);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('la liste', () => {
  /** Quarante morceaux, chacun plus vieux que le précédent. */
  async function quarante(nom: string, taille: 'pro' | 'petit', finesse = 2): Promise<BrasOuverts> {
    const texte = (k: number): string =>
      ecrireProjet(projetFait(laDemoReprise(), [auMorceauDe('morceau.tempo', 90 + k)]));
    const fichiers = Object.fromEntries(
      Array.from({ length: 39 }, (_, k) => [`Song ${String(k + 1).padStart(2, '0')}.atelier`, texte(k + 1)]),
    );
    const b = await ouvrirLesBras(nom, IPHONES[taille], { fichiers, finesse });
    for (let k = 1; k <= 39; k++) {
      const t = Date.now() / 1000 - k * 3600;
      utimesSync(join(b.fichiers, `Song ${String(k).padStart(2, '0')}.atelier`), t, t);
    }
    await b.toucher('le morceau');
    await b.toucher('OPEN');
    await b.attendre('tout lu', `${ETAT}.ecran.cibles.filter((q) => q.nom.startsWith('morceau ')).length > 4`);
    return b;
  }
  const montres = async (b: BrasOuverts): Promise<string[]> =>
    (await noms(b)).filter((n) => n.startsWith('morceau ')).map((n) => n.slice(8, -8));

  it('le plus récent d’abord ; elle défile, garde son élan, s’arrête au bout ; un toucher ouvre', async () => {
    const b = await quarante('song-liste', 'pro');
    const debut = await montres(b);
    // Celui qui est ouvert, puis la démo, écrite la dernière.
    expect(debut.slice(1, 5)).toEqual(['Demo', 'Song 01', 'Song 02', 'Song 03']);
    await b.glisser('morceau Song 03.atelier', 0, -180);
    await b.page('new Promise((ok) => setTimeout(ok, 900))');
    const apres = await montres(b);
    expect(apres).not.toContain('Song 01');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('song');
    for (let i = 0; i < 12; i++) {
      const l = await montres(b);
      await b.glisser(`morceau ${l.at(-2) ?? ''}.atelier`, 0, -240);
    }
    await b.page('new Promise((ok) => setTimeout(ok, 1500))');
    // La dernière est celle qu'on a ouverte en entrant : elle est en tête.
    expect((await montres(b)).at(-1)).toBe('Song 38');
    // Par le nom, par le tempo.
    await b.toucher('ordre TEMPO');
    expect((await montres(b)).slice(0, 2)).toEqual(['Song 01', 'Song 02']);
    await b.toucher('morceau Song 02.atelier');
    await b.attendre('ouvert', `${A}.fichier?.chemin === 'Song 02.atelier'`);
    expect(await b.valeur({ tranche: MORCEAU, rang: 0, id: 'morceau.tempo' })).toBe(92);
    expect(plaintes(b)).toEqual([]);
  });

  for (const nom of ['pro', 'petit'] as const)
    it(`les planches, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const b = await quarante(`song-photos-${nom}`, nom, 3);
      const voir = async (quoi: string): Promise<void> => {
        await b.image();
        await photo(b, `${quoi}-${nom}`);
        expect(await b.hors(), quoi).toEqual([]);
        // Une ligne à demi passée sous le bord n'est plus entière.
        const lignes =
          (await b.cibles())
            .filter((q) => /^(?:morceau|plus) /.test(q.nom))
            .at(-1)
            ?.nom.slice(-12) ?? 'x';
        expect(
          (await b.petites()).filter((x) => !x.includes(lignes)),
          quoi,
        ).toEqual([]);
      };
      await voir('liste');
      await b.toucher('BACK');
      await voir('morceau');
      for (const [mot, vue] of [
        ['NEW', 'neuf'],
        ['SHARE', 'partager'],
        ['SETTINGS', 'reglages'],
      ] as const) {
        // prettier-ignore
        await b.toucher(mot);
        await voir(vue);
        await b.toucher('BACK');
      }
      await b.toucher('DONE');
      await b.toucher('LIVE');
      await b.tenir('scène 1');
      await voir('scene');
      expect(plaintes(b)).toEqual([]);
    });
});

describe('aux six tailles', () => {
  it.each(Object.entries(TAILLES))('%s : rien de coupé, rien l’un sur l’autre, tout à 44 points', async (nom, t) => {
    const b = await ouvrirLesBras(`song-tailles-${nom}`, t, {
      // Le dernier écrit est celui qui s'ouvre.
      fichiers: {
        ...Object.fromEntries(
          Array.from({ length: 14 }, (_, k) => [`A long song name ${k}.atelier`, ecrireProjet(laDemoReprise())]),
        ),
        'Zero.atelier': ecrireProjet(plein()),
      },
    });
    await poserLeJuge(b, t.bas);
    const { fautes, petites, ecrans } = await b.page<Releve>(`(async () => {
      const { atelier, bras, ecran, etagere } = ${ETAT}, { juger, taper, images } = window;
      const vue = async (mots, quoi) => { for (const m of mots) if (!(await taper(m))) throw new Error('pas de ' + m); await juger(quoi); };
      await vue(['le morceau'], 'le morceau');
      await vue(['réglage morceau.tempo'], 'TEMPO choisi');
      await vue(['REMOVE'], 'la question'); await taper('KEEP IT');
      for (const m of ['NEW', 'SHARE', 'SETTINGS']) { await vue([m], m); await taper('BACK'); }
      await taper('OPEN');
      while (ecran.cibles.filter((q) => q.nom.startsWith('morceau ')).length < 5) await images();
      await juger('OPEN');
      await vue([ecran.cibles.filter((q) => q.nom.startsWith('plus ')).at(1).nom], 'un seul');
      await taper('REMOVE'); await juger('un seul, la question');
      await taper('KEEP IT'); await taper('BACK');
      await vue(['dossier partagé'], 'OPEN, partagé');
      await vue(['dossier partagé'], 'le dossier');
      etagere.commun = { ...etagere.commun, perdu: true };
      await images(); await juger('le dossier, perdu');
      await vue(['BACK'], 'OPEN, perdu');
      bras.fermer();
      for (const [i, tranche] of atelier.places.entries()) { bras.choisir(tranche); bras.ouvrir('plus'); await images(); await juger('MORE, bras ' + (i + 1)); bras.fermer(); }
      return window.releve;
    })()`);
    expect(fautes).toEqual([]);
    // Une ligne de la liste, à demi passée sous le bord, n'est plus entière.
    expect(petites.filter((q) => !(q.ou.startsWith('OPEN') && /^(?:morceau|plus) /.test(q.nom)))).toEqual([]);
    expect(ecrans).toHaveLength(21);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  for (const [i, nom] of (['pro', 'petit'] as const).entries())
    it(`3 000 dans la feuille du morceau, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const { h, bas } = IPHONES[nom];
      const b = await ouvrirLesBras(`song-hasard-${nom}`, IPHONES[nom], {
        finesse: 1,
        fichiers: { 'Slow tide.atelier': ecrireProjet(laDemoReprise()) },
      });
      // On y revient d'une fois sur l'autre ; le clavier se referme de lui-même.
      await b.page(`void setInterval(() => {
        const { bras, ecran } = ${ETAT};
        document.querySelector('.saisie input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        if (bras.feuille === null) ecran.cibles.find((q) => q.nom === 'le morceau')?.faire();
      }, 3)`);
      const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 17) + i, 3000, h - bas));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([3000, 'pret']);
    });
});
