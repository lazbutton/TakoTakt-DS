// La vie d'une app (S452), devant le vrai moteur, par la coque d'essai, à 844 × 390 : ce que chaque moment change dans
// l'établi, sans une note tenue ni un morceau perdu ; l'app tuée derrière, qui repart où elle était ; ce qui ne va pas, dit
// d'un dessin. Ce qui se passe quand la page est figée (un appel, la veille, l'écran verrouillé) est au moteur
// (moteur/essais/embarque, moteur/essais/materiel/suspendue.cpp) et au simulateur (iphone/essais/parcours.js).
// Les photos vont dans mac/build/etabli-photos/.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_PARTS } from '../../src/interface/textes/etabli-parts';
import { ETABLI_VIE } from '../../src/interface/textes/etabli-vie';
import { appliquer, auMorceau, valeurDe, type Projet } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { IPHONES, ouvrirLesBras } from './bras';
import { laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));
const ETAT = 'window.etabliOuvert';
/** Où l'on est : le morceau, la piste, la section ; et s'il reste à écrire. */
const ICI = `[${ETAT}.atelier.titre, ${ETAT}.atelier.piste, ${ETAT}.etabli.section, ${ETAT}.atelier.modifie]`;
const passe = (e: EtabliOuvert, dessin: string): Promise<string> =>
  e.attendre<string>(
    `« ${dessin} » passe`,
    `(() => { const p = ${ETAT}.briques.passage; return p?.ecran === '${dessin}' ? JSON.stringify(p.etat) : null; })()`,
  );
const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

/** La démo en scènes d'une mesure, au plus vite : une mesure dure une seconde. */
function enScenes(n: number): Projet {
  let p = laDemoReprise();
  const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): void => {
    p = appliquer(p, { op: 'regler', adresse: auMorceau(id, rang), valeur }).projet;
  };
  while (valeurDe(p, auMorceau('morceau.nb_scenes')) > 1) p = appliquer(p, { op: 'retirer_scene', rang: 1 }).projet;
  for (let i = 1; i < n; i++)
    p = appliquer(p, { op: 'inserer_scene', rang: i, scene: { nom: `P${i + 1}`, reglages: {} } }).projet;
  for (let i = 0; i < n; i++) regler('scene.cycle', 1, i);
  regler('morceau.tempo', 240);
  return p;
}

describe('la vie d’une app', () => {
  it('derrière : la note se lâche, le morceau s’enregistre ; tuée là, elle repart au même endroit', async () => {
    const e = await ouvrirEtabli('vie-derriere', TAILLES.iphone, { reveil: true });
    // Au démarrage, elle se réveille ; et l'écran verrouillé sait quel morceau est là.
    await passe(e, 'allume-reveil');
    await photographier(e, 'vie-reveil');
    expect(e.titres().at(-1)).toBe('Demo');
    const debut = await e.page<unknown[]>(ICI);
    await e.piste(2);
    // Un doigt posé sur la bande, que rien ne lèvera : l'app passe derrière.
    const [x, y] = await e.attendre<[number, number]>(
      'une touche',
      `(() => { const r = document.querySelector('[data-bande] [data-cible]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.bottom - 8] : null; })()`,
    );
    await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await e.attendre('la note tenue', `${ETAT}.atelier.jeu.notes.length === 1`);
    await e.page(`${ETAT}.atelier.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 131)`);
    await e.attendre('le morceau changé', `${ETAT}.atelier.modifie`);
    await e.page(`${ETAT}.etabli.aller('mix')`);
    await e.vie('derriere');
    await e.attendre('la note lâchée', `${ETAT}.atelier.jeu.notes.length === 0`);
    await e.attendre('le morceau écrit', `!${ETAT}.atelier.modifie`);
    expect(readFileSync(join(e.fichiers, 'Demo.atelier'), 'utf8')).toContain('131');
    // Rien ne sonne encore : la voix s'est éteinte.
    await e.attendre('le silence', `(${ETAT}.magasin.voix?.total ?? 0) === 0`);
    const la = await e.page<unknown[]>(ICI);
    expect(la).toEqual(['Demo', expect.any(Number), 'mix', false]);
    expect(la[1]).not.toBe(debut[1]);
    // Chromium retient son localStorage jusqu'à une minute, sauf si la page se ferme : elle se ferme donc d'abord. Dans
    // WebKit, c'est l'app elle-même que le parcours du simulateur tue derrière (iphone/essais/parcours.js).
    await e.commande('Page.close').catch(() => undefined);
    await attendre(300);
    await e.tuer();

    const f = await ouvrirEtabli('vie-relancee', TAILLES.iphone, { reprendre: e });
    expect(await f.page(ICI)).toEqual(la);
    expect(await f.valeur(auMorceau('morceau.tempo'))).toBe(131);
  });

  it('derrière, LOOP tourne sans la page ; devant aussi, et la musique ne s’est pas arrêtée', async () => {
    const e = await ouvrirEtabli('vie-loop', TAILLES.iphone, { projet: enScenes(4) });
    await e.section('compose');
    // Sur un téléphone, COMPOSE s'ouvre sur sa grille : LOOP est à l'autre rangée.
    await e.nom(ETABLI_PARTS.nom);
    await e.page(`${ETAT}.atelier.lireLeMorceau(1)`);
    await e.attendre('la scène 2', `${ETAT}.atelier.deroule?.lecture === 1 && ${ETAT}.atelier.deroule.scene === 1`);
    await e.nom(ETABLI_PARTS.boucleDit);
    await e.vie('derriere');
    // La page est figée : plus rien d'elle ne part. Le moteur seul tient la partie.
    const parties = await e.page<number[]>(`(async () => {
      const vues = new Set();
      const { magasin } = ${ETAT};
      const envoyer = magasin.envoyer;
      magasin.envoyer = () => true;
      const fin = magasin.entendre((m) => { if (m.type === 'deroule') vues.add(m.lecture === 1 ? m.scene : -1); });
      await new Promise((ok) => setTimeout(ok, 5000));
      magasin.envoyer = envoyer;
      fin();
      return [...vues];
    })()`);
    expect(parties).toEqual([1]);
    await e.vie('devant');
    // LOOP éteint, le morceau va son chemin.
    await e.nom(ETABLI_PARTS.boucleDit);
    await e.attendre('la scène 3', `${ETAT}.atelier.deroule.scene === 2`);
  });

  it('LOOP allumé couché, l’iPhone relevé montre les bras, et la partie tourne toujours', async () => {
    // Ce que fait le système au retour d'une autre app : la page se voit debout.
    const b = await ouvrirLesBras('vie-releve', IPHONES.pro, { projet: enScenes(4) });
    await b.page(`window.brasCouche.montrer('etabli')`);
    await b.tourner(true);
    await b.attendre('l’établi', `${ETAT} !== undefined`);
    await b.page(
      `(() => { const { atelier, etabli } = ${ETAT}; etabli.aller('compose'); etabli.amener('compose', 0); window.a = atelier; atelier.lireLeMorceau(0); })()`,
    );
    await b.attendre('la lecture', 'window.a.deroule?.lecture === 1');
    const loop = `document.querySelector('[aria-label="${ETABLI_PARTS.boucleDit}"]')`;
    await b.attendre('LOOP', `${loop} !== null`);
    await b.page(`${loop}.click()`);
    await b.tourner(false);
    await b.attendre('les bras', 'window.brasOuverts !== undefined');
    // Quatre tours et plus, d'une seconde chacun.
    const vues = await b.page<number[]>(`(async () => {
      const vues = new Set();
      const fin = window.brasOuverts.magasin.entendre((m) => { if (m.type === 'deroule') vues.add(m.lecture === 1 ? m.scene : -1); });
      await new Promise((ok) => setTimeout(ok, 4500));
      fin();
      return [...vues];
    })()`);
    expect(vues).toHaveLength(1);
    // Le LOOP de LIVE est le même : éteint là, le morceau va son chemin.
    await b.page(`window.brasOuverts.bras.aller('scenes')`);
    await b.toucher('LOOP');
    await b.attendre('la suivante', `window.a.deroule.scene !== ${vues[0] ?? 0}`);
  });

  it('la mémoire basse derrière : les images se lâchent, et reviennent devant', async () => {
    const e = await ouvrirEtabli('vie-memoire');
    const images = `[...document.querySelectorAll('canvas[data-ecran], .onglet > canvas:first-child')].map((c) => c.width)`;
    const avant = await e.page<number[]>(images);
    expect(Math.min(...avant)).toBeGreaterThan(1);
    expect(avant.length).toBeGreaterThan(4);
    await e.vie('derriere');
    // Une page cachée ne dessine plus : ici, elle dessinerait encore.
    await e.page(`(window.image = window.requestAnimationFrame, window.requestAnimationFrame = () => 1)`);
    await e.vie('memoire');
    expect(Math.max(...(await e.page<number[]>(images)))).toBe(0);
    await e.page(`(window.requestAnimationFrame = window.image, 0)`);
    await e.page(`(${ETAT}.battement.demandee = false, 0)`);
    await e.vie('devant');
    await e.attendre('les images revenues', `JSON.stringify(${images}) === ${JSON.stringify(JSON.stringify(avant))}`);
  });

  it('un casque sans fil, un fichier qui ne s’ouvre pas, le moteur parti : un dessin, deux mots', async () => {
    const e = await ouvrirEtabli('vie-dire');
    await e.vie('casque');
    expect(await passe(e, 'annonce-casque')).toContain(ETABLI_VIE.casque);
    await photographier(e, 'vie-casque');
    await e.systeme.donner('Cassé.atelier', '{ "pas": "un morceau" }');
    expect(await passe(e, 'annonce-oups')).toContain('Not a song');
    await photographier(e, 'vie-oups');
    expect(await e.page(`${ETAT}.atelier.titre`)).toBe('Demo');
    // Une seule fois.
    await e.attendre(
      'rien ne passe',
      `(${ETAT}.briques.passage.debut + ${ETAT}.briques.passage.duree) < performance.now() / 1000`,
    );
    await e.vie('casque');
    await attendre(300);
    expect(await e.page(`${ETAT}.briques.passage.ecran`)).toBe('annonce-oups');

    // Le moteur tombe : elle le dit, et il revient avec le morceau.
    const { pid } = e.moteur();
    if (pid !== null) process.kill(pid, 'SIGKILL');
    await e.attendre(
      'le moteur redit',
      `${ETAT}.briques.passage.etat.quoi === ${JSON.stringify(ETABLI_VIE.moteur.relance)}`,
    );
    await e.attendre('le moteur revenu', `document.documentElement.dataset.moteur === 'pret'`);
    // Parti pour de bon : une feuille, et RESTART.
    await e.page(
      `(window.vrai = ${ETAT}.magasin.moteur, ${ETAT}.magasin.moteur = { etat: 'absent', raison: 'arrete', detail: '' }, 0)`,
    );
    await e.attendre('la feuille', `document.querySelector('[data-feuille=panne]') !== null`);
    await attendre(200);
    await photographier(e, 'vie-panne');
    expect(await e.debordements()).toEqual([]);
    expect(await e.page(`window.bouton(${JSON.stringify(ETABLI_VIE.moteur.relancer)}) !== undefined`)).toBe(true);
    // Refermée, ▶ y ramène.
    await e.nom(ETABLI.fermer);
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la feuille, par ▶', `document.querySelector('[data-feuille=panne]') !== null`);
    await e.page(`(${ETAT}.magasin.moteur = window.vrai, 0)`);
    await e.attendre('la feuille refermée', `document.querySelector('[data-feuille=panne]') === null`);
  });
});
