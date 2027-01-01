// La coque de l'app, fenêtre cachée : le moteur relancé et l'app qui le dit, aucun processus laissé
// derrière, le pont et ses refus, les fichiers, la carte de la DS sur un faux volume.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { COQUE } from '../../src/interface/textes/coque';
import { TEXTES } from '../../src/interface/textes/textes';
import type { DossierSds, EtatMoteur, FichierLu, ImportSds, Recent, Resultat } from '../../src/pont/api';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, vivant, type Lancee } from './lancer';
import { famille, prisesReseau } from './processus';

const ouvertes: Lancee[] = [];
/** L'app restée ouverte ; fermée à la fin de l'essai quoi qu'il arrive. */
function ouvrir(nom: string, env: Record<string, string> = {}): Lancee {
  const app = lancerApp(nom, { ATELIER_RESTE: '1', ...env });
  ouvertes.push(app);
  return app;
}
afterEach(() => {
  for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
});

/** Note chaque état du moteur et chaque texte que la page montre, à partir de maintenant. */
const NOTER = `(() => {
  window.vus = { etats: [], textes: [] };
  window.atelier.moteur.suivre((e) => window.vus.etats.push(e));
  new MutationObserver(() => window.vus.textes.push(document.body.innerText)).observe(document.body, {
    subtree: true, childList: true, characterData: true });
})()`;
const RACINE = 'document.documentElement.dataset.moteur';

describe('le moteur, vu de l’app', () => {
  it('tué, il est relancé, et l’app le dit', async () => {
    const app = ouvrir('relance');
    const r = await app.resultat();
    const premier = r.moteur.pid ?? 0;
    await app.page(NOTER);
    process.kill(premier, 'SIGKILL');
    await app.quand(`window.vus.etats.some((e) => e.etat === 'pret') && ${RACINE} === 'pret'`);
    const { etats, textes } = await app.page<{ etats: EtatMoteur[]; textes: string[] }>('window.vus');
    expect(etats[0]).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(etats[1]).toMatchObject({ etat: 'pret', lancement: 2, apres: 'arrete' });
    expect(textes.some((t) => t.includes(COQUE.moteur.tombe.arrete) && t.includes(COQUE.moteur.relance))).toBe(true);
    expect(textes.at(-1)).toContain(COQUE.moteur.reparti);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'reparti.png') });
    const apres = (await app.demander({ faire: 'etat' })) as typeof r;
    expect(apres.moteur.pid).not.toBe(premier);
    expect(existsSync(r.moteur.prise ?? '')).toBe(false);
    await app.demander({ faire: 'fermer' }).catch(() => undefined);
    expect(await app.fin).toBe(0);
    expect(vivant(apres.moteur.pid ?? 0)).toBe(false);
  });

  it('figé, l’app dit qu’il ne répond plus ; il revient, elle le voit', async () => {
    const app = ouvrir('muet');
    const pid = (await app.resultat()).moteur.pid ?? 0;
    process.kill(pid, 'SIGSTOP');
    await app.quand(`${RACINE} === 'muet'`);
    expect(await app.page('document.body.innerText')).toContain(COQUE.moteur.muet);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'muet.png') });
    process.kill(pid, 'SIGCONT');
    await app.quand(`${RACINE} === 'pret'`);
  });

  it('qui tombe toujours : l’app renonce, et « Relancer » recommence', async () => {
    const app = ouvrir('renonce', { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_PANNE: 'bonjour' });
    expect((await app.resultat()).moteur.etat).toBe('absent');
    expect(await app.page('document.body.innerText')).toContain(TEXTES.moteur.absent);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'absent.png') });
    await app.page(NOTER);
    await app.page(
      `[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === ${JSON.stringify(COQUE.moteur.relancer)}).click()`,
    );
    await app.quand(`window.vus.etats.length > 0`);
    // Fermée pendant qu'elle relance : rien ne reste.
    const pids = famille(app.processus.pid ?? 0);
    app.processus.kill('SIGTERM');
    await app.fin;
    for (const p of pids) expect(await attendreLaFin(p), `processus ${p}`).toBe(true);
  });
});

describe('fermer l’app', () => {
  it.each(['fermer', 'SIGTERM', 'SIGKILL'] as const)('ne laisse aucun processus (%s)', async (comment) => {
    const app = ouvrir(`fin-${comment}`);
    const r = await app.resultat();
    const pids = famille(app.processus.pid ?? 0);
    // L'app, sa page, ses aides et le moteur.
    expect(pids).toContain(r.moteur.pid);
    expect(pids.length).toBeGreaterThanOrEqual(4);
    expect(prisesReseau(pids)).toEqual([]);
    if (comment === 'fermer') void app.demander({ faire: 'fermer' }).catch(() => undefined);
    else app.processus.kill(comment);
    await app.fin;
    for (const p of pids) expect(await attendreLaFin(p), `processus ${p}`).toBe(true);
    expect(existsSync(r.moteur.prise ?? '')).toBe(false);
  });
});

describe('le pont', () => {
  it('passe les messages au moteur et sa télémétrie à la page, et refuse le reste', async () => {
    const journal = join(import.meta.dirname, '../../../build/essais-app', `pont-moteur-${process.pid}.txt`);
    rmSync(journal, { force: true });
    const app = ouvrir('pont', { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_JOURNAL: journal });
    await app.page(`(() => {
      window.recus = [];
      window.atelier.moteur.recevoir((lot) => window.recus.push(...lot));
    })()`);
    const refus = await app.page<string[]>(`window.atelier.moteur.envoyer(1, [
      { type: 'transport', lecture: 1, mesure: 0 },
      { type: 'reglage', tranche: 0, rang: 0, id: 1, valeur: NaN },
      { type: 'au_revoir' },
      { type: 'exporter', chemin: '/tmp/x', quoi: 0, format: 0, frequence: 48000, mesures: 4 },
      { type: 'note', tranche: 0, note: 60, velocite: 100 },
    ])`);
    expect(refus).toHaveLength(3);
    // Un lot écrit pour un moteur d'avant n'arrive pas.
    expect(await app.page(`window.atelier.moteur.envoyer(0, [{ type: 'tout_relacher' }])`)).toEqual([]);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.pas_morceau > 2)`);
    const recus = await app.page<{ type: string }[]>('window.recus');
    expect(new Set(recus.map((m) => m.type))).toEqual(new Set(['position', 'niveaux', 'voix', 'charge']));
    const faits = readFileSync(journal, 'utf8').trim().split('\n');
    const envoyes = faits.map((l) => JSON.parse(l) as { fait: string; message?: { type: string } });
    // Au lancement, la page a donné son projet en entier ; puis les seuls messages permis.
    const sortes = envoyes.filter((f) => f.fait === 'recu').map((f) => f.message?.type);
    expect(sortes[0]).toBe('projet_debut');
    // Au départ et à Composer, la fenêtre ne mesure rien : aucune « ecoute ». (L'écran Son de l'ancienne interface en
    // demandait une, à la suite du projet : essais/unitaires/regards.test.ts.)
    expect(sortes.slice(sortes.indexOf('projet_fin') + 1)).toEqual(['midi_piste', 'midi_lire', 'transport', 'note']);
  });

  it('ne donne à la page que ses fonctions, et la page ne sort pas', async () => {
    const app = ouvrir('cloture');
    expect(await app.page(`Object.keys(window.atelier).sort()`)).toEqual([
      'aquarium',
      'document',
      'dossier',
      'ds',
      'fichiers',
      'lab',
      'menu',
      'micro',
      'moteur',
      'prete',
      'sons',
      'versDs',
    ]);
    // Le micro : ce que le système en dit, et le demander. Le son, lui, n'y passe pas : c'est le moteur qui écoute.
    expect(await app.page(`Object.keys(window.atelier.micro).sort()`)).toEqual(['demander', 'permission']);
    // Les sons à soi : aucun dossier choisi, rien à montrer ; et rien ne s'en retire.
    expect(await app.page(`window.atelier.sons.lister()`)).toEqual([]);
    expect(await app.page(`window.atelier.sons.retirer('Samples/a.wav').then((r) => r.raison)`)).toBe('refuse');
    expect(
      await app.page(`[typeof require, typeof process, typeof module, typeof Buffer].every((t) => t === 'undefined')`),
    ).toBe(true);
    const ici = await app.page<string>('location.href');
    // Une vraie image, lisible, mais hors de l'interface.
    const maquette = join(import.meta.dirname, '../../../maquettes/Main.png');
    expect(existsSync(maquette)).toBe(true);
    const essais = await app.page<Record<string, string>>(`(async () => {
      const dit = async (f) => { try { await f(); return 'passe'; } catch { return 'refus'; } };
      const image = (src) => new Promise((ok, non) => {
        const i = new Image(); i.onload = ok; i.onerror = non; i.src = src;
      });
      return {
        reseau: await dit(() => fetch('http://127.0.0.1:9/')),
        fichier: await dit(() => fetch('file:///etc/hosts')),
        image: await dit(() => image('https://example.invalid/x.png')),
        imageDuMac: await dit(() => image(${JSON.stringify(pathToFileURL(maquette).href)})),
        micro: await dit(() => navigator.mediaDevices.getUserMedia({ audio: true })),
        evaluer: await dit(async () => (0, eval)('1')),
        fenetre: await dit(async () => { if (window.open('about:blank') === null) throw 0; }),
      };
    })()`);
    expect(new Set(Object.values(essais)), JSON.stringify(essais)).toEqual(new Set(['refus']));
    await app.page(`(() => { location.href = 'https://example.invalid/'; })()`);
    await app.page(`(() => { location.href = 'file:///etc/hosts'; })()`);
    await app.page('new Promise((ok) => setTimeout(ok, 300))');
    expect(await app.page('location.href')).toBe(ici);
    expect(prisesReseau(famille(app.processus.pid ?? 0))).toEqual([]);
  });

  it('une page qui plante est rechargée, et ses notes relâchées', async () => {
    const journal = join(import.meta.dirname, '../../../build/essais-app', `page-moteur-${process.pid}.txt`);
    rmSync(journal, { force: true });
    const app = ouvrir('page', { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_JOURNAL: journal });
    await app.resultat();
    await app.page('window.avant = true');
    await app.demander({ faire: 'tuer-la-page' });
    // La page d'après n'est pas là tout de suite : on redemande.
    for (;;) {
      const v = await app.page(`window.avant === undefined && ${RACINE}`).catch(() => false);
      if (v === 'pret') break;
      await new Promise((suite) => setTimeout(suite, 100));
    }
    expect(readFileSync(journal, 'utf8')).toContain('tout_relacher');
  });
});

describe('les fichiers', () => {
  it('ouvre, enregistre, retient les récents ; jamais un chemin que l’app n’a pas donné', async () => {
    const dossier = join(import.meta.dirname, '../../../build/essais-app', `projets-${process.pid}`);
    const volumes = join(dossier, 'volumes');
    const projets = join(volumes, 'R4', 'takotakt', 'projets');
    rmSync(dossier, { recursive: true, force: true });
    mkdirSync(projets, { recursive: true });
    const app = ouvrir('fichiers', { ATELIER_VOLUMES: volumes });
    const secret = join(dossier, 'secret.atelier');
    writeFileSync(secret, 'à moi');
    const f = 'window.atelier.fichiers';
    const s = JSON.stringify;

    expect(await app.page(`${f}.ouvrir()`)).toMatchObject({ ok: false, raison: 'annule' });
    expect(await app.page(`${f}.rouvrir(${s(secret)})`)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await app.page(`${f}.enregistrer(${s(secret)}, 'x')`)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(readFileSync(secret, 'utf8')).toBe('à moi');

    const ou = join(dossier, 'Mon morceau.atelier');
    const surLaCarte = join(volumes, 'R4', 'x.atelier');
    // Sans extension : l'app la met. Sur la carte : elle refuse.
    await app.demander({ faire: 'dialogues', chemins: [join(dossier, 'Mon morceau'), surLaCarte, ou] });
    const ecrit = await app.page(`${f}.enregistrerSous('Mon morceau', '{"v":1}')`);
    // Avec son empreinte : la page la redonne, et l'app n'écrase pas ce qu'un autre y aurait mis (S650).
    const marque = (t: string): string => createHash('sha256').update(t).digest('hex');
    expect(ecrit).toEqual({ ok: true, chemin: ou, nom: 'Mon morceau', marque: marque('{"v":1}'), separe: false });
    expect(await app.page(`${f}.enregistrerSous('x', '{}')`)).toMatchObject({ ok: false, raison: 'carte_ds' });
    expect(readdirSync(join(volumes, 'R4'))).toEqual(['takotakt']);
    expect(await app.page(`${f}.enregistrer(${s(ou)}, '{"v":2}')`)).toMatchObject({ ok: true });
    const lu = await app.page<Resultat<FichierLu>>(`${f}.ouvrir()`);
    expect(lu).toEqual({ ok: true, chemin: ou, nom: 'Mon morceau', texte: '{"v":2}', marque: marque('{"v":2}') });
    const autre = join(dossier, 'Autre.atelier');
    await app.demander({ faire: 'dialogues', chemins: [autre] });
    await app.page(`${f}.enregistrerSous('Autre', '{"v":3}')`);
    const modifie = (chemin: string): number => Math.round(statSync(chemin).mtimeMs);
    const recents = [
      { chemin: autre, nom: 'Autre', present: true, modifie: modifie(autre) },
      { chemin: ou, nom: 'Mon morceau', present: true, modifie: modifie(ou) },
    ];
    expect(await app.page<Recent[]>(`${f}.recents()`)).toEqual(recents);
    // Regarder n'ouvre pas : l'ordre reste. Rouvrir remonte. Un inconnu se refuse des deux façons.
    expect(await app.page(`${f}.regarder(${s(ou)})`)).toEqual(lu);
    expect(await app.page<Recent[]>(`${f}.recents()`)).toEqual(recents);
    expect(await app.page(`${f}.regarder(${s(secret)})`)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await app.page(`${f}.rouvrir(${s(ou)})`)).toEqual(lu);
    expect(await app.page<Recent[]>(`${f}.recents()`)).toEqual([...recents].reverse());
    // Le dossier des morceaux ne touche qu'à ceux que l'app a montrés, et jamais à autre chose qu'un morceau.
    const d = 'window.atelier.dossier';
    for (const chemin of [secret, '/etc/hosts', surLaCarte])
      for (const geste of ['jeter', 'copier', 'revenir', 'renommer', 'relire'])
        expect(await app.page(`${d}.${geste}(${s(chemin)}, ${s('a'.repeat(64))})`), geste).toMatchObject({ ok: false, raison: 'refuse' }); // prettier-ignore
    expect(readFileSync(secret, 'utf8')).toBe('à moi');
    await app.page(`${f}.oublierRecents()`);
    expect(await app.page(`${f}.recents()`)).toEqual([]);
  });

  it('lit la carte de la DS et ses projets, et survit à son retrait', async () => {
    const volumes = join(import.meta.dirname, '../../../build/essais-app', `volumes-${process.pid}`);
    const projets = join(volumes, 'R4', 'takotakt', 'projets');
    rmSync(volumes, { recursive: true, force: true });
    mkdirSync(projets, { recursive: true });
    for (let i = 0; i < 40; i++) writeFileSync(join(projets, `p_${i}.sds`), `FAUX Projet ${i}`);
    writeFileSync(join(projets, 'casse.sds'), 'rien de bon');
    const app = ouvrir('carte', { ATELIER_MOTEUR: FAUX_MOTEUR, ATELIER_VOLUMES: volumes });
    const cartes = await app.page<DossierSds[]>('window.atelier.ds.cartes()');
    expect(cartes.map((c) => [c.nom, c.fichiers.length])).toEqual([['R4', 41]]);
    const chemin = (nom: string): string => JSON.stringify(join(projets, nom));
    const importer = (nom: string): Promise<Resultat<ImportSds>> =>
      app.page(`window.atelier.ds.importer(${chemin(nom)}).then((r) => (r.ok ? { ...r, sds: [...r.sds] } : r))`);
    expect(await importer('p_3.sds')).toEqual({
      ok: true,
      projet: { format: 'takotakt-ds', version: 7, fichier: 'p_3.sds', nom: 'Projet 3' },
      sds: [...Buffer.from('FAUX Projet 3')],
      // Il ne nomme aucun son du Lab.
      sons: {},
    });
    expect(await importer('casse.sds')).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await app.page(`window.atelier.ds.importer('/etc/hosts')`)).toMatchObject({ ok: false, raison: 'refuse' });

    // Tout importer d'un coup, et retirer la carte pendant ce temps.
    await app.page(`(() => {
      window.finis = 0;
      window.lots = window.atelier.ds.cartes().then(([c]) => Promise.all(
        c.fichiers.map((f) => window.atelier.ds.importer(f.chemin).then((r) => (window.finis++, r.ok ? 'ok' : r.raison)))));
    })()`);
    await app.quand('window.finis >= 2');
    rmSync(volumes, { recursive: true });
    const bilan = await app.page<string[]>('window.lots');
    expect(bilan).toHaveLength(41);
    for (const b of bilan) expect(['ok', 'absent', 'illisible']).toContain(b);
    expect(bilan).toContain('absent');
    expect(await app.page('window.atelier.ds.cartes()')).toEqual([]);
    expect(await app.page('document.documentElement.dataset.moteur')).toBe('pret');
    // Aucune copie ne reste dans les données de l'app.
    expect(readdirSync(join(app.dossier, 'donnees')).filter((n) => n.startsWith('atelier-import'))).toEqual([]);
  });
});
