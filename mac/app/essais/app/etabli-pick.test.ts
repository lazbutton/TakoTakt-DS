// SOUND : le fil des étapes et PICK (S420), devant le vrai moteur, à 844 × 390. Les photos vont dans
// mac/build/etabli-photos/ : elles se regardent, à côté de mac/maquettes/etabli/SoundPick….png.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { margeDe } from '../../src/interface/etabli/brique';
import { PLACES_DU_CIEL } from '../../src/interface/etabli/sections/sound/ciel';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_PICK as P, ETABLI_SOUND as T, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { ARPEGE, auMorceauDe, laDemoReprise, MELODIE, passe, projetFait } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
const COUPURE = { tranche: 0, rang: 0, id: 'filtre1.coupure' } as const;

/** Les onglets, avec un point pour ceux qu'on a touchés. */
const onglets = (e: EtabliOuvert): Promise<string[]> =>
  e.page(
    `[...document.querySelectorAll('[data-etape]')].map((b) => b.dataset.etape + (b.dataset.touche === 'true' ? ' •' : ''))`,
  );

describe('SOUND, le fil des étapes', () => {
  it('six onglets pour un instrument, cinq pour un kit ; un point où l’on a touché ; COMPARE rend le son d’avant tant qu’on le tient', async () => {
    const e = await ouvrirEtabli('fil', TAILLES.iphone);
    expect(await onglets(e)).toEqual(['pick', 'source', 'tone', 'shape', 'motion', 'effects']);
    await e.nom(ETAPES_DU_SON.tone);
    expect(await e.ecrans()).toEqual(['iris', 'diapason']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // Rien n'a changé : ni COMPARE ni KEEP. CUTOFF tourné, son onglet le dit, et lui seul.
    const la = (nom: string): Promise<boolean> => e.page(`window.bouton(${JSON.stringify(nom)}) !== undefined`);
    expect(await la(T.dire.comparer)).toBe(false);
    const avant = await e.valeur(COUPURE);
    // L'image de chaque onglet : celles qui changent quand un réglage de leur écran bouge.
    const images = (): Promise<Record<string, string>> =>
      e.page(`Object.fromEntries([...document.querySelectorAll('[data-etape]')]
        .map((b) => [b.dataset.etape, b.querySelector('canvas').toDataURL()]))`);
    const REGLAGES = {
      pick: 'tranche.volume',
      source: 'osc1.onde',
      shape: 'env_ampli.attaque',
      motion: 'lfo1.forme',
    } as const;
    for (const [etape, id] of Object.entries(REGLAGES)) {
      const la = await images();
      const vaut = await e.valeur({ tranche: 0, rang: 0, id });
      const autre = { 'tranche.volume': 0, 'osc1.onde': 1, 'env_ampli.attaque': 2500, 'lfo1.forme': 1 }[id];
      expect(vaut, id).not.toBe(autre);
      await e.page(`${ETAT}.atelier.regler(${JSON.stringify({ tranche: 0, rang: 0, id })}, ${autre})`);
      await new Promise((suite) => setTimeout(suite, 120));
      const ici = await images();
      expect(
        Object.keys(ici).filter((x) => ici[x] !== la[x]),
        id,
      ).toContain(etape);
      await e.annuler();
    }
    await e.glisser('iris', 0, -30);
    const apres = await e.valeur(COUPURE);
    expect(apres).toBeLessThan(avant);
    expect(await onglets(e)).toEqual(['pick', 'source', 'tone •', 'shape', 'motion', 'effects']);
    await photographier(e, 'fil-iphone');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // Un kit a les siennes.
    await e.piste(5);
    expect(await onglets(e)).toEqual(['kit', 'hit', 'sample', 'feel', 'effects']);
    await e.nom(ETAPES_DU_SON.hit);
    expect(await e.ecrans()).toEqual(['goutte', 'ronds']);
    await photographier(e, 'fil-iphone-kit');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    expect(await e.page(`${ETAT}.atelier.essai`)).toBeNull();
  });
});

/** Le timbre d'une piste, en dB par bande, tel qu'il sort du moteur : la moyenne des seize pas de la mesure, chacun compté
 * pareil et vu quatre fois. La démo n'y a qu'un accord : d'une fois à l'autre, ce sont les mêmes notes. Une machine chargée perd
 * la moitié des relevés, et pas un sur deux : par moments. La moyenne de deux mesures, telles qu'elles viennent, y pesait donc
 * d'autres notes à chaque fois, et le même son s'écartait de lui-même de 1,7 dB, comme un autre. */
async function timbre(e: EtabliOuvert, tranche: number): Promise<number[]> {
  await e.page(passe(`${ETAT}.magasin`));
  await e.page('window.oublier()');
  return e.attendre<number[]>(
    'chaque pas de la mesure, quatre fois',
    `(() => {
      // La mesure en cours porte encore la queue du son d'avant : on compte à partir de la deuxième qui commence.
      let ici = null, passees = 0;
      const pas = Array.from({ length: 16 }, () => []);
      for (const m of window.recus) {
        if (m.type === 'position') {
          if (ici !== null && Math.floor(m.pas_morceau / 16) !== Math.floor(ici / 16)) passees++;
          ici = m.pas_morceau;
        } else if (m.type === 'spectres' && passees >= 2) pas[Math.floor(ici) % 16].push(m.tranches[${tranche}].points);
      }
      if (pas.some((l) => l.length < 4)) return null;
      const energie = (l, i) => l.reduce((a, p) => a + 10 ** (p[i] / 10), 0) / l.length;
      return pas[0][0].map((_, i) => 10 * Math.log10(pas.reduce((a, l) => a + energie(l, i), 0) / 16));
    })()`,
  );
}
/** Ce que l'essai a mesuré, pour son journal : la marge qui reste sur une machine lente s'y lit. */
const ecarts: number[] = [];
const direLesEcarts = (): void =>
  console.log(
    `PICK, en dB : ${ecarts
      .splice(0)
      .map((x) => x.toFixed(2))
      .join(' ')}`,
  );
/** De combien deux timbres diffèrent, en dB, là où l'un des deux s'entend. */
function ecart(a: readonly number[], b: readonly number[]): number {
  const haut = Math.max(...a, ...b);
  const la = a.map((x, i) => [x, b[i] ?? -200] as const).filter(([x, y]) => Math.max(x, y) > haut - 40);
  const e = la.reduce((s, [x, y]) => s + Math.abs(Math.max(x, haut - 60) - Math.max(y, haut - 60)), 0) / la.length;
  ecarts.push(e);
  return e;
}

/** Ce qui sépare deux relevés du même son (mesuré : 0,6 dB au pire, 0,8 quand les trois quarts des relevés se perdent), et
 * deux sons (mesuré : 3,1 au moins pour une variation, 4,5 pour une autre étoile). */
const MEME = 1.5;
const AUTRE = 2.5;

/** Le point d'une étoile à l'écran : la « place »-ième des douze de cette famille. */
async function etoile(e: EtabliOuvert, famille: number, place: number): Promise<{ x: number; y: number }> {
  const b = await e.brique('ciel');
  const [x, y] = PLACES_DU_CIEL[famille]?.[place] ?? [0, 0];
  const m = margeDe(b.l);
  return { x: b.x + m + (x / 128) * (b.l - 2 * m), y: b.y + m / 2 + (y / 64) * (b.h - m) };
}
const poserLeDoigt = (e: EtabliOuvert, p: { x: number; y: number }): Promise<unknown> =>
  e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
async function glisserVers(e: EtabliOuvert, de: { x: number; y: number }, a: { x: number; y: number }): Promise<void> {
  for (let i = 1; i <= 8; i++) {
    const p = { x: de.x + ((a.x - de.x) * i) / 8, y: de.y + ((a.y - de.y) * i) / 8 };
    await e.commande('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
  }
}
const leverLeDoigt = (e: EtabliOuvert): Promise<unknown> =>
  e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const origine = (e: EtabliOuvert): Promise<string> => e.page(`${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine`);
const annulable = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.atelier.aAnnuler?.op ?? null`);
const essaie = (e: EtabliOuvert): Promise<string | null> =>
  e.page(`${ETAT}.atelier.essai?.pistes[${ARPEGE}].son.origine ?? null`);

/** L'Arpège, la lecture en marche, ses spectres demandés au moteur. */
async function ecouter(nom: string): Promise<EtabliOuvert> {
  const projet = projetFait(laDemoReprise(), [auMorceauDe('morceau.nb_accords', 1), auMorceauDe('morceau.tempo', 240)]);
  const e = await ouvrirEtabli(nom, TAILLES.iphone, { projet });
  await e.piste(3);
  await e.page(`void ${ETAT}.atelier.regards.ajouter({ spectres: true })`);
  await e.nom(ETABLI.dire.lire);
  await e.attendre('la lecture', 'window.ici?.lecture === 1');
  return e;
}

describe('PICK, la carte du ciel', () => {
  it('glisser d’une étoile à l’autre fait entendre chacune sans rien écrire ; se lever dessus la prend, hors du ciel rend le son d’avant ; ⌘Z', async () => {
    const e = await ecouter('pick-ciel');
    expect(await e.ecrans()).toEqual(['ciel', 'joue']);
    await photographier(e, 'pick-iphone');
    const depart = await timbre(e, ARPEGE);

    // La première famille (PADS) : de la troisième étoile à la première, sans lever le doigt.
    const [a, b] = [await etoile(e, 0, 2), await etoile(e, 0, 0)];
    await poserLeDoigt(e, a);
    await glisserVers(e, a, b);
    const entendue = await timbre(e, ARPEGE);
    const visee = await essaie(e);
    expect(visee).toMatch(/^nappes\//);
    expect(ecart(depart, entendue)).toBeGreaterThan(AUTRE);
    expect(await annulable(e)).toBeNull();
    await photographier(e, 'pick-iphone-glisse');

    // Sorti du ciel, puis levé : rien n'a été pris.
    await glisserVers(e, b, { x: b.x, y: 385 });
    await leverLeDoigt(e);
    await e.attendre('le son rendu', `${ETAT}.atelier.essai === null`);
    expect(ecart(depart, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    expect(await annulable(e)).toBeNull();

    // Un toucher la prend ; elle sonne comme on l'avait entendue ; une seule annulation.
    await e.doigt(b.x, b.y);
    await e.attendre(
      'le son pris',
      `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine === ${JSON.stringify(visee)}`,
    );
    expect(ecart(entendue, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    await e.annuler();
    expect(await origine(e)).toBe('');
    expect(await annulable(e)).toBeNull();
    expect(ecart(depart, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    direLesEcarts();
  });

  it('VARY, COMPARE tenu puis lâché, KEEP, ⌘Z : chacun rend le son attendu à la sortie du moteur', async () => {
    const e = await ecouter('pick-vary');
    const la = (nom: string): Promise<boolean> => e.page(`window.bouton(${JSON.stringify(nom)}) !== undefined`);
    const depart = await timbre(e, ARPEGE);
    expect(await la(T.dire.comparer)).toBe(false);

    await e.nom(T.dire.varier);
    const varie = await timbre(e, ARPEGE);
    expect(ecart(depart, varie)).toBeGreaterThan(AUTRE);
    await photographier(e, 'pick-iphone-varie');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // COMPARE, tant que le doigt y est.
    const ou = await e.page<{ x: number; y: number }>(
      `(() => { const r = window.bouton(${JSON.stringify(T.dire.comparer)}).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
    );
    await poserLeDoigt(e, ou);
    expect(ecart(depart, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    await leverLeDoigt(e);
    expect(ecart(varie, await timbre(e, ARPEGE))).toBeLessThan(MEME);

    // KEEP : le même son, plus rien à comparer, une seule annulation en tout.
    await e.nom(T.dire.garder);
    expect(await la(T.dire.comparer)).toBe(false);
    expect(ecart(varie, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    await e.annuler();
    expect(await annulable(e)).toBeNull();
    expect(ecart(depart, await timbre(e, ARPEGE))).toBeLessThan(MEME);
    direLesEcarts();
  });

  it('un son pris juste avant de changer de piste va à celle où on l’a pris, jamais à l’autre', async () => {
    const e = await ouvrirEtabli('pick-ailleurs', TAILLES.iphone);
    const origines = (): Promise<string[]> => e.page(`[${ARPEGE}, ${MELODIE}].map((t) => ${ETAT}.atelier.projet.pistes[t].son.origine)`); // prettier-ignore
    await e.piste(3);
    // Les sons lus une fois : ensuite, tout se joue dans les trente millisecondes où la piste se tait.
    for (const k of [2, 1]) await e.nom(P.familles[k] ?? '');
    await e.attendre('des sons lus', `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine !== ''`);
    const [, elle] = await origines();
    const puis = (nom: string, ms: number): Promise<unknown> =>
      e.page(`(async () => { ${ETAT}.atelier.choisirPiste(${ARPEGE}); await new Promise((ok) => setTimeout(ok, 200));
        window.bouton(${JSON.stringify(nom)}).click(); await new Promise((ok) => setTimeout(ok, ${ms}));
        ${ETAT}.atelier.choisirPiste(${MELODIE}); await new Promise((ok) => setTimeout(ok, 400)); })()`);
    for (const [i, ms] of [0, 5, 15, 25].entries()) {
      await puis(P.familles[i % 2 === 0 ? 2 : 1] ?? '', ms);
      const [arpege, melodie] = await origines();
      expect([ms, melodie, arpege?.startsWith(i % 2 === 0 ? 'claviers/' : 'basses/')]).toEqual([ms, elle, true]);
    }
    // Une flèche part du son de la piste qu'on regarde : elle n'a plus lieu. D'abord son fichier n'est pas encore lu, et l'on
    // change de piste pendant ce temps ; ensuite il l'est, et c'est pendant que la piste se tait.
    const [avant] = await origines();
    for (const ms of [0, 5]) {
      await puis(T.dire.apres, ms);
      expect([ms, ...(await origines())]).toEqual([ms, avant, elle]);
    }
  });

  it('les familles, les molettes, les flèches et ALL NAMES prennent chacun le son attendu, et tout tient', async () => {
    const e = await ouvrirEtabli('pick-choisir', TAILLES.iphone);
    await e.piste(3);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    const pris = (motif: string): Promise<string> =>
      e.attendre<string>(
        `un son de ${motif}`,
        `(() => { const o = ${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine; return o.startsWith(${JSON.stringify(motif)}) && o; })()`,
      );
    await e.nom(P.familles[2]);
    const premier = await pris('claviers/');
    await e.nom(T.dire.apres);
    await e.attendre(
      'le suivant',
      `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine !== ${JSON.stringify(premier)}`,
    );
    await e.nom(T.dire.avant);
    await e.attendre(
      'le premier',
      `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine === ${JSON.stringify(premier)}`,
    );

    // SOUND : quatre crans d'un seul glissé, une seule annulation ; LEVEL : le volume de la piste.
    await e.glisser('ciel', 1, 4, 22);
    await e.attendre(
      'un autre clavier',
      `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine !== ${JSON.stringify(premier)}`,
    );
    await new Promise((suite) => setTimeout(suite, 300));
    await e.annuler();
    expect(await origine(e)).toBe(premier);
    const volume = { tranche: ARPEGE, rang: 0, id: 'tranche.volume' } as const;
    const fort = await e.valeur(volume);
    await e.glisser('ciel', 3, -10);
    expect(await e.valeur(volume)).toBeLessThan(fort);
    await e.annuler();
    expect(await e.valeur(volume)).toBe(fort);

    // ALL NAMES : la liste tient, un nom prend son son, elle reste ouverte ; l'autre page ; CLOSE.
    await e.nom(P.tous);
    await photographier(e, 'pick-iphone-noms');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    const dernier = `[...document.querySelectorAll('.noms [data-son]')].at(-1)`;
    const [id, nom] = await e.page<[string, string]>(`[${dernier}.dataset.son, ${dernier}.getAttribute('aria-label')]`);
    await e.nom(nom);
    await e.attendre('ce son', `${ETAT}.atelier.projet.pistes[${ARPEGE}].son.origine === ${JSON.stringify(id)}`);
    await e.nom(P.dire.page(2));
    expect(await e.page(`${dernier}.dataset.son`)).not.toBe(id);
    await e.nom(P.fermer);
    expect(await e.ecrans()).toEqual(['ciel', 'joue']);
  });

  it.each([
    [734, 372],
    [712, 354],
    [667, 375],
  ])(
    '%i × %i : dans les marges d’un vrai téléphone, le nom se coupe et les onglets gardent leurs 44 points',
    async (l, h) => {
      const e = await ouvrirEtabli(`pick-${l}`, [l, h], { doigt: true });
      expect(await e.debordements()).toEqual([]);
      expect(await e.cibles()).toEqual([]);
      await e.nom(T.dire.varier);
      await e.attendre('COMPARE', `window.bouton(${JSON.stringify(T.dire.comparer)}) !== undefined`);
      expect(await e.debordements()).toEqual([]);
      expect(await e.cibles()).toEqual([]);
      await photographier(e, `pick-${l}`);
    },
  );

  it.each(['ipad', 'mac'] as const)('%s : le fil, le ciel et les noms tiennent', async (taille) => {
    const e = await ouvrirEtabli(`pick-${taille}`, TAILLES[taille]);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `pick-${taille}`);
    await e.nom(P.tous);
    expect(await e.debordements()).toEqual([]);
    if (taille === 'ipad') expect(await e.cibles()).toEqual([]);
    await photographier(e, `pick-${taille}-noms`);
  });
});
