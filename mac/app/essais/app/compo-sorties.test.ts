// Ce que déplient les deux retours et le général dans le mixage de la fenêtre à deux modes (S117), et la largeur d'une
// piste ; tout cela n'était qu'à Mixer : le temps et le retour de l'écho, le lieu et la durée de la réverbe, le plafond, le limiteur et le continu, le pano
// et la largeur, l'intensité et sa courbe, la crête, ce que retient le limiteur. Dans la galerie, devant un faux moteur :
// les volets aux quatre tailles, leurs gestes, leur fermeture. Avec le vrai moteur, dans le tiroir et dans la bande : chaque
// réglage s'entend et s'annule. Les vues contre les planches, volets fermés : compo-vues.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_SORTIES } from '../../src/interface/textes/compo-sorties';
import { MIXER } from '../../src/interface/textes/mixer';
import { nomDeLaPiste, type Operation, type Projet } from '../../src/modele';
import { GRAND, HORS_D_ATTEINTE, morceauCompo, MOYEN, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { auMorceauDe, BASSE, ECHO, GENERAL, projetNu, regle, REVERBE, s, toutFermer } from './parcours';

const PETITE = [1180, 760] as const;
const NOMS: Readonly<Record<number, string>> = { [ECHO]: 'Écho', [REVERBE]: 'Réverbe', [GENERAL]: 'Général' };
const TIROIR = 'section[data-tiroir="mixage"]';
const BANDE = 'section[data-zone="pistes"]';

const tranche = (ou: string, t: number): string => `${ou} [data-tranche="${t}"]`;
const nom = (ou: string, t: number): string => `${tranche(ou, t)} button.nom`;
const volet = (ou: string, t: number): string => `${tranche(ou, t)} [data-volet]`;
const rond = (ou: string, t: number, id: string): string => `${volet(ou, t)} [data-reglage="${id}"] [tabindex]`;
const bascule = (ou: string, id: string): string => `${volet(ou, GENERAL)} button[data-reglage="${id}"]`;
const synchro = (ou: string, rang: number): string =>
  `${volet(ou, ECHO)} [role=radiogroup] [role=radio]:nth-child(${rang + 1})`;

/** Le morceau des planches, l'écho et la réverbe posés sur leurs retours. */
const pose = (t: number, sorte: string, reglages: Record<string, number> = {}): Operation => ({
  op: 'poser_effet',
  tranche: t,
  emplacement: 0,
  effet: { sorte, reglages },
});
const RETOURS = [pose(ECHO, 'echo'), pose(REVERBE, 'reverbe')];

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-sorties-${process.pid}`);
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

  const A = 'window.compo.atelier';
  const M = 'window.compo.modes';
  const lire = <R>(code: string): Promise<R> => g.executer<R>(code);
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  const existe = (selecteur: string): Promise<boolean> => lire(`document.querySelector(${s(selecteur)}) !== null`);
  const attribut = (selecteur: string, quoi: string): Promise<string | null> =>
    lire(`document.querySelector(${s(selecteur)})?.getAttribute(${s(quoi)}) ?? null`);
  const texte = (selecteur: string): Promise<string> =>
    lire(`document.querySelector(${s(selecteur)}).innerText.replace(/\\s+/g, ' ').trim()`);
  const projet = (): Promise<unknown> => lire(`${A}.projet`);
  const cliquer = async (selecteur: string): Promise<void> => {
    await g.cliquer(...(await g.milieu(selecteur)));
    await image();
  };
  const annuler = async (): Promise<void> => {
    await lire(`void ${A}.annuler()`);
    await image();
  };
  const dire = async (lot: unknown[]): Promise<void> => {
    await lire(`(async () => { window.galerie.dire(${s(lot)}); await new Promise((ok) => setTimeout(ok, 40)); })()`);
  };
  async function ouvrir(taille: readonly [number, number] = PORTABLE): Promise<string> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', taille[0], taille[1]);
    expect(await g.ouvrir('compo-Socle', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    // La banque des faders, les chaînes, la largeur et les volets ne sont qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    await g.executer('void window.compo.modes.mettreExpert(true)');
    await g.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
    await lire(`(() => { for (const o of ${s(RETOURS)}) ${A}.faire(o); })()`);
    await image();
    if (await lire<boolean>(`${M}.taille.bande === 'tranches'`)) return BANDE;
    await lire(`void ${M}.deplierLeMixage()`);
    await image();
    await image();
    return TIROIR;
  }
  /** Un geste, puis une seule annulation qui rend le projet d'avant. */
  async function geste(quoi: string, faire: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    await image();
    expect(await projet(), quoi).not.toEqual(avant);
    await annuler();
    expect(await projet(), `${quoi}, annulé`).toEqual(avant);
  }
  /** Mène une molette à un bout de sa course, celui où elle n'est pas. */
  async function pousser(selecteur: string): Promise<void> {
    const avant = await attribut(selecteur, 'aria-valuenow');
    await lire(`document.querySelector(${s(selecteur)}).focus()`);
    await g.touche('End');
    if ((await attribut(selecteur, 'aria-valuenow')) === avant) await g.touche('Home');
  }
  const niveaux = (lufs: number, crete = -0.8) => ({
    type: 'niveaux',
    tranches: [],
    futs: [],
    intensite: lufs,
    intensite_morceau: lufs,
    vraie_crete: crete,
  });

  it.each([PETITE, PORTABLE, MOYEN, GRAND, [1180, 1100] as const])(
    'à %i × %i, chaque volet tient dans le mixage, tout s’y atteint et s’y lit en entier',
    async (l, h) => {
      const ou = await ouvrir([l, h]);
      await dire([niveaux(-14.2)]);
      for (const t of [ECHO, REVERBE, GENERAL]) {
        await cliquer(nom(ou, t));
        // Un seul à la fois : ouvrir le suivant ferme le précédent.
        expect(await lire(`document.querySelectorAll('[data-volet]').length`)).toBe(1);
        expect(await attribut(nom(ou, t), 'aria-expanded')).toBe('true');
        await g.photographier(join(DOSSIER, `volet-${l}-${h}-${t}.png`), l, h);
        expect(
          await lire(`(() => {
            const v = document.querySelector(${s(volet(ou, t))});
            const r = v.getBoundingClientRect();
            const zone = document.querySelector(${s(ou)}).getBoundingClientRect();
            const fautes = [];
            if (r.left < zone.left || r.top < zone.top || r.right > zone.right || r.bottom > zone.bottom) fautes.push('hors du mixage');
            if (v.scrollHeight > v.clientHeight || v.scrollWidth > v.clientWidth) fautes.push('déborde');
            for (const e of v.querySelectorAll('button, [role=slider], [role=radio], [role=img], [role=meter], .rond')) {
              const c = e.getBoundingClientRect();
              if (c.left < r.left || c.right > r.right || c.bottom > r.bottom) fautes.push('sort : ' + (e.getAttribute('aria-label') ?? e.className));
              const vu = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2);
              if (!(e.contains(vu) || vu?.contains(e))) fautes.push('couvert : ' + (e.getAttribute('aria-label') ?? e.className));
            }
            for (const e of v.querySelectorAll('.nom, .valeur, .mot, .retient, .intensite, .poser, [role=radio]'))
              if (e.scrollWidth > e.clientWidth + 0.5 && e.clientWidth > 0) fautes.push('rogné : ' + e.innerText);
            return fautes;
          })()`),
          `${NOMS[t]}`,
        ).toEqual([]);
      }
      // Refermé par son nom : plus rien de lui, et tout le mixage s'atteint.
      await cliquer(nom(ou, GENERAL));
      expect(await existe('[data-volet]')).toBe(false);
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
    },
    60_000,
  );

  it.each([
    ['le tiroir', PORTABLE],
    ['la bande', GRAND],
  ] as const)('%s : chaque réglage d’un volet s’annule d’un coup', async (_, taille) => {
    const ou = await ouvrir(taille);
    await cliquer(nom(ou, ECHO));
    for (const id of ['echo.temps_pas', 'echo.retour', 'tranche.pano', 'tranche.largeur'])
      await geste(id, () => pousser(rond(ou, ECHO, id)));
    await geste('libre', () => cliquer(synchro(ou, 1)));
    // Libre, la molette du temps mène l'autre réglage.
    await cliquer(synchro(ou, 1));
    expect(await existe(rond(ou, ECHO, 'echo.temps_pas'))).toBe(false);
    await geste('echo.temps', () => pousser(rond(ou, ECHO, 'echo.temps')));
    await cliquer(nom(ou, REVERBE));
    for (const id of ['reverbe.lieu', 'reverbe.duree', 'tranche.pano', 'tranche.largeur'])
      await geste(id, () => pousser(rond(ou, REVERBE, id)));
    await cliquer(nom(ou, GENERAL));
    for (const id of ['general.plafond', 'tranche.largeur']) await geste(id, () => pousser(rond(ou, GENERAL, id)));
    for (const id of ['general.limiteur', 'general.continu']) await geste(id, () => cliquer(bascule(ou, id)));
    // La pastille de la tranche et la bascule du volet disent le même limiteur.
    const pastille = `${tranche(ou, GENERAL)} button.effet[aria-pressed]`;
    const avant = await attribut(bascule(ou, 'general.limiteur'), 'aria-checked');
    expect(await attribut(pastille, 'aria-pressed')).toBe(avant);
    await cliquer(bascule(ou, 'general.limiteur'));
    expect(await attribut(pastille, 'aria-pressed')).toBe(avant === 'true' ? 'false' : 'true');
  });

  it.each([PETITE, PORTABLE, MOYEN, GRAND])(
    'à %i × %i, une piste échange son pano et sa largeur, sur place',
    async (l, h) => {
      const ou = await ouvrir([l, h]);
      const T = `${tranche(ou, 1)} `;
      const lettre = (quoi: string): string => `${T}button[aria-label=${s(COMPO_SORTIES.montrer(quoi, 'Basse'))}]`;
      const larg = `${T}[data-reglage="tranche.largeur"] [tabindex]`;
      expect(await existe(larg)).toBe(false);
      await cliquer(lettre(MIXER.ronds.largeur));
      await geste('la largeur', () => pousser(larg));
      expect(await existe(`${T}[data-reglage="tranche.pano"]`)).toBe(false);
      await pousser(larg);
      await cliquer(lettre(MIXER.ronds.pano));
      expect(await existe(`${T}[data-reglage="tranche.pano"]`)).toBe(true);
      // Changée, elle garde sa lettre à l'écran.
      await g.photographier(join(DOSSIER, `largeur-${l}.png`), l, h);
      expect(await lire(`getComputedStyle(document.querySelector(${s(lettre(MIXER.ronds.largeur))})).opacity`)).toBe(
        '1',
      );
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
    },
    60_000,
  );

  it('un retour sans son effet propose de le poser, et l’annuler le retire', async () => {
    const ou = await ouvrir();
    for (const [t, sorte] of [
      [ECHO, 'echo'],
      [REVERBE, 'reverbe'],
    ] as const) {
      await lire(`void ${A}.faire({ op: 'poser_effet', tranche: ${t}, emplacement: 0, effet: null })`);
      await cliquer(nom(ou, t));
      const poser = `${volet(ou, t)} button.poser`;
      expect(await texte(poser)).toBe(MIXER.ronds.poser[sorte]);
      expect(await existe(`${volet(ou, t)} [data-reglage^="${sorte}."]`)).toBe(false);
      await geste(`poser ${sorte}`, () => cliquer(poser));
      await cliquer(poser);
      expect(await existe(`${volet(ou, t)} [data-reglage^="${sorte}."]`)).toBe(true);
    }
  });

  it('Échap ferme le volet avant le tiroir, et rend le focus à son nom ; une saisie garde le sien', async () => {
    const ou = await ouvrir();
    await cliquer(nom(ou, ECHO));
    await lire(`document.querySelector(${s(rond(ou, ECHO, 'echo.retour'))}).focus()`);
    await g.touche('Enter');
    await image();
    if (await existe(`${volet(ou, ECHO)} input`)) {
      await g.touche('Escape');
      await image();
      expect(await existe(`${volet(ou, ECHO)} input`)).toBe(false);
      expect(await existe(volet(ou, ECHO)), 'la saisie seule se ferme').toBe(true);
    }
    await g.touche('Escape');
    await image();
    expect(await existe('[data-volet]')).toBe(false);
    expect(await lire(`document.activeElement === document.querySelector(${s(nom(ou, ECHO))})`)).toBe(true);
    expect(await lire(`${M}.tiroir`)).toBe('mixage');
    // La croix le ferme aussi ; rouvert, le tiroir n'en garde rien.
    await cliquer(nom(ou, GENERAL));
    await cliquer(`${volet(ou, GENERAL)} button[aria-label=${s(COMPO_SORTIES.fermer)}]`);
    expect(await existe('[data-volet]')).toBe(false);
    await cliquer(nom(ou, GENERAL));
    await lire(`void ${M}.replierLeMixage()`);
    await image();
    await lire(`void ${M}.deplierLeMixage()`);
    await image();
    expect(await existe('[data-volet]')).toBe(false);
  });

  it('le volet reste ouvert pendant qu’on mène un fader ou qu’on choisit une piste', async () => {
    const ou = await ouvrir();
    await cliquer(nom(ou, GENERAL));
    await geste('le fader des accords', () =>
      pousser(`${tranche(ou, 0)} [data-reglage="tranche.volume"] [role=slider]`),
    );
    await cliquer(`${tranche(ou, 1)} .choisir`);
    expect(await existe(volet(ou, GENERAL))).toBe(true);
  });

  it('la sortie : en boucle, la courbe dit la dernière minute ; le morceau, son fil ; fermée, elle n’écoute plus', async () => {
    const ou = await ouvrir();
    const v = volet(ou, GENERAL);
    const points = async (): Promise<number> =>
      ((await attribut(`${v} .courbe .trait`, 'd')) ?? '').split(/[ML]/).filter((x) => x !== '').length;
    const position = { type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }; // prettier-ignore
    const deroule = (lecture: number, pas_scene: number) => ({ type: 'deroule', lecture, fini: 0, scene: 0, mesure: 0, mesures: 8, pas_scene, suivante: 1, demandee: 0, reste: 8 }); // prettier-ignore
    const demiSeconde = (lufs: number) => Array.from({ length: 15 }, () => niveaux(lufs));
    const ecoutes = (): Promise<number> => lire(`window.compo.pont.envoyes.filter((m) => m.type === 'ecoute').length`);
    const demandes = await ecoutes();
    await dire([position, ...demiSeconde(-20)]);
    await cliquer(nom(ou, GENERAL));
    // Ce qui a sonné volet fermé n'a pas été gardé.
    expect(await points()).toBe(0);
    await dire([...demiSeconde(-20), ...demiSeconde(-16), ...demiSeconde(-15)]);
    expect(await points()).toBe(3);
    expect(await texte(`${v} [data-volet] .mot, ${v} .tete .mot`)).toBe(COMPO_SORTIES.recent);
    expect(await texte(`${v} [data-intensite]`)).toBe('−15.0');
    expect(await texte(`${v} [data-crete]`)).toBe(MIXER.sortie.crete('−0.8').replace(/\s+/g, ' '));
    await dire([{ type: 'baisses', tranches: Array.from({ length: 8 }, () => ({ points: Array(8).fill(0) })), limiteur: 3.4 }]); // prettier-ignore
    expect(await texte(`${v} [data-retient]`)).toBe('−3.4');
    expect(await attribut(`${v} [role=meter][aria-label=${s(MIXER.sortie.retient)}]`, 'aria-valuenow')).toBe('3.4');
    await dire([{ type: 'largeur', commun: 0.4 }]);
    expect(await texte(`${v} [data-largeur] .mot`)).toBe(MIXER.sortie.phases.sansTrou);
    await dire([{ type: 'largeur', commun: -0.5 }]);
    expect(await texte(`${v} [data-largeur] .mot`)).toBe(MIXER.sortie.phases.horsPhase);
    await g.photographier(join(DOSSIER, 'sortie.png'), ...PORTABLE);
    // Le morceau : la même courbe, rangée le long de lui, et sa tête de lecture.
    await dire([deroule(1, 0), niveaux(-20), deroule(1, 32), niveaux(-16)]);
    expect(await texte(`${v} .tete .mot`)).toBe(MIXER.sortie.fil);
    expect(await existe(`${v} .tete-de-lecture`)).toBe(true);
    expect(await points()).toBeGreaterThan(0);
    await dire([deroule(0, 32)]);
    // Refermé, plus rien ; rouvert, la minute repart de rien. Aucune mesure de plus n'a été demandée au moteur.
    await cliquer(nom(ou, GENERAL));
    await dire([...demiSeconde(-12), ...demiSeconde(-12)]);
    await cliquer(nom(ou, GENERAL));
    expect(await points()).toBe(0);
    expect(await ecoutes()).toBe(demandes);
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Un tour de deux mesures à 240 : un pas y dure 62,5 ms, deux relevés du moteur. */
  const TOUR = 32;
  /** Une seule note, au premier pas : ce que les retours en font se lit à sa place dans le tour. */
  const uneNote = (duree: number, note = 45): Operation[] => [
    auMorceauDe('morceau.tempo', 240),
    regle(BASSE, 'motif.suit', 0),
    regle(BASSE, 'motif.longueur', TOUR),
    regle(BASSE, 'pas.actif', 1),
    regle(BASSE, 'pas.note', note),
    regle(BASSE, 'pas.duree', duree),
  ];
  /** Les deux voies de chaque tranche, et le pas où elles s'entendent. */
  const TOUTES = `(() => {
    window.toutes = [];
    let [pas, voies] = [null, []];
    window.atelier.moteur.recevoir((lot) => {
      for (const m of lot) {
        if (m.type === 'position') pas = m.lecture === 1 ? m.pas_morceau % ${TOUR} : null;
        if (m.type === 'niveaux') voies = m.tranches.map((t) => [t.crete_g, t.crete_d]);
      }
      if (pas !== null) window.toutes.push({ pas, voies });
    });
    /** Un tour entier, le deuxième depuis qu'on a oublié : ce qui sonnait avant s'est tu. */
    window.unTour = () => {
      const debuts = window.toutes.flatMap((r, i) => (i > 0 && r.pas < window.toutes[i - 1].pas ? [i] : []));
      return debuts.length < 3 ? null : window.toutes.slice(debuts[1], debuts[2]);
    };
  })()`;
  interface Releve {
    pas: number;
    voies: [number, number][];
  }
  async function unTour(p: Compo): Promise<Releve[]> {
    await p.app.page('window.toutes.length = 0');
    return p.attendre<Releve[]>('un tour', 'window.unTour()');
  }
  const haut = (tour: Releve[], t: number, de = 0, a = TOUR, voies: readonly (0 | 1)[] = [0, 1]): number =>
    Math.max(
      -200,
      ...tour.filter((r) => r.pas >= de && r.pas < a).flatMap((r) => voies.map((v) => r.voies[t]?.[v] ?? -200)),
    );
  /** Le pas où la tranche se met à sonner. */
  const depart = (tour: Releve[], t: number): number | undefined =>
    tour.find((r) => Math.max(...(r.voies[t] ?? [-200])) > -50)?.pas;

  const ENDROITS = [
    ['le tiroir', PORTABLE, TIROIR],
    ['la bande', MOYEN, BANDE],
  ] as const;
  async function partir(quoi: string, taille: readonly [number, number], projet: Projet): Promise<Compo> {
    // La banque des faders, les chaînes, la largeur et les volets ne sont qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    const p = await ouvrirCompo(quoi, taille, { projet, expert: true });
    await p.app.page(TOUTES);
    if (taille === PORTABLE) await p.tiroir('mixage');
    return p;
  }
  const clic = async (p: Compo, selecteur: string): Promise<void> => {
    await p.attendre(selecteur, `document.querySelector(${s(selecteur)}) !== null`);
    await p.app.page(`document.querySelector(${s(selecteur)}).click()`);
  };

  it.each(ENDROITS)(
    '%s : le temps, calé ou libre, et le retour de l’écho s’entendent et s’annulent, son pano et sa largeur aussi',
    async (_, taille, ou) => {
      const echo = { 'echo.temps_pas': 4, 'echo.temps': 1000, 'echo.retour': 0, 'echo.melange': 100 };
      const p = await partir(
        'compo-sorties-echo',
        taille,
        projetNu(...uneNote(1), regle(BASSE, 'tranche.envoi_echo', 100), pose(ECHO, 'echo', echo)),
      );
      await p.lire();
      await clic(p, nom(ou, ECHO));
      // Une seule répétition : elle part quatre pas après la note.
      const auQuatrieme = async (): Promise<void> => {
        const d = depart(await unTour(p), ECHO);
        expect(d).toBeGreaterThanOrEqual(3);
        expect(d).toBeLessThanOrEqual(6);
      };
      await auQuatrieme();
      await p.touche('End', {}, rond(ou, ECHO, 'echo.temps_pas'));
      expect(depart(await unTour(p), ECHO)).toBeGreaterThanOrEqual(15);
      await p.annuler();
      await auQuatrieme();
      // Libre : une seconde, seize pas ; puis au plus court, tout de suite.
      await clic(p, synchro(ou, 1));
      expect(depart(await unTour(p), ECHO)).toBeGreaterThanOrEqual(15);
      await p.touche('Home', {}, rond(ou, ECHO, 'echo.temps'));
      expect(depart(await unTour(p), ECHO)).toBeLessThanOrEqual(2);
      await p.annuler();
      await p.annuler();
      await auQuatrieme();

      // Le retour : à zéro, la fin du tour se tait ; à fond, les répétitions n'en finissent pas.
      expect(haut(await unTour(p), ECHO, 16)).toBeLessThan(-100);
      await p.touche('End', {}, rond(ou, ECHO, 'echo.retour'));
      expect(haut(await unTour(p), ECHO, 16)).toBeGreaterThan(-50);
      await p.annuler();
      expect(haut(await unTour(p), ECHO, 16)).toBeLessThan(-100);

      // L'écho croisé rend sa première répétition à gauche : la largeur à zéro la met des deux côtés, le pano à droite.
      const ecart = async (): Promise<number> => {
        const tour = await unTour(p);
        return haut(tour, ECHO, 0, TOUR, [0]) - haut(tour, ECHO, 0, TOUR, [1]);
      };
      expect(await ecart()).toBeGreaterThan(40);
      await p.touche('Home', {}, rond(ou, ECHO, 'tranche.largeur'));
      expect(Math.abs(await ecart())).toBeLessThan(0.5);
      await p.touche('End', {}, rond(ou, ECHO, 'tranche.pano'));
      expect(await ecart()).toBeLessThan(-40);
      await p.annuler();
      await p.annuler();
      expect(await ecart()).toBeGreaterThan(40);
      await p.photo('echo');
      await p.sansReproche();
    },
    300_000,
  );

  it.each(ENDROITS)(
    '%s : le lieu et la durée de la réverbe s’entendent et s’annulent',
    async (_, taille, ou) => {
      const reverbe = { 'reverbe.duree': 100, 'reverbe.melange': 100 };
      const p = await partir(
        'compo-sorties-reverbe',
        taille,
        projetNu(...uneNote(1), regle(BASSE, 'tranche.envoi_reverbe', 100), pose(REVERBE, 'reverbe', reverbe)),
      );
      await p.lire();
      await clic(p, nom(ou, REVERBE));
      expect(haut(await unTour(p), REVERBE, 16)).toBeLessThan(-100);
      await p.touche('End', {}, rond(ou, REVERBE, 'reverbe.duree'));
      expect(haut(await unTour(p), REVERBE, 16)).toBeGreaterThan(-50);
      await p.annuler();
      const avant = await unTour(p);
      expect(haut(avant, REVERBE, 16)).toBeLessThan(-100);

      const crete = haut(avant, REVERBE);
      await p.touche('End', {}, rond(ou, REVERBE, 'reverbe.lieu'));
      const ailleurs = haut(await unTour(p), REVERBE);
      await p.annuler();
      const rendu = haut(await unTour(p), REVERBE);
      expect(Math.abs(ailleurs - crete)).toBeGreaterThan(1);
      expect(Math.abs(rendu - crete)).toBeLessThan(0.3);
      await p.sansReproche();
    },
    300_000,
  );

  it.each(ENDROITS)(
    '%s : le plafond, le limiteur et la largeur du général s’entendent et s’annulent',
    async (_, taille, ou) => {
      // Une note tenue, tout à droite, et poussée : elle passe le plafond.
      const p = await partir(
        'compo-sorties-general',
        taille,
        projetNu(
          ...uneNote(24),
          regle(BASSE, 'tranche.volume', 6),
          regle(BASSE, 'tranche.pano', 100),
          pose(BASSE, 'distorsion', { 'distorsion.genre': 2, 'distorsion.forme': 100, 'distorsion.gain': 24 }),
        ),
      );
      await p.lire();
      await clic(p, nom(ou, GENERAL));
      const sortie = async (voies?: readonly (0 | 1)[]): Promise<number> =>
        haut(await unTour(p), GENERAL, 0, TOUR, voies);
      const retient = `document.querySelector('[data-retient]').innerText`;

      expect(await sortie()).toBeGreaterThan(-1);
      expect(await sortie()).toBeLessThan(0);
      await p.attendre('le limiteur retient, et le volet le dit', `${retient}.startsWith('−')`);
      await p.touche('Home', {}, rond(ou, GENERAL, 'general.plafond'));
      expect(await sortie()).toBeLessThan(-11.5);
      await p.annuler();
      expect(await sortie()).toBeGreaterThan(-1);

      await clic(p, bascule(ou, 'general.limiteur'));
      expect(await sortie()).toBeGreaterThan(0.5);
      await p.attendre('il ne retient plus rien', `${retient} === ${s(MIXER.sortie.rien)}`);
      // Tout est à droite : la largeur à zéro le met des deux côtés.
      expect(await sortie([0])).toBeLessThan(-60);
      await p.touche('Home', {}, rond(ou, GENERAL, 'tranche.largeur'));
      expect(await sortie([0])).toBeGreaterThan(-20);
      await p.annuler();
      expect(await sortie([0])).toBeLessThan(-60);
      await p.annuler();
      expect(await sortie()).toBeLessThan(0);
      await p.photo('general');
      await p.sansReproche();
    },
    300_000,
  );

  it.each(ENDROITS)(
    '%s : la largeur d’une piste s’entend et s’annule',
    async (_, taille, ou) => {
      // Un écho croisé, sans le son direct ni retour, rend sa seule répétition à gauche.
      const echo = { 'echo.temps_pas': 4, 'echo.retour': 0, 'echo.melange': 100 };
      const p = await partir('compo-sorties-piste', taille, projetNu(...uneNote(1), pose(BASSE, 'echo', echo)));
      await p.lire();
      const ecart = async (): Promise<number> => {
        const tour = await unTour(p);
        return haut(tour, BASSE, 0, TOUR, [0]) - haut(tour, BASSE, 0, TOUR, [1]);
      };
      expect(await ecart()).toBeGreaterThan(40);
      await clic(
        p,
        `${tranche(ou, BASSE)} button[aria-label=${s(COMPO_SORTIES.montrer(MIXER.ronds.largeur, nomDeLaPiste(projetNu(), BASSE)))}]`,
      );
      await p.touche('Home', {}, `${tranche(ou, BASSE)} [data-reglage="tranche.largeur"] [tabindex]`);
      expect(Math.abs(await ecart())).toBeLessThan(0.5);
      await p.annuler();
      expect(await ecart()).toBeGreaterThan(40);
      await p.sansReproche();
    },
    120_000,
  );

  it.each(ENDROITS)(
    '%s : le continu du général s’entend et s’annule',
    async (_, taille, ou) => {
      // La note 0 est un sinus à 8,2 Hz : le passe-haut à 5,1 Hz du coupe-continu y perd 1,4 dB, et rien plus haut.
      const p = await partir(
        'compo-sorties-continu',
        taille,
        projetNu(
          ...uneNote(24, 0),
          regle(BASSE, 'osc1.onde', 3),
          regle(BASSE, 'filtre1.actif', 0),
          regle(GENERAL, 'general.continu', 1),
        ),
      );
      await p.lire();
      await clic(p, nom(ou, GENERAL));
      // Au milieu de la note : à son attaque, le filtre n'a encore rien retiré.
      const tenue = async (): Promise<number> => haut(await unTour(p), GENERAL, 8, 20);
      const coupe = await tenue();
      await clic(p, bascule(ou, 'general.continu'));
      expect((await tenue()) - coupe).toBeCloseTo(1.4, 0);
      expect((await tenue()) - coupe).toBeGreaterThan(1);
      await p.annuler();
      expect(Math.abs((await tenue()) - coupe)).toBeLessThan(0.2);
      await p.sansReproche();
    },
    120_000,
  );

  it.each(ENDROITS)(
    '%s : pendant la lecture, l’intensité et sa courbe, la crête et la largeur se lisent ; fermé, plus rien',
    async (_, taille, ou) => {
      const p = await partir('compo-sorties-mesures', taille, morceauCompo());
      const v = volet(ou, GENERAL);
      const lire = (quoi: string): string => `document.querySelector(${s(`${v} ${quoi}`)})`;
      await clic(p, nom(ou, GENERAL));
      await p.attendre('rien encore', `${lire('[data-intensite]')}.innerText === ${s(MIXER.sortie.rien)}`);
      await p.lire();
      await p.attendre('une intensité', `/^−\\d+\\.\\d$/.test(${lire('[data-intensite]')}.innerText)`);
      await p.attendre(
        'une crête',
        `${lire('[data-crete]')}.innerText !== ${s(MIXER.sortie.crete(MIXER.sortie.rien))}`,
      );
      const points = `(${lire('.courbe .trait')}.getAttribute('d') ?? '').split(/[ML]/).filter((x) => x !== '').length`;
      await p.attendre('la courbe avance', `${points} >= 4`);
      await p.attendre('la largeur', `${lire('[data-largeur] .mot')}.innerText === ${s(MIXER.sortie.phases.sansTrou)}`);
      // Ce que dit le volet est ce que dit le moteur.
      await p.arreter();
      const dit = (await p.recus('niveaux')).at(-1)?.vraie_crete ?? 0;
      const ecrit = await p.app.page<string>(`${lire('[data-crete]')}.innerText`);
      expect(Number(/−?\d+\.\d/.exec(ecrit)?.[0].replace('−', '-'))).toBeCloseTo(dit, 0);
      await p.photo('mesures');
      await clic(p, nom(ou, GENERAL));
      await p.attendre('plus de volet', `document.querySelector('[data-volet]') === null`);
      expect(await p.recus('spectres')).toEqual([]);
      expect(await p.recus('sondes')).toEqual([]);
      await p.sansReproche();
    },
    120_000,
  );
});
