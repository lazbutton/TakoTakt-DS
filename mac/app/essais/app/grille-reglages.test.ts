// Réglages dans la nouvelle fenêtre (S82) : les pendants de reglages.test.ts et de reglages-claviers.test.ts, qui restent
// à l'ancienne. Avec le vrai moteur (sa sortie muette avance à l'heure d'une carte) : la carte changée en jouant,
// l'horloge, un moteur relancé, la plus petite fenêtre. Devant un faux moteur qui a trois claviers : ce que chacun joue, le
// port de l'horloge, un bouton appris. Aucun vrai port ne s'ouvre.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Message } from '../../src/gen/protocole';
import { FINE, reglage } from '../../src/gen/registre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { COMMANDES } from '../../src/interface/textes/menus';
import { REGLAGES } from '../../src/interface/textes/reglages';
import { REGLAGES_GRILLE } from '../../src/interface/textes/reglages-grille';
import { valeurDe } from '../../src/modele';
import { ouvrirLaGrille, type Grille } from './grille';
import { BUILD, s, toutFermer } from './parcours';

afterEach(toutFermer);

const T = REGLAGES;
const H = REGLAGES_GRILLE.horloge;
const FEUILLE = '[data-feuille="reglages"]';
/** Le nom que le moteur donne à sa sortie muette. */
const SANS_SON = 'No sound';
const texte = `document.querySelector(${s(FEUILLE)}).innerText`;
const montre = (g: Grille, bout: string): Promise<unknown> =>
  g.attendre(`« ${bout} » dans les réglages`, `${texte}.includes(${s(bout)})`);
/** Dans le groupe de ce nom, le choix qui porte ce texte. */
const choix = (groupe: string, nom: string): string =>
  `[...document.querySelectorAll('${FEUILLE} [aria-label=${s(groupe)}] [role=radio]')].find((b) => b.innerText.trim() === ${s(nom)})`;
async function choisir(g: Grille, groupe: string, nom: string): Promise<void> {
  await g.attendre(`${groupe} : ${nom}`, `${choix(groupe, nom)} !== undefined`);
  await g.app.page(`${choix(groupe, nom)}.click()`);
}
const ouvrir = async (g: Grille): Promise<void> => {
  await g.app.demander({ faire: 'menu', id: 'reglages' });
  await g.attendre('les réglages', `document.querySelector(${s(FEUILLE)}) !== null`);
};
/** Rien de ce qu'on touche ne sort de la feuille, ni la feuille de la fenêtre, et aucun mot n'est coupé en travers. */
const DEHORS = `(() => {
  const f = document.querySelector('${FEUILLE} [role=dialog]').getBoundingClientRect();
  const corps = document.querySelector('${FEUILLE} .corps');
  const l = [...document.querySelectorAll('${FEUILLE} button')].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.left < f.left || r.right > f.right + 0.5 || b.scrollWidth > b.clientWidth + 1;
  }).map((b) => b.getAttribute('aria-label') ?? b.innerText);
  if (corps.scrollWidth > corps.clientWidth) l.push('le corps défile en travers');
  if (f.top < 52 || f.bottom > innerHeight || f.left < 0 || f.right > innerWidth) l.push('la feuille');
  return l;
})()`;

describe('avec le vrai moteur', () => {
  it('la carte, sa fréquence, son bloc : changés pendant la lecture, sans l’arrêter ; gardés, et redits à un moteur relancé', async () => {
    const g = await ouvrirLaGrille('reglages-son');
    await g.lire();
    await ouvrir(g);
    await montre(g, `${SANS_SON} · 48${FINE}kHz`);
    // La charge et les voix, que l'ancienne barre montrait toujours.
    await g.attendre('le calcul du son', `/audio load \\d+.% · \\d+ voices?/.test(${texte})`);
    await g.photo('son');
    expect(await g.app.page(DEHORS)).toEqual([]);

    const moteur = async (): Promise<{ etat: string; pid: number }> =>
      ((await g.app.demander({ faire: 'etat' })) as { moteur: { etat: string; pid: number } }).moteur;
    const avant = await moteur();
    await choisir(g, T.son.sortie, SANS_SON);
    await choisir(g, T.son.frequence, `44.1${FINE}kHz`);
    await montre(g, `${SANS_SON} · 44.1${FINE}kHz`);
    // Coup sur coup, sans attendre les réponses.
    for (const bloc of ['32', '1024', '128', '512', '256']) await choisir(g, T.son.bloc, bloc);
    await choisir(g, T.son.frequence, `96${FINE}kHz`);
    await montre(g, `${SANS_SON} · 96${FINE}kHz · ${T.son.echantillons(256)}`);
    await g.releves(20);
    expect(await g.app.page('window.ici.lecture')).toBe(1);
    expect(await moteur()).toEqual(avant);

    process.kill(avant.pid, 'SIGKILL'); // le moteur de cette app, lancé par elle
    await g.attendre('un autre moteur', `document.documentElement.dataset.moteur !== 'pret'`);
    await g.attendre('reparti', `document.documentElement.dataset.moteur === 'pret'`);
    await montre(g, `${SANS_SON} · 96${FINE}kHz · ${T.son.echantillons(256)}`);
    await g.toucher(T.fermer);
    await g.attendre('fermés', `document.querySelector('[data-feuille]') === null`);
  });

  it('l’horloge : INT ou EXT, au morceau ; elle s’enregistre et s’annule', async () => {
    const g = await ouvrirLaGrille('reglages-horloge');
    await ouvrir(g);
    await choisir(g, T.titre, T.onglets[1]);
    await montre(g, H.interne);
    await montre(g, CLAVIERS.page.aucun);
    await choisir(g, H.qui, 'EXT');
    await montre(g, H.aucune);
    // En EXT, le morceau attend l'horloge : lire ne fait rien partir de lui-même.
    await choisir(g, CLAVIERS.page.envoiDuMorceau, CLAVIERS.page.nonOui[1]);
    await montre(g, CLAVIERS.page.ouiSansPort);
    await g.photo('claviers-vides');
    expect(await g.app.page(DEHORS)).toEqual([]);
    const { projet } = await g.enregistrer('horloge');
    const v = (id: 'morceau.horloge' | 'morceau.envoi_horloge'): number =>
      valeurDe(projet, { tranche: 255, rang: 0, id });
    expect([v('morceau.horloge'), v('morceau.envoi_horloge')]).toEqual([1, 1]);
    await g.annuler();
    await g.annuler();
    await montre(g, H.interne);
    await g.touche('Escape', {}, '[data-feuille]');
    await g.lire();
    await g.sonne(4);
    await g.sansReproche();
  });

  it('les raccourcis de cette fenêtre, et À propos ; dans la plus petite fenêtre aussi', async () => {
    const g = await ouvrirLaGrille('reglages-pages');
    await g.app.demander({ faire: 'taille', largeur: 1180, hauteur: 760 });
    await g.attendre('la petite fenêtre', 'innerWidth === 1180 && innerHeight === 760');
    await ouvrir(g);
    for (const [k, page] of T.onglets.entries()) {
      await choisir(g, T.titre, page);
      await g.attendre(`la page ${page}`, `document.querySelector('${FEUILLE} .corps').innerText.length > 40`);
      expect(await g.app.page(DEHORS), page).toEqual([]);
      await g.photo(`petite-${k}`);
    }
    await montre(g, T.apropos.travail);
    for (const bout of [T.apropos.moteur(''), 'Electron', 'Svelte', 'OFL-1.1']) await montre(g, bout);
    await choisir(g, T.titre, T.onglets[2]);
    for (const c of ['jouer', 'mixer', 'exporter'] as const) await montre(g, COMMANDES[c].nom);
    // « À propos », du menu, change la page de la feuille ouverte.
    await g.app.demander({ faire: 'menu', id: 'apropos' });
    await montre(g, T.apropos.travail);
  });
});

describe('devant un faux moteur qui a trois claviers', () => {
  it('ce que chacun joue, l’horloge envoyée, un bouton appris puis oublié', async () => {
    const JOURNAL = join(BUILD, `grille-claviers-${process.pid}.jsonl`);
    const g = await ouvrirLaGrille('reglages-claviers', { faux: true, env: { FAUX_JOURNAL: JOURNAL, FAUX_MIDI: '1' } });
    const recu = async (attendu: Partial<Message> & { type: Message['type'] }): Promise<void> => {
      for (let t = 0; t < 60_000; t += 20) {
        const l = existsSync(JOURNAL) ? readFileSync(JOURNAL, 'utf8').trim().split('\n') : [];
        const m = l
          .map((x) => JSON.parse(x) as { fait: string; message?: Message })
          .findLast((x) => x.fait === 'recu' && x.message?.type === attendu.type)?.message;
        if (
          m !== undefined &&
          Object.entries(attendu).every(([k, v]) => (m as unknown as Record<string, unknown>)[k] === v)
        )
          return;
        await new Promise((suite) => setTimeout(suite, 20));
      }
      throw new Error(`jamais reçu : ${s(attendu)}`);
    };
    const P = CLAVIERS.page;
    // Du départ des contrôleurs : « Un autre appareil MIDI » y mène, et fermer y ramène.
    await g.app.demander({ faire: 'menu', id: 'controleurs' });
    await g.attendre('les contrôleurs', `document.querySelector('[data-feuille="manettes"]') !== null`);
    await g.app.page(
      `[...document.querySelectorAll('[data-feuille] [role=radio]')].find((b) => b.innerText.trim() === ${s(MANETTES_PAGES.onglets[4])}).click()`,
    );
    await g.attendre('« un autre »', `document.querySelector('[data-apprendre]') !== null`);
    await g.app.page(`document.querySelector('[data-apprendre]').click()`);
    await montre(g, 'nanoKEY2 (2)');
    expect(await g.app.page(`window.bouton(${s(P.joue('TakoTakt DS'))}).innerText.trim()`)).toBe(P.canal);

    await g.toucher(P.joue('nanoKEY2 (2)'));
    await g.toucher('Bass');
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, active: 1, horloge: 1 });
    await g.toucher(P.mener('nanoKEY2 (2)'));
    await recu({ type: 'midi_entree', id: 'k2', vers: 1, horloge: 0 });
    await g.toucher(P.ecouter('TakoTakt DS'));
    await recu({ type: 'midi_entree', id: 'ds', active: 0 });
    await choisir(g, P.versOu, 'Boîte à rythmes');
    await recu({ type: 'midi_sortie', id: 's1' });
    await montre(g, P.portSansEnvoi);
    await choisir(g, P.envoiDuMorceau, P.nonOui[1]);
    await recu({ type: 'reglage', id: reglage('morceau.envoi_horloge').code, valeur: 1 });

    await g.toucher(P.apprendreLa(3));
    await montre(g, P.tourne);
    await g.photo('claviers');
    // Le faux moteur fait tourner le bouton d'un clavier quand on lui envoie la molette de modulation.
    await g.app.page(`window.atelier.moteur.etat().then((e) => window.atelier.moteur.envoyer(e.lancement,
      [{ type: 'molette', tranche: 0, quoi: 1, valeur: 1 }]))`);
    await montre(g, P.bouton(74, 'nanoKEY2'));
    await recu({ type: 'reglage', rang: 2, id: reglage('macro.valeur').code, valeur: 100 });
    await g.toucher(P.oublier(3));
    await g.attendre('oublié', `!${texte}.includes(${s(P.bouton(74, 'nanoKEY2'))})`);
    expect(await g.app.page(DEHORS)).toEqual([]);

    await g.touche('Escape', {}, '[data-feuille]');
    await g.attendre('les contrôleurs, de nouveau', `document.querySelector('[data-feuille="manettes"]') !== null`);
  });
});
