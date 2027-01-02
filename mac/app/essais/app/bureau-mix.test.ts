// MIX et EXPORT dans la nouvelle fenêtre du Mac (S623), devant le vrai moteur et sous une vraie souris : un morceau mélangé
// dans la fenêtre d'avant s'ouvre au même son, sans rien y écrire ; chaque tranche se règle, se coupe, s'écoute seule, et se
// défait ; le spectre n'est demandé que pendant qu'on le regarde ; EXPORT écrit les fichiers ; des gestes au hasard.
// Les lois : unitaires/bureau-mix.test.ts. Les photos : mac/build/bureau-photos/mix-…
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { IdReglage } from '../../src/gen/registre';
import { fichiersDesPistes } from '../../src/interface/feuilles/exporter/plan';
import { compiler, type Effet, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, SUR_LE_MOT, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { MOTEUR } from './lancer';
import { laDemoReprise, projetFait, regle, s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `mix-${nom}.png`));
/** Le fondu d'un lieu à l'autre fini, et la souris ailleurs. */
const photoPosee = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 250));
  await b.image();
  await photo(b, nom);
};

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const [BASSE, ECHO, REVERBE, TOUT] = [1, 5, 6, 7] as const;
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const aMix = async (b: BureauOuvert): Promise<void> => {
  await b.cliquer('MIX');
  await b.ou('volume 1');
};
const sain = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  // Le bord d'une section, sur la carte de COMPOSE, se tire comme celui d'une fenêtre : il est fin (S820).
  expect(await b.petites(/^bord \d+$/)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
const poser = (tranche: number, emplacement: number, effet: Effet): Operation => ({ op: 'poser_effet', tranche, emplacement, effet }); // prettier-ignore
/** Un mélange de la fenêtre d'avant : des volumes, des envois, des effets partout, un retour coupé, un plafond baissé. */
const melange = (): Projet =>
  projetFait(laDemoReprise(), [
    regle(0, 'tranche.volume', -7.43),
    regle(1, 'tranche.pano', -23),
    regle(2, 'tranche.envoi_echo', 37),
    regle(3, 'tranche.largeur', 140),
    regle(ECHO, 'tranche.volume', -3.1),
    regle(REVERBE, 'tranche.muet', 1),
    regle(TOUT, 'tranche.volume', -1.7),
    regle(TOUT, 'general.plafond', -1.2),
    poser(1, 0, { sorte: 'egaliseur', reglages: { 'egaliseur.coupe_bas': 90 } }),
    poser(1, 1, { sorte: 'pompe', reglages: { 'pompe.quantite': 35 } }),
    poser(TOUT, 0, { sorte: 'compresseur', reglages: { 'compresseur.seuil': -14 } }),
    poser(TOUT, 1, { sorte: 'egaliseur', reglages: { 'egaliseur.bande4_gain': 3 } }),
  ]);
const rendre = (p: Projet, ou: string): Buffer => {
  execFileSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '2'], {
    input: Buffer.concat(compiler(p).map((m) => coder(m))),
  });
  return readFileSync(ou);
};

describe('un morceau mélangé avant', () => {
  it('s’ouvre au même son ; tout regarder n’écrit rien, et n’envoie aucun réglage au moteur', async () => {
    const depart = melange();
    const b = await ouvrirLeBureau('bureau-mix-avant', TAILLES.portable, { projet: depart });
    const [avant, fichier] = [await morceau(b), await b.app.page<string>(`${A}.fichier.chemin`)];
    const surLeDisque = readFileSync(fichier);
    await b.app.page(`void (window.partis = [], ${ICI}.magasin.suivreEnvois((m) => window.partis.push(m.type)))`);
    await aMix(b);
    for (const t of ['tranche 1', 'tranche 2', 'tranche 5', 'tranche ECHO', 'tranche REVERB', 'tranche ALL']) {
      await b.cliquer(t);
      // Choisir une case ne la règle pas.
      const cases = (await noms(b)).filter((n) => n.startsWith('réglage '));
      // Le retour de réverbe d'un morceau de la DS n'a pas d'effet : il ne lui reste que sa tranche.
      expect(cases.length, t).toBeGreaterThanOrEqual(3);
      for (const c of cases) await b.cliquer(c);
    }
    await photo(b, 'avant');
    await sain(b);
    expect(await morceau(b)).toBe(avant);
    expect(await b.app.page(`${A}.aAnnuler === null && !${A}.modifie`)).toBe(true);
    // Ce qu'on demande seulement à regarder ne règle rien : COMPOSE lâche ses effets en partant.
    const regards = ['ecoute', 'ecoute_effets'];
    expect([...new Set(await b.app.page<string[]>('window.partis'))].filter((x) => !regards.includes(x))).toEqual([]);
    // Octet pour octet : le fichier, et le son que le moteur en rend.
    expect(readFileSync(fichier).equals(surLeDisque)).toBe(true);
    const ici = JSON.parse(await b.app.page<string>(`JSON.stringify(${A}.projet)`)) as Projet;
    const dossier = dirname(fichier);
    const [un, deux] = [rendre(depart, join(dossier, 'avant.wav')), rendre(ici, join(dossier, 'apres.wav'))];
    expect(un.length).toBeGreaterThan(500_000);
    expect(deux.equals(un)).toBe(true);
  });
});

describe('les tranches', () => {
  it('chaque ligne se tire et se défait ; le fader suit la souris ; M et S, les retours et ALL compris', async () => {
    const b = await ouvrirLeBureau('bureau-mix-tirer');
    await aMix(b);
    const tout = await morceau(b);
    const un = async (faire: () => Promise<void>, dit: string): Promise<void> => {
      await faire();
      expect(await morceau(b), dit).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await morceau(b), dit).toBe(tout);
    };
    const v = (tranche: number, id: IdReglage): Promise<number> => b.valeur({ tranche, rang: 0, id });
    await un(async () => {
      await b.tirer('PAN 2', 20, 0);
      expect(await v(BASSE, 'tranche.pano')).toBeGreaterThan(20);
      // La toucher l'a choisie, à droite aussi.
      expect(await b.app.page(`[${ICI}.mix.choisie, ${ICI}.bureau.croix]`)).toEqual([BASSE, 'tranche.pano']);
    }, 'PAN 2');
    for (const nom of ['ECHO 1', 'REVERB 3']) await un(() => b.tirer(nom, 25, 0), nom);
    for (const nom of ['volume 2', 'volume ECHO', 'volume REVERB', 'volume ALL'])
      await un(() => b.tirer(nom, 0, 60), nom);
    // Unité pour unité : soixante points de souris, soixante points de fader.
    const place = (): Promise<number> => b.app.page(`${ICI}.enPlace(${A}.valeur({ tranche: ${BASSE}, rang: 0, id: 'tranche.volume' }))`); // prettier-ignore
    const [q, de] = [await b.ou('volume 2'), await place()];
    await b.tirer('volume 2', 0, 60);
    const course = q.h - 10 * (await b.app.page<number>(`${ICI}.ecran.place.s`));
    expect((de - (await place())) * course).toBeGreaterThan(50);
    expect((de - (await place())) * course).toBeLessThan(64);
    await b.cliquer('défaire');
    for (const nom of ['couper 1', 'seul 2', 'couper ECHO', 'seul REVERB', 'couper ALL']) await un(() => b.cliquer(nom), nom); // prettier-ignore
    await sain(b);
  });

  it('à droite : chaque réglage d’un bras, d’un retour, de ce qui sort ; un effet se pose, et un double clic l’ôte', async () => {
    const b = await ouvrirLeBureau('bureau-mix-regler');
    await aMix(b);
    const tout = await morceau(b);
    for (const t of ['tranche 2', 'tranche 5', 'tranche ECHO', 'tranche REVERB', 'tranche ALL']) {
      await b.cliquer(t);
      const cases = (await noms(b)).filter((n) => n.startsWith('réglage '));
      for (const c of cases) {
        await b.tirer(c, 30, 0);
        if ((await morceau(b)) === tout) await b.tirer(c, -30, 0);
        expect(await morceau(b), `${t}, ${c}`).not.toBe(tout);
        await b.cliquer('défaire');
        expect(await morceau(b), `${t}, ${c}`).toBe(tout);
        expect((await noms(b)).includes('défaire'), `${t}, ${c}`).toBe(false);
      }
    }
    // Posé, puis remis : la chaîne d'avant.
    await b.cliquer('tranche ALL');
    await b.tirer('réglage mix.colle', 40, 0);
    expect(await b.app.page(`${A}.projet.general.effets.filter((e) => e !== null).length`)).toBe(1);
    await photo(b, 'colle');
    await b.cliquer('réglage mix.colle', { ...SUR_LE_MOT, fois: 2 });
    expect(await morceau(b)).toBe(tout);
    // Un bras choisi ailleurs ramène à lui.
    await b.app.page(`void ${ICI}.bureau.choisir(3)`);
    expect(await b.app.page(`${ICI}.mix.choisie`)).toBe(3);
    await sain(b);
  });

  it('ses effets en ligne : éteindre, doser ; le spectre, demandé en arrivant, oublié en partant', async () => {
    const b = await ouvrirLeBureau('bureau-mix-effets', TAILLES.portable, { projet: melange() });
    const demandes = `window.partis.filter((m) => m.type === 'ecoute').map((m) => m.spectres)`;
    await b.app.page(`void (window.partis = [], ${ICI}.magasin.suivreEnvois((m) => window.partis.push(m)))`);
    await aMix(b);
    await b.cliquer('tranche 2');
    const tout = await morceau(b);
    await b.cliquer('allumer l’effet 1');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'emplacement.actif' })).toBe(0);
    await b.cliquer('défaire');
    await b.tirer('dose de l’effet 2', -30, 0);
    expect(await b.valeur({ tranche: BASSE, rang: 1, id: 'pompe.melange' })).toBeLessThan(90);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // Son nom mène à sa page, à la place des notes de COMPOSE (S825).
    await b.cliquer('ouvrir l’effet 2');
    expect(await b.app.page(`[${ICI}.bureau.lieu, ${ICI}.compose.etage]`)).toEqual(['compose', 'son']);
    await b.ou('étape fx1');
    await aMix(b);
    await b.cliquer('lecture');
    await b.attendre('ce qui sort', `(${A}.regards.spectre(${TOUT}) ?? []).some((x) => x > -60)`);
    await b.attendre('l’intensité', `${ICI}.magasin.niveaux.intensite_morceau > -60`);
    await photo(b, 'joue');
    // Les notes de COMPOSE : ce qui sort n'est plus regardé.
    await b.app.page(`(${ICI}.bureau.aller('compose'), ${ICI}.son.refermer())`);
    await b.attendre('plus de spectre', `${A}.regards.spectre(${TOUT}) === null`);
    expect((await b.app.page<number[]>(demandes)).at(-1)).toBe(0);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('les effets de l’écho, de la réverbe et de ALL', () => {
  it('le nom d’un effet l’ouvre dans COMPOSE, + en pose un ; Échap ou BACK TO MIX y ramènent, sur la même tranche', async () => {
    const b = await ouvrirLeBureau('bureau-mix-bus', TAILLES.petite, { projet: melange() });
    const tout = await morceau(b);
    const ou = (): Promise<unknown> => b.app.page(`[${ICI}.bureau.lieu, ${ICI}.son.tranche, ${ICI}.son.etape]`);
    const sortes = (t: number): Promise<string[]> =>
      b.app.page(
        `(${t} === 7 ? ${A}.projet.general : ${A}.projet.retours[${t} - 5]).effets.filter((e) => e !== null).map((e) => e.sorte)`,
      );
    for (const [t, nom] of [
      [ECHO, 'ECHO'],
      [REVERBE, 'REVERB'],
      [TOUT, 'ALL'],
    ] as const) {
      // prettier-ignore
      await aMix(b);
      await b.cliquer(`tranche ${nom}`);
      const de = await sortes(t);
      await b.cliquer('ajouter un effet');
      await sain(b);
      await b.cliquer('prendre phaser');
      expect(await sortes(t)).toEqual([...de, 'phaser']);
      expect(await ou()).toEqual(['compose', t, `fx${de.length}`]);
      await photoPosee(b, `bus-${nom}`);
      await sain(b);
      // Chaque réglage se tire et se défait ; ce qui est au bras n'est pas là.
      const pose = await morceau(b);
      for (const c of (await noms(b)).filter((n) => n.startsWith('réglage '))) {
        await b.tirer(c, 30, 0);
        if ((await morceau(b)) === pose) await b.tirer(c, -30, 0);
        expect(await morceau(b), `${nom}, ${c}`).not.toBe(pose);
        await b.cliquer('défaire');
      }
      expect((await noms(b)).filter((n) => /^(bouge |comparer|le ruban)/.test(n))).toEqual([]);
      await b.cliquer('étape bus');
      await photoPosee(b, `bus-${nom}-debut`);
      await sain(b);
      if (t === ECHO) await b.frapper('Escape');
      else await b.cliquer('BACK TO MIX');
      expect(await b.app.page(`[${ICI}.bureau.lieu, ${ICI}.mix.choisie]`)).toEqual(['mix', t]);
      await b.cliquer(`ouvrir l’effet ${de.length + 1}`);
      await b.cliquer('allumer');
      expect(await b.valeur({ tranche: t, rang: de.length, id: 'emplacement.actif' })).toBe(0);
      await b.cliquer('défaire');
      await b.cliquer('ôter');
      expect(await sortes(t)).toEqual(de);
      await b.cliquer('défaire');
      await b.cliquer('défaire');
      expect(await morceau(b)).toBe(tout);
    }
    // Ailleurs puis de retour : le son est au bras.
    await aMix(b);
    await b.app.page(`(${ICI}.bureau.aller('compose'), ${ICI}.son.ouvrir())`);
    await b.image();
    expect((await ou()) as unknown[]).toEqual(['compose', await b.app.page(`${A}.piste`), expect.any(String)]);
    expect((await ou()) as unknown[]).not.toContain('bus');
    expect(await b.plaintes()).toEqual([]);
  });

  it('avant et après ses effets, d’un retour comme de ce qui sort', async () => {
    const b = await ouvrirLeBureau('bureau-mix-bus-spectre', TAILLES.portable, { projet: melange() });
    await aMix(b);
    await b.cliquer('lecture');
    for (const [t, nom] of [
      [ECHO, 'ECHO'],
      [TOUT, 'ALL'],
    ] as const) {
      // prettier-ignore
      await aMix(b);
      await b.cliquer(`tranche ${nom}`);
      await b.cliquer(t === ECHO ? 'ouvrir l’effet 1' : 'ouvrir l’effet 2');
      await b.attendre('le spectre', `(${A}.regards.spectreDesEffets(${t})?.apres ?? []).some((x) => x > -60)`);
      await photoPosee(b, `bus-${nom}-joue`);
    }
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('EXPORT', () => {
  it('la boucle et les pistes, au format choisi, là où l’app le propose ; un second ne passe pas par-dessus', async () => {
    // Une scène, et courte : les pistes se rendent en quelques secondes.
    const court = projetFait(melange(), [regle(255, 'morceau.nb_scenes', 1), regle(255, 'scene.cycle', 1)]);
    const b = await ouvrirLeBureau('bureau-export', TAILLES.portable, {
      projet: court,
    });
    await aMix(b);
    await b.cliquer('tranche ALL');
    await b.cliquer('EXPORT THE SONG');
    await b.attendre('où', `${ICI}.sortie.chemin !== null`);
    await b.image();
    await photo(b, 'export');
    await sain(b);
    const faire = async (quoi: string): Promise<string> => {
      await b.cliquer(quoi);
      await b.attendre('où', `${ICI}.sortie.prete`);
      const ou = await b.app.page<string>(`${ICI}.sortie.chemin`);
      await b.cliquer('exporter');
      await b.attendre('fini', `!${A}.exporte && (${ICI}.sortie.faite || ${A}.annonce?.erreur === true)`, 60_000);
      expect(await b.app.page(`[${A}.annonce?.texte, ${ICI}.sortie.faite]`), quoi).toEqual([expect.any(String), true]);
      return ou;
    };
    await b.cliquer('16 BITS');
    await b.cliquer('44.1 KHZ');
    const un = await faire('sortir boucle');
    const wav = readFileSync(un);
    expect([wav.readUInt32LE(24), wav.readUInt16LE(34)]).toEqual([44_100, 16]);
    expect(await faire('sortir boucle')).not.toBe(un);
    const dossier = await faire('sortir pistes');
    expect(existsSync(dossier)).toBe(true);
    expect(readdirSync(dossier).filter((x) => x.endsWith('.wav')).length).toBe(fichiersDesPistes(court).length);
    await photo(b, 'export-fait');
    await b.frapper('Escape');
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe(null);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  it('cinq mille dans MIX, sans erreur ; et tout défaire rend le morceau de départ', async () => {
    const b = await ouvrirLeBureau('bureau-hasard-mix', TAILLES.portable, { projet: melange() });
    const de = await morceau(b);
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 71);
    for (let i = 0; i < 3; i++) {
      await b.app.page(`void ${ICI}.bureau.aller('mix')`);
      const r = await b.app.page<Bilan>(hasard(graine + i, i < 2 ? 500 : 4000));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect(r.vues.some((x) => x.startsWith('mix'))).toBe(true);
      await b.app.page(`(() => { for (let n = 0; n < 20000 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`);
      if (i < 2) expect((await morceau(b)) === de, `tirage ${i}`).toBe(true);
    }
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const [nom, taille] of Object.entries(TAILLES))
    it(`les photos à ${taille.join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrirLeBureau(`bureau-mix-${nom}`, taille, { finesse: 2, projet: melange() });
      await aMix(b);
      await b.cliquer('tranche 2');
      await b.cliquer('lecture');
      await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 5`);
      await photo(b, nom);
      await sain(b);
      await b.cliquer('tranche ALL');
      await photo(b, `tout-${nom}`);
      await sain(b);
      if (nom !== 'grande') return;
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, mesurer = ${MESURER}(e);
        const tout = mesurer(() => { e.rangees = ''; }), [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture, en moyenne': +((e.cout - c) / (e.images - n)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, 'bureau-mix-vitesse.txt'), `${s(cout)} ms, à 2560 × 1440, deux pixels par point, en lecture\n`); // prettier-ignore
      expect(cout['tout']).toBeLessThan(16);
    });
});
