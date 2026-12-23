// Les pages Contrôleurs (S72, feuilles/manettes/). Dans la galerie : chaque page à trois tailles, rien qui sorte ni
// qui se recouvre. Dans l'app entière, devant un faux moteur qui a les deux appareils (FAUX_DUO) : les dessins suivent
// les appareils, chaque réglage de la page Réglages change ce que fait l'app et se retrouve après un redémarrage, et
// « Un autre appareil MIDI » mène à l'apprentissage. Aucun port MIDI ne s'ouvre. Les vues contre leurs planches :
// grille-vues.test.ts (-t Manettes).
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { MessageVersMoteur } from '../../src/gen/protocole';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { REGLAGES } from '../../src/interface/textes/reglages';
import { apc, Lampes, LUMIERES, minilab, type Envoi, type Qui } from '../unitaires/duo';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { FAUX_MOTEUR } from './lancer';
import { BUILD, partir, s, toutFermer, type Parcours } from './parcours';

const T = MANETTES_PAGES;
const VUES = ['ManettesDuo', 'ManettesApc', 'ManettesMinilab', 'ManettesBcr', 'ManettesReglages'];
const TAILLES = [
  [1180, 760],
  [1440, 900],
  [1920, 1100],
] as const;

/**
 * Ce qui sort ou se recouvre dans la feuille : un élément qu'on touche hors de la fenêtre ou caché par un autre, un
 * dessin hors de sa carte, quoi que ce soit hors de la page, deux textes l'un sur l'autre, un mot coupé. Les textes
 * posés sur un dessin sont à lui : ses repères et ses commandes se superposent exprès.
 */
const FAUTES = `(() => {
  const feuille = document.querySelector('[data-feuille="manettes"]');
  const dedans = (r, c) => r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1;
  const nom = (e) => (e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim().slice(0, 40);
  const fautes = [];
  for (const e of feuille.querySelectorAll('button, [role=radio], [role=switch], input')) {
    const r = e.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) fautes.push('dehors : ' + nom(e));
    const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!(e.contains(vu) || vu?.contains(e))) fautes.push('caché : ' + nom(e));
  }
  const carte = feuille.querySelector('.carte').getBoundingClientRect();
  if (!dedans(carte, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) fautes.push('la carte sort');
  const place = feuille.querySelector('.place').getBoundingClientRect();
  for (const e of feuille.querySelectorAll('[data-page] *')) {
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && !dedans(r, place)) fautes.push('hors de la page : ' + e.tagName + ' ' + nom(e));
  }
  const textes = [];
  const marche = document.createTreeWalker(feuille, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n !== null; n = marche.nextNode()) {
    const e = n.parentElement;
    if (n.textContent.trim() === '' || e.closest('[data-dessin]') !== null) continue;
    const plage = document.createRange();
    plage.selectNodeContents(n);
    for (const r of plage.getClientRects()) textes.push({ e, r, quoi: n.textContent.trim().slice(0, 30) });
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflow === 'hidden')
      fautes.push('coupé : ' + n.textContent.trim());
  }
  for (let i = 0; i < textes.length; i++)
    for (let j = i + 1; j < textes.length; j++) {
      const [a, b] = [textes[i], textes[j]];
      if (a.e === b.e) continue;
      const large = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const haut = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      // Deux lignes qui se suivent se touchent d'un pixel ou deux : leurs boîtes débordent leurs lettres.
      if (large > 1 && haut > 3) fautes.push('l’un sur l’autre : ' + a.quoi + ' / ' + b.quoi);
    }
  return fautes;
})()`;

describe('dans la galerie, à trois tailles', () => {
  const DOSSIER = join(BUILD, `grille-manettes-pages-${process.pid}`);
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

  it.each(TAILLES)('à %i × %i, chaque page tient dans la fenêtre, sans rien l’un sur l’autre', async (l, h) => {
    for (const vue of VUES) {
      await g.ouvrir(`grille-${vue}`, l, h);
      await g.executer(POSEE);
      await g.photographier(join(DOSSIER, `${vue}-${l}-${h}.png`), l, h);
      expect(await g.executer(FAUTES), `${vue} à ${l} × ${h}`).toEqual([]);
    }
  });
});

// --- L'app entière --------------------------------------------------------------------------------

afterEach(toutFermer);

interface Duo {
  g: Parcours;
  /** Branche ces appareils. « dits » : ceux que la barre montre, sans ceux dont on ne se sert pas. */
  brancher(qui: readonly Qui[], dits?: readonly Qui[]): Promise<void>;
  /** Ces messages, à la suite, comme si l'appareil les disait. */
  jouer(...l: readonly Envoi[]): Promise<void>;
  /** Ce que le faux moteur a reçu, dans l'ordre. */
  recus(): Recu[];
  /** Le dernier reçu de cette sorte. */
  dernier<K extends MessageVersMoteur['type']>(type: K, quand?: (m: Recu) => boolean): Recu | undefined;
  jusqua(quoi: string, vrai: () => boolean | Promise<boolean>): Promise<void>;
  /** Ce que montrent les deux appareils, d'après tout ce qui leur a été envoyé. */
  lampes(): Lampes;
  /** Les pads allumés du premier dessin d'APC montré, par leur numéro. */
  dessines(): Promise<number[]>;
  /** Ouvre la feuille des contrôleurs, et va à cette page. */
  page(rang: number): Promise<void>;
  texte(selecteur: string): Promise<string>;
}
type Recu = MessageVersMoteur | { type: 'coupe'; qui: Qui[] };

const PAGES = ['duo', 'apc', 'minilab', 'bcr', 'reglages'];

/** Mène l'app déjà ouverte dont le faux moteur écrit ce journal. */
function duo(g: Parcours, journal: string): Duo {
  const d: Duo = {
    g,
    brancher: async (qui, vus = qui) => {
      const n = (qui.includes('apc') ? 1 : 0) + (qui.includes('minilab') ? 2 : 0);
      await d.jouer(['ports', [n]]);
      const B = FENETRE.barre;
      const dits = [
        vus.includes('apc') ? B.branche(B.apc) : B.absent(B.apc),
        vus.includes('minilab') ? B.branche(B.minilab) : B.absent(B.minilab),
      ];
      await g.attendre(
        `branchés : ${qui.join(', ')}`,
        `${s(dits)}.every((x) => document.querySelector('header .manettes[title]').title.includes(x))`,
      );
    },
    jouer: async (...l) => {
      await g.app.page(`(async () => {
        const { lancement } = await window.atelier.moteur.etat();
        return window.atelier.moteur.envoyer(lancement, ${s(l)}.map(([id, o]) =>
          ({ type: 'midi_envoyer', id: 'essai:' + id, messages: Uint8Array.from(o) })));
      })()`);
    },
    recus: () =>
      readFileSync(journal, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l) as { pid: number; fait: string; message?: Record<string, unknown> })
        .flatMap((f): Recu[] => {
          const m = f.message;
          if (f.fait !== 'recu' || m === undefined) return [];
          if (m['type'] !== 'midi_envoyer') return [m as never];
          // Ses octets, en JSON : { type: 'Buffer', data: [144, 3] }, ou { "0": 144, "1": 3 } selon ce qui les a lus.
          const brut = m['messages'] as { data?: number[] };
          const octets = brut.data ?? Object.values(brut as Record<string, number>);
          if (m['id'] !== 'essai:ports') return [{ ...m, messages: octets } as never];
          const n = octets[0] ?? 0;
          return [{ type: 'coupe', qui: [...(n & 1 ? [] : ['apc' as const]), ...(n & 2 ? [] : ['minilab' as const])] }];
        }),
    dernier: (type, quand) =>
      d
        .recus()
        .filter((m) => m.type === type && (quand?.(m) ?? true))
        .at(-1),
    jusqua: async (quoi, vrai) => {
      for (let t = 0; t < 20_000; t += 30) {
        if (await vrai()) return;
        await new Promise((ok) => setTimeout(ok, 30));
      }
      throw new Error(`jamais vu : ${quoi}`);
    },
    lampes: () => {
      const l = new Lampes();
      // Ce qui part vers un appareil débranché se perd.
      let absents: readonly Qui[] = ['apc', 'minilab'];
      for (const m of d.recus()) {
        if (m.type === 'coupe') {
          absents = m.qui;
          for (const a of absents) l.couper(a);
        } else if (m.type === 'midi_envoyer' && !absents.some((a) => LUMIERES[a] === m.id))
          l.recevoir(m.id, m.messages);
      }
      return l;
    },
    dessines: () =>
      g.app.page(`[...(document.querySelector('[data-dessin=apc]')?.querySelectorAll('.pad.allume') ?? [])]
        .map((e) => Number(e.dataset.pad)).sort((a, b) => a - b)`),
    page: async (rang) => {
      if (await g.app.page<boolean>(`document.querySelector('[data-feuille="manettes"]') === null`))
        await g.app.page(`document.querySelector('header .manettes[title]').click()`);
      await g.attendre('les contrôleurs', `document.querySelector('[data-page]') !== null`);
      await g.app.page(
        `document.querySelectorAll('[role=radiogroup][aria-label=${s(T.ongletsDit)}] [role=radio]')[${rang}].click()`,
      );
      await g.attendre(
        `la page ${PAGES[rang]}`,
        `document.querySelector('[data-page]').dataset.page === ${s(PAGES[rang])}`,
      );
    },
    texte: (selecteur) =>
      g.app.page(`(document.querySelector(${s(selecteur)})?.innerText ?? '').replace(/\\s+/g, ' ').trim()`),
  };
  return d;
}

/** Les pads de l'APC que montrent ses lumières. */
const allumes = (d: Duo): number[] => [...d.lampes().apc.keys()].filter((n) => n < 64).sort((a, b) => a - b);
/** La somme des canaux des pads allumés : la lumière qu'ils ont. */
const lumiere = (d: Duo): number =>
  [...d.lampes().apc].filter(([n]) => n < 64).reduce((somme, [, [c]]) => somme + c, 0);
const radio = (groupe: string, rang: number): string =>
  `document.querySelectorAll('[role=radiogroup][aria-label=${s(groupe)}] [role=radio]')[${rang}]`;
const UTILISER_APC = `document.querySelector('[role=switch][aria-label=${s(T.reglages.utiliser(T.reglages.apc.nom))}]')`;
const LUMIERE = `document.querySelector('input[aria-label=${s(T.reglages.lumiere)}]')`;

describe('les pages dans l’app, devant un faux moteur', () => {
  async function ouvrir(nom: string): Promise<Duo> {
    const journal = join(BUILD, `manettes-pages-${nom}-${process.pid}.jsonl`);
    rmSync(journal, { force: true });
    const g: Grille = await ouvrirLaGrille(`manettes-pages-${nom}`, {
      projet: morceau(),
      env: { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_DUO: '1', FAUX_JOURNAL: journal },
    });
    await g.choisir(3);
    return duo(g, journal);
  }

  it('les dessins suivent les appareils, et disent leur dernier message', async () => {
    const d = await ouvrir('vivant');
    await d.brancher(['apc', 'minilab']);
    await d.page(0);
    expect(await d.texte('[data-dernier=apc]')).toContain(T.dernier.aucun);
    await d.jusqua('les lumières sur le dessin', async () => {
      const [a, b] = [await d.dessines(), allumes(d)];
      return b.length > 0 && s(a) === s(b);
    });

    // Une touche jouée s'enfonce (la note 55 : la huitième blanche), puis se relève.
    const touche = `document.querySelector('[data-dessin=minilab] [data-touche="7"]').classList.contains('jouee')`;
    await d.jouer(minilab.touche(55, 100));
    await d.g.attendre('la touche enfoncée', touche);
    await d.jouer(minilab.touche(55, 0));
    await d.g.attendre('la touche relevée', `!${touche}`);

    // Le dernier message, en clair, sous chaque appareil.
    await d.jouer(minilab.molette(0, 65));
    await d.jusqua('la molette dite', async () =>
      (await d.texte('[data-dernier=minilab]')).includes(T.dernier.molette(1)),
    );
    await d.jouer(apc.bas(1));
    await d.jusqua('le bouton dit', async () => (await d.texte('[data-dernier=apc]')).includes(T.dernier.bas(2)));
    // La piste a changé sous l'APC : le dessin suit encore.
    await d.jusqua('la Basse sur le dessin', async () => s(await d.dessines()) === s(allumes(d)));
    await d.jusqua('son nom en tête', async () => (await d.texte('.choisie')).includes('Basse'));

    // Un pad tenu : le dessin le montre blanc et entouré, comme l'appareil.
    // La rangée du bas : la première note de la gamme.
    await d.jouer(apc.pad(7, 0));
    await d.g.attendre('le pad tenu', `document.querySelector('[data-dessin=apc] .pad.tenu') !== null`);
    await d.jouer(apc.lever(7, 0));
    await d.g.attendre('le pad lâché', `document.querySelector('[data-dessin=apc] .pad.tenu') === null`);

    // Avec les messages sous les dessins, rien ne se recouvre.
    for (const [rang, nom] of PAGES.entries()) {
      await d.page(rang);
      await d.g.photo(`page-${nom}`);
      expect(await d.g.app.page(FAUTES), nom).toEqual([]);
    }
    await d.g.sansReproche();
  });

  it('chaque réglage change ce que fait l’app, et se retrouve après un redémarrage', async () => {
    const donnees = join(BUILD, `manettes-pages-donnees-${process.pid}`);
    rmSync(donnees, { recursive: true, force: true });
    const journal = join(BUILD, `manettes-pages-reglages-${process.pid}.jsonl`);
    rmSync(journal, { force: true });
    const env = { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_DUO: '1', FAUX_JOURNAL: journal, ATELIER_DONNEES: donnees };
    const premier = await ouvrirLaGrille('manettes-pages-reglages', { projet: morceau(), env });
    await premier.choisir(1);
    let d = duo(premier, journal);
    await d.brancher(['apc', 'minilab']);
    await d.page(4);
    const R = T.reglages;
    const cliquer = (code: string): Promise<unknown> => d.g.app.page(`${code}.click()`);
    const terminer = async (): Promise<void> => {
      await d.g.toucher(T.terminer);
      await d.g.attendre('la feuille fermée', `document.querySelector('[data-feuille]') === null`);
    };
    const gamme = (): number | undefined => {
      const m = d.dernier('midi_gamme', (x) => x.type === 'midi_gamme' && x.id === 'mini');
      return m?.type === 'midi_gamme' ? m.ramener : undefined;
    };
    const jouee = (): number | undefined => {
      const m = d.dernier('midi_piste');
      return m?.type === 'midi_piste' ? m.tranche : undefined;
    };

    // Les pads suivent l'écran : aller à Jouer leur montre les scènes. « Non » les laisse sur les pas.
    await d.jusqua('les pas allumés', () => allumes(d).length > 0);
    const pas = s(allumes(d));
    await cliquer(radio(R.padsSuivent, 1));
    await terminer();
    await premier.lieu('jouer');
    await d.g.app.page('new Promise((ok) => setTimeout(ok, 500))');
    expect(s(allumes(d)), 'les pads restent sur les pas').toBe(pas);
    await d.page(4);
    await cliquer(radio(R.padsSuivent, 0));
    await d.jusqua('les scènes, une fois qu’ils suivent', () => s(allumes(d)) !== pas);
    await cliquer(radio(R.padsSuivent, 1));
    await premier.lieu('composer');

    // La lumière des pads : au plus bas, les mêmes pads passent sur un canal plus faible.
    await d.page(4);
    const avant = lumiere(d);
    expect(avant).toBeGreaterThan(0);
    await d.g.app.page(
      `(() => { const e = ${LUMIERE}; e.value = '0'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
    await d.jusqua('les pads plus faibles', () => lumiere(d) < avant);

    // Le clavier : la piste choisie (la Basse), ou toujours la Mélodie.
    expect(jouee()).toBe(1);
    await cliquer(radio(R.clavier, 1));
    await d.jusqua('le clavier à la Mélodie', () => jouee() === 3);

    // Hors de la gamme.
    expect(gamme()).toBe(0);
    await cliquer(radio(R.gamme, 1));
    await d.jusqua('les notes ramenées', () => gamme() === 1);

    // Ensemble.
    expect(await d.g.app.page(`document.querySelector('header .manettes[title]').title`)).toContain(FENETRE.barre.lies);
    await cliquer(radio(T.reglages.ensemble.nom, 1));
    await d.g.attendre(
      'détachés',
      `!document.querySelector('header .manettes[title]').title.includes(${s(FENETRE.barre.lies)})`,
    );

    // Les repères.
    const repere = `document.body.innerText.includes(${s(COMPOSER.duo.pads(1, 8))})`;
    await cliquer(radio(R.reperes.nom, 1));

    // Ne plus se servir de l'APC : elle s'éteint, et n'est plus lue.
    await cliquer(UTILISER_APC);
    await d.jusqua('l’APC éteinte', () => d.lampes().apc.size === 0);
    const role = d.dernier('midi_surface', (m) => m.type === 'midi_surface' && m.id === 'apc-c');
    expect(role?.type === 'midi_surface' && role.controles).toEqual([]);
    await terminer();
    expect(await d.g.app.page(repere)).toBe(false);

    // On quitte poliment, pour que tout soit écrit, et on revient.
    await d.g.app.demander({ faire: 'quitter' }).catch(() => undefined);
    await d.g.app.fin;
    rmSync(journal, { force: true });
    const second = await partir('manettes-pages-retour', { projet: morceau(), interface: 'nouvelle', env });
    await second.attendre('la nouvelle fenêtre', `document.querySelector('.fenetre.grille') !== null`);
    await second.app.page(`document.querySelectorAll('header [role=radiogroup] [role=radio]')[0].click()`);
    d = duo(second, journal);
    // La barre ne montre pas un appareil dont on ne se sert pas.
    await d.brancher(['apc', 'minilab'], ['minilab']);
    await d.page(4);
    for (const [groupe, rang] of [
      [R.padsSuivent, 1],
      [R.clavier, 1],
      [R.gamme, 1],
      [R.ensemble.nom, 1],
      [R.reperes.nom, 1],
    ] as const)
      expect(await d.g.app.page(`${radio(groupe, rang)}.getAttribute('aria-checked')`), groupe).toBe('true');
    expect(await d.g.app.page(`${LUMIERE}.value`)).toBe('0');
    expect(await d.g.app.page(`${UTILISER_APC}.getAttribute('aria-checked')`)).toBe('false');
    await d.jusqua('les notes toujours ramenées', () => gamme() === 1);
    await d.jusqua('le clavier toujours à la Mélodie', () => jouee() === 3);
    expect(d.lampes().apc.size).toBe(0);
    await d.g.photo('reglages-retrouves');

    // Se resservir de l'APC la rallume, à la lumière gardée.
    await cliquer(UTILISER_APC);
    // À la lumière gardée (la plus basse), aucun pad ne passe le canal 2.
    await d.jusqua('l’APC rallumée', () => allumes(d).length > 0);
    expect(Math.max(...[...d.lampes().apc].filter(([n]) => n < 64).map(([, [c]]) => c))).toBeLessThanOrEqual(2);
    await d.g.sansReproche();
  });

  it('« Un autre appareil MIDI » mène à Réglages › Claviers, et les fermer ramène ici', async () => {
    const d = await ouvrir('apprendre');
    await d.page(4);
    await d.g.app.page(`document.querySelector('[data-apprendre]').click()`);
    await d.g.attendre(
      'les réglages des claviers',
      `document.querySelector('[data-feuille="reglages"] [role=radio][aria-checked=true]')?.innerText.trim() === ${s(REGLAGES.onglets[1])}`,
    );
    await d.g.toucher(REGLAGES.fermer);
    await d.g.attendre(
      'les contrôleurs',
      `document.querySelector('[data-feuille="manettes"] [data-apprendre]') !== null`,
    );
    await d.g.sansReproche();
  });
});
