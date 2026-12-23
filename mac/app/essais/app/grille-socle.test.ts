// Le socle de la nouvelle interface (S60, S82) : c'est elle qui s'ouvre, même devant un projet ou un choix d'avant (S83) ; ses gestes dans la galerie, devant un faux moteur ; rien ne sort d'une petite fenêtre ; et, avec le
// vrai moteur, ce qu'on y fait s'entend et s'annule. Ses zones contre les planches : grille-vues.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { morceau, ouvrirLaGrille } from './grille';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, type Lancee } from './lancer';
import { BASSE, BATTERIE, s, toutFermer, ARPEGE } from './parcours';

const T = FENETRE;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-socle-${process.pid}`);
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
  const lire = <T>(code: string): Promise<T> => g.executer<T>(code);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const ou = (): Promise<{ lieu: string; mode: string; feuille: string | null }> =>
    lire(`(() => {
      const f = document.querySelector('.fenetre');
      return { lieu: f.dataset.lieu, mode: f.dataset.mode, feuille: document.querySelector('[data-feuille]')?.dataset.feuille ?? null };
    })()`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);

  describe('une fenêtre de n’importe quelle taille', () => {
    it.each([
      ['grille-Socle', 1180, 760],
      ['grille-SocleComplet', 1180, 760],
      ['grille-SocleDuo', 1180, 760],
      ['grille-SocleAccord', 1180, 760],
      ['grille-Socle', 1440, 760],
      ['grille-SocleComplet', 1280, 800],
      ['grille-SocleComplet', 1920, 1100],
    ])('%s, %i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (vue, l, h) => {
      await ouvrir(vue, l, h);
      await g.photographier(join(DOSSIER, `${vue}-${l}-${h}.png`), l, h);
      const dehors = await lire<string[]>(`[...document.querySelectorAll('button, [role=slider], [role=radio]')]
        .filter((e) => e.checkVisibility())
        .filter((e) => {
          const r = e.getBoundingClientRect();
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
          const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !(e.contains(vu) || vu?.contains(e));
        })
        .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
      expect(dehors).toEqual([]);
      // Le lieu garde une vraie place, et rien ne défile.
      const place = await lire<{ l: number; h: number; defile: boolean }>(`(() => {
        const r = document.querySelector('.fenetre .lieu').getBoundingClientRect();
        const f = document.querySelector('.fenetre');
        return { l: r.width, h: r.height, defile: f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight };
      })()`);
      expect(place.defile).toBe(false);
      expect(place.l).toBe(l - (h < 820 ? 24 : 32));
      expect(place.h).toBeGreaterThanOrEqual(380);
    });

    it('la place d’un lieu à 1440 × 900 : celle que dit le mode d’emploi', async () => {
      const place = (): Promise<number[]> =>
        lire(
          `(() => { const r = ${q('.fenetre .lieu')}.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`,
        );
      await ouvrir('grille-Socle');
      expect(await place()).toEqual([16, 340, 1408, 428]);
      await ouvrir('grille-SocleComplet');
      expect(await place()).toEqual([16, 292, 1408, 476]);
      await cliquer(`header nav button:nth-child(2)`);
      await image();
      expect(await place()).toEqual([16, 66, 1408, 818]);
    });

    it('la touche de lecture ne bouge pas pendant que la position avance', async () => {
      await ouvrir('grille-Socle');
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
    });
  });

  describe('choisir', () => {
    it('une piste dans la boucle : sa teinte, son dock ; la progression à sa place ; une mesure', async () => {
      await ouvrir('grille-Socle');
      expect(await attribut(nomme(T.boucle.choisir('Batterie')), 'aria-pressed')).toBe('true');
      await cliquer(nomme(T.boucle.choisir('Basse')));
      expect(await attribut(nomme(T.boucle.choisir('Basse')), 'aria-pressed')).toBe('true');
      expect(await lire(`${q(nomme(T.dock.nom('Basse')))} !== null`)).toBe(true);
      expect(
        await lire(
          `((t) => t.getPropertyValue('--piste') === t.getPropertyValue('--bleu'))(getComputedStyle(${q('.fenetre')}))`,
        ),
      ).toBe(true);
      expect((await ou()).lieu).toBe('composer');

      // Un accord de la progression : Composer montre les accords, la fenêtre prend la teinte de l'app.
      await cliquer(nomme(T.boucle.accord('Bm7', 'i')));
      expect((await ou()).lieu).toBe('accords');
      expect(await attribut(nomme(T.boucle.choisir('Basse')), 'aria-pressed')).toBe('false');
      expect(await attribut(nomme(T.boucle.regarder(3)), 'aria-pressed')).toBe('true');
      // Le dock reste celui de la piste : il n'y en a qu'une, pour l'écran et pour les contrôleurs.
      expect(await lire(`${q(nomme(T.dock.nom('Basse')))} !== null`)).toBe(true);

      // Dans le temps d'une piste : elle, et la mesure où l'on a cliqué.
      const [x, y] = await g.milieu(nomme(T.boucle.motif('Mélodie')));
      await g.cliquer(x + 200, y);
      expect((await ou()).lieu).toBe('composer');
      expect(await attribut(nomme(T.boucle.choisir('Mélodie')), 'aria-pressed')).toBe('true');
      expect(await attribut(nomme(T.boucle.regarder(3)), 'aria-pressed')).toBe('true');
      await cliquer(nomme(T.boucle.regarder(2)));
      expect(await attribut(nomme(T.boucle.regarder(2)), 'aria-pressed')).toBe('true');
      await g.photographier(join(DOSSIER, 'choisir.png'));
    });

    it('le mode et les lieux : deux en simple, quatre en complet ; hors de Composer, ni boucle ni dock', async () => {
      await ouvrir('grille-Socle');
      const lieuxOfferts = (): Promise<string[]> =>
        lire(`[...document.querySelectorAll('header nav button')].map((b) => b.innerText.trim())`);
      const boucle = (): Promise<boolean> => lire(`${q(nomme(T.boucle.nom))} !== null`);
      expect(await lieuxOfferts()).toEqual([T.lieux.noms.composer, T.lieux.noms.jouer]);
      await cliquer('header [role=radiogroup] [role=radio]:nth-child(2)');
      expect(await lieuxOfferts()).toEqual(Object.values(T.lieux.noms));
      expect(await ou()).toMatchObject({ lieu: 'composer-complet', mode: 'complet' });
      expect(await boucle()).toBe(true);

      // Les trois ont leur lieu (S75, S76, S80) : plus aucune place vide.
      for (const [rang, lieu] of [
        [2, 'jouer-complet'],
        [3, 'sculpter'],
        [4, 'mixer'],
      ] as const) {
        await cliquer(`header nav button:nth-child(${rang})`);
        expect((await ou()).lieu).toBe(lieu);
        expect(await lire(`${q('.fenetre .lieu')}.innerText`)).not.toBe(T.vides.lieux[lieu]);
        expect(await boucle()).toBe(false);
        expect(await lire(`${q(nomme(T.dock.nom('Batterie')))} === null`)).toBe(true);
      }
      await g.photographier(join(DOSSIER, 'mixer.png'));
      // Revenu en simple depuis Mixer, qui n'y existe pas : Composer.
      await cliquer('header [role=radiogroup] [role=radio]:nth-child(1)');
      expect(await ou()).toMatchObject({ lieu: 'composer', mode: 'simple' });
      expect(await boucle()).toBe(true);
    });

    it('une feuille se pose devant son voile ; Échap ou un clic sur le voile la ferme', async () => {
      await ouvrir('grille-Socle');
      await cliquer(`${nomme(T.dock.nom('Batterie'))} button:nth-of-type(3)`);
      expect((await ou()).feuille).toBe('sons');
      // Ce qui est derrière ne se touche plus.
      expect(await lire(`${q('.fenetre main')}.inert`)).toBe(true);
      expect(await lire(`${q('[data-feuille]')}.getBoundingClientRect().top`)).toBe(52);
      await g.photographier(join(DOSSIER, 'feuille-vide.png'));
      await g.touche('Escape');
      expect((await ou()).feuille).toBeNull();

      // Les contrôleurs prennent toute la place sous la barre (S72) : on les quitte par Échap ou « Terminé ».
      await cliquer(nomme(T.barre.manettes));
      expect((await ou()).feuille).toBe('manettes');
      await g.touche('Escape');
      expect((await ou()).feuille).toBeNull();

      await cliquer('header .exporter button');
      expect((await ou()).feuille).toBe('exporter');
      await g.cliquer(40, 400);
      expect((await ou()).feuille).toBeNull();
      expect(await lire(`${q('.fenetre main')}.inert`)).toBe(false);
    });
  });

  describe('régler', () => {
    const macro = `${nomme(T.dock.macro(1, 'Accord'))}`;
    const annulable = (): Promise<boolean> => lire(`!${q(`header ${nomme(CADRE.barre.annuler)}`)}.disabled`);

    it('une macro se tourne : un glissé, une annulation', async () => {
      await ouvrir('grille-Socle');
      expect(await attribut(macro, 'aria-valuenow')).toBe('50');
      const [x, y] = await g.milieu(macro);
      await g.glisser([
        [x, y],
        [x, y - 12],
        [x, y - 30],
      ]);
      const tournee = Number(await attribut(macro, 'aria-valuenow'));
      expect(tournee).toBeGreaterThan(55);
      // Tout le glissé s'annule d'un coup, puis le dernier geste des planches (le swing).
      await cliquer(`header ${nomme(CADRE.barre.annuler)}`);
      expect(await attribut(macro, 'aria-valuenow')).toBe('50');
      expect(await annulable()).toBe(true);
      await cliquer(`header ${nomme(CADRE.barre.refaire)}`);
      expect(Number(await attribut(macro, 'aria-valuenow'))).toBe(tournee);
    });

    it('une macro au clavier, à la molette de la souris, et tapée', async () => {
      await ouvrir('grille-Socle');
      const [x, y] = await g.milieu(macro);
      await g.cliquer(x, y);
      await g.touche('ArrowUp');
      expect(await attribut(macro, 'aria-valuenow')).toBe('51');
      await g.rouler(x, y, -40);
      expect(Number(await attribut(macro, 'aria-valuenow'))).toBeGreaterThan(51);
      await g.cliquer(x, y, 2);
      await g.ecrire('80');
      await g.touche('Enter');
      expect(await attribut(macro, 'aria-valuenow')).toBe('80');
      await g.touche('Delete');
      expect(await attribut(macro, 'aria-valuenow')).toBe('0');
    });

    it('la tranche : le volume, le pano au centre qui s’écrit « C », couper, écouter seule', async () => {
      await ouvrir('grille-SocleMelodie');
      const fader = (id: string): string => `[data-reglage="${id}"] [role=slider]`;
      expect(await attribut(fader('tranche.volume'), 'aria-valuenow')).toBe('-6');
      const [x, y] = await g.milieu(fader('tranche.volume'));
      await g.cliquer(x, y);
      await g.touche('ArrowDown');
      expect(Number(await attribut(fader('tranche.volume'), 'aria-valuenow'))).toBeLessThan(-6);
      expect(await lire(`${q('[data-reglage="tranche.pano"] .valeur')}.innerText`)).toBe('G 12');
      const [px, py] = await g.milieu(fader('tranche.pano'));
      await g.cliquer(px, py);
      await g.touche('Delete');
      expect(await lire(`${q('[data-reglage="tranche.pano"] .valeur')}.innerText`)).toBe(T.dock.centre);

      await cliquer(nomme(CADRE.pistes.couper('Mélodie')) + '[aria-pressed]:not(.couper)');
      expect(await attribut(`.couper${nomme(CADRE.pistes.couper('Mélodie'))}`, 'aria-pressed')).toBe('true');
      await cliquer(nomme(T.dock.isoler('Mélodie')));
      expect(await attribut(nomme(T.dock.isoler('Mélodie')), 'aria-pressed')).toBe('true');
      await g.photographier(join(DOSSIER, 'tranche.png'));
    });

    it('le tempo se tape au dixième ; la tonalité se choisit, et les degrés suivent', async () => {
      await ouvrir('grille-Socle');
      const [x, y] = await g.milieu('header [aria-label="Tempo"]');
      await g.cliquer(x, y, 2);
      await g.ecrire('130,4');
      await g.touche('Enter');
      expect(await attribut('header [aria-label="Tempo"]', 'aria-valuenow')).toBe('130.4');

      await cliquer(`header ${nomme(T.barre.tonalite('B majeur'))}`);
      await lire(`new Promise((ok) => {
        const voir = () => (document.activeElement.getAttribute('role') === 'option' ? ok(true) : setTimeout(voir, 10));
        voir();
      })`);
      // La liste s'ouvre sur la tonique du morceau.
      expect(await lire('document.activeElement.innerText')).toBe('B');
      await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText === 'D').click()`);
      await image();
      expect(await lire(`${q(`header ${nomme(T.barre.tonalite('D majeur'))}`)} !== null`)).toBe(true);
      // Bmaj7 n'est plus le premier degré de la tonalité.
      expect(await lire(`${q(nomme(T.boucle.accord('Bmaj7', 'VI')))} !== null`)).toBe(true);
      await cliquer(`header ${nomme(CADRE.barre.annuler)}`);
      expect(await lire(`${q(nomme(T.boucle.accord('Bmaj7', 'I')))} !== null`)).toBe(true);
    });

    it('la barre d’espace lit et arrête, même après un clic sur un bouton', async () => {
      await ouvrir('grille-Socle');
      await cliquer(nomme(T.boucle.choisir('Arpège')));
      await g.touche(' ');
      await lire(`new Promise((ok) => {
        const voir = () => (${q(`header ${nomme(CADRE.barre.lire)}`)} !== null ? ok(true) : setTimeout(voir, 10));
        voir();
      })`);
      // À l'arrêt, plus de tête de lecture dans la boucle.
      expect(await lire(`${q('.boucle .lecture')} === null`)).toBe(true);
      expect(await attribut(nomme(T.boucle.choisir('Arpège')), 'aria-pressed')).toBe('true');
    });

    it('ce qui va mal se dit d’un point rouge, et de rien d’autre', async () => {
      await ouvrir('grille-Socle');
      expect(await lire(`${q('header .alerte')} === null`)).toBe(true);
      await lire(`(async () => {
        window.galerie.dire([{ type: 'charge', part: 0.93, crete: 1.2, decrochages: 3 }]);
        await new Promise((ok) => setTimeout(ok, 60));
      })()`);
      expect(await attribut('header .alerte', 'aria-label')).toBe(
        `${T.barre.alerte.charge(93)}. ${T.barre.alerte.decrochages(3)}`,
      );
      await g.photographier(join(DOSSIER, 'alerte.png'));
    });
  });
});

describe('dans l’app, devant le faux moteur', () => {
  const ENV = { ATELIER_RESTE: '1', ATELIER_MOTEUR: FAUX_MOTEUR };
  let app: Lancee;
  const nouvelle = `${q('.fenetre.grille')} !== null`;
  const menu = (id: string): Promise<unknown> => app.demander({ faire: 'menu', id });

  beforeAll(async () => {
    app = lancerApp('grille-menu', ENV);
    await app.resultat();
  });
  afterAll(async () => {
    app.processus.kill('SIGKILL');
    await attendreLaFin(app.processus.pid ?? 0);
  });

  const recharger = async (attendue: string): Promise<void> => {
    await app.page('setTimeout(() => location.reload(), 30), true').catch(() => undefined);
    await new Promise((suite) => setTimeout(suite, 300));
    for (;;) {
      const la = await app.page<boolean>(attendue).catch(() => false);
      if (la) break;
      await new Promise((suite) => setTimeout(suite, 50));
    }
  };

  it('la nouvelle interface est celle qui s’ouvre, sur le départ ; Échap mène à Composer', async () => {
    expect(await app.quand(nouvelle)).toBe(true);
    await app.quand(`${q('[data-feuille="depart"]')} !== null`);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'nouvelle.png') });
    await app.page(
      `${q('[data-feuille]')}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
    );
    await app.quand(`${q('[data-feuille]')} === null`);
    expect(await app.page(`${q('.fenetre')}.dataset.lieu`)).toBe('composer');
    // La page rechargée (c'est ce que fait l'app quand elle plante) : la même, sans le départ, qui n'est qu'au lancement.
    await recharger(nouvelle);
    expect(await app.page(`${q('[data-feuille]')} === null`)).toBe(true);
  });

  it('un choix de « l’ancienne » interface resté dans l’app ouvre la nouvelle, sans erreur', async () => {
    await app.page(`localStorage.setItem('interface', 'ancienne')`);
    await app.demander({ faire: 'quitter' }).catch(() => undefined);
    await app.fin;
    app = lancerApp('grille-menu-relance', { ...ENV, ATELIER_DONNEES: join(app.dossier, 'donnees') });
    await app.resultat();
    await app.quand(`${nouvelle} && ${q('[data-feuille="depart"]')} !== null`);
    expect(await app.page(`localStorage.getItem('interface')`)).toBe('ancienne');
    expect(app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
    await app.page(
      `${q('[data-feuille]')}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
    );
    await app.quand(`${q('[data-feuille]')} === null`);
  });

  it('les commandes du menu y font ce qu’elles disent', async () => {
    await menu('lire');
    await app.quand(`${q(nomme(CADRE.barre.arreter))} !== null`);
    await menu('lire');
    await app.quand(`${q(nomme(CADRE.barre.lire))} !== null`);
    for (const [id, lieu, mode] of [
      ['jouer', 'jouer', 'simple'],
      ['sculpter', 'sculpter', 'complet'],
      ['mixer', 'mixer', 'complet'],
      ['composer', 'composer-complet', 'complet'],
      ['mode', 'composer', 'simple'],
    ] as const) {
      await menu(id);
      await app.quand(`${q('.fenetre')}.dataset.lieu === ${s(lieu)} && ${q('.fenetre')}.dataset.mode === ${s(mode)}`);
    }
    await menu('controleurs');
    await app.quand(`${q('[data-feuille="manettes"]')} !== null`);
    await menu('importer');
    await app.quand(`${q('[data-feuille="importer"]')} !== null`);
    await app.page(
      `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`,
    );
    await app.quand(`${q('[data-feuille]')} === null`);
    // Les réglages sont une feuille comme les autres (grille-reglages.test.ts).
    await menu('reglages');
    await app.quand(`${q('[data-feuille="reglages"]')} !== null && ${q('dialog')} === null`);
  });
});

describe('avec le vrai moteur, le morceau des maquettes', () => {
  afterEach(toutFermer);

  it('un .atelier enregistré depuis l’ancienne interface (piste, onglet, page) s’ouvre', async () => {
    const ecran = { piste: ARPEGE, onglet: 'effets', page: 'mixage', 'modulation.vue': 1, 'son.face': 1 };
    const g = await ouvrirLaGrille('grille-ancien-projet', { projet: { ...morceau(), ecran } });
    expect(await g.ou()).toEqual({ lieu: 'composer', mode: 'simple', feuille: null });
    // Sa piste est choisie : le dock est le sien.
    await g.attendre('le dock de l’Arpège', `${q(`[aria-label=${s(T.dock.nom('Arpège'))}]`)} !== null`);
    // Rien ne s'est perdu : réécrit, il garde ce qu'il disait de son écran.
    const { projet } = await g.enregistrer('relu');
    expect(projet.ecran).toMatchObject({ piste: ARPEGE, onglet: 'effets' });
    await g.sansReproche();
  });

  it('lire, arrêter, le tempo, la tonalité, une piste, une macro, un fader : cela s’entend et s’annule', async () => {
    const g = await ouvrirLaGrille('grille-moteur');
    expect(await g.ou()).toEqual({ lieu: 'composer', mode: 'simple', feuille: null });
    expect(await g.app.page(`${q('header .projet .nom')}.innerText`)).toBe('Départ');

    // Lire : la boucle tourne, la batterie et la basse s'entendent, la tête de lecture avance.
    await g.lire();
    await g.sonne(BATTERIE);
    await g.sonne(BASSE);
    await g.attendre('la tête de lecture', `${q('.boucle .lecture')} !== null`);

    // Le tempo : le moteur le joue, ⌘Z le rend.
    const tempo = 'header [aria-label="Tempo"]';
    await g.touche('ArrowUp', {}, tempo);
    await g.touche('ArrowUp', {}, tempo);
    const monte = Number(await g.app.page(`${q(tempo)}.getAttribute('aria-valuenow')`));
    expect(monte).toBeGreaterThan(124);
    await g.attendre('le tempo monté', `Math.abs(window.ici.tempo - ${monte}) < 0.01`);
    await g.annuler();
    await g.annuler();
    await g.attendre('le tempo rendu', `Math.abs(window.ici.tempo - 124) < 0.01`);

    // Une piste, puis son fader : tout en bas elle se tait, ⌘Z la rend.
    await g.choisir(BASSE);
    await g.regler('tranche.volume', 'Home');
    await g.tait(BASSE);
    await g.annuler();
    await g.sonne(BASSE);

    // Une macro : la Brillance de la basse, d'un bout à l'autre. Mesuré le 23 décembre 2026 : le niveau moyen de la
    // piste passe de −25,6 à −20,1 dB (sa crête, elle, ne bouge que de 0,6 dB : c'est le timbre qui s'ouvre).
    await g.toucher(T.dock.isoler('Basse'));
    /** Le niveau moyen de la basse sur un tour entier de la boucle (7,7 s à 124 : 240 relevés le couvrent). */
    const niveau = async (): Promise<number> => {
      await g.oublier();
      await g.releves(240);
      const cretes = await g.app.page<number[]>(`window.releves.map((r) => r.c[${BASSE}])`);
      return 10 * Math.log10(cretes.reduce((somme, db) => somme + 10 ** (db / 10), 0) / cretes.length);
    };
    expect(await g.regler('macro.valeur', 'End')).toBe(100);
    const ouverte = await niveau();
    expect(await g.regler('macro.valeur', 'Home')).toBe(0);
    const fermee = await niveau();
    expect(ouverte - fermee, `de ${fermee.toFixed(1)} à ${ouverte.toFixed(1)} dB`).toBeGreaterThan(2);
    await g.annuler();
    await g.annuler();
    expect(
      Number(await g.app.page(`${q('[data-reglage="macro.valeur"] [role=slider]')}.getAttribute('aria-valuenow')`)),
    ).toBe(34);

    // La tonalité : elle se choisit et s'annule. Le moteur ne la lit pas : rien ne s'en entend.
    await g.toucher(T.barre.tonalite('B majeur'));
    await g.attendre('la liste des toniques', `document.activeElement.getAttribute('role') === 'option'`);
    await g.app.page(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText === 'D').click()`);
    await g.attendre('D majeur', `window.bouton(${s(T.barre.tonalite('D majeur'))}) !== undefined`);
    await g.annuler();
    await g.attendre('B majeur', `window.bouton(${s(T.barre.tonalite('B majeur'))}) !== undefined`);

    await g.arreter();
    await g.attendre('plus de tête de lecture', `${q('.boucle .lecture')} === null`);
    await g.photo('apres');
    await g.sansReproche();
  });
});
