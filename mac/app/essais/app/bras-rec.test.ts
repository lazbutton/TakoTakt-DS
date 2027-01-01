// REC de l'iPhone debout devant le vrai moteur (S523) : une prise de quatre mesures, notes et réglages, se rejoue comme on
// l'a faite, et un seul « défaire » la retire ; l'erreur d'un toucher, en millisecondes ; une variation lancée pendant la
// prise ; ce qui la ferme ; quatre mille gestes au hasard, REC allumé. Le relevé : mac/build/bras-rec.txt ; les photos :
// mac/build/bras-photos/rec-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import type { Projet } from '../../src/modele';
import {
  ETAT,
  hasard,
  IPHONES,
  ouvrirLesBras,
  plaintes,
  toutFermerLesCoques,
  type Bilan,
  type BrasOuverts,
} from './bras';
import { auMorceauDe, projetNu, regle, s } from './parcours';

afterEach(toutFermerLesCoques);

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
mkdirSync(join(BUILD, 'bras-photos'), { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(BUILD, 'bras-photos', `rec-${nom}.png`));
const A = `${ETAT}.atelier`;
const [BASSE, MELODIE, KIT] = [1, 3, 4];
/** Une double croche y fait 250 ms : deux fois le temps de 120 à la noire. Ce qui se juge en pas reste le même, et une machine
 * lente (GitHub y a perdu 35 ms) n'en fait plus changer une note. */
const PAS_MS = 250;
const LENT = auMorceauDe('morceau.tempo', 15_000 / PAS_MS);
const projet = (b: BrasOuverts): Promise<string> =>
  // Sans ce que l'écran garde (l'onglet) : enregistrer le note, et ce n'est pas du morceau.
  b.page(`JSON.stringify({ ...${A}.projet, ecran: null }, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);

/** Dans la page : où en est ce qu'on entend, à l'instant même. « position » arrive par à-coups, avec un retard qui varie :
 * la plus en avance de la dernière demi-seconde est la plus vraie. (Pas de toutes : le moteur d'essai n'a pas de carte,
 * et prend du retard quand la machine est chargée.) */
const OUTILS_REC = `(() => {
  const { magasin, ecran, rec } = ${ETAT};
  let zero = -Infinity, tempo = 120, vues = [];
  magasin.entendre((m) => {
    if (m.type !== 'position') return;
    if (m.lecture === 0) { zero = -Infinity; vues = []; return; }
    tempo = m.tempo;
    const t = performance.now();
    vues = [...vues.filter(([quand]) => t - quand < 500), [t, m.pas_morceau - t * tempo / 15000]];
    zero = Math.max(...vues.map(([, z]) => z));
  });
  window.ici = (t = performance.now()) => zero + t * tempo / 15000;
  /** Attend cet instant du morceau. */
  window.jusqua = async (pas) => { while (!(window.ici() >= pas)) await new Promise((ok) => setTimeout(ok, 1)); };
  /** Tient la note qu'on vient de jouer jusqu'à cet instant ; rend où REC l'a retenue, et où en était alors l'instant t. On
   * attend qu'elle arrive, sans compter de temps : elle revient du moteur, plus ou moins vite. */
  const retenues = new Set();
  window.tenir = async (fin, t = performance.now()) => {
    let n, la = NaN;
    while (!(window.ici() >= fin) || (n === undefined && window.ici() < fin + 4)) {
      if (n === undefined && (n = ${ETAT}.rec.tenues.find((x) => !retenues.has(x))) !== undefined) { retenues.add(n); la = window.ici(t); }
      await new Promise((ok) => setTimeout(ok, 1));
    }
    return n === undefined ? null : [n.debut, la];
  };
  const canal = new Map(); let n = 100;
  /** Pose un doigt sur cette cible, comme le ferait la page ; rend de quoi le lever. */
  window.poser = (nom, dx = 0.5, dy = 0.8) => {
    const q = ecran.cibles.findLast((x) => x.nom === nom), id = n++;
    if (!q) throw new Error('pas de ' + nom + ' : ' + ecran.cibles.map((x) => x.nom).join(', '));
    rec.toucher(performance.now());
    ecran.doigts.poser(id, q.x + q.l * dx, q.y + q.h * dy);
    return { lever: () => ecran.doigts.lever(id), bouger: (x, y) => ecran.doigts.bouger(id, q.x + q.l * x, q.y + q.h * y) };
  };
})()`;

async function ouvrir(nom: string, p: Projet, tranche: number, onglet = 'steps'): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, IPHONES.pro, { projet: p });
  await b.page(OUTILS_REC);
  await b.page(`${ETAT}.bras.choisir(${tranche})`);
  await b.toucher(`onglet ${onglet}`);
  return b;
}

/** Ce qu'on joue : le pas voulu, la touche, combien de pas on la tient ; et de combien le doigt se trompe. */
interface Voulue {
  pas: number;
  note: string;
  duree: number;
  ecart: number;
  /** Quand le doigt se lève. */
  fin: number;
}
const GAMME = ['C', 'D', 'E', 'G'];
/** Quatre mesures : une trentaine de notes, le doigt jusqu'à trois dixièmes de pas devant ou derrière. */
function laPhrase(octave: string): Voulue[] {
  const l: Omit<Voulue, 'fin'>[] = [];
  for (let i = 0, pas = 0; pas < 64; i++) {
    const duree = [1, 2, 1, 3][i % 4] ?? 1;
    l.push({ pas, note: `${GAMME[(i * 3) % 4]}${octave}`, duree, ecart: [0, 0.28, -0.3, 0.15, -0.22][i % 5] ?? 0 });
    pas += duree + (i % 3 === 0 ? 1 : 0);
  }
  // Le doigt se lève avant la suivante, qui peut être en avance : la note dure ce qu'on l'a vraiment tenue.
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

describe('une prise', () => {
  it('quatre mesures de notes se rejouent au pas près, sans se doubler ; un seul « défaire » la retire', async () => {
    // Un son qui tient, et s'arrête net au lâcher : ce qu'on relève est la note, pas sa traîne.
    const net = [regle(MELODIE, 'env_ampli.maintien', 100), regle(MELODIE, 'env_ampli.relache', 1)];
    const vide = projetNu(LENT, regle(MELODIE, 'motif.longueur', 64), regle(MELODIE, 'motif.suit', 0), regle(MELODIE, 'motif.sens', 5), ...net); // prettier-ignore
    const b = await ouvrir('rec-notes', vide, MELODIE, 'sound');
    const neuf = await projet(b);
    const octave = await b.page<string>(`${ETAT}.ecran.cibles.find((q) => /^touche C\\d$/.test(q.nom)).nom.slice(8)`);
    const phrase = laPhrase(octave);

    // À l'arrêt, REC attend : rien ne s'écrit.
    await b.toucher('REC');
    expect(await b.page(`[${ETAT}.rec.allume, ${ETAT}.rec.ouverte]`)).toEqual([true, false]);
    await photo(b, 'attend');
    await b.toucher('lecture');
    await b.attendre('la prise', `${ETAT}.rec.ouverte`);
    // On joue au second tour : le premier laisse la montre se caler. Ce que le moteur dit de la piste, trente fois par
    // seconde : sa crête depuis la fois d'avant, sans la descente douce de l'écran. À l'heure du moteur, qui dit sa
    // position juste avant : la montre de la page a jusqu'à un demi-pas d'avance sur lui quand la machine est chargée.
    // Et à quelle position chaque pas est entré au morceau.
    await b.page(`void (window.releves = [], window.entres = {}, ${ETAT}.magasin.entendre((m) => {
      if (m.type === 'position') {
        window.dite = m.pas_morceau;
        ${A}.projet.pistes[${MELODIE}].pas.forEach((x, k) => { if (x.reglages['pas.actif']) window.entres[k] ??= m.pas_morceau; });
      }
      if (m.type === 'niveaux') {
        window.releves.push([window.avant ?? window.dite, window.dite, m.tranches[${MELODIE}].crete_g]);
        window.avant = window.dite;
      } }))`);
    const erreurs = await b.page<number[]>(`(async () => {
      const erreurs = [], tours = [];
      for (const x of ${s(phrase)}) {
        await window.jusqua(64 + x.pas + x.ecart);
        const t = performance.now(), d = window.poser('touche ' + x.note);
        tours.push([t, x]);
        // Ce que REC a retenu de l'instant du toucher, contre l'instant lui-même.
        const n = await window.tenir(64 + x.fin, t);
        d.lever();
        if (n) erreurs.push(n);
      }
      await window.jusqua(129.5);
      return erreurs.map(([dit, vrai]) => (dit - vrai) * ${PAS_MS});
    })()`);
    await photo(b, 'ecrit');
    await b.toucher('REC');
    expect(await b.page(`[${ETAT}.rec.allume, ${ETAT}.rec.ouverte]`)).toEqual([false, false]);

    const ecrits = await b.page<{ pas: number; note: string; duree: number }[]>(`(() => {
      const nom = (n) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 2);
      return ${A}.projet.pistes[${MELODIE}].pas.flatMap(({ reglages: r }, pas) => r['pas.actif']
        ? [{ pas, note: nom(r['pas.note'] ?? 60), duree: r['pas.duree'] ?? 1 }] : []);
    })()`);
    expect(ecrits).toEqual(phrase.map(({ pas, note, duree }) => ({ pas, note, duree })));

    // Une note jouée en avance n'entre au morceau qu'une fois son pas passé : le moteur, sinon, la rejouerait dans la
    // foulée. Cela ne s'entend pas à coup sûr (le doigt qui se lève coupe les deux) : on le lit au morceau.
    const entres = await b.page<Record<string, number>>('window.entres');
    expect(phrase.filter((x) => x.ecart < -0.2).length).toBeGreaterThan(3);
    for (const { pas } of phrase) expect(entres[pas], `pas ${pas}, écrit`).toBeGreaterThan(64 + pas);

    // Le tour d'après, le moteur la rejoue : du son sur les pas joués, du silence ailleurs. Un relevé dit la crête depuis le
    // précédent, donc de sa position à la sienne : quand le moteur prend du retard, cela peut faire plus d'un pas. Un pas
    // muet ne se juge que sur ceux qui tiennent dedans, passé le lâcher de la note d'avant ; un pas joué, de même s'il y en a.
    // Et un peu avant sa fin : une piste se mesure avant le retard du général, sa crête a donc quelques millisecondes
    // d'avance sur la position (six centièmes de pas, relevés), et la note d'après s'y verrait.
    await b.attendre('le tour rejoué', 'window.ici() > 193', 40_000);
    const rejoue = await b.page<[number, number, number][]>('window.releves');
    const dans = (de: number, a: number): number[] => rejoue.filter(([x, y]) => x >= 128 + de && y < 128 + a).map(([, , db]) => db); // prettier-ignore
    const surtout = (k: number): number[] =>
      rejoue.filter(([x, y]) => x < 129 + k && y > 128 + k).map(([, , db]) => db);
    const muets = { tous: 0, vus: 0 };
    for (let k = 2; k < 64; k++) {
      const releves = dans(k + 0.1, k + 0.85);
      if (phrase.some((x) => k >= x.pas && k < x.pas + x.duree))
        expect(Math.max(-120, ...(releves.length > 0 ? releves : surtout(k))), `pas ${k}, joué`).toBeGreaterThan(-40);
      else {
        muets.tous++;
        if (releves.length > 0) muets.vus++;
        expect(Math.max(-120, ...releves), `pas ${k}, muet`).toBeLessThan(-50);
      }
    }
    // Sans quoi l'essai passerait sans avoir rien regardé.
    expect(muets.vus, `${muets.vus} pas muets relevés sur ${muets.tous}`).toBeGreaterThan(muets.tous / 2);
    await b.toucher('lecture');
    await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);

    const tri = erreurs.map(Math.abs).sort((x, y) => x - y);
    const dit = `${erreurs.length} touchers ; de l'heure du doigt à celle que REC retient : médiane ${tri[tri.length >> 1]?.toFixed(1)} ms, pire ${tri.at(-1)?.toFixed(1)} ms ; un pas fait ${PAS_MS} ms`;
    writeFileSync(join(BUILD, 'bras-rec.txt'), `${dit}\n`);
    expect(tri).toHaveLength(phrase.length);
    expect(tri.at(-1)).toBeLessThan(30);
    expect(plaintes(b)).toEqual([]);
  });

  it('REC libre, le clic et le décompte s’allument dans SETTINGS ; libre, la prise rend ce qu’on a joué à 3 ms', async () => {
    const vide = projetNu(LENT, regle(MELODIE, 'motif.longueur', 64), regle(MELODIE, 'motif.suit', 0), regle(MELODIE, 'motif.sens', 5)); // prettier-ignore
    const b = await ouvrir('rec-libre', vide, MELODIE, 'sound');
    await b.toucher('le morceau');
    await b.toucher('SETTINGS');
    for (const quoi of ['clic', 'decompte', 'libre']) await b.toucher(`réglage prise.${quoi}`);
    const metronome = `${ETAT}.metronome`;
    expect(await b.page(`[${metronome}.clic, ${metronome}.decompte, ${metronome}.libre]`)).toEqual([true, true, true]);
    await photo(b, 'settings');
    await b.toucher('BACK');
    await b.toucher('DONE');

    // Le décompte : une mesure comptée de 4 à 1, la lecture tenue sur son premier pas.
    await b.page(`void (window.comptes = [], ${ETAT}.magasin.entendre((m) => {
      if (m.type === 'tours' && m.decompte !== window.comptes.at(-1)?.[0]) window.comptes.push([m.decompte, ${ETAT}.magasin.position?.pas_morceau ?? 0]);
    }))`);
    await b.toucher('lecture');
    await b.attendre('le départ', `${ETAT}.magasin.position?.pas_morceau > 1`, 10_000);
    const comptes = await b.page<[number, number][]>('window.comptes');
    expect(comptes.map(([n]) => n).slice(0, 5)).toEqual([4, 3, 2, 1, 0]);
    expect(Math.max(...comptes.slice(0, 4).map(([, pas]) => pas))).toBe(0);
    await b.toucher('lecture');
    // L'arrêt arrivé : il refermerait la prise qu'un REC aussitôt touché ouvre.
    await b.attendre('l’arrêt', `${ETAT}.magasin.position?.lecture === 0`);
    await b.page(`void (${ETAT}.metronome.decompte = false, ${ETAT}.metronome.clic = false)`);

    const octave = await b.page<string>(`${ETAT}.ecran.cibles.find((q) => /^touche C\\d$/.test(q.nom)).nom.slice(8)`);
    // Huit notes, chacune devant ou derrière son pas.
    const phrase = laPhrase(octave).filter((x) => x.pas < 16);
    await b.toucher('REC');
    await b.toucher('lecture');
    await b.attendre('la prise', `${ETAT}.rec.ouverte`);
    const retenus = await b.page<number[]>(`(async () => {
      const retenus = [];
      for (const x of ${s(phrase)}) {
        await window.jusqua(64 + x.pas + x.ecart);
        const d = window.poser('touche ' + x.note);
        const n = await window.tenir(64 + x.fin);
        d.lever();
        if (n) retenus.push(n[0]);
      }
      await window.jusqua(96);
      return retenus;
    })()`);
    await b.toucher('lecture');
    const ecrits = await b.page<
      [number, number][]
    >(`${A}.projet.pistes[${MELODIE}].pas.flatMap(({ reglages: r }, pas) =>
      r['pas.actif'] ? [[pas, r['pas.decalage'] ?? 0]] : [])`);
    expect(ecrits.map(([pas]) => pas)).toEqual(phrase.map((x) => x.pas));
    expect(retenus).toHaveLength(phrase.length);
    // Où le moteur rejouera chaque note, contre l'instant retenu du doigt.
    const ecarts = ecrits.map(([pas, ms], i) => (64 + pas) * PAS_MS + ms - (retenus[i] ?? 0) * PAS_MS);
    for (const e of ecarts) expect(Math.abs(e)).toBeLessThan(3);
    // Et ce n'est pas la grille : les doigts en avance et en retard le sont restés.
    expect(ecrits.filter(([, ms]) => ms < -15).length).toBeGreaterThan(0);
    expect(ecrits.filter(([, ms]) => ms > 15).length).toBeGreaterThan(0);
    await b.toucher('défaire');
    expect(await b.page(`${A}.projet.pistes[${MELODIE}].pas.filter((x) => x.reglages['pas.actif']).length`)).toBe(0);
    expect(plaintes(b)).toEqual([]);
  });

  it('ce qu’on tourne s’écrit pas après pas, et le son revient où il était', async () => {
    const pas = Array.from({ length: 16 }, (_, k) => regle(BASSE, 'pas.actif', 1, k));
    // Un vieux verrou, sur le chemin : la prise l'écrase. Un autre, plus loin : il reste.
    const p = projetNu(
      LENT,
      regle(BASSE, 'osc1.onde', 0),
      regle(BASSE, 'filtre1.coupure', 200),
      regle(BASSE, 'motif.longueur', 64),
      ...pas, // prettier-ignore
      { op: 'verrouiller', tranche: BASSE, pas: 20, cible: 'filtre1.coupure', valeur: 60 },
      { op: 'verrouiller', tranche: BASSE, pas: 50, cible: 'filtre1.coupure', valeur: 70 },
    );
    const b = await ouvrir('rec-reglages', p, BASSE, 'sound');
    await b.toucher('groupe filtre');
    const neuf = await projet(b);
    await b.toucher('lecture');
    await b.toucher('REC');
    // Du pas 8 au pas 32 du second tour, un doigt traverse le dessin.
    const vus = await b.page<[number, number][]>(`(async () => {
      const vus = [], a = { tranche: ${BASSE}, rang: 0, id: 'filtre1.coupure' };
      await window.jusqua(72.3);
      const d = window.poser('dessin', 0.02, 0.5);
      while (window.ici() < 96.4) {
        d.bouger(0.02 + (0.9 * (window.ici() - 72.3)) / 24, 0.5);
        vus.push([window.ici(), ${A}.valeur(a)]);
        await new Promise((ok) => setTimeout(ok, 8));
      }
      d.lever();
      await window.jusqua(98);
      return vus;
    })()`);
    await photo(b, 'tourne');
    await b.toucher('REC');
    await b.toucher('lecture');
    const verrous = await b.page<(number | null)[]>(`${A}.projet.pistes[${BASSE}].pas.map((x) => x.verrous['filtre1.coupure'] ?? null)`); // prettier-ignore
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBe(200);
    for (let k = 0; k < 64; k++) {
      if (k === 50) expect(verrous[k]).toBe(70);
      else if (k < 9 || k > 32) expect(verrous[k], `pas ${k}`).toBeNull();
      else {
        // La valeur qu'avait le son quand ce pas est passé, à un pas près.
        const alors = vus.filter(([p_]) => p_ > 64 + k - 0.6 && p_ < 64 + k + 0.6).map(([, v]) => v);
        expect(verrous[k], `pas ${k}`).toBeGreaterThanOrEqual(Math.min(...alors) * 0.999);
        expect(verrous[k], `pas ${k}`).toBeLessThanOrEqual(Math.max(...alors) * 1.001);
      }
    }
    await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('une lettre lancée pendant la prise : ce qu’on joue ensuite s’écrit chez elle', async () => {
    const b = await ouvrir('rec-lettre', projetNu(LENT, regle(MELODIE, 'motif.suit', 0), regle(MELODIE, 'motif.sens', 5)), MELODIE, 'sound'); // prettier-ignore
    await b.toucher('REC');
    await b.toucher('lecture');
    const touche = await b.page<string>(`${ETAT}.ecran.cibles.find((q) => /^touche C\\d$/.test(q.nom)).nom`);
    const jouer = (pas: number): Promise<unknown> =>
      b.page(`(async () => { await window.jusqua(${pas}); const d = window.poser(${s(touche)}); await window.jusqua(${pas + 0.5}); d.lever(); })()`); // prettier-ignore
    await jouer(20);
    await b.toucher('onglet steps');
    await b.toucher('variation C');
    await b.toucher('onglet sound');
    // Un rien avant la mesure : c'est déjà le premier pas de C.
    await jouer(31.75);
    await jouer(37);
    await b.toucher('REC');
    await b.toucher('lecture');
    expect(await b.page(`${A}.projet.pistes[${MELODIE}].pas.flatMap((x, i) => (x.reglages['pas.actif'] ? [i] : []))`)).toEqual([4, 32, 37]); // prettier-ignore
  });

  it('un kit : deux pads ensemble, chacun à sa frappe ; la grille les montre', async () => {
    const b = await ouvrir('rec-kit', projetNu(LENT, regle(KIT, 'frappe.actif', 1, 0)), KIT);
    const neuf = await projet(b);
    await b.toucher('REC');
    await b.toucher('lecture');
    await b.page(`(async () => {
      for (const [pas, ...pads] of [[20.2, 'KICK', 'HAT'], [24, 'SNARE'], [27.8, 'HAT'], [34.9, 'CLAP']]) {
        await window.jusqua(pas);
        const doigts = pads.map((p) => window.poser('jouer ' + p));
        await window.jusqua(pas + 0.4);
        doigts.forEach((d) => d.lever());
      }
      await window.jusqua(37);
    })()`);
    await photo(b, 'kit');
    await b.toucher('REC');
    await b.toucher('lecture');
    const frappes = `${A}.projet.pistes[${KIT}].futs.map((f) => f.frappes.flatMap((x, i) => (x.reglages['frappe.actif'] ? [i] : [])))`;
    const noms = await b.page<string[]>(`${ETAT}.ecran.cibles.filter((q) => /^jouer /.test(q.nom)).map((q) => q.nom.slice(6))`); // prettier-ignore
    const lues = await b.page<number[][]>(frappes);
    const de = (nom: string): number[] | undefined => lues[noms.indexOf(nom)];
    expect([de('KICK'), de('SNARE'), de('HAT'), de('CLAP')]).toEqual([[0, 4], [8], [4, 12], [3]]);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('arrêter, passer derrière : la prise se ferme et reste', async () => {
    const b = await ouvrir('rec-ferme', projetNu(LENT, regle(MELODIE, 'motif.suit', 0), regle(MELODIE, 'motif.sens', 5)), MELODIE, 'sound'); // prettier-ignore
    const neuf = await projet(b);
    const touche = await b.page<string>(`${ETAT}.ecran.cibles.find((q) => /^touche C\\d$/.test(q.nom)).nom`);
    for (const fermer of [() => b.toucher('lecture'), () => b.vie('derriere')]) {
      await b.toucher('REC');
      if (!(await b.page<boolean>(`${A}.joue`))) await b.toucher('lecture');
      await b.attendre('la prise', `${ETAT}.rec.ouverte && window.ici() > 1`);
      // Un doigt encore posé, une note qui attend son pas.
      await b.page(`(async () => { window.poser(${s(touche)}); await new Promise((ok) => setTimeout(ok, 60)); })()`);
      await fermer();
      await b.attendre('fermée', `!${ETAT}.rec.ouverte && !${ETAT}.rec.allume`);
      expect(await b.page(`${A}.projet.pistes[${MELODIE}].pas.filter((x) => x.reglages['pas.actif']).length`)).toBe(1);
      await b.vie('devant');
      await b.page(`${ETAT}.ecran.doigts.toutLever()`);
      await b.toucher('défaire');
      expect(await projet(b)).toBe(neuf);
    }
    expect(plaintes(b)).toEqual([]);
  });
});

describe('au plus de verrous', () => {
  it('sept bras, soixante-quatre pas, seize verrous chacun : le moteur les prend tous, et joue', async () => {
    const cibles = REGLAGES.filter((r) => r.seVerrouille && !r.retire && r.portee === 'son' && r.module !== 'ampli').slice(0, 16); // prettier-ignore
    const pas = Array.from({ length: 64 }, () => ({
      reglages: { 'pas.actif': 1 },
      verrous: Object.fromEntries(cibles.map((r) => [r.id, r.defaut])),
    }));
    const p = projetNu(
      LENT,
      ...[0, 1, 2].map(() => ({ op: 'ajouter_piste', sorte: 'melodie' }) as const),
      ...[0, 1, 2, 3, 8, 9, 10].map((tranche) => ({ op: 'poser_pas', tranche, rang: 0, pas }) as const),
    );
    const b = await ouvrirLesBras('rec-verrous', IPHONES.pro, { projet: p, finesse: 1 });
    await b.page(`void (window.refus = [], ${ETAT}.magasin.entendre((m) => { if (['erreur', 'ignore', 'son_ecarte'].includes(m.type)) window.refus.push(m); }))`); // prettier-ignore
    // Le moteur relancé reçoit tout le morceau, devant nous.
    await b.page(`${ETAT}.magasin.relancer()`);
    await b.attendre('le moteur neuf', `document.documentElement.dataset.moteur === 'pret' && ${ETAT}.magasin.position !== null`); // prettier-ignore
    await b.toucher('lecture');
    await b.attendre('il joue', `${ETAT}.battement.direct.pas > 18`);
    expect(await b.page('window.refus')).toEqual([]);
    expect(await b.page(`${ETAT}.battement.direct.niveaux.filter((x) => x > 0.05).length`)).toBeGreaterThanOrEqual(7);
  });
});

describe('des gestes au hasard, REC allumé', () => {
  for (const [i, [nom, onglet]] of (
    [
      ['pro', 'steps'],
      ['petit', 'sound'],
    ] as const
  ).entries())
    // prettier-ignore
    it(`4 000 sur ${onglet}, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const { h, bas } = IPHONES[nom];
      const b = await ouvrirLesBras(`rec-hasard-${nom}`, IPHONES[nom], { finesse: 1 });
      const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 9) + i, 4000, h - bas, onglet, true));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([4000, 'pret']);
    });
});
