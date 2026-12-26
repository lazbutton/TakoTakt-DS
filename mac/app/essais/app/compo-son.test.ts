// Le panneau du son de la fenêtre à deux modes (S106) : dans la galerie, devant un faux moteur, chaque réglage écrit
// ce qu'il dit, part au moteur et s'annule d'un geste ; un pas tenu prend la place du motif, ou se montre au-dessus
// de lui dans une grande fenêtre ; rien n'est coupé, de la plus petite fenêtre à la plus grande, sur aucune piste.
// Avec le vrai moteur : ce qu'on règle s'entend, et ce qu'on annule revient. Ses vues contre les planches :
// compo-vues.test.ts.
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS_LIGNES } from '../../src/interface/textes/futs-lignes';
import { FUTS_PANNEAU } from '../../src/interface/textes/futs-panneau';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SIMPLE_PASSE } from '../../src/interface/textes/simple-passe';
import { appliquer, type Projet, HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT } from '../../src/modele';
import { enCompo, HORS_D_ATTEINTE, MOYEN, PORTABLE } from './compo';
import { morceau, ouvrirLaGrille } from './grille';
import { BASSE, BATTERIE, s, SONNE, toutFermer } from './parcours';

const [ACCORDS, ARPEGE, MELODIE] = [0, 2, 3] as const;
const PISTES = [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] as const;
/** La plus petite fenêtre, et une grande mais basse : les deux où la place manque. */
const PETITE = [1180, 760] as const;
const LARGE_ET_BASSE = [2560, 1080] as const;
const TAILLES = [PETITE, PORTABLE, MOYEN, [2560, 1440], LARGE_ET_BASSE] as const;

const ZONE = 'section[data-zone="son"]';
const dans = (selecteur: string): string => `${ZONE} ${selecteur}`;
const groupe = (nom: string): string => dans(`[aria-label=${s(nom)}]`);
const choix = (nom: string, i: number): string => `${groupe(nom)} [role=radio]:nth-child(${i + 1})`;
const rail = (nom: string): string => dans(`[aria-label=${s(nom)}][role=slider]`);
const existe = (selecteur: string): string => `document.querySelector(${s(selecteur)}) !== null`;
// « Step » nomme aussi une rangée du motif : c'est le groupe du pas tenu qu'on vise.
const LE_PAS = dans(`[role=group][aria-label=${s(COMPOSER.lePas)}]`);
const LE_MOTIF = groupe(COMPOSER.leMotif);

/** Ce qui se coupe dans la zone : un élément qui en sort, un choix ou un bouton dont le mot ne tient pas. Les verrous
 * qui défilent dans leur liste ne comptent pas. */
const COUPES = `(() => {
  const zone = document.querySelector(${s(ZONE)});
  const carte = zone.querySelector('.panneau');
  const bord = carte.getBoundingClientRect();
  const large = zone.getBoundingClientRect();
  const nom = (e) => e.getAttribute('aria-label') ?? (e.innerText || e.className.baseVal || e.className);
  const coupes = [];
  for (const e of carte.querySelectorAll('*')) {
    const liste = e.closest('.verrous');
    if (liste !== null && liste !== e) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || e.closest('svg') !== null) continue;
    if (r.bottom > bord.bottom + 0.5 || r.top < bord.top - 0.5) coupes.push('hors en hauteur : ' + nom(e));
    if (r.right > large.right + 0.5 || r.left < large.left - 0.5) coupes.push('hors en largeur : ' + nom(e));
  }
  for (const e of carte.querySelectorAll('[role=radio], button, .valeur')) {
    if (e.scrollWidth > e.clientWidth + 1) coupes.push('mot coupé : ' + nom(e));
  }
  return coupes;
})()`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-son-${process.pid}`);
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

  const lire = <T>(code: string): Promise<T> => g.executer<T>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  /** Le temps d'un lot vers le faux moteur. */
  const lot = (): Promise<unknown> => lire('new Promise((ok) => setTimeout(ok, 60))');
  async function ouvrir(piste: number, taille: readonly [number, number] = PORTABLE): Promise<void> {
    expect(await g.ouvrir('compo-Son', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    await image();
  }
  const cliquer = async (selecteur: string, touches = {}): Promise<void> => {
    expect(await lire(existe(selecteur)), selecteur).toBe(true);
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, 1, touches);
    await image();
  };
  /** Le focus sur une réglette ou une molette, puis ces touches. */
  const frapper = async (selecteur: string, ...touches: string[]): Promise<void> => {
    expect(await lire(existe(selecteur)), selecteur).toBe(true);
    await lire(`void document.querySelector(${s(selecteur)}).focus()`);
    for (const t of touches) await g.touche(t);
    await image();
  };
  const projet = (): Promise<string> => lire('JSON.stringify(window.compo.atelier.projet.pistes)');
  /** Lu, pas comparé en texte : l’annulation peut rendre les clés dans un autre ordre. */
  const toutLeProjet = (): Promise<unknown> => lire('window.compo.atelier.projet');
  const reglage = (tranche: number, rang: number, id: string): Promise<number> =>
    lire(`window.compo.atelier.valeur({ tranche: ${tranche}, rang: ${rang}, id: ${s(id)} })`);
  const duMorceau = (): Promise<number> =>
    lire(`window.compo.atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.swing' })`);
  const envoyes = (): Promise<number> => lire('window.compo.pont.envoyes.length');
  /** Un geste : le projet change, le moteur l'apprend, et une seule annulation rend le projet d'avant. */
  async function geste(faire: () => Promise<void>, voir?: () => Promise<void>): Promise<void> {
    await lot();
    const [avant, partis] = [await toutLeProjet(), await envoyes()];
    await faire();
    await lot();
    expect(await toutLeProjet()).not.toEqual(avant);
    expect(await envoyes()).toBeGreaterThan(partis);
    await voir?.();
    await lire('void window.compo.atelier.annuler()');
    await image();
    expect(await toutLeProjet()).toEqual(avant);
  }
  /** Tient le premier pas qui joue, à partir de ce rang de la grille (à la batterie : ce fût). */
  const tenir = (rangee = 0): Promise<number> =>
    lire(`(async () => {
      for (let pas = 0; pas < 64; pas++) {
        window.compo.lieux.pasTenu = { pas, rangee: ${rangee} };
        await new Promise((ok) => requestAnimationFrame(ok));
        if (${existe(LE_PAS)}) return pas;
      }
      return -1;
    })()`);
  const lacher = async (): Promise<void> => {
    await lire('void (window.compo.lieux.pasTenu = null)');
    await image();
  };

  describe('chaque réglage écrit ce qu’il dit, part au moteur et s’annule', () => {
    it('le son : précédent et suivant le changent ; son nom ouvre la feuille, Sculpter le sien ; « Vary » et Expert', async () => {
      await ouvrir(MELODIE);
      for (const bouton of [CADRE.onglets.suivant, CADRE.onglets.precedent]) {
        const avant = await projet();
        await cliquer(groupe(bouton));
        await lire(`(async () => {
          while (JSON.stringify(window.compo.atelier.projet.pistes) === ${s(avant)}) {
            await new Promise((ok) => setTimeout(ok, 20));
          }
        })()`);
        await lire('void window.compo.atelier.annuler()');
        await image();
        expect(JSON.parse(await projet())).toEqual(JSON.parse(avant));
      }
      const feuille = `document.querySelector('[data-feuille]')?.dataset.feuille ?? null`;
      await cliquer(dans('[data-aide="son-nom"]'));
      expect(await lire(feuille)).toBe('sons');
      await lire('void window.compo.lieux.fermer()');
      // « Vary » ne fait que changer le son, sur place (S220) ; Changer et le dé ne sont plus qu'à Expert.
      await geste(() => cliquer(dans('[data-aide="son-vary"]')));
      await lire('void window.compo.modes.mettreExpert(true)');
      await image();
      await cliquer(dans('.changer button'));
      expect(await lire(feuille)).toBe('sons-complet');
      await lire('void window.compo.lieux.fermer()');
      await cliquer(groupe(FENETRE.dock.varier));
      expect(await lire(feuille)).toBe('sons-complet');
      expect(await lire('window.compo.lieux.feuille.pour')).toBe('varier');
      await lire('void window.compo.lieux.fermer()');
      await lire('void window.compo.modes.mettreExpert(false)');
      await image();
      await cliquer(dans('.sculpter'));
      expect(await lire(`document.querySelector('section[data-tiroir]')?.dataset.tiroir`)).toBe('son');
    });

    it('les huit macros', async () => {
      await ouvrir(MELODIE);
      for (let rang = 0; rang < 8; rang++) {
        const molette = `${groupe(FENETRE.dock.macros)} > :nth-child(${rang + 1}) [tabindex]`;
        const avant = await reglage(MELODIE, rang, 'macro.valeur');
        await geste(
          () => frapper(molette, avant > 60 ? 'ArrowDown' : 'ArrowUp'),
          async () => expect(await reglage(MELODIE, rang, 'macro.valeur')).not.toBe(avant),
        );
      }
    });

    it('la molette Decay d’un son qui boucle le dit dans sa bulle', async () => {
      await ouvrir(MELODIE);
      /** Les molettes dont la bulle le dit. */
      const disent = (): Promise<number[]> =>
        lire(`[...document.querySelectorAll('section[data-zone="son"] [data-macro]')]
          .flatMap((e, rang) => (e.title.includes(${s(SIMPLE_PASSE.boucle)}) ? [rang] : []))`);
      expect(await disent()).toEqual([]);
      await lire(`window.compo.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'env_ampli.boucle' }, 1)`);
      await image();
      // La sixième, Decay : celle dont un fil mène la longueur du son, quel que soit son nom.
      expect(await disent()).toEqual([5]);
    });

    it('le nom de chaque macro des sons d’usine se lit en entier, dans la plus petite fenêtre aussi', async () => {
      const SONS = join(import.meta.dirname, '../../../sons');
      const noms = new Set<string>();
      for (const d of readdirSync(SONS, { withFileTypes: true })) {
        if (!d.isDirectory()) continue;
        for (const f of readdirSync(join(SONS, d.name)).filter((x) => x.endsWith('.json'))) {
          const son = JSON.parse(readFileSync(join(SONS, d.name, f), 'utf8')) as {
            son?: { macros?: { nom?: string }[] };
          };
          for (const m of son.son?.macros ?? []) if (m.nom !== undefined) noms.add(m.nom);
        }
      }
      // Les mêmes huit partout depuis S212 : ceux d'un instrument et ceux d'un kit, et aucun autre.
      expect([...noms].sort()).toEqual([...new Set<string>([...HUIT_D_UN_INSTRUMENT, ...HUIT_D_UN_KIT])].sort());
      for (const taille of [PORTABLE, [1180, 760] as const]) {
        await ouvrir(BASSE, taille);
        expect(
          await lire(`(() => {
            const e = ${JSON.stringify(dans('.macros .nom'))};
            const n = document.querySelector(e);
            return ${s([...noms])}.filter((nom) => { n.textContent = nom; return n.scrollWidth > n.clientWidth; });
          })()`),
          taille.join(' × '),
        ).toEqual([]);
      }
    });

    it('le motif : un pas, le swing du morceau puis celui de la piste, humain', async () => {
      await ouvrir(MELODIE);
      const division = await reglage(MELODIE, 0, 'motif.division');
      await geste(
        () => cliquer(choix(COMPO_SON.unPas, division % 4)),
        async () => expect(await reglage(MELODIE, 0, 'motif.division')).toBe((division % 4) + 1),
      );
      const swing = await duMorceau();
      await geste(
        () => frapper(rail(COMPO_SON.swingDuMorceau), 'ArrowRight'),
        async () => expect(await duMorceau()).toBeGreaterThan(swing),
      );
      const humain = await reglage(MELODIE, 0, 'motif.humain');
      await geste(
        () => frapper(rail(COMPO_SON.humain), 'ArrowRight'),
        async () => expect(await reglage(MELODIE, 0, 'motif.humain')).toBeGreaterThan(humain),
      );
      // Une piste qui a son swing à elle : la réglette règle le sien, pas celui du morceau.
      await lire(`void window.compo.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'motif.swing' }, 60, -1)`);
      await image();
      expect(await lire(existe(rail(COMPO_SON.swingDuMorceau)))).toBe(false);
      await geste(
        () => frapper(rail(COMPO_SON.swingDeLaPiste), 'ArrowRight'),
        async () => {
          expect(await reglage(MELODIE, 0, 'motif.swing')).toBeGreaterThan(60);
          expect(await duMorceau()).toBe(swing);
        },
      );
    });

    it('le motif d’un arpège (sens, octaves) et celui des accords (égrener)', async () => {
      await ouvrir(ARPEGE);
      const sens = await reglage(ARPEGE, 0, 'motif.sens');
      await geste(
        () => cliquer(choix(COMPOSER.sens, (sens + 1) % COMPOSER.sensNoms.length)),
        async () => expect(await reglage(ARPEGE, 0, 'motif.sens')).toBe((sens + 1) % COMPOSER.sensNoms.length),
      );
      const octaves = await reglage(ARPEGE, 0, 'motif.octaves');
      await geste(
        () => cliquer(choix(COMPOSER.octaves, octaves % 4)),
        async () => expect(await reglage(ARPEGE, 0, 'motif.octaves')).toBe((octaves % 4) + 1),
      );
      await ouvrir(ACCORDS);
      const egrenage = await reglage(ACCORDS, 0, 'motif.egrenage');
      await geste(
        () => frapper(rail(COMPOSER.egrener), 'ArrowRight'),
        async () => expect(await reglage(ACCORDS, 0, 'motif.egrenage')).toBeGreaterThan(egrenage),
      );
      // Une batterie ou une basse n'ont ni l'un ni l'autre.
      await ouvrir(BASSE);
      for (const nom of [COMPOSER.sens, COMPOSER.octaves]) expect(await lire(existe(groupe(nom)))).toBe(false);
      expect(await lire(existe(rail(COMPOSER.egrener)))).toBe(false);
    });

    it('le pas tenu : force, durée, chance ; une frappe tenue d’un kit : force, coups, chance', async () => {
      for (const piste of [MELODIE]) {
        await ouvrir(piste);
        const pas = await tenir();
        expect(pas).toBeGreaterThanOrEqual(0);
        const [forceId, chanceId] = ['pas.velocite', 'pas.chance'];
        const rang = pas;
        const velocite = await reglage(piste, rang, forceId);
        const autre = velocite === 45 ? 2 : 0;
        await geste(
          () => cliquer(choix(COMPOSER.force, autre)),
          async () => expect(await reglage(piste, rang, forceId)).toBe(autre === 0 ? 45 : 100),
        );
        const duree = await reglage(piste, rang, 'pas.duree');
        const i = duree === 4 ? 2 : 3;
        await geste(
          () => cliquer(choix(COMPOSER.duree, i)),
          async () => expect(await reglage(piste, rang, 'pas.duree')).toBe([1, 2, 3, 4][i]),
        );
        const chance = await reglage(piste, rang, chanceId);
        await geste(
          () => frapper(rail(COMPOSER.chance), 'ArrowLeft'),
          async () => expect(await reglage(piste, rang, chanceId)).toBeLessThan(chance),
        );
        await lacher();
        expect(await lire(existe(LE_PAS))).toBe(false);
      }
      // Le panneau d'un kit (zones/fut/) : la frappe tenue y prend le bas.
      await ouvrir(BATTERIE);
      await lire('void window.compo.lieux.tenir({ pas: 0, rangee: 0 })');
      await image();
      const auFut = (nom: string): string => `section[data-zone="fut"] [data-rangee=${s(nom)}]`;
      for (const [nom, id] of [
        [FUTS_PANNEAU.force, 'frappe.velocite'],
        [FUTS_PANNEAU.chance, 'frappe.chance'],
      ] as const) {
        const avant = await reglage(BATTERIE, 0, id);
        await geste(
          () => frapper(`${auFut(nom)} [role=slider]`, 'ArrowLeft'),
          async () => expect(await reglage(BATTERIE, 0, id)).toBeLessThan(avant),
        );
      }
      await geste(
        () => cliquer(`${auFut(FUTS_PANNEAU.coups)} [role=radio]:nth-child(3)`),
        async () => expect(await reglage(BATTERIE, 0, 'frappe.roulement')).toBe(3),
      );
      await lacher();
      expect(await lire(existe(auFut(FUTS_PANNEAU.coups)))).toBe(false);
    });

    it('un verrou du pas : sa réglette le règle ; Suppr et Option-clic le libèrent ; sa macro le montre', async () => {
      await ouvrir(MELODIE);
      const pas = await tenir();
      await lire(
        `void window.compo.atelier.faire({ op: 'verrouiller', tranche: ${MELODIE}, pas: ${pas}, cible: 'macro.valeur', valeur: 74 })`,
      );
      await image();
      const verrou = `JSON.stringify(window.compo.atelier.projet.pistes[${MELODIE}]).includes('"macro.valeur":74')`;
      expect(await lire(verrou)).toBe(true);
      const ligne = dans('[data-verrou="macro.valeur"]');
      const reglette = `${ligne} [role=slider]`;
      await geste(
        () => frapper(reglette, 'ArrowRight'),
        async () => expect(await lire(verrou)).toBe(false),
      );
      await geste(
        () => frapper(reglette, 'Delete'),
        async () => expect(await lire(existe(ligne))).toBe(false),
      );
      await geste(
        () => cliquer(reglette, { option: true }),
        async () => expect(await lire(existe(ligne))).toBe(false),
      );
      // La molette de la macro dit, en citron, que ce pas la verrouille ; les autres non.
      const marque = (rang: number): string => `${groupe(FENETRE.dock.macros)} > :nth-child(${rang}) circle.mod`;
      expect([await lire(existe(marque(1))), await lire(existe(marque(2)))]).toEqual([true, false]);
    });
  });

  describe('le pas tenu et le motif', () => {
    it.each([
      [PETITE, false],
      [PORTABLE, false],
      [MOYEN, false],
      [[2560, 1440], true],
    ] as const)('%j : le pas prend la place du motif, ou se montre au-dessus de lui', async (taille, lesDeux) => {
      await ouvrir(MELODIE, taille);
      expect([await lire(existe(LE_MOTIF)), await lire(existe(LE_PAS))]).toEqual([true, false]);
      await tenir();
      expect([await lire(existe(LE_MOTIF)), await lire(existe(LE_PAS))]).toEqual([lesDeux, true]);
      if (lesDeux) {
        const haut = (selecteur: string): Promise<number> =>
          lire(`document.querySelector(${s(selecteur)}).getBoundingClientRect().top`);
        expect(await haut(LE_PAS)).toBeLessThan(await haut(LE_MOTIF));
      }
      await lacher();
      expect([await lire(existe(LE_MOTIF)), await lire(existe(LE_PAS))]).toEqual([true, false]);
    });

    it('un pas qui ne joue pas laisse le motif ; changer de piste lâche le pas', async () => {
      await ouvrir(MELODIE);
      await lire(`void (window.compo.lieux.pasTenu = { pas: 4000, rangee: 0 })`);
      await image();
      expect([await lire(existe(LE_MOTIF)), await lire(existe(LE_PAS))]).toEqual([true, false]);
      await tenir();
      await lire(`void window.compo.lieux.choisirPiste(${BASSE})`);
      await image();
      expect([await lire(existe(LE_MOTIF)), await lire(existe(LE_PAS))]).toEqual([true, false]);
    });
  });

  describe('rien n’est coupé', () => {
    /** La liste des verrous qui défile, et les noms qui s'y coupent. */
    const VERROUS_A_L_ETROIT = `(() => {
      const liste = document.querySelector(${s(dans('.verrous'))});
      const defauts = [...liste.querySelectorAll('.nom')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => 'coupé : ' + e.innerText);
      if (liste.scrollHeight > liste.clientHeight) defauts.push('la liste défile de ' + (liste.scrollHeight - liste.clientHeight));
      return defauts;
    })()`;

    it.each(TAILLES)('%i × %i : chaque piste, sans pas, avec un pas, avec ses verrous', async (l, h) => {
      // Le panneau d'un kit a son essai (futs-panneau).
      for (const piste of PISTES.filter((t) => t !== BATTERIE)) {
        await ouvrir(piste, [l, h]);
        const ici = `piste ${piste}, ${l} × ${h}`;
        expect(await lire(COUPES), ici).toEqual([]);
        expect(await lire(HORS_D_ATTEINTE), ici).toEqual([]);
        const pas = await tenir();
        expect(pas, ici).toBeGreaterThanOrEqual(0);
        expect(await lire(COUPES), `${ici}, un pas`).toEqual([]);
        // Trois verrous : de quoi remplir la liste.
        await lire(`(() => {
          for (let rang = 0; rang < 3; rang++) {
            // Douze lettres : le plus long qu'un nom de macro aille.
            window.compo.atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: ${piste}, rang }, nom: 'Tremblements' });
            window.compo.atelier.faire({ op: 'verrouiller', tranche: ${piste}, pas: ${pas},
              cible: rang === 0 ? 'macro.valeur' : 'macro.valeur@' + rang, valeur: 74 });
          }
        })()`);
        await image();
        expect(await lire(`document.querySelectorAll(${s(dans('[data-verrou]'))}).length`), ici).toBe(3);
        expect(await lire(COUPES), `${ici}, trois verrous`).toEqual([]);
        expect(await lire(HORS_D_ATTEINTE), `${ici}, trois verrous`).toEqual([]);
        expect(await lire(VERROUS_A_L_ETROIT), `${ici}, trois verrous`).toEqual([]);
        await g.photographier(join(DOSSIER, `son-${l}-${h}-${piste}.png`), l, h);
        await lacher();
      }
    });
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des planches, dont ces pistes n'ont plus une note. */
  function vide(...pistes: number[]): Projet {
    let p = morceau();
    const rien = (n: number): { reglages: object; verrous: object }[] =>
      Array.from({ length: n }, () => ({ reglages: {}, verrous: {} }));
    for (const tranche of pistes) {
      p = appliquer(p, {
        op: 'poser_pas',
        tranche,
        rang: 0,
        pas: rien(tranche === BATTERIE ? 512 : 64) as never,
      }).projet;
    }
    return p;
  }

  it('« Un pas » s’entend, et son annulation aussi', async () => {
    // Huit coups de grosse caisse sur les huit premiers pas : à la double croche ils tiennent dans la première moitié
    // de la mesure, à la croche ils la remplissent. Un pas tenu ne s'essaie pas ici : changer de fenêtre le lâche, et
    // seule la grille de la nouvelle (S104) en tiendra un.
    const huit = appliquer(vide(BATTERIE), {
      op: 'poser_pas',
      tranche: BATTERIE,
      rang: 0,
      pas: Array.from({ length: 8 }, () => ({ reglages: { 'frappe.actif': 1 }, verrous: {} })),
    }).projet;
    const court = appliquer(huit, {
      op: 'regler',
      adresse: { tranche: BATTERIE, rang: 0, id: 'motif.longueur' },
      valeur: 16,
    }).projet;
    const avant = await ouvrirLaGrille('compo-son-un-pas', { projet: { ...court, ecran: { piste: BATTERIE } } });
    const p = enCompo(avant);
    // La vitesse d'un pas d'un kit est au pied de ses lignes.
    const VITESSE = `[data-piece="pied"] [aria-label=${s(FUTS_LIGNES.vitesse)}]`;
    await p.attendre('le pied du kit', existe(VITESSE));
    const clic = (selecteur: string): Promise<unknown> => p.app.page(`document.querySelector(${s(selecteur)}).click()`);
    /** La crête de la batterie en fin de première mesure, une mesure sur deux (le motif à la croche en prend deux),
     * sur les tours à venir. */
    const fin = async (): Promise<number> => {
      await p.releves(20);
      await p.oublier();
      return p.crete(BATTERIE, 12, 16, 32);
    };

    await p.lire();
    await p.sonne(BATTERIE);
    const double = await fin();
    await clic(`${VITESSE} [role=radio]:nth-child(1)`);
    const croche = await fin();
    expect(croche, `à la double croche : ${double} dB`).toBeGreaterThan(Math.max(double + 12, SONNE));
    await p.annuler();
    expect(await fin()).toBeLessThan(croche - 12);
    await p.arreter();
    await p.sansReproche();
  });

  it('tout se touche sur chaque piste sans que le moteur refuse rien', async () => {
    /** Celui du son, ou celui d'un kit. */
    const PANNEAU = 'section:is([data-zone="son"], [data-zone="fut"]) .panneau';
    for (const piste of PISTES) {
      const avant = await ouvrirLaGrille(`compo-son-pistes-${piste}`, {
        projet: { ...morceau(), ecran: { piste } },
      });
      const p = enCompo(avant);
      await p.attendre('la zone du son', existe(PANNEAU));
      // Chaque réglette et chaque molette d'un cran, chaque choix.
      await p.app.page(`(() => {
        for (const e of document.querySelectorAll(${s(`${PANNEAU} [role=slider]`)})) {
          e.focus();
          window.touche(e, Number(e.getAttribute('aria-valuenow')) > Number(e.getAttribute('aria-valuemin')) ? 'ArrowDown' : 'ArrowUp');
        }
        for (const g of document.querySelectorAll(${s(`${PANNEAU} [role=radiogroup]`)})) {
          const libre = g.querySelector('[role=radio][aria-checked=false]');
          libre.click();
        }
      })()`);
      await p.lire();
      await p.releves(20);
      await p.arreter();
      await p.sansReproche();
      avant.app.processus.kill('SIGKILL');
      await avant.app.fin;
    }
  });
});
