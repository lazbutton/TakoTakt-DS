// L'écran Pas dans une vraie page, devant un faux moteur, manié par de vrais événements : chaque geste et son annulation par ⌘Z, les fenêtres petites, et ce que coûte une image quand plus de
// 500 notes sont à l'écran. Ce que chaque geste écrit dans le projet, et envoie : unitaires/pas-edition.test.ts ;
// l'écart avec Pas.png : cadre.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { PAS } from '../../src/interface/textes/pas';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `pas-${process.pid}`);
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

const s = JSON.stringify;
async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
  expect(await g.ouvrir('cadre-Pas', largeur, hauteur)).toBe(false); // la fenêtre reste cachée
  await g.executer(POSEE);
}
/** Laisse la page se remettre à jour. */
const souffler = (): Promise<void> =>
  g.executer('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())))');
const lire = <T>(code: string): Promise<T> => g.executer<T>(code);

const COMMANDE = 4;
const [OPTION, MAJ] = [1, 8];
/** Une touche avec ses modifieurs ; g.touche ne connaît pas ⌘. */
async function touche(key: string, modifiers = 0): Promise<void> {
  const codes: Record<string, number> = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Backspace: 8 };
  const commun = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, modifiers };
  const windowsVirtualKeyCode = codes[key] ?? key.toUpperCase().charCodeAt(0);
  await g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...commun, windowsVirtualKeyCode });
  await g.commande('Input.dispatchKeyEvent', { type: 'keyUp', ...commun, windowsVirtualKeyCode });
  await souffler();
}
const annuler = (): Promise<void> => touche('z', COMMANDE);

/** Les pas de la piste, réglages triés : annuler les rend égaux, pas toujours dans le même ordre. */
const pas = (): Promise<string> =>
  lire(`JSON.stringify(pas.atelier.projet.pistes[pas.atelier.piste].pas.map((p) =>
    [p.reglages, p.verrous].map((v) => Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))))`);
/** Les pas qui jouent et leur note. */
const notes = (): Promise<[number, number][]> =>
  lire(
    `pas.edition.motif.flatMap((p, i) => (p.reglages['pas.actif'] === 1 ? [[i, p.reglages['pas.note'] ?? 60]] : []))`,
  );
const unPas = <T>(i: number, id: string): Promise<T | null> =>
  lire(`pas.edition.motif[${i}].reglages[${s(id)}] ?? null`);
const verrou = (i: number, cible: string): Promise<number | null> =>
  lire(`pas.edition.motif[${i}].verrous[${s(cible)}] ?? null`);
const choisis = (): Promise<number[]> => lire('[...pas.edition.vue.choisis]');

/** Fait un geste, dit ce qu'il a changé, et vérifie qu'un seul ⌘Z le défait. */
async function etAnnuler(faire: () => Promise<void>, verifier: () => Promise<void>): Promise<void> {
  const avant = await pas();
  await faire();
  await souffler();
  expect(await pas()).not.toBe(avant);
  await verifier();
  await annuler();
  expect(await pas()).toBe(avant);
}

// Le rouleau de la mélodie, 1440 × 900 : les mesures de la maquette, sauf les rangées, qu'on lit.
const X0 = 226 + 78;
const LP = (897.5 - 92) / 64;
const x = (k: number): number => X0 + LP * (k + 0.5);
let haut = 0;
let lh = 0;
const y = (note: number): number => 108 + 80 + (haut - note + 0.5) * lh;
/** Au milieu d'une voie, à cette part de sa hauteur. */
const dansLaVoie = (voie: number, part: number): number => 108 + 365 + 9 + voie * 48 + 40 - part * 38;

async function mesurer(): Promise<void> {
  // Deux do voisins donnent la hauteur d'une rangée et la note du haut.
  const dos = await lire<[string, number][]>(
    `[...document.querySelectorAll('.do')].map((e) => [e.textContent, Number(e.getAttribute('y')) - 7.5])`,
  );
  const [a, b] = dos;
  if (a === undefined || b === undefined) throw new Error('pas deux do à l’écran');
  lh = (a[1] - b[1]) / 12;
  const note = (Number(a[0].slice(1)) + 2) * 12;
  haut = note + (a[1] - 80) / lh;
}
/** La mélodie de la démo, à l'arrêt. */
async function melodie(): Promise<void> {
  await ouvrir();
  await lire(`void (pas.atelier.piste = 3)`);
  await souffler();
  await mesurer();
}

describe('la souris dans le rouleau', () => {
  beforeAll(melodie);
  beforeEach(async () => {
    await lire('void pas.edition.choisir(0)');
    await souffler();
  });

  it('un clic pose une note, et la choisit', async () => {
    await etAnnuler(
      () => g.cliquer(x(6), y(80)),
      async () => {
        expect(await notes()).toContainEqual([6, 80]);
        expect(await choisis()).toEqual([6]);
      },
    );
  });
  it('un double clic dans le vide pose sans effacer ; sur une note, il l’efface', async () => {
    await etAnnuler(
      () => g.cliquer(x(6), y(80), 2),
      async () => expect(await notes()).toContainEqual([6, 80]),
    );
    await new Promise((ok) => setTimeout(ok, 700)); // un autre clic, pas la suite du premier
    await etAnnuler(
      () => g.cliquer(x(16), y(94), 2),
      async () => expect((await notes()).map(([i]) => i)).toEqual([0, 32, 48]),
    );
  });
  it('une note se traîne dans le temps et en hauteur', async () => {
    await etAnnuler(
      () =>
        g.glisser([
          [x(16), y(94)],
          [x(18), y(92)],
          [x(21), y(90)],
        ]),
      async () => {
        expect(await notes()).toContainEqual([21, 90]);
        expect((await notes()).map(([i]) => i)).not.toContain(16);
      },
    );
  });
  it('avec Option, elle se recopie', async () => {
    await etAnnuler(
      () =>
        g.glisser(
          [
            [x(16), y(94)],
            [x(20), y(94)],
          ],
          { option: true },
        ),
      async () => expect((await notes()).map(([i]) => i)).toEqual([0, 16, 20, 32, 48]),
    );
  });
  it('son bout s’étire', async () => {
    // Quinze pas dans cette vue : son bout est à la fin du pas 30.
    const bout = X0 + LP * 31 - 3;
    await etAnnuler(
      () =>
        g.glisser([
          [bout, y(94)],
          [bout - 5 * LP, y(94)],
        ]),
      async () => expect(await unPas(16, 'pas.duree')).toBe(10),
    );
  });
  it('un rectangle en choisit plusieurs, qui se traînent ensemble ; Maj ajoute et retire', async () => {
    await g.glisser([
      [x(15.7), y(96)],
      [x(40), y(80)],
      [x(50), y(89)],
    ]);
    expect(await choisis()).toEqual([16, 32, 48]); // celle du pas 0 finit avant
    await lire('void pas.edition.choisirCeux([16, 32])');
    await etAnnuler(
      () =>
        g.glisser([
          [x(33), y(93)],
          [x(35), y(92)],
        ]),
      async () =>
        expect(await notes()).toEqual([
          [0, 94],
          [18, 93],
          [34, 92],
          [48, 90],
        ]),
    );
    await lire('void pas.edition.choisir(16)');
    await g.cliquer(x(48), y(90), 1, { maj: true });
    expect(await choisis()).toEqual([16, 48]);
    await g.cliquer(x(16), y(94), 1, { maj: true });
    expect(await choisis()).toEqual([48]);
  });
  it('plusieurs choisies : un clic dans le vide les laisse sans rien poser', async () => {
    await lire('void pas.edition.toutChoisir()');
    const avant = await pas();
    await g.cliquer(x(9), y(70));
    expect(await pas()).toBe(avant);
    expect(await choisis()).toHaveLength(1);
  });
  it('la vélocité se peint sur les pas qui jouent', async () => {
    await etAnnuler(
      () =>
        g.glisser([
          [x(14), dansLaVoie(0, 0.5)],
          [x(34), dansLaVoie(0, 0.5)],
        ]),
      async () => {
        expect(await unPas(16, 'pas.velocite')).toBe(64);
        expect(await unPas(32, 'pas.velocite')).toBe(64);
        expect(await unPas(20, 'pas.velocite')).toBeNull();
      },
    );
  });
  it('un verrou se peint d’un trait qui ne saute aucun pas ; Option le relâche', async () => {
    const C = 'filtre1.coupure';
    await etAnnuler(
      () =>
        g.glisser([
          [x(4), dansLaVoie(1, 0)],
          [x(8), dansLaVoie(1, 1)],
        ]),
      async () => {
        const l = await Promise.all([4, 5, 6, 7, 8].map((i) => verrou(i, C)));
        expect(l[0]).toBeCloseTo(20);
        expect(l[2]).toBeCloseTo(632, -1);
        expect(l[4]).toBeCloseTo(20000);
        await g.cliquer(x(6), dansLaVoie(1, 0.5), 1, { option: true });
        expect(await verrou(6, C)).toBeNull();
        await annuler();
        expect(await verrou(6, C)).not.toBeNull();
      },
    );
  });
  it('la molette monte et descend ; un double clic sur le clavier recentre', async () => {
    const premier = (): Promise<string> => lire(`document.querySelector('.do').getAttribute('y')`);
    const avant = await premier();
    await g.rouler(x(20), y(80), 40);
    await souffler();
    expect(await premier()).not.toBe(avant);
    await g.cliquer(226 + 50, 300, 2);
    await souffler();
    expect(await premier()).toBe(avant);
  });
});

describe('le clavier', () => {
  beforeAll(melodie);
  beforeEach(async () => {
    await lire(`(pas.edition.choisir(16), document.querySelector('[role=application]').focus())`);
    await souffler();
  });

  it('les flèches vont d’un pas à l’autre, déplacent avec Option, transposent', async () => {
    await touche('ArrowRight');
    expect(await choisis()).toEqual([17]);
    await touche('ArrowLeft', MAJ);
    expect(await choisis()).toEqual([16, 17]);
    await lire('void pas.edition.choisir(16)');
    await etAnnuler(
      () => touche('ArrowRight', OPTION),
      async () => expect(await notes()).toContainEqual([17, 94]),
    );
    await lire('void pas.edition.choisir(16)');
    await etAnnuler(
      () => touche('ArrowDown'),
      async () => expect(await notes()).toContainEqual([16, 93]),
    );
    await etAnnuler(
      () => touche('ArrowDown', MAJ),
      async () => expect(await notes()).toContainEqual([16, 82]),
    );
  });
  it('Entrée éteint, moins raccourcit, Suppr efface', async () => {
    await etAnnuler(
      () => g.touche('Enter'),
      async () => expect(await unPas(16, 'pas.actif')).toBeNull(),
    );
    await etAnnuler(
      () => touche('-'),
      async () => expect(await unPas(16, 'pas.duree')).toBe(14),
    );
    await etAnnuler(
      () => touche('Backspace'),
      async () => expect((await notes()).map(([i]) => i)).toEqual([0, 32, 48]),
    );
  });
  it('⌘A, ⌘C, ⌘X, ⌘V, ⌘D', async () => {
    await touche('c', COMMANDE);
    await lire('void pas.edition.choisir(20)');
    await etAnnuler(
      () => touche('v', COMMANDE),
      async () => expect(await notes()).toContainEqual([20, 94]),
    );
    await lire('void pas.edition.choisir(16)');
    await etAnnuler(
      () => touche('x', COMMANDE),
      async () => expect((await notes()).map(([i]) => i)).toEqual([0, 32, 48]),
    );
    await lire('void pas.edition.choisir(16)');
    await etAnnuler(
      () => touche('d', COMMANDE),
      async () => expect(await notes()).toContainEqual([17, 94]),
    );
    await touche('a', COMMANDE);
    expect(await choisis()).toEqual([0, 16, 32, 48]);
  });
});

describe('le pas choisi', () => {
  beforeAll(async () => ouvrir());
  beforeEach(async () => {
    await lire('void (pas.edition.choisir(38), (pas.edition.vue.tenue = 0))');
    await souffler();
  });
  const cellule = (id: string): string => `.droite [data-reglage="${id}"] > .plaque`;

  it('ses cellules le règlent ; un glissé fait une annulation', async () => {
    const [cx, cy] = await g.milieu(cellule('pas.velocite'));
    await etAnnuler(
      () =>
        g.glisser([
          [cx, cy],
          [cx - 20, cy],
          [cx - 60, cy],
        ]),
      async () => expect(await unPas<number>(38, 'pas.velocite')).toBeLessThan(100),
    );
  });
  it('sur son écran, la dernière frappe règle la vélocité, la première l’élan', async () => {
    const [vx, vy] = await g.milieu(`[aria-label="${PAS.velocite}"][role=slider][style*=left]`);
    await etAnnuler(
      () =>
        g.glisser([
          [vx, vy],
          [vx, vy + 25],
        ]),
      async () => expect(await unPas(38, 'pas.velocite')).toBe(50),
    );
    const [ex, ey] = await g.milieu(`[aria-label="${PAS.elan}"][role=slider][style*=left]`);
    await etAnnuler(
      () =>
        g.glisser([
          [ex, ey],
          [ex, ey + 20],
        ]),
      async () => expect(await unPas(38, 'pas.elan')).toBe(40),
    );
  });
  it('tourner un réglage verrouillé le verrouille ; Suppr et Option-clic le libèrent', async () => {
    const E = 'tranche.envoi_echo';
    await lire('void pas.edition.choisir(40)');
    await souffler();
    expect(await verrou(40, E)).toBeNull();
    const [cx, cy] = await g.milieu(cellule(E));
    await etAnnuler(
      () =>
        g.glisser([
          [cx, cy],
          [cx + 40, cy],
        ]),
      async () => expect(await verrou(40, E)).toBeCloseTo(20),
    );
    await lire('void pas.edition.choisir(38)');
    await souffler();
    await g.cliquer(cx, cy);
    await etAnnuler(
      () => touche('Backspace'),
      async () => expect(await verrou(38, E)).toBeNull(),
    );
    await etAnnuler(
      () => g.cliquer(cx, cy, 1, { option: true }),
      async () => expect(await verrou(38, E)).toBeNull(),
    );
  });
  it('« Verrouiller » ouvre la liste, module par module ; la voie tenue montre ce qu’on y prend', async () => {
    const choisir = async (nom: string): Promise<void> => {
      await lire(
        `[...document.querySelectorAll('[role=option]')].find((e) => e.textContent.trim() === ${s(nom)}).click()`,
      );
      await souffler();
    };
    const [bx, by] = await g.milieu('.bouton button');
    await etAnnuler(
      async () => {
        await g.cliquer(bx, by);
        await choisir(PAS.sous('Filtre 1'));
        await choisir('Filtre 1, Saturation dans la boucle');
      },
      async () => {
        expect(await verrou(38, 'filtre1.saturation')).toBe(0);
        expect(await lire<string>(`document.querySelectorAll('.voie .nom')[1].textContent`)).toBe('Satur.');
        expect(await lire(`document.querySelector('[role=listbox]')`)).toBeNull();
      },
    );
    await etAnnuler(
      async () => {
        await g.cliquer(bx, by);
        await choisir(PAS.toutLiberer);
      },
      async () => expect(await lire('Object.keys(pas.edition.pas.verrous)')).toEqual([]),
    );
  });
});

describe('le motif et les scènes', () => {
  beforeAll(async () => ouvrir());
  const scene = <T>(quoi: string): Promise<T> => lire<T>(`pas.atelier.projet.morceau.scenes${quoi}`);
  const nombre = (): Promise<number> => lire(`pas.atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' })`);

  it('un pas du motif se choisit', async () => {
    const [cx, cy] = await g.milieu(`.pas button:nth-child(3)`);
    await g.cliquer(cx, cy);
    expect(await choisis()).toEqual([34]);
  });
  it('un réglage du motif s’annule', async () => {
    const [cx, cy] = await g.milieu('.droite [data-reglage="motif.humain"] > .plaque');
    await g.glisser([
      [cx, cy],
      [cx + 40, cy],
    ]);
    const lireHumain = (): Promise<number> => lire(`pas.edition.valeurDuMotif('motif.humain')`);
    expect(await lireHumain()).toBeCloseTo(32);
    await annuler();
    expect(await lireHumain()).toBe(12);
  });
  it('toucher un pad lance sa scène, sans changer le projet', async () => {
    await lire(`void (window.partis = [], pas.atelier.magasin.envoyer = (...m) => (window.partis.push(...m), true))`);
    const avant = await lire('pas.atelier.projet === (window.avant = pas.atelier.projet)');
    expect(avant).toBe(true);
    const [cx, cy] = await g.milieu(`[aria-label="${PAS.lancer(4, 'Pont')}"]`);
    await g.cliquer(cx + 30, cy + 20);
    expect(await lire('window.partis')).toEqual([{ type: 'scene', scene: 3 }]);
    expect(await lire('pas.atelier.projet === window.avant')).toBe(true);
  });
  it('un voyant change ce que joue la scène ; ses mesures se glissent', async () => {
    const [vx, vy] = await g.milieu(`[aria-label="${PAS.joueDansLaScene('Basse', 'Intro')}"]`);
    expect(await scene(`[0].reglages['scene.basse']`)).toBe(0);
    await g.cliquer(vx, vy);
    expect(await scene(`[0].reglages['scene.basse'] ?? 1`)).toBe(1);
    await annuler();
    expect(await scene(`[0].reglages['scene.basse']`)).toBe(0);
    const [mx, my] = await g.milieu(`[aria-label="${PAS.dureeDeLaScene('Intro')}"]`);
    await g.glisser([
      [mx, my],
      [mx + 24, my],
    ]);
    expect(await scene(`[0].reglages['scene.cycle']`)).toBe(12);
    await annuler();
  });
  it('ajouter, renommer, déplacer, supprimer : chacun s’annule', async () => {
    const [px, py] = await g.milieu(`[aria-label="${PAS.ajouterUneScene}"]`);
    expect(await nombre()).toBe(6);
    await g.cliquer(px, py);
    expect(await nombre()).toBe(7);
    expect(await scene('[6].nom')).toBe(PAS.scene(7));
    await annuler();
    expect(await nombre()).toBe(6);

    const parLeMenu = async (texte: string): Promise<void> => {
      await lire(`document.querySelector('[aria-label="${PAS.menuDeLaScene('Intro')}"]').click()`);
      await souffler();
      await lire(
        `[...document.querySelectorAll('[role=option]')].find((e) => e.textContent.trim() === ${s(texte)}).click()`,
      );
      await souffler();
    };
    await parLeMenu(PAS.menu.renommer);
    await g.ecrire('Aube');
    await g.touche('Enter');
    await souffler();
    expect(await scene('[0].nom')).toBe('Aube');
    await annuler();
    expect(await scene('[0].nom')).toBe('Intro');
    await parLeMenu(PAS.menu.reculer);
    expect(await scene('[1].nom')).toBe('Intro');
    await annuler();
    await parLeMenu(PAS.menu.supprimer);
    expect(await nombre()).toBe(5);
    await annuler();
    expect(await scene('[0].nom')).toBe('Intro');
  });
});

it('un pas qui glisse sans temps de glissé se dit lié ; côté DS, les voies disent que rien ne s’y verrouille', async () => {
  await ouvrir();
  const legende = (): Promise<string> =>
    lire(`document.querySelector('.droite [data-reglage="pas.glisse"] .legende').textContent`);
  const muettes = (): Promise<number> => lire(`document.querySelectorAll('.voie.muette').length`);
  expect([await legende(), await muettes()]).toEqual(['Glisse', 0]);
  await lire(`(pas.edition.regler('pas.glisse', 1),
    pas.atelier.regler({ tranche: 2, rang: 0, id: 'piste.cote' }, 0))`);
  await souffler();
  expect([await legende(), await muettes()]).toEqual([PAS.liee, 2]);
  await lire(`void pas.atelier.regler({ tranche: 2, rang: 0, id: 'melange.glisse' }, 80)`);
  await souffler();
  expect(await legende()).toBe('Glisse');
});

describe('ailleurs', () => {
  it('la batterie : ses scènes et son motif, et le chemin de ses frappes', async () => {
    await ouvrir();
    await lire('void (pas.atelier.piste = 4)');
    await souffler();
    await g.photographier(join(DOSSIER, 'batterie.png'));
    expect(await lire(`document.querySelector('[role=application]')`)).toBeNull();
    expect(await lire(`document.querySelectorAll('.pad').length`)).toBe(6);
    await lire(
      `[...document.querySelectorAll('button')].find((e) => e.textContent.trim() === ${s(PAS.allerALaBatterie)}).click()`,
    );
    expect(await lire('pas.atelier.onglet')).toBe('son');
  });
  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `pas-${l}-${h}.png`), l, h);
    const dehors = await lire<string[]>(`[...document.querySelectorAll('.ecran :is(button, [role=slider])')]
      .filter((e) => e.checkVisibility({ opacityProperty: true }) && !e.matches('.lancer'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
  });
});

describe('plus de 500 notes', () => {
  const calcul = async (): Promise<number> => {
    const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
    return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
  };
  it('la lecture et un groupe traîné tiennent largement dans une image', async () => {
    await ouvrir();
    // Des accords de cinq notes à chaque triple croche : 640 notes sur quatre mesures, sans compter les autres.
    await lire(`(() => {
      const { atelier: a } = pas;
      a.piste = 0;
      const regler = (id, valeur, tranche = 0, rang = 0) => a.regler({ tranche, rang, id }, valeur);
      regler('motif.longueur', 64);
      regler('motif.division', 4);
      for (const i of [0, 1, 2]) regler('accord.qualite', 16, 255, i);
      a.faire({ op: 'poser_pas', tranche: 0, rang: 0,
        pas: Array.from({ length: 64 }, () => ({ reglages: { 'pas.actif': 1 }, verrous: { 'filtre1.coupure': 900 } })) });
      pas.edition.toutChoisir();
    })()`);
    await souffler();
    await g.photographier(join(DOSSIER, '640-notes.png'));
    expect(await lire(`pas.edition.partition.joues(0, 384).flatMap((p) => p.notes).length`)).toBe(640);
    // Le temps de calcul du fil de la page, pas celui de l'horloge : une machine chargée n'y change rien.
    await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
    const IMAGES = 120;
    const parImage = async (faire: string): Promise<number> => {
      const avant = await calcul();
      await lire(`(async () => {
        for (let i = 0; i < ${IMAGES}; i++) {
          ${faire}
          await new Promise((ok) => requestAnimationFrame(ok));
        }
      })()`);
      return ((await calcul()) - avant) / IMAGES;
    };
    const lecture = await parImage(`window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
      pas_morceau: i / 4, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);`);
    // Tout le motif avance ou recule d'un pas à chaque image : 64 pas récrits, tout redessiné.
    await lire(`void (window.depuis = { choisis: pas.edition.vue.choisis, ici: 0 })`);
    const glisse = await parImage(`pas.edition.mener(window.depuis, i % 9, 0, 1e6);`);
    console.log(
      `640 notes, calcul par image : lecture ${lecture.toFixed(2)} ms, groupe traîné ${glisse.toFixed(2)} ms`,
    );
    // Une image dure 16,7 ms à 60 par seconde, 8,3 à 120.
    expect(lecture).toBeGreaterThan(0);
    expect(lecture).toBeLessThan(4);
    expect(glisse).toBeLessThan(8);
  });
});
