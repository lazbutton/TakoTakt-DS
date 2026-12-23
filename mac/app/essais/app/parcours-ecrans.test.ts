// Chaque écran avec le vrai moteur (S42) : ce qu'on y tourne s'entend, ce qu'on y dessine se retrouve, et ce qu'il
// montre vient de ce qui joue. Leurs gestes et leurs dessins ont déjà leurs essais, devant un faux moteur.
import { afterEach, describe, expect, it } from 'vitest';

import { BATTERIE_TEXTES } from '../../src/interface/textes/batterie';
import { CADRE } from '../../src/interface/textes/cadre';
import { EFFETS } from '../../src/interface/textes/effets';
import { MODULATION } from '../../src/interface/textes/modulation';
import type { Operation } from '../../src/modele';
import {
  ACCORDS,
  BASSE,
  BATTERIE,
  GENERAL,
  importer,
  MUETTE,
  partir,
  projetNu,
  regle,
  SONNE,
  s,
  toutFermer,
  type Parcours,
} from './parcours';

afterEach(toutFermer);

/** Tient une note au clavier du Mac, ou la lâche. */
const tenir = (p: Parcours, quoi: 'keydown' | 'keyup', code = 'KeyA'): Promise<unknown> =>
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

describe('Son et Modulation', () => {
  it('Son : une coupure fermée s’entend sous la note tenue, rouverte aussi', async () => {
    const p = await partir('ecran-son', { projet: projetNu() });
    await p.piste(ACCORDS);
    await tenir(p, 'keydown');
    await p.sonne(ACCORDS, 10);
    await p.attendre(
      'l’onde mesurée',
      `document.querySelector('.fil [data-etage="filtres"]').dataset.mesure === 'true'`,
    );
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
    const p = await partir('ecran-lfo', {
      projet: projetNu(
        ...sinus(ACCORDS),
        regle(ACCORDS, 'ampli.volume', 50),
        fil(ACCORDS, 0, 'lfo1', 'ampli.volume', 50),
      ),
    });
    await p.piste(ACCORDS);
    await p.onglet('modulation');
    await p.toucher(MODULATION.lfo.forme('Dessin'));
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
    await p.toucher(MODULATION.lfo.forme('Sinus'));
    await p.app.demander({ faire: 'dialogues', chemins: ['abandonner', chemin] });
    await p.touche('o', { metaKey: true });
    await p.attendre('le dessin rouvert', `document.querySelectorAll('[data-point]').length === ${points}`);
    expect((await p.enregistrer('LFO bis')).projet.pistes[ACCORDS]?.son.dessins).toEqual({ lfo1: dessin });
    await p.sansReproche();
  });

  it('Modulation : le suiveur écoute le kick, et creuse la piste à chaque frappe', async () => {
    const p = await partir('ecran-suiveur', {
      projet: projetNu(...sinus(ACCORDS), regle(ACCORDS, 'suiveur.relache', 100), ...kicks(0, 8)),
    });
    await p.piste(ACCORDS);
    await p.onglet('modulation');
    const pad = '[data-pad="suiveur ampli.volume"]';
    await p.attendre('la grille', `document.querySelector(${s(pad)}) !== null`);
    await p.app.page(`document.querySelector(${s(pad)}).click()`);
    for (let i = 0; i < 5; i++) await p.touche('PageDown', {}, pad);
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
  async function auDessus(p: Parcours, geste: () => Promise<unknown>, fait = 'true'): Promise<number> {
    const aigus = `window.recus.filter((m) => m.type === 'spectres').map((m) => Math.max(...m.tranches[${ACCORDS}].points.slice(48)))`;
    await p.oublier();
    await geste();
    await p.attendre(`fait : ${fait}`, fait);
    await p.attendre('douze spectres', `${aigus}.length > 12`);
    expect(await p.app.page<number>('Math.min(...window.releves.map((r) => r.c[0]))')).toBeGreaterThan(-4);
    return Math.max(...(await p.app.page<number[]>(aigus)));
  }
  const sorte = (rang: number): string =>
    `document.querySelector('[data-emplacement="${rang}"] [data-sorte]')?.dataset.sorte`;
  /** Un sinus tenu, l'écran Effets ouvert, et les spectres demandés sans cesse : l'écran ne les demande que s'il a un
   * Égaliseur, et le dit quand il n'en a plus. */
  async function tenue(nom: string, ...plus: Operation[]): Promise<Parcours> {
    const p = await partir(nom, { projet: projetNu(...sinus(ACCORDS), ...plus) });
    await p.piste(ACCORDS);
    await p.onglet('effets');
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
    const [egaliseur, largeur] = ['Égaliseur', 'Largeur'].map((nom) => `[aria-label="${EFFETS.poignee(nom)}"]`);
    await voir('au calme', () => Promise.resolve());
    for (let i = 0; i < FOIS; i++) {
      await voir('déplacé', () => p.touche('ArrowRight', {}, egaliseur), `${sorte(1)} === 'egaliseur'`);
      await voir('ramené', () => p.touche('ArrowLeft', {}, egaliseur), `${sorte(0)} === 'egaliseur'`);
      await voir('posé, sans retard', () => p.toucher(EFFETS.poser('Largeur')), `${sorte(1)} === 'largeur'`);
      await voir('retiré, sans retard', () => p.touche('Delete', {}, largeur), `${sorte(1)} === undefined`);
      await p.toucher(EFFETS.poignee('Égaliseur'));
      await voir('coupé', () => p.toucher(EFFETS.menu.couper));
      // Rallumé, il claque (plus bas) : hors de la mesure.
      await p.toucher(EFFETS.poignee('Égaliseur'));
      await p.toucher(EFFETS.menu.allumer);
      await p.releves(15);
      await voir('retiré', () => p.touche('Delete', {}, egaliseur), `${sorte(0)} === undefined`);
      await p.annuler();
      await p.attendre('l’Égaliseur rendu', `${sorte(0)} === 'egaliseur'`);
      await p.releves(15);
    }
    for (const [quoi, niveau] of Object.entries(vus)) expect(niveau, quoi).toBeLessThan(SANS_CLIC);
    await p.sansReproche();
  });

  // Deux défauts d'Emplacement::traiter (moteur/src/effets/chaine.cpp), pour les quatorze effets qui ont du retard
  // (suréchantillonnés, ou qui anticipent) : à −49 et −55 dB là-haut, ça claque.
  // Posé (ou rendu par une annulation) : la ligne à retard ne s'écrit pas tant qu'il n'y a pas d'effet, celui qui
  // arrive y relit du vide.
  it.fails.each(['Égaliseur', 'Limiteur'])('%s, posé sous une note tenue, ne claque pas', async (nom) => {
    const p = await tenue(`ecran-pose-${nom.slice(-5)}`);
    let pire = -200;
    for (let i = 0; i < FOIS; i++) {
      pire = Math.max(pire, await auDessus(p, () => p.toucher(EFFETS.poser(nom)), `${sorte(0)} !== undefined`));
      await p.touche('Delete', {}, `[aria-label="${EFFETS.poignee(nom)}"]`);
      await p.attendre('retiré', `${sorte(0)} === undefined`);
      await p.releves(15);
    }
    expect(pire).toBeLessThan(SANS_CLIC);
  });
  // Rallumé : vidé, il ne rend rien le temps de son retard, pendant que son fondu monte déjà.
  it.fails('un effet rallumé sous une note tenue ne claque pas', async () => {
    const p = await tenue('ecran-rallume', effet(ACCORDS, 0, 'egaliseur', { 'emplacement.actif': 0 }));
    let pire = -200;
    for (let i = 0; i < FOIS; i++) {
      await p.toucher(EFFETS.poignee('Égaliseur'));
      pire = Math.max(pire, await auDessus(p, () => p.toucher(EFFETS.menu.allumer)));
      await p.toucher(EFFETS.poignee('Égaliseur'));
      await p.toucher(EFFETS.menu.couper);
      await p.releves(15);
    }
    expect(pire).toBeLessThan(SANS_CLIC);
  });

  it('la Pompe suit le kick, la Porte se ferme, un LFO mène un effet : l’écran le montre', async () => {
    const p = await partir('ecran-baisses', {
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
    await p.piste(ACCORDS);
    await p.onglet('effets');
    await p.lire();
    const rail = (rang: number): string =>
      `Number(document.querySelector('[data-emplacement="${rang}"] [role="meter"]').getAttribute('aria-valuenow'))`;
    await p.attendre('la Pompe', `${rail(0)} > 3`);
    await p.photo('pompe');
    await p.attendre('elle relâche', `${rail(0)} < 1`);
    await p.attendre('la Porte fermée', `${rail(1)} > 20`);
    await p.attendre('la Porte ouverte', `${rail(1)} < 1`);
    const point = `document.querySelector('[data-emplacement="2"] [data-reglage="egaliseur.bande1_gain"] .course')?.getAttribute('style')`;
    await p.attendre('le LFO sur l’Égaliseur', `((window.vus ??= new Set()).add(${point}), window.vus.size > 6)`);
    await p.sansReproche();
  });
});

describe('Batterie et Mixage', () => {
  it('Batterie : un modèle, une couche, un pad du côté Atelier s’entendent', async () => {
    const p = await partir('ecran-batterie');
    await importer(p);
    await p.piste(BATTERIE);
    await p.toucher(CADRE.onglets.cotes[1]);
    // Le cinquième fût, que la DS n'a pas : à la touche, il sonne.
    await tenir(p, 'keydown', 'KeyG');
    await p.attendre('le Clap joué', `window.recus.some((m) => m.type === 'note_jouee' && m.note === 4)`);
    await p.sonne(BATTERIE, 1);
    await tenir(p, 'keyup', 'KeyG');
    // Jouer un pad choisit son fût ; on revient au Kick.
    await p.toucher(BATTERIE_TEXTES.grille.futs('Kick', 'Rond'));
    const kick = `Math.max(...window.recus.filter((m) => m.type === 'niveaux').map((m) => m.futs[0]))`;
    await p.lire();
    await p.attendre('le kick', `${kick} > ${SONNE}`);
    // Un modèle de l'Atelier, puis ses trois couches à rien : il se tait. Annuler le rend.
    await p.attendre('les modèles', `document.querySelectorAll('.modeles [role=radio]').length > 4`);
    await p.app.page(`document.querySelectorAll('.modeles [role=radio]')[4].click()`);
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

  it('Mixage : le volume s’entend, les spectres et les mesures viennent du moteur', async () => {
    const p = await partir('ecran-mixage');
    await importer(p);
    await p.piste(BASSE);
    await p.toucher(CADRE.onglets.cotes[1]);
    await p.mixage();
    await p.lire();
    await p.sonne(BASSE, 20);
    await p.attendre(
      'les spectres des cinq pistes',
      `((m) => m && [0, 1, 2, 4, 7].every((t) => Math.max(...m.tranches[t].points) > -70))(window.recus.findLast((m) => m.type === 'spectres'))`,
    );
    const general = `document.querySelector('[data-tranche="${GENERAL}"]').innerText`;
    await p.attendre(
      'l’intensité et la crête écrites',
      `/Intensité\\s+−\\d/.test(${general}) && /Crête\\s+−?\\d/.test(${general})`,
    );
    await p.photo('mesures');
    // Le curseur de la Basse, tout en bas puis au plus haut.
    const curseur = `[data-tranche="${BASSE}"] [data-reglage="tranche.volume"] [tabindex], [data-tranche="${BASSE}"] [role=slider][aria-orientation=vertical]`;
    const avant = await p.app.page<number>(`window.haut(${BASSE}, 30)`);
    await p.touche('Home', {}, curseur);
    await p.tait(BASSE, 20);
    await p.touche('End', {}, curseur);
    await p.attendre('plus fort', `window.haut(${BASSE}, 30) > ${avant + 6}`);
    await p.sansReproche();
  });
});
