// Les morceaux et leur dossier (S650), dans l'app entière et devant le vrai moteur : il s'enregistre seul, la feuille le
// range, un autre appareil le change, l'app meurt. iCloud Drive est un dossier de l'essai (ATELIER_DOSSIER), la corbeille
// aussi. Les lois et les écritures au hasard : essais/unitaires/morceaux.test.ts.
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, ecrireProjet, lireProjet, valeurDe, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { lancerApp } from './lancer';
import { BUILD, laDemoReprise, s } from './parcours';

afterEach(toutFermer);
const TEMPO = auMorceau('morceau.tempo');
const auTempo = (v: number, p: Projet = laDemoReprise()): Projet =>
  appliquer(p, { op: 'regler', adresse: TEMPO, valeur: v }).projet;
const A = `${ICI}.atelier`;

/** Un iCloud Drive à cet essai, avec ces morceaux dedans, du plus récent au plus ancien. */
function icloud(nom: string, morceaux: Readonly<Record<string, Projet | string>> = {}) {
  const racine = join(BUILD, `${nom}-icloud-${process.pid}`);
  rmSync(racine, { recursive: true, force: true });
  const dossier = join(racine, 'TakoTakt');
  mkdirSync(dossier, { recursive: true });
  const poser = (titre: string, p: Projet | string, jours = 0): string => {
    const chemin = join(dossier, `${titre}.atelier`);
    // D'un coup, comme iCloud.
    writeFileSync(`${chemin}.arrive`, typeof p === 'string' ? p : ecrireProjet(p));
    renameSync(`${chemin}.arrive`, chemin);
    const quand = Date.now() / 1000 - jours * 86_400;
    if (jours > 0) utimesSync(chemin, quand, quand);
    return chemin;
  };
  Object.entries(morceaux).forEach(([t, p], i) => poser(t, p, i + 1));
  return { racine, dossier, poser, la: () => readdirSync(dossier).sort(), tempo: (t: string) => tempoDe(join(dossier, `${t}.atelier`)) }; // prettier-ignore
}
const tempoDe = (chemin: string): number => valeurDe(lireProjet(readFileSync(chemin, 'utf8')), TEMPO);
const ecrit = (b: BureauOuvert): Promise<unknown> => b.attendre('écrit', `!${A}.modifie && ${A}.fichier !== null`);

describe('les morceaux de la nouvelle fenêtre', () => {
  it('neuf, il va dans le dossier au premier geste ; la feuille l’ouvre, le nomme, le copie, le jette, y revient', async () => {
    const ic = icloud('songs', { 'Night Bus': auTempo(132), Kelp: auTempo(140), Cassé: '{"rien":1}' });
    const b = await ouvrirLeBureau('bureau-songs', TAILLES.portable, { lieu: 'compose', env: { ATELIER_DOSSIER: ic.racine } }); // prettier-ignore
    // L'essai a ouvert son morceau d'un fichier à lui : il y reste, et s'y enregistre.
    const ailleurs = await b.app.page<string>(`${A}.fichier.chemin`);
    await b.tirer('tempo', 40, 0);
    await ecrit(b);
    expect(tempoDe(ailleurs)).toBe(await b.valeur(TEMPO));
    expect(ic.la()).toEqual(['Cassé.atelier', 'Kelp.atelier', 'Night Bus.atelier']);

    await b.cliquer('le morceau');
    await b.cliquer('morceau Night Bus');
    await b.attendre('lus', `${ICI}.chansons.liste.every((l) => l.lu !== null)`);
    await b.photo('songs');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);

    // NEW : un départ joue, et ne s'écrit pas tant qu'on n'y touche pas.
    await b.cliquer('NEW');
    await b.photo('songs-new');
    await b.cliquer('départ Techno');
    await b.attendre('la lecture', `${A}.joue && ${A}.fichier === null`);
    expect(ic.la()).toHaveLength(3);
    await b.tirer('tempo', 20, 0);
    await ecrit(b);
    expect(ic.la()).toContain('Techno.atelier');

    // RENAME, sur celui qui est ouvert et qui joue.
    await b.cliquer('le morceau');
    await b.cliquer('RENAME');
    await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: 'Harbour' } });
    await b.frapper('Enter');
    await b.attendre('renommé', `${A}.titre === 'Harbour' && ${A}.joue`);
    await b.tirer('tempo', 20, 0);
    await ecrit(b);
    expect(ic.la()).toEqual(['Cassé.atelier', 'Harbour.atelier', 'Kelp.atelier', 'Night Bus.atelier']);

    // COPY, puis DELETE deux fois : à la corbeille.
    await b.cliquer('morceau Kelp');
    await b.cliquer('COPY');
    await b.attendre('copié', `${ICI}.chansons.ici.nom === 'Kelp 2' && !${ICI}.chansons.enRoute`);
    await b.cliquer('DELETE');
    expect(ic.la()).toContain('Kelp 2.atelier');
    await b.cliquer('DELETE');
    await b.attendre('jeté', `!${ICI}.chansons.liste.some((l) => l.nom === 'Kelp 2') && !${ICI}.chansons.enRoute`);
    expect(ic.la()).toEqual(['Cassé.atelier', 'Harbour.atelier', 'Kelp.atelier', 'Night Bus.atelier']);
    expect(readdirSync(join(b.app.dossier, 'donnees', 'corbeille'))).toHaveLength(1);

    // OPEN par un double clic, un changement, puis la version d'avant.
    await b.cliquer('morceau Kelp', { fois: 2 });
    await b.attendre('ouvert', `${A}.titre === 'Kelp' && ${ICI}.bureau.feuille === null`);
    await b.tirer('tempo', 30, 0);
    await ecrit(b);
    const neuf = ic.tempo('Kelp');
    expect(neuf).not.toBe(140);
    await b.cliquer('le morceau');
    await b.cliquer('la version d’avant');
    await b.attendre('revenu', `${A}.valeur(${s(TEMPO)}) === 140`);
    expect(ic.tempo('Kelp')).toBe(140);
    await b.attendre('elle est là', `!${ICI}.chansons.enRoute`);
    await b.cliquer('la version d’avant');
    await b.attendre('et retour', `${A}.valeur(${s(TEMPO)}) === ${neuf}`);

    // Celui qui ne s'ouvre pas le dit, et celui qu'on avait reste.
    await b.cliquer('morceau Cassé');
    expect((await b.cibles()).some((q) => q.nom === 'OPEN')).toBe(false);
    // Une liste plus longue que la fenêtre : la molette et les flèches la font défiler.
    for (let i = 1; i <= 24; i++) ic.poser(`Song ${i}`, auTempo(90 + i), i + 5);
    await b.attendre('toute la liste', `${ICI}.chansons.liste.length === 29`);
    await b.rouler('morceau Kelp', 400);
    await b.attendre('défilée', `${ICI}.chansons.debut > 0`);
    for (let i = 0; i < 40; i++) await b.frapper('ArrowDown');
    expect(await b.app.page(`[${ICI}.chansons.rang, ${ICI}.chansons.ici.nom]`)).toEqual([28, 'Song 24']);
    await b.ou('morceau Song 24');
    for (const [nom, taille] of Object.entries(TAILLES)) {
      await b.aLaTaille(taille);
      await b.photo(`songs-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('un autre appareil le change pendant qu’il joue ; puis les deux à la fois', async () => {
    const ic = icloud('songs-deux', { Kelp: auTempo(140) });
    const b = await ouvrirLeBureau('bureau-songs-deux', TAILLES.portable, {
      lieu: 'compose',
      env: { ATELIER_DOSSIER: ic.racine, ATELIER_APPAREIL: 'Studio' },
    });
    await b.cliquer('le morceau');
    await b.cliquer('morceau Kelp', { fois: 2 });
    await b.attendre('ouvert', `${A}.titre === 'Kelp'`);
    await b.cliquer('lecture');
    await b.attendre('la lecture', `${A}.joue`);
    ic.poser('Kelp', auTempo(150));
    await b.attendre('relu', `${A}.valeur(${s(TEMPO)}) === 150`);
    expect(await b.app.page(`[${A}.joue, ${A}.modifie, ${A}.titre]`)).toEqual([true, false, 'Kelp']);
    // Le nôtre d'abord à l'écran, le sien d'abord sur le disque.
    await b.app.page(`${A}.regler(${s(TEMPO)}, 90)`);
    ic.poser('Kelp', auTempo(160));
    await b.attendre('à côté', `${A}.titre === 'Kelp (Studio)' && !${A}.modifie`);
    expect([ic.tempo('Kelp'), ic.tempo('Kelp (Studio)'), ic.la().length]).toEqual([160, 90, 2]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('fermée sans demander, puis tuée : le morceau revient comme on l’a laissé', async () => {
    const ic = icloud('songs-tuee', { Kelp: auTempo(140) });
    const donnees = join(BUILD, `songs-donnees-${process.pid}`);
    rmSync(donnees, { recursive: true, force: true });
    const env = { ATELIER_DOSSIER: ic.racine, ATELIER_DONNEES: donnees };
    const b = await ouvrirLeBureau('bureau-songs-a', TAILLES.portable, { env, lieu: 'compose' });
    await b.cliquer('le morceau');
    await b.cliquer('morceau Kelp', { fois: 2 });
    await b.attendre('ouvert', `${A}.titre === 'Kelp'`);
    // Tout de suite après le geste, avant que rien ne soit écrit : l'app l'écrit en partant, et ne pose aucune question.
    await b.app.page(`${A}.regler(${s(TEMPO)}, 91)`);
    await b.app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await b.app.fin).toBe(0);
    expect(ic.tempo('Kelp')).toBe(91);

    // Un morceau que l'app tuée était en train de poser : fini au lancement d'après, qui le rouvre.
    const marque = (t: string): string => createHash('sha256').update(t).digest('hex');
    const la = readFileSync(join(ic.dossier, 'Kelp.atelier'), 'utf8');
    const suite = ecrireProjet(auTempo(92, lireProjet(la)));
    const enRoute = join(donnees, 'enregistrements');
    mkdirSync(enRoute, { recursive: true });
    writeFileSync(join(enRoute, '999999-a'), suite);
    writeFileSync(join(enRoute, '999999-a.json'), JSON.stringify({ cible: join(ic.dossier, 'Kelp.atelier'), base: marque(la), marque: marque(suite), pid: 999_999, fichier: join(enRoute, '999999-a') })); // prettier-ignore
    const c = lancerApp('bureau-songs-b', { ...env, ATELIER_RESTE: '1', ATELIER_FENETRE: 'neuve' });
    try {
      await c.quand(`${ICI}?.atelier.titre === 'Kelp'`);
      await c.page(`void ${ICI}.bureau.aller('compose')`);
      expect(await c.page(`${A}.valeur(${s(TEMPO)})`)).toBe(92);
      expect([ic.tempo('Kelp'), readdirSync(enRoute), ic.la()]).toEqual([92, [], ['Kelp.atelier']]);
    } finally {
      c.processus.kill('SIGKILL');
      await c.fin;
    }
  });

  it('sans iCloud Drive : dans Documents, et la feuille le dit ; au premier lancement, elle s’ouvre sur les départs', async () => {
    const c = lancerApp('bureau-songs-premier', { ATELIER_RESTE: '1', ATELIER_FENETRE: 'neuve' });
    try {
      await c.quand(`${ICI}?.bureau.feuille === 'songs' && ${ICI}.chansons.neuf && ${ICI}.chansons.ou !== null`);
      expect(await c.page(`${ICI}.chansons.ou`)).toEqual({ sorte: 'documents', refuse: false });
      await c.demander({ faire: 'capture', chemin: join(c.dossier, 'premier.png') });
      expect(existsSync(join(c.dossier, 'donnees', 'TakoTakt'))).toBe(true);
    } finally {
      c.processus.kill('SIGKILL');
      await c.fin;
    }
  });
});
