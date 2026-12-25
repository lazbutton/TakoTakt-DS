// Sculpter, la page du fût (S79). Dans la galerie, devant un faux moteur : rien ne sort de la fenêtre, chaque cellule
// change le projet, s'annule d'un coup et s'entend (le projet d'avant et celui d'après, rendus par le vrai moteur hors
// ligne), les poignées, les huit fûts et leurs modèles, le son de la DS tel quel, les scènes. Puis dans l'app, avec le
// vrai moteur. Les zones contre la planche : grille-vues.test.ts (la vue « SculpterFut »).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { FUTS, NOMS_MODELES, type IdReglage } from '../../src/gen/registre';
import { BATTERIE_TEXTES } from '../../src/interface/textes/batterie';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SCULPTER_FUT } from '../../src/interface/textes/sculpter-fut';
import { projetNeuf, type Projet } from '../../src/modele';
import { ouvrirLaGrille } from './grille';
import { MOTEUR } from './lancer';
import { auMorceauDe, enTrames, projetFait, regle, s, toutFermer } from './parcours';

const T = SCULPTER_FUT;
const BATTERIE = 4;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const VUE = 'grille-SculpterFut';
const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-fut-${process.pid}`);

let rendus = 0;
/** Le projet rendu par le moteur, sans carte ni app : la sortie du général, en 32 bits. */
async function rendre(projet: Projet): Promise<Float32Array> {
  const fichier = join(DOSSIER, `rendu-${++rendus}.wav`);
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32'], {
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let plaintes = '';
  moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
  moteur.stdin.end(enTrames(projet));
  const code = await new Promise<number | null>((ok, non) => {
    moteur.on('error', non);
    moteur.on('close', ok);
  });
  expect([code, plaintes]).toEqual([0, '']);
  const b = readFileSync(fichier);
  rmSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
/** Fait f de chaque élément, quatre à la fois : d'autres sessions se partagent la machine. */
async function parQuatre<A, B>(liste: readonly A[], f: (a: A) => Promise<B>): Promise<B[]> {
  const sortie: B[] = [];
  let suivant = 0;
  const mener = async (): Promise<void> => {
    for (let i = suivant++; i < liste.length; i = suivant++) sortie[i] = await f(liste[i] as A);
  };
  await Promise.all(Array.from({ length: 4 }, mener));
  return sortie;
}
const energie = (son: Float32Array): number => son.reduce((e, x) => e + x * x, 0);
/** Ce qui les sépare, en dB sous le son de départ : 0, tout a changé ; −∞, rien. */
function ecart(a: Float32Array, b: Float32Array): number {
  let e = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
  return 10 * Math.log10(e / Math.max(energie(a), 1e-20));
}

/** Le Kick seul : les autres pistes vides, les autres fûts coupés, une scène, plus vite. */
function leKickSeul(p: Projet): Projet {
  const vide = projetNeuf('').pistes;
  return projetFait({ ...p, pistes: p.pistes.map((x, i) => (i === BATTERIE ? x : (vide[i] ?? x))) }, [
    auMorceauDe('morceau.tempo', 240),
    auMorceauDe('morceau.nb_scenes', 1),
    auMorceauDe('scene.batterie', 1),
    auMorceauDe('scene.fut1', 1),
    // Des frappes faibles : ce que la vélocité pousse s'entend.
    ...Array.from({ length: 64 }, (_, k) => regle(BATTERIE, 'frappe.velocite', 40, k)),
    ...FUTS.slice(1).map((_, i) => regle(BATTERIE, 'fut_jeu.muet', 1, i + 1)),
  ]);
}

describe('dans la galerie, devant un faux moteur', () => {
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
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(VUE, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
    await image();
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const annuler = async (): Promise<void> => {
    await lire(
      `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true, cancelable: true }))`,
    );
    await image();
  };
  const projet = async (): Promise<Projet> =>
    JSON.parse(await lire<string>(`JSON.stringify(window.sculpter.atelier.projet)`)) as Projet;
  const reglage = (id: string, rang = 0): string => `[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`;
  const reglagesDuFut = async (f: number): Promise<Record<string, number>> =>
    ((await projet()).pistes[BATTERIE]?.futs[f]?.reglages ?? {}) as Record<string, number>;
  const valeur = (id: string, rang = 0): Promise<number> =>
    lire(`window.sculpter.atelier.valeur({ tranche: ${BATTERIE}, rang: ${rang}, id: ${s(id)} })`);
  const poser = async (valeurs: Readonly<Record<string, number>>, rang = 0): Promise<void> => {
    for (const [id, v] of Object.entries(valeurs))
      await lire(`window.sculpter.atelier.regler({ tranche: ${BATTERIE}, rang: ${rang}, id: ${s(id)} }, ${v})`);
    await image();
  };
  const enPlus = `.sculpter ${nomme(T.faces.dit)}`;
  const tete = (f: number): string => `.sculpter .page ${nomme(T.modeles(FUTS[f]?.[0] ?? ''))}`;
  const surLeFut = (f: number): Promise<void> => cliquer(`${nomme(SCULPTER.fil.kit)} ${nomme(FUTS[f]?.[0] ?? '')}`);

  // --- Les tailles de fenêtre ---------------------------------------------------------------------------------

  it.each([
    ['devant', 1440, 900],
    ['devant', 1180, 760],
    ['devant', 1280, 800],
    ['devant', 1920, 1100],
    ['en plus', 1440, 900],
    ['en plus', 1180, 760],
    ['tel quel', 1180, 760],
  ])('%s, %i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (face, l, h) => {
    await ouvrir(l, h);
    if (face === 'en plus') await cliquer(enPlus);
    if (face === 'tel quel') await poser({ 'fut.couches': 0 });
    await g.photographier(join(DOSSIER, `${face}-${l}-${h}.png`), l, h);
    const dehors = await lire<
      string[]
    >(`[...document.querySelectorAll('section[data-tiroir="son"] :is(button, [role=slider], [role=switch], [role=radio])')]
      .filter((e) => e.checkVisibility() && e.closest('[data-fil]') === null)
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.width < 8 || r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Une valeur ne se coupe pas, un réglage reste dans sa rangée, l'en-tête de la frappe ne déborde pas.
    const coupes = await lire<
      string[]
    >(`[...document.querySelectorAll('.sculpter .rangee .valeur, .sculpter .rangee .corps')]
      .filter((e) => {
        const rangee = e.closest('.rangee').getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return (e.className.startsWith('valeur') && e.scrollWidth > e.clientWidth + 1) || r.top < rangee.top - 0.5 || r.bottom > rangee.bottom + 0.5;
      })
      .map((e) => e.className + ' ' + e.innerText)`);
    expect(coupes).toEqual([]);
    expect(await lire(`((e) => e.scrollWidth > e.clientWidth + 1)(${q('.frappe .tete')})`)).toBe(false);
    expect(await lire(`((r) => r.height >= 40)(${q('.frappe .dessin')}.getBoundingClientRect())`)).toBe(true);
    expect(
      await lire(`((f) => f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight)(${q('.fenetre')})`),
    ).toBe(false);
  });

  // --- Chaque réglage -------------------------------------------------------------------------------------------

  const DEVANT: readonly IdReglage[] = [
    ...(['accord', 'chute', 'vitesse', 'declin', 'courbe', 'fm', 'phase', 'niveau'] as const).map(
      (c) => `fut_corps.${c}` as const,
    ),
    ...(['hauteur', 'duree', 'coupe_bas', 'durete', 'retard', 'hasard', 'velocite', 'niveau'] as const).map(
      (c) => `fut_claque.${c}` as const,
    ),
    ...(['filtre', 'coupure', 'reso', 'declin', 'attaque', 'eclats', 'stereo', 'niveau'] as const).map(
      (c) => `fut_bruit.${c}` as const,
    ),
    ...(['saturation', 'ecrase', 'graves', 'aigus', 'volume', 'pano', 'echo', 'reverbe'] as const).map(
      (c) => `fut_couleur.${c}` as const,
    ),
  ];
  const DERRIERE: readonly IdReglage[] = [
    'fut_corps.onde',
    'fut_corps.rapport',
    'fut_corps.second',
    'fut_corps.second_declin',
    'fut_claque.sorte',
    'fut_bruit.sorte',
    'fut_bruit.accord',
    'fut_bruit.mele',
    'fut_bruit.ecart',
    'fut_bruit.traine',
    'fut_bruit.hasard',
    'fut_couleur.genre',
    'fut_couleur.velocite',
    'fut.groupe',
    'fut.note',
    'fut_jeu.muet',
    'fut_jeu.solo',
  ];

  it('chacun change le projet, s’entend, et s’annule d’un coup', async () => {
    await ouvrir();
    // Pour que chaque couche s'entende : une claque devant le corps, un second son, un bruit métallique mêlé, en
    // éclats.
    await poser({
      'fut_corps.niveau': 30,
      // Au bout de sa course la phase fait un tour entier : parti d'un quart de tour, elle change.
      'fut_corps.phase': 90,
      'fut_claque.niveau': 100,
      'fut_corps.second': 40,
      'fut_bruit.sorte': 2,
      'fut_bruit.mele': 50,
      'fut_bruit.eclats': 3,
      'fut_bruit.niveau': 40,
    });
    const depart = await projet();
    const changes: [string, Projet][] = [];
    for (const [face, ids] of [
      [0, DEVANT],
      [1, DERRIERE],
    ] as const) {
      if (face === 1) await cliquer(enPlus);
      expect(
        await lire<string[]>(
          `[...document.querySelectorAll('.sculpter .page [data-reglage]')].map((e) => e.dataset.reglage)`,
        ),
      ).toEqual(ids);
      for (const id of ids) {
        const ici = reglage(id);
        const bascule = await lire<boolean>(`${q(ici)}.getAttribute('role') === 'switch'`);
        await lire(`${q(ici)}.focus()`);
        if (bascule) await g.touche('Enter');
        else {
          const auBout = await lire<boolean>(
            `Number(${q(ici)}.getAttribute('aria-valuenow')) >= Number(${q(ici)}.getAttribute('aria-valuemax'))`,
          );
          await g.touche(auBout ? 'Home' : 'End');
        }
        await image();
        const apres = await projet();
        expect(apres, id).not.toEqual(depart);
        changes.push([id, apres]);
        await annuler();
        expect(await projet(), `${id}, annulé`).toEqual(depart);
      }
    }
    const avant = await rendre(leKickSeul(depart));
    expect(energie(avant)).toBeGreaterThan(0.01);
    const ecarts = await parQuatre(changes, async ([id, p]) => ({ id, db: ecart(avant, await rendre(leKickSeul(p))) }));
    const dits = ecarts.map((e) => `${e.id} : ${e.db.toFixed(1)} dB`).join('\n');
    writeFileSync(join(DOSSIER, 'ecarts-reglages.txt'), dits);
    const muettes = ecarts.filter((e) => !(e.db > -40)).map((e) => e.id);
    // Seuls le groupe (rien d'autre du groupe ne sonne ici), la note (celle qu'envoie un clavier) et Isoler (le Kick
    // est déjà seul : son essai est le suivant) n'y changent rien.
    expect(muettes, dits).toEqual(['fut.groupe', 'fut.note', 'fut_jeu.solo']);
  });

  it('« Isoler » n’écoute que ce fût, même coupé ; une annulation', async () => {
    await ouvrir();
    await cliquer(enPlus);
    await surLeFut(2);
    const depart = await projet();
    const seul = (): Promise<boolean[]> =>
      lire(`window.sculpter.atelier.projet.pistes[${BATTERIE}].futs.map((f) => f.reglages['fut_jeu.solo'] === 1)`);
    const isoler = async (): Promise<void> => {
      await lire(`${q(reglage('fut_jeu.solo', 2))}.focus()`);
      await g.touche('Enter');
      await image();
    };
    await isoler();
    expect(await seul()).toEqual(FUTS.map((_, f) => f === 2));
    const isole = await projet();
    await annuler();
    expect(await projet()).toEqual(depart);

    // Coupé, il s'entend quand même, seul : comme si tout le reste de la batterie et du morceau se taisait.
    await poser({ 'fut_jeu.muet': 1 }, 2);
    const coupe = await projet();
    await isoler();
    const [toutSauf, seulement, coupeEtIsole] = await parQuatre([coupe, isole, await projet()], (p) =>
      rendre(projetFait(p, [auMorceauDe('morceau.nb_scenes', 1), auMorceauDe('morceau.tempo', 240)])),
    );
    if (!toutSauf || !seulement || !coupeEtIsole) throw new Error('trois rendus');
    expect(energie(seulement)).toBeGreaterThan(0.001);
    expect(ecart(toutSauf, seulement)).toBeGreaterThan(-10);
    expect(energie(seulement)).toBeLessThan(energie(toutSauf) / 4);
    expect(ecart(seulement, coupeEtIsole)).toBeLessThan(-60);
  });

  it('les voyants allument et coupent une couche, d’une annulation', async () => {
    await ouvrir();
    const depart = await projet();
    for (const [rangee, id] of [
      ['corps', 'fut_corps.actif'],
      ['claque', 'fut_claque.actif'],
      ['bruit', 'fut_bruit.actif'],
      ['couleur', 'fut_couleur.actif'],
    ] as const) {
      await cliquer(`.sculpter .page ${nomme(SCULPTER.rangee.allumer(T.rangees[rangee].nom))}`);
      expect((await reglagesDuFut(0))[id], rangee).toBe(0);
      await annuler();
      expect(await projet(), rangee).toEqual(depart);
    }
  });

  it('les poignées de la frappe règlent la chute et sa vitesse, d’une annulation chacune', async () => {
    await ouvrir();
    const depart = await projet();
    for (const [nom, dx, dy, id, sens] of [
      [T.frappe.chute, 0, 40, 'fut_corps.chute', -1],
      [T.frappe.vitesse, 60, 0, 'fut_corps.vitesse', 1],
    ] as const) {
      const avant = await valeur(id);
      const [x, y] = await g.milieu(`.sculpter .frappe ${nomme(nom)}`);
      await g.glisser([
        [x, y],
        [x + dx / 2, y + dy / 2],
        [x + dx, y + dy],
      ]);
      await image();
      expect(Math.sign((await valeur(id)) - avant), id).toBe(sens);
      await annuler();
      expect(await projet()).toEqual(depart);
    }
  });

  // --- Les fûts et leurs modèles --------------------------------------------------------------------------------

  it('les huit fûts et leurs huit modèles se choisissent ; à l’arrêt, on entend le modèle pris', async () => {
    await ouvrir();
    for (let f = 0; f < FUTS.length; f++) {
      await surLeFut(f);
      expect(await lire(`${q('.sculpter .frappe .tete .gauche span')}.textContent`)).toBe(T.titres[f]);
      const noms = NOMS_MODELES[FUTS[f]?.[0] ?? ''] ?? [];
      expect(noms).toHaveLength(8);
      for (let m = 0; m < noms.length; m++) {
        await cliquer(`${tete(f)} [role=radio]:nth-child(${m + 1})`);
        expect((await reglagesDuFut(f))['fut.modele'] ?? 0, `${f} ${m}`).toBe(m);
        expect(await lire(`${q(tete(f))}.querySelector('[aria-checked=true]').textContent.trim()`)).toBe(noms[m]);
      }
    }
    // À la lecture, rien de plus ne part ; à l'arrêt, la frappe.
    const frappes = (): Promise<number> =>
      lire(`window.sculpter.pont.envoyes.filter((m) => m.type === 'frappe').length`);
    const n = await frappes();
    await cliquer(`${tete(7)} [role=radio]:nth-child(1)`);
    expect(await frappes()).toBe(n);
    await lire(
      `window.sculpter.pont.dire([{ type: 'position', lecture: 0, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }])`,
    );
    await image();
    await cliquer(`${tete(7)} [role=radio]:nth-child(2)`);
    expect(await frappes()).toBe(n + 1);
    // Un choix, une annulation.
    const avant = await projet();
    await cliquer(`${tete(7)} [role=radio]:nth-child(3)`);
    await annuler();
    expect(await projet()).toEqual(avant);
  });

  it('un fil posé sur un autre fût que le Kick montre sa bande, sur ce fût seulement', async () => {
    await ouvrir();
    // Un modèle à couches : un son de la DS tel quel ne montre pas l'accord.
    await lire(`window.sculpter.atelier.regler({ tranche: ${BATTERIE}, rang: 1, id: 'fut.modele' }, 4)`);
    await lire(
      `window.sculpter.atelier.faire({ op: 'poser_fil', tranche: ${BATTERIE}, rang: 0, fil: { source: 'velocite', cible: 'fut_corps.accord@1', reglages: {} } })`,
    );
    await surLeFut(1);
    await image();
    const bandes = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('.sculpter .page [data-reglage]')]
        .filter((e) => e.querySelector('.bande') !== null).map((e) => e.dataset.reglage + '@' + e.dataset.rang)`);
    expect(await bandes()).toContain('fut_corps.accord@1');
    // Elle se règle encore, et s'annule d'un coup.
    const depart = await projet();
    await lire(`${q(reglage('fut_corps.accord', 1))}.focus()`);
    await g.touche('ArrowUp');
    await image();
    expect(await projet()).not.toEqual(depart);
    await annuler();
    expect(await projet()).toEqual(depart);
    await surLeFut(2);
    expect((await bandes()).filter((x) => x.startsWith('fut_corps.accord'))).toEqual([]);
  });

  it('un fût frappé au clavier devient celui qu’on sculpte', async () => {
    await ouvrir();
    await lire(`window.sculpter.atelier.jeu.frapper(${BATTERIE}, 5, 100)`);
    await image();
    expect(await lire(`${q('.sculpter .frappe .tete .gauche span')}.textContent`)).toBe(T.titres[5]);
  });

  // --- La DS tel quel ---------------------------------------------------------------------------------------------

  it('un son de la DS tel quel dit ce qui ne s’applique pas, et y toucher le fait passer, d’un coup', async () => {
    await ouvrir();
    await poser({ 'fut.couches': 0 });
    const depart = await projet();
    const titre = (id: string): Promise<string> => lire(`${q(`[data-reglage="${id}"]`)}.title`);
    expect(await lire(`${q('.sculpter .frappe .note')}.textContent`)).toBe(T.frappe.telQuel);
    // La DS montre ses quatre réglages à la place du corps.
    expect(
      await lire<string[]>(
        `[...document.querySelectorAll('.sculpter .page [data-reglage^="fut.ds_"]')].map((e) => e.dataset.reglage)`,
      ),
    ).toEqual(['fut.ds_accord', 'fut.ds_declin', 'fut.ds_timbre', 'fut.ds_volume']);
    expect(await titre('fut_claque.niveau')).toBe(T.couches);
    expect(await titre('fut_bruit.coupure')).toBe(T.couches);
    expect(await titre('fut_couleur.saturation')).toBe(BATTERIE_TEXTES.muette.telQuel);
    expect(await titre('fut_couleur.pano')).toBe('');

    // Les quatre réglages de la DS s'entendent.
    const son = await rendre(leKickSeul(depart));
    for (const id of ['fut.ds_accord', 'fut.ds_declin', 'fut.ds_timbre', 'fut.ds_volume'] as const) {
      await lire(`${q(reglage(id))}.focus()`);
      await g.touche('End');
      await image();
      expect(ecart(son, await rendre(leKickSeul(await projet()))), id).toBeGreaterThan(-40);
      await annuler();
      expect(await projet()).toEqual(depart);
    }

    // Une couche tournée le fait passer en couches, une cellule grise de la couleur la lui donne : un seul geste.
    for (const [id, plus] of [
      ['fut_bruit.niveau', { 'fut.couches': 1 }],
      ['fut_couleur.saturation', { 'fut.ds_couleur': 1 }],
    ] as const) {
      await lire(`${q(reglage(id))}.focus()`);
      await g.touche('End');
      await image();
      expect(await reglagesDuFut(0)).toMatchObject(plus);
      await annuler();
      expect(await projet(), `${id}, annulé`).toEqual(depart);
    }

    // « Tel quel | Couches ».
    const couches = `.sculpter .page ${nomme(T.sortes.nom)} [role=radio]:nth-child(2)`;
    await cliquer(couches);
    expect((await reglagesDuFut(0))['fut.couches']).toBe(1);
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  // --- Les scènes ---------------------------------------------------------------------------------------------

  it('« En plus » montre les scènes qui jouent le fût, et les change', async () => {
    await ouvrir();
    await cliquer(enPlus);
    const depart = await projet();
    const scenes = `.sculpter ${nomme(T.scenes.titre)} button`;
    expect(await lire(`document.querySelectorAll(${s(scenes)}).length`)).toBe(6);
    const allumee = (): Promise<string> => lire(`${q(`${scenes}:nth-child(2)`)}.getAttribute('aria-pressed')`);
    const avant = await allumee();
    await cliquer(`${scenes}:nth-child(2)`);
    expect(await allumee()).not.toBe(avant);
    expect(await projet()).not.toEqual(depart);
    await annuler();
    expect(await allumee()).toBe(avant);
    expect(await projet()).toEqual(depart);
  });
});

describe('dans l’app, avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('la page s’ouvre sur la batterie, un réglage s’envoie au moteur et s’annule', async () => {
    const p = await ouvrirLaGrille('grille-sculpter-fut-moteur');
    await p.choisir(BATTERIE);
    await p.lieu('sculpter');
    await p.app.page(
      `document.querySelector('[aria-label=${s(SCULPTER.fil.kit)}] [aria-label=${s(FUTS[0]?.[0] ?? '')}]').click()`,
    );
    await p.attendre('la page du fût', `document.querySelector('.sculpter.grand').dataset.page === 'fut'`);
    await p.lire();
    await p.sonne(BATTERIE);
    const avant = await p.regler('fut_corps.niveau');
    await p.regler('fut_corps.niveau', 'Home');
    expect(await p.regler('fut_corps.niveau')).not.toBe(avant);
    await p.annuler();
    expect(await p.regler('fut_corps.niveau')).toBe(avant);
    await p.sonne(BATTERIE);
    await p.photo('le-fut');
    await p.arreter();
    await p.sansReproche();
  });
});
