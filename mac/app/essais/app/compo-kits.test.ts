// Un deuxième kit dans la fenêtre à deux modes (S119), l'app entière devant le vrai moteur : « Nouvelle piste » le crée,
// on y écrit, on choisit son kit, on règle un fût, on le joue au clavier du Mac et on garde la prise, on coupe un de ses
// fûts, on l'écoute seul, on l'exporte ; chaque geste s'entend et s'annule. Puis un morceau sans la batterie de la
// tranche 4, mené par les deux contrôleurs ; et ce qu'on en voit, à trois tailles. Sans écran, famille par famille :
// essais/unitaires/compo-kits.test.ts.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { fichiersDesPistes } from '../../src/interface/feuilles/exporter/plan';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPO_KITS } from '../../src/interface/textes/compo-kits';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS_LIGNES } from '../../src/interface/textes/futs-lignes';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SONS_COMPLET } from '../../src/interface/textes/sons-complet';
import { appliquer, aUnKit, valeurDe, type Operation, type Projet } from '../../src/modele';
import { apc, minilab } from '../unitaires/duo';
import { pad, place, tenant } from '../unitaires/duo-compo';
import { A_PORTEE, lireWav, morceauCompo, MOYEN, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ecrit, ouvrirCompoDuo, regle_ } from './compo-duo';
import { BASSE, BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

/** La tranche du kit de plus : la 8 est à l'Acide du morceau des planches. */
const KIT = 9;
const NOM = 'Drums';
const PISTE = `section[data-zone="pistes"] [data-tranche="${KIT}"]`;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const poser = (tranche: number, fut: number, ...pas: number[]): Operation[] =>
  pas.map((k) => ({ op: 'regler', adresse: { tranche, rang: fut * 64 + k, id: 'frappe.actif' }, valeur: 1 }));
/** Le motif tient en une mesure : ce qu'on y pose revient aussitôt. */
const court = (tranche: number): Operation => ({ op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: 16 }); // prettier-ignore

const choisir = (c: Compo, tranche: number): Promise<void> =>
  c.cliquer(`section[data-zone="pistes"] [data-tranche="${tranche}"] .choisir`);
/** Le nom du kit, dans la tête de ses huit lignes. */
const NOM_DU_KIT = `document.querySelector('[data-piece="tete"] .kit span').textContent`;
const nomDuSon = (c: Compo): Promise<string> => c.app.page(NOM_DU_KIT);

describe('avec le vrai moteur', () => {
  it('une deuxième batterie : la créer, y écrire, choisir son kit, régler, couper, écouter seule, l’exporter', async () => {
    const c = await ouvrirCompo('compo-kits-parcours');
    // La créer : la sorte est proposée, le kit arrive avec un son de la sonothèque, et on l'a sous la main.
    await c.cliquer('button[data-place="7"]');
    await c.feuille('piste');
    await c.cliquer('.nouvelle-piste [data-sorte="batterie"]');
    await c.attendre('le kit de plus, choisi', `document.querySelector('${PISTE}.choisie') !== null`);
    expect(await c.app.page(`document.querySelector('${PISTE} b').textContent`)).toBe(NOM);
    const premier = await nomDuSon(c);

    // Y écrire : à l'arrêt, la frappe s'entend ; en lecture, elle revient ; annulée, elle se tait.
    await c.toucher(COMPOSER.case('Kick', 1));
    await c.attendre('la frappe du kit', `window.recus.some((m) => m.type === 'note_jouee' && m.tranche === ${KIT} && m.note === 0)`); // prettier-ignore
    await c.annuler();
    await c.lire();
    await c.entendre(KIT, false);
    await c.toucher(COMPOSER.case('Kick', 1));
    await c.toucher(COMPOSER.case('Kick', 9));
    await c.toucher(COMPOSER.case('Hat', 5));
    await c.entendre(KIT, true);
    await c.photo('ecrit');

    // Couper un fût, puis l'autre : il ne reste rien ; la batterie, elle, garde les siens.
    // M est sur la ligne du fût choisi ; le choisir le frappe une fois.
    await c.cliquer('[data-fut="0"] .pad-du-fut');
    await c.toucher(FUTS_LIGNES.couper('Kick'));
    await c.cliquer('[data-fut="2"] .pad-du-fut');
    await c.toucher(FUTS_LIGNES.couper('Hat'));
    await c.entendre(KIT, false);
    await c.entendre(BATTERIE, true);
    await c.annuler();
    await c.entendre(KIT, true);
    await c.annuler();

    // L'écouter seule : les autres se taisent ; son casque le défait.
    const seule = COMPO_PISTES.seule(NOM);
    await c.toucher(seule);
    await c.entendre(KIT, true);
    await c.entendre(BATTERIE, false);
    await c.entendre(BASSE, false);
    await c.annuler();
    await c.entendre(BATTERIE, true);

    // Choisir son kit : la feuille n'offre que des kits, et le nouveau s'entend.
    // Le nom du kit ouvre les kits (futs-kits) ; la feuille s'ouvre du son en grand, et la grande n'est qu'à Expert.
    await c.expert(true);
    await c.tiroir('son');
    await c.cliquer('section[data-tiroir="son"] .tete .choisi');
    await c.feuille('sons');
    await c.cliquer('[data-feuille] [data-aide="sons-carte"]');
    await c.feuille('sons-complet');
    expect(await c.app.page(`document.querySelector('[data-feuille] header').textContent`)).toContain(
      SONS_COMPLET.pour(KIT, premier, NOM),
    );
    expect(await c.app.page(`document.querySelector('[data-feuille] [data-rayon="basses"]').disabled`)).toBe(true);
    const autre = await c.app.page<string>(
      `[...document.querySelectorAll('[data-feuille] [data-son]')].find((b) => b.getAttribute('aria-label') !== ${s(premier)}).dataset.son`,
    );
    expect(autre).toMatch(/^kits\//);
    await c.cliquer(`[data-feuille] [data-son="${autre}"]`);
    await c.attendre('le kit écouté', `window.bouton(${s(SONS_COMPLET.choisir)}) !== undefined`);
    await c.photo('choisir');
    await c.toucher(SONS_COMPLET.choisir);
    await c.feuille(null);
    await c.tiroir(null);
    await c.expert(false);
    expect(await nomDuSon(c)).not.toBe(premier);
    await c.entendre(KIT, true);
    const avecLAutre = await c.enregistrer('autre-kit');
    expect([avecLAutre.projet.pistes[KIT]?.son.origine, aUnKit(avecLAutre.projet, KIT)]).toEqual([autre, true]);
    await c.annuler();
    await c.attendre('le premier kit rendu', `${NOM_DU_KIT} === ${s(premier)}`); // prettier-ignore

    // Régler un fût, dans le son en grand (celui d'un kit n'est qu'à Expert, S320) : son volume tout en bas, il ne reste
    // que l'autre ; puis l'autre aussi.
    await c.expert(true);
    await c.tiroir('son');
    for (const fut of ['Kick', 'Hat']) {
      await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label=${s(fut)}]`);
      await c.attendre('la page du fût', `document.querySelector('.sculpter[data-page]').dataset.page === 'fut'`);
      // Celui du tiroir : chaque ligne du kit a le sien, dessous.
      await c.touche('Home', {}, 'section[data-tiroir="son"] [data-reglage="fut_couleur.volume"] [role=slider]');
    }
    await c.photo('fut');
    await c.entendre(KIT, false);
    const regle = (await c.enregistrer('regle')).projet;
    const { min } = reglage('fut_couleur.volume');
    expect([0, 2].map((rang) => valeurDe(regle, { tranche: KIT, rang, id: 'fut_couleur.volume' }))).toEqual([min, min]);
    expect(regle.pistes[BATTERIE]).toEqual(avecLAutre.projet.pistes[BATTERIE]);
    await c.annuler();
    await c.annuler();
    await c.entendre(KIT, true);
    await c.tiroir(null);
    await c.expert(false);
    await c.arreter();

    // Dupliquer, puis retirer d'une annulation.
    await c.app.page(`document.querySelector('${PISTE} .choisir').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`); // prettier-ignore
    await c.toucher(COMPO_PISTES.menu.dupliquer);
    await c.attendre('sa copie, un kit', `document.querySelector('section[data-zone="pistes"] .choisie b')?.textContent === 'Drums 2'`); // prettier-ignore
    expect(await c.app.page(`document.querySelector('[data-piece="lignes"] [data-fut="7"]') !== null`)).toBe(true);
    await c.annuler();
    await c.attendre('la copie partie', `document.querySelectorAll('section[data-zone="pistes"] [data-tranche]').length === 7`); // prettier-ignore

    const { projet } = await c.enregistrer('deux-kits');
    expect(JSON.parse((await c.enregistrer('version')).texte)).toMatchObject({ version: 3 });
    expect([0, 8, 2 * 64 + 4].map((rang) => valeurDe(projet, { tranche: KIT, rang, id: 'frappe.actif' }))).toEqual([1, 1, 1]); // prettier-ignore
    await c.sansReproche();
  });

  it('piste par piste : le fichier du second kit est annoncé, s’écrit et s’entend', async () => {
    const projet = faire(
      morceauCompo(),
      { op: 'ajouter_piste', sorte: 'batterie' },
      ...poser(KIT, 0, 0, 4, 8, 12),
      { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.nb_scenes' }, valeur: 1 },
      { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'scene.cycle' }, valeur: 4 },
    );
    const c = await ouvrirCompo('compo-kits-export', PORTABLE, { projet });
    const feuille = '[role=dialog]';
    const dans = (texte: string): Promise<unknown> =>
      c.app.page(
        `[...document.querySelectorAll('${feuille} button')].find((b) => b.innerText.trim() === ${s(texte)}).click()`,
      );
    await c.app.demander({ faire: 'menu', id: 'exporter' });
    await c.attendre('la feuille', `document.querySelector('${feuille} [data-chemin]')?.innerText`);
    await c.app.page(`document.querySelector('[data-choix=pistes]').click()`);
    const annonces = fichiersDesPistes(projet);
    expect(annonces).toContain(`7 ${NOM}`);
    const dossier = join(c.dossier, 'pistes');
    mkdirSync(dossier);
    await c.app.demander({ faire: 'dialogues', chemins: [dossier] });
    await dans(EXPORTER.changer);
    await c.attendre('le dossier choisi', `document.querySelector('[data-chemin]').title === ${s(dossier)}`);
    await dans(EXPORTER.exporter);
    await c.attendre(
      'l’export annoncé',
      `document.body.innerText.includes(${s(CADRE.annonces.pistesExportees('pistes'))})`,
      600_000,
    );
    expect(readdirSync(dossier).sort()).toEqual(annonces.map((f) => `${f}.wav`).sort());
    expect(lireWav(readFileSync(join(dossier, `7 ${NOM}.wav`))).crete).toBeGreaterThan(-40);
    await c.sansReproche();
  });

  it('les touches du Mac le frappent ; ● garde des frappes', async () => {
    const projet = faire(morceauCompo(), { op: 'ajouter_piste', sorte: 'batterie' }, court(KIT));
    const c = await ouvrirCompo('compo-kits-capture', PORTABLE, { projet });
    await choisir(c, KIT);
    await c.lire();
    await c.entendre(KIT, false);
    const jouees = `window.recus.filter((m) => m.type === 'note_jouee' && m.tranche === ${KIT} && m.velocite > 0)`;
    await c.oublier();
    for (const [i, code] of ['KeyA', 'KeyD'].entries()) {
      const evenement = (quoi: string): string =>
        `window.dispatchEvent(new KeyboardEvent(${s(quoi)}, { code: ${s(code)}, key: ${s(code.slice(-1).toLowerCase())}, bubbles: true }))`;
      await c.app.page(evenement('keydown'));
      await c.attendre(`la frappe ${i + 1}`, `${jouees}.length === ${i + 1}`);
      await c.app.page(evenement('keyup'));
    }
    const futs = await c.app.page<number[]>(`${jouees}.map((m) => m.note)`);
    expect(new Set(futs).size).toBe(2);
    await c.toucher(FENETRE.barre.garder);
    await c.entendre(KIT, true);
    const apres = (await c.enregistrer('prise')).projet;
    const actives = apres.pistes[KIT]?.futs.flatMap((f, fut) =>
      f.frappes.some((x) => x.reglages['frappe.actif'] === 1) ? [fut] : [],
    );
    expect([actives, apres.pistes[KIT]?.pas]).toEqual([futs.toSorted((a, b) => a - b), []]);
    await c.annuler();
    await c.entendre(KIT, false);
    await c.arreter();
    await c.sansReproche();
  });

  it('sans la batterie de la tranche 4 : l’APC écrit, joue et coupe ses fûts, le MiniLab les frappe', async () => {
    const projet = faire(
      morceauCompo(),
      { op: 'ajouter_piste', sorte: 'batterie' },
      { op: 'retirer_piste', tranche: BATTERIE },
      court(KIT),
    );
    // Accords, Basse, Arpège, Mélodie, Acide, et le kit à la sixième place.
    const d = await ouvrirCompoDuo('kits', PORTABLE, { projet });
    d.jouer(...place(6));
    await d.jusqua('le kit choisi', () => d.lampes().ecran.includes(NOM));
    await d.geste(pad(0, 0), 'une frappe du Kick', ecrit(KIT));
    d.jouer(...tenant('STOP ALL'));
    await d.attendre('la lecture', 'window.ici?.lecture === 1');
    await d.entendre(KIT, true);
    await d.geste(tenant('MUTE', ...pad(0, 3)), 'le Kick coupé', regle_('fut_jeu.muet', KIT, 0));
    await d.entendre(KIT, false);
    await d.annulerTout(2);
    // La vue Notes : une rangée par fût, à gauche quatre forces (S330) ; et les touches blanches du MiniLab.
    d.jouer(...tenant('NOTE'));
    const frappe = (fut: number): string =>
      `window.recus.some((m) => m.type === 'note_jouee' && m.tranche === ${KIT} && m.note === ${fut} && m.velocite > 0)`;
    await d.oublier();
    d.jouer(apc.pad(5, 0), apc.lever(5, 0));
    await d.attendre('le Tom, d’un pad', frappe(5));
    d.jouer(minilab.touche(62, 110), minilab.touche(62, 0));
    await d.attendre('la Caisse, d’une touche', frappe(1));
    await d.entendre(KIT, false);
    // Le Roulement est à la batterie que ce morceau n'a pas : rien ne part, et l'écran le dit.
    d.jouer(minilab.pad('A', 1));
    await d.attendre('pourquoi', `document.body.innerText.includes(${s(COMPO_KITS.sansBatterie)})`);
    d.jouer(minilab.lever('A', 1));
    expect(d.faux.arrives().some((m) => m.type === 'live_dose')).toBe(false);
    await d.sansReproche();
  });

  it.each([
    ['la plus petite', 1180, 760],
    ['le portable', ...PORTABLE],
    ['un écran moyen', ...MOYEN],
  ] as const)('à l’écran, %s : tout ce qui se touche s’atteint, dans chaque page du kit', async (nom, l, h) => {
    const projet = faire(
      morceauCompo(),
      { op: 'ajouter_piste', sorte: 'batterie' },
      ...poser(KIT, 0, 0, 6, 8),
      ...poser(KIT, 3, 4, 12),
      { op: 'poser_effet', tranche: KIT, emplacement: 0, effet: { sorte: 'pompe', reglages: {} } },
    );
    const c = await ouvrirCompo(`compo-kits-${l}`, [l, h], { projet });
    const vu = async (quoi: string): Promise<void> => {
      await c.photo(quoi);
      expect(await c.app.page(A_PORTEE), `${nom}, ${quoi}`).toEqual([]);
    };
    await choisir(c, KIT);
    await vu('grille');
    await c.cliquer(`[data-piece="lignes"] [aria-label=${s(l === 1920 ? COMPO_GRILLE.case('Kick', 1, 1) : COMPOSER.case('Kick', 1))}]`); // prettier-ignore
    // Le son d'un kit en grand n'est qu'à Expert (S320) ; sans lui, « Shape » est la forme de la frappe.
    await c.app.demander({ faire: 'menu', id: 'sculpter' });
    await c.attendre('la forme', `document.querySelector('[data-piece="forme"]') !== null`);
    await vu('forme');
    await c.expert(true);
    await c.tiroir('son');
    await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Snare"]`);
    await c.attendre('le fût', `document.querySelector('.sculpter[data-page]').dataset.page === 'fut'`);
    await vu('fut');
    await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label=${s(SCULPTER.fil.leKit)}]`);
    await c.attendre('le kit', `document.querySelector('.sculpter[data-page]').dataset.page === 'essentiel'`);
    await vu('kit');
    for (const [bouton, page] of [
      [SCULPTER.essentiel.kit.mouvement, 'mouvement'],
      [SCULPTER.essentiel.kit.effets, 'effets'],
    ] as const) {
      await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label=${s(SCULPTER.fil.leKit)}]`);
      await c.app.page(
        `[...document.querySelectorAll('.suite button')].find((b) => b.innerText.includes(${s(bouton)})).click()`,
      );
      await c.attendre(page, `document.querySelector('.sculpter[data-page]').dataset.page === ${s(page)}`);
      await vu(page);
    }
    await c.sansReproche();
  });
});
