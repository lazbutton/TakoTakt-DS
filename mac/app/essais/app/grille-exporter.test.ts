// Exporter (S70) : la feuille devant un faux moteur, dans la galerie ; puis, avec le vrai moteur, ce qu'elle écrit,
// comparé au rendu de ce moteur sans l'app, octet pour octet, et à ce qu'elle annonce. Ses zones contre la planche :
// grille-vues.test.ts (-t Exporter). Sa logique sans écran : essais/unitaires/grille-exporter.test.ts.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { fichiersDesPistes, dureeDite } from '../../src/interface/feuilles/exporter/plan';
import { CADRE } from '../../src/interface/textes/cadre';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { appliquer, auMorceau, type Adresse, type Projet } from '../../src/modele';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { MOTEUR } from './lancer';
import { enTrames, s, toutFermer } from './parcours';

const lancer = promisify(execFile);
const FEUILLE = '[role=dialog]';
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;

/** Le rendu du moteur sans l'app, des mêmes trames que celles qu'elle lui envoie. */
async function rendre(p: Projet, ou: string, ...options: string[]): Promise<void> {
  const fils = lancer(MOTEUR, ['--rendre', '-', ou, '--messages', ...options], { maxBuffer: 1 << 24 });
  fils.child.stdin?.end(enTrames(p));
  await fils;
}

/** Un WAV que le moteur écrit : son codage (1 entier, 3 flottant), ses bits, sa fréquence, ses trames, son son. */
function wav(chemin: string): {
  codage: number;
  bits: number;
  hz: number;
  trames: number;
  secondes: number;
  son: Buffer;
} {
  const o = readFileSync(chemin);
  expect(o.toString('ascii', 0, 4)).toBe('RIFF');
  let i = 12;
  let lu = { codage: 0, bits: 0, hz: 0, canaux: 0 };
  while (i + 8 <= o.length) {
    const nom = o.toString('ascii', i, i + 4);
    const taille = o.readUInt32LE(i + 4);
    if (nom === 'fmt ')
      lu = {
        codage: o.readUInt16LE(i + 8),
        canaux: o.readUInt16LE(i + 10),
        hz: o.readUInt32LE(i + 12),
        bits: o.readUInt16LE(i + 22),
      };
    if (nom === 'data') {
      const trames = taille / (lu.canaux * (lu.bits / 8));
      const son = o.subarray(i + 8, i + 8 + taille);
      return { codage: lu.codage, bits: lu.bits, hz: lu.hz, trames, secondes: trames / lu.hz, son };
    }
    i += 8 + taille + (taille % 2);
  }
  throw new Error(`${chemin} : pas de son`);
}

/** La crête d'un son en 24 bits, en dBFS. */
function crete(son: Buffer): number {
  let max = 0;
  for (let i = 0; i + 3 <= son.length; i += 3) max = Math.max(max, Math.abs(son.readIntLE(i, 3)));
  return 20 * Math.log10(max / 8_388_608);
}

const regle = (p: Projet, adresse: Adresse, valeur: number): Projet =>
  appliquer(p, { op: 'regler', adresse, valeur }).projet;

/** Le morceau des maquettes réduit à deux scènes de quatre mesures : de quoi rendre les pistes sans attendre. */
function court(): Projet {
  let p = regle(morceau(), auMorceau('morceau.nb_scenes'), 2);
  p = regle(p, auMorceau('scene.cycle', 0), 4);
  return regle(p, auMorceau('scene.cycle', 1), 4);
}

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-exporter-${process.pid}`);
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

  const lire = <R>(code: string): Promise<R> => g.executer<R>(code);
  async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir('grille-Exporter', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const choisi = (): Promise<string> => lire(`${q('[data-choix][aria-checked=true]')}.dataset.choix`);
  const chemin = (): Promise<string> => lire(`${q('[data-chemin]')}.innerText`);
  const enfonces = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${FEUILLE} [role=radiogroup] [role=radio][aria-checked=true]:not([data-choix])')]
      .map((e) => e.innerText.trim())`);
  /** Le bouton de la feuille qui dit ceci. */
  const bouton = (dit: string): string =>
    `[...document.querySelectorAll('${FEUILLE} button')].find((b) => b.innerText.trim() === ${s(dit)})`;

  it.each([
    [1180, 760],
    [1440, 760],
    [1280, 800],
    [1920, 1100],
  ])('dans une fenêtre de %i × %i, toute la feuille tient, sans rien qui déborde', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `exporter-${l}-${h}.png`), l, h);
    const mesures = await lire<{ dehors: string[]; defile: boolean }>(`(() => {
      const f = document.querySelector('${FEUILLE}');
      const r = f.getBoundingClientRect();
      return {
        dehors: [...f.querySelectorAll('button, [role=radio]')].filter((e) => {
          const b = e.getBoundingClientRect();
          return b.left < r.left || b.right > r.right || b.top < 52 || b.bottom > innerHeight;
        }).map((e) => e.getAttribute('aria-label') ?? e.innerText),
        defile: f.scrollHeight > f.clientHeight + 1 || f.scrollWidth > f.clientWidth + 1,
      };
    })()`);
    expect(mesures).toEqual({ dehors: [], defile: false });
  });

  it('dit les trois choix, leur durée d’avance, et où', async () => {
    await ouvrir();
    const texte = await lire<string>(`${q(FEUILLE)}.innerText`);
    for (const attendu of [
      EXPORTER.choix.morceau.dit(6),
      '2 min 19',
      EXPORTER.choix.boucle.dit,
      dureeDite(morceau(), 'boucle'),
      EXPORTER.choix.pistes.dit(7),
      '7 × 2 min 19',
    ]) {
      expect(texte).toContain(attendu);
    }
    expect(await choisi()).toBe('morceau');
    expect(await chemin()).toBe('Music › TakoTakt › Démo.wav');
    expect(await enfonces()).toEqual(['WAV 24 bits', '48 kHz']);
  });

  it('les flèches vont d’un choix à l’autre, le dossier suit ce qu’on choisit', async () => {
    await ouvrir();
    await lire(`${q('[data-choix=morceau]')}.focus()`);
    await g.touche('ArrowDown');
    expect(await choisi()).toBe('boucle');
    expect(await chemin()).toBe(`Music › TakoTakt › ${EXPORTER.nomDeLaBoucle('Démo')}.wav`);
    await g.touche('ArrowDown');
    expect(await choisi()).toBe('pistes');
    expect(await chemin()).toBe('Music › TakoTakt › Démo');
    await g.touche('ArrowUp');
    await g.touche('ArrowUp');
    expect(await choisi()).toBe('morceau');
  });

  it('le format et la fréquence restent d’une fois sur l’autre', async () => {
    /** Une page neuve : rien n'en reste que ce qui est gardé. */
    const rouvrir = async (): Promise<void> => {
      await g.ouvrir('planche');
      await ouvrir();
    };
    await ouvrir();
    await lire(`${bouton('WAV 16 bits')}.click()`);
    await lire(`${bouton('44.1 kHz')}.click()`);
    expect(await enfonces()).toEqual(['WAV 16 bits', '44.1 kHz']);
    await rouvrir();
    expect(await enfonces()).toEqual(['WAV 16 bits', '44.1 kHz']);

    // Le 32 bits vient avec les pistes ; choisi, il reste montré partout.
    expect(await lire(`${bouton('WAV 32 bits')} === undefined`)).toBe(true);
    await cliquer('[data-choix=pistes]');
    await lire(`${bouton('WAV 32 bits')}.click()`);
    await cliquer('[data-choix=morceau]');
    expect(await enfonces()).toEqual(['WAV 32 bits', '44.1 kHz']);
    await rouvrir();
    expect(await enfonces()).toEqual(['WAV 32 bits', '44.1 kHz']);
    await lire(`${bouton('WAV 24 bits')}.click()`);
    await lire(`new Promise((ok) => requestAnimationFrame(ok))`);
    expect(await lire(`${bouton('WAV 32 bits')} === undefined`)).toBe(true);
    await lire(`${bouton('48 kHz')}.click()`);
  });

  it('Annuler, la croix et Échap la ferment', async () => {
    for (const fermer of [
      () => cliquer(`${FEUILLE} [aria-label=${s(EXPORTER.fermer)}]`),
      () => lire(`${bouton(EXPORTER.annuler)}.click()`),
      () => g.touche('Escape'),
    ]) {
      await ouvrir();
      await fermer();
      expect(await lire<boolean>(`${q(FEUILLE)} === null`)).toBe(true);
    }
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Exporter de la barre, ce qui est au morceau entier. */
  async function ouvrirLaFeuille(g: Grille): Promise<void> {
    await g.toucher(CADRE.barre.exporter);
    await g.attendre('la feuille', `${q(FEUILLE)} !== null`);
    await g.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
  }
  const dans = (g: Grille, texte: string): Promise<unknown> =>
    g.app.page(
      `[...document.querySelectorAll('${FEUILLE} button')].find((b) => b.innerText.trim() === ${s(texte)}).click()`,
    );
  const choisir = async (g: Grille, choix: string): Promise<void> => {
    await g.app.page(`${q(`[data-choix=${choix}]`)}.click()`);
  };
  const lancerExport = (g: Grille): Promise<unknown> => dans(g, EXPORTER.exporter);
  /** La feuille s'est fermée et l'annonce le dit : des minutes, sur une machine chargée. */
  const fini = (g: Grille, annonce: string): Promise<unknown> =>
    g.attendre(
      `« ${annonce} »`,
      `document.body.innerText.includes(${s(annonce)}) && ${q(FEUILLE)} === null`,
      1_200_000,
    );
  const dit = (g: Grille): Promise<string> => g.app.page(`${q(FEUILLE)}.innerText`);
  const dossierDesExports = (g: Grille): string => join(g.app.dossier, 'donnees', 'TakoTakt');

  it('le morceau entier dure ce que dit la feuille et vaut le rendu du moteur ; fermer ne l’arrête pas', async () => {
    const g = await ouvrirLaGrille('exporter-morceau');
    await ouvrirLaFeuille(g);
    const texte = await dit(g);
    expect(texte).toContain('2 min 19');
    expect(texte).toContain('7 × 2 min 19');

    await lancerExport(g);
    // Un seul à la fois : la feuille le dit, et ferme sans l'arrêter.
    await g.attendre(
      'l’export avance',
      `[...document.querySelectorAll('${FEUILLE} button')].some((b) => /%/.test(b.innerText) && b.disabled)`,
    );
    expect(await dit(g)).toContain(EXPORTER.fermer);
    await dans(g, EXPORTER.fermer);
    expect(await g.ou()).toMatchObject({ feuille: null });
    const fichier = join(dossierDesExports(g), 'Départ.wav');
    await g.attendre(
      'l’export annoncé',
      `document.body.innerText.includes(${s(CADRE.annonces.exporte('Départ.wav'))})`,
      1_200_000,
    );

    const lu = wav(fichier);
    expect([lu.codage, lu.bits, lu.hz]).toEqual([1, 24, 48_000]);
    // La feuille dit le morceau : 72 mesures à 124, 139,35 s (« 2 min 19 »). Le fichier le joue en entier, puis
    // laisse s'éteindre les échos et les réverbes (4,2 s ici), jusqu'au silence.
    const morceauSeul = Math.ceil((72 * 4 * 60 * 48_000) / 124 - 1e-6);
    expect(lu.trames).toBeGreaterThanOrEqual(morceauSeul);
    expect(lu.trames).toBeLessThan(morceauSeul + 6 * 48_000);
    expect(crete(lu.son.subarray(-4800 * 6))).toBeLessThan(-90);
    const reference = join(g.dossier, 'reference.wav');
    await rendre(morceau(), reference, '--deroule', '--format', '24', '--frequence', '48000');
    expect(readFileSync(fichier).equals(readFileSync(reference))).toBe(true);
    await g.sansReproche();
  }, 2_400_000);

  it('les pistes, une par fichier, dans le dossier choisi ; en 32 bits à 44.1 kHz ; les fichiers annoncés', async () => {
    const p = court();
    const g = await ouvrirLaGrille('exporter-pistes', { projet: p });
    await ouvrirLaFeuille(g);
    await choisir(g, 'pistes');
    await dans(g, 'WAV 32 bits');
    await dans(g, '44.1 kHz');
    expect(await dit(g)).toContain(EXPORTER.choix.morceau.dit(2));
    const annonces = fichiersDesPistes(p);
    expect(await dit(g)).toContain(`${annonces.length} × 15.4`);

    const dossier = join(g.dossier, 'pistes');
    mkdirSync(dossier);
    await g.app.demander({ faire: 'dialogues', chemins: [dossier] });
    await dans(g, EXPORTER.changer);
    await g.attendre('le dossier choisi', `${q('[data-chemin]')}.title === ${s(dossier)}`);
    await lancerExport(g);
    await fini(g, CADRE.annonces.pistesExportees('pistes'));

    const ecrits = readdirSync(dossier).sort();
    expect(ecrits).toEqual(annonces.map((f) => `${f}.wav`).sort());
    const reference = join(g.dossier, 'reference');
    await rendre(p, reference, '--deroule', '--pistes', '--format', '32', '--frequence', '44100');
    for (const f of ecrits) {
      const lu = wav(join(dossier, f));
      expect([lu.codage, lu.bits, lu.hz]).toEqual([3, 32, 44_100]);
      expect(readFileSync(join(dossier, f)).equals(readFileSync(join(reference, f)))).toBe(true);
    }
    await g.sansReproche();
  }, 2_400_000);

  it('les fichiers annoncés sont ceux que le moteur écrit, un fût ou un retour écouté seul', async () => {
    const solo = (p: Projet, t: number, rang = 0, id: 'tranche.solo' | 'fut_jeu.solo' = 'tranche.solo'): Projet =>
      appliquer(p, { op: 'regler', adresse: { tranche: t, rang, id }, valeur: 1 }).projet;
    const cas: [string, Projet][] = [
      ['fut', solo(court(), 4, 0, 'fut_jeu.solo')],
      ['batterie', solo(court(), 4)],
      ['retour', solo(court(), 6)],
      ['retour-et-piste', solo(solo(court(), 6), 0)],
    ];
    const ici = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `exporter-annonces-${process.pid}`);
    rmSync(ici, { recursive: true, force: true });
    mkdirSync(ici, { recursive: true });
    for (const [nom, p] of cas) {
      const dossier = join(ici, nom);
      await rendre(p, dossier, '--deroule', '--pistes', '--format', '24', '--frequence', '44100');
      expect([nom, readdirSync(dossier).sort()]).toEqual([
        nom,
        fichiersDesPistes(p)
          .map((f) => `${f}.wav`)
          .sort(),
      ]);
    }
  }, 600_000);

  it('la boucle : quatre mesures, sous un nom libre, sans jamais écraser ; un chemin que l’app n’a pas donné est refusé', async () => {
    const g = await ouvrirLaGrille('exporter-boucle', { projet: court() });
    const exporter = async (nom: string, format = 'WAV 24 bits'): Promise<void> => {
      await ouvrirLaFeuille(g);
      await choisir(g, 'boucle');
      await dans(g, '48 kHz');
      await dans(g, format);
      await g.attendre('où', `${q('[data-chemin]')}.title.endsWith(${s(nom)})`);
      await lancerExport(g);
      await fini(g, CADRE.annonces.exporte(nom));
    };
    await exporter(`${EXPORTER.nomDeLaBoucle('Départ')}.wav`);
    const premier = join(dossierDesExports(g), `${EXPORTER.nomDeLaBoucle('Départ')}.wav`);
    const lu = wav(premier);
    // Quatre mesures à 124 : 7,74 s, et ce qui s'éteint ensuite.
    expect(lu.secondes).toBeGreaterThanOrEqual((4 * 240) / 124 - 1e-3);
    const reference = join(g.dossier, 'boucle.wav');
    await rendre(court(), reference, '--mesures', '4', '--format', '24', '--frequence', '48000');
    expect(readFileSync(premier).equals(readFileSync(reference))).toBe(true);

    const avant = readFileSync(premier);
    await g.app.page(`window.recus.splice(0)`);
    await exporter(`${EXPORTER.nomDeLaBoucle('Départ')} 2.wav`);
    expect(readFileSync(premier).equals(avant)).toBe(true);
    expect(existsSync(join(dossierDesExports(g), `${EXPORTER.nomDeLaBoucle('Départ')} 2.wav`))).toBe(true);

    // En 16 bits, le fichier l'est vraiment, et vaut le rendu du moteur.
    await g.app.page(`window.recus.splice(0)`);
    await exporter(`${EXPORTER.nomDeLaBoucle('Départ')} 3.wav`, 'WAV 16 bits');
    const seize = join(dossierDesExports(g), `${EXPORTER.nomDeLaBoucle('Départ')} 3.wav`);
    const lu16 = wav(seize);
    expect([lu16.codage, lu16.bits, lu16.hz, lu16.trames]).toEqual([1, 16, 48_000, lu.trames]);
    const reference16 = join(g.dossier, 'boucle-16.wav');
    await rendre(court(), reference16, '--mesures', '4', '--format', '16', '--frequence', '48000');
    expect(readFileSync(seize).equals(readFileSync(reference16))).toBe(true);

    // La page n'est pas à croire : un chemin que l'app n'a pas donné, ou un format qu'elle ne connaît pas.
    const refuse = (demande: object): Promise<{ ok: boolean; raison?: string }> =>
      g.app.page(`window.atelier.fichiers.exporter(${s(demande)})`);
    const bon = { nom: 'x', quoi: 0, format: 0, frequence: 48_000, mesures: 0 };
    const ailleurs = join(g.dossier, 'ailleurs.wav');
    expect(await refuse({ ...bon, chemin: ailleurs })).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await refuse({ ...bon, format: 3 })).toMatchObject({ ok: false, raison: 'refuse' });
    expect(existsSync(ailleurs)).toBe(false);
    await g.sansReproche();
  }, 2_400_000);
});
