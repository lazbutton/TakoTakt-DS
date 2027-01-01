// Chaque page avec le vrai moteur (S42) : ce qu'on y tourne s'entend, ce qu'on y dessine se retrouve, et ce qu'il
// montre vient de ce qui joue. Leurs gestes et leurs dessins ont déjà leurs essais, devant un faux moteur.
import { afterEach, describe, expect, it } from 'vitest';

import { MIXER } from '../../src/interface/textes/mixer';
import { MODULATION } from '../../src/interface/textes/modulation';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SCULPTER_FUT } from '../../src/interface/textes/sculpter-fut';
import { EFFETS_SCULPTER, MOUVEMENT } from '../../src/interface/textes/sculpter-mouvement';
import type { Operation } from '../../src/modele';
import { ouvrirLaGrille, type Grille } from './grille';
import {
  ACCORDS,
  BASSE,
  BATTERIE,
  laDemo,
  MUETTE,
  projetNu,
  projetFait,
  regle,
  SONNE,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;

/** Tient une note au clavier du Mac, ou la lâche. */
const tenir = (p: Grille, quoi: 'keydown' | 'keyup', code = 'KeyA'): Promise<unknown> =>
  p.app.page(`window.dispatchEvent(new KeyboardEvent('${quoi}', { code: '${code}', key: 'x', bubbles: true }))`);
/** Un sinus tenu, qui monte et s'éteint sans accroc. */
const sinus = (t: number): Operation[] => [
  regle(t, 'osc1.onde', 3),
  regle(t, 'osc1.phase', 1),
  regle(t, 'filtre1.actif', 0),
  regle(t, 'env_ampli.attaque', 5),
];
const effet = (tranche: number, emplacement: number, sorte: string, reglages: Record<string, number>): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement,
  effet: { sorte, reglages },
});
const fil = (tranche: number, rang: number, source: string, cible: string, quantite: number): Operation => ({
  op: 'poser_fil',
  tranche,
  rang,
  fil: { source, cible, reglages: { 'fil.quantite': quantite } },
});
const kicks = (...pas: number[]): Operation[] => pas.map((k) => regle(BATTERIE, 'frappe.actif', 1, k));

/** Sculpter la piste de ce nom, à la page de cet étage. */
async function sculpter(p: Grille, piste: string, page?: 'essentiel' | 'source' | 'filtres' | 'mouvement' | 'effets') {
  // Ses pages et son fil ne sont qu'à Expert (S213).
  await p.expert(true);
  await p.lieu('sculpter');
  await p.lieu('composer');
  await p.choisir(piste);
  await p.lieu('sculpter');
  if (page === undefined) return;
  await p.app.page(
    `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(SCULPTER.fil.etages[page])})).click()`,
  );
  await p.attendre(`la page ${page}`, `${q('.sculpter.grand')}.dataset.page === ${s(page)}`);
}
/** Un choix d'un menu ouvert, dont le texte répond à ce motif. */
async function choisir(p: Grille, motif: string): Promise<void> {
  const option = `[...document.querySelectorAll('[role=option]')].find((o) => ${motif}.test(o.innerText.trim()))`;
  await p.attendre(motif, `${option} !== undefined`);
  await p.app.page(`${option}.click()`);
}
/** Lier une source à un réglage, par la table des fils. */
async function lier(p: Grille, source: string, cible: string): Promise<void> {
  await p.app.page(`${q('.sculpter .page .fils [aria-haspopup=listbox]')}.click()`);
  await choisir(p, source);
  await choisir(p, cible);
  await p.attendre('le fil', `${q('.sculpter .page .fils [data-fil]')} !== null`);
}

describe('Son et Modulation', () => {
  it('Son : une coupure fermée s’entend sous la note tenue, rouverte aussi', async () => {
    const p = await ouvrirLaGrille('ecran-son', { projet: projetNu() });
    await sculpter(p, 'Chords', 'essentiel');
    await tenir(p, 'keydown');
    await p.sonne(ACCORDS, 10);
    await p.attendre('l’onde mesurée', `document.querySelectorAll('.fil svg[data-mesure=true]').length > 0`);
    const ouvert = await p.app.page<number>(`window.haut(${ACCORDS}, 10)`);
    await p.regler('filtre1.coupure', 'Home');
    await p.attendre('fermé', `window.haut(${ACCORDS}, 10) < ${ouvert - 20}`);
    await p.photo('ferme');
    await p.regler('filtre1.coupure', 'End');
    await p.attendre('rouvert', `window.bas(${ACCORDS}, 10) > ${ouvert - 1}`);
    await tenir(p, 'keyup');
    await p.tait(ACCORDS, 3);
    await p.sansReproche();
  });

  it('Modulation : un LFO dessiné se joue, s’enregistre et se retrouve', async () => {
    const p = await ouvrirLaGrille('ecran-lfo', {
      projet: projetNu(
        ...sinus(ACCORDS),
        regle(ACCORDS, 'ampli.volume', 50),
        fil(ACCORDS, 0, 'lfo1', 'ampli.volume', 50),
      ),
    });
    await sculpter(p, 'Chords', 'mouvement');
    await p.toucher(`${MODULATION.lfo.dessiner} : ${MOUVEMENT.lfo.nom(1)}`);
    await p.attendre('des points', `document.querySelectorAll('[data-point]').length > 1`);
    // Un point de plus, tiré vers le bas, et un segment courbé.
    await p.touche('Enter', {}, '[data-point="0"]');
    for (let i = 0; i < 12; i++) await p.touche('ArrowDown', {}, '[data-point="1"]');
    for (let i = 0; i < 3; i++) await p.touche('PageUp', {}, '[data-point="0"]');
    const points = await p.app.page<number>(`document.querySelectorAll('[data-point]').length`);
    await p.photo('dessin');
    await tenir(p, 'keydown');
    await p.attendre('il s’entend', `window.haut(${ACCORDS}, 30) - window.bas(${ACCORDS}, 30) > 2`);
    await p.attendre(
      'sa valeur bouge',
      `new Set(window.recus.filter((m) => m.type === 'modulations').map((m) => m.valeurs[0])).size > 10`,
    );
    await tenir(p, 'keyup');
    const { chemin, projet } = await p.enregistrer('LFO');
    const dessin = projet.pistes[ACCORDS]?.son.dessins['lfo1'] as number[][];
    expect(dessin).toHaveLength(points);
    expect(dessin[0]?.[2]).toBeGreaterThan(0.2);
    // Une autre forme : les points s'en vont ; le fichier rouvert les rend.
    await p.regler('lfo1.forme', 'Home');
    await p.attendre('plus de dessin', `document.querySelectorAll('[data-point]').length === 0`);
    await p.app.demander({ faire: 'dialogues', chemins: ['abandonner', chemin] });
    await p.touche('o', { metaKey: true });
    await p.attendre('le dessin rouvert', `document.querySelectorAll('[data-point]').length === ${points}`);
    expect((await p.enregistrer('LFO bis')).projet.pistes[ACCORDS]?.son.dessins).toEqual({ lfo1: dessin });
    await p.sansReproche();
  });

  it('Modulation : le suiveur écoute le kick, et creuse la piste à chaque frappe', async () => {
    const p = await ouvrirLaGrille('ecran-suiveur', {
      projet: projetNu(...sinus(ACCORDS), regle(ACCORDS, 'suiveur.relache', 100), ...kicks(0, 8)),
    });
    await sculpter(p, 'Chords', 'mouvement');
    await lier(p, '/Follower/i', '/volume/i');
    const quantite = '.sculpter .page .fils [data-fil] [role=slider]';
    for (let i = 0; i < 5; i++) await p.touche('PageDown', {}, quantite);
    await p.lire();
    await tenir(p, 'keydown');
    await p.sonne(ACCORDS, 5);
    await p.attendre('une mesure', 'window.ici.pas_morceau > 18');
    await p.photo('suiveur');
    // Juste après la frappe, puis loin d'elle.
    const bas = `Math.min(...window.entre(${ACCORDS}, 0.3, 1.5, 8))`;
    const haut = `Math.max(...window.entre(${ACCORDS}, 6, 8, 8))`;
    await p.attendre('la piste se creuse', `${haut} - ${bas} > 3`);
    const suiveur = (await p.recus('modulations')).map((m) => m.suiveur);
    expect(Math.max(...suiveur) - Math.min(...suiveur)).toBeGreaterThan(0.2);
    await p.sansReproche();
  });
});

describe('Effets, en jouant', () => {
  /** Le plus haut qu'on ait vu loin au-dessus d'un sinus tenu (3,5 à 20 kHz, en dB) pendant ce geste, et jusqu'à
   * douze spectres plus tard. Il n'y a rien là-haut qu'un claquement. */
  async function auDessus(p: Grille, geste: () => Promise<unknown>, fait = 'true'): Promise<number> {
    const aigus = `window.recus.filter((m) => m.type === 'spectres').map((m) => Math.max(...m.tranches[${ACCORDS}].points.slice(48)))`;
    await p.oublier();
    await geste();
    await p.attendre(`fait : ${fait}`, fait);
    await p.attendre('douze spectres', `${aigus}.length > 12`);
    expect(await p.app.page<number>('Math.min(...window.releves.map((r) => r.c[0]))')).toBeGreaterThan(-4);
    return Math.max(...(await p.app.page<number[]>(aigus)));
  }
  const carte = (rang: number): string => `[data-emplacement="${rang}"] [role=button]`;
  /** Le nom de l'effet de cet emplacement, « Libre » sans rien. */
  const nomDe = (rang: number): string => `${q(`[data-emplacement="${rang}"] .nom`)}.textContent.trim()`;
  const voyant = (rang: number, nom: string): string =>
    `[data-emplacement="${rang}"] [aria-label="${EFFETS_SCULPTER.allumer(nom)}"]`;
  const cliquer = (p: Grille, selecteur: string): Promise<unknown> => p.app.page(`${q(selecteur)}.click()`);
  /** Pose cet effet dans l'emplacement libre, par son menu. */
  async function poser(p: Grille, rang: number, nom: string): Promise<void> {
    await p.touche('Enter', {}, carte(rang));
    await choisir(p, `/^${nom}$/`);
  }
  /** Un sinus tenu, la page des effets ouverte, et les spectres demandés sans cesse. */
  async function tenue(nom: string, ...plus: Operation[]): Promise<Grille> {
    const p = await ouvrirLaGrille(nom, { projet: projetNu(...sinus(ACCORDS), ...plus) });
    await sculpter(p, 'Chords', 'effets');
    await tenir(p, 'keydown');
    await p.sonne(ACCORDS, 20);
    await p.app.page(`void setInterval(() => window.atelier.moteur.envoyer(1,
      [{ type: 'ecoute', sondes: ${ACCORDS}, spectres: 1 }]), 100)`);
    await p.attendre('les spectres', `window.recus.filter((m) => m.type === 'spectres').length > 6`);
    return p;
  }
  /** Un saut franc d'un cinquième du son fait −50 dB là-haut ; un fondu de 5 ms, moins de −75. */
  const SANS_CLIC = -70;

  /** Un claquement est plus ou moins haut selon l'endroit du sinus où tombe le geste (nul, à un passage par zéro) : on
   * recommence, et l'on garde le pire. */
  const FOIS = 5;

  it('déplacer, couper, retirer, poser sous une note tenue : rien ne s’arrête, rien ne claque', async () => {
    // À plat, un Égaliseur et une Largeur ne changent rien au son.
    const p = await tenue('ecran-effets', effet(ACCORDS, 0, 'egaliseur', {}));
    const vus: Record<string, number> = {};
    const voir = async (quoi: string, geste: () => Promise<unknown>, fait?: string): Promise<void> => {
      vus[quoi] = Math.max(vus[quoi] ?? -200, await auDessus(p, geste, fait));
    };
    await voir('au calme', () => Promise.resolve());
    for (let i = 0; i < FOIS; i++) {
      await voir('déplacé', () => p.touche('ArrowRight', {}, carte(0)), `${nomDe(1)} === 'EQ'`);
      await voir('ramené', () => p.touche('ArrowLeft', {}, carte(1)), `${nomDe(0)} === 'EQ'`);
      await voir('posé, sans retard', () => poser(p, 1, 'Width'), `${nomDe(1)} === 'Width'`);
      await voir(
        'retiré, sans retard',
        () => p.touche('Delete', {}, carte(1)),
        `${nomDe(1)} === '${EFFETS_SCULPTER.libre}'`,
      );
      await voir('coupé', () => cliquer(p, voyant(0, 'EQ')));
      // Rallumé, il claque (plus bas) : hors de la mesure.
      await cliquer(p, voyant(0, 'EQ'));
      await p.releves(15);
      await voir('retiré', () => p.touche('Delete', {}, carte(0)), `${nomDe(0)} === '${EFFETS_SCULPTER.libre}'`);
      await p.annuler();
      await p.attendre('l’Égaliseur rendu', `${nomDe(0)} === 'EQ'`);
      await p.releves(15);
    }
    for (const [quoi, niveau] of Object.entries(vus)) expect(niveau, quoi).toBeLessThan(SANS_CLIC);
    await p.sansReproche();
  });

  // Deux défauts d'Emplacement::traiter (moteur/src/effets/chaine.cpp), pour les quatorze effets qui ont du retard
  // (suréchantillonnés, ou qui anticipent) : à −49 et −55 dB là-haut, ça claque.
  // Posé (ou rendu par une annulation) : la ligne à retard ne s'écrit pas tant qu'il n'y a pas d'effet, celui qui
  // arrive y relit du vide.
  it.each(['EQ', 'Limiter'])('%s, posé sous une note tenue, ne claque pas', async (nom) => {
    const p = await tenue(`ecran-pose-${nom.slice(-5)}`);
    let pire = -200;
    for (let i = 0; i < FOIS; i++) {
      pire = Math.max(pire, await auDessus(p, () => poser(p, 0, nom), `${nomDe(0)} !== '${EFFETS_SCULPTER.libre}'`));
      await p.touche('Delete', {}, carte(0));
      await p.attendre('retiré', `${nomDe(0)} === '${EFFETS_SCULPTER.libre}'`);
      await p.releves(15);
    }
    expect(pire).toBeLessThan(SANS_CLIC);
  });
  // Rallumé : vidé, il ne rend rien le temps de son retard, pendant que son fondu monte déjà.
  it('un effet rallumé sous une note tenue ne claque pas', async () => {
    const p = await tenue('ecran-rallume', effet(ACCORDS, 0, 'egaliseur', { 'emplacement.actif': 0 }));
    let pire = -200;
    for (let i = 0; i < FOIS; i++) {
      pire = Math.max(pire, await auDessus(p, () => cliquer(p, voyant(0, 'EQ'))));
      await cliquer(p, voyant(0, 'EQ'));
      await p.releves(15);
    }
    expect(pire).toBeLessThan(SANS_CLIC);
  });

  it('la Pompe suit le kick, la Porte se ferme, un LFO mène un effet : l’écran le montre', async () => {
    const p = await ouvrirLaGrille('ecran-baisses', {
      projet: projetNu(
        ...kicks(0, 4, 8, 12),
        regle(ACCORDS, 'pas.actif', 1, 0),
        regle(ACCORDS, 'pas.duree', 8, 0),
        effet(ACCORDS, 0, 'pompe', { 'pompe.quantite': 80 }),
        effet(ACCORDS, 1, 'porte', { 'porte.seuil': -30 }),
        effet(ACCORDS, 2, 'egaliseur', { 'egaliseur.bande1_gain': 6 }),
        fil(ACCORDS, 0, 'lfo1', 'egaliseur.bande1_gain@2', 60),
      ),
    });
    await sculpter(p, 'Chords', 'effets');
    await p.lire();
    // La baisse se montre sur l'écran de l'effet choisi.
    const rail = `Number(${q('.sculpter .page [role=meter]')}.getAttribute('aria-valuenow'))`;
    await cliquer(p, carte(0));
    await p.attendre('la Pompe', `${rail} > 3`);
    await p.photo('pompe');
    await p.attendre('elle relâche', `${rail} < 1`);
    await cliquer(p, carte(1));
    await p.attendre('la Porte fermée', `${rail} > 20`);
    await p.attendre('la Porte ouverte', `${rail} < 1`);
    await cliquer(p, carte(2));
    const point = `${q('.sculpter .page .rangee [data-reglage="egaliseur.bande1_gain"] .course')}?.getAttribute('style')`;
    await p.attendre('le LFO sur l’Égaliseur', `((window.vus ??= new Set()).add(${point}), window.vus.size > 6)`);
    await p.sansReproche();
  });
});

describe('Batterie et Mixage', () => {
  it('Batterie : un modèle, une couche, un pad du côté Atelier s’entendent', async () => {
    const p = await ouvrirLaGrille('ecran-batterie', {
      projet: projetFait(laDemo(), [regle(BATTERIE, 'piste.cote', 1)]),
    });
    await sculpter(p, 'Drums');
    // Le cinquième fût, que la DS n'a pas : à la touche, il sonne.
    await p.oublier();
    await tenir(p, 'keydown', 'KeyG');
    await p.attendre('le Clap joué', `window.recus.some((m) => m.type === 'note_jouee' && m.note === 4)`);
    // Dans tout ce qu'on a relevé depuis la touche : un clap est bref, et sur une machine lente il a fini de sonner avant
    // qu'on ne demande le dernier relevé.
    await p.attendre('le Clap s’entend', `window.releves.some((r) => r.c[${BATTERIE}] > ${SONNE})`);
    await tenir(p, 'keyup', 'KeyG');
    // Le Kick, par le fil du kit.
    await p.app.page(`${q(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`)}.click()`);
    await p.attendre('le fût', `${q('.sculpter.grand')}.dataset.page === 'fut'`);
    const kick = `Math.max(...window.recus.filter((m) => m.type === 'niveaux').map((m) => m.futs[0]))`;
    await p.lire();
    await p.attendre('le kick', `${kick} > ${SONNE}`);
    // Un modèle de l'Atelier, puis ses trois couches à rien : il se tait. Annuler le rend.
    await p.app.page(`${q(`.sculpter .page [aria-label=${s(SCULPTER_FUT.modeles('Kick'))}]`)}.click()`);
    const modeles = `document.querySelectorAll('[role=listbox] [role=option]')`;
    await p.attendre('les modèles', `${modeles}.length > 4`);
    await p.app.page(`${modeles}[4].click()`);
    await p.releves(10);
    await p.oublier();
    await p.attendre('le nouveau kick', `${kick} > ${SONNE}`);
    for (const id of ['fut_corps.niveau', 'fut_claque.niveau', 'fut_bruit.niveau'] as const) await p.regler(id, 'Home');
    await p.releves(20);
    await p.oublier();
    await p.attendre(
      'une mesure',
      `window.releves.length > 40 && new Set(window.releves.map((r) => Math.floor(r.pas / 4) % 4)).size === 4`,
    );
    await p.photo('muet');
    expect(await p.app.page<number>(kick)).toBeLessThan(MUETTE);
    await p.annuler();
    await p.attendre('le corps ou le bruit revient', `${kick} > ${SONNE}`);
    await p.sansReproche();
  });

  it('Mixage : le volume s’entend, les mesures viennent du moteur', async () => {
    // Le volet du général n'est qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    const p = await ouvrirLaGrille('ecran-mixage', {
      projet: projetFait(laDemo(), [regle(BASSE, 'piste.cote', 1)]),
      expert: true,
    });
    await p.lieu('mixer');
    await p.lire();
    await p.sonne(BASSE, 20);
    // Ce qui sort se lit dans le volet du général, que son nom ouvre.
    await p.app.page(`${q('section[data-tiroir="mixage"] [data-tranche="7"] button.nom')}.click()`);
    await p.attendre(
      'l’intensité et la crête écrites',
      `/−\\d/.test(${q('[data-intensite]')}?.innerText) && /−?\\d/.test(${q('[data-crete]')}?.innerText)`,
    );
    await p.photo('mesures');
    // Le curseur de la Basse, tout en bas puis au plus haut.
    const curseur = `[aria-label="${MIXER.tranche.fader('Bass')}"]`;
    const avant = await p.app.page<number>(`window.haut(${BASSE}, 30)`);
    await p.touche('Home', {}, curseur);
    await p.tait(BASSE, 20);
    await p.touche('End', {}, curseur);
    await p.attendre('plus fort', `window.haut(${BASSE}, 30) > ${avant + 6}`);
    await p.sansReproche();
  });
});
