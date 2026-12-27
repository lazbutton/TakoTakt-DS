// Ce qui casse, avec le vrai moteur (S42) : le moteur tué pendant qu'on joue, la carte retirée, des fichiers abîmés
// (.atelier, .sds, « Mes sons »), un projet énorme. L'app le dit, garde le projet, et joue encore.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { CLE_EXPERT } from '../../src/interface/etat/modes.svelte';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { type Operation, type Projet } from '../../src/modele';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  FICHIER_DEMO,
  importer,
  laDemo,
  MELODIE,
  MUETTE,
  partir,
  projetFait,
  projetNu,
  regle,
  SONNE,
  s,
  toutFermer,
  type Parcours,
} from './parcours';

afterEach(toutFermer);

/** Tue ce processus-là ; jamais « 0 », qui serait tout le groupe de l'essai. */
function tuer(pid: number | null): void {
  if (pid === null || pid <= 1) throw new Error('pas de moteur à tuer');
  process.kill(pid, 'SIGKILL');
}
const pidDuMoteur = async (p: Parcours): Promise<number | null> =>
  ((await p.app.demander({ faire: 'etat' })) as { moteur: { pid: number | null } }).moteur.pid;
const annonce = (texte: string): string => `document.body.innerText.includes(${s(texte)})`;

describe('le moteur et la carte', () => {
  it('le moteur tué sous une note tenue : elle ne revient pas toute seule', async () => {
    const p = await partir('note-tuee', { projet: projetNu() });
    const la = (quoi: string): Promise<unknown> =>
      p.app.page(`window.dispatchEvent(new KeyboardEvent('${quoi}', { code: 'KeyA', key: 'a', bubbles: true }))`);
    await la('keydown');
    await p.sonne(ACCORDS, 5);
    tuer(await pidDuMoteur(p));
    await p.attendre('reparti', annonce(COQUE.moteur.reparti));
    await la('keyup');
    await p.oublier();
    await la('keydown');
    await p.sonne(ACCORDS, 5);
    await la('keyup');
    await p.tait(ACCORDS, 3);
  });

  it('la carte retirée pendant que le projet importé joue : il joue toujours, s’enregistre et s’exporte', async () => {
    const p = await partir('carte-retiree');
    await importer(p);
    await p.lire();
    await p.sonne(BATTERIE, 20);
    rmSync(join(p.dossier, 'volumes', 'R4'), { recursive: true });
    await p.releves(30);
    for (const t of [ACCORDS, BASSE, BATTERIE]) await p.sonne(t, 20);
    await p.enregistrer('sans carte');
    const wav = join(p.dossier, 'sans carte.wav');
    await p.app.demander({ faire: 'dialogues', chemins: [wav] });
    await p.toucher(CADRE.barre.exporter);
    await p.attendre('où', `document.querySelector('[data-chemin]')?.innerText !== ''`);
    await p.app.page(
      `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.changer)}).click()`,
    );
    await p.attendre('le fichier choisi', `document.querySelector('[data-chemin]').title === ${s(wav)}`);
    await p.app.page(
      `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.exporter)}).click()`,
    );
    // Joué par l'Atelier (S217), un morceau de 3 min 37 se rend en une minute, contre sept secondes à la console.
    await p.attendre('l’export', annonce(CADRE.annonces.exporte('sans carte.wav')), 240_000);
    expect(readFileSync(wav).length).toBeGreaterThan(1_000_000);
    await p.app.demander({ faire: 'menu', id: 'importer' });
    await p.attendre('pas de carte', annonce(REPRENDRE.pasDeCarte));
    await p.sansReproche();
  }, 360_000);
});

describe('des fichiers abîmés', () => {
  it('.atelier : chacun est refusé avec ses mots, et le projet ouvert joue encore', async () => {
    const p = await partir('abimes');
    await importer(p);
    const bon = await p.enregistrer('Bon');
    const dit = CADRE.projets;
    const objet = JSON.parse(bon.texte) as Record<string, unknown>;
    const cas: [nom: string, contenu: string | Uint8Array, mots: string][] = [
      ['vide', '', dit.illisible],
      ['coupe', bon.texte.slice(0, bon.texte.length / 2), dit.illisible],
      ['binaire', new Uint8Array(readFileSync(FICHIER_DEMO)), COQUE.fichiers.lecture],
      ['liste', '[1, 2, 3]', dit.format],
      ['nul', 'null', dit.format],
      ['autre', '{"format": "autre chose", "version": 1}', dit.format],
      ['futur', JSON.stringify({ ...objet, version: 99 }), dit.version],
      ['pistes', JSON.stringify({ ...objet, pistes: 'aucune' }), dit.contenu],
      ['trop', JSON.stringify({ ...objet, pistes: Array(6).fill({}) }), dit.contenu],
      ['valeur', bon.texte.replace(/"morceau\.tempo": ?[\d.]+/, '"morceau.tempo": "vite"'), dit.contenu],
      ['profond', `${'['.repeat(200_000)}${']'.repeat(200_000)}`, dit.illisible],
    ];
    await p.lire();
    for (const [nom, contenu, mots] of cas) {
      const chemin = join(p.dossier, `${nom}.atelier`);
      writeFileSync(chemin, contenu);
      await p.app.demander({ faire: 'dialogues', chemins: [chemin] });
      await p.touche('o', { metaKey: true });
      await p.attendre(`${nom} : ${mots}`, annonce(mots), 15_000);
      await p.toucher(CADRE.annonces.fermer);
      await p.attendre('annonce fermée', `!(${annonce(mots)})`);
    }
    // Rien n'a bougé : le même projet, qui joue.
    await p.attendre('le titre', `window.bouton(${s(CADRE.barre.projet('Bon'))}) !== undefined`);
    await p.sonne(BATTERIE, 20);
    expect((await p.enregistrer('Bon encore')).texte).toBe(bon.texte);
    await p.sansReproche();
  });

  it('un projet dont le .sds embarqué est abîmé s’ouvre, l’app le dit, et le côté Atelier joue', async () => {
    const demo = laDemo();
    const origine = demo.origine;
    if (origine === null) throw new Error('la démo vient de la DS');
    const atelier: Projet = projetFait(demo, [regle(BASSE, 'piste.cote', 1)]);
    // Il commence comme un .sds, et s'arrête aussitôt : l'app ne peut pas le savoir, le moteur si.
    const abime = Buffer.from(origine.sds, 'base64').subarray(0, 99).toString('base64');
    const p = await partir('sds-embarque', { projet: { ...atelier, origine: { ...origine, sds: abime } } });
    await p.attendre('c’est dit', annonce(CADRE.annonces.projetDs));
    await p.lire();
    await p.sonne(BASSE, 20);
    expect(p.app.journal()).not.toMatch(/Uncaught/);
  });

  it('.sds : vides, coupés, retournés ; la liste les dit illisibles et les autres s’importent', async () => {
    const demo = readFileSync(FICHIER_DEMO);
    const retourne = Buffer.from(demo).reverse();
    const carte: Record<string, Uint8Array | string> = {
      'demo.sds': demo,
      'vide.sds': '',
      'entete.sds': demo.subarray(0, 8),
      'moitie.sds': demo.subarray(0, demo.length >> 1),
      'presque.sds': demo.subarray(0, demo.length - 1),
      'retourne.sds': retourne,
      'enorme.sds': Buffer.concat([demo, Buffer.alloc(3 << 20)]),
      '._demo.sds': 'un fichier de macOS',
    };
    const p = await partir('sds-abimes', { carte });
    await p.app.demander({ faire: 'menu', id: 'importer' });
    const ligne = `[...document.querySelectorAll('[data-feuille] [role=option]')]`;
    await p.attendre('sept lignes', `${ligne}.length === 7`);
    await p.attendre(
      'toutes lues',
      `${ligne}.every((l) => !l.innerText.split(/\\s+/).includes(${s(REPRENDRE.enLecture)}))`,
    );
    await p.photo('liste');
    const lisibles = await p.app.page<number>(
      `${ligne}.filter((l) => !l.innerText.includes(${s(REPRENDRE.illisible)})).length`,
    );
    expect(lisibles).toBe(1);
    await p.app.page(`${ligne}.find((l) => !l.innerText.includes(${s(REPRENDRE.illisible)})).click()`);
    await p.toucher(REPRENDRE.reprendre);
    await p.attendre('repris', `document.querySelector('[data-feuille]') === null`);
    expect(readdirSync(p.carte).sort()).toEqual(Object.keys(carte).sort());
    await p.sansReproche();
  });

  it('« Mes sons » abîmés : la feuille des sons s’ouvre avec les autres', async () => {
    const p = await partir('mes-sons');
    for (const abime of ['pas du JSON', '{"a": 1}', '[{"nom": 3}, null, 7]', '[[]]']) {
      await p.app.page(`localStorage.setItem('mes-sons', ${s(abime)})`);
      // « Changer » n'est qu'à Expert (S220) ; le réglage est à l'app et se relit au rechargement.
      await p.app.page(`localStorage.setItem(${s(CLE_EXPERT)}, 'oui')`);
      // « location.reload() » est refusé (will-navigate) : c'est le débogueur qui recharge. La marque part avec la page :
      // sans elle, c'est encore l'ancienne, « prête », qui répondrait.
      await p.app.page('void (window.avant = true)');
      await p.app.demander({ faire: 'commande', nom: 'Page.reload', parametres: {} });
      for (;;) {
        // Une évaluation partie pendant le rechargement peut rester sans réponse : on ne l'attend pas.
        const sonde = p.app.page(`window.avant === undefined && document.documentElement.dataset.moteur === 'pret'`);
        const la = await Promise.race([
          sonde.catch(() => false),
          new Promise((ok) => setTimeout(() => ok(false), 500)),
        ]);
        if (la === true) break;
        await new Promise((suite) => setTimeout(suite, 50));
      }
      const changer = `[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === ${s(FENETRE.dock.changer)})`;
      await p.app.quand(`${changer} !== undefined`);
      // Au premier chargement, le départ couvre le dock : Échap le referme (rechargée, l'app ne le remontre pas).
      await p.app.page(
        `document.querySelector('[data-feuille]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
      );
      await p.app.quand(`document.querySelector('[data-feuille]') === null`);
      await p.app.page(`${changer}.click()`);
      await p.app.quand(`document.querySelectorAll('[data-feuille] [data-son]').length > 5`);
    }
    expect(p.app.journal()).not.toMatch(/Uncaught/);
  });
});

/** Les réglages de la voix qu'un pas peut verrouiller, le volume mis à part. */
const VERROUILLABLES = REGLAGES.filter(
  (r) => r.portee === 'son' && r.seVerrouille && !r.retire && r.id !== 'ampli.volume' && r.module !== 'suiveur',
);
/** Tant de verrous sur cette piste, sur ses 64 pas ; à la valeur qu'a déjà le réglage : ils ne changent rien au son. */
const verrous = (tranche: number, parPas: number): Operation => ({
  op: 'poser_pas',
  tranche,
  rang: 0,
  pas: Array.from({ length: 64 }, () => ({
    reglages: {},
    verrous: Object.fromEntries(VERROUILLABLES.slice(0, parPas).map((r) => [r.id, r.defaut])),
  })),
});

describe('un projet énorme', () => {
  // Défaut : le moteur garde 8 192 verrous par morceau (sequence/morceau.h, VERROUS). Au-delà, « verrouiller » rend faux,
  // et lien/moteur.cpp ne le dit pas à l'app (dans un projet entier comme en réglant) : un pas joue sans son verrou.
  it('au-delà de 8 192 verrous, tout se joue, ou l’app le dit', async () => {
    expect(VERROUILLABLES.length).toBeGreaterThan(43);
    const p = await partir('verrous', {
      projet: projetNu(
        ...[ACCORDS, BASSE, ARPEGE].map((t) => verrous(t, 43)),
        regle(MELODIE, 'env_ampli.relache', 5),
        regle(MELODIE, 'pas.actif', 1, 0),
        regle(MELODIE, 'pas.actif', 1, 8),
        { op: 'verrouiller', tranche: MELODIE, pas: 8, cible: 'ampli.volume', valeur: 0 },
      ),
    });
    await p.lire();
    expect(await p.crete(MELODIE, 0.2, 0.9)).toBeGreaterThan(SONNE);
    const huit = await p.crete(MELODIE, 8.2, 8.9);
    const erreurs = await p.recus('erreur');
    expect(huit < MUETTE || erreurs.length > 0).toBe(true);
  });
});
