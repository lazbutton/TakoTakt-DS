// SOUND (S620) devant le vrai moteur, sous une vraie souris : aller d'une étape à l'autre ; choisir un effet, le ranger, le
// changer, l'éteindre, l'ôter, chaque geste un seul « défaire », et ce qui le visait le suit ; les fûts d'un kit ; les
// effets dans COMPO ; des gestes au hasard ; ce que coûte une image. Les photos : mac/build/bureau-photos/sound-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, s } from './parcours';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  // Le fondu d'une page à l'autre fini, et la souris ailleurs.
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 220));
  await b.image();
  copyFileSync(await b.photo(`sound-${nom}`), join(PHOTOS, `sound-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const SON = `${ICI}.son`;
const [BASSE, KIT] = [1, 4];
const pistes = (b: BureauOuvert): Promise<string> =>
  b.app.page(`JSON.stringify(${A}.projet.pistes, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
const croix = (b: BureauOuvert): Promise<string | null> => b.app.page(`${ICI}.bureau.croix`);
const etape = (b: BureauOuvert): Promise<string> => b.app.page(`${SON}.etape`);
/** Ses effets, dans l'ordre de l'écran. */
const effets = (b: BureauOuvert, tranche = BASSE): Promise<string[]> =>
  b.app.page(`${A}.projet.pistes[${tranche}].effets.filter((e) => e).map((e) => e.sorte)`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const cadres = (b: BureauOuvert): Promise<number> =>
  b.app.page(`(() => { const e = ${ICI}.ecran; e.rangees = ''; e.image(); return e.toile.cadres; })()`);
/** Par la barre, sur ce bras, sans aucun effet. */
async function dansSound(b: BureauOuvert, tranche: number): Promise<void> {
  await b.app.page(`(() => { const a = ${A}; ${ICI}.bureau.choisir(${tranche});
    a.projet.pistes[${tranche}].effets.forEach((e, i) => e && a.faire({ op: 'poser_effet', tranche: ${tranche}, emplacement: i, effet: null })); })()`);
  await b.cliquer('SOUND');
}

describe('la chaîne', () => {
  it('les étapes et leurs pages ; il y a toujours un réglage choisi, et un seul cadre', async () => {
    const b = await ouvrirLeBureau('sound-etapes');
    await dansSound(b, BASSE);
    const tout = await pistes(b);
    for (const [e, pages] of [
      ['filtre', 2],
      ['env', 3],
      ['lfo', 4],
      ['osc', 4],
    ] as const)
      // prettier-ignore
      for (let k = 1; k <= pages; k++) {
        await b.cliquer(`étape ${e}`);
        await b.cliquer(`page ${k}`);
        expect([await etape(b), await croix(b), await cadres(b)], `${e} ${k}`).toEqual([e, expect.any(String), 1]);
        const lignes = (await noms(b)).filter((n) => n.startsWith('réglage '));
        expect(lignes.length, `${e} ${k}`).toBeGreaterThan(4);
        expect(lignes).toContain(`réglage ${await croix(b)}`);
        expect([await b.hors(), await b.petites()], `${e} ${k}`).toEqual([[], []]);
      }
    // Regarder n'a rien écrit. Les flèches passent d'une étape à l'autre.
    expect(await pistes(b)).toBe(tout);
    await b.frapper('ArrowRight');
    expect(await etape(b)).toBe('filtre');
    await b.frapper('ArrowLeft');
    expect(await etape(b)).toBe('osc');
    expect(await b.plaintes()).toEqual([]);
  });

  it('un effet se choisit, se range, se change, s’éteint, s’ôte : un « défaire » chacun, et son LFO le suit', async () => {
    const b = await ouvrirLeBureau('sound-effets');
    await dansSound(b, BASSE);
    for (const sorte of ['distorsion', 'echo', 'chorus']) {
      const avant = await pistes(b);
      await b.cliquer('un effet de plus');
      await b.cliquer(`prendre ${sorte}`);
      const apres = await pistes(b);
      await b.cliquer('défaire');
      expect(await pistes(b)).toBe(avant);
      await b.cliquer('refaire');
      expect(await pistes(b)).toBe(apres);
      await b.cliquer(`étape fx${(await effets(b)).length - 1}`);
    }
    expect(await effets(b)).toEqual(['distorsion', 'echo', 'chorus']);
    // Un nouveau se pose juste après celui où l'on est. Le nom se tape, Entrée prend.
    await b.cliquer('étape fx0');
    await b.cliquer('un effet de plus');
    for (const lettre of 'bit') await b.frapper(lettre);
    await b.image();
    expect((await noms(b)).filter((n) => n.startsWith('prendre '))).toEqual(['prendre bits']);
    await b.frapper('Enter');
    await b.image();
    expect([await effets(b), await etape(b)]).toEqual([['distorsion', 'bits', 'echo', 'chorus'], 'fx1']);

    // Un LFO mène l'écho ; on le tire en tête, en jouant.
    const cible = `${A}.projet.pistes[${BASSE}].son.fils[30].cible`;
    await b.app.page(`${A}.faire({ op: 'poser_fil', tranche: ${BASSE}, rang: 30, fil: { source: 'lfo1', cible: 'echo.retour@2', reglages: { 'fil.quantite': 40 } } })`); // prettier-ignore
    await b.cliquer('lecture');
    await b.cliquer('étape fx2');
    await b.cliquer('réglage echo.retour@2');
    const avant = await pistes(b);
    const [de, vers] = [await b.ou('étape fx2'), await b.ou('étape fx0')];
    await b.tirer('étape fx2', vers.mx - de.mx, 0);
    expect([await effets(b), await etape(b), await croix(b)]).toEqual([['echo', 'distorsion', 'bits', 'chorus'], 'fx0', 'echo.retour@0']); // prettier-ignore
    expect(await b.app.page(cible)).toBe('echo.retour');
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(avant);

    // SWAP le change à sa place ; TURN OFF, puis un double clic, l'éteignent et le rallument ; REMOVE l'ôte.
    await b.cliquer('étape fx1');
    await b.cliquer('changer');
    await b.cliquer('prendre reverbe');
    expect(await effets(b)).toEqual(['distorsion', 'reverbe', 'echo', 'chorus']);
    const actif = { tranche: BASSE, rang: 1, id: 'emplacement.actif' } as const;
    await b.cliquer('allumer');
    expect(await b.valeur(actif)).toBe(0);
    await b.cliquer('étape fx1', { fois: 2 });
    expect(await b.valeur(actif)).toBe(1);
    await b.cliquer('ôter');
    expect([await effets(b), await etape(b)]).toEqual([['distorsion', 'echo', 'chorus'], 'fx0']);
    expect(await b.app.page(cible)).toBe('echo.retour@2');
    // CANCEL et Échap ne changent rien ; un autre bras referme le choix.
    const ici = await pistes(b);
    await b.cliquer('un effet de plus');
    await b.cliquer('CANCEL');
    await b.cliquer('un effet de plus');
    await b.frapper('Escape');
    await b.cliquer('un effet de plus');
    await b.cliquer('ligne 5');
    expect([await b.app.page(`${SON}.choix`), await etape(b), await pistes(b)]).toEqual([null, 'fut', ici]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('huit effets : la chaîne est pleine, + s’en va, tout se touche encore', async () => {
    const b = await ouvrirLeBureau('sound-huit', TAILLES.petite);
    await dansSound(b, BASSE);
    for (const sorte of ['egaliseur', 'bits', 'pli', 'echo', 'reverbe', 'chorus', 'phaser', 'limiteur']) {
      await b.cliquer('un effet de plus');
      await b.cliquer(`prendre ${sorte}`);
    }
    expect(await noms(b)).not.toContain('un effet de plus');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await photo(b, 'petite-huit');
    await b.cliquer('COMPO');
    expect(await noms(b)).not.toContain('un effet de plus');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await photo(b, 'petite-huit-compo');
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un kit', () => {
  it('ses huit fûts se choisissent, le même réglage suit ; son niveau et sa place', async () => {
    const b = await ouvrirLeBureau('sound-kit');
    await dansSound(b, KIT);
    expect(await etape(b)).toBe('fut');
    await b.cliquer('réglage fut_huit.declin@0');
    for (const [f, nom] of [
      [3, 'Open'],
      [1, 'Snare'],
      [7, 'Ride'],
    ] as const) {
      // prettier-ignore
      await b.cliquer(`fût ${nom}`);
      expect([await b.app.page(`${ICI}.futs.choisi`), await croix(b)]).toEqual([f, `fut_huit.declin@${f}`]);
      const tout = await pistes(b);
      await b.tirer(`réglage fut_huit.declin@${f}`, -40, 0);
      expect(await pistes(b)).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await pistes(b)).toBe(tout);
    }
    const niveau = (await noms(b)).find((n) => /^réglage fut.*volume@7$/.test(n)) ?? '';
    const tout = await pistes(b);
    await b.tirer(niveau, -40, 0);
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    await b.cliquer('étape kit');
    await b.tirer('réglage macro.valeur@5', -40, 0);
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
  });
});

describe('dans COMPO', () => {
  it('ALL SETTINGS mène à SOUND ; un effet s’y allume, s’y dose, s’y ajoute', async () => {
    const b = await ouvrirLeBureau('sound-compo');
    await dansSound(b, BASSE);
    await b.cliquer('COMPO');
    await b.cliquer('un effet de plus');
    expect(await b.app.page(`${ICI}.bureau.lieu + ' ' + ${SON}.choix`)).toBe('sound ajouter');
    await b.cliquer('prendre echo');
    await b.cliquer('COMPO');
    const dose = { tranche: BASSE, rang: 0, id: 'echo.melange' } as const;
    const avant = await b.valeur(dose);
    await b.tirer('dose de l’effet 0', avant > 50 ? -50 : 50, 0);
    expect(Math.abs((await b.valeur(dose)) - avant)).toBeGreaterThan(20);
    await b.cliquer('défaire');
    expect(await b.valeur(dose)).toBe(avant);
    await b.cliquer('allumer l’effet 0');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'emplacement.actif' })).toBe(0);
    await b.cliquer('finir l’effet 0');
    expect([await b.app.page(`${ICI}.bureau.lieu`), await etape(b)]).toEqual(['sound', 'fx0']);
    await b.cliquer('COMPO');
    await b.cliquer('tous les réglages');
    expect(await b.app.page(`${ICI}.bureau.lieu`)).toBe('sound');
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Des gestes au hasard dans SOUND seul : ses étapes, ses effets, ses réglages, les bras, les fûts. */
const auHasard = (combien: number): string => `(async () => {
  const { ecran, atelier, bureau, son } = ${ICI}, erreurs = [], vues = new Set();
  let g = 6200, t = 3e7;
  const al = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const dire = console.error;
  console.error = (...x) => { erreurs.push(x.map((y) => y?.stack ?? String(y)).join(' ').slice(0, 400)); };
  addEventListener('error', (e) => erreurs.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason?.stack ?? e.reason).slice(0, 400)));
  let n = 0;
  for (; n < ${combien} && erreurs.length === 0; n++) {
    ecran.image(); t += 40 + al() * 500;
    if (bureau.lieu !== 'sound') bureau.aller('sound');
    if (bureau.feuille !== null) bureau.fermer();
    if (al() < 0.03) bureau.choisir(atelier.places[Math.floor(al() * atelier.places.length)]);
    ecran.image();
    vues.add(son.etape + son.page + (son.choix ?? ''));
    const C = ecran.cibles.filter((q) => /^(réglage|le dessin|étape|page|un effet|prendre|allumer|changer|ôter|fût|CANCEL|défaire|refaire)/.test(q.nom));
    const q = C[Math.floor(al() * C.length)], maj = { maj: al() < 0.2, alt: false, cmd: false };
    const [x, y] = [q.x + al() * q.l, q.y + al() * q.h];
    ecran.survoler({ x, y });
    if (al() < 0.1) for (let i = 0; i < 4; i++) ecran.souris.rouler(x, y, 0, (al() - 0.5) * 200, t + i, maj);
    else for (let f = al() < 0.25 ? 2 : 1; f > 0; f--) {
      ecran.souris.appuyer(x, y, t += 60, maj);
      if (al() < 0.5) for (let k = 0; k < 4; k++) { ecran.souris.bouger(x + (al() - 0.5) * 400, y + (al() - 0.5) * 100, maj); if (al() < 0.3) ecran.image(); }
      ecran.souris.lacher(al() < 0.05);
    }
    ecran.image();
    if (ecran.toile.cadres > 1) erreurs.push('deux cadres : ' + q.nom);
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  // Tout se défait : le morceau d'avant.
  while (atelier.aAnnuler !== null) atelier.annuler();
  console.error = dire;
  return { n, erreurs, vues: vues.size, moteur: ${ICI}.magasin.moteur.etat };
})()`;
it(
  'trois mille gestes au hasard, en lecture ; tout défait, le morceau est celui du départ',
  { timeout: 300_000 },
  async () => {
    const b = await ouvrirLeBureau('sound-hasard');
    const tout = await pistes(b);
    await b.cliquer('lecture');
    const r = await b.app.page<{ n: number; erreurs: string[]; vues: number; moteur: string }>(auHasard(3000));
    expect(r.erreurs).toEqual([]);
    expect([r.n, r.moteur]).toEqual([3000, 'pret']);
    expect(r.vues).toBeGreaterThan(20);
    expect(await pistes(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  },
);

describe('à l’œil', () => {
  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[t].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrirLeBureau(`sound-photos-${t}`, TAILLES[t], { finesse: 2 });
      await dansSound(b, BASSE);
      for (const sorte of ['distorsion', 'echo', 'reverbe']) {
        await b.cliquer('un effet de plus');
        if (sorte === 'echo') await photo(b, `${t}-choix`);
        await b.cliquer(`prendre ${sorte}`);
      }
      await photo(b, `${t}-effet`);
      await b.cliquer('étape filtre');
      await photo(b, `${t}-filtre`);
      if (t === 'portable')
        for (const e of ['osc', 'env', 'lfo']) {
          await b.cliquer(`étape ${e}`);
          await photo(b, `${t}-${e}`);
        }
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      await b.cliquer('lecture');
      await b.attendre('elle avance', `${ICI}.battement.direct.pas > 6`);
      await photo(b, `${t}-joue`);
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = (avant, fois = 200) => { let t = 0; for (let i = 0; i < fois; i++) { avant(i); const de = performance.now(); e.image(); t += performance.now() - de; } return +(t / fois).toFixed(2); };
        dit['en lecture'] = mesurer(() => {});
        dit['en réglant, en lecture'] = mesurer((i) => ${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'filtre1.coupure' }, 200 + 50 * (i % 50), 9e8));
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        ${SON}.choisir('ajouter');
        dit['le choix, en lecture'] = mesurer(() => {});
        for (const [z, [n, c]] of Object.entries(e.releve)) dit[z] = +(c / n).toFixed(2);
        return dit;
      })()`);
      writeFileSync(join(BUILD, '..', `bureau-sound-image-${t}.txt`), `${s(cout)} ms, à ${TAILLES[t].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      // La visée est 4 ms ; l'essai laisse de la marge à une machine chargée, le relevé dit le vrai chiffre.
      expect(cout['en réglant, en lecture']).toBeLessThan(16);
      await b.cliquer('lecture');
      await b.app.page(`${SON}.fermer()`);
      await b.app.page(`(${ICI}.bureau.choisir(${KIT}), 0)`);
      await photo(b, `${t}-fut`);
      await b.cliquer('étape kit');
      await photo(b, `${t}-kit`);
      await b.cliquer('COMPO');
      await photo(b, `${t}-compo-kit`);
      expect(await b.plaintes()).toEqual([]);
    });
});
