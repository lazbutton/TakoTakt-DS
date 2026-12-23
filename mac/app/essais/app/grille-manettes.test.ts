// Les contrôleurs dans l'app entière (S71), devant un faux moteur qui a les deux appareils (FAUX_DUO) : brancher,
// composer, jouer, débrancher en plein geste, un moteur qui tombe, l'app qui se ferme. Ce que les appareils reçoivent
// se lit dans le journal du faux moteur ; les octets et les rôles, sans fenêtre : essais/unitaires/manettes.test.ts.
// Aucun port MIDI ne s'ouvre.
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { MessageVersMoteur } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { JOUER } from '../../src/interface/textes/jouer';
import { comparerAMaquette } from '../captures/comparer';
import { adieu, apc, Lampes, LUMIERES, minilab, type Envoi, type Qui } from '../unitaires/duo';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { FAUX_MOTEUR, vivant } from './lancer';
import { BUILD, s, toutFermer } from './parcours';

afterEach(toutFermer);

interface Duo extends Grille {
  brancher(...qui: readonly Qui[]): Promise<void>;
  /** Ces messages, à la suite, comme si l'appareil les disait. */
  jouer(...l: readonly Envoi[]): Promise<void>;
  /** Ce que le faux moteur a reçu, dans l'ordre ; « lancement » : le rang de son processus, sinon tous. */
  partis(lancement?: number): Recu[];
  /** Attend que ce qu'il a reçu, ou ce que montrent les appareils, vérifie ceci. */
  jusqua(quoi: string, vrai: () => boolean): Promise<void>;
  /** Ce que montrent les deux appareils, d'après tout ce qui leur a été envoyé. */
  lampes(): Lampes;
  /** L'état allumé des pas de la mesure montrée, rangée par rangée depuis le haut. */
  grille(): Promise<{ colonnes: number; allumes: boolean[] }>;
}
type Recu = MessageVersMoteur | { type: 'coupe'; qui: Qui[] };

async function ouvrir(nom: string, env: Record<string, string> = {}): Promise<Duo> {
  const journal = join(BUILD, `manettes-${nom}-${process.pid}.jsonl`);
  rmSync(journal, { force: true });
  const g = await ouvrirLaGrille(`manettes-${nom}`, {
    projet: morceau(),
    env: { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_DUO: '1', FAUX_JOURNAL: journal, ...env },
  });
  const dire = (l: readonly Envoi[]): Promise<unknown> =>
    g.app.page(`(async () => {
      const { lancement } = await window.atelier.moteur.etat();
      return window.atelier.moteur.envoyer(lancement, ${s(l)}.map(([id, o]) =>
        ({ type: 'midi_envoyer', id: 'essai:' + id, messages: Uint8Array.from(o) })));
    })()`);
  const d: Duo = {
    ...g,
    brancher: async (...qui) => {
      await dire([['ports', [(qui.includes('apc') ? 1 : 0) + (qui.includes('minilab') ? 2 : 0)]]]);
      const voulu = { apc: qui.includes('apc'), minilab: qui.includes('minilab') };
      const T = FENETRE.barre;
      const dits = [
        voulu.apc ? T.branche(T.apc) : T.absent(T.apc),
        voulu.minilab ? T.branche(T.minilab) : T.absent(T.minilab),
      ];
      await g.attendre(
        `branchés : ${qui.join(', ')}`,
        `${s(dits)}.every((x) => document.querySelector('header .manettes[title]').title.includes(x))`,
      );
    },
    jouer: async (...l) => void (await dire(l)),
    partis: (lancement) => {
      const faits = readFileSync(journal, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l) as { pid: number; fait: string; args?: string[]; message?: Record<string, unknown> });
      const pids = faits.filter((f) => f.fait === 'lance' && f.args?.includes('--prise')).map((f) => f.pid);
      return faits.flatMap((f): Recu[] => {
        if (lancement !== undefined && f.pid !== pids[lancement]) return [];
        if (f.fait === 'au_revoir') return [{ type: 'au_revoir' }];
        const m = f.message;
        if (f.fait !== 'recu' || m === undefined) return [];
        if (m['type'] !== 'midi_envoyer') return [m as never];
        // Node écrit ses octets en JSON ainsi : { type: 'Buffer', data: [144, 3] } ; et { 0: 144, 1: 3 } quand le message
        // est arrivé coupé en deux, sur une machine chargée.
        const brut = m['messages'] as { data?: number[] };
        const octets = brut.data ?? Object.values(brut as Record<string, number>);
        if (m['id'] !== 'essai:ports') return [{ ...m, messages: octets } as never];
        const n = octets[0] ?? 0;
        return [{ type: 'coupe', qui: [...(n & 1 ? [] : ['apc' as const]), ...(n & 2 ? [] : ['minilab' as const])] }];
      });
    },
    jusqua: async (quoi, vrai) => {
      for (let t = 0; t < 15_000; t += 30) {
        if (vrai()) return;
        await new Promise((ok) => setTimeout(ok, 30));
      }
      throw new Error(`jamais vu : ${quoi}`);
    },
    lampes: () => {
      const l = new Lampes();
      // Ce qui part vers un appareil débranché se perd.
      let absents: readonly Qui[] = ['apc', 'minilab'];
      for (const m of d.partis()) {
        if (m.type === 'coupe') {
          absents = m.qui;
          for (const a of absents) l.couper(a);
        } else if (m.type === 'midi_envoyer' && !absents.some((a) => LUMIERES[a] === m.id))
          l.recevoir(m.id, m.messages);
      }
      return l;
    },
    grille: () =>
      g.app.page(`(() => {
        const pads = [...document.querySelectorAll('[role=application] .case > [role=button]')];
        return { colonnes: 16, allumes: pads.map((p) => p.getAttribute('aria-pressed') === 'true') };
      })()`),
  };
  return d;
}
/** Le titre des contrôleurs dans la barre. */
const PASTILLES = `document.querySelector('header .manettes[title]').title`;

describe('le duo, devant un faux moteur', () => {
  it('se reconnaît, s’affiche dans la barre et à l’écran comme sur les planches, puis s’en va', async () => {
    const d = await ouvrir('barre');
    const T = FENETRE.barre;
    expect(await d.app.page(PASTILLES)).toBe([T.absent(T.apc), T.absent(T.minilab), T.absent(T.bcr)].join('. '));
    await d.brancher('apc', 'minilab');
    expect(await d.app.page(PASTILLES)).toContain(T.lies);
    const roles = (): Recu[] => d.partis().filter((m) => m.type === 'midi_surface');
    // La barre le montre une image avant que le moteur ne l'apprenne.
    await d.jusqua('les trois rôles', () => roles().length === 3);
    expect(roles().map((m) => m.type === 'midi_surface' && [m.id, m.canaux])).toEqual([
      ['apc-c', 0xffff],
      ['apc-n', 0xffff],
      ['mini', 512],
    ]);
    await d.choisir(3);
    const contre = async (nom: string, planche: 'grille/ComposerDuo' | 'grille/JouerDuo'): Promise<number> => {
      const zone = { x: 1094, y: 0, largeur: 346, hauteur: 53 };
      return comparerAMaquette(await d.photo(nom), planche, { zone }).part;
    };
    const composer = await contre('composer-duo', 'grille/ComposerDuo');
    // Les repères de Composer et du dock sont là, d'eux-mêmes.
    expect(await d.app.page(`document.body.innerText.includes(${s(COMPOSER.duo.pads(1, 8))})`)).toBe(true);
    await d.lieu('jouer');
    const jouer = await contre('jouer-duo', 'grille/JouerDuo');
    console.log(`les contrôleurs dans la barre : ${(composer * 100).toFixed(2)} % et ${(jouer * 100).toFixed(2)} %`);
    expect(Math.max(composer, jouer)).toBeLessThan(0.01);
    await d.brancher();
    expect(await d.app.page(`document.body.innerText.includes(${s(JOUER.manettes.pads)})`)).toBe(false);
    await d.sansReproche();
  });

  it('vue par vue, un pad est allumé quand la case l’est à l’écran', async () => {
    const d = await ouvrir('lumieres');
    await d.brancher('apc', 'minilab');
    /** Les pads que devrait montrer l'APC, d'après l'écran : huit colonnes depuis « de ». */
    const attendus = async (de: number): Promise<number[]> => {
      const { colonnes, allumes } = await d.grille();
      const rangees = allumes.length / colonnes;
      const haut = rangees <= 4 ? Math.floor(8 / rangees) : 1;
      const l: number[] = [];
      for (let r = 0; r < rangees; r++)
        for (let c = 0; c < 8; c++)
          if (allumes[r * colonnes + de + c] === true)
            for (let h = 0; h < haut; h++) l.push(((rangees - 1 - r) * haut + h) * 8 + c);
      return l.sort((a, b) => a - b);
    };
    const montres = (): number[] => [...d.lampes().apc.keys()].filter((n) => n < 64).sort((a, b) => a - b);
    // Les Accords n'ont qu'une mesure, donc deux pages.
    for (let piste = 0; piste < 5; piste++) {
      await d.jouer(apc.bas(piste));
      for (const page of piste === 0 ? [0, 1] : [0, 1, 3]) {
        await d.jouer(apc.droite(page));
        await d.jusqua(
          `piste ${piste}, page ${page}`,
          () => d.lampes().apc.has(0x70 + page) && d.lampes().apc.has(0x64 + piste),
        );
        await d.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
        const voulus = await attendus((page % 2) * 8);
        await d.jusqua(`les pads de la piste ${piste}, page ${page}`, () => s(montres()) === s(voulus));
        expect(voulus.length, `piste ${piste}, page ${page}`).toBeGreaterThan(0);
      }
    }
    await d.lieu('jouer');
    const cases = await d.app.page<number[]>(
      `[...document.querySelectorAll('[data-case][aria-pressed=true]')].map((e) => e.dataset.case.split('-').map(Number)).map(([a, b]) => (7 - a) * 8 + b)`,
    );
    expect(cases.length).toBeGreaterThan(10);
    await d.jusqua('les scènes', () => s(montres()) === s(cases.sort((a, b) => a - b)));
    // Le MiniLab : ses pads A, six scènes en B, ceux de Shift, et son écran, sans accents.
    const { minilab: m, ecran } = d.lampes();
    expect([0x34, 0x3b, 0x44, 0x49, 0x4a].map((n) => m.has(n))).toEqual([true, true, true, true, false]);
    expect(ecran).toContain('Batterie');
    await d.sansReproche();
  });

  it('composer aux pads : poser, tenir un pas et jouer, tenir et tourner ; chaque geste s’annule d’un coup', async () => {
    const d = await ouvrir('composer');
    await d.brancher('apc', 'minilab');
    await d.choisir(3);
    const allumee = (r: number, c: number): string =>
      `(document.querySelectorAll('[role=application] .case > [role=button]')[${r * 16 + c}].getAttribute('aria-pressed') === 'true')`;
    const annulable = `window.bouton(${s(CADRE.barre.annuler)}) !== undefined`;
    expect(await d.app.page(`${allumee(0, 2)} || ${annulable}`)).toBe(false);
    await d.jouer(apc.pad(0, 2));
    await d.attendre('la note posée', allumee(0, 2));
    // Le moteur la reçoit, l'écran nomme le pas tenu.
    await d.jusqua('le pas au moteur', () =>
      d.partis().some((m) => m.type === 'reglages' || (m.type === 'reglage' && m.tranche === 3)),
    );
    await d.jouer(minilab.touche(75, 70));
    await d.attendre('la note jouée', `!${allumee(0, 2)}`);
    await d.jouer(minilab.molette(0, 40), minilab.molette(0, 60), minilab.molette(0, 80));
    await d.jusqua('le verrou au moteur', () => d.partis().some((m) => m.type === 'verrou'));
    await d.photo('pas-tenu');
    await d.jouer(apc.lever(0, 2), minilab.touche(75, 0));
    await d.annuler();
    await d.attendre('plus rien à annuler', `!${annulable}`);
    await d.sansReproche();
  });

  it('jouer : lancer une scène, tenir un effet, débrancher en plein geste, rebrancher', async () => {
    const d = await ouvrir('jouer');
    await d.brancher('apc', 'minilab');
    await d.lieu('jouer');
    const tenus = `[...document.querySelectorAll('button[data-effet][aria-pressed=true]')].map((e) => e.dataset.effet).join()`;
    await d.jouer(minilab.pad('A', 3), minilab.pression(3, 100), minilab.pad('A', 0));
    await d.attendre('deux effets tenus', `${tenus} === 'break,hachoir'`);
    await d.jouer(minilab.fader(1, 0), minilab.fader(1, 60));
    await d.attendre('l’écho dosé', `document.querySelector('.effet[data-effet=echo]').classList.contains('allume')`);
    await d.photo('effets-tenus');
    await d.jouer(apc.pad(0, 1));
    await d.jouer(minilab.pad('B', 4));
    await d.jusqua('la scène lancée', () => d.partis().some((m) => m.type === 'lire_deroule' && m.scene === 4));
    await d.brancher();
    await d.attendre('plus rien de tenu', `${tenus} === ''`);
    expect(d.lampes().apc.size).toBe(0);
    await d.brancher('apc', 'minilab');
    await d.jusqua('tout se rallume', () => {
      const l = d.lampes();
      return l.apc.size > 10 && l.minilab.has(0x34) && l.ecran !== '';
    });
    // Aucun pad blanc : rien n'est tenu.
    expect([...d.lampes().apc.values()].filter(([, teinte]) => teinte === 3)).toEqual([]);
    await d.sansReproche();
  });

  it('un moteur qui tombe : le suivant réapprend les rôles avant d’ouvrir le MIDI', async () => {
    const d = await ouvrir('relance');
    await d.brancher('apc', 'minilab');
    const { moteur } = (await d.app.demander({ faire: 'etat' })) as { moteur: { pid: number } };
    process.kill(moteur.pid, 'SIGKILL');
    await d.jusqua('un autre moteur', () => d.partis(1).some((m) => m.type === 'midi_lire'));
    const types = d.partis(1).map((m) => m.type);
    expect(types.filter((t) => t === 'midi_surface').length).toBe(3);
    expect(types.lastIndexOf('midi_surface')).toBeLessThan(types.indexOf('midi_lire'));
    await d.brancher('apc', 'minilab');
    await d.jusqua('les pads de l’autre moteur', () =>
      d.partis(1).some((m) => m.type === 'midi_envoyer' && m.id === LUMIERES.apc && m.messages.length > 200),
    );
  });

  it.each(['fermer', 'quitter'] as const)('%s l’app éteint les pads avant l’au revoir', async (comment) => {
    const d = await ouvrir(comment);
    await d.brancher('apc', 'minilab');
    await d.jusqua('allumés', () => d.lampes().apc.size > 5 && d.lampes().minilab.size > 5);
    await d.app.demander({ faire: comment }).catch(() => undefined);
    await d.app.fin;
    expect(vivant(d.app.processus.pid ?? 0)).toBe(false);
    const l = d.lampes();
    expect([l.apc.size, l.minilab.size]).toEqual([0, 0]);
    const fin = d.partis().slice(-3);
    expect(fin.at(-1)?.type).toBe('au_revoir');
    const mots = fin.flatMap((m) => (m.type === 'midi_envoyer' ? [[m.id, [...m.messages]]] : []));
    expect(mots).toEqual([
      [LUMIERES.apc, adieu('apc')],
      [LUMIERES.minilab, adieu('minilab')],
    ]);
  });
});
