// Sculpter (S78) : les pages Mouvement et Effets. Dans la galerie, devant un faux moteur : les vingt-cinq effets se
// posent, un effet se déplace, se retire, se coupe, se dose ; un fil se pose, se règle, se retire ; chaque geste
// change le projet, s'annule d'un coup, et s'entend (le projet d'avant et celui d'après, rendus par le vrai moteur
// hors ligne) ; rien ne sort d'une petite fenêtre. Les zones contre les planches : grille-vues.test.ts (les vues
// « SculpterMouvement » et « SculpterEffets »).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { IdReglage } from '../../src/gen/registre';
import { EFFETS_DU_REGISTRE } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/facade';
import { EFFETS_SCULPTER, MOUVEMENT } from '../../src/interface/textes/sculpter-mouvement';
import { projetNeuf, type Projet } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { MOTEUR } from './lancer';
import { auMorceauDe, BATTERIE, enTrames, MELODIE, projetFait, regle, s } from './parcours';

const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-mouvement-${process.pid}`);
const MOUVEMENT_VUE = 'grille-SculpterMouvement';
const EFFETS_VUE = 'grille-SculpterEffets';
/** La table des fils de la page : « Ce qui bouge », en bas, a ses fils aussi. */
const TABLE = '.sculpter .page .fils';

let rendus = 0;
/** La piste seule, à 240 à la noire, rendue par le moteur sans carte ni app : la sortie du général, en 32 bits. */
async function rendre(projet: Projet): Promise<Float32Array> {
  const vide = projetNeuf('').pistes;
  const seul = projetFait({ ...projet, pistes: projet.pistes.map((x, i) => (i === MELODIE ? x : (vide[i] ?? x))) }, [
    auMorceauDe('morceau.tempo', 240),
  ]);
  const fichier = join(DOSSIER, `rendu-${++rendus}.wav`);
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32'], {
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let plaintes = '';
  moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
  moteur.stdin.end(enTrames(seul));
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
/** En dessous, on ne dit pas qu'un geste s'entend. */
const AUDIBLE = -40;

/** Ce qui sépare chaque projet du départ, à l'oreille ; écrit dans build/ pour qu'on le lise. */
async function ecouter(fichier: string, depart: Projet, changes: readonly (readonly [string, Projet])[]) {
  const avant = await rendre(depart);
  expect(energie(avant)).toBeGreaterThan(0.01);
  const ecarts = await parQuatre(changes, async ([quoi, p]) => ({ quoi, db: ecart(avant, await rendre(p)) }));
  const dits = ecarts.map((e) => `${e.quoi} : ${e.db.toFixed(1)} dB`).join('\n');
  writeFileSync(join(DOSSIER, fichier), `${dits}\n`);
  return { ecarts, dits, muets: ecarts.filter((e) => !(e.db > AUDIBLE)).map((e) => e.quoi) };
}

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
async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
  expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
  await image();
}
const cliquer = async (selecteur: string): Promise<void> => {
  const [x, y] = await g.milieu(selecteur);
  await g.cliquer(x, y);
  await image();
};
const tirer = async (de: readonly [number, number], vers: readonly [number, number]): Promise<void> => {
  await g.glisser([de, [de[0] + 8, de[1] - 4], [(de[0] + vers[0]) / 2, (de[1] + vers[1]) / 2], vers]);
  await image();
};
/** Donne le focus, puis appuie sur la touche. */
const taper = async (selecteur: string, touche: string): Promise<void> => {
  await g.milieu(selecteur);
  await lire(`${q(selecteur)}.focus()`);
  await g.touche(touche);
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
/** Choisit l'option d'un menu ouvert, par son nom. */
const choisir = async (nom: string): Promise<void> => {
  await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)}).click()`);
  await image();
  await new Promise((ok) => setTimeout(ok, 30));
  await image();
};
const reglageDe = (id: string, rang = 0): string => `[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`;
/** La batterie, puis sa page par le bouton qui y mène (celle du kit se garde à part de celle des instruments). */
async function auKit(page: 'effets' | 'mouvement'): Promise<void> {
  await cliquer('section [data-tranche="4"] .choisir');
  await lire(`document.querySelectorAll('.sculpter .page .suite button')[${page === 'effets' ? 0 : 1}].click()`);
  await image();
  expect(await lire(`${q('.sculpter.grand')}.dataset.page`)).toBe(page);
}

// --- Les tailles de fenêtre -----------------------------------------------------------------------------------

it.each(
  [MOUVEMENT_VUE, EFFETS_VUE].flatMap((vue) =>
    (
      [
        ['Mélodie', 1440, 900],
        ['Mélodie', 1180, 760],
        ['Mélodie', 1280, 800],
        ['Mélodie', 1920, 1100],
        ['Batterie', 1440, 900],
        ['Batterie', 1180, 760],
      ] as const
    ).map(([piste, l, h]) => [vue.replace('grille-Sculpter', ''), piste, l, h, vue] as const),
  ),
)('%s, %s, %i × %i : tout est dans la fenêtre, rien ne se recouvre', async (nom, piste, l, h, vue) => {
  await ouvrir(vue, l, h);
  if (piste === 'Batterie') await auKit(vue === EFFETS_VUE ? 'effets' : 'mouvement');
  await g.photographier(join(DOSSIER, `${nom}-${piste}-${l}-${h}.png`), l, h);
  const dehors = await lire<
    string[]
  >(`[...document.querySelectorAll('.sculpter button, .sculpter [role=slider], .sculpter [role=button], .sculpter [role=radio]')]
    .filter((e) => e.checkVisibility({ opacityProperty: true }))
    // La liste des fils défile. Les points d'une courbe et les poignées débordent d'un demi-point sur leur cadre.
    .filter((e) => e.closest('[data-fil], svg, .bouge, [data-dessin]') === null)
    .filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width < 8 || r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
      const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !(e.contains(vu) || vu?.contains(e) || e.parentElement?.contains(vu));
    })
    .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
  expect(dehors).toEqual([]);
  const coupes = await lire<
    string[]
  >(`[...document.querySelectorAll('.sculpter .page .valeur, .sculpter .page .rangee .corps')]
    .filter((e) => {
      const rangee = e.closest('.rangee')?.getBoundingClientRect();
      const r = e.getBoundingClientRect();
      return (e.matches('.valeur') && e.scrollWidth > e.clientWidth + 1) || (rangee && (r.top < rangee.top - 0.5 || r.bottom > rangee.bottom + 0.5));
    })
    .map((e) => e.className + ' ' + e.innerText)`);
  expect(coupes).toEqual([]);
  // Les rangées tiennent les unes sous les autres, dans la page.
  const debordent = await lire<
    string[]
  >(`((page) => [...page.querySelectorAll('.rangee, [data-emplacement], .ecran, .fils')]
    .filter((e) => e.getBoundingClientRect().bottom > page.getBoundingClientRect().bottom + 0.5 || e.getBoundingClientRect().right > page.getBoundingClientRect().right + 0.5)
    .map((e) => e.className + ' ' + Math.round(e.getBoundingClientRect().bottom - page.getBoundingClientRect().bottom)))(${q('.sculpter.grand .page')})`);
  expect(debordent).toEqual([]);
  expect(
    await lire(`((f) => f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight)(${q('.fenetre')})`),
  ).toBe(false);
});

// --- Mouvement ------------------------------------------------------------------------------------------------

describe('Mouvement', () => {
  const fils = async (): Promise<string[]> =>
    ((await projet()).pistes[MELODIE]?.son.fils ?? []).flatMap((f) => (f === null ? [] : [`${f.source} ${f.cible}`]));
  const lier = async (source: string, cible: string): Promise<void> => {
    await cliquer(`${TABLE} [aria-haspopup=listbox]`);
    await choisir(source);
    await choisir(cible);
  };

  it('un fil se pose, se règle et se retire ; chaque geste s’entend et s’annule d’un coup', async () => {
    await ouvrir(MOUVEMENT_VUE);
    // Les trois fils fixes de la planche poussent la coupure au-delà de son haut, où un fil de plus ne s'entend pas :
    // on les ôte et on la baisse.
    for (const rang of [6, 7, 8])
      await lire(`window.sculpter.atelier.faire({ op: 'poser_fil', tranche: ${MELODIE}, rang: ${rang}, fil: null })`);
    await lire(`window.sculpter.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'filtre1.coupure' }, 600)`);
    await image();
    const depart = await projet();
    expect(await fils()).toHaveLength(7);

    // Posé : « Lier », qui, puis quoi.
    await lier('LFO 2', 'Coupure 1');
    const pose = await projet();
    expect(await fils()).toContain('lfo2 filtre1.coupure');
    expect((await envoyes()).some((m) => m.type === 'fil' && m.tranche === MELODIE && m.rang === 6)).toBe(true);
    expect(await lire(`document.querySelectorAll(${s(`${TABLE} [data-fil]`)}).length`)).toBe(8);
    // Ses réglages sont ouverts sous la table : les huit du fil.
    expect(await lire(`document.querySelectorAll(${s(`${TABLE} [data-reglage^="fil."]`)}).length`)).toBe(8);
    await g.photographier(join(DOSSIER, 'fil-pose.png'), 1440, 900);
    await annuler();
    expect(await projet()).toEqual(depart);

    // Réglé : sa quantité se tire dans sa ligne.
    const [x, y] = await g.milieu(`${TABLE} [data-fil="0"] [role=slider]`);
    await tirer([x, y], [x + 60, y]);
    const regle = await projet();
    expect(regle.pistes[MELODIE]?.son.fils[0]?.reglages['fil.quantite']).toBeGreaterThan(38);
    await annuler();
    expect(await projet()).toEqual(depart);

    // Retiré : Suppr sur sa ligne, puis la corbeille de ses réglages.
    await taper(`${TABLE} [data-fil="0"] button`, 'Delete');
    const retire = await projet();
    expect(await fils()).toHaveLength(6);
    await annuler();
    expect(await projet()).toEqual(depart);
    await cliquer(`${TABLE} [data-fil="4"] button`);
    await cliquer(`${TABLE} ${nomme(MOUVEMENT.fils.retirer)}`);
    expect(await fils()).not.toContain('env_mod osc1.fin');
    const sansEnveloppe = await projet();
    await annuler();
    expect(await projet()).toEqual(depart);

    const { dits, muets } = await ecouter('ecarts-fils.txt', depart, [
      ['posé', pose],
      ['réglé', regle],
      ['retiré', retire],
      ['retiré par la corbeille', sansEnveloppe],
    ]);
    expect(muets, dits).toEqual([]);
  });

  it('« Un réglage à toucher… » : la source en main, le réglage touché ; un fil déjà posé se dit', async () => {
    await ouvrir(MOUVEMENT_VUE);
    const depart = await projet();
    await lier('Macro 2', MOUVEMENT.fils.toucher);
    await cliquer(reglageDe('lfo1.vitesse'));
    expect(await fils()).toContain('macro2 lfo1.vitesse');
    await annuler();
    expect(await projet()).toEqual(depart);
    await lier('LFO 1', 'Coupure 1');
    expect(await projet()).toEqual(depart);
    expect(await lire(`document.body.innerText.includes(${s(MOUVEMENT.fils.deja)})`)).toBe(true);
  });

  it('chaque réglage d’un LFO et de l’enveloppe change le projet et s’annule ; les quatre LFO et le suiveur se montrent', async () => {
    await ouvrir(MOUVEMENT_VUE);
    const depart = await projet();
    /** Met chaque réglage d'une rangée loin de ce qu'il vaut, puis l'annule. */
    const toutRegler = async (prefixe: string): Promise<number> => {
      const ids = await lire<string[]>(
        `[...document.querySelectorAll('.sculpter .page .rangee [data-rang][data-reglage^="${prefixe}"]')].map((e) => e.dataset.reglage)`,
      );
      for (const id of ids) {
        const avant = await projet();
        await taper(reglageDe(id), 'End');
        if (JSON.stringify(await projet()) === JSON.stringify(avant)) await taper(reglageDe(id), 'Home');
        expect(await projet(), id).not.toEqual(avant);
        await annuler();
        expect(await projet(), `${id}, annulé`).toEqual(avant);
      }
      return ids.length;
    };
    expect(await toutRegler('lfo1.')).toBeGreaterThanOrEqual(7);
    expect(await toutRegler('env_mod.')).toBe(8);

    // Le quatrième LFO.
    await cliquer('.rangee [role=radiogroup] [role=radio]:nth-of-type(2)');
    expect(await toutRegler('lfo4.')).toBeGreaterThanOrEqual(6);
    // Les autres enveloppes et le suiveur, au choix sur l'écran de la quatrième rangée.
    for (const [nom, prefixe, combien] of [
      [MOUVEMENT.enveloppe.menu[1], 'env_filtre.', 8],
      [MOUVEMENT.enveloppe.menu[2], 'env_ampli.', 8],
      [MOUVEMENT.enveloppe.menu[3], 'suiveur.', 5],
    ] as const) {
      await cliquer(`.rangee ${nomme(MOUVEMENT.enveloppe.autre)}`);
      await choisir(nom ?? '');
      expect(await toutRegler(prefixe), nom).toBe(combien);
    }
    await g.photographier(join(DOSSIER, 'suiveur.png'), 1440, 900);
    // Ce qu'on a choisi de voir se garde avec le projet, mais aucun son ne change.
    expect((await projet()).pistes).toEqual(depart.pistes);
  });

  it('le « Sens » d’un LFO règle tous ses fils d’un coup ; la courbe d’attaque et le dessin se font à l’écran', async () => {
    await ouvrir(MOUVEMENT_VUE);
    const depart = await projet();
    const sens = async (): Promise<number[]> =>
      ((await projet()).pistes[MELODIE]?.son.fils ?? []).flatMap((f) =>
        f?.source === 'lfo1' ? [Number(f.reglages['fil.sens'] ?? 0)] : [],
      );
    expect(await sens()).toEqual([1, 1]);
    await taper('[data-reglage="fil.sens"][data-rang="0"] [tabindex]', 'Home');
    expect(await sens()).toEqual([0, 0]);
    await annuler();
    expect(await projet()).toEqual(depart);

    // Le dessin du LFO 2 : un geste au crayon, une annulation.
    const [x, y] = await g.milieu('[data-dessin="lfo2"]');
    await g.glisser([
      [x - 60, y - 20],
      [x - 20, y - 20],
      [x + 30, y + 10],
    ]);
    await image();
    expect((await projet()).pistes[MELODIE]?.son).not.toEqual(depart.pistes[MELODIE]?.son);
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('la courbe d’attaque se règle sur l’écran de l’enveloppe', async () => {
    await ouvrir(MOUVEMENT_VUE);
    const depart = await projet();
    await taper('.attaque [role=slider]', 'End');
    expect(Number((await projet()).pistes[MELODIE]?.son.reglages['env_mod.courbe_attaque'])).toBe(100);
    await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('la batterie n’a que le suiveur, sa phrase et la table des fils', async () => {
    await ouvrir(MOUVEMENT_VUE);
    await auKit('mouvement');
    const vues = await lire<string[]>(
      `[...document.querySelectorAll('.sculpter .page .rangee [data-reglage]')].map((e) => e.dataset.reglage)`,
    );
    expect(vues).toHaveLength(5);
    expect(vues.every((id) => id.startsWith('suiveur.'))).toBe(true);
    expect(await lire(`document.body.innerText.includes(${s(MOUVEMENT.batterie)})`)).toBe(true);
    expect(await lire(`${q(TABLE)} !== null`)).toBe(true);
    await g.photographier(join(DOSSIER, 'batterie-mouvement.png'), 1440, 900);
  });
});

// --- Effets ---------------------------------------------------------------------------------------------------

describe('Effets', () => {
  const sortes = async (piste: number = MELODIE): Promise<(string | null)[]> =>
    ((await projet()).pistes[piste]?.effets ?? []).map((e) => e?.sorte ?? null);
  const carte = (rang: number): string => `[data-emplacement="${rang}"] [role=button]`;
  const DEPART = ['saturation', 'egaliseur', 'chorus', 'grains', 'echo', 'reverbe', 'largeur', null];

  it('les vingt-cinq effets se posent dans l’emplacement libre, et chaque pose s’annule d’un coup', async () => {
    await ouvrir(EFFETS_VUE);
    const depart = await projet();
    expect(await sortes()).toEqual(DEPART);
    const poses: [string, Projet][] = [];
    for (const m of EFFETS_DU_REGISTRE) {
      await cliquer(carte(7));
      expect(await lire(`document.querySelectorAll('[role=option]').length`), m.nom).toBe(25);
      await choisir(m.nom);
      expect((await sortes())[7], m.nom).toBe(m.module);
      // Ses réglages sont là, dans au plus trois rangées, et dans la page.
      const vus = await lire<{ rangees: number; reglages: number; bas: number }>(
        `((page) => { const r = [...page.querySelectorAll('.rangee')]; return { rangees: r.length, reglages: page.querySelectorAll('.rangee [data-reglage]').length, bas: Math.max(...r.map((e) => e.getBoundingClientRect().bottom)) - page.getBoundingClientRect().bottom }; })(${q('.sculpter.grand .page')})`,
      );
      expect(vus.rangees, m.nom).toBeGreaterThan(0);
      expect(vus.rangees, m.nom).toBeLessThanOrEqual(3);
      expect(vus.reglages, m.nom).toBeGreaterThan(1);
      expect(vus.bas, m.nom).toBeLessThanOrEqual(0.5);
      await g.photographier(join(DOSSIER, `effet-${m.module}.png`), 1440, 900);
      poses.push([m.module, await projet()]);
      await annuler();
      expect(await projet(), `${m.nom}, annulé`).toEqual(depart);
    }
    const { dits, muets } = await ecouter('ecarts-effets.txt', depart, poses);
    // Posé, chaque effet s'entend avec ses réglages de départ, sauf ceux qui n'ont alors rien à faire.
    expect(muets, dits).toEqual(Object.keys(MUETS_A_LA_POSE));
    // Ceux-là s'entendent dès qu'on leur donne quelque chose à faire.
    const reveils = await parQuatre(Object.entries(MUETS_A_LA_POSE), async ([sorte, reglages]) => {
      const pose = poses.find(([nom]) => nom === sorte)?.[1] ?? depart;
      const regle_ = projetFait(
        pose,
        Object.entries(reglages).map(([court, v]) => regle(MELODIE, `${sorte}.${court}` as IdReglage, v, 7)),
      );
      return { sorte, db: ecart(await rendre(pose), await rendre(regle_)) };
    });
    expect(
      reveils.filter((r) => !(r.db > AUDIBLE)),
      JSON.stringify(reveils),
    ).toEqual([]);
  }, 600_000);

  it('un effet se déplace, se retire, se coupe, se dose et se remplace ; chaque geste s’entend et s’annule', async () => {
    await ouvrir(EFFETS_VUE);
    const depart = await projet();
    const changes: [string, Projet][] = [];
    const essayer = async (quoi: string, geste: () => Promise<void>): Promise<Projet> => {
      await geste();
      const apres = await projet();
      expect(apres, quoi).not.toEqual(depart);
      changes.push([quoi, apres]);
      await annuler();
      expect(await projet(), `${quoi}, annulé`).toEqual(depart);
      return apres;
    };

    const traine = await essayer('l’écho glissé avant la saturation', async () => {
      await tirer(await g.milieu(carte(4)), await g.milieu(carte(0)));
    });
    expect(traine.pistes[MELODIE]?.effets[0]?.sorte).toBe('echo');
    await essayer('la saturation poussée d’une place par la flèche', () => taper(carte(0), 'ArrowRight'));
    const retire = await essayer('la saturation retirée par Suppr', () => taper(carte(0), 'Delete'));
    expect(retire.pistes[MELODIE]?.effets[0]).toBeNull();
    await essayer('la saturation coupée par son voyant', () =>
      cliquer(`[data-emplacement="0"] ${nomme(EFFETS_SCULPTER.allumer('Saturation'))}`),
    );
    await essayer('le mélange de la saturation tiré', async () => {
      const [x, y] = await g.milieu('[data-emplacement="0"] [role=slider]');
      await tirer([x, y], [x - 60, y]);
    });
    await essayer('la saturation remplacée par le menu', async () => {
      await cliquer(`[data-emplacement="0"] ${nomme(EFFETS_SCULPTER.menu('Saturation'))}`);
      await choisir(EFFETS_SCULPTER.actions.remplacer);
      await choisir('Pli');
    });
    await essayer('la bande 3 tirée sur la courbe', async () => {
      // L'Égaliseur au grand écran : le choisir ne change pas le projet.
      await cliquer(carte(1));
      const [x, y] = await g.milieu('.prise[data-bande="3"] [role=slider]');
      await tirer([x, y], [x - 120, y - 30]);
    });

    const { dits, muets } = await ecouter('ecarts-chaine.txt', depart, changes);
    expect(muets, dits).toEqual([]);
  });

  it('hors du premier emplacement aussi, un réglage mené par un fil montre sa bande, et lui seul', async () => {
    await ouvrir(EFFETS_VUE);
    const bandes = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('.sculpter .page .rangee [data-reglage]')]
        .filter((e) => e.querySelector('.bande') !== null).map((e) => e.dataset.reglage + '@' + e.dataset.rang)`);
    // Les trois fils de la planche : le gain de la bande 3, le mélange du Chorus, celui de l'Écho.
    expect(await bandes()).toEqual(['egaliseur.bande3_gain@1']);
    await cliquer(carte(2));
    expect(await bandes()).toEqual(['chorus.melange@2']);
    await cliquer(carte(4));
    expect(await bandes()).toEqual(['echo.melange@4']);
    await cliquer(carte(0));
    expect(await bandes()).toEqual([]);
  });

  it('chaque réglage d’un effet hors du premier emplacement change le projet et s’annule', async () => {
    await ouvrir(EFFETS_VUE);
    const depart = await projet();
    const ids = await lire<string[]>(
      `[...document.querySelectorAll('.sculpter .page .rangee [data-reglage]')].map((e) => e.dataset.reglage)`,
    );
    expect(ids.length).toBeGreaterThanOrEqual(19);
    for (const id of ids) {
      await taper(reglageDe(id, 1), 'End');
      if (JSON.stringify(await projet()) === JSON.stringify(depart)) await taper(reglageDe(id, 1), 'Home');
      expect(await projet(), id).not.toEqual(depart);
      await annuler();
      expect(await projet(), `${id}, annulé`).toEqual(depart);
    }
  });

  it('un emplacement vide le dit et propose un effet ; la batterie a la même chaîne', async () => {
    await ouvrir(EFFETS_VUE);
    await taper(carte(7), 'Enter');
    await g.touche('Escape');
    await image();
    expect(await lire(`document.body.innerText.includes(${s(EFFETS_SCULPTER.vide)})`)).toBe(true);
    await auKit('effets');
    expect(await lire(`document.querySelectorAll('[data-emplacement]').length`)).toBe(8);
    const avant = await projet();
    const libre = (await sortes(BATTERIE)).indexOf(null);
    await cliquer(carte(libre));
    await choisir('Écho');
    expect((await sortes(BATTERIE))[libre]).toBe('echo');
    await g.photographier(join(DOSSIER, 'batterie-effets.png'), 1440, 900);
    await annuler();
    expect(await projet()).toEqual(avant);
  });
});

/**
 * Les effets qui, posés à la fin de cette chaîne avec leurs réglages de départ, ne changent rien au son, et ce qui les
 * réveille. Bits : 16 bits à 48 kHz. Égaliseur : plat. Gel : pas encore gelé. Largeur : 100 %, celle d'entrée.
 * Pompe : elle suit le kick, et la piste est rendue seule. Limiteur : le son reste sous son plafond.
 */
const MUETS_A_LA_POSE: Record<string, Record<string, number>> = {
  bits: { bits: 4 },
  egaliseur: { bande2_gain: 12 },
  gel: { geler: 1 },
  largeur: { largeur: 0 },
  pompe: { source: 3, quantite: 100 },
  limiteur: { gain: 18 },
};
