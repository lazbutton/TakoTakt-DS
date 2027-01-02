// La barre du haut (S806), devant le vrai moteur : rien ne se chevauche aux six tailles avec le nom le plus long, la section
// et le temps dits sont ceux du moteur, LOOP, SONG, CLICK et la tonalité font ce qu'ils disent, la frise mène à sa section,
// et la barre coûte moins de 0,5 ms par image. Les photos : mac/build/compose-photos/barre-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, ecrireProjet, pasDe, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const TAILLES: readonly (readonly [number, number])[] = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1300]]; // prettier-ignore
const A = `${ICI}.atelier`;
const B = `${ICI}.bureau`;

/** Huit bras, huit sections aux longs noms, un nom de morceau de 32 lettres, la plus large des tonalités. */
function leMorceau(titre: string): Projet {
  const op: Operation[] = [
    { op: 'ajouter_piste', sorte: 'melodie' },
    { op: 'ajouter_piste', sorte: 'basse' },
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 124 },
    { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 8 },
  ];
  let p = op.reduce((q, o) => appliquer(q, o).projet, projetNeuf(titre));
  const faire = (o: Operation): void => void (p = appliquer(p, o).projet);
  for (const t of p.places) {
    if (t === 4) continue;
    const pas = Array.from({ length: 16 }, (_, k) => pasDe(k % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 48 + k, 'pas.duree': 2 } : {})); // prettier-ignore
    faire({ op: 'poser_pas', tranche: t, rang: 0, pas });
  }
  const noms = ['Intro', 'Breakdown', 'Mammoth 3', 'Drop', 'Verse', 'Bridge', 'Chorus', 'Outro'];
  for (let k = 0; k < 8; k++) {
    faire({ op: 'nommer', cible: { quoi: 'scene', rang: k }, nom: noms[k] ?? '' });
    faire({ op: 'regler', adresse: auMorceau('scene.cycle', k), valeur: k % 2 === 0 ? 4 : 8 });
  }
  return p;
}
const LONG = 'Mammoth warehouse at midnight XX';

/** Le nom à l'écran est celui du fichier : le morceau s'ouvre sous celui-là. */
async function ouvrirSous(b: BureauOuvert, p: Projet, nom: string): Promise<void> {
  const chemin = join(b.dossier, `${nom}.atelier`);
  writeFileSync(chemin, ecrireProjet(p));
  await b.app.demander({ faire: 'dialogues', chemins: [chemin] });
  // « Ouvrir » se demande à la page : la commande du menu va à la fenêtre de devant, et ici aucune ne l'est.
  await b.app.page(`${A}.ouvrir()`);
  await b.attendre('le morceau sous son nom', `${A}.titre === ${JSON.stringify(nom)}`);
  await b.image();
}

const DE_LA_BARRE = /barre|LOOP|SONG|CLICK|la tonalité|le morceau|lecture|tempo|défaire|refaire|charge|\b(COMPO|SOUND|MIX|LIVE|REC)\b/; // prettier-ignore

const releve = async (b: BureauOuvert): Promise<Releve> => {
  await b.app.page(DETECTEUR);
  return b.app.page('window.releverLesMots()');
};
/** Va dans ce lieu, et dit s'il a sa frise. */
const allerVoirLaFrise = (b: BureauOuvert, lieu: 'mix' | 'live'): Promise<unknown> =>
  b.app.page(`(() => {
    ${B}.aller('${lieu}');
    ${ICI}.ecran.image();
    return ${ICI}.ecran.place.frise !== null;
  })()`);
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `barre-${nom}.png`));
};
/** Les zones de la barre, et ce qu'elles ont coûté. */
const couts = (b: BureauOuvert): Promise<{ images: number; cout: number }> =>
  b.app.page(`(() => {
    const e = ${ICI}.ecran;
    const cout = Object.entries(e.releve).filter(([n]) => n.startsWith('barre')).reduce((a, [, [, c]]) => a + c, 0);
    return { images: e.images, cout };
  })()`);

describe('la barre du haut', () => {
  it('ne chevauche rien, aux six tailles, avec le nom le plus long, à l’arrêt et en jouant, la frise comprise', async () => {
    const b = await ouvrirLeBureau('compose-barre-tailles', [1180, 760], { projet: leMorceau(LONG) });
    await ouvrirSous(b, leMorceau(LONG), LONG);
    await b.app.page(`${A}.regler(${JSON.stringify(auMorceau('morceau.tonique'))}, 6)`);
    const dits: string[] = [];
    for (const taille of TAILLES) {
      await b.aLaTaille(taille);
      // COMPOSE mène la lecture, et MIX quand on en vient : LOOP et SONG n'y sont que là. L'ancienne page (SOUND, COMPO) et
      // LIVE ne les ont pas.
      for (const lieu of ['compose', 'mix', 'sound', 'compo', 'live'] as const) {
        const frise = lieu === 'mix' || lieu === 'live';
        if (frise) expect(await allerVoirLaFrise(b, lieu), `frise ${lieu}`).toBe(true);
        else await b.app.page(`${B}.aller('${lieu}')`);
        await b.image();
        const noms = (await b.cibles()).map((c) => c.nom);
        expect(noms.includes('LOOP'), `LOOP dans ${lieu}`).toBe(lieu === 'compose' || lieu === 'mix');
        const r = await releve(b);
        const tout = [...r.mots, ...r.cibles, ...r.cadres];
        // Ailleurs que dans MIX et LIVE, la page est à d'autres fiches : ici, ce qui touche la barre seulement.
        const vus = frise ? tout : tout.filter((m) => DE_LA_BARRE.test(m));
        dits.push(...vus.map((m) => `${taille.join('×')} ${lieu} : ${m}`));
        if (taille[0] === 1180 || taille[0] === 1440 || taille[0] === 2560) await photo(b, `${lieu}-${taille[0]}`);
      }
    }
    // En jouant, LIVE : une autre scène attend, la section avance.
    await b.aLaTaille([1180, 760]);
    await b.app.page(`${A}.basculerLecture()`);
    await b.attendre('ça joue', `${A}.joue`);
    await b.app.page(`${A}.lancerScene(3)`);
    await b.attendre('elle attend', `${A}.demandee === 3`);
    const r = await releve(b);
    dits.push(...[...r.mots, ...r.cibles, ...r.cadres].map((m) => `en jouant : ${m}`));
    await photo(b, 'joue-1180');
    await b.aLaTaille([1440, 900]);
    await photo(b, 'joue-1440');
    await b.aLaTaille([2560, 1440]);
    await photo(b, 'joue-2560');
    expect(dits).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('dit la section et le temps que dit le moteur', async () => {
    const b = await ouvrirLeBureau('compose-barre-temps', [1440, 900], { projet: leMorceau('Acid') });
    await b.app.page(`${B}.aller('mix')`);
    await b.image();
    // Les mots écrits par la barre, avec ce que dit le moteur au même instant : rien ne bouge entre deux instructions.
    const dit = async (): Promise<{ mots: string[]; scene: number; mesure: number; deroule: boolean }> => {
      const r = await b.app.page<{ mots: string[]; scene: number; mesure: number; deroule: boolean } | string>(`(() => {
        try {
          const e = ${ICI}.ecran, M = [], T = e.toile, v = T.crayon, finir = v.finir.bind(v);
          v.finir = () => { for (const m of v.textes) M.push(String(m.s).trim()); return finir(); };
          e.rangees = ''; e.image(); v.finir = finir;
          const d = ${A}.joueLeMorceau ? ${A}.deroule : null, p = ${ICI}.magasin.position;
          const scene = d === null ? (p?.scene ?? 0) : d.scene;
          const cycle = ${A}.valeur({ tranche: 255, rang: scene, id: 'scene.cycle' });
          const mesure = d === null ? ((p?.mesure_scene ?? 0) % cycle) + 1 : Math.min(d.mesure + 1, cycle);
          return { mots: M, scene, mesure, deroule: d !== null };
        } catch (x) { return String(x && x.stack); }
      })()`);
      if (typeof r === 'string') throw new Error(r);
      return r;
    };
    const NOMS = ['INTRO', 'BREAKDOWN', 'MAMMOTH 3', 'DROP', 'VERSE', 'BRIDGE', 'CHORUS', 'OUTRO'];
    const section = (mots: readonly string[]): string => mots.find((m) => / · \d+\/\d+$/.test(m)) ?? '';
    const horloge = (mots: readonly string[]): string => mots.find((m) => /^\d+:\d\d \/ \d+:\d\d$/.test(m)) ?? '';
    // À l'arrêt : le début, et la durée du morceau entier (48 mesures à 124).
    const arret = await dit();
    expect(horloge(arret.mots)).toBe('0:00 / 1:32');
    expect(section(arret.mots).toUpperCase()).toBe('INTRO · 1/4');
    // Le morceau d'un bout à l'autre : la deuxième section, puis ce qu'en dit le moteur.
    await b.app.page(`${A}.lireLeMorceau(1, 0)`);
    await b.attendre('le morceau joue', `${A}.joueLeMorceau && ${A}.deroule?.scene === 1`);
    const joue = await dit();
    expect(joue.deroule).toBe(true);
    const cycle = await b.app.page<number>(`${A}.valeur({ tranche: 255, rang: ${joue.scene}, id: 'scene.cycle' })`);
    expect(section(joue.mots).toUpperCase()).toBe(`${NOMS[joue.scene] ?? ''} · ${joue.mesure}/${cycle}`);
    // La première section fait 4 mesures à 124 : la deuxième commence à 0:07.
    const [, minutes, secondes] = /^(\d+):(\d\d)/.exec(horloge(joue.mots)) ?? [];
    expect(Number(minutes) * 60 + Number(secondes)).toBeGreaterThanOrEqual(7);
    expect(Number(minutes) * 60 + Number(secondes)).toBeLessThan(24);
    await b.app.page(`${A}.basculerLecture()`);
    await b.attendre('elle s’arrête', `!${A}.joue`);
    expect(await b.plaintes()).toEqual([]);
  });

  it('ne montre LOOP et SONG que là où ils agissent', async () => {
    const b = await ouvrirLeBureau('compose-barre-sens', [1440, 900], { projet: leMorceau('Acid') });
    const ou = async (lieu: 'compo' | 'compose' | 'mix' | 'live'): Promise<Map<string, number>> => {
      await b.app.page(`${B}.aller('${lieu}')`);
      await b.image();
      return new Map((await b.cibles()).filter((c) => c.y < 30).map((c) => [c.nom, c.x]));
    };
    const compo = await ou('compo');
    expect([compo.has('LOOP'), compo.has('SONG'), compo.has('CLICK')]).toEqual([false, false, true]);
    const compose = await ou('compose');
    expect([compose.has('LOOP'), compose.has('SONG')]).toEqual([true, true]);
    // Dans MIX, en venant de COMPOSE, ils agissent : SONG laisse le morceau passer à la section suivante.
    const mix = await ou('mix');
    expect([mix.has('LOOP'), mix.has('SONG')]).toEqual([true, true]);
    await b.cliquer('SONG');
    await b.app.page(`${A}.basculerLecture()`);
    await b.attendre('la deuxième section', `${A}.deroule?.scene === 1`);
    await b.app.page(`${A}.basculerLecture()`);
    await b.attendre('elle s’arrête', `!${A}.joue`);
    const live = await ou('live');
    expect([live.has('LOOP'), live.has('SONG'), live.has('CLICK')]).toEqual([false, false, true]);
    // CLICK a pris la place de LOOP ; la tonalité, le nom et les lieux n'ont pas bougé.
    expect(live.get('CLICK')).toBeCloseTo(compose.get('LOOP') ?? 0, 3);
    for (const nom of ['la tonalité', 'le morceau', 'COMPOSE', 'LIVE', 'lecture']) {
      expect(live.has(nom), nom).toBe(true);
      expect(live.get(nom), nom).toBe(compose.get(nom));
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('LOOP, SONG, CLICK et la tonalité font ce qu’ils disent ; la frise mène à sa section', async () => {
    const b = await ouvrirLeBureau('compose-barre-gestes', [1440, 900], { projet: leMorceau('Acid') });
    // LOOP et SONG se montrent là où COMPOSE mène la lecture : on y passe d'abord.
    await b.app.page(`${B}.aller('compose')`);
    await b.app.page(`${B}.aller('mix')`);
    await b.image();
    await b.cliquer('SONG');
    expect(await b.app.page(`${ICI}.lecture.mode`)).toBe('song');
    await b.cliquer('LOOP');
    expect(await b.app.page(`${ICI}.lecture.mode`)).toBe('loop');
    const avant = await b.app.page<boolean>(`${ICI}.metronome.clic`);
    await b.cliquer('CLICK');
    expect(await b.app.page(`${ICI}.metronome.clic`)).toBe(!avant);
    await b.cliquer('CLICK');
    expect(await b.app.page(`${ICI}.metronome.clic`)).toBe(avant);
    // La tonalité s'ouvre sur place, dans COMPOSE.
    await b.cliquer('la tonalité');
    await b.image();
    expect(await b.app.page(`${B}.lieu`)).toBe('compose');
    expect((await b.cibles()).map((c) => c.nom)).toContain('la tonalité ouverte');
    // La frise : en jouant, un clic sur la quatrième section la fait attendre la mesure.
    expect(await allerVoirLaFrise(b, 'mix')).toBe(true);
    await b.image();
    await b.app.page(`${A}.basculerLecture()`);
    await b.attendre('ça joue', `${A}.joue`);
    await b.cliquer('section 4');
    await b.attendre('la quatrième attend', `${A}.demandee === 3`);
    // La barre : moins de 0,5 ms par image, en moyenne, pendant la lecture.
    const de = await couts(b);
    await new Promise((ok) => setTimeout(ok, 4000));
    const jusque = await couts(b);
    const parImage = (jusque.cout - de.cout) / Math.max(jusque.images - de.images, 1);
    console.log(`la barre : ${parImage.toFixed(3)} ms par image sur ${jusque.images - de.images} images`);
    expect(parImage).toBeLessThan(0.5);
    await b.app.page(`${A}.basculerLecture()`);
    expect(await b.plaintes()).toEqual([]);
  });
});
