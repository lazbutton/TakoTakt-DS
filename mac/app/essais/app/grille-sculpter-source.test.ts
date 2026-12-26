// Sculpter (S77) : les pages « La source » et « Les filtres ». Dans la galerie, devant un faux moteur : rien ne sort
// d'une petite fenêtre, sur aucune face ; chaque réglage des deux faces change le projet, s'entend (le projet d'avant
// et celui d'après, rendus par le vrai moteur hors ligne) et s'annule d'un coup ; les listes, les voyants, les points
// des courbes ; la face montrée reste avec le projet. Puis dans l'app entière, avec le vrai moteur. Les zones contre
// les planches : grille-vues.test.ts (les vues « SculpterSource » et « SculpterFiltres »).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SOURCE } from '../../src/interface/textes/sculpter-source';
import { projetNeuf, type Projet } from '../../src/modele';
import { TEXTES_COMPOSANTS } from '../../src/interface/textes/composants';
import { morceau, ouvrirLaGrille } from './grille';
import { MOTEUR } from './lancer';
import { auMorceauDe, enTrames, MELODIE, projetFait, regle, s, SONNE, toutFermer } from './parcours';

const T = SOURCE;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const PAGES = ['SculpterSource', 'SculpterFiltres'] as const;
type Page = (typeof PAGES)[number];
const DOSSIER = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'build',
  'essais-app',
  `grille-sculpter-source-${process.pid}`,
);

let rendus = 0;
/** Le morceau rendu par le moteur, sans carte ni app : la sortie du général, en 32 bits. */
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

/** La mélodie sans les autres pistes, plus vite, pour que le rendu soit court. */
function seul(p: Projet): Projet {
  const vide = projetNeuf('').pistes;
  return projetFait({ ...p, pistes: p.pistes.map((x, i) => (i === MELODIE ? x : (vide[i] ?? x))) }, [
    auMorceauDe('morceau.tempo', 240),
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
  async function ouvrir(page: Page, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(`grille-${page}`, largeur, hauteur)).toBe(false);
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
  const reglages = (id: string, rang = 0): string => `[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`;
  /** Règle la piste de la mélodie par l'atelier, comme le ferait un geste. */
  const poser = async (valeurs: readonly (readonly [IdReglage, number])[]): Promise<void> => {
    for (const [id, v] of valeurs)
      await lire(`window.sculpter.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: ${s(id)} }, ${v}, 0)`);
    await image();
  };
  /** Montre la face voulue des rangées qui en ont deux. */
  const face = async (seconde: boolean): Promise<void> => {
    await lire(
      `document.querySelectorAll('.sculpter .page .suite[aria-pressed="${!seconde}"]').forEach((b) => b.click())`,
    );
    await image();
  };
  const cellules = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('.sculpter .page [data-reglage]')].map((e) => e.dataset.reglage)`);

  // --- Les tailles de fenêtre ---------------------------------------------------------------------------------

  // --- Chaque réglage -------------------------------------------------------------------------------------------

  /** Change chaque cellule montrée, vérifie le projet et l'annulation ; rend ce que chacune a donné. */
  async function changerTout(): Promise<[string, Projet, Projet][]> {
    const depart = await projet();
    const vues = new Set<string>();
    const changes: [string, Projet, Projet][] = [];
    for (const seconde of [false, true]) {
      await face(seconde);
      for (const id of await cellules()) {
        if (vues.has(id)) continue;
        vues.add(id);
        const cible = reglages(id);
        const [role, v, max] = await lire<[string, number, number]>(
          `((e) => [e.getAttribute('role'), Number(e.getAttribute('aria-valuenow')), Number(e.getAttribute('aria-valuemax'))])(${q(cible)})`,
        );
        await lire(`${q(cible)}.focus()`);
        // Une bascule se bascule ; le reste va à un bout de sa course, l'autre s'il y est déjà.
        await g.touche(role === 'switch' ? 'Enter' : v >= max ? 'Home' : 'End');
        await image();
        const apres = await projet();
        expect(apres, id).not.toEqual(depart);
        changes.push([id, depart, apres]);
        await annuler();
        expect(await projet(), `${id}, annulé`).toEqual(depart);
      }
    }
    await face(false);
    return changes;
  }

  /** Ce qu'il faut à un réglage pour s'entendre, en plus de la planche. */
  const ETATS: Record<Page, readonly (readonly (readonly [IdReglage, number])[])[]> = {
    SculpterSource: [
      // De l'unisson partout (empilé par oscillateur : la stéréo de chacun compte), du bruit en bande, le sub, la
      // glisse sur des notes liées.
      [
        ['melange.unisson', 0],
        ['osc2.unisson', 3],
        ['osc3.unisson', 3],
        ['melange.bruit', 40],
        ['melange.bruit_sorte', 2],
        ['melange.sub', 40],
        ['melange.glisse', 120],
        ['melange.jeu', 1],
      ],
      // Une torsion à doser sur les deux premiers (sans dose, en changer la sorte ne s'entend pas) ; la FM.
      [
        ['osc1.torsion', 1],
        ['osc1.quantite', 40],
        ['osc2.torsion', 1],
        ['osc2.quantite', 40],
        ['melange.mode', 2],
        ['melange.fm', 20],
      ],
    ],
    SculpterFiltres: [
      // Les filtres suivent l'enveloppe de loin, et son déclin est court : la boucle a le temps de repartir.
      [
        ['filtre1.env', 40],
        ['filtre2.env', 30],
        ['env_filtre.declin', 40],
        ['env_ampli.delai', 5],
      ],
      // Le premier en formant : sa voyelle.
      [['filtre1.type', 6]],
    ],
  };

  /** Ceux que le rendu hors ligne ne peut pas entendre : la molette du clavier. */
  const SOURDS = ['ampli.molette'];

  it.each(PAGES)(
    '%s : chaque réglage des deux faces change le projet, s’entend, et s’annule d’un coup',
    async (page) => {
      // Un réglage est entendu dès qu'il l'est dans un des états.
      const tous = new Set<string>();
      const entendus = new Set<string>();
      const dits: string[] = [];
      for (const [i, etat] of [[], ...ETATS[page]].entries()) {
        await ouvrir(page);
        await poser(etat);
        const changes = await changerTout();
        const depart = changes[0]?.[1];
        if (depart === undefined) throw new Error('aucune cellule');
        const avant = await rendre(seul(depart));
        expect(energie(avant)).toBeGreaterThan(0.001);
        const ecarts = await parQuatre(changes, async ([id, , p]) => ({
          id,
          db: ecart(avant, await rendre(seul(p))),
        }));
        for (const { id, db } of ecarts) {
          tous.add(id);
          if (db > -40) entendus.add(id);
          dits.push(`état ${i}, ${id} : ${db.toFixed(1)} dB`);
        }
      }
      writeFileSync(join(DOSSIER, `ecarts-${page}.txt`), dits.join('\n'));
      const jamais = [...tous].filter((id) => !entendus.has(id) && !SOURDS.includes(id));
      expect(jamais, dits.join('\n')).toEqual([]);
    },
    // Plusieurs états par page, chaque réglage rendu hors ligne : long sur une machine chargée.
    900_000,
  );

  // --- Les listes, les voyants, les points ------------------------------------------------------------------

  const choisir = async (id: string, nom: string): Promise<void> => {
    await lire(`${q(reglages(id))}.focus()`);
    await g.touche('Enter');
    await image();
    await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)}).click()`);
    await image();
  };
  const actif = async (id: IdReglage): Promise<number> =>
    Number((await projet()).pistes[MELODIE]?.son.reglages[id] ?? reglage(id).defaut);

  it('« Non » dans une liste coupe l’oscillateur ou le filtre, le voyant aussi', async () => {
    await ouvrir('SculpterSource');
    const depart = await projet();
    await choisir('osc2.onde', SCULPTER.rangee.non);
    expect(await actif('osc2.actif')).toBe(0);
    expect(await lire(`${q('[data-reglage="osc2.demi_tons"]')}.title`)).toBe(T.osc.eteint(2));
    await annuler();
    expect(await projet()).toEqual(depart);
    await cliquer(nomme(SCULPTER.rangee.allumer(T.osc.titre(1))));
    expect(await actif('osc1.actif')).toBe(0);
    await annuler();
    expect(await projet()).toEqual(depart);

    await ouvrir('SculpterFiltres');
    const filtres = await projet();
    await choisir('filtre2.type', SCULPTER.rangee.non);
    expect(await actif('filtre2.actif')).toBe(0);
    await choisir('filtre2.type', 'HP');
    expect([await actif('filtre2.actif'), await actif('filtre2.type')]).toEqual([1, 2]);
    await annuler();
    await annuler();
    await cliquer(nomme(SCULPTER.rangee.allumer(T.filtre.titre(1))));
    expect(await actif('filtre1.actif')).toBe(0);
    expect(await lire(`${q('[data-reglage="filtre1.coupure"]')}.title`)).toBe(T.filtre.eteint(1));
    await annuler();
    expect(await projet()).toEqual(filtres);
  });

  it('les points des filtres et des enveloppes s’attrapent, d’une annulation chacun', async () => {
    await ouvrir('SculpterFiltres');
    const depart = await projet();
    const son = async (id: string): Promise<number> => Number((await projet()).pistes[MELODIE]?.son.reglages[id]);
    for (const [ou, dx, dy, id, sens] of [
      [nomme(SCULPTER.dessins.pointCoupure(1)), -40, -20, 'filtre1.coupure', -1],
      [nomme(SCULPTER.dessins.pointVoyelle(2)), 30, 0, 'filtre2.voyelle', 1],
      [nomme(TEXTES_COMPOSANTS.enveloppe.attaque), 25, 0, 'env_ampli.attaque', 1],
    ] as const) {
      const de = await son(id);
      const [x, y] = await g.milieu(`.sculpter .page ${ou}[style*="left"]`);
      await g.glisser([
        [x, y],
        [x + dx / 2, y + dy / 2],
        [x + dx, y + dy],
      ]);
      await image();
      expect(Math.sign((await son(id)) - de), id).toBe(sens);
      await annuler();
      expect(await projet()).toEqual(depart);
    }
  });

  it('le bouton d’une seconde face est à sa rangée ; une rangée qui n’a rien derrière n’en a pas', async () => {
    const boutons = (): Promise<[string, string][]> =>
      lire(`[...document.querySelectorAll('.sculpter .page .rangee')].map((r) =>
        [r.getAttribute('aria-label'), r.querySelector(':scope > .suite')?.innerText ?? ''])`);
    const plus = SCULPTER.rangee.plus;
    await ouvrir('SculpterSource');
    // L'oscillateur 3 est une table : la phase et la table sont derrière.
    const source = await boutons();
    expect(source.map(([nom]) => nom)).toEqual([T.osc.titre(1), T.osc.titre(2), T.osc.titre(3), T.melange.titre]);
    expect(source[3]?.[1]).toBe(plus(6));
    expect(source.filter(([, b]) => b === '').length).toBeGreaterThan(0);
    await ouvrir('SculpterFiltres');
    // Derrière l'enveloppe du volume, l'ampli de la voix et la longueur du son (S202).
    // Le second filtre n'a rien derrière. Les deux enveloppes ont le même nom : leur bouton dit laquelle.
    expect((await boutons()).map(([, b]) => b)).toEqual([plus(1), '', plus(6), plus(1)]);
    for (const quoi of [T.enveloppe.volume, T.enveloppe.filtre])
      expect(await lire(`${q(nomme(SCULPTER.rangee.ouvrir(`${T.enveloppe.titre} ${quoi}`)))} !== null`)).toBe(true);
  });

  it('la face montrée reste avec le projet, et ne s’annule pas', async () => {
    await ouvrir('SculpterSource');
    const ecranDe = (): Promise<Record<string, unknown>> =>
      lire<Record<string, unknown>>(`({ ...window.sculpter.atelier.ecran })`);
    const avant = await projet();
    await cliquer(nomme(SCULPTER.rangee.ouvrir(T.melange.titre)));
    expect((await ecranDe())['sculpter.source.face.melange']).toBe(1);
    expect(await cellules()).toContain('melange.bruit_sorte');
    // La face n'est pas un changement du son.
    expect((await projet()).pistes).toEqual(avant.pistes);
    await cliquer(nomme(SCULPTER.rangee.revenir(T.melange.titre)));
    expect((await ecranDe())['sculpter.source.face.melange']).toBe(0);
    expect(await cellules()).not.toContain('melange.bruit_sorte');
  });
});

describe('dans l’app, avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('les deux pages se regardent en lecture, un réglage s’entend et s’annule', async () => {
    // Le son de la mélodie souffle du bruit par sa quatrième molette (S212) : au repos ici, pour que ses trois
    // oscillateurs soient tout ce qu'on entend d'elle.
    const projet = projetFait(morceau(), [regle(MELODIE, 'macro.valeur', 0, 3)]);
    const fils = projet.pistes[MELODIE]?.son.fils ?? [];
    expect(fils.some((f) => f?.source === 'macro4' && f.cible === 'melange.bruit')).toBe(true);
    const p = await ouvrirLaGrille('grille-sculpter-source-moteur', { expert: true, projet });
    await p.choisir(MELODIE);
    await p.lieu('sculpter');
    const etage = (nom: string): Promise<unknown> => p.app.page(`${q(`.fil ${nomme(nom)}`)}.click()`);
    const page = (nom: string): Promise<void> =>
      p.attendre(`la page ${nom}`, `${q('.sculpter.grand')}?.dataset.page === ${s(nom)}`);
    await p.lire();
    await p.sonne(MELODIE);

    await etage(SCULPTER.fil.etages.source);
    await page('source');
    await p.photo('source-en-lecture');
    // Les trois voyants : mettre les niveaux à zéro ne suffit pas, une macro du morceau remonte celui de l'un.
    for (const n of [1, 2, 3]) await p.toucher(SCULPTER.rangee.allumer(T.osc.titre(n)));
    // La mélodie s'efface sous le seuil ; l'écho et la réverbe de la piste finissent de sonner.
    await p.attendre('la mélodie s’efface', `window.haut(${MELODIE}, 10) < ${SONNE}`);
    for (let i = 0; i < 3; i++) await p.annuler();
    await p.sonne(MELODIE);

    await etage(SCULPTER.fil.etages.filtres);
    await page('filtres');
    await p.attendre('le spectre derrière les filtres', `${q('.page svg[data-mesure=true]')} !== null`);
    await p.photo('filtres-en-lecture');

    await p.arreter();
    await p.sansReproche();
  });
});
