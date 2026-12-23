// Composer (S65) : chaque geste avec de vrais événements et son annulation, dans la galerie, devant un faux moteur ;
// rien ne sort d'une petite fenêtre ; 640 notes, le calcul par image ; puis, avec le vrai moteur, ce qu'on pose
// s'entend. Ses zones contre les planches : grille-vues.test.ts. Sans écran : essais/unitaires/composer.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPOSER } from '../../src/interface/textes/composer';
import { appliquer, type Projet } from '../../src/modele';
import { morceau, ouvrirLaGrille } from './grille';
import { BASSE, BATTERIE, MELODIE, s, toutFermer } from './parcours';

const T = COMPOSER;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const pad = (rangee: string, pas: number): string => `.zone ${nomme(T.case(rangee, pas))}`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-composer-${process.pid}`);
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
  /** La vue de la batterie, puis cette piste. */
  async function ouvrir(piste: number = BATTERIE, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir('grille-Composer', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
    await lire(`void outils.lieux.choisirPiste(${piste})`);
    await image();
  }
  const cliquer = async (selecteur: string, touches = {}): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, 1, touches);
  };
  const allume = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)}.ariaPressed === 'true'`);
  const projet = (): Promise<string> => lire('JSON.stringify(outils.atelier.projet)');
  const reglage = (piste: number, rang: number, id: string): Promise<number> =>
    lire(`outils.atelier.valeur({ tranche: ${piste}, rang: ${rang}, id: ${s(id)} })`);
  /** Un geste, ce qu'il a fait, et une seule annulation (⌘Z) qui rend le projet d'avant. */
  async function geste(faire: () => Promise<void>, voir: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    await image();
    expect(await projet()).not.toBe(avant);
    await voir();
    await lire('void outils.atelier.annuler()');
    await image();
    expect(await projet()).toBe(avant);
  }

  it('un clic pose, un autre retire ; la case est tenue, et le panneau la nomme', async () => {
    await ouvrir();
    await geste(
      () => cliquer(pad('Tom', 3)),
      async () => {
        expect(await allume(pad('Tom', 3))).toBe(true);
        expect(await lire(`${q('.lieu aside')}.innerText`)).toContain('Tom');
      },
    );
    await geste(
      () => cliquer(pad('Kick', 9)),
      async () => expect(await allume(pad('Kick', 9))).toBe(false),
    );
  });

  it('glisser peint, sans sauter de case, d’un seul geste', async () => {
    await ouvrir();
    const [de, a] = [await g.milieu(pad('Ride', 1)), await g.milieu(pad('Ride', 16))];
    await geste(
      () => g.glisser([de, [(de[0] + a[0]) / 2, de[1]], a]),
      async () => {
        for (let p = 1; p <= 16; p++) expect(await allume(pad('Ride', p)), `pas ${p}`).toBe(true);
        await g.photographier(join(DOSSIER, 'peint.png'));
      },
    );
  });

  it('Option règle la force ; le clic droit choisit sans rien changer', async () => {
    await ouvrir();
    const [x, y] = await g.milieu(pad('Kick', 5));
    await geste(
      () => g.glisser([[x, y], [x, y + 20], [x, y + 40]], { option: true }), // prettier-ignore
      async () => expect(await reglage(BATTERIE, 4, 'frappe.velocite')).toBe(58),
    );
    await geste(
      () => g.cliquer(x, y, 1, { option: true }),
      async () => expect(await reglage(BATTERIE, 4, 'frappe.velocite')).toBe(72),
    );
    const avant = await projet();
    const [cx, cy] = await g.milieu(pad('Caisse', 13));
    for (const type of ['mousePressed', 'mouseReleased']) {
      await g.commande('Input.dispatchMouseEvent', { type, x: cx, y: cy, button: 'right', clickCount: 1 });
    }
    await image();
    expect(await lire(`${q(pad('Caisse', 13))}.classList.contains('tenu')`)).toBe(true);
    expect(await projet()).toBe(avant);
  });

  it('la mélodie : tirer un bord allonge, mener déplace, une note hors de la grille se voit et se retrouve', async () => {
    await ouvrir(MELODIE);
    const [x, y] = await g.milieu(pad('F#4', 2));
    await geste(
      () => g.glisser([[x + 24, y], [x + 60, y], [x + 24 + 122, y]]), // prettier-ignore
      async () => expect(await reglage(MELODIE, 0, 'pas.duree')).toBe(4),
    );
    await geste(
      async () =>
        g.glisser([await g.milieu(pad('D#4', 4)), await g.milieu(pad('E4', 5)), await g.milieu(pad('B4', 6))]),
      async () =>
        expect([await reglage(MELODIE, 3, 'pas.actif'), await reglage(MELODIE, 5, 'pas.note')]).toEqual([0, 83]),
    );
    // Deux octaves plus bas : toutes les notes sont au-dessus, au bord, avec leur nom.
    await cliquer(nomme(T.octaveBas));
    await cliquer(nomme(T.octaveBas));
    await image();
    expect(await lire(`document.querySelectorAll('.zone [data-hors=haut]:not(.queue)').length`)).toBe(6);
    await g.photographier(join(DOSSIER, 'au-bord.png'));
    const avant = await projet();
    await cliquer(pad('A#4', 9));
    await image();
    expect(await projet()).toBe(avant);
    expect(await lire(`${q('.zone .tenu')}.ariaLabel`)).toBe(T.case('A#4', 9));
  });

  it('au clavier : aller, poser, monter, retirer', async () => {
    await ouvrir(MELODIE);
    await cliquer(pad('E4', 5), { maj: true });
    await geste(
      () => g.touche('Enter'),
      async () => expect(await allume(pad('E4', 5))).toBe(true),
    );
    await cliquer(pad('F#4', 7), { maj: true });
    await geste(
      () => g.touche('ArrowUp'),
      async () => expect(await reglage(MELODIE, 6, 'pas.note')).toBe(80),
    );
    await cliquer(pad('F#4', 7), { maj: true });
    await geste(
      () => g.touche('ArrowRight', { maj: true }),
      async () => expect(await reglage(MELODIE, 6, 'pas.duree')).toBe(3),
    );
    await geste(
      () => g.touche('Delete'),
      async () => expect(await allume(pad('F#4', 7))).toBe(false),
    );
  });

  it('le panneau règle le pas et le motif ; Swing est celui du morceau', async () => {
    await ouvrir();
    await cliquer(pad('Kick', 5), { maj: true });
    const segment = (groupe: string, rang: number): string =>
      `aside ${nomme(groupe)} [role=radio]:nth-child(${rang + 1})`;
    await geste(
      () => cliquer(segment(T.force, 0)),
      async () => expect(await reglage(BATTERIE, 4, 'frappe.velocite')).toBe(45),
    );
    await geste(
      () => cliquer(segment(T.repeter, 2)),
      async () => expect(await reglage(BATTERIE, 4, 'frappe.roulement')).toBe(3),
    );
    const glissiere = async (id: string, dx: number): Promise<void> => {
      const [x, y] = await g.milieu(`aside [data-reglage="${id}"] [role=slider]`);
      await g.glisser([[x, y], [x + dx / 2, y], [x + dx, y]]); // prettier-ignore
    };
    await geste(
      () => glissiere('frappe.chance', -40),
      async () => expect(await reglage(BATTERIE, 4, 'frappe.chance')).toBeLessThan(80),
    );
    await geste(
      () => glissiere('morceau.swing', 40),
      async () => expect(await reglage(255, 0, 'morceau.swing')).toBeGreaterThan(55),
    );
    await geste(
      () => cliquer(segment(T.longueur, 0)),
      async () => expect(await reglage(BATTERIE, 0, 'motif.longueur')).toBe(16),
    );
    await lire(`void outils.lieux.choisirPiste(2)`);
    await image();
    for (const [groupe, rang, id, v] of [
      [T.sens, 1, 'motif.sens', 1],
      [T.octaves, 3, 'motif.octaves', 4],
      [T.vitesse, 3, 'motif.division', 4],
    ] as const) {
      await geste(
        () => cliquer(segment(groupe, rang)),
        async () => {
          expect(await reglage(2, 0, id)).toBe(v);
          await g.photographier(join(DOSSIER, `arpege-${id}.png`));
        },
      );
    }
  });

  it('Idées, Doubler, effacer : un clic, une annulation, sur chaque piste', async () => {
    await ouvrir();
    const bouton = (nom: string): Promise<void> =>
      lire(
        `[...document.querySelectorAll('.outils button')].find((b) => (b.ariaLabel ?? b.innerText.trim()) === ${s(nom)}).click()`,
      );
    for (let piste = 0; piste < 5; piste++) {
      await lire(`void outils.lieux.choisirPiste(${piste})`);
      await image();
      await geste(
        () => bouton(T.idees),
        async () => {
          await g.photographier(join(DOSSIER, `idee-${piste}.png`));
        },
      );
      // La basse des maquettes est la même à chaque mesure : sans une différence, la recopier ne changerait rien.
      const id = piste === BATTERIE ? 'frappe.velocite' : 'pas.velocite';
      await lire(`void outils.atelier.regler({ tranche: ${piste}, rang: 0, id: ${s(id)} }, 33)`);
      await geste(
        () => bouton(T.doubler),
        async () => expect(await lire('outils.lieux.mesure')).toBeGreaterThan(0),
      );
      await lire('void outils.lieux.regarder(0)');
      await geste(
        () => bouton(T.effacer),
        async () => expect(await lire(`document.querySelectorAll('.zone .pad.allume').length`)).toBe(0),
      );
    }
  });

  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : les cinq pistes tiennent dans la fenêtre, rien ne se recouvre', async (l, h) => {
    for (let piste = 0; piste < 5; piste++) {
      await ouvrir(piste, l, h);
      await g.photographier(join(DOSSIER, `piste-${piste}-${l}-${h}.png`), l, h);
      const dehors = await lire<
        string[]
      >(`[...document.querySelectorAll('.lieu :is(button, [role=slider], [role=button])')]
        .filter((e) => e.checkVisibility() && e.closest('[inert]') === null)
        .filter((e) => {
          const r = e.getBoundingClientRect();
          const lieu = document.querySelector('.lieu').getBoundingClientRect();
          if (r.left < lieu.left || r.top < lieu.top || r.right > lieu.right + 0.5 || r.bottom > lieu.bottom + 0.5) return true;
          const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !(e.contains(vu) || vu?.contains(e));
        })
        .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
      expect(dehors, `piste ${piste}`).toEqual([]);
    }
  });

  it('la colonne qui joue suit la lecture à toutes les vitesses, au milieu d’un pas aussi', async () => {
    // La basse : une mesure y a 4 à 32 colonnes, selon la vitesse du motif.
    await ouvrir(1);
    const vues = new Set<number>();
    for (let division = 0; division < 5; division++) {
      await lire(`void outils.atelier.regler({ tranche: 1, rang: 0, id: 'motif.division' }, ${division})`);
      await image();
      const colonnes = await lire<number>(`document.querySelectorAll('.numeros > span').length`);
      vues.add(colonnes);
      // Un pas par quarts, le suivant, une autre mesure, puis la première.
      for (const pas of [4, 4.25, 4.5, 4.75, 5, 5.5, 20.5, 15.5]) {
        await lire(`window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
          pas_morceau: ${pas}, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }])`);
        await image();
        const joue = await lire<number>(
          `[...document.querySelectorAll('.numeros > span')].findIndex((e) => e.classList.contains('joue'))`,
        );
        expect([colonnes, pas, joue]).toEqual([colonnes, pas, pas < 16 ? Math.floor((pas * colonnes) / 16) : -1]);
      }
    }
    // Des colonnes plus longues qu'un pas, et de plus courtes : les deux chemins de Grille.svelte.
    expect([...vues].some((n) => n < 16) && [...vues].some((n) => n > 16)).toBe(true);
  });

  it('640 notes : la lecture tient largement dans une image, et peindre aussi', async () => {
    await ouvrir();
    // Les huit fûts à chaque pas (512), et les deux pistes qui ont soixante-quatre notes de plus.
    await lire(`(() => {
      const { atelier: a } = outils;
      const pas = (id) => Array.from({ length: 64 }, () => ({ reglages: { [id]: 1 }, verrous: {} }));
      for (let f = 0; f < 8; f++) a.faire({ op: 'poser_pas', tranche: 4, rang: f * 64, pas: pas('frappe.actif') });
      for (const t of [1, 3]) a.faire({ op: 'poser_pas', tranche: t, rang: 0, pas: pas('pas.actif') });
    })()`);
    await image();
    expect(await lire(`document.querySelectorAll('.zone .pad.allume').length`)).toBe(128);
    await g.photographier(join(DOSSIER, '640-notes.png'));
    // Le temps de calcul du fil de la page, pas celui de l'horloge, et compté en planchers : ce que coûte une image où
    // ne change qu'un carré de 4 px. En millisecondes, rien ne tient : le même code a donné 1,26 ms par image, puis 2,2,
    // selon la vitesse des cœurs à ce moment-là (23 décembre 2026). Elle change aussi pendant l'essai, avec ce qu'on
    // leur demande : le plancher se reprend donc toutes les six images. D'une longue mesure à l'autre, le rapport
    // allait de 1,95 à 2,93 ; ainsi, d'une fois à l'autre, il ne bouge presque plus.
    await lire(`(() => {
      const e = document.createElement('div');
      e.id = 'temoin';
      e.style.cssText = 'position: fixed; left: 0; top: 0; width: 4px; height: 4px; background: var(--rose)';
      document.body.append(e);
    })()`);
    await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
    const calcul = async (): Promise<number> => {
      const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
      return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
    };
    const [TOURS, IMAGES] = [30, 6];
    const FAIRE = {
      plancher: `document.querySelector('#temoin').style.opacity = i % 2 ? '1' : '0.5';`,
      lecture: `window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
        pas_morceau: (i / 4) % 16, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);`,
      // À chaque image, une frappe s'éteint ou se rallume : tout le motif est relu, la grille et la boucle redessinées.
      peindre: `{
        const frappe = { tranche: 4, rang: i % 16, id: 'frappe.actif' };
        outils.atelier.regler(frappe, 1 - outils.atelier.valeur(frappe), 1e6);
      }`,
    };
    const images = async (quoi: keyof typeof FAIRE): Promise<number> => {
      const avant = await calcul();
      await lire(`(async () => {
        for (let i = 0; i < ${IMAGES}; i++) {
          ${FAIRE[quoi]}
          await new Promise((ok) => requestAnimationFrame(ok));
        }
      })()`);
      return ((await calcul()) - avant) / IMAGES / TOURS;
    };
    const comparer = async (quoi: 'lecture' | 'peindre'): Promise<{ ms: number; fois: number }> => {
      let [ms, plancher] = [0, 0];
      for (let tour = 0; tour < TOURS; tour++) {
        plancher += await images('plancher');
        ms += await images(quoi);
      }
      console.log(`640 notes, ${quoi} : ${ms.toFixed(2)} ms par image, ${(ms / plancher).toFixed(2)} fois le plancher (${plancher.toFixed(2)} ms)`); // prettier-ignore
      expect(plancher).toBeGreaterThan(0);
      return { ms, fois: ms / plancher };
    };
    const lecture = await comparer('lecture');
    const peindre = await comparer('peindre');
    // 2,4 à 2,8 depuis que la grille lit la lecture au pas près (3,0 à 3,3 juste avant, la troisième vague fusionnée ;
    // 3,7 à 3,9 avant S85). La visée était 2,5, tirée des premières mesures en millisecondes, faussées par la vitesse
    // des cœurs ; le pilote l'a mise à 3 : de quoi voir revenir ce qui a été gagné, sans rougir au hasard.
    expect(lecture.fois).toBeLessThan(3);
    // 6,3 à 6,9 après S85 : une frappe ne redessine que les traits de sa mesure, et un seul pad (14,4 à 16,4 avant).
    expect(peindre.fois).toBeLessThan(8);
    // Et quoi qu'il en soit, dans une image à 120 par seconde.
    expect(lecture.ms).toBeLessThan(8);
    expect(peindre.ms).toBeLessThan(8);
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des maquettes, dont ces pistes n'ont plus une note. */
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

  it('ce qu’on pose s’entend, ce qu’on annule se tait : une frappe, une note, une idée', async () => {
    const g = await ouvrirLaGrille('composer-moteur', { projet: vide(BASSE, BATTERIE) });
    // À l'arrêt, poser fait entendre la note, sans lancer la lecture.
    await g.choisir(BASSE);
    await g.toucher(T.case('R B · fondamentale', 1));
    await g.sonne(BASSE, 1);
    await g.annuler();

    await g.lire();
    await g.tait(BATTERIE);
    await g.choisir(BATTERIE);
    await g.toucher(T.case('Kick', 1));
    await g.sonne(BATTERIE);
    await g.annuler();
    await g.tait(BATTERIE);

    await g.choisir(BASSE);
    await g.tait(BASSE);
    await g.toucher(T.case('R B · fondamentale', 1));
    await g.sonne(BASSE);
    await g.annuler();
    await g.tait(BASSE);
    await g.toucher(T.idees);
    await g.sonne(BASSE);
    await g.photo('idee');
    await g.annuler();
    await g.tait(BASSE);
    await g.arreter();
    await g.sansReproche();
  });
});
