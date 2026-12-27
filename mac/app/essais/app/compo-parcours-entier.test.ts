// Le parcours entier dans la fenêtre à deux modes, avec le vrai moteur (S114) : de la carte de la DS au WAV du morceau
// entier, puis de ses pistes. Un geste dans chaque zone, chaque tiroir et chaque page du son ; une sixième piste ; le
// projet enregistré dit chacun ; l'app fermée, une autre le rouvre des derniers morceaux, retrouve où l'on en était, et
// l'exporte octet pour octet comme le rend le moteur. Le pendant de grille-parcours-entier.test.ts.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ACCORDS as TEXTES_ACCORDS } from '../../src/interface/textes/accords';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { COMPO_SORTIES } from '../../src/interface/textes/compo-sorties';
import { COMPOSER } from '../../src/interface/textes/composer';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { JOUER } from '../../src/interface/textes/jouer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { EFFETS_SCULPTER } from '../../src/interface/textes/sculpter-mouvement';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { lireProjet, valeurDe, type Projet } from '../../src/modele';
import { auDepartDeCompo, lireWav, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { MOTEUR } from './lancer';
import { ACCORDS, ARPEGE, BASSE, BATTERIE, ECHO, enTrames, GENERAL, laDemo, MELODIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

/** La première tranche libre d'un instrument, dans un morceau de la DS. */
const SIXIEME = 8;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const zone = (nom: string, selecteur: string): string => `section[data-zone="${nom}"] ${selecteur}`;
const place = (n: number, selecteur: string): string => zone('pistes', `[data-place="${n}"] ${selecteur}`);
const TIROIR = 'section[data-tiroir]';
/** Les pas de la piste choisie : ceux de la grille, ou les huit lignes d'un kit. */
const PAS = ':is(section[data-zone="grille"], section[data-zone="futs"] [data-piece="lignes"]) [role=application]';
const PADS = `${PAS} [role=button]`;
const allumes = `document.querySelectorAll(${s(`${PADS}[aria-pressed=true]`)}).length`;
/** Les pas qui jouent dans une piste : pour la batterie, toutes ses frappes. */
const pasQuiJouent = (p: Projet, t: number): number =>
  t === BATTERIE
    ? (p.pistes[t]?.futs ?? []).flatMap((f) => f.frappes).filter((x) => x.reglages['frappe.actif'] === 1).length
    : (p.pistes[t]?.pas ?? []).filter((x) => x.reglages['pas.actif'] === 1).length;
/** Le bouton d'une feuille, par son texte. */
const deLaFeuille = (c: Compo, texte: string): Promise<unknown> =>
  c.app.page(
    `[...document.querySelectorAll('[data-feuille] button')].findLast((b) => b.innerText.trim() === ${s(texte)}).click()`,
  );

it('de la carte au WAV du morceau entier et de ses pistes : un geste partout, fermer, rouvrir', async () => {
  const c = await auDepartDeCompo('compo-entier');
  const { app } = c;
  const donnees = join(app.dossier, 'donnees');
  const demo = laDemo();
  /** Ce que chaque réglage doit valoir dans le fichier. */
  const regles: { tranche: number; rang: number; id: IdReglage; valeur: number }[] = [];
  const regler = async (ou: string, tranche: number, id: IdReglage, ...touches: string[]): Promise<void> => {
    const la = `${ou} [data-reglage="${id}"] [tabindex]`;
    for (const t of touches) await c.touche(t, {}, la);
    regles.push({ tranche, rang: 0, id, valeur: Number(await app.page(`${q(la)}.getAttribute('aria-valuenow')`)) });
  };
  const choisir = async (nom: string): Promise<void> => {
    await c.toucher(COMPO_PISTES.choisir(nom));
    await c.attendre(`la grille de ${nom}`, `window.nom(${q(PAS)}) === ${s(COMPOSER.grille(nom))}`);
  };

  // Le départ, la carte, la reprise : le morceau s'ouvre en Compo.
  await c.attendre('la carte', `document.body.innerText.includes(${s(DEPART.reprendre.carte(1))})`);
  await c.toucher(DEPART.reprendre.titre);
  await c.toucher(REPRENDRE.reprendre);
  await c.feuille(null);
  expect(await c.ou()).toMatchObject({ mode: 'compo', tiroir: null });

  // La grille : dans chacune des cinq pistes, un pas éteint s'allume ; là où tout joue déjà, un pas s'éteint.
  const ecarts = new Map<number, number>();
  for (const [piste, nom] of [
    [ACCORDS, 'Chords'],
    [BASSE, 'Bass'],
    [ARPEGE, 'Arp'],
    [MELODIE, 'Melody'],
    [BATTERIE, 'Drums'],
  ] as const) {
    await choisir(nom);
    const avant = await app.page<number>(allumes);
    const [pad, plus] = await c.attendre<[string, number]>(
      `une case, piste ${piste}`,
      `(() => {
        const cases = [...document.querySelectorAll(${s(PADS)})];
        const de = (k) => cases.filter((e) => window.nom(e).endsWith(${s(COMPOSER.case('', 0).slice(0, -1))} + k));
        for (let k = 1; k <= 16; k++) if (de(k).length > 0 && de(k).every((e) => e.ariaPressed === 'false')) return [window.nom(de(k)[0]), 1];
        const e = cases.find((x) => x.ariaPressed === 'true');
        return e && [window.nom(e), -1];
      })()`,
    );
    await c.toucher(pad);
    await c.attendre(`${pad} a changé`, `Math.sign(${allumes} - ${avant}) === ${plus}`);
    ecarts.set(piste, plus);
  }
  await c.photo('grille');

  // Les accords, de la bande au-dessus de la grille : celui de la troisième mesure devient le sixième degré. Un kit n'en
  // joue pas : la mesure regardée se choisit chez lui, et elle suit d'une piste à l'autre.
  await c.toucher(COMPO_GRILLE.mesure(3));
  await choisir('Chords');
  await c.cliquer(zone('grille', '.accords button'));
  await c.attendre('les accords', `${q('section[data-tiroir="accords"]')} !== null`);
  await c.toucher(
    await app.page<string>(
      `[...document.querySelectorAll('${TIROIR} button')].map(window.nom).find((n) => n.includes(${s(TEXTES_ACCORDS.palette.tuile('', 'vi', ''))}))`,
    ),
  );
  await c.photo('accords');
  await c.tiroir(null);

  // La feuille des sons : un autre son pour l'Arpège. Le panneau : une macro de la Basse. La barre : le tempo.
  await choisir('Arp');
  await c.cliquer(zone('grille', '.son'));
  await c.feuille('sons');
  await c.cliquer('[data-feuille] [data-son]');
  const son = await app.page<string>(`${q('[data-feuille] [data-son]')}.dataset.son`);
  await deLaFeuille(c, SONS_FEUILLE.choisir);
  await c.feuille(null);
  await choisir('Bass');
  await regler(zone('son', ''), BASSE, 'macro.valeur', 'PageUp', 'ArrowUp');
  const barreTempo = 'header [aria-label="Tempo"]';
  await c.touche('ArrowUp', {}, barreTempo);
  const tempo = Number(await app.page(`${q(barreTempo)}.getAttribute('aria-valuenow')`));
  expect(tempo).toBeGreaterThan(124);

  // Le son en grand : chaque page, sur la Basse passée à l'Atelier, puis un fût. Tout cela est à Expert (S213).
  await c.expert(true);
  await c.toucher(COMPO_SON.sculpter);
  const aLAtelier = (): Promise<unknown> =>
    app.page(
      `[...document.querySelectorAll('${TIROIR} [role=radio]')].find((b) => /ATELIER/i.test(b.innerText)).click()`,
    );
  await c.attendre('le son en grand', `${q('section[data-tiroir="son"]')} !== null`);
  await aLAtelier();
  const E = SCULPTER.fil.etages;
  await c.etage(E.essentiel, 'essentiel');
  await regler(TIROIR, BASSE, 'filtre1.reso', 'PageUp');
  await c.etage(E.source, 'source');
  await regler(TIROIR, BASSE, 'osc1.fin', 'PageUp');
  await c.etage(E.filtres, 'filtres');
  await regler(TIROIR, BASSE, 'filtre1.coupure', 'PageDown', 'ArrowDown');
  await c.etage(E.mouvement, 'mouvement');
  await regler(TIROIR, BASSE, 'lfo1.phase', 'PageUp');
  await c.etage(E.effets, 'effets');
  await c.toucher(EFFETS_SCULPTER.choisir(1));
  await c.option('Chorus');
  await regler(TIROIR, BASSE, 'chorus.retour', 'PageUp');
  await c.photo('effets');
  await c.toucher(COMPO_PISTES.choisir('Drums'));
  await aLAtelier();
  await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`);
  await c.attendre('le fût', `${q('.sculpter[data-page]')}.dataset.page === 'fut'`);
  // Un fût de la DS n'a pas les rangées d'un fût neuf : son premier réglage, quel qu'il soit.
  const duFut = await app.page<IdReglage>(
    `${q('.sculpter .page [data-reglage] [tabindex]')}.closest('[data-reglage]').dataset.reglage`,
  );
  await regler('.sculpter .page', BATTERIE, duFut, 'PageDown');
  await c.photo('fut');
  await c.tiroir(null);

  // Une sixième piste, une mélodie, et une idée pour elle ; elle change de nom.
  await c.toucher(COMPO_PISTES.ajouter(6));
  await c.feuille('piste');
  await c.cliquer('[data-feuille] [data-sorte="melodie"]');
  await c.feuille(null);
  await c.toucher(COMPOSER.idees);
  await c.attendre('des notes', `${allumes} > 0`);
  const nomDeLaSixieme = await app.page<string>(`${q(place(6, 'b'))}.innerText`);

  // Le mixage : le fader de l'Écho, son retour dans son volet, l'Arpège coupé.
  await c.toucher(COMPO_PISTES.mixage);
  await c.attendre('le mixage', `${q('section[data-tiroir="mixage"]')} !== null`);
  await regler(`${TIROIR} [data-tranche="${ECHO}"]`, ECHO, 'tranche.volume', 'PageDown');
  // Le volet d'un retour n'est qu'à Expert (mac/PLAN-SIMPLE.md, S214).
  await c.expert(true);
  await c.cliquer(`${TIROIR} [data-tranche="${ECHO}"] .nom`);
  const volet = `[aria-label=${s(COMPO_SORTIES.volet('Echo'))}]`;
  await regler(volet, ECHO, 'tranche.largeur', 'PageDown');
  await c.toucher(COMPO_PISTES.couper('Arp'));
  await c.photo('mixage');
  if (await app.page(`${q(volet)} !== null`)) await c.toucher(COMPO_SORTIES.fermer);
  await c.expert(false);
  await c.tiroir(null);

  // Live : une scène de plus, où la mélodie change ; « lire » y lit le morceau. Tout s'entend, la sixième piste comprise,
  // sauf ce qu'on a coupé.
  await c.mode('live');
  const scenes = `document.querySelectorAll('[data-scene] .nom').length`;
  const deja = await app.page<number>(scenes);
  await c.toucher(JOUER.scenes.ajouter);
  await c.attendre('la scène ajoutée', `${scenes} === ${deja + 1}`);
  const laCase = q(`[data-case="${deja}-3"]`);
  const jouait = await app.page<string>(`${laCase}.ariaPressed`);
  await app.page(`${laCase}.click()`);
  await c.attendre('la case a changé', `${laCase}.ariaPressed !== ${s(jouait)}`);
  await c.lire();
  await c.attendre('le morceau', `window.recus.some((m) => m.type === 'deroule' && m.lecture === 1)`);
  await c.sonne(ACCORDS, 20);
  await c.sonne(GENERAL, 20);
  await c.sonne(SIXIEME, 20);
  await c.tait(ARPEGE, 30);
  await c.photo('live');
  await c.arreter();

  // Ce qui est écrit est ce qu'on a fait.
  const { chemin, projet, texte } = await c.enregistrer('Entier');
  const v = (tranche: number, id: IdReglage, rang = 0): number => valeurDe(projet, { tranche, rang, id });
  for (const [piste, plus] of ecarts)
    expect(Math.sign(pasQuiJouent(projet, piste) - pasQuiJouent(demo, piste)), `piste ${piste}`).toBe(plus);
  for (const r of regles) expect(v(r.tranche, r.id, r.rang), r.id).toBeCloseTo(r.valeur, 2);
  const fondamentales = (p: Projet): number[] =>
    [0, 1, 2, 3].map((rang) => valeurDe(p, { tranche: 255, rang, id: 'accord.fondamentale' }));
  expect(fondamentales(projet).filter((f, i) => f !== fondamentales(demo)[i])).toHaveLength(1);
  expect(v(255, 'morceau.tempo')).toBeCloseTo(tempo, 5);
  expect(projet.pistes[ARPEGE]?.son.origine).toBe(son);
  expect(projet.places).toEqual([ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, SIXIEME]);
  expect(pasQuiJouent(projet, SIXIEME)).toBeGreaterThan(0);
  expect(v(255, 'morceau.nb_scenes')).toBe(deja + 1);
  expect(v(255, 'scene.melodie', deja)).toBe(jouait === 'true' ? 0 : 1);
  expect(projet.pistes[BASSE]?.effets[0]?.sorte).toBe('chorus');
  expect(v(ARPEGE, 'tranche.muet')).toBe(1);
  await c.sansReproche();

  // Enregistré, l'app se ferme sans rien demander. Une autre, sur les mêmes données : le morceau, là où on l'a laissé (en
  // Live), sans passer par le départ ; réécrit, ce sont les mêmes octets.
  void app.demander({ faire: 'quitter' }).catch(() => undefined);
  expect(await app.fin).toBe(0);
  const h = await ouvrirCompo('compo-entier-rouvert', PORTABLE, { projet: null, env: { ATELIER_DONNEES: donnees } });
  await h.attendre('Entier, rouvert', `window.bouton(${s(CADRE.barre.projet('Entier'))}) !== undefined`);
  await h.attendre('Live, au retour', `${q('.fenetre')}.dataset.mode === 'live'`);
  expect((await h.enregistrer('Entier bis')).texte).toBe(texte);
  await h.mode('compo');
  expect(await h.app.page(`window.nom(${q(zone('grille', '[role=application]'))})`)).toBe(
    COMPOSER.grille(nomDeLaSixieme),
  );
  // Les pages du son en grand sont à Expert (S213), qu'on a quitté au mixage : la page où l'on était l'attend.
  await h.expert(true);
  await h.app.demander({ faire: 'menu', id: 'sculpter' });
  await h.attendre('la page où l’on était', `${q('.sculpter[data-page]')}?.dataset.page === 'effets'`);
  await h.tiroir(null);

  // Exporter le morceau entier : le fichier est celui que rend le moteur, octet pour octet ; puis ses pistes.
  const annonce = (texte_: string): Promise<unknown> =>
    h.attendre(
      `« ${texte_} »`,
      `document.body.innerText.includes(${s(texte_)}) && ${q('[data-feuille]')} === null`,
      1_200_000,
    );
  await h.touche('e', { metaKey: true });
  await h.feuille('exporter');
  await h.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
  await deLaFeuille(h, EXPORTER.exporter);
  await annonce(CADRE.annonces.exporte('Entier bis.wav'));
  const wav = readFileSync(join(donnees, 'TakoTakt', 'Entier bis.wav'));
  const reference = join(h.dossier, 'reference.wav');
  const r = spawnSync(MOTEUR, ['--rendre', '-', reference, '--messages', '--deroule'], {
    input: enTrames(lireProjet(readFileSync(chemin, 'utf8'))),
    encoding: 'utf8',
    maxBuffer: 1 << 24,
  });
  expect([r.status, r.stderr]).toEqual([0, '']);
  expect(wav.equals(readFileSync(reference))).toBe(true);
  const morceau = lireWav(wav);
  expect(morceau.crete).toBeGreaterThan(-20);

  const pistes = join(h.dossier, 'pistes');
  await h.touche('e', { metaKey: true });
  await h.feuille('exporter');
  await h.cliquer('[data-choix=pistes]');
  await h.app.demander({ faire: 'dialogues', chemins: [pistes] });
  await deLaFeuille(h, EXPORTER.changer);
  await h.attendre('le dossier', `${q('[data-chemin]')}.innerText.includes('pistes')`);
  await deLaFeuille(h, EXPORTER.exporter);
  await annonce(CADRE.annonces.pistesExportees('pistes'));
  // Au nom de sa place et de sa piste. L'Arpège, coupé, n'y est pas ; les retours qui sonnent, si.
  const noms = readdirSync(pistes).sort();
  expect(noms.filter((n) => /^[1-6] /.test(n))).toEqual([
    '1 Chords.wav',
    '2 Bass.wav',
    '4 Melody.wav',
    '5 Drums.wav',
    `6 ${nomDeLaSixieme}.wav`,
  ]);
  // Chacun dure tout le morceau ; le morceau entier a de plus la fin de ses échos.
  const duree =
    Array.from({ length: deja + 1 }, (_, i) => v(255, 'scene.cycle', i)).reduce((a, b) => a + b) * ((4 * 60) / tempo);
  expect(morceau.secondes).toBeGreaterThanOrEqual(duree);
  for (const n of noms) {
    const lu = lireWav(readFileSync(join(pistes, n)));
    expect(lu.crete, n).toBeGreaterThan(-60);
    expect(lu.secondes, n).toBeGreaterThan(duree - 0.01);
    expect(lu.secondes, n).toBeLessThan(morceau.secondes + 0.5);
  }
  await h.sansReproche();
}, 1_500_000);
