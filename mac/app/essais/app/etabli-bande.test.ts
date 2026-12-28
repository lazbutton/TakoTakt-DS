// La bande de l'établi (S412) devant le vrai moteur, avec de vrais doigts (Input.dispatchTouchEvent), à la taille de
// l'iPhone : un accord de trois doigts, un doigt qui glisse, ce qui les lâche quoi qu'il arrive, un fût, une scène, une
// piste coupée, et le temps du toucher au message parti. Les photos sont dans
// mac/build/essais-app/, les temps dans mac/build/etabli-bande-temps.txt.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ecrireProjet } from '../../src/modele';
import { ouvrirCoque, TAILLES, toutFermerLesCoques, type CoqueDEssai } from './coque-essai';
import { ACCORDS, BATTERIE, laDemoReprise, MELODIE, OUTILS, s } from './parcours';

afterEach(toutFermerLesCoques);

/** Note, dans la page, l'heure de chaque toucher et celle où sa note est au pont, qui l'écrit aussitôt au tuyau. */
const CHRONO = `(() => {
  window.temps = [];
  let depart = null;
  document.addEventListener('pointerdown', (e) => { depart = [e.timeStamp, performance.now()]; }, true);
  const m = window.atelier.moteur;
  const envoyer = m.envoyer;
  m.envoyer = (lancement, lot) => {
    const r = envoyer(lancement, lot);
    if (depart !== null && lot.some((x) => ['note', 'frappe', 'frappe_piste'].includes(x.type))) {
      const fin = performance.now();
      window.temps.push({ doigt: fin - depart[0], page: fin - depart[1], lot: lot.map((x) => x.type) });
      depart = null;
    }
    return r;
  };
})()`;

type Point = readonly [x: number, y: number];
interface Main {
  readonly c: CoqueDEssai;
  /** Pose ou déplace ces doigts, tous à la fois. */
  poser(...points: Point[]): Promise<void>;
  glisser(...points: Point[]): Promise<void>;
  lever(): Promise<void>;
  /** Le milieu d'une cible ; « bas » : où, sur sa hauteur, de 0 à 1. */
  ou(cible: number, bas?: number): Promise<Point>;
  /** Le do d'où partent les touches : celui où la piste est écrite. */
  premiere(): Promise<number>;
  aller(section: string): Promise<void>;
  piste(tranche: number): Promise<void>;
}

async function ouvrir(nom: string): Promise<Main> {
  const c = await ouvrirCoque(nom, {
    fichiers: { 'Demo.atelier': ecrireProjet(laDemoReprise()) },
    taille: TAILLES.couche,
  });
  await c.page(OUTILS);
  await c.page(CHRONO);
  await c.attendre('la bande', `document.querySelector('.bande [data-cible]') !== null`);
  await c.attendre('le moteur prêt', `window.atelier.moteur.etat().then((e) => e.etat === 'pret')`);
  const doigts = (type: string, points: readonly Point[]): Promise<unknown> =>
    c.commande('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  return {
    c,
    poser: async (...points) => void (await doigts('touchStart', points)),
    glisser: async (...points) => void (await doigts('touchMove', points)),
    lever: async () => void (await doigts('touchEnd', [])),
    ou: (cible, bas = 0.8) =>
      c.page<Point>(`(() => {
        const r = document.querySelector('.bande [data-cible="${cible}"]').getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height * ${bas}];
      })()`),
    premiere: () => c.page<number>(`+document.querySelector('.bande [data-cible]').dataset.cible`),
    aller: async (section) => {
      await c.page(`window.section(${s(section)})`);
    },
    piste: async (tranche) => {
      await c.page(`window.A.lieux.choisirPiste(${tranche})`);
    },
  };
}

/** Ce que le moteur dit avoir joué à la main : la note, sa vélocité, dans l'ordre. */
const JOUEES = `window.recus.filter((m) => m.type === 'note_jouee').map((m) => [m.note, m.velocite])`;
/** Ce que le moteur tient encore, d'après ce qu'il en dit. */
const TIENT = `(() => {
  const t = new Set();
  for (const [n, v] of ${JOUEES}) if (v > 0) t.add(n); else t.delete(n);
  return [...t].sort((a, b) => a - b);
})()`;
const VOIX = (tranche: number): string => `window.recus.findLast((m) => m.type === 'voix')?.pistes[${tranche}]`;
const quoi = (c: CoqueDEssai, q: string): Promise<unknown> =>
  c.attendre(`la bande : ${q}`, `document.querySelector('.bande').dataset.quoi === ${s(q)}`);

describe('la bande, sous de vrais doigts', () => {
  it('un accord, un glissé, et tout ce qui les lâche', async () => {
    const m = await ouvrir('etabli-bande-touches');
    const { c } = m;
    await m.piste(MELODIE);
    await quoi(c, 'touches');
    await c.page('window.oublier()');
    const d = await m.premiere();
    expect(d % 12).toBe(0);
    const trois = [d + 12, d + 16, d + 19];
    const accord = [await m.ou(d + 12), await m.ou(d + 16), await m.ou(d + 19)];
    await m.poser(...accord);
    await c.attendre('trois notes tenues', `${s(s(trois))} === JSON.stringify(${TIENT})`);
    await c.attendre('trois voix', `${VOIX(MELODIE)} === 3`);
    expect(
      await c.page(`[...document.querySelectorAll('.bande [aria-pressed=true]')].map((b) => +b.dataset.cible)`),
    ).toEqual(trois);
    await c.photo('accord');
    await m.lever();
    await c.attendre("l'accord lâché", `${TIENT}.length === 0`);
    expect(await c.page('window.A.prise.notes.map((n) => n.note)')).toEqual(trois);

    // Un doigt qui glisse d'un bout à l'autre, dix points à la fois : chaque blanche du chemin, l'une après l'autre.
    await c.page('window.oublier()');
    const [x0, y] = await m.ou(d, 0.85);
    const [x1] = await m.ou(d + 26, 0.85);
    await m.poser([x0, y]);
    for (let x = x0; x < x1; x += 10) await m.glisser([x, y]);
    await m.glisser([x1, y]);
    await c.attendre('la dernière touche', `${s(s([d + 26]))} === JSON.stringify(${TIENT})`);
    const jouees = (await c.page<[number, number][]>(JOUEES)).filter(([, v]) => v > 0).map(([n]) => n);
    expect(jouees).toEqual([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26].map((n) => d + n));
    await m.lever();
    await c.attendre('rien de tenu', `${TIENT}.length === 0`);
    await c.attendre('plus une voix', `${VOIX(MELODIE)} === 0`);

    // Plus haut sur la touche, plus doucement ; les noires jouent.
    await c.page('window.oublier()');
    for (const [n, bas] of [
      [d + 12, 0.95],
      [d + 13, 0.2],
    ] as const) {
      await m.poser(await m.ou(n, bas));
      await m.lever();
    }
    await c.attendre('les deux notes', `${JOUEES}.filter(([, v]) => v > 0).length === 2`);
    const [forte, douce] = (await c.page<[number, number][]>(JOUEES)).filter(([, v]) => v > 0);
    expect(forte?.[0]).toBe(d + 12);
    expect(douce?.[0]).toBe(d + 13);
    expect(forte?.[1]).toBeGreaterThan(115);
    expect(douce?.[1]).toBeLessThan(60);

    // Ce qui les lâche : le système reprend le doigt, la page s'en va, la bande porte autre chose, une feuille s'ouvre.
    for (const [nom, code] of [
      ['le système reprend les doigts', null],
      ['la page perd la main', `window.dispatchEvent(new Event('blur'))`],
      ['la bande porte autre chose', `window.section('mix')`],
    ] as const) {
      await quoi(c, 'touches');
      await c.page('window.oublier()');
      await m.poser(...accord);
      await c.attendre('trois notes tenues', `${TIENT}.length === 3`);
      if (code === null) await c.commande('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      else await c.page(code);
      await c.attendre(`${nom} : tout est lâché`, `${TIENT}.length === 0`);
      if (code !== null) await m.lever();
      await m.aller('sound');
    }
    // Une vibration par touche jouée, jamais une de plus : coupée, il n'y en a plus.
    const avant = c.vibrations();
    expect(avant).toBeGreaterThan(0);
    await c.page('window.A.vibration.oui = false');
    await m.poser(...accord);
    await m.lever();
    await c.page('0');
    expect(c.vibrations()).toBe(avant);
  }, 240_000);

  it('un fût, une scène, une piste ; et rien sous 44 points', async () => {
    const m = await ouvrir('etabli-bande-ronds');
    const { c } = m;
    const cibles = `[...document.querySelectorAll('.bande [data-cible]')].map((b) => {
      const r = b.getBoundingClientRect();
      return { nom: b.getAttribute('aria-label'), l: r.width, h: r.height };
    })`;
    interface Cible {
      nom: string;
      l: number;
      h: number;
    }
    await m.piste(BATTERIE);
    await quoi(c, 'futs');
    await c.page('window.oublier()');
    await m.poser(await m.ou(1), await m.ou(5));
    await c.attendre('deux fûts frappés', `${JOUEES}.filter(([, v]) => v > 0).length === 2`);
    expect((await c.page<[number, number][]>(JOUEES)).map(([n]) => n).sort()).toEqual([1, 5]);
    await c.photo('futs');
    await m.lever();
    expect(await c.page('window.A.futs.choisi')).toBe(5);

    const toutes: Record<string, Cible[]> = { futs: await c.page<Cible[]>(cibles) };
    await m.aller('live');
    await quoi(c, 'scenes');
    toutes['scenes'] = await c.page<Cible[]>(cibles);
    await m.poser(await m.ou(1));
    await m.lever();
    await c.attendre('la scène touchée joue', 'window.ici?.lecture === 1 && window.A.live.moment.scene === 1');
    // En jouant, elle attend la mesure ; un glissé n'en lance pas d'autre.
    await m.poser(await m.ou(3));
    await m.glisser(await m.ou(4));
    await m.lever();
    await c.attendre('la suivante attend', 'window.A.live.moment.demandee && window.A.live.moment.suivante === 3');
    await c.photo('scenes');
    await c.attendre('elle est partie', 'window.A.live.moment.scene === 3');

    await m.aller('mix');
    await quoi(c, 'pistes');
    toutes['pistes'] = await c.page<Cible[]>(cibles);
    await m.poser(await m.ou(0));
    await m.lever();
    await c.attendre(
      'la piste coupée',
      `window.A.atelier.valeur({ tranche: ${ACCORDS}, rang: 0, id: 'tranche.muet' }) === 1`,
    );
    await c.photo('pistes');
    await c.page('window.A.atelier.annuler()');
    expect(await c.page(`window.A.atelier.valeur({ tranche: ${ACCORDS}, rang: 0, id: 'tranche.muet' })`)).toBe(0);

    for (const [q, l] of Object.entries(toutes))
      for (const x of l) {
        expect(x.l, `${q} : ${x.nom}, largeur`).toBeGreaterThanOrEqual(44);
        expect(x.h, `${q} : ${x.nom}, hauteur`).toBeGreaterThanOrEqual(44);
      }
  }, 240_000);

  it('du toucher au message parti, moins de 4 ms, même derrière un réglage qu’on tire', async () => {
    const m = await ouvrir('etabli-bande-temps');
    const { c } = m;
    await m.piste(MELODIE);
    await quoi(c, 'touches');
    const d = await m.premiere();
    const mesurer = async (n: number): Promise<{ doigt: number[]; page: number[] }> => {
      await c.page('window.temps.length = 0');
      for (let i = 0; i < n; i++) {
        await m.poser(await m.ou(d + 12 + (i % 5)));
        await m.lever();
      }
      const t = await c.attendre<{ doigt: number; page: number }[]>(
        'les notes parties',
        `window.temps.length >= ${n} && window.temps`,
      );
      const trier = (l: number[]): number[] => l.sort((a, b) => a - b);
      return { doigt: trier(t.map((x) => x.doigt)), page: trier(t.map((x) => x.page)) };
    };
    const mesures: string[] = [];
    const dire = (nom: string, l: readonly number[]): void => {
      const a = (p: number): string => (l[Math.min(Math.floor(p * l.length), l.length - 1)] ?? NaN).toFixed(2);
      mesures.push(`${nom} : médiane ${a(0.5)} ms, 90 % sous ${a(0.9)}, pire ${a(1)}`);
    };
    const calme = await mesurer(60);
    // En lecture, un réglage tiré à chaque image : les lots partent sans cesse.
    await c.page(`(() => {
      window.A.atelier.lire();
      let i = 0;
      window.tirer = setInterval(() => window.A.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'filtre1.coupure' }, 500 + (i++ % 900), 4120), 4);
    })()`);
    await c.attendre('la lecture', 'window.ici?.lecture === 1');
    const charge = await mesurer(60);
    await c.page('clearInterval(window.tirer)');
    for (const [nom, x] of Object.entries({ calme, charge })) {
      dire(`${nom}, du doigt`, x.doigt);
      dire(`${nom}, de la page`, x.page);
    }
    writeFileSync(join(import.meta.dirname, '../../../build/etabli-bande-temps.txt'), mesures.join('\n') + '\n');
    // De la page : du moment où elle reçoit le toucher à celui où la note est écrite au tuyau. Du doigt, s'y ajoute ce que
    // Chromium met à livrer un toucher simulé : 8 à 16 ms sur une page vide aussi, 0 pour un clic. Il se dit, sans plus.
    for (const x of [calme, charge]) expect(x.page[Math.floor(0.9 * x.page.length)]).toBeLessThan(4);
  }, 240_000);
});
