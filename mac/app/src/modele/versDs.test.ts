import { describe, expect, it } from 'vitest';

import { appliquer, type Operation } from './operations';
import { auMorceau, projetNeuf, type Adresse, type Impression, type Json, type Pas, type Projet } from './projet';
import { Hasard } from './essais/hasard';
import { accordsDeLaDs, accordsDeLAtelier, desProgressionsAuHasard, type ProjetDs } from './essais/progressions';
import { choixDOffice, futsDOffice, placesPour, progressionsPourLaDs, versDs, type BrasVersDs } from './versDs';

const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const regler = (tranche: number, id: Adresse['id'], valeur: number, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
const pas = (reglages: Record<string, number>, verrous: Record<string, number> = {}): Pas => ({ reglages: { 'pas.actif': 1, ...reglages }, verrous }); // prettier-ignore
const poser = (tranche: number, rang: number, ...l: readonly Pas[]): Operation => ({ op: 'poser_pas', tranche, rang, pas: l }); // prettier-ignore
const frappe: Pas = { reglages: { 'frappe.actif': 1 }, verrous: {} };
/** Une boucle imprimée de tant d'impulsions, sans son : ce que le moteur en fait n'est pas ici. */
const imprimee = (variation: number, impulsions: number): Impression => ({ cle: 'x', ecrit: '', boucles: [{ variation, impulsions, trames: 1000, tete: 0, gain: 0, octets: 'AAAA' }] }); // prettier-ignore

type Lu = Readonly<Record<string, Json>>;
const demande = (p: Projet, choix?: readonly (BrasVersDs | null)[]): Lu => JSON.parse(versDs(p, choix).demande) as Lu;
const piste = (d: Lu, t: number): Lu => (d.pistes as readonly Json[])[t] as Lu;
const allumes = (v: Json | undefined): readonly (readonly [number, Lu])[] =>
  (v as readonly Lu[]).flatMap((s, i) => (s.on === 1 ? [[i, s] as const] : []));
const pertes = (p: Projet, tranche: number, choix?: readonly (BrasVersDs | null)[]): readonly string[] =>
  versDs(p, choix).bras.find((b) => b.tranche === tranche)?.pertes ?? ['absent'];

const neuf = projetNeuf('Moon');
const PLUGIN: Operation = { op: 'poser_effet', tranche: 0, emplacement: 0, effet: { sorte: 'plugin', reglages: {}, plugin: { id: 'A'.repeat(32), nom: 'X', editeur: 'Y', etat: '' } } }; // prettier-ignore

it('deux sons du Lab de même nom : chaque piste, et le fût du morceau, garde le sien', () => {
  // Celui du morceau de la DS, que nomme encore un fût ; deux autres « aurora », venus de la sonothèque ; un « aurora_2 » qu'on n'a pas.
  const son = (nom: string, octets: string) => ({ nom, boucle: 0, envers: 0, octets }) as const;
  const sample = [undefined, son('aurora', 'BBBB'), son('Aurora', 'CCCC'), son('aurora', 'AAAA')];
  const p: Projet = {
    ...neuf,
    origine: { ds: {}, sds: '', sons: { aurora: 'AAAA' }, autres: {} } as unknown as Projet['origine'],
    pistes: neuf.pistes.map((x, t) => ({
      ...x,
      ds: { ...x.ds, ...(t === 0 ? { sample: 'aurora_2' } : t === 4 ? { samples: ['aurora', '', ''] } : {}) },
      son: { ...x.son, ...(sample[t] === undefined ? {} : { sample: sample[t] }) },
    })),
  };
  const d = demande(p);
  const sons = d.sons as Readonly<Record<string, string>>;
  const joue = (t: number): string => String((piste(d, t).sample as Lu).nom);
  expect([1, 2, 3].map((t) => sons[joue(t)])).toEqual(['BBBB', 'CCCC', 'AAAA']);
  expect([joue(3), sons.aurora]).toEqual(['aurora', 'AAAA']);
  // Une carte ne distingue pas les majuscules, et le son absent n'est remplacé par aucun.
  const noms = [...Object.keys(sons), 'aurora_2'].map((n) => n.toLowerCase());
  expect(new Set(noms).size).toBe(noms.length);
  expect(noms.every((n) => n.length <= 31)).toBe(true);
});

describe('qui va où', () => {
  it('chacun à la place de sa sorte, le premier arrivé d’abord', () => {
    const deux = faire(neuf, { op: 'ajouter_piste', sorte: 'basse' }, { op: 'ajouter_piste', sorte: 'batterie' });
    expect(choixDOffice(deux).map((b) => b?.tranche)).toEqual([0, 1, 2, 3, 4]);
    expect(versDs(deux).bras.map((b) => [b.tranche, b.place, b.sort])).toEqual([
      [0, 0, 'proche'], [1, 1, 'proche'], [2, 2, 'proche'], [3, 3, 'proche'], [4, 4, 'tel_quel'], [8, null, 'laisse'], [9, null, 'laisse'],
    ]); // prettier-ignore
  });

  it('celui qui joue passe devant celui qui ne joue rien', () => {
    const p = faire(neuf, { op: 'ajouter_piste', sorte: 'basse' }, poser(8, 0, pas({})));
    expect(choixDOffice(p).map((b) => b?.tranche)).toEqual([0, 8, 2, 3, 4]);
  });

  it('un bras imprimé va à la mélodie, ou à la basse s’il suit les accords ; sinon il joue ses voix', () => {
    const p = faire(neuf, PLUGIN, { op: 'imprimer', tranche: 0, imprime: imprimee(0, 96 * 4) });
    const b = { tranche: 0, variation: 0, imprime: true };
    // Quatre mesures d'accords d'un temps : la suite dure seize temps.
    expect(placesPour(faire(p, regler(255, 'morceau.nb_accords', 4)), 0, b)).toEqual([3, 1]);
    expect(placesPour(faire(p, regler(255, 'morceau.nb_accords', 3)), 0, b)).toEqual([3]);
    expect(placesPour(p, 0, { ...b, variation: 2 })).toEqual([]);
    // La mélodie et la basse sont prises : ses voix, à sa place.
    expect(versDs(p).bras[0]).toEqual({ tranche: 0, place: 0, sort: 'sans_plugin', pertes: ['plugin'] });
    const libre = faire(p, { op: 'retirer_piste', tranche: 3 });
    expect(versDs(libre).bras[0]).toEqual({ tranche: 0, place: 3, sort: 'imprime', pertes: [] });
    expect(piste(demande(libre), 3).boucle).toMatchObject({ impulsions: 384, octets: 'AAAA' });
    // Ses notes changées depuis, son impression ne dit plus ce qu'on voit : ses voix.
    const change = faire(neuf, PLUGIN, { op: 'imprimer', tranche: 0, imprime: { ...imprimee(0, 96 * 4), ecrit: 'autre' } }, { op: 'retirer_piste', tranche: 3 }); // prettier-ignore
    expect(versDs(change).bras[0]).toMatchObject({ place: 0, sort: 'sans_plugin' });
    // Une scène où il joue a ses accords à elle, qui commencent où qu'on la lance : sa basse n'y serait plus juste.
    const apart = faire(p, regler(255, 'morceau.nb_scenes', 2), regler(255, 'scene.suite', 1, 1));
    expect(placesPour(apart, 0, b)).toEqual([3]);
    expect(placesPour(faire(apart, regler(255, 'scene.accords', 0, 1)), 0, b)).toEqual([3, 1]);
    // Plus de quatre mesures : une DS n'a que soixante-quatre pas.
    expect(placesPour(faire(neuf, { op: 'imprimer', tranche: 0, imprime: imprimee(0, 96 * 8) }), 0, b)).toEqual([]);
  });

  it('trois fûts : ceux qui jouent', () => {
    const p = faire(neuf, poser(4, 4 * 64, frappe), poser(4, 3 * 64, frappe));
    expect(futsDOffice(p.pistes[4] as Projet['pistes'][number], 0)).toEqual([0, 4, 3]);
    const d = demande(p).batterie as Lu;
    expect((d.futs as readonly Lu[]).map((f) => [f.fut, f.nom, allumes(f.pas).length])).toEqual([[0, 'Moon Kick', 0], [4, 'Moon Clap', 1], [3, 'Moon Open', 1]]); // prettier-ignore
    expect(pertes(faire(p, poser(4, 64, frappe)), 4)).toEqual(['futs']);
  });

  it('sa variation la plus jouée, et ce que ses scènes en disent', () => {
    let p = faire(neuf, regler(255, 'morceau.nb_scenes', 3), poser(1, 32, pas({ 'pas.degre': 2 })));
    p = faire(p, regler(255, 'scene.variation_basse', 3, 1), regler(255, 'scene.variation_basse', 3, 2));
    p = faire(p, regler(255, 'scene.basse', 0, 0), regler(255, 'scene.fut2', 0, 1));
    expect(choixDOffice(p)[1]?.variation).toBe(2);
    expect(pertes(p, 1)).toEqual([]);
    const d = demande(p);
    expect(allumes(piste(d, 1).pas)).toEqual([[0, { on: 1, vel: 100, duree: 1, prob: 100, val: 2 }]]);
    expect((d.scenes as readonly Lu[]).map((s) => s.jouent)).toEqual([0b11111101, 0b10111111, 0xff]);
    expect(pertes(faire(p, regler(255, 'scene.basse', 1, 0)), 1)).toEqual(['variations']);
  });
});

describe('les pas, à la mesure de la DS', () => {
  it('une croche fait deux pas, une noire quatre', () => {
    const p = faire(neuf, regler(3, 'motif.division', 1), regler(3, 'motif.longueur', 8), poser(3, 0, pas({ 'pas.note': 70 }), pas({ 'pas.note': 72, 'pas.duree': 2 }))); // prettier-ignore
    const m = piste(demande(p), 3);
    expect([m.longueur, allumes(m.pas).map(([i, s]) => [i, s.val, s.duree])]).toEqual([16, [[0, 70, 2], [2, 72, 4]]]); // prettier-ignore
    expect(pertes(p, 3)).toEqual([]);
    // Un triolet n'y tombe pas juste, une triple croche non plus.
    expect(pertes(faire(p, regler(3, 'motif.division', 2)), 3)).toEqual(['division', 'longueur']);
    expect(pertes(faire(p, regler(3, 'motif.division', 4)), 3)).toEqual(['division']);
  });

  it('une note qui lâche avant la fin d’un pas le tient entier ; à la noire, une moitié tombe juste', () => {
    const avec = (duree: number, part: number, division = 3): Projet =>
      faire(neuf, regler(3, 'motif.division', division), regler(3, 'motif.longueur', division === 0 ? 4 : 16), poser(3, 0, pas({ 'pas.duree': duree, 'pas.part': part }))); // prettier-ignore
    const duree = (p: Projet): unknown => allumes(piste(demande(p), 3).pas)[0]?.[1].duree;
    expect([avec(1, 40), avec(3, 75), avec(3, 20), avec(1, 50, 0), avec(2, 75, 0), avec(2, 70, 0)].map((p) => [duree(p), pertes(p, 3)])).toEqual(
      [[1, ['part']], [3, ['part']], [2, ['part']], [2, []], [7, []], [7, ['part']]]); // prettier-ignore
    expect(pertes(avec(5, 100), 3)).toEqual([]);
  });

  it('une transposition va dans les notes d’une mélodie, dans l’octave d’un accord', () => {
    const p = faire(neuf, poser(3, 0, pas({ 'pas.note': 60 })), regler(3, 'motif.transposition', 5), regler(0, 'motif.transposition', 12)); // prettier-ignore
    const d = demande(p);
    expect([allumes(piste(d, 3).pas)[0]?.[1].val, piste(d, 3).octave, piste(d, 0).octave]).toEqual([65, 0, 1]);
    expect([pertes(p, 3), pertes(p, 0)]).toEqual([[], []]);
    expect(pertes(faire(p, regler(0, 'motif.transposition', 7)), 0)).toEqual(['transposition']);
  });

  it('un accord s’égrène de trois impulsions au plus', () => {
    const a = (ms: number): Projet => faire(neuf, regler(0, 'motif.egrenage', ms));
    expect([pertes(a(62.5), 0), pertes(a(100), 0)]).toEqual([[], ['egrenage']]);
  });

  it('ce qu’elle ne sait pas se dit', () => {
    const p = faire(
      neuf,
      poser(3, 0, pas({ 'pas.roulement': 3, 'pas.decalage': 10, 'pas.glisse': 1, 'pas.duree': 20 }, { 'filtre1.coupure': 500 })), // prettier-ignore
      regler(3, 'tranche.envoi_reverbe', 30),
      regler(3, 'tranche.largeur', 150),
      regler(3, 'motif.swing', 60),
      { op: 'poser_effet', tranche: 3, emplacement: 0, effet: { sorte: 'saturation', reglages: {} } },
      regler(255, 'morceau.tempo', 120.5),
    );
    expect(pertes(p, 3)).toEqual(['effets', 'reverbe', 'largeur', 'verrous', 'glisse', 'decalage', 'roulement', 'duree', 'swing']); // prettier-ignore
    expect(versDs(p).bras[3]?.sort).toBe('sans_effets');
    expect(versDs(p).morceau).toEqual(['tempo']);
    // Un effet à 0 de mélange n'enlève rien : c'est ce que posent les huit molettes.
    const dort = faire(p, regler(3, 'saturation.melange' as Adresse['id'], 0));
    expect(pertes(dort, 3)).not.toContain('effets');
  });

  it('un écho à deux temps n’en a qu’un sur la DS : celui de gauche', () => {
    const avec = (reglages: Record<string, number>): Projet =>
      faire(neuf, { op: 'poser_effet', tranche: 5, emplacement: 0, effet: { sorte: 'echo', reglages: { 'echo.temps_pas': 6, ...reglages } } }); // prettier-ignore
    const lu = (p: Projet): unknown => [(demande(p).echo as Lu).temps, versDs(p).morceau];
    expect([{}, { 'echo.droite': 1 }, { 'echo.ecart': -1.5 }].map((r) => lu(avec(r)))).toEqual([[6, []], [6, ['echo']], [6, ['echo']]]); // prettier-ignore
    // Éteint, il n'y a rien à perdre.
    expect(versDs(avec({ 'echo.droite': 1, 'emplacement.actif': 0 })).morceau).toEqual([]);
  });

  it('un kit dont les fûts ont chacun leur longueur les déroule', () => {
    const p = faire(neuf, regler(4, 'fut_jeu.longueur', 12, 1), poser(4, 0, frappe), poser(4, 64, frappe));
    const d = demande(p).batterie as Lu;
    expect(d.longueur).toBe(48);
    expect((d.futs as readonly Lu[]).map((f) => allumes(f.pas).map(([i]) => i))).toEqual([[0, 16, 32], [0, 12, 24, 36], []]); // prettier-ignore
    expect(pertes(p, 4)).toEqual([]);
    expect(pertes(faire(p, regler(4, 'fut_jeu.longueur', 7, 2)), 4)).toEqual(['longueur']);
    // Un fût en retard tombe sur la grille ; un fût muet n'y perd rien.
    expect(pertes(faire(p, regler(4, 'fut_jeu.decalage', 12, 1)), 4)).toEqual(['decalage']);
    expect(pertes(faire(p, regler(4, 'fut_jeu.decalage', 12, 2)), 4)).toEqual([]);
  });

  it('le phrygien dominant, qu’elle n’a pas, lui arrive en mineur harmonique d’une quarte plus haut : les mêmes notes', () => {
    const { tranche } = auMorceau('morceau.tonique');
    const enModeDe = (tonique: number, mode: number): readonly unknown[] => {
      const p = faire(neuf, regler(tranche, 'morceau.tonique', tonique), regler(tranche, 'morceau.mode', mode));
      const d = demande(p);
      return [d.tonique, d.mode];
    };
    // B phrygien dominant est E mineur harmonique ; A, D. Les sept siennes ne bougent pas.
    expect([enModeDe(11, 7), enModeDe(9, 7)]).toEqual([[4, 6], [2, 6]]); // prettier-ignore
    for (let mode = 0; mode < 7; mode++) expect(enModeDe(3, mode)).toEqual([3, mode]);
  });

  it('le morceau neuf n’a rien d’une base, et ses réglages sont ceux de la DS', () => {
    const d = demande(faire(neuf, regler(auMorceau('morceau.tempo').tranche, 'morceau.tempo', 132)));
    expect([d.base, d.tempo, d.nom, (d.accords as readonly Lu[])[0]]).toEqual([undefined, 132, 'Moon', { fond: 0, qualite: 0, renv: 0, voicing: 0, octave: 3, duree: 4 }]); // prettier-ignore
  });
});

describe('les accords de chaque scène (S841)', () => {
  const lu = (p: Projet): ProjetDs => JSON.parse(versDs(p).demande) as ProjetDs;
  /** Tant de scènes de quatre mesures, et la suite que joue chacune ; celle de rang s a s + 1 accords, de quatre temps. */
  const morceau = (suites: readonly number[], repart = 0): Projet =>
    faire(
      neuf,
      regler(255, 'morceau.nb_scenes', suites.length),
      regler(255, 'morceau.repart', repart),
      ...suites.flatMap((s, k) => [regler(255, 'scene.cycle', 4, k), regler(255, 'scene.suite', s, k)]),
      ...[...new Set([0, ...suites])].flatMap((s) => [
        regler(255, (s === 0 ? 'morceau.nb_accords' : `morceau.nb_accords_${'abcdefghijklmnop'[s] ?? ''}`) as Adresse['id'], s + 1), // prettier-ignore
        ...Array.from({ length: s + 1 }, (_, k) => regler(255, 'accord.fondamentale', (s + k) % 12, 16 * s + k)),
      ]),
    );
  const lettres = (p: Projet): string =>
    progressionsPourLaDs(p)
      .scenes.map((g) => 'ABCDEFGH'[g])
      .join('');

  it('chaque suite garde sa lettre ; au-delà de H, la première libre', () => {
    expect(lettres(morceau([2, 0, 1, 2]))).toBe('CABC');
    expect(lettres(morceau([0, 9, 1, 12, 9]))).toBe('ACBDC');
    // Une suite écrite que personne ne joue garde la sienne, si une autre lettre est libre.
    const ecrite = faire(morceau([0, 9]), regler(255, 'accord.fondamentale', 3, 16));
    expect([lettres(ecrite), progressionsPourLaDs(ecrite).suites.slice(0, 4)]).toEqual(['AC', [0, 1, 9, null]]);
  });

  it('quand les sections repartent, aucune ne prend A, sauf si son tour tombe juste', () => {
    // Un accord d'une mesure : il tombe juste à chaque section. Trois : non.
    expect([lettres(morceau([0, 0, 0], 1)), versDs(morceau([0, 0, 0], 1)).version]).toEqual(['AAA', 10]);
    const trois = faire(morceau([0, 0, 0], 1), regler(255, 'morceau.nb_accords', 3));
    expect([lettres(trois), versDs(trois).version]).toEqual(['BBB', 11]);
    expect(lettres(morceau([0, 1, 0], 1))).toBe('CBC');
  });

  it('huit suites à part pour sept lettres : celle de la première scène, qui commence avec le morceau, va en A', () => {
    expect(lettres(morceau([1, 2, 3, 4, 5, 6, 7, 8]))).toBe('ACDEFGHB');
    expect(lettres(morceau([0, 1, 2, 3, 4, 5, 6, 7], 1))).toBe('ABCDEFGH');
  });

  it('un morceau dont aucune scène n’a ses accords ne demande rien de neuf à la DS', () => {
    const p = faire(morceau([0, 0]), regler(255, 'accord.fondamentale', 3, 16));
    expect([versDs(p).version, 'progressions' in demande(p)]).toEqual([10, false]);
    expect([versDs(morceau([0, 1])).version, (demande(morceau([0, 1])).progressions as Json[]).length]).toEqual([
      11, 7,
    ]);
  });

  it('mille morceaux au hasard : la DS y joue le même accord à chaque temps', () => {
    const h = new Hasard(841);
    let neufs = 0;
    for (let i = 0; i < 1000; i++) {
      const p = desProgressionsAuHasard(h, i % 4 === 0 ? 16 : 8);
      neufs += versDs(p).version === 11 ? 1 : 0;
      expect([i, accordsDeLaDs(lu(p))]).toEqual([i, accordsDeLAtelier(p).slice(0, 8)]);
    }
    expect(neufs).toBeGreaterThan(500);
    expect(neufs).toBeLessThan(950);
  });
});
