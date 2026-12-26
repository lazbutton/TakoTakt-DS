// La grille de Compo (S104) : chaque geste avec de vrais événements et son annulation, dans la galerie, devant un faux
// moteur ; les pads et le rouleau, une, deux ou quatre mesures ; rien ne sort de la zone aux six tailles ; le calcul par
// image à plus de 1 280 pads ; puis, avec le vrai moteur, ce qu'on pose s'entend et ce qu'on annule se tait. Ses zones
// contre les planches : compo-vues.test.ts. Sans écran : essais/unitaires/compo-grille.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import donnees from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS_LIGNES } from '../../src/interface/textes/futs-lignes';
import { appliquer, type Projet } from '../../src/modele';
import { GRAND, HORS_D_ATTEINTE, morceauCompo, MOYEN, ouvrirCompo, PORTABLE } from './compo';
import { ARPEGE, BASSE, BATTERIE, MELODIE, s, toutFermer } from './parcours';

const T = COMPO_GRILLE;
/** Le centre : la grille, ou les huit lignes d'un kit (S310), qui ont les mêmes gestes. */
const ZONE = 'section:is([data-zone=grille], [data-zone=futs])';
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `${ZONE} [aria-label=${s(nom)}]`;
/** Un pad : seule une mesure se montre ; puis, quand il y en a plusieurs. */
const pad = (rangee: string, pas: number): string => nomme(COMPOSER.case(rangee, pas));
const padDe = (rangee: string, mesure: number, pas: number): string => nomme(T.case(rangee, mesure, pas));
const segment = (groupe: string, rang: number): string => `${nomme(groupe)} [role=radio]:nth-child(${rang + 1})`;
const TAILLES = donnees.tailles.map((t) => t.fenetre as [number, number]);

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-grille-${process.pid}`);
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

  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  /** La fenêtre à cette taille, sur cette piste, à l'arrêt ou en lecture au pas 8. */
  async function ouvrir(piste: number, [l, h]: readonly [number, number] = PORTABLE, plus = ''): Promise<void> {
    expect(await g.ouvrir('compo-Grille', l, h)).toBe(false);
    await g.executer(POSEE);
    await lire(`{ const { atelier, modes, lieux } = window.compo; lieux.choisirPiste(${piste}); ${plus}; void 0 }`);
    await image();
  }
  const cliquer = async (selecteur: string, touches = {}): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, 1, touches);
    await image();
  };
  const allume = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)}.ariaPressed === 'true'`);
  const projet = (): Promise<string> => lire('JSON.stringify(window.compo.atelier.projet)');
  const reglage = (tranche: number, rang: number, id: string): Promise<number> =>
    lire(`window.compo.atelier.valeur(${s({ tranche, rang, id })})`);
  /** Un geste, ce qu'il a fait, et une seule annulation (⌘Z) qui rend le projet d'avant. */
  async function geste(faire: () => Promise<unknown>, voir: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    await image();
    expect(await projet()).not.toBe(avant);
    await voir();
    await lire(`void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true, cancelable: true }))`); // prettier-ignore
    await image();
    expect(await projet()).toBe(avant);
  }

  it('un clic pose, un autre retire ; glisser peint sans sauter de case', async () => {
    await ouvrir(BATTERIE);
    await geste(
      () => cliquer(pad('Tom', 3)),
      async () => {
        expect(await allume(pad('Tom', 3))).toBe(true);
        expect(await lire(`window.compo.lieux.pasTenu`)).toEqual({ pas: 2, rangee: 5 });
      },
    );
    await geste(
      () => cliquer(pad('Kick', 9)),
      async () => expect(await allume(pad('Kick', 9))).toBe(false),
    );
    const [de, a] = [await g.milieu(pad('Ride', 1)), await g.milieu(pad('Ride', 16))];
    await geste(
      () => g.glisser([de, a]),
      async () => {
        for (let p = 1; p <= 16; p++) expect(await allume(pad('Ride', p)), `pas ${p}`).toBe(true);
        await g.photographier(join(DOSSIER, 'peint.png'));
      },
    );
    // D'une frappe, on gomme.
    const [kick, loin] = [await g.milieu(pad('Kick', 1)), await g.milieu(pad('Kick', 9))];
    await geste(
      () => g.glisser([kick, loin]),
      async () =>
        expect([await allume(pad('Kick', 1)), await allume(pad('Kick', 5)), await allume(pad('Kick', 13))]).toEqual([
          false,
          false,
          true,
        ]),
    );
  });

  it('Option règle la force ; le clic droit choisit sans rien changer', async () => {
    await ouvrir(BATTERIE);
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
    const [cx, cy] = await g.milieu(pad('Snare', 13));
    for (const type of ['mousePressed', 'mouseReleased']) {
      await g.commande('Input.dispatchMouseEvent', { type, x: cx, y: cy, button: 'right', clickCount: 1 });
    }
    await image();
    expect(await lire(`window.compo.lieux.pasTenu`)).toEqual({ pas: 12, rangee: 1 });
    expect(await lire(`document.querySelectorAll('${ZONE} .cadre').length`)).toBe(1);
    expect(await projet()).toBe(avant);
  });

  it('la mélodie : tirer un bord allonge, mener déplace, la molette et les flèches montrent d’autres notes', async () => {
    await ouvrir(MELODIE);
    const [x, y] = await g.milieu(pad('F#4', 2));
    await geste(
      () => g.glisser([[x + 23, y], [x + 60, y], [x + 23 + 116, y]]), // prettier-ignore
      async () => expect(await reglage(MELODIE, 0, 'pas.duree')).toBe(4),
    );
    await geste(
      async () => g.glisser([await g.milieu(pad('D#4', 4)), await g.milieu(pad('E4', 5)), await g.milieu(pad('B4', 6))]), // prettier-ignore
      async () => expect([await reglage(MELODIE, 3, 'pas.actif'), await reglage(MELODIE, 5, 'pas.note')]).toEqual([0, 83]), // prettier-ignore
    );
    const avant = await projet();
    await g.rouler(x, y, -60);
    await image();
    expect(await lire(`${q(pad('C#5', 1))} !== null && ${q(pad('B3', 1))} === null`)).toBe(true);
    await cliquer(nomme(COMPOSER.octaveBas));
    await cliquer(nomme(COMPOSER.octaveBas));
    // Toutes les notes sont au-dessus, au bord, avec leur nom ; en toucher une la montre.
    expect(await lire(`document.querySelectorAll('${ZONE} [data-hors=haut]:not(.queue)').length`)).toBeGreaterThan(4);
    await g.photographier(join(DOSSIER, 'au-bord.png'));
    await cliquer(pad('A#4', 9));
    expect(await lire(`document.querySelectorAll('${ZONE} [data-hors]').length`)).toBe(0);
    expect(await projet()).toBe(avant);
  });

  it('deux mesures : une note passe la barre ; Maj entoure, et ce qu’on a choisi bouge ensemble', async () => {
    await ouvrir(MELODIE, MOYEN);
    expect(await lire(`document.querySelectorAll('${ZONE} .pads > .colonne').length`)).toBe(32);
    await geste(
      async () => g.glisser([await g.milieu(padDe('F#4', 1, 7)), await g.milieu(padDe('A#4', 2, 3))]),
      async () => expect([await reglage(MELODIE, 6, 'pas.actif'), await reglage(MELODIE, 18, 'pas.note')]).toEqual([0, 82]), // prettier-ignore
    );
    await g.glisser([await g.milieu(padDe('B4', 1, 1)), await g.milieu(padDe('B3', 1, 8))], { maj: true });
    await image();
    expect(await lire(`document.querySelectorAll('${ZONE} .cadre').length`)).toBe(3);
    await g.photographier(join(DOSSIER, 'choisis.png'), ...MOYEN);
    await geste(
      async () => g.glisser([await g.milieu(padDe('F#4', 1, 1)), await g.milieu(padDe('G#4', 1, 3))]),
      async () => expect(await Promise.all([2, 5, 8].map((i) => reglage(MELODIE, i, 'pas.note')))).toEqual([80, 76, 80]), // prettier-ignore
    );
    await lire(`void ${q(`${ZONE} [role=application]`)}.focus()`);
    await g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 4 }); // prettier-ignore
    await image();
    expect(await lire(`document.querySelectorAll('${ZONE} .cadre').length`)).toBe(11);
    await geste(
      () => g.touche('Delete'),
      async () => expect(await lire(`document.querySelectorAll('${ZONE} .pad.allume').length`)).toBe(0),
    );
  });

  it('au clavier : aller, poser, monter, allonger, retirer', async () => {
    await ouvrir(MELODIE);
    await cliquer(pad('E4', 5), { maj: true });
    await geste(
      () => g.touche('Enter'),
      async () => expect(await allume(pad('E4', 5))).toBe(true),
    );
    for (const [touche, maj, id, v] of [
      ['ArrowUp', false, 'pas.note', 80],
      ['ArrowRight', true, 'pas.duree', 3],
      ['Delete', false, 'pas.actif', 0],
    ] as const) {
      await lire(`void window.compo.lieux.tenir({ pas: 6, rangee: 3 })`);
      await image();
      await geste(
        () => g.touche(touche, { maj }),
        async () => expect(await reglage(MELODIE, 6, id)).toBe(v),
      );
    }
  });

  it('le rouleau : les mêmes gestes, sur quatre mesures d’un coup', async () => {
    await ouvrir(MELODIE);
    await cliquer(segment(T.voir, 2));
    expect(await lire(`document.querySelector('.fenetre').dataset.mesures`)).toBe('1');
    const cadre = await lire<{ x: number; y: number; l: number; h: number }>(
      `(() => { const r = ${q(`${ZONE} [role=application]`)}.getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height }; })()`,
    );
    /** Le milieu du pas k, sur la rangée r. */
    const ou = (k: number, r: number): [number, number] => [cadre.x + (cadre.l * (k + 0.5)) / 64, cadre.y + (cadre.h * (r + 0.5)) / 8]; // prettier-ignore
    expect(await lire(`document.querySelectorAll('${ZONE} [role=application] svg .note').length`)).toBe(21);
    await geste(
      () => g.cliquer(...ou(37, 4)),
      async () => expect([await reglage(MELODIE, 37, 'pas.actif'), await reglage(MELODIE, 37, 'pas.note')]).toEqual([1, 76]), // prettier-ignore
    );
    await geste(
      () => g.glisser([ou(0, 3), ou(10, 2), ou(20, 1)]),
      async () => expect([await reglage(MELODIE, 0, 'pas.actif'), await reglage(MELODIE, 20, 'pas.note')]).toEqual([0, 82]), // prettier-ignore
    );
    const [bx, by] = ou(1, 3);
    await geste(
      () => g.glisser([[bx + 6, by], ou(2, 3)]),
      async () => expect(await reglage(MELODIE, 0, 'pas.duree')).toBe(3),
    );
    await g.photographier(join(DOSSIER, 'rouleau.png'));
    await cliquer(segment(T.voir, 0));
    expect(await lire(`document.querySelectorAll('${ZONE} .pads > .colonne').length`)).toBe(16);
  });

  it('la voie de la force : un trait la dessine, Option la rend', async () => {
    // Celle d'un kit est sa loupe (essais/app/futs-loupe.test.ts).
    await ouvrir(MELODIE, GRAND);
    const notes = await lire<number[]>(`window.compo.atelier.projet.pistes[${MELODIE}].pas.flatMap((p, i) => p.reglages['pas.actif'] === 1 && i < 16 ? [i] : [])`); // prettier-ignore
    const [une = 0, autre = 0, loin = 0] = [notes[0], notes[1], notes.at(-1)];
    expect(new Set([une, autre, loin]).size).toBe(3);
    const voie = nomme(T.voie(T.chaqueNote));
    const r = await lire<{ x: number; y: number; h: number }>(`(() => { const r = ${q(voie)}.getBoundingClientRect(); return { x: r.x, y: r.y, h: r.height }; })()`); // prettier-ignore
    const derniere = await reglage(MELODIE, loin, 'pas.velocite');
    const auPas = async (pas: number): Promise<number> =>
      (await g.milieu(`${ZONE} .pads > .colonne:nth-child(${pas + 1})`))[0];
    await geste(
      async () => g.glisser([[await auPas(une), r.y + r.h / 2], [await auPas(autre), r.y + r.h * 0.75]]), // prettier-ignore
      async () => {
        expect(await Promise.all([une, autre].map((i) => reglage(MELODIE, i, 'pas.velocite')))).toEqual([50, 25]);
        expect(await reglage(MELODIE, loin, 'pas.velocite')).toBe(derniere);
        await g.photographier(join(DOSSIER, 'force.png'), ...GRAND);
      },
    );
    await lire(`void window.compo.atelier.regler({ tranche: ${MELODIE}, rang: ${autre}, id: 'pas.velocite' }, 30)`);
    await geste(
      async () => g.cliquer(await auPas(autre), r.y + r.h - 4, 1, { option: true }),
      async () => expect(await reglage(MELODIE, autre, 'pas.velocite')).toBe(100),
    );
  });

  it('les mesures : en voir une, en ajouter, ôter la dernière ; Idées, Doubler, vider, sur chaque piste', async () => {
    await ouvrir(BATTERIE);
    await cliquer(nomme(T.mesure(3)));
    expect(await lire('window.compo.lieux.mesure')).toBe(2);
    await lire(`void window.compo.atelier.regler({ tranche: 4, rang: 0, id: 'motif.longueur' }, 16)`);
    await image();
    await geste(
      () => cliquer(nomme(T.ajouter(2))),
      async () => expect([await reglage(BATTERIE, 0, 'motif.longueur'), await lire('window.compo.lieux.mesure')]).toEqual([32, 1]), // prettier-ignore
    );
    await cliquer(nomme(T.ajouter(4)));
    const [mx, my] = await g.milieu(nomme(T.mesure(4)));
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx, y: my, button: 'none' });
    expect(await lire(`getComputedStyle(${q(nomme(T.retirer(4)))}).opacity`)).toBe('1');
    await geste(
      () => cliquer(nomme(T.retirer(4))),
      async () => expect(await reglage(BATTERIE, 0, 'motif.longueur')).toBe(48),
    );
    const bouton = (nom: string): Promise<void> =>
      lire(`[...document.querySelectorAll('${ZONE} .outils button')].find((b) => (b.ariaLabel ?? b.innerText.trim()) === ${s(nom)}).click()`); // prettier-ignore
    for (let piste = 0; piste < 5; piste++) {
      await ouvrir(piste);
      await geste(
        () => bouton(COMPOSER.idees),
        () => g.photographier(join(DOSSIER, `idee-${piste}.png`)),
      );
      await lire(`void window.compo.atelier.regler({ tranche: ${piste}, rang: 0, id: ${s(piste === BATTERIE ? 'frappe.velocite' : 'pas.velocite')} }, 33)`); // prettier-ignore
      // La tête d'un kit n'a pas « Double » : ⌘D redit ce qu'on a choisi (compo-parcours-clavier).
      if (piste !== BATTERIE)
        await geste(
          () => bouton(COMPOSER.doubler),
          async () => expect(await lire('window.compo.lieux.mesure')).toBeGreaterThan(0),
        );
      await geste(
        () => bouton(T.vider),
        async () => {
          expect(await lire(`document.querySelectorAll('${ZONE} .pad.allume').length`)).toBe(0);
          expect(await lire(`${q(nomme(T.vider))}.disabled`)).toBe(true);
        },
      );
    }
  });

  it('un fût choisi se coupe, ou s’écoute seul ; le son d’une piste ouvre sa feuille, l’accord son tiroir', async () => {
    await ouvrir(BATTERIE);
    await cliquer(`${ZONE} [data-fut="3"] .nom`);
    await geste(
      () => cliquer(nomme(FUTS_LIGNES.couper('Open'))),
      async () => {
        expect(await reglage(BATTERIE, 3, 'fut_jeu.muet')).toBe(1);
        expect(await lire(`document.querySelectorAll('${ZONE} [data-ligne-du-fut="3"].tait .pad').length`)).toBe(16);
        await g.photographier(join(DOSSIER, 'coupe.png'));
      },
    );
    await cliquer(`${ZONE} [data-fut="0"] .nom`);
    await geste(
      () => cliquer(nomme(FUTS_LIGNES.seul('Kick'))),
      async () => expect(await reglage(BATTERIE, 0, 'fut_jeu.solo')).toBe(1),
    );
    await ouvrir(BASSE);
    await cliquer(`${ZONE} .tete button.son`);
    expect(await lire(`window.compo.lieux.feuille?.nom`)).toBe('sons');
    await lire('void window.compo.lieux.fermer()');
    await image();
    await cliquer(nomme(COMPOSER.accord('Bmaj7')));
    expect(await lire(`[window.compo.modes.tiroir, window.compo.lieux.accord]`)).toEqual(['accords', 0]);
  });

  it('la gamme ou toutes les notes ; les autres pistes n’ont pas ce choix', async () => {
    await ouvrir(MELODIE);
    await cliquer(segment(T.notes, 1));
    expect(await lire(`document.querySelectorAll('${ZONE} .noms .nom').length`)).toBe(13);
    await geste(
      () => cliquer(pad('A4', 5)),
      async () => expect(await reglage(MELODIE, 4, 'pas.note')).toBe(81),
    );
    await ouvrir(BASSE);
    expect(await lire(q(nomme(T.notes)))).toBeNull();
  });

  it('la colonne qui joue suit la lecture, à toutes les vitesses, dans les mesures montrées', async () => {
    await ouvrir(BASSE, MOYEN);
    for (let division = 0; division < 5; division++) {
      await lire(`void window.compo.atelier.regler({ tranche: 1, rang: 0, id: 'motif.division' }, ${division})`);
      await image();
      const n = await lire<number>(`document.querySelectorAll('${ZONE} .pads > .colonne').length`);
      for (const pas of [4, 4.5, 4.75, 15.5, 20.5, 31, 40, 64 + 3]) {
        await lire(`window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
          pas_morceau: ${pas}, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }])`);
        await image();
        const joue = await lire<number>(`[...document.querySelectorAll('${ZONE} .pads > .colonne')].findIndex((e) => e.classList.contains('joue'))`); // prettier-ignore
        const dans = pas % 64;
        expect([division, pas, joue]).toEqual([division, pas, dans < 32 ? Math.floor((dans * n) / 32) : -1]);
      }
    }
  });

  it.each(TAILLES)('%i × %i : chaque piste, une, deux et quatre mesures : rien ne sort de la zone', async (l, h) => {
    const dehors = `(() => {
      const z = ${q(ZONE)}.getBoundingClientRect();
      return [...document.querySelectorAll('${ZONE} :is(button, [role=button], [role=radio], [role=application], span, h2)')]
        .filter((e) => e.checkVisibility())
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < z.left - 0.5 || r.top < z.top - 0.5 || r.right > z.right + 0.5 || r.bottom > z.bottom + 0.5); })
        .map((e) => e.getAttribute('aria-label') ?? (e.innerText || e.className));
    })()`;
    for (const piste of [0, BASSE, ARPEGE, MELODIE, BATTERIE]) {
      await ouvrir(piste, [l, h]);
      for (const voir of [1, 2, 4]) {
        await lire(`void window.compo.modes.voirMesures(${voir})`);
        await image();
        expect(await lire(dehors), `piste ${piste}, ${voir} mesures`).toEqual([]);
        expect(await lire(HORS_D_ATTEINTE), `piste ${piste}, ${voir} mesures`).toEqual([]);
        await g.photographier(join(DOSSIER, `piste-${piste}-${voir}-${l}-${h}.png`), l, h);
      }
    }
  });

  it.each(['places', 'tranches'])(
    'plus de 1 280 pads, la bande en %s : le calcul d’une image, à la lecture et quand une note se pose',
    async (bande) => {
      // Deux mesures à la triple croche, toutes les notes sur deux octaves, et la voie de la force.
      await ouvrir(
        MELODIE,
        GRAND,
        `atelier.regler({ tranche: 3, rang: 0, id: 'motif.division' }, 4); atelier.noterEcran('compo.notes', 1);
         atelier.faire({ op: 'poser_pas', tranche: 3, rang: 0, pas: Array.from({ length: 64 }, (_, i) => ({ reglages: { 'pas.actif': 1, 'pas.note': 71 + (i * 5) % 25 }, verrous: {} })) });
         ${bande === 'places' ? 'modes.replierLeMixage()' : 'modes.deplierLeMixage()'}`,
      );
      expect(await lire(`document.querySelector('.fenetre.modes').dataset.bande`)).toBe(bande);
      const pads = await lire<number>(`document.querySelectorAll('${ZONE} :is(.pad, .voie .pas)').length`);
      expect(pads).toBeGreaterThanOrEqual(1280);
      await g.photographier(join(DOSSIER, `pleine-${bande}.png`), ...GRAND);
      // Le temps de calcul du fil de la page, pas celui de l'horloge. Il suit quand même la vitesse des cœurs, qui change
      // du simple au triple pendant l'essai quand la machine est chargée : avant chaque geste se mesure l'étalon, un
      // calcul toujours le même, qui ne doit rien à l'interface. Il prend 0,6 à 1 ms quand la machine va à son pas : tant
      // d'étalons valent alors à peu près tant de millisecondes.
      await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
      const calcul = async (): Promise<number> => {
        const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
        return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
      };
      const [PASSES, TOURS, IMAGES] = [8, 10, 6];
      const FAIRE = {
        etalon: `{
          let h = 1;
          const t = Array.from({ length: 64 }, (_, k) => ({ v: k }));
          for (let k = 0; k < 100000; k++) { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + k) | 0; t[k & 63].v = h; }
          window.etalon = t;
        }`,
        // La moindre chose qui change à l'écran : une couleur dans la barre. C'est le prix fixe d'une image.
        fixe: `document.querySelector('header .projet').style.color = i % 2 ? 'var(--rose)' : 'var(--texte)';`,
        lecture: `window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
          pas_morceau: (i / 4 + tour) % 32, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);`,
        // À chaque image, une note s'éteint ou se rallume : tout le motif est relu.
        peindre: `{
          const pas = { tranche: 3, rang: (i + tour) % 64, id: 'pas.actif' };
          window.compo.atelier.regler(pas, 1 - window.compo.atelier.valeur(pas), 1e6);
        }`,
      };
      type Quoi = keyof typeof FAIRE;
      // Une page cachée, qui travaille une milliseconde toutes les seize, va sur un cœur économe, trois fois plus lent, et
      // en change sans prévenir : l'étalon tombait sur un cœur rapide, le geste sur un lent. Un dixième de seconde de
      // travail avant chaque mesure, hors du temps compté, la pose sur un cœur rapide et l'y garde.
      const OCCUPER = `{
        const fin = performance.now() + 100;
        let h = 1;
        while (performance.now() < fin) for (let k = 0; k < 2000; k++) h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + k) | 0;
        window.occupe = h;
      }`;
      const images = async (quoi: Quoi, tour: number): Promise<number> => {
        await lire(OCCUPER);
        const avant = await calcul();
        await lire(`(async () => {
          const tour = ${tour};
          for (let i = 0; i < ${IMAGES}; i++) {
            ${FAIRE[quoi]}
            await new Promise((ok) => requestAnimationFrame(ok));
          }
          // La dernière image se dessine après ce qu'on lui demande : sans l'attendre, elle compterait au geste suivant.
          await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
        })()`);
        return ((await calcul()) - avant) / IMAGES;
      };
      // Chaque geste, au plus rapide de dix tours, contre l'étalon au plus rapide des mêmes tours : ceux que les autres
      // programmes ont le moins gênés. Une charge qui dure plus qu'une passe gêne l'un et pas l'autre (la lecture a pris
      // 1,67 étalon une fois, quatre essais et une compilation de front) : la meilleure de huit passes au plus compte, et
      // l'on s'arrête dès que tout tient, les millisecondes comprises : à la première passe, la page est encore froide, et
      // une note posée y coûte un quart de plus. Un vrai réveil de trop est dans toutes les passes.
      //
      // Le 24 décembre 2026, passe par passe, calme puis chargée (de 4 à 17) ; à droite, la grille d'avant S113, que ces
      // bornes refusent :            aujourd'hui                             avant
      //   le prix fixe               0,18 à 0,41                             1,34 à 2,13
      //   la lecture                 0,49 à 0,84                             1,06 à 1,49
      //   une note, en places        1,70 à 2,42                             3,52 à 4,08
      //   une note, en tranches      1,90 à 2,69                             4,39 à 6,00
      // Le 26, la page occupée avant chaque mesure, trois lancements : 0,30 à 0,35 ; 0,74 à 0,81 ; 2,28 à 2,33 ; 2,37 à
      // 2,49, dès la première passe.
      const BORNES = { fixe: 0.7, lecture: 1, peindre: bande === 'places' ? 3 : 3.5 };
      // En millisecondes, tant que la machine va à peu près à son pas (l'étalon sous 1,5 ms) : 0,45 à 0,7 et 1,5 à 2,4
      // mesurées, pour 2 visées. Au-delà, une note seulement.
      const EN_MS = { etalon: 1.5, lecture: 1.5, peindre: 4.5, au_pire: 8 };
      const GESTES = ['fixe', 'lecture', 'peindre'] as const;
      const mieux = { fixe: Infinity, lecture: Infinity, peindre: Infinity };
      const ms = { etalon: Infinity, fixe: Infinity, lecture: Infinity, peindre: Infinity };
      const tient = (): boolean =>
        GESTES.every((q) => mieux[q] < BORNES[q]) &&
        ms.peindre < EN_MS.au_pire &&
        (ms.etalon >= EN_MS.etalon || (ms.lecture < EN_MS.lecture && ms.peindre < EN_MS.peindre));
      let passes = 0;
      while (passes < PASSES && !tient()) {
        const passe = { etalon: Infinity, fixe: Infinity, lecture: Infinity, peindre: Infinity };
        for (let tour = 0; tour < TOURS; tour++)
          for (const quoi of GESTES) {
            passe.etalon = Math.min(passe.etalon, await images('etalon', tour));
            passe[quoi] = Math.min(passe[quoi], await images(quoi, passes * TOURS + tour));
          }
        for (const quoi of GESTES) mieux[quoi] = Math.min(mieux[quoi], passe[quoi] / passe.etalon);
        for (const quoi of ['etalon', ...GESTES] as const) ms[quoi] = Math.min(ms[quoi], passe[quoi]);
        passes++;
      }
      const dire = (quoi: (typeof GESTES)[number]): string => `${mieux[quoi].toFixed(2)} (${ms[quoi].toFixed(2)} ms)`;
      console.log(
        `${pads} pads, ${bande}, en étalons de ${ms.etalon.toFixed(2)} ms : prix fixe ${dire('fixe')}, ` +
          `lecture ${dire('lecture')}, une note ${dire('peindre')} ; passes : ${passes}`,
      );
      for (const quoi of GESTES) expect(mieux[quoi], quoi).toBeLessThan(BORNES[quoi]);
      if (ms.etalon < EN_MS.etalon) {
        expect(ms.lecture).toBeLessThan(EN_MS.lecture);
        expect(ms.peindre).toBeLessThan(EN_MS.peindre);
      }
      expect(ms.peindre).toBeLessThan(EN_MS.au_pire);
    },
    // Huit passes prennent près de deux minutes.
    300_000,
  );
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des planches, dont ces pistes n'ont plus une note ; la première est choisie à l'ouverture. */
  function vide(...pistes: number[]): Projet {
    let p = morceauCompo();
    for (const tranche of pistes) {
      const pas = Array.from({ length: tranche === BATTERIE ? 512 : 64 }, () => ({ reglages: {}, verrous: {} }));
      p = appliquer(p, { op: 'poser_pas', tranche, rang: 0, pas }).projet;
    }
    return { ...p, ecran: { ...p.ecran, piste: pistes[0] ?? 0 } };
  }

  it('la batterie : ce qu’on pose s’entend, un fût coupé se tait, ce qu’on annule aussi', async () => {
    const c = await ouvrirCompo('compo-grille-batterie', PORTABLE, { projet: vide(BATTERIE) });
    // À l'arrêt, poser fait entendre la frappe, sans lancer la lecture.
    await c.toucher(COMPOSER.case('Kick', 1));
    await c.sonne(BATTERIE, 1);
    await c.annuler();
    await c.lire();
    await c.tait(BATTERIE);
    await c.toucher(COMPOSER.case('Kick', 1));
    await c.sonne(BATTERIE);
    await c.photo('kick');
    await c.toucher(FUTS_LIGNES.couper('Kick'));
    await c.tait(BATTERIE);
    await c.annuler();
    await c.sonne(BATTERIE);
    await c.toucher(T.vider);
    await c.tait(BATTERIE);
    await c.arreter();
    await c.sansReproche();
  });

  it('la basse : une note, une idée, le motif allongé, sur un grand écran', async () => {
    const c = await ouvrirCompo('compo-grille-basse', GRAND, { projet: vide(BASSE) });
    await c.lire();
    await c.tait(BASSE);
    await c.toucher(T.case(`${COMPOSER.degres[0]} B · ${COMPOSER.roles.fondamentale}`, 2, 1));
    await c.sonne(BASSE);
    await c.annuler();
    await c.tait(BASSE);
    await c.toucher(COMPOSER.idees);
    await c.sonne(BASSE);
    await c.photo('idee');
    await c.annuler();
    await c.tait(BASSE);
    await c.arreter();
    await c.sansReproche();
  });
});
