// Sculpter (S76) : le lieu et sa page L'essentiel. Dans la galerie, devant un faux moteur : chaque réglage change le
// projet, s'annule d'un coup, et ce qu'il change s'entend (le projet d'avant et celui d'après, rendus par le vrai
// moteur hors ligne) ; le fil montre ce que le moteur mesure ; une source glissée sur un réglage les lie ; rien ne
// sort d'une petite fenêtre. Puis dans l'app entière, avec le vrai moteur. Les zones contre la planche :
// grille-vues.test.ts (la vue « Sculpter »).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { projetNeuf, type Projet } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { TEXTES_COMPOSANTS } from '../../src/interface/textes/composants';
import { ouvrirLaGrille } from './grille';
import { MOTEUR } from './lancer';
import { auMorceauDe, BATTERIE, enTrames, laDemo, MELODIE, projetFait, s, toutFermer } from './parcours';

const T = SCULPTER;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const VUE = 'grille-Sculpter';
const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-sculpter-${process.pid}`);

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
  const glisser = async (de: string, vers: string): Promise<void> => {
    const [a, b] = [await g.milieu(de), await g.milieu(vers)];
    await g.glisser([a, [a[0] + 8, a[1] - 8], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]);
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
  const envoyes = (): Promise<MessageDeLInterface[]> => lire(`window.sculpter.pont.envoyes`);
  const page = (): Promise<string | undefined> => lire(`${q('.sculpter.grand')}?.dataset.page`);
  const fils = async (): Promise<string[]> =>
    ((await projet()).pistes[MELODIE]?.son.fils ?? []).flatMap((f) => (f === null ? [] : [`${f.source} ${f.cible}`]));
  const reglages = (id: string, rang = 0): string => `[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`;
  // Les pistes se choisissent dans la bande, qui reste sous le tiroir.
  const choisirPiste = (nom: string): Promise<void> =>
    cliquer(`section [data-tranche="${nom === 'Batterie' ? 4 : 3}"] .choisir`);

  // --- Les tailles de fenêtre ---------------------------------------------------------------------------------

  it.each([
    ['Mélodie', 1440, 900],
    ['Mélodie', 1180, 760],
    ['Mélodie', 1280, 800],
    ['Mélodie', 1920, 1100],
    ['Batterie', 1440, 900],
    ['Batterie', 1180, 760],
  ])('%s, %i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (piste, l, h) => {
    await ouvrir(l, h);
    if (piste !== 'Mélodie') await choisirPiste(piste);
    await g.photographier(join(DOSSIER, `${piste}-${l}-${h}.png`), l, h);
    const dehors = await lire<
      string[]
    >(`[...document.querySelectorAll('section[data-tiroir="son"] :is(button, [role=slider], [role=switch], [role=radio])')]
      .filter((e) => e.checkVisibility())
      // La liste des fils défile : seul « Lier » y est toujours là. Les points d'une courbe se touchent quand elle est courte.
      .filter((e) => e.closest('[data-fil]') === null && !e.closest('svg, [aria-label=${s(T.dessins.enveloppe)}], [aria-label=${s(T.dessins.filtre)}]'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        // Une page trop haute pour la place défile : ce qu'elle a seulement fait défiler n'est pas hors d'atteinte.
        const page = e.closest('.page')?.getBoundingClientRect();
        if (page && (r.top < page.top - 0.5 || r.bottom > page.bottom + 0.5)) return false;
        if (r.width < 8 || r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Un réglage reste dans sa rangée, et une valeur ne se coupe pas.
    const coupes = await lire<
      string[]
    >(`[...document.querySelectorAll('.sculpter .page .valeur, .sculpter .page .corps')]
      .filter((e) => {
        const rangee = e.closest('.rangee')?.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return (e.className.startsWith('valeur') && e.scrollWidth > e.clientWidth + 1) || (rangee && (r.top < rangee.top - 0.5 || r.bottom > rangee.bottom + 0.5));
      })
      .map((e) => e.className + ' ' + e.innerText)`);
    expect(coupes).toEqual([]);
    expect(
      await lire(`((f) => f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight)(${q('.fenetre')})`),
    ).toBe(false);
  });

  // --- Chaque réglage -------------------------------------------------------------------------------------------

  /** Les trente-deux places de la page, et la touche qui les mène loin de ce qu'elles valent. */
  const PAGE: readonly (readonly [IdReglage, number, 'Home' | 'End' | 'PageUp'])[] = [
    // La coupure est déjà poussée en haut : la Brillance s'entend en descendant.
    ...Array.from({ length: 8 }, (_, rang) => ['macro.valeur', rang, rang === 0 ? 'Home' : 'End'] as const),
    ['osc1.onde', 0, 'Home'],
    ['osc2.onde', 0, 'Home'],
    ['osc2.demi_tons', 0, 'Home'],
    ['osc1.ecart', 0, 'End'],
    ['melange.osc2', 0, 'End'],
    ['melange.osc3', 0, 'End'],
    ['melange.bruit', 0, 'End'],
    ['melange.glisse', 0, 'PageUp'],
    ['filtre1.type', 0, 'End'],
    ['filtre1.coupure', 0, 'Home'],
    ['filtre1.reso', 0, 'End'],
    ['filtre1.env', 0, 'End'],
    ['filtre1.suivi', 0, 'Home'],
    ['filtre1.saturation', 0, 'End'],
    ['filtre2.type', 0, 'Home'],
    ['filtre2.melange', 0, 'End'],
    ['env_ampli.attaque', 0, 'End'],
    ['env_ampli.declin', 0, 'Home'],
    ['env_ampli.maintien', 0, 'Home'],
    ['env_ampli.relache', 0, 'End'],
    ['tranche.volume', 0, 'Home'],
    ['tranche.pano', 0, 'End'],
    ['tranche.envoi_echo', 0, 'End'],
    ['tranche.envoi_reverbe', 0, 'End'],
  ];

  it('chacun change le projet, s’entend, et s’annule d’un coup', async () => {
    await ouvrir();
    expect(await lire(`document.querySelectorAll('.sculpter .page [data-reglage]').length`)).toBe(PAGE.length);
    const depart = await projet();
    const changes: [string, Projet][] = [];
    for (const [id, rang, touche] of PAGE) {
      const quoi = `${id} ${rang}`;
      await lire(`${q(reglages(id, rang))}.focus()`);
      await g.touche(touche);
      await image();
      const apres = await projet();
      expect(apres, quoi).not.toEqual(depart);
      changes.push([quoi, apres]);
      await annuler();
      expect(await projet(), `${quoi}, annulé`).toEqual(depart);
    }
    // Ce qu'on en entend : la mélodie sans les autres pistes, plus vite, pour que ce soit plus court.
    const vide = projetNeuf('').pistes;
    const seul = (p: Projet): Projet =>
      projetFait({ ...p, pistes: p.pistes.map((x, i) => (i === MELODIE ? x : (vide[i] ?? x))) }, [
        auMorceauDe('morceau.tempo', 240),
      ]);
    const avant = await rendre(seul(depart));
    expect(energie(avant)).toBeGreaterThan(0.01);
    const ecarts = await parQuatre(changes, async ([quoi, p]) => ({ quoi, db: ecart(avant, await rendre(seul(p))) }));
    const muettes = ecarts.filter((e) => !(e.db > -40)).map((e) => e.quoi);
    const dits = ecarts.map((e) => `${e.quoi} : ${e.db.toFixed(1)} dB`).join('\n');
    writeFileSync(join(DOSSIER, 'ecarts-reglages.txt'), dits);
    // Trois macros de la planche ne mènent aucun fil : la page le dit (« rien »).
    expect(muettes, dits).toEqual(['macro.valeur 4', 'macro.valeur 5', 'macro.valeur 6']);
    expect(
      await lire(
        `[...document.querySelectorAll('.vers.rien')].map((e) => Number(e.closest('[data-rang]').dataset.rang))`,
      ),
    ).toEqual([4, 5, 6]);
  });

  it('les gestes d’une cellule : un glissé fait une annulation, on tape une valeur, Option-clic rend le défaut', async () => {
    await ouvrir();
    const depart = await projet();
    const valeur = (id: string): Promise<number> => lire(`Number(${q(reglages(id))}.getAttribute('aria-valuenow'))`);
    const reso = reglages('filtre1.reso');
    const [x, y] = await g.milieu(reso);
    await g.glisser([
      [x, y],
      [x + 10, y],
      [x + 40, y],
      [x + 60, y],
    ]);
    await image();
    expect(await valeur('filtre1.reso')).toBeCloseTo(12 + 30, 0);
    await annuler();
    expect(await projet()).toEqual(depart);

    await g.cliquer(x, y, 2);
    await image();
    await g.ecrire('55');
    await g.touche('Enter');
    await image();
    expect(await valeur('filtre1.reso')).toBe(55);
    await g.cliquer(x, y, 1, { option: true });
    await image();
    expect(await valeur('filtre1.reso')).toBe(reglage('filtre1.reso').defaut);
    await annuler();
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('l’équilibre des deux oscillateurs règle leurs deux niveaux d’une seule annulation', async () => {
    await ouvrir();
    const depart = await projet();
    const [x, y] = await g.milieu(reglages('melange.osc2'));
    await g.glisser([
      [x, y],
      [x + 20, y],
      [x + 76, y],
    ]);
    await image();
    const son = (await projet()).pistes[MELODIE]?.son.reglages ?? {};
    expect(Number(son['melange.osc1'])).toBeCloseTo(50, 0);
    expect(Number(son['melange.osc2'])).toBeCloseTo(50, 0);
    expect(await lire(`${q('[data-reglage="melange.osc2"] .valeur')}.innerText`)).toBe('50 · 50');
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('« Non » coupe le second filtre, un autre type le rallume ; le voyant coupe le premier', async () => {
    await ouvrir();
    const depart = await projet();
    const actif = async (id: IdReglage): Promise<number> =>
      Number((await projet()).pistes[MELODIE]?.son.reglages[id] ?? reglage(id).defaut);
    const choisir = async (id: string, nom: string): Promise<void> => {
      await lire(`${q(reglages(id))}.focus()`);
      await g.touche('Enter');
      await image();
      await lire(
        `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)}).click()`,
      );
      await image();
    };
    await choisir('filtre2.type', T.rangee.non);
    expect(await actif('filtre2.actif')).toBe(0);
    expect(await lire(`${q('[data-reglage="filtre2.type"] .valeur')}.innerText`)).toBe(T.rangee.non);
    await choisir('filtre2.type', 'HP');
    expect([await actif('filtre2.actif'), await actif('filtre2.type')]).toEqual([1, 2]);
    await annuler();
    expect(await actif('filtre2.actif')).toBe(0);
    await annuler();
    await cliquer(nomme(T.rangee.allumer(T.essentiel.filtre.titre)));
    expect(await actif('filtre1.actif')).toBe(0);
    expect(await lire(`${q('[data-reglage="filtre1.coupure"]')}.title`)).toBe(T.essentiel.filtre.eteint(1));
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('les points du filtre et de l’enveloppe s’attrapent, d’une annulation chacun', async () => {
    await ouvrir();
    const depart = await projet();
    const son = async (id: string): Promise<number> => Number((await projet()).pistes[MELODIE]?.son.reglages[id]);
    for (const [nom, dx, dy, id, sens] of [
      [T.dessins.pointCoupure(1), -40, -20, 'filtre1.coupure', -1],
      [TEXTES_COMPOSANTS.enveloppe.attaque, 25, 0, 'env_ampli.attaque', 1],
    ] as const) {
      const de = Number(depart.pistes[MELODIE]?.son.reglages[id]);
      const [x, y] = await g.milieu(`.sculpter .page ${nomme(nom)}[style*="left"]`);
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

  // --- Le fil ---------------------------------------------------------------------------------------------------

  it('le fil montre ce que le moteur mesure, et ne lui demande plus rien une fois parti', async () => {
    await ouvrir();
    const mesures = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('.fil svg[data-mesure]')].map((e) => e.dataset.mesure)`);
    const demandes = async (): Promise<MessageDeLInterface[]> => (await envoyes()).filter((m) => m.type === 'ecoute');
    expect((await demandes()).at(-1)).toEqual({ type: 'ecoute', sondes: MELODIE, spectres: 1 });
    // Du mélange aux effets, quatre ondes mesurées ; le mouvement est la forme du LFO.
    expect(await mesures()).toEqual(['true', 'true', 'true', 'true', 'false']);
    const trace = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('.fil svg[data-mesure] path')].map((e) => e.getAttribute('d'))`);
    const avant = await trace();
    const onde = (a: number): string => `Array.from({ length: 128 }, (_, i) => ${a} * Math.sin(i / 10))`;
    await lire(
      `window.galerie.dire([{ type: 'sondes', tranche: ${MELODIE}, etages: [[], ${onde(1)}, ${onde(0.25)}, [], []].map((points) => ({ points })) }])`,
    );
    await image();
    const apres = await trace();
    expect(apres[0]).not.toBe(avant[0]);
    // Une même échelle : l'étage quatre fois plus faible se dessine quatre fois plus bas.
    const haut = (d = ''): number => Math.max(...[...d.matchAll(/,([\d.]+)/g)].map((m) => Math.abs(14 - Number(m[1]))));
    expect(haut(apres[1]) / haut(apres[0])).toBeCloseTo(0.25, 1);
    // Ce qui ne se mesure plus redevient un dessin, d'après les réglages.
    expect(await mesures()).toEqual(['true', 'true', 'false', 'false', 'false']);

    // Où en est le LFO, d'après le moteur.
    expect(await lire(`document.querySelectorAll('.fil circle').length`)).toBe(0);
    await lire(
      `window.galerie.dire([{ type: 'modulations', tranche: ${MELODIE}, phases: [0.5, -1, -1, -1], valeurs: [0, 0, 0, 0], suiveur: 0 }])`,
    );
    await image();
    expect(await lire(`Number(${q('.fil circle')}.getAttribute('cx'))`)).toBeCloseTo(2 + 152 / 4, 1);

    // La page fermée : plus de spectre ; le tiroir replié : plus rien.
    await cliquer(`.fil ${nomme(T.fil.etages.source)}`);
    expect((await demandes()).at(-1)).toEqual({ type: 'ecoute', sondes: MELODIE, spectres: 0 });
    await g.touche('Escape');
    await new Promise((ok) => setTimeout(ok, 60));
    expect((await demandes()).at(-1)).toEqual({ type: 'ecoute', sondes: 255, spectres: 0 });
  });

  it('un étage mène à sa page ; une page qui manque a sa place vide ; Sortie mène au mixage', async () => {
    await ouvrir();
    const E = T.fil.etages;
    for (const [etage, voulue] of [
      [E.source, 'source'],
      [E.filtres, 'filtres'],
      [E.ampli, 'filtres'],
      [E.effets, 'effets'],
      [E.mouvement, 'mouvement'],
      [E.essentiel, 'essentiel'],
    ] as const) {
      await cliquer(`.fil ${nomme(etage)}`);
      expect(await page(), etage).toBe(voulue);
      const place = await lire<{ l: number; h: number; x: number; y: number; texte: string }>(
        `((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, texte: e.innerText }; })(${q('.sculpter.grand .page')})`,
      );
      expect(place).toMatchObject({ x: 16, y: 202, l: 1408, h: 408 });
      expect(place.texte.trim().length, etage).toBeGreaterThan(0);
    }
    // Les deux étages d'une même page s'allument ensemble.
    await cliquer(`.fil ${nomme(E.ampli)}`);
    expect(
      await lire(
        `[...document.querySelectorAll('.fil button[aria-pressed=true]')].map((b) => b.getAttribute('aria-label'))`,
      ),
    ).toEqual([E.filtres, E.ampli]);
    await cliquer(`.fil ${nomme(T.fil.mixer)}`);
    expect(await lire(`${q('section[data-tiroir="mixage"]')} !== null`)).toBe(true);
  });

  // --- Lier -----------------------------------------------------------------------------------------------------

  it('une source glissée sur un réglage pose le fil, et s’annule', async () => {
    await ouvrir();
    const depart = await projet();
    await glisser(`[data-fil="0"] [data-source="lfo1"]`, reglages('melange.bruit'));
    expect(await fils()).toContain('lfo1 melange.bruit');
    // Le moteur l'a reçu, le réglage le montre.
    expect((await envoyes()).some((m) => m.type === 'fil' && m.tranche === MELODIE && m.rang === 10)).toBe(true);
    expect(await lire(`${q('[data-reglage="melange.bruit"] .bande')} !== null`)).toBe(true);
    expect(await lire(`document.querySelectorAll('[data-fil]').length`)).toBe(11);
    await annuler();
    expect(await projet()).toEqual(depart);
    // Lâchée ailleurs, ou sur un réglage qui ne se module pas : rien.
    await glisser(`[data-fil="0"] [data-source="lfo1"]`, reglages('env_ampli.attaque'));
    await glisser(`[data-fil="0"] [data-source="lfo1"]`, `.fil ${nomme(T.fil.etages.source)}`);
    expect(await projet()).toEqual(depart);
    // Le nom de l'enveloppe est aussi une source.
    await glisser(`.rangee [data-source="env_ampli"]`, reglages('filtre1.reso'));
    expect(await fils()).toContain('env_ampli filtre1.reso');
    // Ce qui est déjà lié se dit, et ne change rien.
    const lie = await projet();
    await glisser(`.rangee [data-source="env_ampli"]`, reglages('filtre1.reso'));
    expect(await projet()).toEqual(lie);
    expect(await lire(`document.body.innerText.includes(${s(T.bouge.deja('Amp env', 'Reso'))})`)).toBe(true);
  });

  it('« Lier » : une source prise d’un clic, puis le réglage touché ; Échap renonce', async () => {
    await ouvrir();
    const depart = await projet();
    const palette = `.palette${nomme(T.bouge.sources)}`;
    await cliquer('section[data-tiroir="son"] .lier button');
    await g.photographier(join(DOSSIER, 'palette.png'), 1440, 900);
    expect(await lire(`document.querySelectorAll(${s(`${palette} [data-source]`)}).length`)).toBe(21);
    await cliquer(`${palette} [data-source="macro5"]`);
    // La palette s'efface, les réglages qui se lient s'allument, les autres pâlissent.
    expect(await lire(`${q(palette)} === null`)).toBe(true);
    await g.photographier(join(DOSSIER, 'en-main.png'), 1440, 900);
    expect(await lire(`${q('[data-reglage="env_ampli.attaque"]')}.classList.contains('sourd')`)).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(`document.querySelectorAll('.sourd').length`)).toBe(0);
    await cliquer('section[data-tiroir="son"] .lier button');
    await cliquer(`${palette} [data-source="macro5"]`);
    await cliquer(reglages('filtre2.melange'));
    expect(await fils()).toContain('macro5 filtre2.melange');
    // La macro le dit aussitôt.
    expect(await lire(`document.querySelectorAll('.macro .vers')[4].innerText.trim()`)).toBe('Mix');
    await annuler();
    expect(await projet()).toEqual(depart);
    // Tout au clavier : la source, puis Entrée sur le réglage.
    await cliquer('section[data-tiroir="son"] .lier button');
    await lire(`${q(`${palette} [data-source="hasard"]`)}.focus()`);
    await g.touche('Enter');
    await image();
    await lire(`${q(reglages('tranche.pano'))}.focus()`);
    await g.touche('Enter');
    await image();
    expect(await fils()).toContain('hasard tranche.pano');
  });

  it('une puce se dose d’un glissé et se retire', async () => {
    await ouvrir();
    const depart = await projet();
    const quantite = async (): Promise<number> =>
      Number((await projet()).pistes[MELODIE]?.son.fils[0]?.reglages['fil.quantite']);
    const [x, y] = await g.milieu('[data-fil="0"] .dose');
    await g.glisser([
      [x, y],
      [x - 10, y],
      [x - 30, y],
    ]);
    await image();
    expect(await quantite()).toBeCloseTo(38 - 30, 0);
    await annuler();
    expect(await projet()).toEqual(depart);
    await cliquer(`[data-fil="0"] ${nomme(T.bouge.retirer('LFO 1', 'Cutoff'))}`);
    expect(await fils()).not.toContain('lfo1 filtre1.coupure');
    await annuler();
    expect(await projet()).toEqual(depart);
    await lire(`${q('[data-fil="1"] .dose')}.focus()`);
    await g.touche('Delete');
    await image();
    expect(await fils()).not.toContain('macro1 filtre1.coupure');
  });

  // --- L'en-tête, la batterie, le clavier -----------------------------------------------------------------------

  it('DS | ATELIER s’annule, et le fil dit que la DS joue ; le nom, Varier et Croiser ouvrent la feuille des sons', async () => {
    await ouvrir();
    // DS | ATELIER : seulement pour un son que la console sait jouer (S213), donc pas dans le morceau des planches.
    const radios = `document.querySelectorAll('section[data-tiroir="son"] .tete [role=radio]')`;
    expect(await lire(`${radios}.length`)).toBe(0);
    const deLaDs = { ...laDemo(), nom: 'Démo de la DS' };
    await lire(
      `(async () => { window.sculpter.pont.reponse = 'abandonner'; await window.sculpter.atelier.ouvrirImporte(${JSON.stringify(deLaDs)}); })()`,
    );
    await lire(`void window.sculpter.lieux.choisirPiste(${MELODIE})`);
    await image();
    // Un import arrive du côté qu'il veut : on passe à l'autre côté, puis à la DS.
    await lire(`${radios}[1].click()`);
    await image();
    const depart = await projet();
    await lire(`${radios}[0].click()`);
    await image();
    expect(await lire(`${q('.fil')}.parentElement.innerText.includes(${s(T.fil.coteDs)})`)).toBe(true);
    await annuler();
    expect(await projet()).toEqual(depart);
    await ouvrir();
    const feuille = (): Promise<unknown> => lire(`window.sculpter.lieux.feuille`);
    await cliquer(nomme(T.tete.son('Lead chant')));
    expect(await feuille()).toEqual({ nom: 'sons', pour: null });
    for (const [nom, pour] of [
      [CADRE.onglets.varier, 'varier'],
      [T.tete.croiser, 'croiser'],
    ] as const) {
      await lire(`window.sculpter.lieux.fermer()`);
      await image();
      await lire(
        `[...document.querySelectorAll('section[data-tiroir="son"] .tete button')].find((b) => b.innerText.trim() === ${s(nom)}).click()`,
      );
      await image();
      expect(await feuille()).toEqual({ nom: 'sons-complet', pour });
    }
  });

  it('la batterie : ses fûts à la place des étages, sa page, et le chemin de ses effets et de ses fils', async () => {
    await ouvrir();
    await cliquer(`.fil ${nomme(T.fil.etages.source)}`);
    await choisirPiste('Batterie');
    // Chacun sa page : celle de la mélodie l'attend.
    expect(await page()).toBe('essentiel');
    const boutons = await lire<string[]>(
      `[...document.querySelectorAll(${s(`${nomme(T.fil.kit)} button`)})].map((b) => b.getAttribute('aria-label'))`,
    );
    expect(boutons).toEqual([T.fil.leKit, 'Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride']);
    const depart = await projet();
    const DU_KIT = [
      ...['tranche.volume', 'tranche.pano', 'tranche.envoi_echo', 'tranche.envoi_reverbe', 'tranche.largeur'].map(
        (id) => [id, 0] as const,
      ),
      ...Array.from({ length: 8 }, (_, rang) => ['fut_couleur.volume', rang] as const),
    ];
    for (const [id, rang] of DU_KIT) {
      const { min, max } = reglage(id as IdReglage);
      const ici = (): Promise<number> => lire(`Number(${q(reglages(id, rang))}.getAttribute('aria-valuenow'))`);
      await lire(`${q(reglages(id, rang))}.focus()`);
      // Un envoi déjà à zéro monte, le reste descend.
      const monte = (await ici()) === min;
      await g.touche(monte ? 'End' : 'Home');
      await image();
      expect(await ici(), `${id} ${rang}`).toBe(monte ? max : min);
      expect(await projet(), `${id} ${rang}`).not.toEqual(depart);
      await annuler();
      expect(await projet(), `${id} ${rang}, annulé`).toEqual(depart);
    }
    await cliquer(`${nomme(T.fil.kit)} ${nomme('Snare')}`);
    expect(await page()).toBe('fut');
    expect(
      (await lire<{ ecran: Record<string, unknown> }>(`({ ecran: { ...window.sculpter.atelier.ecran } })`)).ecran,
    ).toMatchObject({
      'batterie.fut': 1,
      'sculpter.page': 'source',
      'sculpter.page.kit': 'fut',
    });
    await cliquer(`${nomme(T.fil.kit)} ${nomme(T.fil.leKit)}`);
    await cliquer('.suite button:nth-child(2)');
    expect(await page()).toBe('mouvement');
    await choisirPiste('Mélodie');
    expect(await page()).toBe('source');
  });

  it('un fil sur le deuxième fût : la cellule montre sa bande, les autres fûts non, et rien ne plante', async () => {
    await ouvrir();
    // Le volume d'un kit d'usine est rattrapé sur les huit fûts par ses molettes (S212) : ces fils-là d'abord s'ôtent.
    await lire(`window.sculpter.atelier.projet.pistes[${BATTERIE}].son.fils.forEach((f, rang) => {
      if (f?.cible.startsWith('fut_couleur.volume'))
        window.sculpter.atelier.faire({ op: 'poser_fil', tranche: ${BATTERIE}, rang, fil: null });
    })`);
    await lire(`window.sculpter.atelier.faire({ op: 'poser_fil', tranche: ${BATTERIE}, rang: 200,
      fil: { source: 'velocite', cible: 'fut_couleur.volume@1', reglages: { 'fil.quantite': 25 } } })`);
    await choisirPiste('Batterie');
    const menes = (): Promise<number[]> =>
      lire(`[...document.querySelectorAll('[data-reglage="fut_couleur.volume"]')]
        .filter((e) => e.querySelector('.bande') !== null).map((e) => Number(e.dataset.rang))`);
    expect(await menes()).toEqual([1]);
    // Posé de la main aussi : la source glissée sur le troisième.
    await cliquer('section[data-tiroir="son"] .lier button');
    await cliquer(`.palette [data-source="hasard"]`);
    await cliquer(reglages('fut_couleur.volume', 2));
    expect(await menes()).toEqual([1, 2]);
    await annuler();
    expect(await menes()).toEqual([1]);
  });

  it('le clavier joue la piste et montre ce qui sonne ; à la batterie, il frappe ses fûts', async () => {
    await ouvrir();
    await lire(`window.sculpter.atelier.jeu.toutLacher()`);
    const n = (await envoyes()).length;
    const recus = async (): Promise<MessageDeLInterface[]> => {
      await new Promise((ok) => setTimeout(ok, 60));
      return (await envoyes()).slice(n).filter((m) => m.type === 'note' || m.type === 'frappe');
    };
    const r = await lire<{ x: number; y: number }>(
      `((r) => ({ x: r.x, y: r.y }))(${q('.essayer .clavier')}.getBoundingClientRect())`,
    );
    // De la première blanche (B2) à la deuxième (C3) : l'une se relâche, l'autre part.
    await g.glisser([
      [r.x + 10, r.y + 34],
      [r.x + 14, r.y + 34],
      [r.x + 28, r.y + 34],
    ]);
    expect((await recus()).map((m) => (m.type === 'note' ? [m.tranche, m.note, m.velocite > 0] : []))).toEqual([
      [MELODIE, 59, true],
      [MELODIE, 59, false],
      [MELODIE, 60, true],
      [MELODIE, 60, false],
    ]);
    await choisirPiste('Batterie');
    // Le kick est sur sa note, 36 : la deuxième blanche depuis B0.
    await g.cliquer(r.x + 28, r.y + 34);
    expect((await recus()).at(-1)).toMatchObject({ type: 'frappe', fut: 0 });
  });
});

describe('dans l’app, avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('le fil se mesure, un réglage s’entend et s’annule, une source liée mène son réglage', async () => {
    const p = await ouvrirLaGrille('grille-sculpter-moteur', { expert: true });
    await p.choisir(MELODIE);
    await p.lieu('sculpter');
    expect(await p.app.page(`document.querySelectorAll('.fil svg[data-mesure=true]').length`)).toBe(0);
    await p.lire();
    await p.sonne(MELODIE);
    await p.attendre(
      'les quatre étages mesurés',
      `document.querySelectorAll('.fil svg[data-mesure=true]').length === 4`,
    );
    await p.attendre('le spectre derrière le filtre', `${q('.page svg[data-mesure=true]')} !== null`);
    await p.photo('en-lecture');

    // Le volume de la page : la bande, dessous, a aussi les siens.
    await p.touche('Home', {}, 'section[data-tiroir="son"] [data-reglage="tranche.volume"] [tabindex]');
    await p.tait(MELODIE);
    await p.annuler();
    await p.sonne(MELODIE);

    // Le LFO 3 n'avait pas de fil : lié à la coupure, le moteur se met à le faire tourner, et le dit.
    const tourne = `window.recus.findLast((m) => m.type === 'modulations')?.phases[2] >= 0`;
    expect(await p.app.page(tourne)).toBe(false);
    await p.toucher(T.bouge.lier);
    await p.toucher(T.bouge.prendre('LFO 3'));
    await p.touche('Enter', {}, reglages('filtre1.coupure'));
    await p.attendre('le LFO 3 tourne', tourne);
    await p.attendre('la jauge le montre', `${q('[data-reglage="filtre1.coupure"] .bande')} !== null`);
    await p.annuler();
    await p.attendre('le LFO 3 arrêté', `!(${tourne})`);

    await p.arreter();
    await p.sansReproche();
  });

  const reglages = (id: string): string => `[data-reglage="${id}"] [tabindex]`;
});
