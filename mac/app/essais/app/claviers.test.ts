// Jouer à la main avec le vrai moteur, sans carte son ni port MIDI : une phrase jouée au clavier du Mac pendant la
// lecture se retrouve dans les pas, au pas où elle s'est entendue, et s'annule d'un coup ; l'horloge se choisit.
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { MsgNoteJouee } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { IMPORTER } from '../../src/interface/textes/importer';
import { auMorceau, lireProjet, valeurDe, type Projet } from '../../src/modele';
import { lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

const DEMO = join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds');
const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const MELODIE = 3;
const s = JSON.stringify;

const ouvertes: Lancee[] = [];
afterEach(() => {
  for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
});

describe('les claviers et la capture', () => {
  it('une phrase jouée pendant la lecture se retrouve dans les pas', async () => {
    const dossier = join(BUILD, `projets-claviers-${process.pid}`);
    rmSync(dossier, { recursive: true, force: true });
    const projets = join(dossier, 'volumes', 'R4', 'takotakt', 'projets');
    mkdirSync(projets, { recursive: true });
    copyFileSync(DEMO, join(projets, 'demo.sds'));
    const app = lancerApp('claviers', { ATELIER_RESTE: '1', ATELIER_VOLUMES: join(dossier, 'volumes') });
    ouvertes.push(app);
    await app.resultat();
    await montrerLInterface(app, 'ancienne');
    await app.page(`(() => {
      window.recus = [];
      window.atelier.moteur.recevoir((lot) => window.recus.push(...lot));
      window.boutons = (nom) => [...document.querySelectorAll('button')].filter(
        (b) => (b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0]) === nom);
      window.bouton = (nom) => window.boutons(nom).find((b) => !b.disabled);
      window.touche = (quoi, code, plus) => window.dispatchEvent(
        new KeyboardEvent(quoi, { code, key: code.at(-1).toLowerCase(), bubbles: true, ...plus }));
    })()`);
    const toucher = async (nom: string): Promise<void> => {
      await app.quand(`window.bouton(${s(nom)}) !== undefined`);
      await app.page(`window.bouton(${s(nom)}).click()`);
    };
    const photo = (nom: string): Promise<unknown> =>
      app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
    /** Le projet, tel qu'il s'enregistre. */
    const enregistrer = async (nom: string): Promise<Projet> => {
      const chemin = join(dossier, `${nom}.atelier`);
      await app.demander({ faire: 'dialogues', chemins: [chemin] });
      await app.page(`window.touche('keydown', 'KeyS', { metaKey: true, shiftKey: true })`);
      await app.quand(`document.body.innerText.includes(${s(CADRE.annonces.enregistre(nom))})`);
      return lireProjet(readFileSync(chemin, 'utf8'));
    };

    await toucher(CADRE.pistes.importer);
    await toucher(IMPORTER.importer(1));
    await app.quand(`document.body.innerText.includes(${s(CADRE.barre.deLaDs)})`);
    await app.page(`[...document.querySelectorAll('button')].find((b) => /^Mélodie/.test(b.innerText.trim())).click()`);
    const avant = await enregistrer('avant');
    expect(await app.page(`window.boutons(${s(CLAVIERS.capturer)}).map((b) => b.disabled)`)).toEqual([true]);
    // Le pas le plus proche, swing compris : la démo est à 51 %, un pas impair y tombe un peu tard, et la frontière
    // entre deux pas est à 0,51, pas à 0,5. La première touche tombe souvent juste là (vers 2,5).
    const swing = valeurDe(avant, auMorceau('morceau.swing'));
    const pasDe = (place: number): number => Math.floor(place + 1 - swing / 100);

    // Quatre notes, chacune quand la lecture passe un pas ; c'est le moteur qui dit où elles sont tombées. La
    // suivante attend d'être deux pas après celle-ci, où qu'elle soit tombée : un pas ne garde qu'une note, et
    // la phrase reste courte même quand la machine traîne (la capture ne garde qu'un tour de motif).
    await toucher(CADRE.barre.lire);
    let apresLe = 2;
    for (const [i, code] of ['KeyA', 'KeyD', 'KeyG', 'KeyK'].entries()) {
      await app.quand(
        `window.recus.some((m) => m.type === 'position' && m.lecture === 1 && m.pas_morceau > ${apresLe})`,
      );
      await app.page(`window.touche('keydown', ${s(code)})`);
      await app.quand(`window.recus.filter((m) => m.type === 'note_jouee' && m.velocite > 0).length === ${i + 1}`);
      await app.page(`window.touche('keyup', ${s(code)})`);
      const ici = await app.page<number>(
        `window.recus.filter((m) => m.type === 'note_jouee' && m.velocite > 0).at(-1).pas_morceau`,
      );
      apresLe = pasDe(ici) + 1.6;
    }
    await app.quand(`window.recus.filter((m) => m.type === 'note_jouee').length === 8`);
    await photo('a-capturer');
    await toucher(CLAVIERS.capturer);
    await app.quand(`window.bouton(${s(CLAVIERS.capturer)}) === undefined`);
    await photo('capture');
    await toucher(CADRE.barre.arreter);

    const jouees = (await app.page<MsgNoteJouee[]>(`window.recus.filter((m) => m.type === 'note_jouee')`)).filter(
      (m) => m.velocite > 0,
    );
    expect(jouees.map((m) => [m.tranche, m.note, m.midi, m.lecture])).toEqual(
      [60, 64, 67, 72].map((n) => [MELODIE, n, 0, 1]),
    );
    const apres = await enregistrer('apres');
    const longueur = valeurDe(apres, { tranche: MELODIE, rang: 0, id: 'motif.longueur' });
    const plus =
      12 * valeurDe(apres, { tranche: MELODIE, rang: 0, id: 'motif.octave' }) +
      valeurDe(apres, { tranche: MELODIE, rang: 0, id: 'motif.transposition' });
    for (const m of jouees) {
      const rang = pasDe(m.pas_morceau) % longueur;
      expect(valeurDe(apres, { tranche: MELODIE, rang, id: 'pas.actif' }), `le pas ${rang}`).toBe(1);
      expect(valeurDe(apres, { tranche: MELODIE, rang, id: 'pas.note' }), `le pas ${rang}`).toBe(m.note - plus);
    }
    await toucher(CADRE.barre.annuler);
    expect((await enregistrer('annule')).pistes).toEqual(avant.pistes);

    // L'horloge : EXT s'enregistre ; sans horloge, la lecture part quand même.
    await toucher(CLAVIERS.horloge.interne);
    await app.quand(`window.bouton(${s(CLAVIERS.horloge.aucune)}) !== undefined`);
    await photo('ext');
    expect(valeurDe(await enregistrer('ext'), auMorceau('morceau.horloge'))).toBe(1);
    await app.page('void (window.recus.length = 0)');
    await toucher(CADRE.barre.lire);
    await app.quand(`window.recus.some((m) => m.type === 'position' && m.lecture === 1 && m.pas_morceau > 1)`);
    await toucher(CLAVIERS.horloge.aucune);
    await app.quand(`window.bouton(${s(CLAVIERS.horloge.interne)}) !== undefined`);
    rmSync(dossier, { recursive: true, force: true });
  });
});
