// La nouvelle fenêtre du Mac (S601) devant le vrai moteur, sous une vraie souris : la barre, la colonne des bras, un nom
// qu'on écrit, le passage d'une fenêtre à l'autre pendant la lecture, trente morceaux de la DS, vingt mille gestes au
// hasard, et ce que coûte une image. Les photos aux quatre tailles : mac/build/bureau-photos/.
// Tout cela passe dans COMPO et sa colonne des bras, et dans COMPOSE, qui les remplace (S834).
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { auMorceau, ecrireProjet, type Adresse } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert, type OptionsDuBureau } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { morceauxDeLaDs } from './bureau-morceaux';
import { laDemoReprise, partir, s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const volume = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.volume' });
const muet = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.muet' });
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const LIEUX = ['compo', 'compose'] as const;
type Lieu = (typeof LIEUX)[number];
const ouvrir = async (
  lieu: Lieu,
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => {
  const b = await ouvrirLeBureau(`${nom}-${lieu}`, taille, o);
  // L'app s'ouvre sur COMPOSE (S832) ; la page d'avant est à View › Classic page.
  if (lieu === 'compo') {
    await b.app.demander({ faire: 'menu', id: 'page-classique' });
    await b.attendre('la page d’avant', `${ICI}.bureau.lieu === 'compo'`);
    await b.image();
  }
  return b;
};
/** Un mot du bras choisi : un bouton de sa colonne dans COMPO, une ligne de son menu dans COMPOSE (S821). */
async function surLeBras(lieu: Lieu, b: BureauOuvert, mot: string): Promise<void> {
  if (lieu === 'compo') return b.cliquer(mot);
  await b.auMenu(`ligne ${await b.app.page<number>(`${ICI}.bureau.place`)}`, mot);
}
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;

describe.each(LIEUX)('la barre et les bras, dans %s', (lieu) => {
  it('lire, le tempo, défaire ; choisir, couper, écouter seul, régler, ranger, nommer', async () => {
    const b = await ouvrir(lieu, 'bureau-gestes');
    const tempo = (): Promise<number> => b.valeur(auMorceau('morceau.tempo'));
    const places = (): Promise<number[]> => b.app.page(`${A}.places`);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    // Un lieu pas fait est éteint, et ne se touche pas.
    const faits = [...(await b.app.page<string[]>(`${ICI}.bureau.lieux.filter((l) => ${ICI}.bureau.estFait(l)).map((l) => l.toUpperCase())`)), 'REC']; // prettier-ignore
    expect(faits).toContain('MIX');
    expect((await noms(b)).filter((n) => /^(COMPOSE|COMPO|SOUND|MIX|LIVE|REC)$/.test(n))).toEqual(faits);
    // La fenêtre se prend entre les cibles, jamais dessus.
    const [prises, cibles] = [
      await b.app.page<{ x: number; l: number }[]>(`${ICI}.ecran.prises`),
      (await b.cibles()).filter((q) => q.y < 60 && q.nom !== 'elle'),
    ];
    expect(prises.length).toBeGreaterThan(2);
    for (const p of prises)
      for (const q of cibles) expect(p.x + p.l <= q.x + 0.01 || p.x >= q.x + q.l - 0.01).toBe(true);

    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 3`);
    const t0 = await tempo();
    await b.tirer('tempo', 0, -40);
    expect(await tempo()).toBeGreaterThan(t0);
    await b.cliquer('défaire');
    expect(await tempo()).toBe(t0);
    expect(await noms(b)).not.toContain('défaire');
    await b.cliquer('refaire');
    await b.cliquer('tempo', { fois: 2 });
    expect(await tempo()).toBe(120);
    await b.rouler('tempo', -50);
    expect(await tempo()).toBeGreaterThan(120);

    // Le volume se tire de côté ; ⇧, dix fois plus fin ; la molette n'y touche pas.
    const v0 = await b.valeur(volume(1));
    await b.tirer('ligne 2', 60, 0);
    const v1 = await b.valeur(volume(1));
    expect(v1).toBeGreaterThan(v0);
    expect(await b.app.page(`${A}.piste`)).toBe(1);
    await b.rouler('ligne 2', -200);
    expect(await b.valeur(volume(1))).toBe(v1);
    await b.tirer('ligne 2', -60, 0, { maj: true });
    const v2 = await b.valeur(volume(1));
    expect(v2).toBeLessThan(v1);
    expect(v1 - v2).toBeLessThan((v1 - v0) / 3);
    await b.frapper('z', { cmd: true });
    await b.frapper('z', { cmd: true });
    expect(await b.valeur(volume(1))).toBe(v0);

    // Tirer vers le bas la range, en un seul « défaire » ; elle reste choisie.
    const avant = await places();
    const ligne = await b.ou('ligne 1');
    await b.tirer('ligne 1', 0, 2 * ligne.h);
    expect(await places()).toEqual([avant[1], avant[2], avant[0], ...avant.slice(3)]);
    expect(await b.app.page(`${ICI}.bureau.place`)).toBe(3);
    await b.frapper('z', { cmd: true });
    expect(await places()).toEqual(avant);

    await b.cliquer('couper 3');
    expect(await b.valeur(muet(2))).toBe(1);
    await b.attendre('le moteur la tait', `${A}.entendues[2] === false`);
    await b.cliquer('couper 3');
    await b.cliquer('couper 1', { droit: true });
    await b.attendre('les autres se taisent', `${A}.entendues[0] !== false && ${A}.entendues[1] === false`);
    await b.cliquer('couper 1', { droit: true });
    // La pieuvre choisit un bras.
    await b.cliquer('elle', { ou: [0.95, 0.8] });
    expect(await b.app.page(`${ICI}.bureau.place`)).toBe(5);

    // Un double clic nomme ; ce qu'on tape va dans un vrai champ : ni l'espace ni les chiffres n'en sortent.
    await b.cliquer('ligne 2', { fois: 2 });
    await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
    for (const c of 'sub 2') await b.frapper(c);
    await photo(b, 'nommer');
    await b.frapper('Enter');
    await b.image();
    expect(await b.app.page(`[${A}.nomDe(1), ${A}.joue, ${ICI}.bureau.place]`)).toEqual(['sub 2', true, 2]);
    await surLeBras(lieu, b, 'NAME');
    await b.frapper('x');
    await b.frapper('Escape');
    expect(await b.app.page(`${A}.nomDe(1)`)).toBe('sub 2');
    // Un clic ailleurs pose le nom.
    await surLeBras(lieu, b, 'NAME');
    await b.frapper('y');
    await b.cliquer('ligne 3');
    expect(await b.app.page(`[${A}.nomDe(1), ${ICI}.bureau.place]`)).toEqual(['y', 3]);

    // Ce que la page dit de travers s'entend : sans cela, « aucune plainte » ne dirait rien.
    await b.app.page(`void setTimeout(() => { throw new TypeError('exprès'); }, 0)`);
    await b.image();
    expect((await b.plaintes()).filter((x) => x.includes('exprès'))).toHaveLength(1);

    await b.frapper(' ');
    await b.attendre('elle s’arrête', `${A}.joue === false`);
    await b.frapper('a');
    expect(await b.app.page(`${A}.jeu.notes.length`)).toBe(0);
    expect((await b.plaintes()).filter((x) => !x.includes('exprès'))).toEqual([]);
  });

  it('ajouter, copier, ôter, changer de type ; à huit bras, un neuvième ne se demande pas', async () => {
    const b = await ouvrir(lieu, 'bureau-pistes');
    const combien = (n: number): Promise<unknown> => b.attendre(`${n} bras`, `${A}.places.length === ${n}`);
    await b.cliquer('ajouter un bras');
    // Les six types, et INPUT dessous.
    const types = (await noms(b)).filter((n) => n.startsWith('type ')).map((n) => n.slice(5));
    expect(types).toEqual(['accords', 'basse', 'arpege', 'melodie', 'batterie', 'boucle', 'entree']);
    await b.cliquer('type melodie');
    await combien(6);
    await b.attendre('la feuille se referme', `${ICI}.bureau.feuille === null`);
    expect(await b.app.page(`${ICI}.bureau.place`)).toBe(6);
    await surLeBras(lieu, b, 'COPY');
    await combien(7);
    await b.cliquer('ajouter un bras');
    await b.cliquer('type basse');
    await combien(8);
    await b.image();
    expect(await noms(b)).not.toContain('ajouter un bras');
    if (lieu === 'compo') expect(await noms(b)).not.toContain('COPY');
    else {
      await b.cliquer('ligne 8', { droit: true });
      const menu = await noms(b);
      expect(menu).toContain('menu : REMOVE');
      expect(menu).not.toContain('menu : COPY');
      await b.frapper('Escape');
    }
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(BORDS)).toEqual([]);
    await surLeBras(lieu, b, 'REMOVE');
    await combien(7);
    await b.cliquer('défaire');
    await combien(8);
    // Changer de type garde sa place et ses pas.
    await b.cliquer('ligne 2');
    await surLeBras(lieu, b, 'TYPE');
    await b.cliquer('type melodie');
    await b.attendre('une mélodie', `${A}.projet.places.length === 8 && ${ICI}.bureau.place === 2 && ${A}.aAnnuler?.op === 'changer_sorte'`); // prettier-ignore
    await b.frapper('Escape');
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe(null);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });
});

describe.each(LIEUX)('un bras qui s’en va sous la souris, dans %s', (lieu) => {
  it('défait, l’écran le montre encore une image : il ne se choisit plus ; le dernier laisse la place à un autre', async () => {
    const b = await ouvrir(lieu, 'bureau-parti');
    await b.cliquer('ajouter un bras');
    await b.cliquer('type melodie');
    await b.attendre('6 bras', `${A}.places.length === 6 && ${ICI}.bureau.feuille === null`);
    await b.image();
    await b.app.page(`(() => {
      const ligne = ${ICI}.ecran.cibles.findLast((q) => q.nom === 'ligne 6');
      ${A}.annuler(); ligne.faire();
    })()`);
    await b.image();
    expect(await b.app.page(`[${A}.places.length, ${ICI}.bureau.place]`)).toEqual([5, 5]);
    // Un seul bras, ôté sous chaque feuille du dossier ; moins celles qui cherchent une carte, une DS, un fichier à écrire.
    await b.app.page(`void ${A}.places.slice(1).forEach((tranche) => ${A}.faire({ op: 'retirer_piste', tranche }))`);
    const feuilles = readdirSync(join(import.meta.dirname, '../../src/interface/bureau/feuilles')).filter(
      (nom) => !['ds', 'export', 'importer'].includes(nom),
    );
    const vues = await b.app.page<Record<string, (string | null)[]>>(`(async () => {
      const { atelier, bureau } = ${ICI}, vues = {}, tranche = atelier.places[0];
      const image = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      for (const nom of ${s(feuilles)}) {
        const l = (vues[nom] = []);
        bureau.fermer(); bureau.ouvrir(nom); await image(); l.push(bureau.feuille);
        atelier.faire({ op: 'retirer_piste', tranche }); await image(); l.push(bureau.feuille);
        atelier.annuler(); await image(); l.push(bureau.feuille);
      }
      return vues;
    })()`);
    // Ce qu'il a laissé ouvert en partant ne se rouvre pas, sur lui ni sur un autre.
    const dUnBras = ['banque', 'neuf', 'scene', 'type'];
    for (const nom of feuilles)
      expect([nom, ...(vues[nom] ?? [])]).toEqual([nom, nom, ...(dUnBras.includes(nom) ? ['neuf', null] : [nom, nom])]);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });
});

describe('d’une fenêtre à l’autre, d’office', () => {
  it('d’office, l’app s’ouvre sur la nouvelle, avec son morceau ; celle d’avant, choisie au menu, le reste', async () => {
    const chemin = join(PHOTOS, 'd-office.atelier');
    writeFileSync(chemin, ecrireProjet(laDemoReprise()));
    const p = await partir('bureau-d-office', { env: { ATELIER_FENETRE: 'neuve', ATELIER_FICHIER: chemin } });
    const bras = await p.attendre<number>(
      'la nouvelle, sans rien toucher',
      `${ICI}?.ecran.images > 0 && ${ICI}.atelier.places.length`,
    );
    expect(bras).toBe(5);
    expect(await p.app.page('document.querySelector(".modes") === null')).toBe(true);
    await p.app.demander({ faire: 'menu', id: 'fenetre-classique' });
    await p.attendre('celle d’avant', `${ICI} === undefined && document.querySelector('.modes') !== null`);
    await p.app.demander({ faire: 'tuer-la-page' });
    await new Promise((ok) => setTimeout(ok, 800));
    await p.attendre('celle d’avant, encore', `${ICI} === undefined && document.querySelector('.modes') !== null`);
  });
});

describe.each(LIEUX)('d’une fenêtre à l’autre, depuis %s', (lieu) => {
  it('en lecture, rien ne part au moteur, la position ne saute pas ; et le choix se garde', async () => {
    const b = await ouvrir(lieu, 'bureau-passage');
    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 2`);
    // Tout ce qui part vers le moteur, et le silence le plus long entre deux relevés qui s'entendent.
    await b.app.page(`void (window.partis = [], ${ICI}.magasin.suivreEnvois((m) => window.partis.push(m.type)))`);
    const etat = async (): Promise<{ moteur: { pid: number } }> => (await b.app.demander({ faire: 'etat' })) as never;
    const { pid } = (await etat()).moteur;
    await b.oublier();
    const passer = async (neuve: boolean): Promise<void> => {
      await b.app.demander({ faire: 'menu', id: neuve ? 'fenetre-neuve' : 'fenetre-classique' });
      await b.attendre(neuve ? 'la nouvelle' : 'celle d’avant', neuve ? `${ICI}?.ecran.images > 0` : `document.querySelector('.fenetre.modes') !== null && window.bureauOuvert === undefined`); // prettier-ignore
      await b.releves(4);
    };
    for (let i = 0; i < 6; i++) await passer(i % 2 === 1);
    const r = await b.app.page<{ partis: string[]; sauts: number[]; creux: number; n: number }>(`(() => {
      const l = window.releves, sauts = [];
      for (let i = 1; i < l.length; i++) { const d = l[i].pas - l[i - 1].pas; if (!(d >= 0 && d < 8)) sauts.push([l[i - 1].pas, l[i].pas]); }
      let creux = 0, de = 0;
      for (const [i, x] of l.entries()) { if (Math.max(...x.c) > -60) de = i; creux = Math.max(creux, i - de); }
      return { partis: [...new Set(window.partis)], sauts, creux, n: l.length };
    })()`);
    writeFileSync(join(BUILD, `bureau-passage-${lieu}.txt`), `${s(r)}\nsix passages en lecture : ce qui est parti au moteur, les sauts de la position, le plus long silence en relevés\n`); // prettier-ignore
    expect(r.sauts).toEqual([]);
    // COMPOSE tient la section en boucle (LOOP) : partir vers la page d'avant la lâche, et c'est tout ce qui part.
    expect(r.partis).toEqual(lieu === 'compose' ? ['partie_tenue'] : []);
    expect(r.creux).toBeLessThan(4);
    expect((await etat()).moteur.pid).toBe(pid);
    expect(await b.app.page(`${A}.joue`)).toBe(true);

    // Ce qu'elle n'a pas encore s'ouvre par-dessus ; ses touches sont à elle, Échap la ferme.
    await b.app.demander({ faire: 'menu', id: 'reglages' });
    await b.attendre('les réglages', `${ICI}.bureau.feuille === 'reglages'`);
    await photo(b, 'reglages');
    await b.frapper('Escape');
    await b.attendre('refermés', `${ICI}.bureau.feuille === null`);
    await b.app.demander({ faire: 'menu', id: 'controleurs' });
    // Les contrôleurs ont leur page ici, sans machine (S632) : plus rien ne ramène à la fenêtre d'avant.
    await b.attendre('la page MIDI', `${ICI}?.reglages.onglet === 'horloge' && ${ICI}.bureau.feuille === 'reglages'`);
    expect(await b.app.page(`document.querySelector('.fenetre.modes')`)).toBe(null);
    expect(await b.plaintes()).toEqual([]);
  });
  it('le choix se garde : la page revenue montre la nouvelle, sur un morceau vide ; sans bras, elle en demande un ; le départ s’y ouvre', async () => {
    const b = await ouvrir(lieu, 'bureau-garde');
    await b.app.demander({ faire: 'tuer-la-page' });
    // Rechargée après un plantage, l'app repart d'un morceau vide, qui a ses cinq bras.
    let vus = 0;
    for (let i = 0; i < 200 && vus !== 5; i++) {
      await new Promise((ok) => setTimeout(ok, 50));
      vus = await noms(b).then((l) => l.filter((n) => n.startsWith('ligne ')).length, () => 0); // prettier-ignore
    }
    expect(vus).toBe(5);
    // Revenue, elle est sur son lieu d'office : on retourne sur celui qu'on essaie.
    await b.app.page(`void ${ICI}.bureau.aller('${lieu}')`);
    await b.image();
    // Sans plus aucun bras, il n'y a qu'une chose à faire, et elle ne se refuse pas.
    await b.app.page(`(() => { for (const tranche of [...${A}.places]) ${A}.faire({ op: 'retirer_piste', tranche }); })()`); // prettier-ignore
    await b.attendre('demander un bras', `${ICI}.bureau.feuille === 'neuf'`);
    await b.image();
    expect((await noms(b)).filter((n) => /^(CANCEL|TYPE|ligne)/.test(n))).toEqual([]);
    await b.cliquer('type accords');
    await b.attendre('son premier bras', `${A}.places.length === 1 && ${ICI}.bureau.feuille === null`);
    // La feuille des morceaux, sur ses cinq départs (S650) ; avant elle, celle de la fenêtre d'avant s'y ouvrait.
    await b.app.demander({ faire: 'menu', id: 'nouveau' });
    await b.attendre('le départ', `${ICI}.bureau.feuille === 'songs' && ${ICI}.chansons.neuf`);
    await b.ou('départ Techno');
    await photo(b, 'depart');
  });
});

describe.each(LIEUX)('les morceaux de la DS, dans %s', (lieu) => {
  it('trente s’ouvrent, se lisent et sonnent', async () => {
    const b = await ouvrir(lieu, 'bureau-ds');
    const morceaux = morceauxDeLaDs(join(b.dossier, 'sds'));
    expect(morceaux).toHaveLength(30);
    const muets: string[] = [];
    for (const { nom, projet } of morceaux) {
      const lu = { ok: true, chemin: `/${nom}.atelier`, nom, texte: ecrireProjet(projet) };
      expect(await b.app.page(`${A}.ouvrirLe(${s(lu)})`), nom).toBe(true);
      await b.image();
      expect(
        (await noms(b)).filter((n) => n.startsWith('ligne ')),
        nom,
      ).toHaveLength(projet.places.length);
      expect(await b.hors(), nom).toEqual([]);
      await b.oublier();
      await b.frapper(' ');
      await b.attendre(`${nom} se lit`, `window.ici?.lecture === 1 && ${ICI}.battement.direct.pas > 2`);
      const sonne = await b
        .attendre(`${nom} sonne`, `Math.max(...window.cretes) > -60`, 8000)
        .then(() => true, () => false); // prettier-ignore
      if (!sonne) muets.push(nom);
      await b.frapper(' ');
      await b.attendre(`${nom} s'arrête`, `window.ici?.lecture === 0`);
    }
    // Un morceau tiré au hasard peut ne rien jouer ; ceux du dépôt sonnent tous.
    expect(muets.filter((n) => !n.startsWith('tire-'))).toEqual([]);
    expect(muets.length).toBeLessThan(6);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe.each(LIEUX)('le fondu, depuis %s', (lieu) => {
  it('d’un lieu à l’autre, un ; aucun quand macOS demande de réduire les animations', async () => {
    const b = await ouvrir(lieu, 'bureau-fondu');
    const fondus = async (): Promise<number> => {
      const avant = await b.app.page<number>(`${ICI}.ecran.fondus`);
      await b.cliquer('MIX');
      if (lieu === 'compo') await b.cliquer('COMPO');
      // La barre n'a pas encore COMPOSE (S832).
      else await b.cliquer('COMPOSE');
      await b.image();
      return (await b.app.page<number>(`${ICI}.ecran.fondus`)) - avant;
    };
    await b.moinsDeMouvement(null);
    console.log(`cette machine, d’elle-même : ${await fondus()} fondus sur 2`);
    await b.moinsDeMouvement(true);
    expect(await fondus()).toBe(0);
    await b.moinsDeMouvement(false);
    expect(await fondus()).toBe(2);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe.each(LIEUX)('des gestes au hasard, depuis %s', (lieu) => {
  // Une minute et demie sur le Mac, le double sur une machine de GitHub.
  it('vingt mille, sans erreur', async () => {
    const b = await ouvrir(lieu, 'bureau-hasard');
    await b.app.page('void (window.peutPartir = true)');
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 1);
    for (let i = 0; i < 4; i++) {
      const r = await b.app.page<Bilan>(hasard(graine + i, 5000)); // prettier-ignore
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([5000, 'pret']);
      // Il ne tourne pas en rond dans un coin (un lieu, une feuille, un nombre de bras).
      expect(r.vues.length, s(r.vues)).toBeGreaterThan(8);
      expect(r.fondus).toBeGreaterThan(20);
    }
    expect(await b.plaintes()).toEqual([]);
  }, 900_000);
});

describe.each(LIEUX)('à l’œil, dans %s', (lieu) => {
  for (const [nom, taille] of Object.entries(TAILLES))
    it(`les photos à ${taille.join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(lieu, `bureau-photos-${nom}`, taille, { finesse: 2 });
      for (const t of ['melodie', 'batterie']) {
        await b.cliquer('ajouter un bras');
        await b.cliquer(`type ${t}`);
        await b.attendre('le bras', `${ICI}.bureau.feuille === null`);
      }
      await b.cliquer('ligne 3');
      await b.cliquer('lecture');
      await b.attendre('la seconde mesure', `${ICI}.battement.direct.pas > 20`);
      await photo(b, `${lieu}-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites(BORDS)).toEqual([]);

      // Le calcul de la page, à deux pixels par point, sans ce que fait la carte graphique.
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = ${MESURER}(e);
        dit['ce qui bouge'] = mesurer(() => {});
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        const [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        dit['en lecture, en moyenne'] = +((e.cout - c) / (e.images - n)).toFixed(2);
        const c2 = document.querySelector('.bureau canvas').getContext('2d');
        { let t = 0; for (let i = 0; i < 20; i++) { e.rangees = ''; const de = performance.now(); e.image(); c2.getImageData(0, 0, 1, 1); t += performance.now() - de; } dit['tout, peint'] = +(t / 20).toFixed(2); }
        return dit;
      })()`);
      writeFileSync(join(BUILD, `bureau-image-${lieu}-${nom}.txt`), `${s(cout)} ms, à ${taille.join(' × ')}, deux pixels par point\n`); // prettier-ignore
      // La visée est 4 ms ; l'essai laisse de la marge à une machine chargée, le relevé dit le vrai chiffre.
      expect(cout['tout']).toBeLessThan(16);

      await surLeBras(lieu, b, 'TYPE');
      await new Promise((ok) => setTimeout(ok, 250));
      await photo(b, `type-${lieu}-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites(BORDS)).toEqual([]);
      await b.cliquer('DONE');
      await b.cliquer('ajouter un bras');
      await new Promise((ok) => setTimeout(ok, 250));
      await photo(b, `neuf-${lieu}-${nom}`);
      expect(await b.petites(BORDS)).toEqual([]);
      expect(await b.plaintes()).toEqual([]);
    });
});
