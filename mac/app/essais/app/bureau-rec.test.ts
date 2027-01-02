// REC dans la nouvelle fenêtre du Mac (S614), sur COMPOSE (S834), devant le vrai moteur : une prise de quatre mesures, jouée à la souris dans la
// bande du bas, se rejoue comme on l'a faite, au pas près, et un seul « défaire » la retire ; un clavier branché s'écrit
// pareil ; ce qu'on tourne s'écrit pas après pas, à la souris et sans souris ; des gestes au hasard, REC allumé.
// Les lois sont celles de l'iPhone (bras-rec.test.ts). Le relevé : mac/build/bureau-rec.txt ; les photos :
// mac/build/bureau-photos/compose-rec-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglageDeScene, variationDeScene, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { auMorceauDe, projetNu, regle, s } from './parcours';

afterEach(toutFermer);

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-${nom}`), join(PHOTOS, `compose-${nom}.png`));
const A = `${ICI}.atelier`;
const [BASSE, MELODIE, KIT] = [1, 3, 4];
/** Une double croche y fait 250 ms : deux fois le temps de 120 à la noire. Ce qui se juge en pas reste le même, et une machine
 * lente (GitHub y a perdu 35 ms) n'en fait plus changer une note. */
const PAS_MS = 250;
const LENT = auMorceauDe('morceau.tempo', 15_000 / PAS_MS);
const REC = `[${ICI}.prise.allume, ${ICI}.prise.ouverte]`;
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);

/** Dans la page : où en est ce qu'on entend, à l'instant même, et une souris à l'heure près. « position » arrive par
 * à-coups : la plus en avance de la dernière demi-seconde est la plus vraie. */
const OUTILS = `(() => {
  const { magasin, ecran } = ${ICI};
  let zero = -Infinity, tempo = 120, vues = [];
  magasin.entendre((m) => {
    if (m.type !== 'position') return;
    if (m.lecture === 0) { zero = -Infinity; vues = []; return; }
    tempo = m.tempo;
    const t = performance.now();
    vues = [...vues.filter(([quand]) => t - quand < 500), [t, m.pas_morceau - t * tempo / 15000]];
    zero = Math.max(...vues.map(([, z]) => z));
  });
  window.ou = (t = performance.now()) => zero + t * tempo / 15000;
  window.jusqua = async (pas) => { while (!(window.ou() >= pas)) await new Promise((ok) => setTimeout(ok, 1)); };
  /** Tient la note qu'on vient de jouer jusqu'à cet instant ; rend où REC l'a retenue, et où en était alors l'instant t. On
   * attend qu'elle arrive, sans compter de temps : elle revient du moteur, plus ou moins vite. */
  const retenues = new Set();
  window.tenir = async (fin, t = performance.now()) => {
    let n, la = NaN;
    while (!(window.ou() >= fin) || (n === undefined && window.ou() < fin + 4)) {
      if (n === undefined && (n = ${ICI}.prise.tenues.find((x) => !retenues.has(x))) !== undefined) { retenues.add(n); la = window.ou(t); }
      await new Promise((ok) => setTimeout(ok, 1));
    }
    return n === undefined ? null : [n.debut, la];
  };
  const SANS = { maj: false, alt: false, cmd: false };
  window.appuyer = (nom, dx = 0.5, dy = 0.85) => {
    const q = ecran.cibles.findLast((x) => x.nom === nom);
    if (!q) throw new Error('pas de ' + nom + ' : ' + ecran.cibles.map((x) => x.nom).join(', '));
    ecran.souris.appuyer(q.x + q.l * dx, q.y + q.h * dy, performance.now(), SANS, false);
    return { lever: () => ecran.souris.lacher(false), bouger: (x, y) => ecran.souris.bouger(q.x + q.l * x, q.y + q.h * y, SANS) };
  };
})()`;
async function ouvrir(nom: string, projet: Projet, tranche: number): Promise<BureauOuvert> {
  const b = await ouvrirLeBureau(nom, TAILLES.portable, { projet, lieu: 'compose' });
  await b.app.page(OUTILS);
  await b.app.page(`void ${ICI}.bureau.choisir(${tranche})`);
  await b.image();
  return b;
}

interface Voulue {
  pas: number;
  /** La combientième blanche de la bande. */
  touche: number;
  duree: number;
  ecart: number;
  fin: number;
}
/** Quatre mesures : une trentaine de notes, la main jusqu'à trois dixièmes de pas devant ou derrière. */
function laPhrase(): Voulue[] {
  const l: Omit<Voulue, 'fin'>[] = [];
  for (let i = 0, pas = 0; pas < 64; i++) {
    const duree = [1, 2, 1, 3][i % 4] ?? 1;
    l.push({ pas, touche: [0, 4, 2, 7][(i * 3) % 4] ?? 0, duree, ecart: [0, 0.28, -0.3, 0.15, -0.22][i % 5] ?? 0 });
    pas += duree + (i % 3 === 0 ? 1 : 0);
  }
  return l
    .filter((x) => x.pas + x.duree <= 64)
    .map((x, i) => {
      const suite = l[i + 1];
      const debut = x.pas + x.ecart;
      const libre = Math.min(debut + x.duree - 0.25, suite === undefined ? 99 : suite.pas + suite.ecart - 0.08) - debut;
      // Une durée franche, à un quart de pas d'un compte rond : deux notes tombaient à six millisecondes de la limite entre
      // deux durées, moins d'un bloc de son, et leur longueur se jouait à pile ou face.
      const reste = libre % 1;
      const tenue = libre > 1 && reste > 0.25 && reste < 0.75 ? Math.floor(libre) + 0.25 : libre;
      return { ...x, fin: debut + tenue, duree: Math.max(Math.round(tenue), 1) };
    });
}
const BLANCHES = [0, 2, 4, 5, 7, 9, 11, 12];
const sansAccord = [regle(MELODIE, 'motif.suit', 0), regle(MELODIE, 'motif.sens', 5)];

describe('une prise', () => {
  it('quatre mesures jouées dans la bande du bas se rejouent au pas près ; un seul « défaire » la retire', async () => {
    // Un son qui tient, et s'arrête net au lâcher : ce qu'on relève est la note, pas sa traîne.
    const net = [regle(MELODIE, 'env_ampli.maintien', 100), regle(MELODIE, 'env_ampli.relache', 1)];
    const b = await ouvrir('bureau-rec', projetNu(LENT, regle(MELODIE, 'motif.longueur', 64), ...sansAccord, ...net), MELODIE); // prettier-ignore
    const neuf = await morceau(b);
    const phrase = laPhrase();
    const base = await b.app.page<number>(`${ICI}.touches.premiere(${MELODIE})`);
    // À l'arrêt, REC attend : rien ne s'écrit.
    await b.cliquer('REC');
    expect(await b.app.page(REC)).toEqual([true, false]);
    await photo(b, 'rec-attend');
    await b.cliquer('lecture');
    await b.attendre('la prise', `${ICI}.prise.ouverte`);
    await b.app.page(`void (window.releves = [], window.entres = {}, ${ICI}.magasin.entendre((m) => {
      if (m.type === 'position') {
        window.dite = m.pas_morceau;
        ${A}.projet.pistes[${MELODIE}].pas.forEach((x, k) => { if (x.reglages['pas.actif']) window.entres[k] ??= m.pas_morceau; });
      }
      if (m.type === 'niveaux') {
        window.releves.push([window.avant ?? window.dite, window.dite, m.tranches[${MELODIE}].crete_g]);
        window.avant = window.dite;
      } }))`);
    // On joue au second tour : le premier laisse la montre se caler.
    const erreurs = await b.app.page<number[]>(`(async () => {
      const blanches = ${ICI}.ecran.cibles.filter((q) => /^touche [A-G]-?\\d$/.test(q.nom)).map((q) => q.nom);
      const erreurs = [];
      for (const x of ${s(phrase)}) {
        await window.jusqua(64 + x.pas + x.ecart);
        const t = performance.now(), d = window.appuyer(blanches[x.touche]);
        // Ce que REC a retenu de l'instant du toucher, contre l'instant lui-même.
        const n = await window.tenir(64 + x.fin, t);
        d.lever();
        if (n) erreurs.push(n);
      }
      await window.jusqua(129.5);
      return erreurs.map(([dit, vrai]) => (dit - vrai) * ${PAS_MS});
    })()`);
    await photo(b, 'rec-ecrit');
    // La grille est allée chercher ce qu'on a joué : la recadrer ne la bougerait plus.
    const haut = `${ICI}.ecriture.hauts[${MELODIE}]`;
    const vu = await b.app.page<number>(haut);
    await b.app.page(`(${ICI}.ecriture.recadrer(), null)`);
    await b.image();
    expect(await b.app.page(haut)).toBe(vu);
    await b.cliquer('REC');
    expect(await b.app.page(REC)).toEqual([false, false]);
    const ecrits = await b.app.page(`${A}.projet.pistes[${MELODIE}].pas.flatMap(({ reglages: r }, pas) => r['pas.actif']
      ? [{ pas, note: r['pas.note'] ?? 60, duree: r['pas.duree'] ?? 1 }] : [])`);
    expect(ecrits).toEqual(
      phrase.map(({ pas, touche, duree }) => ({ pas, note: base + (BLANCHES[touche] ?? 0), duree })),
    );
    // Une note jouée en avance n'entre au morceau qu'une fois son pas passé.
    const entres = await b.app.page<Record<string, number>>('window.entres');
    for (const { pas } of phrase) expect(entres[pas], `pas ${pas}, écrit`).toBeGreaterThan(64 + pas);

    // Le tour d'après, le moteur la rejoue : du son sur les pas joués, du silence ailleurs (la méthode de bras-rec.test.ts).
    await b.attendre('le tour rejoué', 'window.ou() > 193', 40_000);
    const rejoue = JSON.parse(await b.app.page<string>('JSON.stringify(window.releves.filter((x) => x[0] !== undefined))')) as [number, number, number][]; // prettier-ignore
    const muets = { tous: 0, vus: 0 };
    for (let k = 2; k < 64; k++) {
      const releves = rejoue.filter(([x, y]) => x >= 128.1 + k && y < 128.85 + k).map(([, , db]) => db);
      if (phrase.some((x) => k >= x.pas && k < x.pas + x.duree)) {
        const l = releves.length > 0 ? releves : rejoue.filter(([x, y]) => x < 129 + k && y > 128 + k).map(([, , db]) => db); // prettier-ignore
        expect(Math.max(-120, ...l), `pas ${k}, joué`).toBeGreaterThan(-40);
      } else {
        muets.tous++;
        if (releves.length > 0) muets.vus++;
        expect(Math.max(-120, ...releves), `pas ${k}, muet`).toBeLessThan(-50);
      }
    }
    expect(muets.vus, `${muets.vus} pas muets relevés sur ${muets.tous}`).toBeGreaterThan(muets.tous / 2);
    await b.cliquer('lecture');
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
    const tri = erreurs.map(Math.abs).sort((x, y) => x - y);
    writeFileSync(join(BUILD, 'bureau-rec.txt'), `${erreurs.length} notes ; de l'appui à l'heure que REC retient : médiane ${tri[tri.length >> 1]?.toFixed(1)} ms, pire ${tri.at(-1)?.toFixed(1)} ms ; un pas fait ${PAS_MS} ms\n`); // prettier-ignore
    expect(tri).toHaveLength(phrase.length);
    expect(tri.at(-1)).toBeLessThan(30);
    expect(await b.plaintes()).toEqual([]);
  });

  it('REC libre, choisi dans les réglages : la prise garde l’avance et le retard de chaque note, à 3 ms', async () => {
    const b = await ouvrir(
      'bureau-rec-libre',
      projetNu(LENT, regle(MELODIE, 'motif.longueur', 64), ...sansAccord),
      MELODIE,
    );
    await b.app.demander({ faire: 'menu', id: 'reglages' });
    await b.attendre('la feuille', `${ICI}.bureau.feuille === 'reglages'`);
    await b.cliquer('onglet horloge');
    for (const nom of ['CLICK oui', 'COUNT IN oui', 'REC non']) await b.cliquer(nom);
    const M = `${ICI}.metronome`;
    expect(await b.app.page(`[${M}.clic, ${M}.decompte, ${M}.libre]`)).toEqual([true, true, true]);
    await photo(b, 'rec-reglages');
    await b.cliquer('DONE');
    await b.app.page(`void (${M}.clic = false, ${M}.decompte = false)`);
    const phrase = laPhrase().filter((x) => x.pas < 16);
    await b.cliquer('REC');
    await b.cliquer('lecture');
    await b.attendre('la prise', `${ICI}.prise.ouverte`);
    const retenus = await b.app.page<number[]>(`(async () => {
      const blanches = ${ICI}.ecran.cibles.filter((q) => /^touche [A-G]-?\\d$/.test(q.nom)).map((q) => q.nom);
      const retenus = [];
      for (const x of ${s(phrase)}) {
        await window.jusqua(64 + x.pas + x.ecart);
        const d = window.appuyer(blanches[x.touche]);
        const n = await window.tenir(64 + x.fin);
        d.lever();
        if (n) retenus.push(n[0]);
      }
      await window.jusqua(96);
      return retenus;
    })()`);
    await b.cliquer('lecture');
    const ecrits = await b.app.page<
      [number, number][]
    >(`${A}.projet.pistes[${MELODIE}].pas.flatMap(({ reglages: r }, pas) =>
      r['pas.actif'] ? [[pas, r['pas.decalage'] ?? 0]] : [])`);
    expect(ecrits.map(([pas]) => pas)).toEqual(phrase.map((x) => x.pas));
    expect(retenus).toHaveLength(phrase.length);
    // Où le moteur rejouera chaque note, contre l'instant retenu du doigt.
    for (const [i, [pas, ms]] of ecrits.entries())
      expect(Math.abs((64 + pas) * PAS_MS + ms - (retenus[i] ?? 0) * PAS_MS), `note ${i}`).toBeLessThan(3);
    expect(ecrits.filter(([, ms]) => ms < -15).length).toBeGreaterThan(0);
    expect(ecrits.filter(([, ms]) => ms > 15).length).toBeGreaterThan(0);
    expect(await b.plaintes()).toEqual([]);
  });

  it('un clavier branché s’écrit pareil ; une section prise pendant la prise prend la suite ; l’arrêt ferme la prise', async () => {
    // Deux sections : la première joue la lettre A, la seconde la lettre C (les pas 32 à 47).
    const [joue, lettre] = [reglageDeScene(MELODIE), variationDeScene(MELODIE)];
    if (joue === null || lettre === null) throw new Error('pas un bras');
    const deux = [
      auMorceauDe('morceau.nb_scenes', 2),
      ...[0, 1].map((k) => auMorceauDe(joue, 1, k)),
      auMorceauDe(lettre, 1, 0),
      auMorceauDe(lettre, 3, 1),
    ];
    const b = await ouvrir('bureau-rec-clavier', projetNu(LENT, ...sansAccord, ...deux), MELODIE);
    const neuf = await morceau(b);
    await b.cliquer('REC');
    await b.cliquer('lecture');
    // Ce que le moteur dit d'une note jouée ailleurs qu'ici.
    const jouer = (pas: number, note: number): Promise<unknown> =>
      b.app.page(`(async () => {
        await window.jusqua(${pas});
        const dire = (velocite) => { const m = { type: 'note_jouee', tranche: ${MELODIE}, note: ${note}, velocite, midi: 1, lecture: 1, pas_morceau: window.ou() }; ${A}.prises.prendre(m); };
        dire(90); await window.jusqua(${pas + 0.5}); dire(0);
      })()`);
    await jouer(20, 62);
    await b.cliquer('section 1');
    // Un rien avant la mesure : c'est déjà le premier pas de la section, sa lettre C.
    await jouer(31.75, 64);
    await jouer(37, 65);
    await b.cliquer('lecture');
    await b.attendre('fermée', `!${ICI}.prise.ouverte && !${ICI}.prise.allume`);
    expect(
      await b.app.page(`${A}.projet.pistes[${MELODIE}].pas.flatMap((x, i) => (x.reglages['pas.actif'] ? [[i, x.reglages['pas.note']]] : []))`), // prettier-ignore
    ).toEqual([[4, 62], [32, 64], [37, 65]]); // prettier-ignore
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(await b.plaintes()).toEqual([]);
  });

  it('un kit à la souris, un fût par frappe ; ce qu’on tourne s’écrit pas après pas, et le son revient où il était', async () => {
    const pas = Array.from({ length: 16 }, (_, k) => regle(BASSE, 'pas.actif', 1, k));
    const b = await ouvrir('bureau-rec-regler', projetNu(LENT, regle(BASSE, 'tranche.volume', -6), regle(KIT, 'frappe.actif', 1, 0), ...pas), KIT); // prettier-ignore
    const neuf = await morceau(b);
    await b.cliquer('REC');
    await b.cliquer('lecture');
    await b.app.page(`(async () => {
      for (const [pas, f] of [[20.2, 3], [24, 2], [27.8, 3], [34.9, 5]]) {
        await window.jusqua(pas);
        const d = window.appuyer('jouer le fût ' + f);
        await window.jusqua(pas + 0.4);
        d.lever();
      }
      await window.jusqua(37);
    })()`);
    await photo(b, 'rec-kit');
    const frappes = await b.app.page<number[][]>(`${A}.projet.pistes[${KIT}].futs.map((f) => f.frappes.flatMap((x, i) => (x.reglages['frappe.actif'] ? [i] : [])))`); // prettier-ignore
    expect([frappes[0], frappes[1], frappes[2], frappes[4]]).toEqual([[0], [8], [4, 12], [3]]);
    // Le filtre de la basse, sans souris, comme un bouton branché.
    await b.app.page(`void ${ICI}.bureau.choisir(${BASSE})`);
    await b.image();
    const verrous = `${A}.projet.pistes[${BASSE}].pas.map((x) => x.verrous['filtre1.coupure'] ?? null)`;
    const avant = await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
    const vus = await b.app.page<[number, number][]>(`(async () => {
      const vus = [], a = { tranche: ${BASSE}, rang: 0, id: 'filtre1.coupure' };
      await window.jusqua(66.3);
      while (window.ou() < 74.4) {
        ${A}.regler(a, Math.round(300 + 400 * (window.ou() - 66.3)), 77_000_001);
        vus.push([window.ou(), ${A}.valeur(a)]);
        await new Promise((ok) => setTimeout(ok, 8));
      }
      await window.jusqua(80);
      return vus;
    })()`);
    const lus = await b.app.page<(number | null)[]>(verrous);
    for (let k = 3; k <= 10; k++) {
      const alors = vus.filter(([x]) => x > 64 + k - 0.7 && x < 64 + k + 0.7).map(([, v]) => v);
      expect(lus[k], `pas ${k}`).toBeGreaterThanOrEqual(Math.min(...alors) * 0.99);
      expect(lus[k], `pas ${k}`).toBeLessThanOrEqual(Math.max(...alors) * 1.01);
    }
    expect(lus[1]).toBeNull();
    // Le silence l'a lâché : le son est revenu.
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBe(avant);
    // À la souris : la première ligne du panneau de droite. Tenue sans bouger, elle écrit encore ; levée, c'est fini.
    const tire = await b.app.page<{ id: string; pas: number[] }>(`(async () => {
      const { ecran } = ${ICI}, q = ecran.cibles.find((x) => x.nom.startsWith('réglage ') && x.x > ecran.place.droite.x);
      const lus = () => ${A}.projet.pistes[${BASSE}].pas.map((x) => Object.keys(x.verrous).filter((c) => c !== 'filtre1.coupure').length);
      await window.jusqua(84.3);
      const d = window.appuyer(q.nom, 0.5, 0.5);
      d.bouger(0.3, 0.5); d.bouger(-0.1, 0.5);
      await window.jusqua(91.4);
      d.lever();
      await window.jusqua(95.5);
      return { id: q.nom, pas: lus().flatMap((n, k) => (n > 0 ? [k] : [])) };
    })()`);
    expect(tire.pas, tire.id).toEqual([5, 6, 7, 8, 9, 10, 11]);
    await b.cliquer('REC');
    await b.cliquer('lecture');
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(await b.plaintes()).toEqual([]);
  });
});

const RAMENER = `void (window.ramener ??= setInterval(() => { const { bureau } = ${ICI}; if (bureau.lieu !== 'compose') bureau.aller('compose'); }, 0))`;

describe('des gestes au hasard, REC allumé', () => {
  it('quatre mille, sans erreur ; et tout défaire rend le morceau de départ', async () => {
    const b = await ouvrirLeBureau('bureau-rec-hasard', TAILLES.portable, { lieu: 'compose' });
    // La barre n'a pas encore COMPOSE : les gestes au hasard en sortent, on y revient.
    await b.app.page(RAMENER);
    const de = await morceau(b);
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 81);
    for (let i = 0; i < 2; i++) {
      await b.app.page(`void (${ICI}.prise.allume || ${ICI}.prise.basculer(), ${A}.joue || ${A}.lire())`);
      const r = await b.app.page<Bilan>(hasard(graine + i, 2000));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
    }
    await b.app.page(
      `(() => { ${A}.arreter(); ${ICI}.prise.fermer(); for (let n = 0; n < 20000 && ${A}.aAnnuler !== null; n++) ${A}.annuler(); })()`,
    );
    expect((await morceau(b)) === de).toBe(true);
    expect(await b.plaintes()).toEqual([]);
  });
});
