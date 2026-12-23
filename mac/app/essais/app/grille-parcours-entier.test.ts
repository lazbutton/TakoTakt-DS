// Le parcours entier dans la nouvelle fenêtre, avec le vrai moteur (S82) : de la carte de la DS au WAV du morceau entier.
// Un geste dans chaque lieu et chaque page, simple puis complet ; le projet enregistré dit chacun ; l'app fermée, une autre
// le rouvre des derniers morceaux, retrouve où l'on en était, et l'exporte octet pour octet comme le rend le moteur. Le
// pendant de parcours-projet.test.ts, qui reste à l'ancienne interface.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { ROULEAU } from '../../src/interface/textes/composer-complet';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { JOUER } from '../../src/interface/textes/jouer';
import { JOUER_COMPLET } from '../../src/interface/textes/jouer-complet';
import { MIXER } from '../../src/interface/textes/mixer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { EFFETS_SCULPTER } from '../../src/interface/textes/sculpter-mouvement';
import { SONS_COMPLET } from '../../src/interface/textes/sons-complet';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { lireProjet, valeurDe, type Projet } from '../../src/modele';
import { auDepart, type Grille } from './grille';
import { MOTEUR } from './lancer';
import { ACCORDS, ARPEGE, BASSE, BATTERIE, ECHO, enTrames, GENERAL, laDemo, MELODIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
/** Combien de cases allumées dans la grille du mode simple. */
const ALLUMES = `document.querySelectorAll('[role=application] [role=button][aria-pressed=true]').length`;
const feuille = (g: Grille, nom: string | null): Promise<unknown> =>
  g.attendre(`la feuille ${nom}`, `(${q('[data-feuille]')}?.dataset.feuille ?? null) === ${s(nom)}`);
/** Clique le premier élément de ce sélecteur. */
const cliquer = async (g: Grille, selecteur: string): Promise<void> => {
  await g.attendre(selecteur, `${q(selecteur)} !== null`);
  await g.app.page(`${q(selecteur)}.click()`);
};
/** Un choix d'un menu ouvert. */
const choisir = async (g: Grille, nom: string): Promise<void> => {
  const option = `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim().split('\\n')[0] === ${s(nom)})`;
  await g.attendre(`« ${nom} » au menu`, `${option} !== undefined`);
  await g.app.page(`${option}.click()`);
};
/** Une page de Sculpter, par son étage du fil. */
const etage = async (g: Grille, nom: string, page: string): Promise<void> => {
  await g.app.page(
    `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(nom)})).click()`,
  );
  await g.attendre(`la page ${page}`, `${q('.sculpter')}?.dataset.page === ${s(page)}`);
};
/** Les pas qui jouent dans une piste : pour la batterie, toutes ses frappes. */
const pasQuiJouent = (p: Projet, t: number): number =>
  t === BATTERIE
    ? (p.pistes[t]?.futs ?? []).flatMap((f) => f.frappes).filter((x) => x.reglages['frappe.actif'] === 1).length
    : (p.pistes[t]?.pas ?? []).filter((x) => x.reglages['pas.actif'] === 1).length;

it('de la carte au WAV du morceau entier : un geste dans chaque lieu, fermer, rouvrir', async () => {
  const g = await auDepart('grille-entier');
  const { app } = g;
  const donnees = join(app.dossier, 'donnees');
  const demo = laDemo();
  /** Ce que chaque réglage doit valoir dans le fichier. */
  const regles: { tranche: number; rang: number; id: IdReglage; valeur: number }[] = [];
  const regler = async (tranche: number, id: IdReglage, ...touches: string[]): Promise<void> => {
    regles.push({ tranche, rang: 0, id, valeur: await g.regler(id, ...touches) });
  };

  // Le départ, la carte, la reprise.
  await feuille(g, 'depart');
  await g.attendre('la carte', `document.body.innerText.includes(${s(DEPART.reprendre.carte(1))})`);
  await g.toucher(DEPART.reprendre.titre);
  await g.toucher(REPRENDRE.reprendre);
  await feuille(g, null);
  await g.attendre('Composer', `${q('.fenetre')}.dataset.lieu === 'composer'`);

  // --- Simple -------------------------------------------------------------------------------------------------------
  // Composer : dans chacune des cinq pistes, un pas éteint s'allume ; là où tout joue déjà, un pas s'éteint.
  const ecarts = new Map<number, number>();
  for (const piste of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) {
    await g.choisir(piste);
    const avant = await g.app.page<number>(ALLUMES);
    const [nom, plus] = await g.attendre<[string, number]>(
      `une case, piste ${piste}`,
      `(() => {
        const cases = [...document.querySelectorAll('[role=application] [role=button]')];
        const de = (k) => cases.filter((e) => window.nom(e).endsWith(', pas ' + k));
        for (let k = 1; k <= 16; k++) if (de(k).length > 0 && de(k).every((e) => e.ariaPressed === 'false')) return [window.nom(de(k)[0]), 1];
        const e = cases.find((x) => x.ariaPressed === 'true');
        return e && [window.nom(e), -1];
      })()`,
    );
    await g.toucher(nom);
    await g.attendre(`${nom} a changé`, `Math.sign(${ALLUMES} - ${avant}) === ${plus}`);
    ecarts.set(piste, plus);
  }
  await g.photo('composer');
  // Les accords : le deuxième devient le sixième degré.
  await app.page(
    `[...document.querySelectorAll('main button')].filter((b) => /^Accord .*, /.test(window.nom(b)))[1].click()`,
  );
  await g.attendre('les accords', `${q('.fenetre')}.dataset.lieu === 'accords'`);
  await g.toucher(
    await app.page<string>(
      `[...document.querySelectorAll('main button')].map(window.nom).find((n) => /, vi : /.test(n))`,
    ),
  );
  await g.photo('accords');
  // La feuille des sons : un autre son pour l'Arpège.
  await g.choisir(ARPEGE);
  await g.toucher(FENETRE.dock.changer);
  await feuille(g, 'sons');
  await cliquer(g, '[data-feuille] [data-son]');
  const son = await app.page<string>(`${q('[data-feuille] [data-son]')}.dataset.son`);
  await app.page(
    `[...document.querySelectorAll('[data-feuille] button')].findLast((b) => b.innerText.trim() === ${s(SONS_FEUILLE.choisir)}).click()`,
  );
  await feuille(g, null);
  // Le dock et la barre : une macro, le tempo.
  await g.choisir(BASSE);
  await regler(BASSE, 'macro.valeur', 'PageUp', 'ArrowUp');
  const barreTempo = 'header [aria-label="Tempo"]';
  await g.touche('ArrowUp', {}, barreTempo);
  const tempo = Number(await app.page(`${q(barreTempo)}.getAttribute('aria-valuenow')`));
  expect(tempo).toBeGreaterThan(124);
  // Jouer : une scène de plus, où la mélodie change ; un effet du live, tenu puis lâché, n'écrit rien.
  await g.lieu('jouer');
  const scenes = (): Promise<number> => app.page(`document.querySelectorAll('[data-scene] .nom').length`);
  const deja = await scenes();
  await g.toucher(JOUER.scenes.ajouter);
  await g.attendre('la scène ajoutée', `document.querySelectorAll('[data-scene] .nom').length === ${deja + 1}`);
  const laCase = `[...document.querySelectorAll('[role=button]')].find((b) => window.nom(b).startsWith('Mélodie dans la scène ${deja + 1}, '))`;
  const jouait = await app.page<string>(`${laCase}.ariaPressed`);
  await app.page(`${laCase}.click()`);
  await g.attendre('la case a changé', `${laCase}.ariaPressed !== ${s(jouait)}`);
  await g.photo('jouer');

  // --- Complet ------------------------------------------------------------------------------------------------------
  await g.mode('complet');
  // Le rouleau : toutes les notes de la mélodie prennent un verrou.
  await g.lieu('composer', 'composer-complet');
  await g.choisir(MELODIE);
  await g.touche('a', { metaKey: true }, `[aria-label=${s(ROULEAU.rouleau('Mélodie'))}]`);
  await g.touche('PageDown', {}, '.verrou [data-reglage="filtre1.coupure"] [tabindex]');
  await g.photo('composer-complet');
  // Le déroulé : la scène choisie s'allonge.
  await g.lieu('jouer', 'jouer-complet');
  const choisie = Number(await app.page(`${q('[data-scene-choisie]')}.dataset.sceneChoisie`));
  await g.toucher(JOUER_COMPLET.scene.plus);
  await g.photo('jouer-complet');
  // Sculpter : chaque page, sur la Basse passée à l'Atelier.
  await g.lieu('sculpter');
  await g.toucher('Basse');
  await app.page(
    `[...document.querySelectorAll('.sculpter [role=radio]')].find((b) => /ATELIER/i.test(b.innerText)).click()`,
  );
  const E = SCULPTER.fil.etages;
  await etage(g, E.essentiel, 'essentiel');
  await regler(BASSE, 'filtre1.reso', 'PageUp');
  await etage(g, E.source, 'source');
  await regler(BASSE, 'osc1.fin', 'PageUp');
  await etage(g, E.filtres, 'filtres');
  await regler(BASSE, 'filtre1.coupure', 'PageDown', 'ArrowDown');
  await etage(g, E.mouvement, 'mouvement');
  await regler(BASSE, 'lfo1.phase', 'PageUp');
  await etage(g, E.effets, 'effets');
  await g.toucher(EFFETS_SCULPTER.choisir(1));
  await choisir(g, 'Chorus');
  await regler(BASSE, 'chorus.retour', 'PageUp');
  await g.photo('effets');
  await g.toucher('Batterie');
  await app.page(
    `[...document.querySelectorAll('.sculpter [role=radio]')].find((b) => /ATELIER/i.test(b.innerText)).click()`,
  );
  await cliquer(g, `[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`);
  await g.attendre('le fût', `${q('.sculpter')}.dataset.page === 'fut'`);
  // Un fût de la DS n'a pas les rangées d'un fût neuf : son premier réglage, quel qu'il soit.
  const duFut = await app.page<IdReglage>(
    `${q('.sculpter .page [data-reglage] [tabindex]')}.closest('[data-reglage]').dataset.reglage`,
  );
  await regler(BATTERIE, duFut, 'PageDown');
  await g.photo('fut');
  // Les sons en grand : un son écouté, puis laissé ; rien n'en reste.
  await g.toucher('Mélodie');
  await g.toucher(SCULPTER.tete.croiser);
  await feuille(g, 'sons-complet');
  await g.photo('sons-complet');
  await g.toucher(SONS_COMPLET.fermer);
  await feuille(g, null);
  // Mixer : le fader de l'Écho, l'Arpège coupé.
  await g.lieu('mixer');
  await g.touche('PageDown', {}, `[aria-label=${s(MIXER.tranche.fader('Écho'))}]`);
  await g.toucher(MIXER.tranche.couper('Arpège'));
  await g.photo('mixer');

  // Lire, ici, lit le morceau : tout s'entend, sauf ce qu'on a coupé.
  await g.lire();
  await g.attendre('le morceau', `window.recus.some((m) => m.type === 'deroule' && m.lecture === 1)`);
  await g.sonne(ACCORDS, 20);
  await g.sonne(GENERAL, 20);
  await g.tait(ARPEGE, 30);
  await g.arreter();

  // Ce qui est écrit est ce qu'on a fait.
  const { chemin, projet, texte } = await g.enregistrer('Entier');
  const v = (tranche: number, id: IdReglage, rang = 0): number => valeurDe(projet, { tranche, rang, id });
  for (const [piste, plus] of ecarts)
    expect(Math.sign(pasQuiJouent(projet, piste) - pasQuiJouent(demo, piste)), `piste ${piste}`).toBe(plus);
  for (const r of regles) expect(v(r.tranche, r.id, r.rang), r.id).toBeCloseTo(r.valeur, 2);
  expect(v(255, 'accord.fondamentale', 1)).not.toBe(
    valeurDe(demo, { tranche: 255, rang: 1, id: 'accord.fondamentale' }),
  );
  expect(v(255, 'morceau.tempo')).toBeCloseTo(tempo, 5);
  expect(projet.pistes[ARPEGE]?.son.origine).toBe(son);
  expect(v(255, 'morceau.nb_scenes')).toBe(deja + 1);
  expect(v(255, 'scene.melodie', deja)).toBe(jouait === 'true' ? 0 : 1);
  expect(v(255, 'scene.cycle', choisie)).toBeGreaterThan(
    valeurDe(demo, { tranche: 255, rang: choisie, id: 'scene.cycle' }),
  );
  expect(projet.pistes[MELODIE]?.pas.some((p) => 'filtre1.coupure' in p.verrous)).toBe(true);
  expect(projet.pistes[BASSE]?.effets[0]?.sorte).toBe('chorus');
  expect(v(ECHO, 'tranche.volume')).toBeLessThan(0);
  expect(v(ARPEGE, 'tranche.muet')).toBe(1);
  await g.sansReproche();

  // Enregistré, l'app se ferme sans rien demander. Une autre, sur les mêmes données : le départ, puis le morceau, là où on
  // l'a laissé (Mixer, en complet) ; réécrit, ce sont les mêmes octets.
  void app.demander({ faire: 'quitter' }).catch(() => undefined);
  expect(await app.fin).toBe(0);
  const h = await auDepart('grille-entier-rouvert', { env: { ATELIER_DONNEES: donnees } });
  await feuille(h, 'depart');
  await h.toucher(DEPART.ouvrirLe('Entier'));
  await feuille(h, null);
  await h.attendre('Mixer', `${q('.fenetre')}.dataset.lieu === 'mixer'`);
  expect(await h.ou()).toEqual({ lieu: 'mixer', mode: 'complet', feuille: null });
  await h.lieu('sculpter');
  // La piste, et la page où l'on était pour un instrument.
  expect(
    await h.app.page(`[...document.querySelectorAll('.sculpter button[aria-pressed=true]')].map(window.nom)[0]`),
  ).toBe('Mélodie');
  expect(await h.app.page(`${q('.sculpter')}.dataset.page`)).toBe('effets');
  await h.lieu('mixer');
  expect((await h.enregistrer('Entier bis')).texte).toBe(texte);

  // Exporter le morceau entier : le fichier est celui que rend le moteur, octet pour octet ; puis ses pistes.
  await h.touche('e', { metaKey: true });
  await feuille(h, 'exporter');
  await h.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
  const exporter = (): Promise<unknown> =>
    h.app.page(
      `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.exporter)}).click()`,
    );
  const annonce = (texte_: string): Promise<unknown> =>
    h.attendre(
      `« ${texte_} »`,
      `document.body.innerText.includes(${s(texte_)}) && ${q('[data-feuille]')} === null`,
      1_200_000,
    );
  await exporter();
  await annonce(CADRE.annonces.exporte('Entier bis.wav'));
  const wav = readFileSync(join(donnees, 'TakoTakt', 'Entier bis.wav'));
  const reference = join(h.dossier, 'reference.wav');
  const r = spawnSync(MOTEUR, ['--rendre', '-', reference, '--messages', '--deroule'], {
    input: enTrames(lireProjet(readFileSync(chemin, 'utf8'))),
    encoding: 'utf8',
    maxBuffer: 1 << 24,
  });
  expect([r.status, r.stderr]).toEqual([0, '']);
  expect(wav.length).toBeGreaterThan(1_000_000);
  expect(wav.equals(readFileSync(reference))).toBe(true);
  const pistes = join(h.dossier, 'pistes');
  await h.touche('e', { metaKey: true });
  await feuille(h, 'exporter');
  await cliquer(h, '[data-choix=pistes]');
  await h.app.demander({ faire: 'dialogues', chemins: [pistes] });
  await h.app.page(
    `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.changer)}).click()`,
  );
  await h.attendre('le dossier', `${q('[data-chemin]')}.innerText.includes('pistes')`);
  await exporter();
  await annonce(CADRE.annonces.pistesExportees('pistes'));
  const noms = readdirSync(pistes).sort();
  // L'Arpège, coupé, n'y est pas ; les retours qui sonnent, si.
  expect(noms.filter((n) => /^[1-5]/.test(n))).toEqual([
    '1 Accords.wav',
    '2 Basse.wav',
    '4 Mélodie.wav',
    '5 Batterie.wav',
  ]);
  expect(noms.length).toBeGreaterThan(4);
  await h.sansReproche();
}, 1_500_000);
