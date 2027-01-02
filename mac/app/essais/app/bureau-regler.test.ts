// Le panneau de droite du Mac (S602) devant le vrai moteur. Hors ligne : chaque réglage montré change ce qu'il rend, et
// remis, le rend comme avant. Dans l'app, sous une vraie souris : la ligne, le dessin, la molette, ⇧, le double clic, un seul
// « défaire » par geste ; un kit et ses fûts ; des gestes au hasard ; ce que coûte une image. Les photos, aux tailles de la
// fiche : mac/build/bureau-photos/regler-…
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { nomme, remise } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon } from '../../src/interface/bureau/panneaux/son/huit';
import { passerEnCouches } from '../../src/interface/ecrans/batterie/fut';
import { appliquer, avecLesMacros, lesPistes, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, SUR_LE_MOT, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { MOTEUR } from './lancer';
import { BUILD, enTrames, laDemoReprise, s } from './parcours';
import { MESURER } from './vitesse';

/** Le bord d’une section, sur la carte, se tire : plus étroit que 24 points à dessein. */
const BORD = /^bord \d+$/;
/** Dans la plus petite fenêtre, la rangée d'un fût a la hauteur de sa case de grille, et son M et son S la suivent (S805, au
 * plan) : une vingtaine de points au lieu de vingt-quatre, jamais moins de vingt. */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`regler-${nom}`), join(PHOTOS, `regler-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const [ACCORDS, BASSE, ARPEGE, MELODIE, KIT] = [0, 1, 2, 3, 4];
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);

// --- Hors ligne -----------------------------------------------------------------------------------------------------

const DOSSIER = join(BUILD, `bureau-regler-${process.pid}`);
let rendus = 0;
/** Ces mesures rendues par le moteur : ses échantillons. */
async function rendre(projet: Projet, mesures: number): Promise<Float32Array> {
  mkdirSync(DOSSIER, { recursive: true });
  const fichier = join(DOSSIER, `${++rendus}.wav`);
  const moteur = spawn(
    MOTEUR,
    ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', String(mesures)],
    {
      stdio: ['pipe', 'ignore', 'pipe'],
    },
  );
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
/** Ce qui les sépare, en dB sous le premier ; −∞ : rien, au bit près. */
function ecart(a: Float32Array, b: Float32Array): number {
  let [e, n] = [0, 0];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
    n += (a[i] ?? 0) ** 2;
  }
  return 10 * Math.log10(e / n);
}
/** Deux à la fois : d'autres sessions se partagent la machine. */
async function parDeux<X, Y>(liste: readonly X[], f: (x: X) => Promise<Y>): Promise<Y[]> {
  const sortie: Y[] = [];
  let suivant = 0;
  const mener = async (): Promise<void> => {
    for (let i = suivant++; i < liste.length; i = suivant++) sortie[i] = await f(liste[i] as X);
  };
  await Promise.all([mener(), mener()]);
  return sortie;
}
/** Une seule piste ; un kit y frappe ses huit fûts, l'un après l'autre. */
function seule(tranche: number): Projet {
  let p = laDemoReprise();
  for (const x of lesPistes(p)) if (x.tranche !== tranche) p = faire(p, { op: 'retirer_piste', tranche: x.tranche });
  if (tranche !== KIT) return p;
  for (let f = 0; f < 8; f++) {
    // Un son de la DS passe en couches au premier geste, et n'en revient pas tout à fait le même : on part de là.
    p = faire(p, passerEnCouches(tranche, f, p.pistes[tranche]?.futs[f]?.reglages ?? {}));
    for (let i = 0; i < 64; i++)
      p = faire(p, { op: 'regler', adresse: { tranche, rang: f * 64 + i, id: 'frappe.actif' }, valeur: i % 16 === 2 * f ? 1 : 0 }); // prettier-ignore
  }
  return p;
}

describe('hors ligne, chaque réglage montré', () => {
  const instruments = [ACCORDS, BASSE, ARPEGE, MELODIE].map((t) => [`piste ${t}`, t, lesHuitDuSon(t)] as const);
  const futs = Array.from({ length: 8 }, (_, f) => [`fût ${f}`, KIT, lesHuitDuFut(KIT, f)] as const);
  it.each([
    ['instruments', instruments],
    ['fûts', futs],
  ] as const)(
    '%s : il change le son que rend le moteur, et remis, le rend comme avant',
    { timeout: 600_000 },
    async (sorte, groupes) => {
      const tous = groupes.flatMap(([nom, t, g]) => {
        const p = seule(t);
        return g.lire(p).flatMap((m) => (m === null ? [] : [{ nom: `${nom}, ${m.nom}`, g, p, id: m.id }]));
      });
      expect(tous).toHaveLength(8 * groupes.length);
      // Un même départ ne se rend qu'une fois.
      const departs = new Map<string, Promise<Float32Array>>();
      const vus = await parDeux(tous, async ({ nom, g, p, id }) => {
        let depart = p;
        // WIDTH n'élargit que le bruit d'un fût : sans lui, elle est éteinte à l'écran. On lui en donne.
        if (nomme(g, p, id)?.vain === true) depart = faire(p, nomme(g, p, id.replace('largeur', 'bruit'))?.ecrire(0.6) ?? null); // prettier-ignore
        const m = nomme(g, depart, id);
        if (m === null) throw new Error(nom);
        const change = faire(depart, m.ecrire(m.place < 0.5 ? 1 : 0));
        const la = nomme(g, change, id);
        const remis = faire(change, la && remise(g, change, la));
        const mesures = nom.startsWith('fût') ? 1 : 2;
        const cle = s(depart);
        const base = departs.get(cle) ?? rendre(depart, mesures);
        departs.set(cle, base);
        const a = await base;
        // Les mêmes messages rendent les mêmes octets : on ne les rend pas deux fois.
        return { nom, vain: m.vain, change: ecart(a, await rendre(change, mesures)), remis: enTrames(remis).equals(enTrames(depart)) ? -Infinity : ecart(a, await rendre(remis, mesures)) }; // prettier-ignore
      });
      rmSync(DOSSIER, { recursive: true, force: true });
      writeFileSync(join(BUILD, '..', `bureau-regler-${sorte}.txt`), vus.map((v) => `${v.nom} : ${v.change.toFixed(1)} dB, remis ${v.remis}`).join('\n')); // prettier-ignore
      for (const v of vus) {
        expect(v.vain, v.nom).toBe(false);
        expect(v.change, v.nom).toBeGreaterThan(-40);
        // « Remis » : au bit près, ou sous ce que garde un WAV de 24 bits.
        expect(v.remis, v.nom).toBeLessThan(-150);
      }
    },
  );
});

// --- Dans l'app -----------------------------------------------------------------------------------------------------

const macro = (rang: number, tranche = BASSE) => ({ tranche, rang, id: 'macro.valeur' as IdReglage });
const ligne = (rang: number): string => `réglage macro.valeur@${rang}`;
/** Les pistes, leurs clés rangées : une annulation les rend dans un autre ordre. */
const pistes = (b: BureauOuvert): Promise<string> =>
  b.app.page(`JSON.stringify(${A}.projet.pistes, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
const croix = (b: BureauOuvert): Promise<string | null> => b.app.page(`${ICI}.bureau.croix`);
const cadres = (b: BureauOuvert): Promise<number> =>
  b.app.page(`(() => { const e = ${ICI}.ecran; e.rangees = ''; e.image(); return e.toile.cadres; })()`);
const choisir = async (b: BureauOuvert, tranche: number): Promise<void> => {
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
};
/** Par son nom, dans la grille. */
const choisirLeFut = (b: BureauOuvert, f: number): Promise<void> => b.cliquer('fûts', { ou: [0.4, (f + 0.5) / 8] });
const DESSIN = 'le dessin du réglage';

describe('le son d’un instrument', () => {
  it('chaque ligne se tire, un seul « défaire » ; le dessin, ⇧, la molette, le double clic', async () => {
    const b = await ouvrirLeBureau('regler-son', undefined, { lieu: 'compose' });
    await choisir(b, BASSE);
    const tout = await pistes(b);
    expect(await cadres(b)).toBe(0);
    for (let rang = 0; rang < 8; rang++) {
      const avant = await b.valeur(macro(rang));
      await b.tirer(ligne(rang), avant < 50 ? 40 : -40, 0);
      expect(Math.abs((await b.valeur(macro(rang))) - avant), ligne(rang)).toBeGreaterThan(20);
      expect(await croix(b)).toBe(`macro.valeur@${rang}`);
      expect(await cadres(b)).toBe(1);
      await b.cliquer('défaire');
      expect(await pistes(b), ligne(rang)).toBe(tout);
      // Rien d'autre à défaire : le geste n'en a fait qu'un.
      expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
    }
    // Le dessin : sa première colonne est CUTOFF, la quatrième NOISE. On y tire, de côté comme en hauteur.
    await b.frapper('Escape');
    expect(await croix(b)).toBe(null);
    const repos = await b.valeur(macro(0));
    await b.tirer(DESSIN, 0, 60, { ou: [0.1, 0.4] });
    const bas = await b.valeur(macro(0));
    expect(bas).toBeLessThan(repos);
    expect(await croix(b)).toBe('macro.valeur@0');
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.cliquer(DESSIN, { ou: [0.9, 0.4] });
    expect([await croix(b), await pistes(b)]).toEqual(['macro.valeur@3', tout]);
    // Une fois l'un des quatre derniers choisi, le dessin montre les leurs.
    await b.cliquer(ligne(4));
    await b.cliquer(DESSIN, { ou: [0.4, 0.5] });
    expect(await croix(b)).toBe('macro.valeur@5');
    // ⇧, dix fois plus fin.
    await b.tirer(ligne(0), -60, 0, { maj: true });
    const fin = repos - (await b.valeur(macro(0)));
    expect(fin).toBeGreaterThan(0);
    expect(fin).toBeLessThan((repos - bas) / 3);
    // Le double clic remet ; la molette tourne, et tous ses crans n'en font qu'un à défaire.
    await b.cliquer(ligne(0), { ...SUR_LE_MOT, fois: 2 });
    expect(await b.valeur(macro(0))).toBe(repos);
    await b.cliquer('défaire');
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.app.page(`(() => { const e = ${ICI}.ecran, q = e.cibles.find((c) => c.nom === ${s(ligne(4))});
      for (let i = 0; i < 6; i++) e.souris.rouler(q.x + 9, q.y + 9, 0, -20, 1e7 + i * 30); })()`);
    await b.image();
    expect(await b.valeur(macro(4))).toBeGreaterThan(5);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORD)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('‹ et › prennent le son d’à côté, un « défaire » chacun', async () => {
    const b = await ouvrirLeBureau('regler-voisin', undefined, { lieu: 'compose' });
    await choisir(b, MELODIE);
    const tout = await pistes(b);
    const origine = `${A}.projet.pistes[${MELODIE}].son.origine`;
    const avant = await b.app.page<string>(origine);
    await b.cliquer('son d’après');
    await b.attendre('un autre son', `${origine} !== ${s(avant)}`);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.cliquer('son d’avant');
    await b.attendre('un autre son', `${origine} !== ${s(avant)}`);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un kit', () => {
  it('ses fûts se choisissent, et chacun a ses huit', async () => {
    const b = await ouvrirLeBureau('regler-kit', undefined, { lieu: 'compose' });
    await choisir(b, KIT);
    const tout = await pistes(b);
    for (const f of [1, 4, 7]) {
      await choisirLeFut(b, f);
      // Celles du panneau : sous la grille, il y a aussi les réglages du pas et l'énergie du kit.
      const siennes = (await b.cibles()).filter((q) => /^réglage (?!motif\.|frappe\.)/.test(q.nom));
      expect(siennes.length).toBeGreaterThanOrEqual(7);
      expect(siennes.every((q) => q.nom.endsWith(`@${f}`))).toBe(true);
      for (const { nom } of siennes) {
        const adresse = { tranche: KIT, rang: f, id: nom.slice(8, nom.indexOf('@')) as IdReglage };
        const v = await b.valeur(adresse);
        await b.tirer(nom, 40, 0);
        if ((await b.valeur(adresse)) === v) await b.tirer(nom, -40, 0);
        expect(await b.valeur(adresse), `${f} ${nom}`).not.toBe(v);
        await b.cliquer('défaire');
        expect(await pistes(b), `${f} ${nom}`).toBe(tout);
        expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
      }
    }
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORD)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Des gestes au hasard sur le panneau seul, bras et fûts compris ; après chacun, l'écran se refait. */
const hasard = (combien: number): string => `(async () => {
  const { ecran, atelier, bureau } = ${ICI}, erreurs = [], croix = new Set();
  let g = ${Number(process.env['BUREAU_GRAINE'] ?? 6020)}, t = 2e7;
  // Mulberry32 : l'ancien tirage, trop grand pour un nombre de JavaScript, se répétait au bout de dix mille.
  const al = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const dire = console.error;
  console.error = (...x) => { erreurs.push(x.map((y) => y?.stack ?? String(y)).join(' ').slice(0, 400)); };
  const entendre = (e) => erreurs.push(String(e.reason?.stack ?? e.message));
  addEventListener('error', entendre); addEventListener('unhandledrejection', entendre);
  let n = 0;
  for (; n < ${combien} && erreurs.length === 0; n++) {
    ecran.image(); t += 40 + al() * 500;
    croix.add(bureau.croix);
    if (al() < 0.05) bureau.choisir(atelier.places[Math.floor(al() * atelier.places.length)]);
    ecran.image();
    const C = ecran.cibles.filter((q) => /^(réglage|le dessin|son d|fûts|couper|défaire|refaire)/.test(q.nom));
    const q = C[Math.floor(al() * C.length)], maj = { maj: al() < 0.2, alt: false, cmd: false };
    const [x, y] = [q.x + al() * q.l, q.y + al() * q.h];
    ecran.survoler({ x, y });
    if (al() < 0.15) for (let i = 0; i < 4; i++) ecran.souris.rouler(x, y, 0, (al() - 0.5) * 200, t + i, maj);
    else for (let f = al() < 0.3 ? 2 : 1; f > 0; f--) {
      ecran.souris.appuyer(x, y, t += 60, maj);
      if (al() < 0.6) for (let k = 0; k < 4; k++) { ecran.souris.bouger(x + (al() - 0.5) * 300, y + (al() - 0.5) * 200, maj); if (al() < 0.3) ecran.image(); }
      ecran.souris.lacher(al() < 0.05);
    }
    if (ecran.toile.cadres > 1) erreurs.push('deux cadres');
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  console.error = dire;
  return { n, erreurs, croix: croix.size, plaintes: ${ICI}.magasin.moteur.etat };
})()`;

it('quatre mille gestes au hasard, sans une erreur, en lecture', { timeout: 300_000 }, async () => {
  const b = await ouvrirLeBureau('regler-hasard', undefined, { lieu: 'compose' });
  await b.cliquer('lecture');
  const r = await b.app.page<{ n: number; erreurs: string[]; croix: number; plaintes: string }>(hasard(4000));
  expect(r.erreurs).toEqual([]);
  expect([r.n, r.plaintes]).toEqual([4000, 'pret']);
  expect(r.croix).toBeGreaterThan(20);
  expect(await b.plaintes()).toEqual([]);
});

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[nom].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrirLeBureau(`regler-photos-${nom}`, TAILLES[nom], { finesse: 2, lieu: 'compose' });
      await choisir(b, BASSE);
      await photo(b, `son-${nom}`);
      await b.cliquer(ligne(0));
      await photo(b, `cutoff-${nom}`);
      await b.cliquer(ligne(7));
      await photo(b, `space-${nom}`);
      await choisir(b, KIT);
      await photo(b, `kit-${nom}`);
      await choisirLeFut(b, 1);
      await b.cliquer('réglage fut_huit.declin@1');
      await photo(b, `decay-${nom}`);
      expect(await b.hors()).toEqual([]);
      const petites = await b.petites(BORD);
      expect(nom === 'petite' ? petites.filter((x) => !SERRES.test(x)) : petites).toEqual([]);
      await b.cliquer('lecture');
      await b.attendre('elle avance', `${ICI}.battement.direct.pas > 2`);
      // Le calcul de la page, à deux pixels par point ; ce que prennent les zones du panneau, à part.
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = ${MESURER}(e);
        dit['en lecture'] = mesurer(() => {});
        dit['en réglant, en lecture'] = mesurer((i) => ${A}.regler({ tranche: ${KIT}, rang: 1, id: 'fut_huit.declin' }, 1 + (i % 50) / 50, 9e8));
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        for (const [z, [n, c]] of Object.entries(e.releve)) if (z.startsWith('son, ')) dit[z] = +(c / n).toFixed(2);
        return dit;
      })()`);
      writeFileSync(join(BUILD, '..', `bureau-regler-image-${nom}.txt`), `${s(cout)} ms, à ${TAILLES[nom].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      // La visée est 4 ms ; l'essai laisse de la marge à une machine chargée, le relevé dit le vrai chiffre.
      expect(cout['en réglant, en lecture']).toBeLessThan(16);
      expect(await b.plaintes()).toEqual([]);
    });
});
