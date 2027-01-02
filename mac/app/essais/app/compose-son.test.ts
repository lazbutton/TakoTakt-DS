// Tout le son à la place des notes (S825), devant le vrai moteur et sous une vraie souris : on entre et on sort sans rien
// changer ; chaque étape de SOUND s'y règle, à la plus petite taille ; l'écho et ALL y viennent de MIX ; un effet tiré sur un
// bras s'y copie ; ce que coûte une image. Les photos : mac/build/compose-photos/son-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { caseDuBras, lesSections, type Operation } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise, projetFait } from './parcours';
import { MESURER } from './vitesse';

const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const SON = `${ICI}.son`;
const [ACCORDS, BASSE, KIT] = [0, 1, 4];
const poser = (tranche: number, emplacement: number, sorte: string): Operation =>
  ({ op: 'poser_effet', tranche, emplacement, effet: { sorte, reglages: {} } }) as Operation;
/** Une basse à cinq effets, dont celui qui coûte le plus à dessiner, un LFO sur son filtre. */
const MORCEAU = projetFait(laDemoReprise(), [
  poser(BASSE, 0, 'saturation'),
  poser(BASSE, 1, 'anneau'),
  poser(BASSE, 2, 'chorus'),
  poser(BASSE, 3, 'echo'),
  poser(BASSE, 4, 'egaliseur'),
  { op: 'poser_fil', tranche: BASSE, rang: 28, fil: { source: 'lfo2', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 25, 'fil.sens': 1 } } }, // prettier-ignore
]);

/** « tenue » : la souris tient quelque chose, elle ne bouge pas. */ async function photo(
  b: BureauOuvert,
  nom: string,
  tenue = false,
): Promise<void> {
  if (!tenue) await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 220));
  await b.image();
  copyFileSync(await b.photo(`compose-son-${nom}`), join(PHOTOS, `son-${nom}.png`));
}
interface Mesure {
  readonly lecture: number;
  readonly reglage: number;
  /** Combien de fois chaque zone s'est refaite par image, et ce qu'elle y a coûté en tout, la plus chère d'abord. */
  readonly enLecture: readonly (readonly [nom: string, fois: number, ms: number])[];
  readonly enReglant: readonly (readonly [nom: string, fois: number, ms: number])[];
}
/** Ce que coûte une image : en lecture, tout ce qui bouge refait ; puis en tournant le réglage choisi, à chaque image. */
const MESURER_ICI = `(() => {
  const { ecran: e, atelier, son, bureau } = ${ICI};
  const bougent = [...e.posees].filter(([, z]) => z.suit !== 'rien').map(([nom]) => nom);
  const salir = () => (e.dessinable.sale = true) && bougent.forEach((nom) => { const z = e.posees.get(nom); if (z) z.sale = true; });
  const m = son.groupe.lire(atelier.projet).find((x) => x?.id === bureau.croix);
  // En réglant, comme sous la souris : ce qu'on vient d'écrire se propage, puis se dessine, dans la même image.
  const avec = (avant, image = null) => {
    const mesure = ${MESURER}(image === null ? e : { image });
    mesure(avant);
    const [a, n] = [e.releve, e.images], ms = mesure(avant), c = e.releve, fois = e.images - n;
    const zones = Object.keys(c).map((z) => [z, +((c[z][0] - (a[z]?.[0] ?? 0)) / fois).toFixed(2), +((c[z][1] - (a[z]?.[1] ?? 0)) / fois).toFixed(3)]);
    return [ms, zones.filter((z) => z[1] > 0).sort((x, y) => y[2] - x[2])];
  };
  const [lecture, enLecture] = avec(salir);
  const numero = 987654;
  let k = 0;
  const [reglage, enReglant] = avec(() => { salir(); k++; const o = m.ecrire(m.choix === null ? (k % 40) / 40 : k % m.choix); if (o) atelier.faire(o, numero); }, () => e.montrer());
  atelier.annuler();
  return { lecture, reglage, enLecture, enReglant };
})()`;
const dit = <T>(b: BureauOuvert, x: string): Promise<T> => b.app.page<T>(x);
const morceau = (b: BureauOuvert): Promise<string> => dit(b, `JSON.stringify(${A}.projet)`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((c) => c.nom);
/** Rien ne sort, rien n'est trop petit, rien n'échappe. Les cases d'une grille et les lignes de la pieuvre ont leurs essais. */
const sain = async (b: BureauOuvert, ou: string): Promise<void> => {
  const ici = /^(étape|réglage|page|bouge|but|voir|mener|délier|rendre|tous les|un effet|allumer|finir|dose|changer|ôter|comparer|ACCEPT|CLEAR|fût |prendre|BACK|CANCEL)/; // prettier-ignore
  expect(await b.hors(), ou).toEqual([]);
  expect((await b.petites()).filter((n) => ici.test(n)), ou).toEqual([]); // prettier-ignore
  expect(await b.plaintes(), ou).toEqual([]);
  const cadres = `(() => { const { ecran } = ${ICI}; for (const z of ecran.posees.values()) z.sale = true; ecran.image(); return ecran.toile.cadres; })()`; // prettier-ignore
  expect(await dit<number>(b, cadres), `${ou}, les cadres`).toBeLessThanOrEqual(1);
};
const ouvrir = (nom: string, taille: readonly [number, number] = TAILLES.petite): Promise<BureauOuvert> =>
  ouvrirLeBureau(`compose-son-${nom}`, taille, { lieu: 'compose', projet: MORCEAU });
const choisir = async (b: BureauOuvert, tranche: number): Promise<void> => {
  await dit(b, `${ICI}.bureau.choisir(${tranche})`);
  await b.image();
};

/** La première section où la basse joue : LOOP n'en quitte pas. */
const SECTION = lesSections(MORCEAU).findIndex((x) => caseDuBras(MORCEAU, x.rang, BASSE)?.joue === true);
/** La basse choisie, tout son son ouvert, et on l'entend. */
async function enJouant(b: BureauOuvert): Promise<void> {
  await dit(b, `${ICI}.compose.choisir(${SECTION}, ${BASSE})`);
  await b.image();
  await b.cliquer('tous les réglages');
  await b.cliquer('lecture');
  await b.attendre('l’onde de la basse', `(${A}.regards.onde(${BASSE}, 4) ?? []).some((v) => Math.abs(v) > 0.02)`);
}

describe('on entre, on sort', () => {
  it('par ALL SETTINGS, le nom d’un effet, + ; Échap, NOTES ou le même mot rendent les notes, sans rien changer', async () => {
    const b = await ouvrir('entrer');
    await choisir(b, BASSE);
    await dit(b, `${ICI}.compose.montrer(1)`);
    await b.cliquer('lecture');
    await b.attendre('la lecture', `${A}.joue`);
    const avant = await morceau(b);
    const sorties = [
      () => b.frapper('Escape'),
      () => b.cliquer('rendre les notes'),
      () => b.cliquer('tous les réglages'),
    ];
    const entrees = [
      ['tous les réglages', null],
      ['finir l’effet 1', 'fx1'],
      ['un effet de plus', null],
    ] as const;
    for (const [entree, ou] of entrees)
      for (const sortir of sorties) {
        await b.cliquer(entree);
        expect(await dit(b, `${ICI}.compose.etage`), entree).toBe('son');
        if (ou !== null) expect(await dit(b, `${SON}.etape`)).toBe(ou);
        // Le choix d'un effet est le plus proche : il se referme d'abord.
        if (entree === 'un effet de plus') {
          expect(await dit(b, `${SON}.choix`)).toBe('ajouter');
          await b.frapper('Escape');
          expect(await dit(b, `[${SON}.choix, ${ICI}.compose.etage]`)).toEqual([null, 'son']);
        }
        await sortir();
        expect(await dit(b, `[${ICI}.bureau.lieu, ${ICI}.compose.etage, ${ICI}.compose.section]`)).toEqual(['compose', 'notes', 1]); // prettier-ignore
      }
    // ← et → vont d'une étape à l'autre, jamais d'une section à l'autre.
    await b.cliquer('tous les réglages');
    await b.cliquer('étape osc');
    await b.frapper('ArrowRight');
    expect(await dit(b, `[${SON}.etape, ${ICI}.compose.section]`)).toEqual(['filtre', 1]);
    await b.frapper('ArrowLeft');
    expect(await dit(b, `[${SON}.etape, ${ICI}.compose.section]`)).toEqual(['osc', 1]);
    await b.frapper('Escape');
    // Le cadre ne reste pas sur un réglage qu'on ne voit plus.
    expect(await dit(b, `${ICI}.bureau.croix`)).toBe(null);
    expect([await dit(b, `${A}.joue`), await morceau(b)]).toEqual([true, avant]);
    expect(await dit(b, `${A}.aAnnuler`)).toBe(null);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('tout ce qui se règle dans SOUND se règle ici, à 1180 × 760', () => {
  for (const [qui, tranche] of [
    ['la basse', BASSE],
    ['le kit', KIT],
  ] as const)
    // prettier-ignore
    it(`${qui} : les mêmes étapes, les mêmes pages, les mêmes cibles`, async () => {
      const b = await ouvrir(`tout-${tranche}`);
      await choisir(b, tranche);
      const tout = await morceau(b);
      const pages = await dit<[string, number][]>(
        b,
        `${SON}.etapes.flatMap((e) => { ${SON}.aller(e); return Array.from({ length: Math.max(1, ${SON}.lesPages.length) }, (_, k) => [e, k]); })`,
      );
      const la = async (e: string, k: number): Promise<string[]> => {
        await dit(b, `${SON}.aller('${e}', ${k})`);
        await b.image();
        return (await noms(b)).filter((n) => /^(étape|réglage|page|bouge|but|mener|fût |geste|faire|un synthé|une machine|jouer|allumer$|changer|ôter|accorder|pas à pas)/.test(n)).sort(); // prettier-ignore
      };
      const ailleurs: string[][] = [];
      await dit(b, `${ICI}.bureau.aller('sound')`);
      for (const [e, k] of pages) ailleurs.push(await la(e, k));
      await dit(b, `${ICI}.bureau.aller('compose')`);
      await dit(b, `${SON}.ouvrir()`);
      for (const [i, [e, k]] of pages.entries()) {
        const ici = await la(e, k);
        const manque = (ailleurs[i] ?? []).filter((n) => !ici.includes(n));
        expect(manque, `${e}, page ${k}`).toEqual([]);
        await sain(b, `${e}, page ${k}`);
      }
      // Et la souris y mène vraiment un réglage de chaque étape, d'un seul « défaire ».
      const mene: string[] = [];
      for (const e of new Set(pages.map(([x]) => x))) {
        await b.cliquer(`étape ${e}`);
        const un = (await dit<string[]>(b, `${SON}.groupe.lire(${A}.projet).filter((m) => m !== null && !m.vain && m.choix === null).map((m) => m.id)`))[0]; // prettier-ignore
        if (un === undefined) continue;
        await b.tirer(`réglage ${un}`, 30, 0);
        if ((await morceau(b)) === tout) await b.tirer(`réglage ${un}`, -30, 0);
        expect(await morceau(b), un).not.toBe(tout);
        await b.cliquer('défaire');
        expect(await morceau(b), un).toBe(tout);
        mene.push(un);
      }
      expect(mene.length).toBeGreaterThan(3);
      await sain(b, qui);
    });
});

describe('l’écho, la réverbe et ALL', () => {
  it('MIX les ouvre ici, leur nom à la place du bras ; Échap y ramène, et les notes reviennent', async () => {
    const b = await ouvrir('bus');
    await choisir(b, BASSE);
    for (const [t, nom] of [
      [5, 'ECHO'],
      [7, 'ALL'],
    ] as const) {
      // prettier-ignore
      await dit(b, `${ICI}.bureau.aller('mix')`);
      await b.cliquer(`tranche ${nom}`);
      await b.cliquer('ajouter un effet');
      expect(await dit(b, `[${ICI}.bureau.lieu, ${SON}.tranche, ${SON}.choix]`)).toEqual(['compose', t, 'ajouter']);
      await b.cliquer('prendre phaser');
      await sain(b, nom);
      expect((await noms(b)).filter((n) => /^(bouge |comparer|pas à pas)/.test(n))).toEqual([]);
      if (t === 7) await photo(b, 'bus-all');
      if (t === 5) await b.frapper('Escape');
      else await b.cliquer('BACK TO MIX');
      expect(await dit(b, `[${ICI}.bureau.lieu, ${ICI}.mix.choisie]`)).toEqual(['mix', t]);
      await b.cliquer('défaire');
    }
    await dit(b, `${ICI}.bureau.aller('compose')`);
    expect(await dit(b, `${ICI}.compose.etage`)).toBe('notes');
    // Un clic sur un bras, le même compris, rend son son à la place d'ALL.
    await dit(b, `${SON}.ouvrirLeBus(7)`);
    await b.image();
    await b.cliquer('ligne 2');
    expect(await dit(b, `[${SON}.bus, ${SON}.tranche, ${ICI}.compose.etage]`)).toEqual([null, BASSE, 'son']);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un effet', () => {
  it('tiré de côté, il se range ; tiré sur un bras, il s’y copie avec ses réglages, d’un seul « défaire »', async () => {
    const b = await ouvrir('tirer');
    await choisir(b, BASSE);
    await b.cliquer('tous les réglages');
    await dit(b, `${A}.faire({ op: 'regler', adresse: { tranche: ${BASSE}, rang: 1, id: 'anneau.frequence' }, valeur: 333 })`); // prettier-ignore
    await b.image();
    const sortes = (t: number): Promise<string[]> =>
      dit(b, `${A}.projet.pistes[${t}].effets.filter((e) => e !== null).map((e) => e.sorte)`);
    const [tout, siens] = [await morceau(b), await sortes(ACCORDS)];
    const [de, vers] = [await b.ou('étape fx1'), await b.ou('étape fx2')];
    await b.tirer('étape fx1', vers.mx - de.mx, 0);
    expect((await sortes(BASSE)).slice(0, 3)).toEqual(['saturation', 'chorus', 'anneau']);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // Sur le premier bras de la console, et l'on voit ce qu'on tient en route.
    const bras = await b.ou('ligne 1');
    await b.souris('mousePressed', de.mx, de.my);
    for (let i = 1; i <= 8; i++)
      await b.souris('mouseMoved', de.mx + ((bras.mx - de.mx) * i) / 8, de.my + ((bras.my - de.my) * i) / 8);
    await b.image();
    expect(await dit(b, `${ICI}.compose.tire?.sorte`)).toBe('effet');
    await photo(b, 'tirer', true);
    await b.souris('mouseReleased', bras.mx, bras.my);
    await b.image();
    expect([await sortes(ACCORDS), await dit(b, `${ICI}.compose.tire`)]).toEqual([[...siens, 'anneau'], null]);
    expect(await dit(b, `${A}.projet.pistes[${ACCORDS}].effets.findLast((e) => e?.sorte === 'anneau').reglages['anneau.frequence']`)).toBe(333); // prettier-ignore
    expect(await sortes(BASSE)).toEqual(['saturation', 'anneau', 'chorus', 'echo', 'egaliseur']);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // Lâché dans le vide : rien.
    await b.tirer('étape fx1', 0, 200);
    expect([await morceau(b), await dit(b, `${ICI}.compose.tire`)]).toEqual([tout, null]);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’écran', () => {
  it('l’étape qu’on règle reprend sa valeur, une fois la main posée', async () => {
    const b = await ouvrir('posee');
    await choisir(b, BASSE);
    await b.cliquer('finir l’effet 1');
    // La cinquième étape est SATUR, la sixième RING.
    const fois = (): Promise<number> => dit(b, `${ICI}.ecran.releve['la chaîne, 6'][0]`);
    await new Promise((ok) => setTimeout(ok, 300));
    await b.image();
    const avant = await fois();
    await b.tirer('réglage anneau.frequence@1', 40, 0);
    await b.souris('mouseMoved', 4, 4, { button: 'none' });
    await b.attendre('sa valeur', `${ICI}.ecran.releve['la chaîne, 6'][0] > ${avant}`);
    expect(await b.plaintes()).toEqual([]);
  });

  it('ses photos, aux trois tailles ; les niveaux montent quand il joue', async () => {
    const b = await ouvrir('photos');
    await enJouant(b);
    for (const [nom, taille] of Object.entries({
      petite: TAILLES.petite,
      portable: TAILLES.portable,
      grande: TAILLES.grande,
    })) {
      // prettier-ignore
      await b.aLaTaille(taille);
      for (const e of ['filtre', 'fx1']) {
        await b.cliquer(`étape ${e}`);
        await sain(b, `${nom}, ${e}`);
        await photo(b, `${nom}-${e}`);
      }
    }
    await b.aLaTaille(TAILLES.petite);
    for (const [e, t] of [
      ['lfo', BASSE],
      ['osc', BASSE],
      ['env', BASSE],
      ['fut', KIT],
      ['kit', KIT],
    ] as const) {
      // prettier-ignore
      await choisir(b, t);
      await b.cliquer(`étape ${e}`);
      await photo(b, `petite-${e}`);
    }
    await dit(b, `${ICI}.compose.banque = true`);
    await b.image();
    await photo(b, 'petite-banque');
    await sain(b, 'la banque ouverte');
  });

  it('une image sous 4 ms, en lecture et en réglant, à 2560 × 1440', async () => {
    const b = await ouvrir('vitesse', TAILLES.grande);
    await enJouant(b);
    const lignes: string[] = [];
    const cout: Record<string, number> = {};
    for (const e of ['osc', 'filtre', 'env', 'lfo', 'fx1', 'fx4']) {
      await b.cliquer(`étape ${e}`);
      const m = await dit<Mesure>(b, MESURER_ICI);
      cout[e] = Math.max(m.lecture, m.reglage);
      const ecrire = (z: Mesure['enLecture']): string => z.slice(0, 8).map(([nom, fois, ms]) => `${nom} ×${fois} ${ms}`).join(', '); // prettier-ignore
      lignes.push(`${e} : ${m.lecture} ms en lecture, ${m.reglage} en réglant`, `  lecture : ${ecrire(m.enLecture)}`, `  réglant : ${ecrire(m.enReglant)}`); // prettier-ignore
      // Tourner un effet ne refait pas les étapes, ni la sienne : elle attend que la main se pose.
      if (e === 'fx1') expect(m.enReglant.filter(([nom]) => /^la chaîne, \d/.test(nom)).map(([nom]) => nom)).toEqual([]); // prettier-ignore
    }
    writeFileSync(join(BUILD, '..', 'compose-son-image.txt'), `${lignes.join('\n')}\n`);
    for (const [e, ms] of Object.entries(cout)) expect(ms, `${e}\n${lignes.join('\n')}`).toBeLessThan(4);
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Des gestes au hasard sur tout le son : ses étapes, ses effets, ses réglages, les huit, les bras ; on en sort et on y revient. */
const auHasard = (combien: number): string => `(async () => {
  const { ecran, atelier, bureau, compose, son } = ${ICI}, erreurs = [], vues = new Set();
  let g = 8250, t = 3e7;
  const al = () => { g = (g + 0x6d2b79f5) | 0; let x = Math.imul(g ^ (g >>> 15), 1 | g); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  for (let n = 0; n < ${combien} && erreurs.length === 0; n++) {
    ecran.image(); t += 40 + al() * 500;
    if (bureau.feuille !== null) bureau.fermer();
    if (al() < 0.03) bureau.choisir(atelier.places[Math.floor(al() * atelier.places.length)]);
    if (al() < 0.02) son.ouvrirLeBus(5 + Math.floor(al() * 3));
    if (!son.visible) son.ouvrir();
    ecran.image();
    vues.add(son.tranche + son.etape + son.page + (son.choix ?? ''));
    const C = ecran.cibles.filter((q) => /^(réglage|le dessin|étape|page|un effet|prendre [a-z_]+$|allumer|finir|dose|changer|ôter|fût|CANCEL|BACK|rendre|tous les|défaire|refaire|bouge|but|voir|délier|mener|lier|pas à|CLEAR|comparer|ACCEPT)/.test(q.nom));
    const q = C[Math.floor(al() * C.length)], maj = { maj: al() < 0.2, alt: false, cmd: false };
    const [x, y] = [q.x + al() * q.l, q.y + al() * q.h];
    ecran.survoler({ x, y });
    for (let f = al() < 0.25 ? 2 : 1; f > 0; f--) {
      ecran.souris.appuyer(x, y, t += 60, maj);
      if (al() < 0.5) for (let k = 0; k < 4; k++) { ecran.souris.bouger(x + (al() - 0.5) * 400, y + (al() - 0.5) * 160, maj); if (al() < 0.3) ecran.image(); }
      ecran.souris.lacher(al() < 0.05);
    }
    ecran.image();
    for (const z of ecran.posees.values()) z.sale = true;
    ecran.image();
    if (ecran.toile.cadres > 1) erreurs.push('deux cadres : ' + q.nom);
    if (compose.tire !== null) erreurs.push('on tire encore : ' + q.nom);
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  for (let n = 0; n < 5000 && atelier.aAnnuler !== null; n++) atelier.annuler();
  return { erreurs, vues: vues.size };
})()`;
describe('mille gestes au hasard', () => {
  it('en lecture, à la plus petite taille ; tout défait, le morceau est celui du départ', async () => {
    const b = await ouvrir('hasard');
    const tout = await morceau(b);
    await enJouant(b);
    const r = await dit<{ erreurs: string[]; vues: number }>(b, auHasard(1000));
    expect(r.erreurs).toEqual([]);
    expect(r.vues).toBeGreaterThan(30);
    expect(await b.plaintes()).toEqual([]);
    expect(JSON.parse(await morceau(b))).toEqual(JSON.parse(tout));
  });
});
