// La suite d'accords, l'accord, le motif, le morceau et l'idée du Mac (S612), dans COMPOSE (S834), devant le vrai moteur. Hors ligne : les vingt
// et une sortes sonnent comme leur nom, relevées en notes dans le son rendu. Dans l'app, sous une vraie souris : rien n'est
// écrit au morceau avant KEEP ; un geste, un « défaire ». Les photos : mac/build/bureau-photos/harmonie-…
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { nomDe, poser } from '../../src/interface/bras/chords/loi';
import { leMotif } from '../../src/interface/bureau/panneaux/motif/motif';
import { PAS } from '../../src/interface/textes/bras-pas';
import {
  appliquer,
  auMorceau,
  lesPistes,
  accordsDeLaSuite,
  motifsPour,
  poserLeMotif,
  rangDAccord,
  suiteDeLaScene,
  type Operation,
  type Projet,
} from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert, type OptionsDuBureau } from './bureau';
import { MOTEUR } from './lancer';
import { auMorceauDe, BUILD, enTrames, laDemoReprise, projetFait, projetNu, regle, s } from './parcours';
import { MESURER } from './vitesse';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`compose-harmonie-${nom}`), join(PHOTOS, `compose-harmonie-${nom}.png`));
};
afterEach(toutFermer);
const [ACCORDS, BASSE, ARPEGE, MELODIE, KIT] = [0, 1, 2, 3, 4];

// --- Hors ligne -----------------------------------------------------------------------------------------------------

/** Ce que dit le nom de chaque sorte, en demi-tons : écrit ici à la main, d'après la musique, pas d'après l'app. */
const SELON_SON_NOM: Readonly<Record<string, readonly number[]>> = {
  maj: [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  mMaj7: [0, 3, 7, 11],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '9': [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
  '5': [0, 7],
  m11: [0, 3, 7, 10, 17],
  '13': [0, 4, 7, 10, 21],
  '13sus': [0, 5, 7, 10, 21],
  '7b9': [0, 4, 7, 10, 13],
  '7#9': [0, 4, 7, 10, 15],
  '7alt': [0, 4, 8, 10, 15],
  'maj7#11': [0, 4, 7, 11, 18],
  mMaj9: [0, 3, 7, 11, 14],
  '69': [0, 4, 7, 9, 14],
  m69: [0, 3, 7, 9, 14],
};
const DOSSIER = join(BUILD, `bureau-harmonie-${process.pid}`);
const [TAUX, LONG] = [48_000, 24_000];
/** Une mesure rendue par le moteur, à gauche. */
async function rendre(projet: Projet, nom: string): Promise<Float32Array> {
  mkdirSync(DOSSIER, { recursive: true });
  const fichier = join(DOSSIER, `${nom}.wav`);
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', '1'], {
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
  expect(b.readUInt32LE(24)).toBe(TAUX);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const deux = new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
  return deux.filter((_, i) => i % 2 === 0);
}
/** La force de cette note dans une demi-seconde du son, prise après l'attaque (une fenêtre de Hann, une seule raie). */
function force(x: Float32Array, note: number): number {
  const w = (2 * Math.PI * 440 * 2 ** ((note - 69) / 12)) / TAUX;
  let [re, im] = [0, 0];
  for (let i = 0; i < LONG; i++) {
    const v = (x[i + 4800] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LONG));
    re += v * Math.cos(w * i);
    im += v * Math.sin(w * i);
  }
  return Math.hypot(re, im);
}
/** Les notes qu'on y entend : à moins de vingt décibels de la plus forte. */
function lesNotes(x: Float32Array): number[] {
  const forces = Array.from({ length: 61 }, (_, i) => force(x, 36 + i));
  const haut = Math.max(...forces);
  return forces.flatMap((f, i) => (f > haut / 10 ? [36 + i] : []));
}

it('les trente et une sortes d’accord sonnent comme leur nom', { timeout: 300_000 }, async () => {
  const sortes = reglage('accord.qualite').choix;
  expect([...sortes].sort()).toEqual(Object.keys(SELON_SON_NOM).sort());
  const vus: string[] = [];
  for (const [q, sorte] of sortes.entries()) {
    // Une fondamentale différente à chaque fois : les douze y passent.
    const fond = (q * 5) % 12;
    // Un sinus par note, tenu toute la mesure.
    const p = projetNu(
      auMorceauDe('morceau.nb_accords', 1),
      poser(0, fond, q) as Operation,
      regle(0, 'osc1.onde', reglage('osc1.onde').choix.indexOf('Sine')),
      regle(0, 'pas.actif', 1, 0),
      regle(0, 'pas.duree', 16, 0),
    );
    const entendues = lesNotes(await rendre(p, sorte));
    vus.push(`${nomDe(fond, q)} : ${entendues.join(' ')}`);
    expect(entendues, nomDe(fond, q)).toEqual((SELON_SON_NOM[sorte] ?? []).map((i) => 60 + fond + i));
  }
  rmSync(DOSSIER, { recursive: true, force: true });
  writeFileSync(join(BUILD, '..', 'bureau-accords.txt'), vus.join('\n'));
});

it('le motif d’un kit : chacun de ses réglages change ce que rend le moteur', { timeout: 120_000 }, async () => {
  let p = laDemoReprise();
  const faire = (o: Operation): void => void (p = appliquer(p, o).projet);
  for (const x of lesPistes(p)) if (x.tranche !== KIT) faire({ op: 'retirer_piste', tranche: x.tranche });
  const cases = leMotif(KIT).lire(p);
  expect(cases.map((m) => m?.id)).toEqual(['motif.division', 'motif.swing', 'motif.humain']);
  const depart = await rendre(p, 'kit');
  // Le même morceau rend les mêmes octets : ce qui change vient du réglage.
  expect(Buffer.from((await rendre(p, 'kit')).buffer).equals(Buffer.from(depart.buffer))).toBe(true);
  for (const m of cases) {
    const o = m?.ecrire(m.choix === null ? 1 : m.place === 1 ? 2 : 1) ?? null;
    if (m === null || o === null) throw new Error('il ne change rien');
    const x = await rendre(appliquer(p, o).projet, 'kit');
    const [ecart, force] = [x, depart].map((l, i) => l.reduce((e, v, k) => e + (i === 0 ? v - (depart[k] ?? 0) : v) ** 2, 0)); // prettier-ignore
    expect(10 * Math.log10((ecart ?? 0) / (force ?? 1)), m.id).toBeGreaterThan(-40);
  }
  rmSync(DOSSIER, { recursive: true, force: true });
});

// --- Dans l'app -----------------------------------------------------------------------------------------------------

const A = `${ICI}.atelier`;
const C = `${ICI}.compose`;
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;
/** Le morceau, ses clés rangées : une annulation les rend dans un autre ordre. */
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`JSON.stringify([${A}.projet.morceau, ${A}.projet.pistes], (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
/** La suite de la section qu'on montre : COMPOSE écrit pour elle seule, qui a alors ses accords à elle (S822). */
const saSuite = async (b: BureauOuvert): Promise<{ p: Projet; suite: number }> => {
  const p = await b.app.page<Projet>(`${A}.projet`);
  return { p, suite: suiteDeLaScene(p, await b.app.page<number>(`${C}.section`)) };
};
const accords = async (b: BureauOuvert): Promise<[number, number][]> => {
  const { p, suite } = await saSuite(b);
  return accordsDeLaSuite(p, suite).map((a) => [
    Number(a['accord.fondamentale'] ?? 0),
    Number(a['accord.qualite'] ?? 0),
  ]);
};
/** Le rang, dans le morceau, de l'accord « k » de cette suite. */
const rang = async (b: BureauOuvert, k: number): Promise<number> => rangDAccord((await saSuite(b)).suite, k);
const leSonEstLa = async (b: BureauOuvert): Promise<void> => {
  // La bulle de l'accord est fermée, et le son du bras, à droite, n'a pas bougé.
  await b.image();
  expect(await b.app.page(`${C}.accord`)).toBe(null);
  expect(await noms(b)).toContain('son d’après');
};
/** Dans la gamme : la bulle s'y ouvre d'office, sans bouton à toucher. */
const dansLaGamme = async (b: BureauOuvert): Promise<void> => {
  if ((await noms(b)).includes('IN KEY')) await b.cliquer('IN KEY');
};
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const choisir = async (b: BureauOuvert, tranche: number): Promise<void> => {
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
};
const rienDeTravers = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(BORDS)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};

describe('la suite et l’accord', () => {
  it('choisir, poser un degré, une couleur, tout accord ; ajouter, déplacer, ôter ; un « défaire » chacun', async () => {
    const b = await ouvrir('harmonie-accords');
    const tout = await morceau(b);
    const avant = await accords(b);
    await b.cliquer('accord 2');
    await dansLaGamme(b);
    expect(await noms(b)).toContain('degré 1');
    expect(await morceau(b)).toBe(tout);
    await b.cliquer('degré 5');
    expect((await accords(b))[1]).not.toEqual(avant[1]);
    await b.cliquer('couleur 7TH');
    await b.cliquer('ANY CHORD');
    await b.cliquer('fondamentale G');
    await b.cliquer('sorte mMaj7');
    expect((await accords(b))[1]).toEqual([7, reglage('accord.qualite').choix.indexOf('mMaj7')]);
    await rienDeTravers(b);
    await photo(b, 'toutes');
    for (let i = 0; i < 4; i++) await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);

    // Ses réglages : tirer, un seul « défaire ».
    for (const id of ['accord.duree', 'accord.renversement', 'accord.voicing', 'accord.octave']) {
      // Un clic ailleurs, « défaire » compris, referme la bulle : on la rouvre.
      await b.cliquer('accord 2');
      await b.tirer(`réglage ${id}`, 60, 0);
      expect(await morceau(b), id).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await morceau(b), id).toBe(tout);
    }
    // Allonger la suite : BEATS, dans l'accord ouvert (S822) ; le bord, lui, ne change pas le total.
    const duree = async (): Promise<number> => b.valeur(auMorceau('accord.duree', await rang(b, 0)));
    const t0 = await duree();
    await b.cliquer('accord 1');
    await b.tirer('réglage accord.duree', 60, 0);
    expect(await duree()).toBeGreaterThan(t0);
    await b.cliquer('défaire');

    // LINK : le deuxième rejoint le premier, la basse dessous ; on passe au troisième ; un seul « défaire ».
    // (Retoucher l'accord déjà ouvert refermerait sa bulle.)
    await b.cliquer('accord 3');
    await b.cliquer('accord 2');
    await b.cliquer('LINK');
    expect(await b.valeur(auMorceau('accord.voicing', await rang(b, 1)))).toBe(3);
    await photo(b, 'link');
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);

    await b.cliquer('accord 1');
    await b.cliquer('ôter l’accord');
    expect(await accords(b)).toHaveLength(avant.length - 1);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // Seize au plus, et tous se touchent.
    for (let i = avant.length; i < 16; i++) await b.cliquer('un accord de plus');
    expect(await accords(b)).toHaveLength(16);
    expect((await noms(b)).filter((n) => /^accord \d+$/.test(n))).toHaveLength(16);
    // « + » reste là, et dit qu'il n'y en a pas un de plus (S822).
    const seize = await morceau(b);
    await b.cliquer('un accord de plus');
    expect([await accords(b).then((l) => l.length), await morceau(b)]).toEqual([16, seize]);
    await rienDeTravers(b);
    await photo(b, 'seize');
    // Recliqué, Échap, un autre bras : la bulle se ferme (il n'y a plus de DONE).
    const ouvert = await b.app.page<number | null>(`${C}.accord`);
    if (ouvert !== null) await b.cliquer(`accord ${ouvert + 1}`);
    await leSonEstLa(b);
    await b.cliquer('accord 3');
    await b.frapper('Escape');
    await leSonEstLa(b);
    // La tonalité ouverte couvre les deux premiers bras : on en choisit un dessous.
    await b.cliquer('la tonalité');
    await b.cliquer('ligne 5');
    await leSonEstLa(b);
    expect(await noms(b)).not.toContain('la tonalité ouverte');
  });

  // Le poteau est au panneau de l'ancienne page (View › Classic page). Dans COMPOSE, le son du bras reste à droite, et la bulle
  // de l'accord d'après y marque les degrés qui iraient (`quiIraient`, panneaux/accord/choix.ts).
  it('dans l’ancienne page, un degré posé montre le poteau', async () => {
    const b = await ouvrirLeBureau('harmonie-poteau', TAILLES.portable, { lieu: 'compo' });
    await b.cliquer('accord 2');
    await dansLaGamme(b);
    await b.cliquer('degré 5');
    expect(await noms(b)).toContain('le poteau');
    await b.cliquer('le poteau', { ou: [0.05, 0.9] });
    expect(await noms(b)).toContain('le dessin du réglage');
    await rienDeTravers(b);
  });

  it('un accord passe après son voisin, d’un « défaire »', async () => {
    const b = await ouvrir('harmonie-ancien');
    const tout = await morceau(b);
    const avant = await accords(b);
    await b.cliquer('accord 1');
    await b.cliquer('LATER');
    expect((await accords(b)).slice(0, 2)).toEqual([avant[1], avant[0]]);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    await rienDeTravers(b);
  });

  it('le morceau : la tonalité emmène les accords ; TAP dit le tempo', async () => {
    const b = await ouvrir('harmonie-morceau');
    const tout = await morceau(b);
    const avant = await accords(b);
    await b.cliquer('la tonalité');
    await b.tirer('réglage morceau.tonique', -42, 0);
    const [f0, f1] = [avant[0]?.[0] ?? 0, (await accords(b))[0]?.[0] ?? 0];
    expect((f0 - f1 + 12) % 12).toBe(2);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // « Défaire », dans la barre, a refermé la tonalité.
    await b.cliquer('la tonalité');
    // Quatre temps à 150 ; une machine chargée en retarde : le tempo attendu est celui des frappes, à l'heure de la page.
    const tape = await b.app.page<number>(`(async () => { const e = ${ICI}.ecran, de = performance.now(), l = [];
      for (let i = 0; i < 4; i++) { while (performance.now() < de + i * 400) await new Promise((ok) => setTimeout(ok, 1));
        const q = e.cibles.find((c) => c.nom === 'TAP'); l.push(performance.now());
        e.souris.appuyer(q.x + 5, q.y + 5, performance.now()); e.souris.lacher(); }
      return 180000 / (l[3] - l[0]); })()`);
    expect(tape).toBeGreaterThan(100);
    expect(Math.abs((await b.valeur(auMorceau('morceau.tempo'))) - tape)).toBeLessThan(1);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    await rienDeTravers(b);
  });

  it('le motif de chaque bras : chaque réglage se tire et se défait', async () => {
    const b = await ouvrir('harmonie-motif');
    const tout = await morceau(b);
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, KIT]) {
      await choisir(b, t);
      await b.cliquer('PATTERN');
      const siens = (await noms(b)).filter((n) => /^réglage motif\.\w+$/.test(n));
      expect(siens.length).toBeGreaterThanOrEqual(3);
      for (const nom of siens) {
        const adresse = { tranche: t, rang: 0, id: nom.slice(8) as IdReglage };
        const v = await b.valeur(adresse);
        await b.tirer(nom, 45, 0);
        if ((await b.valeur(adresse)) === v) await b.tirer(nom, -45, 0);
        expect(await b.valeur(adresse), `${t} ${nom}`).not.toBe(v);
        await b.cliquer('défaire');
        expect(await morceau(b), `${t} ${nom}`).toBe(tout);
      }
      await rienDeTravers(b);
    }
  });
});

describe('l’idée', () => {
  const essai = (b: BureauOuvert): Promise<boolean> => b.app.page(`${A}.essai !== null`);
  it('les motifs prêts : ‹ › les font entendre sans rien écrire, KEEP en écrit un d’un seul « défaire »', async () => {
    // Une seule section : dans COMPOSE, écrire dans une lettre que d'autres jouent la copie d'abord sous la section, et le motif prêt
    // ne se lirait plus à sa place.
    const b = await ouvrir('harmonie-motifs', TAILLES.portable, { projet: projetFait(laDemoReprise(), [regle(255, 'morceau.nb_scenes', 1)]) }); // prettier-ignore
    for (const [t, combien] of [
      [KIT, 7],
      [MELODIE, 3],
    ] as const) {
      await choisir(b, t);
      const tout = await morceau(b);
      const projet = await b.app.page<Projet>(`${A}.projet`);
      const motifs = motifsPour(projet, t);
      expect(motifs).toHaveLength(combien);
      const notes = t === KIT ? '.futs.map((f) => f.frappes)' : '.pas';
      const lire = async (ou: 'essai' | 'projet'): Promise<unknown> =>
        JSON.parse(await b.app.page<string>(`JSON.stringify(${A}.${ou}?.pistes[${t}]${notes})`));
      const attendu = (rang: number): unknown => {
        const piste = appliquer(projet, poserLeMotif(projet, t, 0, rang)).projet.pistes[t];
        return JSON.parse(JSON.stringify(t === KIT ? piste?.futs.map((f) => f.frappes) : piste?.pas));
      };
      await b.cliquer('IDEA');
      for (const rang of motifs.keys()) {
        await b.cliquer(PAS.motifApres);
        expect(await lire('essai'), motifs[rang]?.nom).toEqual(attendu(rang));
        expect(await morceau(b)).toBe(tout);
        if (rang === 0) await photo(b, t === KIT ? 'motif-kit' : 'motif-basse');
      }
      await b.cliquer(PAS.motifApres);
      expect(await lire('essai')).not.toEqual(attendu(combien - 1));
      await photo(b, t === KIT ? 'motif-kit-idee' : 'motif-basse-idee');
      await b.cliquer(PAS.motifAvant);
      expect(await lire('essai')).toEqual(attendu(combien - 1));
      await b.cliquer('KEEP');
      expect(await lire('projet')).toEqual(attendu(combien - 1));
      await b.cliquer('défaire');
      expect(await morceau(b)).toBe(tout);
    }
    expect(await b.petites(BORDS)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('rien n’est écrit avant KEEP, même en dessinant dessus ; BACK, Échap, ailleurs la rendent', async () => {
    const b = await ouvrir('harmonie-idee');
    for (const t of [BASSE, MELODIE, ACCORDS, KIT]) {
      await choisir(b, t);
      const tout = await morceau(b);
      await b.cliquer('IDEA');
      expect(await essai(b), `${t}`).toBe(true);
      expect(await morceau(b)).toBe(tout);
      const une = await b.app.page<string>(`JSON.stringify(${A}.essai.pistes[${t}])`);
      await b.cliquer('ANOTHER');
      expect(await b.app.page(`JSON.stringify(${A}.essai.pistes[${t}])`)).not.toBe(une);
      await b.cliquer('BACK');
      expect([await essai(b), await morceau(b)]).toEqual([false, tout]);
      await b.cliquer('IDEA');
      await b.frapper('Escape');
      expect([await essai(b), await morceau(b)]).toEqual([false, tout]);
      await b.cliquer('IDEA');
      await b.cliquer('KEEP');
      expect(await essai(b)).toBe(false);
      expect(await morceau(b)).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await morceau(b)).toBe(tout);
    }
    // Dessiner par-dessus reste une idée ; le clavier non plus n'écrit rien.
    for (const t of [MELODIE, KIT]) {
      await choisir(b, t);
      const tout = await morceau(b);
      await b.cliquer('IDEA');
      for (const ou of [[0.4, 0.3], [0.6, 0.7]] as const) await b.cliquer('grille', { ou }); // prettier-ignore
      expect([await essai(b), await morceau(b)], `${t}`).toEqual([true, tout]);
      for (const c of ['a', 'd', 'x', 'v']) await b.frapper(c, { cmd: true });
      await b.image();
      expect([await essai(b), await morceau(b)], `${t}, au clavier`).toEqual([true, tout]);
      if (t === KIT) await photo(b, 'idee-kit');
      await b.cliquer('KEEP');
      expect(await morceau(b), `${t}`).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await morceau(b), `${t}`).toBe(tout);
    }
    // Un autre bras, une feuille la rendent ; la flèche « défaire » aussi, sans rien défaire d'autre.
    for (const partir of ['ligne 2', 'TYPE', 'défaire']) {
      await choisir(b, MELODIE);
      const ici = await b.app.page<string>(`JSON.stringify(${A}.projet.pistes[${MELODIE}].pas)`);
      await b.cliquer('IDEA');
      expect(await essai(b), partir).toBe(true);
      if (partir === 'TYPE') await b.auMenu(`ligne ${await b.app.page<number>(`${ICI}.bureau.place`)}`, partir);
      else await b.cliquer(partir);
      await b.attendre('elle est rendue', `${A}.essai === null`);
      expect(await b.app.page(`JSON.stringify(${A}.projet.pistes[${MELODIE}].pas)`), partir).toBe(ici);
      await b.frapper('Escape');
    }
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[nom].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(`harmonie-photos-${nom}`, TAILLES[nom], { finesse: 2 });
      await choisir(b, ACCORDS);
      await b.cliquer('accord 2');
      await dansLaGamme(b);
      await b.cliquer('degré 6');
      await photo(b, `degre-${nom}`);
      await b.cliquer('réglage accord.renversement');
      await photo(b, `accord-${nom}`);
      await b.cliquer('ANY CHORD');
      await b.cliquer('sorte m7');
      await photo(b, `tous-${nom}`);
      await rienDeTravers(b);
      await b.cliquer('la tonalité');
      await photo(b, `morceau-${nom}`);
      await rienDeTravers(b);
      await choisir(b, ARPEGE);
      await b.cliquer('PATTERN');
      await b.cliquer('réglage motif.sens');
      await photo(b, `motif-${nom}`);
      await choisir(b, MELODIE);
      await b.cliquer('PATTERN');
      await b.cliquer('IDEA');
      await photo(b, `idee-${nom}`);
      await rienDeTravers(b);
      await b.cliquer('BACK');
      await b.cliquer('accord 1');
      await dansLaGamme(b);
      await b.cliquer('degré 1');
      await b.cliquer('lecture');
      await b.attendre('elle avance', `${ICI}.battement.direct.pas > 2`);
      const premier = await rang(b, 0);
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = ${MESURER}(e);
        dit['en lecture'] = mesurer(() => {});
        dit['en réglant, en lecture'] = mesurer((i) => ${A}.regler({ tranche: 255, rang: ${premier}, id: 'accord.duree' }, 1 + (i % 16), 9e8));
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        return dit;
      })()`);
      writeFileSync(join(BUILD, '..', `bureau-harmonie-image-${nom}.txt`), `${s(cout)} ms, à ${TAILLES[nom].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      expect(cout['en réglant, en lecture']).toBeLessThan(16);
      await rienDeTravers(b);
    });
});
