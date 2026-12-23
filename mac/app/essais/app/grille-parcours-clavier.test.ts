// Tout au clavier, dans la nouvelle fenêtre, avec le vrai moteur (S82) : de vraies touches, Tab comprise, du départ au WAV.
// Aucun élément n'est pris à la souris ni par son sélecteur : on y va par Tab, ou l'essai dit par où il est passé.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { ROULEAU } from '../../src/interface/textes/composer-complet';
import { COMPOSER } from '../../src/interface/textes/composer';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { JOUER } from '../../src/interface/textes/jouer';
import { MIXER } from '../../src/interface/textes/mixer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { lireProjet, valeurDe, type Projet } from '../../src/modele';
import { auDepart, ouvrirLaGrille, type Grille } from './grille';
import { ARPEGE, BASSE, ECHO, laDemo, MELODIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const feuille = (g: Grille, nom: string | null): Promise<unknown> =>
  g.attendre(`la feuille ${nom}`, `(${q('[data-feuille]')}?.dataset.feuille ?? null) === ${s(nom)}`);
const montre = (g: Grille, lieu: string): Promise<unknown> =>
  g.attendre(`le lieu ${lieu}`, `${q('.fenetre')}.dataset.lieu === ${s(lieu)}`);
/** Ce qui a le focus a un anneau : on sait où l'on est. */
const ANNEAU = `(() => {
  const e = document.activeElement;
  const c = getComputedStyle(e);
  return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 || c.boxShadow !== 'none';
})()`;
/** Va jusqu'à cet élément par Tab, vérifie qu'on le voit, et presse Entrée. */
async function entrer(g: Grille, nom: string): Promise<void> {
  await g.tabJusqua(nom);
  expect(await g.app.page(ANNEAU), `l’anneau de « ${nom} »`).toBe(true);
  await g.frapper('Enter');
}

describe('au clavier seul', () => {
  it('du départ au morceau enregistré et exporté, par Tab, les flèches, Entrée et les raccourcis', async () => {
    const g = await auDepart('clavier');
    await feuille(g, 'depart');
    await entrer(g, DEPART.reprendre.titre);
    await feuille(g, 'importer');
    await g.attendre('la démo lue', `window.bouton('Démo') !== undefined`);
    await entrer(g, REPRENDRE.reprendre);
    await feuille(g, null);
    await montre(g, 'composer');

    // La Basse, sa grille : un pas plus loin, on l'éteint ou on l'allume ; Suppr le retire.
    await entrer(g, FENETRE.boucle.choisir('Basse'));
    await g.attendre('son dock', `document.querySelector('[aria-label=${s(FENETRE.dock.nom('Basse'))}]') !== null`);
    await g.tabJusqua(COMPOSER.grille('Basse'));
    for (let i = 0; i < 3; i++) await g.frapper('ArrowRight');
    await g.frapper('Enter');
    await g.attendre('de quoi annuler', `window.bouton(${s(CADRE.barre.annuler)}) !== undefined`);
    // Une macro du dock, à la jauge.
    await g.tabJusqua(FENETRE.dock.macro(1, 'Macro 1'));
    await g.frapper('PageUp');
    // Un autre son : la feuille prend le clavier, les flèches écoutent, Entrée choisit.
    await entrer(g, FENETRE.dock.changer);
    await feuille(g, 'sons');
    await g.frapper('ArrowDown');
    await g.frapper('ArrowDown');
    await g.attendre('un son écouté', `${q('[data-feuille] [data-son]')} !== null`);
    await g.frapper('Enter');
    await feuille(g, null);

    // La progression, un accord de la palette.
    await entrer(g, FENETRE.boucle.choisirProgression);
    await montre(g, 'accords');
    const vi = await g.app.page<string>(
      `[...document.querySelectorAll('main button')].map(window.nom).find((n) => /, vi : /.test(n))`,
    );
    await entrer(g, vi);

    // Jouer : la barre, puis la matrice aux flèches ; une scène se lance.
    await entrer(g, FENETRE.lieux.noms.jouer);
    await montre(g, 'jouer');
    await g.tabJusqua(
      await g.app.page<string>(
        `window.nom([...document.querySelectorAll('[role=button]')].find((b) => b.tabIndex === 0 && / dans la scène /.test(window.nom(b))))`,
      ),
    );
    await g.frapper('ArrowRight');
    const case_ = await g.app.page<[string, string]>(
      `[window.nom(document.activeElement), document.activeElement.ariaPressed]`,
    );
    expect(case_[0]).toContain('Basse dans la scène 1');
    await g.frapper('Enter');
    await g.attendre('la case a changé', `document.activeElement.ariaPressed !== ${s(case_[1])}`);
    await g.tabJusqua(JOUER.scenes.ajouter);
    await g.frapper('Enter');

    // Complet : les pastilles aux flèches ; le rouleau ; Sculpter et ses étages ; Mixer et ses faders.
    await g.tabJusqua('SIMPLE');
    await g.frapper('ArrowRight');
    await g.attendre('complet', `${q('.fenetre')}.dataset.mode === 'complet'`);
    await entrer(g, FENETRE.lieux.noms.composer);
    await entrer(g, FENETRE.boucle.choisir('Mélodie'));
    await montre(g, 'composer-complet');
    await g.tabJusqua(ROULEAU.rouleau('Mélodie'));
    for (let i = 0; i < 6; i++) await g.frapper('ArrowRight');
    await g.frapper('Enter');
    await entrer(g, FENETRE.lieux.noms.sculpter);
    await montre(g, 'sculpter');
    for (const [etage, page] of [
      [SCULPTER.fil.etages.source, 'source'],
      [SCULPTER.fil.etages.filtres, 'filtres'],
      [SCULPTER.fil.etages.effets, 'effets'],
      [SCULPTER.fil.etages.mouvement, 'mouvement'],
      [SCULPTER.fil.etages.essentiel, 'essentiel'],
    ] as const) {
      await entrer(g, etage);
      await g.attendre(`la page ${page}`, `${q('.sculpter')}.dataset.page === ${s(page)}`);
    }
    await entrer(g, FENETRE.lieux.noms.mixer);
    await montre(g, 'mixer');
    await g.tabJusqua(MIXER.tranche.fader('Écho'));
    await g.frapper('PageDown');
    await entrer(g, MIXER.tranche.couper('Arpège'));

    // Espace lit et arrête quand le focus n'est pas sur un bouton : ici, sur un fader.
    await g.tabJusqua(MIXER.tranche.fader('Écho'));
    await g.frapper(' ');
    await g.attendre('la lecture', 'window.ici?.lecture === 1');
    await g.frapper(' ');
    await g.attendre('l’arrêt', 'window.ici?.lecture === 0');

    // ⇧⌘S, puis ce que dit le fichier.
    const chemin = join(g.dossier, 'Clavier.atelier');
    await g.app.demander({ faire: 'dialogues', chemins: [chemin] });
    await g.frapper('s', { cmd: true, maj: true });
    await g.attendre('enregistré', `document.body.innerText.includes(${s(CADRE.annonces.enregistre('Clavier'))})`);
    const p = lireProjet(readFileSync(chemin, 'utf8'));
    const demo = laDemo();
    const joue = (x: Projet, t: number, k: number): unknown => x.pistes[t]?.pas[k]?.reglages['pas.actif'] ?? 0;
    const v = (tranche: number, id: Parameters<typeof valeurDe>[1]['id'], rang = 0): number =>
      valeurDe(p, { tranche, rang, id });
    const changes = (t: number): number =>
      Array.from({ length: 64 }, (_, k) => k).filter((k) => joue(p, t, k) !== joue(demo, t, k)).length;
    expect(changes(BASSE)).toBe(1);
    expect(changes(MELODIE)).toBe(1);
    expect(p.pistes[BASSE]?.son.origine).not.toBe(demo.pistes[BASSE]?.son.origine);
    // La progression choisie, c'est son premier accord.
    expect(v(255, 'accord.fondamentale')).not.toBe(
      valeurDe(demo, { tranche: 255, rang: 0, id: 'accord.fondamentale' }),
    );
    expect(v(255, 'morceau.nb_scenes')).toBe(valeurDe(demo, { tranche: 255, rang: 0, id: 'morceau.nb_scenes' }) + 1);
    expect(v(ECHO, 'tranche.volume')).toBeLessThan(0);
    expect(v(ARPEGE, 'tranche.muet')).toBe(1);

    // ⌘Z, ⇧⌘Z ; ⌘E, la boucle aux flèches, Exporter.
    await g.frapper('z', { cmd: true });
    await g.frapper('z', { cmd: true, maj: true });
    await g.frapper('e', { cmd: true });
    await feuille(g, 'exporter');
    await g.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
    await g.tabJusqua(await g.app.page<string>(`window.nom(${q('[data-choix][tabindex="0"], [data-choix]')})`));
    await g.frapper('ArrowDown');
    await g.attendre('la boucle', `${q('[data-choix=boucle]')}.ariaChecked === 'true'`);
    await g.attendre('son nom', `${q('[data-chemin]')}.innerText.includes(${s(EXPORTER.nomDeLaBoucle('Clavier'))})`);
    await entrer(g, EXPORTER.exporter);
    const wav = join(g.app.dossier, 'donnees', 'TakoTakt', `${EXPORTER.nomDeLaBoucle('Clavier')}.wav`);
    await feuille(g, null);
    expect(existsSync(wav) && statSync(wav).size > 1_000_000).toBe(true);
    await g.sansReproche();
  });

  it('chaque lieu, simple et complet : tout ce qui se touche s’atteint par Tab ou par les flèches de son groupe', async () => {
    const g = await ouvrirLaGrille('clavier-tab');
    const atteints = async (): Promise<string[]> => {
      // Ce qui a un tabindex négatif doit être dans un groupe qu'on parcourt aux flèches : un radiogroup, une grille, une liste.
      return g.app.page(`[...document.querySelectorAll('button, [role=button], [role=slider], [role=switch]')]
        .filter((e) => e.checkVisibility() && !e.disabled && e.closest('[inert]') === null && e.tabIndex < 0)
        .filter((e) => e.closest('[role=radiogroup], [role=application], [role=grid], [role=listbox], [role=toolbar], [role=group], [role=tablist]') === null)
        .map((e) => e.className + ' ' + (window.nom(e) || e.outerHTML.slice(0, 120)))`);
    };
    const manquent: Record<string, string[]> = {};
    for (const mode of ['simple', 'complet'] as const) {
      await g.mode(mode);
      for (const lieu of mode === 'simple'
        ? (['composer', 'jouer'] as const)
        : (['composer', 'jouer', 'sculpter', 'mixer'] as const)) {
        await g.lieu(lieu, mode === 'complet' && (lieu === 'composer' || lieu === 'jouer') ? `${lieu}-complet` : lieu);
        const l = await atteints();
        if (l.length > 0) manquent[`${mode} ${lieu}`] = l;
      }
      await g.lieu('composer', mode === 'complet' ? 'composer-complet' : 'composer');
      await g.toucher(FENETRE.boucle.choisirProgression);
      await montre(g, 'accords');
      const l = await atteints();
      if (l.length > 0) manquent[`${mode} accords`] = l;
      await g.choisir(BASSE);
    }
    expect(manquent).toEqual({});
  });
});
