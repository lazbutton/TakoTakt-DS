// Changer le son d'une piste dans la fenêtre à deux modes, par de vrais clics : le nom du son en tête de la grille, ou du
// son en grand pour un kit (la feuille des sons) et, en Expert, « The map » (la grande), un autre son écouté,
// « Choisir ». La piste prend ce son : dans le projet, à l'écran, et dans le moteur, qui ne doit pas retrouver l'ancien quand la
// feuille se ferme. Dans la galerie, ce que le faux moteur a reçu ; avec le vrai, ce qu'on entend.
//
// Ce que ces essais empêchent de revenir : en se fermant, la feuille finit l'essai du son écouté (« finirEssai », de
// son onDestroy), et Svelte montre au démontage d'un écran l'état d'avant ce qui l'a fermé. L'essai y paraissait
// encore en cours, et le projet celui d'avant « Choisir » : le moteur reprenait l'ancien son, sous le nom du nouveau.
// Les essais d'avant ne regardaient que le projet.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CLE_TRI } from '../../src/interface/ecrans/sonotheque/tri.svelte';
import { CADRE } from '../../src/interface/textes/cadre';
import { SONS_COMPLET } from '../../src/interface/textes/sons-complet';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { lireIndex } from '../../src/modele';
import { ouvrirCompo, PORTABLE, SON_EN_GRAND, type Compo } from './compo';
import { BATTERIE, MELODIE, projetNu, regle, s, SONNE, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille]';
const GRILLE = 'section[data-zone="grille"] .tete .son';
const CARTE = '[data-feuille="sons"] [data-aide="sons-carte"]';
/** Les deux feuilles des sons, et leur bouton « Choisir ». La grande n'est qu'à Expert, par la carte de l'autre. */
const FEUILLES = [
  { feuille: 'sons-complet', carte: true, choisir: SONS_COMPLET.choisir },
  { feuille: 'sons', carte: false, choisir: SONS_FEUILLE.choisir },
] as const;
/** Le nom du son, dans le panneau. */
const NOM = 'section[data-zone="son"] .identite .nom';
/** Celui d'un kit : dans la tête du son en grand, qui ouvre aussi la feuille. */
const nomDe = (piste: number): string => (piste === BATTERIE ? SON_EN_GRAND : NOM);
/** Le milieu du bouton de la feuille qui porte ce texte. */
const boutonDeLaFeuille = (texte: string): string =>
  `((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(
    [...document.querySelectorAll('${FEUILLE} button')].findLast((b) => b.innerText.trim() === ${s(texte)}))`;
/** La première tuile de la feuille qui n'est pas le son de la piste. */
const uneAutre = (nom: string): string => `[...document.querySelectorAll('${FEUILLE} [data-son]')]
  .find((b) => b.getAttribute('aria-label') !== ${s(nom)})?.dataset.son`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-sons-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  const lire = <X>(code: string): Promise<X> => g.executer<X>(code);
  const quand = (expression: string): Promise<unknown> =>
    lire(`new Promise((ok, non) => {
      let k = 0;
      const voir = () => {
        let v; try { v = (${expression}); } catch { v = false; }
        if (v) ok(true); else if (++k > 800) non(new Error(${s(expression)})); else setTimeout(voir, 10);
      };
      voir();
    })`);
  /** Le temps d'un lot vers le faux moteur. */
  const lot = (): Promise<unknown> => lire('new Promise((ok) => setTimeout(ok, 60))');
  /** Un vrai clic : la souris appuie et relâche au milieu de l'élément. */
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const origine = (tranche: number): Promise<string> =>
    lire(`window.compo.atelier.projet.pistes[${tranche}].son.origine`);
  /** Le nom du son de cette piste, là où l'écran le dit. */
  const nom = (piste: number): Promise<string> => lire(`${q(nomDe(piste))}.textContent.trim()`);

  /**
   * Ce que le moteur tient du son d'une piste, contre ce qu'en recevrait un moteur neuf : le dernier mot dit sur
   * chaque effet, chaque fil, chaque dessin, chaque réglage de sa tranche. Rend ce qui diffère, combien de mots le
   * moteur neuf recevrait, et ces mots-là, pour les comparer d'un son à l'autre.
   */
  const duMoteur = (tranche: number): Promise<{ ecarts: string[]; mots: number; neuf: Record<string, unknown> }> =>
    lire(`(() => {
      const tenu = (messages) => {
        const t = {};
        for (const m of messages) {
          if (m.tranche !== ${tranche}) continue;
          if (m.type === 'effet') t['effet ' + m.emplacement] = m.sorte;
          else if (m.type === 'fil') t['fil ' + m.rang] = [m.source, m.cible_rang, m.cible_id].join(' ');
          else if (m.type === 'lfo_dessin') t['dessin ' + m.lfo] = JSON.stringify(m.points);
          else if (m.type === 'reglage') t['réglage ' + m.rang + ' ' + m.id] = m.valeur;
          else if (m.type === 'reglages') for (const v of m.valeurs) t['réglage ' + v.rang + ' ' + v.id] = v.valeur;
        }
        return t;
      };
      const recu = tenu(window.compo.pont.envoyes);
      const neuf = tenu(window.compo.atelier.magasin.projetEntier());
      const ecarts = Object.keys(neuf).filter((k) => recu[k] !== neuf[k]);
      return { ecarts: ecarts.map((k) => k + ' : ' + recu[k] + ', et non ' + neuf[k]), mots: Object.keys(neuf).length, neuf };
    })()`);

  describe.each(FEUILLES)('la feuille « $feuille »', ({ feuille, carte, choisir }) => {
    /** Cette piste choisie, la feuille ouverte par de vrais clics, puis une autre tuile que son son, écoutée. */
    async function ecouter(piste: number) {
      expect(await g.ouvrir('compo-Son', ...PORTABLE)).toBe(false);
      await g.executer(POSEE);
      await lire(`void window.compo.modes.mettreExpert(${String(carte)})`);
      await lire(`void window.compo.lieux.choisirPiste(${piste})`);
      if (piste === BATTERIE) await lire(`void window.compo.modes.ouvrirTiroir('son')`);
      await quand(`${q(nomDe(piste))} !== null`);
      await lot();
      const avant = { origine: await origine(piste), nom: await nom(piste) };
      const moteurAvant = await duMoteur(piste);
      expect(moteurAvant.ecarts, 'avant de rien toucher').toEqual([]);

      // La feuille s'ouvre, la recherche a le focus.
      for (const selecteur of [piste === BATTERIE ? SON_EN_GRAND : GRILLE, ...(carte ? [CARTE] : [])]) {
        await quand(`${q(selecteur)} !== null`);
        await cliquer(selecteur);
      }
      await quand(
        `${q(FEUILLE)}?.dataset.feuille === ${s(feuille)} && document.activeElement === ${q(`${FEUILLE} input`)}`,
      );
      const id = await lire<string>(uneAutre(avant.nom));
      expect(id, 'une autre tuile').toEqual(expect.any(String));
      const tuile = `${FEUILLE} [data-son="${id}"]`;
      const nomChoisi = await lire<string>(`${q(tuile)}.getAttribute('aria-label')`);
      await cliquer(tuile);
      await quand(`${q(tuile)}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`);
      await lot();
      // Écouter n'écrit rien : le moteur seul a le son écouté.
      expect(await origine(piste)).toBe(avant.origine);
      expect((await duMoteur(piste)).ecarts.length, 'le moteur joue le son écouté').toBeGreaterThan(0);
      return { avant, moteurAvant, id, nomChoisi };
    }

    it.each([
      ['un instrument', MELODIE],
      ['la batterie', BATTERIE],
    ])(
      '%s : le son choisi est dans le projet, à l’écran, et le moteur le tient ; annuler rend l’ancien',
      async (_, piste) => {
        const { avant, moteurAvant, id, nomChoisi } = await ecouter(piste);

        // « Choisir » : la feuille se ferme, la piste a ce son.
        const [x, y] = await lire<[number, number]>(boutonDeLaFeuille(choisir));
        await g.cliquer(x, y);
        await quand(`${q(FEUILLE)} === null`);
        await lot();
        expect(await origine(piste)).toBe(id);
        expect(await nom(piste)).toBe(nomChoisi);
        expect(await lire(`window.compo.atelier.essai`)).toBeNull();
        // Le moteur tient ce son-là, et non celui d'avant : un moteur neuf ne recevrait rien d'autre.
        const moteur = await duMoteur(piste);
        expect(moteur.mots).toBeGreaterThan(20);
        const change = Object.keys(moteur.neuf).filter((k) => moteur.neuf[k] !== moteurAvant.neuf[k]);
        expect(change.length, 'les deux sons se disent autrement au moteur').toBeGreaterThan(0);
        expect(moteur.ecarts, 'ce que le moteur tient, et ce que dit le projet').toEqual([]);

        // Une seule annulation rend l'ancien, au moteur aussi.
        await cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
        await quand(`${q(nomDe(piste))}.textContent.trim() === ${s(avant.nom)}`);
        await lot();
        expect(await origine(piste)).toBe(avant.origine);
        expect((await duMoteur(piste)).ecarts, 'après l’annulation').toEqual([]);
      },
    );

    it('fermée sans choisir, elle rend au moteur le son de la piste', async () => {
      const { avant } = await ecouter(MELODIE);
      // Hors de la recherche, Échap est à la fenêtre : la feuille n'a que son départ pour rendre le son.
      await lire('void document.activeElement.blur()');
      await g.touche('Escape');
      await quand(`${q(FEUILLE)} === null`);
      await lot();
      expect(await origine(MELODIE)).toBe(avant.origine);
      expect(await nom(MELODIE)).toBe(avant.nom);
      expect(await lire(`window.compo.atelier.essai`)).toBeNull();
      expect((await duMoteur(MELODIE)).ecarts, 'le son rendu au moteur').toEqual([]);
    });
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));

  /** Un vrai clic, par le protocole de débogage : la souris appuie et relâche au milieu de ce que rend « ou ». */
  async function cliquer(c: Compo, quoi: string, ou: string): Promise<void> {
    const [x, y] = await c.attendre<[number, number]>(quoi, ou);
    const souris = (type: string, bouton: 'none' | 'left', boutons: number): Promise<unknown> =>
      c.app.demander({
        faire: 'commande',
        nom: 'Input.dispatchMouseEvent',
        parametres: { type, x, y, button: bouton, buttons: boutons, clickCount: bouton === 'left' ? 1 : 0 },
      });
    await souris('mouseMoved', 'none', 0);
    await souris('mousePressed', 'left', 1);
    await souris('mouseReleased', 'left', 0);
  }
  /** Le milieu de l'élément de ce sélecteur, une fois qu'il est là et en vue. */
  const milieu = (selecteur: string): string =>
    `((e) => {
      if (e === null) return null;
      e.scrollIntoView({ block: 'nearest' });
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    })(${q(selecteur)})`;

  /**
   * Ce qu'on entend de ce qu'on vient de faire : au milieu de la note d'une mesure commencée après. Une mesure qui
   * commence, sa fin, puis la suivante. Plus tôt, on entendrait un son remplacer l'autre sous la même note, plus fort que
   * chacun des deux.
   */
  async function auMilieuDUneNote(c: Compo): Promise<number> {
    for (const [de, a] of [
      [0, 4],
      [12, 16],
    ] as const) {
      await c.oublier();
      await c.crete(MELODIE, de, a, 16, 1);
    }
    await c.oublier();
    return c.crete(MELODIE, 4, 12);
  }

  it('le son choisi est celui qu’on entend ensuite, et qui s’enregistre ; annuler rend l’ancien', async () => {
    // Un sinus tenu d'un bout à l'autre de la mesure : son niveau ne bouge pas, celui d'un autre son s'en écarte.
    const c = await ouvrirCompo('compo-sons', PORTABLE, {
      projet: {
        ...projetNu(
          regle(MELODIE, 'osc1.onde', 3),
          regle(MELODIE, 'filtre1.actif', 0),
          regle(MELODIE, 'pas.actif', 1, 0),
          regle(MELODIE, 'pas.duree', 16, 0),
        ),
        ecran: { piste: MELODIE },
      },
    });
    await c.attendre('le panneau du son', `${q(NOM)} !== null`);
    await c.lire();
    await c.releves(20);
    await c.oublier();
    const sinus = await c.crete(MELODIE, 4, 12);
    expect(sinus).toBeGreaterThan(SONNE);

    // En Expert, par de vrais clics : le nom du son, puis la carte. La grande feuille, la recherche a le focus. Le
    // Reese, cherché et écouté.
    const reese = INDEX.find((x) => x.nom === 'Reese')?.id ?? '';
    await c.expert(true);
    await cliquer(c, 'le nom du son', milieu(GRILLE));
    await cliquer(c, '« The map »', milieu(CARTE));
    await c.attendre('la feuille des sons', `document.activeElement === ${q(`${FEUILLE} input`)}`);
    expect((await c.ou()).feuille).toBe('sons-complet');
    await c.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: 'Reese' } });
    const tuile = `${FEUILLE} [data-son="${reese}"]`;
    await cliquer(c, 'la tuile du Reese', milieu(tuile));
    await c.attendre('le Reese écouté', `${q(tuile)}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`);
    const ecoute = await auMilieuDUneNote(c);
    expect(ecoute, 'le Reese écouté s’entend').toBeGreaterThan(SONNE);
    expect(Math.abs(ecoute - sinus), 'le Reese écouté n’est pas le sinus').toBeGreaterThan(1);

    // « Choisir », par un vrai clic : la feuille se ferme, le panneau dit le Reese, et c'est lui qu'on entend ensuite.
    await cliquer(c, '« Choisir »', boutonDeLaFeuille(SONS_COMPLET.choisir));
    await c.feuille(null);
    expect(await c.app.page(`${q(NOM)}.textContent`)).toBe('Reese');
    const choisi = await auMilieuDUneNote(c);
    const niveaux = `après « Choisir » : ${choisi} dB ; le Reese écouté : ${ecoute} dB ; le sinus d’avant : ${sinus} dB`;
    expect(choisi, niveaux).toBeGreaterThan(SONNE);
    expect(Math.abs(choisi - sinus), niveaux).toBeGreaterThan(1);
    expect(Math.abs(choisi - ecoute), niveaux).toBeLessThan(Math.abs(choisi - sinus));
    expect((await c.enregistrer('reese')).projet.pistes[MELODIE]?.son.origine).toBe(reese);

    // Une seule annulation : le sinus revient, tel qu'il était.
    await c.annuler();
    await c.attendre('le nom d’avant, au panneau', `${q(NOM)}.textContent !== 'Reese'`);
    await c.oublier();
    await c.attendre(
      'le sinus revenu',
      `((l) => l.length === 30 && l.every((x) => Math.abs(x - ${sinus}) < 0.05))(window.derniers(${MELODIE}, 30) ?? [])`,
    );
    await c.arreter();
    await c.sansReproche();
  });

  it('un son écouté puis refusé rend l’ancien au moteur : jeté au tri, la feuille refermée', async () => {
    const c = await ouvrirCompo('compo-sons-tri', PORTABLE, {
      projet: {
        ...projetNu(
          regle(MELODIE, 'osc1.onde', 3),
          regle(MELODIE, 'filtre1.actif', 0),
          regle(MELODIE, 'pas.actif', 1, 0),
          regle(MELODIE, 'pas.duree', 16, 0),
        ),
        ecran: { piste: MELODIE },
      },
    });
    await c.attendre('le panneau du son', `${q(NOM)} !== null`);
    await c.lire();
    await c.releves(20);
    await c.oublier();
    const sinus = await c.crete(MELODIE, 4, 12);
    expect(sinus).toBeGreaterThan(SONNE);

    // Le tri reprend là où l'on s'est arrêté : au Reese, que son niveau écarte du sinus.
    const reese = INDEX.find((x) => x.nom === 'Reese')?.id ?? '';
    await c.app.page(`localStorage.setItem(${s(CLE_TRI)}, ${s(JSON.stringify({ sons: {}, ici: reese }))})`);
    await cliquer(c, 'le nom du son', milieu(GRILLE));
    await cliquer(c, '« Sort by ear »', milieu('[data-feuille="sons"] [data-aide="sons-trier"]'));
    const tuile = `${FEUILLE} [data-son="${reese}"]`;
    await c.attendre('le Reese écouté', `${q(tuile)}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`);
    await c.oublier();
    await c.attendre(
      'un autre son que le sinus',
      `((h) => Math.abs(h - ${sinus}) > 1 && h > ${SONNE} && h)(window.haut(${MELODIE}, 20))`,
    );

    // ← le jette ; la feuille refermée, le sinus revient tel qu'il était, et rien n'est écrit.
    await c.touche('ArrowLeft');
    await c.attendre('le Reese jeté', `${q(tuile)}.dataset.tri === 'jete'`);
    await c.touche('Escape');
    await c.feuille(null);
    await c.oublier();
    await c.attendre(
      'le sinus revenu',
      `((l) => l.length === 30 && l.every((x) => Math.abs(x - ${sinus}) < 0.05))(window.derniers(${MELODIE}, 30) ?? [])`,
    );
    expect((await c.enregistrer('refuse')).projet.pistes[MELODIE]?.son.origine).not.toBe(reese);
    await c.arreter();
    await c.sansReproche();
  });
});
