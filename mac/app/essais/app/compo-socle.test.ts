// Le socle de la fenêtre à deux modes (S100) : dans la galerie, devant un faux moteur, chaque zone vide a la place
// qu'écrivent les maquettes aux six tailles de donnees.json, rien ne sort de la fenêtre, Compo et Live s'échangent,
// les tiroirs se déplient, les feuilles d'aujourd'hui s'y ouvrent ; dans l'app, elle s'ouvre par défaut et le menu
// Présentation passe d'une fenêtre à l'autre ; avec le vrai moteur, lire, arrêter, le tempo et la
// tonalité. Sa barre contre les planches : compo-vues.test.ts.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { taille, TIROIRS, type NomDeZone, type Place } from '../../src/interface/modes/taille';
import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { MODES_TEXTES } from '../../src/interface/textes/modes';
import { A_PORTEE, GRAND, HORS_D_ATTEINTE, MOYEN, OU, ouvrirCompo, PORTABLE, type Ou } from './compo';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, type Lancee } from './lancer';
import { BASSE, BATTERIE, s, toutFermer } from './parcours';

const T = MODES_TEXTES;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
/** Le mot des zones dont la place est encore vide ; celles qui sont posées (modes/zones/<nom>/) n'en disent plus. */
const ZONES_POSEES = join(import.meta.dirname, '..', '..', 'src', 'interface', 'modes', 'zones');
const motsVides = (zones: readonly NomDeZone[]): string[] =>
  zones.filter((z) => !existsSync(join(ZONES_POSEES, z, 'Zone.svelte'))).map((z) => T.vides[z]);
/** Un tiroir dit son mot tant qu'il est vide ; posé (modes/tiroirs/<nom>/), il n'en dit plus. */
const TIROIRS_POSES = join(import.meta.dirname, '..', '..', 'src', 'interface', 'modes', 'tiroirs');
const tiroirVide = (nom: string): boolean => !existsSync(join(TIROIRS_POSES, nom, 'Tiroir.svelte'));
const MOTS = `[...document.querySelectorAll('section[data-zone]')].map((z) => z.innerText.trim()).filter((t) => ${s(Object.values(T.vides))}.includes(t))`;
/** Ce que montre Compo d'après la piste choisie : un kit a ses deux zones à lui (S300), aux places de celles d'une
 * mélodie. Les planches s'ouvrent sur la batterie. */
const ECRANS = [
  { quoi: 'un kit', piste: BATTERIE, centre: 'futs', droite: 'fut' },
  { quoi: 'une mélodie', piste: BASSE, centre: 'grille', droite: 'son' },
] as const;
type Ecran = (typeof ECRANS)[number];
const [UN_KIT, UNE_MELODIE] = ECRANS;
/** Les zones de Compo pour cette piste, à la place que dit la mise en page. */
const enCompo = (e: Ecran, l: number, h: number, choix: { replie?: boolean } = {}): Record<string, Place> => {
  const z = taille(l, h, choix).zones;
  return { [e.centre]: z.grille, [e.droite]: z.son, pistes: z.pistes };
};
const enLive = (l: number, h: number): Record<string, Place> => {
  const z = taille(l, h).zones;
  return { scenes: z.scenes, live: z.live, pistes: z.pistes };
};

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-socle-${process.pid}`);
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

  async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const ou = (): Promise<Ou> => lire(OU);
  const pastille = (mode: 'compo' | 'live'): string =>
    `header [role=radiogroup] [role=radio]:nth-child(${mode === 'compo' ? 1 : 2})`;
  const choisir = async (piste: number): Promise<void> => {
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    await image();
  };

  describe('aux six tailles des maquettes', () => {
    it.each(TAILLES)('%i × %i : chaque zone vide a exactement sa place, rien ne sort de la fenêtre', async (l, h) => {
      await ouvrir('compo-Socle', l, h);
      const t = taille(l, h);
      for (const e of ECRANS) {
        await choisir(e.piste);
        const compoVu = await ou();
        expect(compoVu, e.quoi).toMatchObject({ mode: 'compo', tiroir: null, feuille: null, bande: t.bande });
        expect(compoVu.zones, e.quoi).toEqual(enCompo(e, l, h));
        // Une zone qui manque dit son mot, dans sa place.
        expect(await lire(MOTS), e.quoi).toEqual(motsVides([e.centre, e.droite, 'pistes']));
        expect(await lire(HORS_D_ATTEINTE), e.quoi).toEqual([]);
        await g.photographier(join(DOSSIER, `compo-${e.centre}-${l}-${h}.png`), l, h);
      }

      // Live : les scènes à la place de la grille, le live à celle du son, les mêmes pistes dessous.
      await cliquer(pastille('live'));
      await image();
      const liveVu = await ou();
      expect(liveVu.mode).toBe('live');
      expect(liveVu.zones).toEqual(enLive(l, h));
      expect(await lire(MOTS)).toEqual(motsVides(['scenes', 'live', 'pistes']));
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
      // Rien ne défile, rien ne dépasse de la fenêtre.
      expect(
        await lire(`(() => {
          const f = document.querySelector('.fenetre');
          return f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight
            || document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight;
        })()`),
      ).toBe(false);
      await g.photographier(join(DOSSIER, `live-${l}-${h}.png`), l, h);
    });

    it.each(TAILLES)('%i × %i : la lecture est au milieu de la fenêtre, et n’en bouge pas', async (l, h) => {
      await ouvrir('compo-Socle', l, h);
      const milieu = (): Promise<number> =>
        lire(`(() => { const r = ${q('header .milieu')}.getBoundingClientRect(); return r.x + r.width / 2; })()`);
      expect(Math.abs((await milieu()) - l / 2)).toBeLessThanOrEqual(1.5);
      const places = new Set<number>();
      for (const pas of [0, 9, 17, 34, 63, 64 * 9 + 5, 64 * 15 + 63]) {
        places.add(
          await lire<number>(`(async () => {
            window.galerie.dire([{ type: 'position', lecture: 1, mesure: ${Math.floor(pas / 16)}, temps: ${Math.floor((pas % 16) / 4)},
              pas: ${pas % 4}, pas_morceau: ${pas}, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);
            await new Promise((ok) => requestAnimationFrame(ok));
            return ${q('header .lecture')}.getBoundingClientRect().x;
          })()`),
        );
      }
      expect(places.size).toBe(1);
      // Les deux contrôleurs branchés et un long nom de projet : rien ne se recouvre dans la barre.
      await lire(`(async () => {
        window.compo.lieux.manettes = { apc: true, minilab: true, bcr: false, lies: true, reperes: false };
        window.compo.atelier.faire({ op: 'nommer', cible: { quoi: 'projet' }, nom: 'Un morceau au nom vraiment très long, pour voir' });
        await new Promise((ok) => requestAnimationFrame(ok));
      })()`);
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
      const cotes = await lire<number[]>(
        `['.gauche', '.milieu', '.droite'].flatMap((c) => { const r = document.querySelector('header ' + c).getBoundingClientRect(); return [r.left, r.right]; })`,
      );
      expect(cotes).toEqual([...cotes].sort((a, b) => a - b));
      expect(Math.abs((await milieu()) - l / 2)).toBeLessThanOrEqual(1.5);
    });
  });

  it.each(ECRANS)('la fenêtre qu’on tire, sur $quoi : la mise en page suit dans l’image même, sans saut', async (e) => {
    await ouvrir('compo-Socle');
    await choisir(e.piste);
    // À chaque changement de taille, ce qui se dessinera à l'image suivante : relevé juste avant qu'elle soit peinte.
    await lire(`(() => {
      window.vus = [];
      addEventListener('resize', () => requestAnimationFrame(() => window.vus.push({ l: innerWidth, h: innerHeight, ou: ${OU} })));
    })()`);
    const pas: [number, number][] = [];
    for (let k = 0; k <= 40; k++) pas.push([1180 + Math.round(k * 34.5), 760 + Math.round(k * 17)]);
    for (const [l, h] of [...pas, ...pas.toReversed()]) {
      await g.commande('Emulation.setDeviceMetricsOverride', {
        width: l,
        height: h,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await image();
      await image();
    }
    const vus = await lire<{ l: number; h: number; ou: Ou }[]>('window.vus');
    expect(vus.length).toBeGreaterThanOrEqual(80);
    const tailles = new Set<string>();
    const bandes = new Set<string>();
    for (const v of vus) {
      expect(v.ou.zones, `${v.l} × ${v.h}`).toEqual(enCompo(e, v.l, v.h));
      expect(v.ou.bande).toBe(taille(v.l, v.h).bande);
      tailles.add(`${v.l} × ${v.h}`);
      bandes.add(v.ou.bande);
    }
    // On est bien passé par toutes les tailles, et la bande a changé de forme en route.
    expect(tailles.size).toBe(pas.length);
    expect([...bandes].sort()).toEqual(['places', 'tranches']);
    await g.commande('Emulation.clearDeviceMetricsOverride');
  });

  describe('Compo et Live', () => {
    it('la pastille et Tab les échangent ; la teinte suit ; le mode se garde avec le projet', async () => {
      await ouvrir('compo-Socle');
      const teinte = (nom: string): Promise<boolean> =>
        lire(
          `((t) => t.getPropertyValue('--piste') === t.getPropertyValue('--${nom}'))(getComputedStyle(${q('.fenetre')}))`,
        );
      expect(await lire(`${q(pastille('compo'))}.getAttribute('aria-checked')`)).toBe('true');
      expect(await teinte('cyan')).toBe(true);
      await g.touche('Tab');
      await image();
      expect((await ou()).mode).toBe('live');
      expect(await lire(`${q(pastille('live'))}.getAttribute('aria-checked')`)).toBe('true');
      expect(await teinte('rose')).toBe(true);
      expect(await lire(`window.compo.atelier.ecran['modes.mode']`)).toBe('live');
      // Une touche tenue ne fait pas clignoter le mode.
      await g.touche('Tab', { repetee: true });
      await image();
      expect((await ou()).mode).toBe('live');
      await g.touche('Tab');
      await image();
      expect((await ou()).mode).toBe('compo');
      // La piste choisie donne sa teinte à la fenêtre.
      await lire(
        `(async () => { window.compo.lieux.choisirPiste(3); await new Promise((ok) => requestAnimationFrame(ok)); })()`,
      );
      expect(await teinte('violet')).toBe(true);
      // Changer de mode ne touche pas au projet, ne s'annule pas, et n'envoie rien au moteur.
      const etat = `JSON.stringify([window.compo.atelier.projet.pistes, window.compo.atelier.aAnnuler, window.compo.pont.envoyes.length])`;
      await lire('new Promise((ok) => setTimeout(ok, 80))');
      const avant = await lire<string>(etat);
      await cliquer(pastille('live'));
      await lire('new Promise((ok) => setTimeout(ok, 80))');
      expect((await ou()).mode).toBe('live');
      expect(await lire<string>(etat)).toBe(avant);
    });

    it('dans une feuille, Tab reste au focus ; Échap la ferme, et le mode n’a pas bougé', async () => {
      await ouvrir('compo-Socle');
      await cliquer('header .exporter button');
      await image();
      expect((await ou()).feuille).toBe('exporter');
      await g.touche('Tab');
      await image();
      expect(await ou()).toMatchObject({ mode: 'compo', feuille: 'exporter' });
      expect(await lire(`${q('[data-feuille]')}.contains(document.activeElement)`)).toBe(true);
      await g.touche('Escape');
      await image();
      expect(await ou()).toMatchObject({ mode: 'compo', feuille: null });
    });
  });

  describe('les tiroirs', () => {
    const deplier = (nom: string | null): Promise<unknown> =>
      lire(`(async () => {
        if (${s(nom)} === null) window.compo.modes.fermerTiroir(); else window.compo.modes.ouvrirTiroir(${s(nom)});
        await new Promise((ok) => requestAnimationFrame(ok));
      })()`);
    const place = (selecteur: string): Promise<Place> =>
      lire(
        `(() => { const r = ${q(selecteur)}.getBoundingClientRect(); return { x: r.x, y: r.y, largeur: r.width, hauteur: r.height }; })()`,
      );
    /** Ce qu'on toucherait au milieu de cette zone : elle-même, ou ce qui la recouvre. */
    const auMilieu = (zone: string): Promise<string> =>
      lire(`(() => {
        const r = ${q(`section[data-zone="${zone}"]`)}.getBoundingClientRect();
        const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return e.closest('section[data-tiroir]') ? 'tiroir' : e.closest('section[data-zone]')?.dataset.zone ?? e.className;
      })()`);
    const inertes = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('section[data-zone]')].filter((z) => z.inert).map((z) => z.dataset.zone)`);

    it.each(TAILLES.filter(([l, h]) => taille(l, h).bande === 'places'))(
      '%i × %i : chacun à sa place ; ce qu’il recouvre ne se touche plus, le reste vit',
      async (l, h) => {
        await ouvrir('compo-Socle', l, h);
        const t = taille(l, h);
        for (const nom of TIROIRS) {
          await deplier(nom);
          expect((await ou()).tiroir, nom).toBe(nom);
          expect(await place('section[data-tiroir]'), nom).toEqual(t.tiroirs[nom]);
          // Vide, il dit son mot.
          if (tiroirVide(nom))
            expect(await lire(`${q('section[data-tiroir]')}.innerText.trim()`)).toBe(T.tiroirs.vide(nom));
          expect(await lire(A_PORTEE)).toEqual([]);
        }
        // Le mixage recouvre tout ; le son en grand laisse la bande des pistes ; les accords laissent aussi le son.
        for (const { quoi, piste, centre, droite } of ECRANS) {
          await deplier(null);
          await choisir(piste);
          await deplier('mixage');
          expect(await inertes(), quoi).toEqual([centre, droite, 'pistes']);
          expect(await auMilieu('pistes'), quoi).toBe('tiroir');
          await g.photographier(join(DOSSIER, `tiroir-mixage-${centre}-${l}-${h}.png`), l, h);
          await deplier('son');
          expect(await inertes(), quoi).toEqual([centre, droite]);
          expect([await auMilieu(centre), await auMilieu('pistes')], quoi).toEqual(['tiroir', 'pistes']);
          await g.photographier(join(DOSSIER, `tiroir-son-${centre}-${l}-${h}.png`), l, h);
          await deplier('accords');
          expect(await inertes(), quoi).toEqual([centre]);
          expect([await auMilieu(centre), await auMilieu(droite), await auMilieu('pistes')], quoi).toEqual([
            'tiroir',
            droite,
            'pistes',
          ]);
          await g.photographier(join(DOSSIER, `tiroir-accords-${centre}-${l}-${h}.png`), l, h);
          await deplier(null);
          expect(await inertes(), quoi).toEqual([]);
        }
      },
    );

    it('Échap le replie ; un clic sur ce qu’il assombrit aussi ; changer de mode aussi', async () => {
      await ouvrir('compo-Socle');
      await deplier('mixage');
      await g.touche('Escape');
      await image();
      expect((await ou()).tiroir).toBeNull();
      // Le mixage laisse voir le haut de la grille, assombri : y cliquer le replie.
      await deplier('mixage');
      await g.cliquer(500, 150);
      await image();
      expect((await ou()).tiroir).toBeNull();
      // Un clic dans le tiroir ne le replie pas.
      await deplier('mixage');
      await g.cliquer(700, 600);
      await image();
      expect((await ou()).tiroir).toBe('mixage');
      await g.touche('Tab');
      await image();
      expect(await ou()).toMatchObject({ mode: 'live', tiroir: null });
    });

    it('dans une grande fenêtre, la bande porte les tranches : le tiroir du mixage n’a rien à déplier', async () => {
      await ouvrir('compo-SocleMoyen', 1920, 1080);
      expect((await ou()).bande).toBe('tranches');
      await lire(
        `(async () => { window.compo.modes.deplierLeMixage(); await new Promise((ok) => requestAnimationFrame(ok)); })()`,
      );
      expect(await ou()).toMatchObject({ tiroir: null, bande: 'tranches' });
      // « Replier » rend la bande à ses places, et la grille prend la hauteur ; « Mixage » rend les tranches.
      await lire(
        `(async () => { window.compo.modes.replierLeMixage(); await new Promise((ok) => requestAnimationFrame(ok)); })()`,
      );
      const replie = await ou();
      expect(replie.bande).toBe('places');
      expect(replie.zones).toEqual(enCompo(UN_KIT, 1920, 1080, { replie: true }));
      await lire(
        `(async () => { window.compo.modes.deplierLeMixage(); await new Promise((ok) => requestAnimationFrame(ok)); })()`,
      );
      expect((await ou()).zones).toEqual(enCompo(UN_KIT, 1920, 1080));
    });
  });

  describe('les feuilles d’aujourd’hui', () => {
    const FEUILLES = readdirSync(join(import.meta.dirname, '..', '..', 'src', 'interface', 'feuilles'), {
      withFileTypes: true,
    })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    it('la barre les ouvre comme avant : Exporter, les contrôleurs, le menu du projet', async () => {
      await ouvrir('compo-Socle');
      await cliquer('header .exporter button');
      await image();
      expect((await ou()).feuille).toBe('exporter');
      // Ce qui est derrière ne se touche plus ; un clic sur le voile, hors de la feuille, la ferme.
      expect(await lire(`${q('.fenetre main')}.inert`)).toBe(true);
      await g.cliquer(6, 890);
      await image();
      expect((await ou()).feuille).toBeNull();
      expect(await lire(`${q('.fenetre main')}.inert`)).toBe(false);
      await cliquer(`header ${nomme(FENETRE.barre.manettes)}`);
      await image();
      expect((await ou()).feuille).toBe('manettes');
      await g.touche('Escape');
      await image();
      expect((await ou()).feuille).toBeNull();
      await cliquer('header .projet');
      await lire(
        `new Promise((ok) => { const voir = () => (document.querySelector('[role=option]') ? ok(true) : setTimeout(voir, 10)); voir(); })`,
      );
      expect(await lire(`[...document.querySelectorAll('[role=option]')].slice(0, 5).map((o) => o.innerText)`)).toEqual(
        [
          CADRE.menu.nouveau,
          CADRE.menu.ouvrir,
          CADRE.menu.enregistrer,
          CADRE.menu.enregistrerSous,
          CADRE.menu.importer,
        ],
      );
      await lire(
        `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText === ${s(CADRE.menu.importer)}).click()`,
      );
      await image();
      expect((await ou()).feuille).toBe('importer');
      await g.touche('Escape');
      await image();
      expect((await ou()).feuille).toBeNull();
      // « New song » ouvre le départ et ses cartes, comme ⌘N : il ne crée rien d'office.
      const nouveau = async (): Promise<void> => {
        await cliquer('header .projet');
        await lire(
          `new Promise((ok) => { const voir = () => { const o = [...document.querySelectorAll('[role=option]')].find((x) => x.innerText === ${s(CADRE.menu.nouveau)}); if (o) { o.click(); ok(true); } else setTimeout(voir, 10); }; voir(); })`,
        );
        await image();
      };
      // Le morceau de la galerie est modifié : il demande d'abord quoi en faire ; « annuler » le laisse là.
      await nouveau();
      expect((await ou()).feuille).toBeNull();
      await lire(`window.compo.pont.reponse = 'abandonner'`);
      await nouveau();
      expect((await ou()).feuille).toBe('depart');
      await g.touche('Escape');
      await image();
      expect((await ou()).feuille).toBeNull();
    });

    it.each([
      [1180, 760],
      [1440, 900],
      [2560, 1440],
    ])('%i × %i : chacune s’ouvre devant son voile, entière dans la fenêtre, et se referme', async (l, h) => {
      await ouvrir('compo-Socle', l, h);
      expect(FEUILLES).toEqual([
        'depart',
        'exporter',
        'importer',
        'manettes',
        'piste',
        'reglages',
        'sons',
        'sons-complet',
      ]);
      // Le départ lit « window.atelier » : la galerie n'en a pas, on lui donne son faux pont (feuilles/depart/vue.ts).
      await lire('((window.atelier ??= window.compo.pont), true)');
      // La grande feuille des sons n'est qu'à Expert.
      await lire('void window.compo.modes.mettreExpert(true)');
      for (const nom of FEUILLES) {
        await lire(`(async () => {
          window.compo.lieux.ouvrir(${s(nom)});
          await new Promise((ok) => setTimeout(ok, 80));
        })()`);
        expect((await ou()).feuille, nom).toBe(nom);
        // C'est bien elle, pas une place vide ; et elle tient dans la fenêtre, sous la barre.
        expect(await lire(`${q('[data-feuille] .attente')} === null`), nom).toBe(true);
        const r = await lire<{ haut: number; bas: number; gauche: number; droite: number }>(`(() => {
          const r = ${q('[data-feuille]')}.firstElementChild.getBoundingClientRect();
          return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
        })()`);
        expect(r.haut >= 52 && r.bas <= h && r.gauche >= 0 && r.droite <= l, `${nom} : ${JSON.stringify(r)}`).toBe(
          true,
        );
        await g.photographier(join(DOSSIER, `feuille-${nom}-${l}-${h}.png`), l, h);
        await lire(
          `(async () => { window.compo.lieux.fermer(); await new Promise((ok) => requestAnimationFrame(ok)); })()`,
        );
        expect((await ou()).feuille, nom).toBeNull();
      }
      await lire('void window.compo.modes.mettreExpert(false)');
    });
  });
});

describe('dans l’app, devant le faux moteur', () => {
  const ENV = { ATELIER_RESTE: '1', ATELIER_MOTEUR: FAUX_MOTEUR };
  let app: Lancee;
  /** Les données de l'app, les mêmes d'un lancement à l'autre. */
  let donnees = '';
  const aModes = `${q('.fenetre.grille.modes')} !== null`;
  const menu = (id: string): Promise<unknown> => app.demander({ faire: 'menu', id });
  const echap = (): Promise<unknown> =>
    app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);

  beforeAll(async () => {
    app = lancerApp('compo-menu', ENV);
    donnees = join(app.dossier, 'donnees');
    await app.resultat();
  });
  afterAll(async () => {
    app.processus.kill('SIGKILL');
    await attendreLaFin(app.processus.pid ?? 0);
  });

  /** Le départ, qui s'ouvre au lancement : Échap revient au projet neuf. */
  const fermerLeDepart = async (): Promise<void> => {
    await app.quand(`${q('[data-feuille="depart"]')} !== null`);
    await app.page(
      `${q('[data-feuille]')}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
    );
    await app.quand(`${q('[data-feuille]')} === null`);
  };
  const relancer = async (nom: string): Promise<void> => {
    await app.demander({ faire: 'quitter' }).catch(() => undefined);
    await app.fin;
    app = lancerApp(nom, { ...ENV, ATELIER_DONNEES: donnees });
    await app.resultat();
  };

  it('elle s’ouvre au départ ; le menu Présentation n’a plus de fenêtre à changer', async () => {
    expect(await app.quand(aModes)).toBe(true);
    await app.quand(`${q('[data-feuille="depart"]')} !== null`);
    // Sous le départ, la barre est réduite : l'app, les contrôleurs, et rien d'autre.
    expect(
      await app.page(`[...document.querySelectorAll('header button')].map((b) => b.getAttribute('aria-label'))`),
    ).toEqual([FENETRE.barre.manettes, FENETRE.barre.manettes]);
    await fermerLeDepart();
    expect(await app.page(OU)).toMatchObject({ mode: 'compo', tiroir: null, zones: enCompo(UNE_MELODIE, ...PORTABLE) });
    expect(await app.page(`[${q('.fenetre')}.dataset.mode, ${q('.fenetre')}.dataset.lieu ?? null]`)).toEqual([
      'compo',
      null,
    ]);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'a-modes.png') });

    expect(app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
  });

  it('qui avait la fenêtre d’avant, ou l’avait choisie, a celle-ci', async () => {
    // Ce que l'app écrivait avant qu'il n'y ait plus qu'une fenêtre.
    await app.page(
      `void (localStorage.clear(), localStorage.setItem('fenetre', 'lieux'), localStorage.setItem('fenetre.choisie', 'lieux'))`,
    );
    await relancer('compo-menu-venu');
    expect(await app.quand(aModes)).toBe(true);
    await fermerLeDepart();
    expect(app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
  });

  it('les commandes du menu y mènent à ce qui tient lieu des quatre lieux', async () => {
    const etat = (): Promise<Ou> => app.page(OU);
    await menu('lire');
    await app.quand(`${q(nomme(CADRE.barre.arreter))} !== null`);
    await menu('lire');
    await app.quand(`${q(nomme(CADRE.barre.lire))} !== null`);
    await menu('jouer');
    await app.quand(`${q('.fenetre')}.dataset.mode === 'live'`);
    await menu('composer');
    await app.quand(`${q('.fenetre')}.dataset.mode === 'compo'`);
    await menu('jouer');
    await app.quand(`${q('.fenetre')}.dataset.mode === 'live'`);
    await menu('accords');
    await app.quand(`${q('section[data-tiroir="accords"]')} !== null`);
    expect((await etat()).mode).toBe('compo');
    // Sculpter : le son en grand, en Compo. Mixer : le mixage.
    await menu('sculpter');
    await app.quand(`${q('section[data-tiroir="son"]')} !== null`);
    expect((await etat()).mode).toBe('compo');
    await menu('mixer');
    await app.quand(`${q('section[data-tiroir="mixage"]')} !== null`);
    await menu('composer');
    await app.quand(`${q('section[data-tiroir]')} === null`);
    await menu('controleurs');
    await app.quand(`${q('[data-feuille="manettes"]')} !== null`);
    // Ce qu'on demande se montre : la feuille se referme.
    await menu('mixer');
    await app.quand(`${q('section[data-tiroir="mixage"]')} !== null && ${q('[data-feuille]')} === null`);
    await menu('composer');
    await menu('importer');
    await app.quand(`${q('[data-feuille="importer"]')} !== null`);
    await echap();
    await app.quand(`${q('[data-feuille]')} === null`);
    await menu('exporter');
    await app.quand(`${q('[data-feuille="exporter"]')} !== null`);
    await echap();
    await app.quand(`${q('[data-feuille]')} === null`);
    await menu('reglages');
    await app.quand(`${q('[data-feuille="reglages"]')} !== null`);
    await echap();
    await app.quand(`${q('[data-feuille]')} === null`);
    expect(app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
  });
});

describe('avec le vrai moteur, le morceau des planches', () => {
  afterEach(toutFermer);

  it('lire, arrêter, le tempo, la tonalité : cela s’entend et s’annule ; Tab, et le mode gardé avec le projet', async () => {
    const c = await ouvrirCompo('compo-moteur');
    expect(await c.ou()).toMatchObject({
      mode: 'compo',
      tiroir: null,
      feuille: null,
      zones: enCompo(UNE_MELODIE, ...PORTABLE),
    });
    expect(await c.app.page(`${q('header .projet .nom')}.innerText`)).toBe('Départ');

    // Lire : la boucle tourne, la batterie et la basse s'entendent, la position avance dans ses quatre mesures.
    await c.lire();
    await c.sonne(BATTERIE);
    await c.sonne(BASSE);
    await c.attendre(
      'la position qui avance',
      `/^[1-4]\\.[1-4]\\.[1-4]$/.test(${q('header .position')}.innerText) && window.ici.pas_morceau > 4`,
    );

    // Le tempo : le moteur le joue, ⌘Z le rend.
    const tempo = 'header [aria-label="Tempo"]';
    await c.touche('ArrowUp', {}, tempo);
    await c.touche('ArrowUp', {}, tempo);
    const monte = Number(await c.app.page(`${q(tempo)}.getAttribute('aria-valuenow')`));
    expect(monte).toBeGreaterThan(124);
    await c.attendre('le tempo monté', `Math.abs(window.ici.tempo - ${monte}) < 0.01`);
    await c.annuler();
    await c.annuler();
    await c.attendre('le tempo rendu', `Math.abs(window.ici.tempo - 124) < 0.01`);

    // La tonalité : elle se choisit, part au moteur et s'annule.
    await c.oublier();
    await c.toucher(FENETRE.barre.tonalite('B major'));
    await c.attendre('la liste des toniques', `document.activeElement.getAttribute('role') === 'option'`);
    await c.app.page(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText === 'D').click()`);
    await c.attendre('D major', `window.bouton(${s(FENETRE.barre.tonalite('D major'))}) !== undefined`);
    await c.annuler();
    await c.attendre('B major', `window.bouton(${s(FENETRE.barre.tonalite('B major'))}) !== undefined`);

    // Tab, d'une vraie touche : Live, où la position est celle du morceau ; la lecture continue.
    await c.frapper('Tab');
    await c.attendre('Live', `${q('.fenetre')}.dataset.mode === 'live'`);
    await c.sonne(BATTERIE);
    // Enregistré en Live, puis remis en Compo, le projet rouvert revient en Live.
    const { chemin, projet } = await c.enregistrer('en-live');
    expect(projet.ecran['modes.mode']).toBe('live');
    await c.mode('compo');
    await c.ouvrir(chemin);
    await c.attendre('Live, au retour', `${q('.fenetre')}.dataset.mode === 'live'`);

    // Arrêter, puis l'espace : la lecture repart et s'arrête.
    await c.touche(' ');
    await c.attendre('la lecture', 'window.ici?.lecture === 1');
    await c.arreter();
    await c.photo('apres');
    await c.sansReproche();
  });

  it('aux trois tailles de capture, à la plus petite, et plus grande que l’écran : la fenêtre suit, le son continue', async () => {
    const c = await ouvrirCompo('compo-tailles', MOYEN);
    await c.lire();
    // La troisième dépasse tout écran qu'aura la machine de l'essai : la fenêtre cachée la prend quand même.
    for (const [l, h] of [MOYEN, GRAND, [3200, 1800] as const, [1180, 760] as const, PORTABLE]) {
      const t = await c.aLaTaille(l, h);
      const vu = await c.ou();
      expect(vu.bande, `${l} × ${h}`).toBe(t.bande);
      expect(vu.zones, `${l} × ${h}`).toEqual(enCompo(UNE_MELODIE, l, h));
      expect(await c.app.page(HORS_D_ATTEINTE), `${l} × ${h}`).toEqual([]);
      await c.sonne(BATTERIE);
      const photo = await c.photo(`fenetre-${l}-${h}`);
      expect(photo).toContain(`fenetre-${l}-${h}`);
    }
    // Revenu au portable, où la bande est en places : le tiroir du son, puis celui du mixage, par le menu ; Échap
    // les replie.
    await c.tiroir('son');
    expect((await c.ou()).tiroir).toBe('son');
    await c.tiroir('mixage');
    await c.photo('tiroir-mixage');
    await c.tiroir(null);
    await c.arreter();
    await c.sansReproche();
  });
});
