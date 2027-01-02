// Un bras imprimé (S642) : ce que le morceau en garde, ce qu'il pèse, quand il n'est plus à jour, et ce qu'en entend une
// machine qui n'a pas ses plugins.
import { describe, expect, it } from 'vitest';

import { lireVecteur } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard } from './essais/hasard';
import {
  appliquer,
  attraper,
  auMorceau,
  compiler,
  compilerEcart,
  compilerOperation,
  ecrireProjet,
  ecritDuBras,
  empreinteDuBras,
  ErreurProjet,
  etatDImpression,
  ETATS_MAX,
  Historique,
  importerProjet,
  impulsionsDuBras,
  ImpressionTropLourde,
  joueSonImpression,
  lireProjet,
  MIGRATIONS,
  pasDe,
  placePourImprimer,
  poidsDesImpressions,
  poidsPrevu,
  pourquoiPasImprimer,
  projetAImprimer,
  projetNeuf,
  RIEN_NE_MANQUE,
  SANS_PLUGIN,
  SON_VIDE,
  SYNTHE,
  valeurDe,
  variationsDuBras,
  versBase64,
  VERSION_PROJET,
  type BoucleImprimee,
  type Effet,
  type Impression,
  type Machine,
  type Operation,
  type Projet,
} from './index';
import { importALaMain, SDS } from './essais/exemples';

const [ACCORDS, BASSE, ARPEGE, BATTERIE] = [0, 1, 2, 4];
const plugin = (etat = 'QUJD'): Effet => ({
  sorte: 'plugin',
  reglages: {},
  plugin: { id: '54414B4F455353414953594E00000001', nom: 'Essai Synth', editeur: 'TakoTakt', etat },
});
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, tranche: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
const auMorceauDe = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const boucle = (variation = 0, octets = 'AAAA'): BoucleImprimee => ({ variation, impulsions: 384, trames: 384_000, tete: 4400, gain: -3.5, octets }); // prettier-ignore
const imprimer = (p: Projet, tranche: number, boucles = [boucle()]): Operation => ({
  op: 'imprimer',
  tranche,
  imprime: { cle: empreinteDuBras(p, tranche), ecrit: ecritDuBras(p, tranche), boucles },
});
/** Une basse jouée par un synthé en plugin, quelques pas, un effet et un verrou de chaque côté du fader. */
const avecUnSynthe = (): Projet =>
  faire(
    projetNeuf('Kelp'),
    { op: 'poser_effet', tranche: BASSE, emplacement: SYNTHE, effet: plugin() },
    { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: { sorte: 'saturation', reglages: { 'saturation.gain': 12 } } },
    { op: 'poser_pas', tranche: BASSE, rang: 0, pas: [pasDe({ 'pas.actif': 1 }), pasDe({}), pasDe({ 'pas.actif': 1 })] },
    { op: 'verrouiller', tranche: BASSE, pas: 0, cible: 'tranche.volume', valeur: -6 },
    { op: 'verrouiller', tranche: BASSE, pas: 0, cible: 'filtre1.coupure', valeur: 400 },
    { op: 'poser_fil', tranche: BASSE, rang: 0, fil: { source: 'lfo1', cible: 'tranche.pano', reglages: {} } },
    { op: 'poser_fil', tranche: BASSE, rang: 1, fil: { source: 'lfo2', cible: 'filtre1.coupure', reglages: {} } },
  ); // prettier-ignore
const etat = (p: Projet, m?: Machine): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p, m)).etat();
const types = (l: ReturnType<typeof compiler>): string[] => l.map((m) => m.type);

describe('ce qu’on imprime', () => {
  it('une boucle dure là où le motif et la suite d’accords se retrouvent', () => {
    const p = projetNeuf('');
    const accords = Array.from({ length: valeurDe(p, auMorceau('morceau.nb_accords')) }, (_, k) => valeurDe(p, auMorceau('accord.duree', k))); // prettier-ignore
    const suite = 24 * accords.reduce((a, b) => a + b);
    expect(impulsionsDuBras(p, BASSE) % suite).toBe(0);
    const deux = faire(p, auMorceauDe('morceau.nb_accords', 2), auMorceauDe('accord.duree', 4, 0), auMorceauDe('accord.duree', 4, 1)); // prettier-ignore
    const avec = (longueur: number, division: number): number =>
      impulsionsDuBras(faire(deux, regler('motif.longueur', longueur, BASSE), regler('motif.division', division, BASSE)), BASSE); // prettier-ignore
    expect([avec(16, 3), avec(12, 3), avec(16, 1), avec(16, 2), avec(5, 4)]).toEqual([192, 576, 192, 384, 960]);
    // Une Pompe : ce qu'elle écoute doit s'y retrouver aussi.
    const pompe = faire(
      deux,
      { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: { sorte: 'pompe', reglages: {} } },
      regler('motif.longueur', 12, BATTERIE),
    );
    expect(impulsionsDuBras(pompe, BASSE)).toBe(576);
  });

  it('les variations des scènes où il joue, et aucune autre', () => {
    let p = faire(projetNeuf(''), auMorceauDe('morceau.nb_scenes', 3), regler('motif.depart', 1, BASSE));
    expect(variationsDuBras(p, BASSE)).toEqual([1]);
    p = faire(p, auMorceauDe('scene.variation_basse', 4, 0), auMorceauDe('scene.variation_basse', 1, 2));
    expect(variationsDuBras(p, BASSE)).toEqual([0, 1, 3]);
    p = faire(p, auMorceauDe('scene.basse', 0, 0));
    expect(variationsDuBras(p, BASSE)).toEqual([0, 1]);
    p = faire(p, ...[1, 2].map((k) => auMorceauDe('scene.basse', 0, k)));
    expect(variationsDuBras(p, BASSE)).toEqual([1]);
  });

  it('son poids se prévoit ; un kit, un bras de la console, une boucle sans fin : non', () => {
    const p = avecUnSynthe();
    expect(pourquoiPasImprimer(p, BASSE)).toBeNull();
    expect(poidsPrevu(p, BASSE)).toBeGreaterThan(100_000);
    expect(pourquoiPasImprimer(p, BATTERIE)).toBe('kit');
    expect(pourquoiPasImprimer(faire(p, regler('piste.cote', 0, BASSE)), BASSE)).toBe('ds');
    const long = faire(p, regler('motif.longueur', 61, BASSE), regler('motif.division', 0, BASSE));
    expect(pourquoiPasImprimer(long, BASSE)).toBe('long');
    const plein = faire(p, { op: 'poser_effet', tranche: ARPEGE, emplacement: SYNTHE, effet: plugin('A'.repeat(ETATS_MAX - 4000)) }); // prettier-ignore
    expect([pourquoiPasImprimer(plein, BASSE), placePourImprimer(plein, BASSE)]).toEqual(['lourd', 3996]);
  });

  it('le morceau à rendre : le bras seul change, son fader à zéro, rien qui l’isole', () => {
    const p = faire(
      avecUnSynthe(),
      regler('tranche.volume', -12, BASSE),
      regler('tranche.envoi_echo', 40, BASSE),
      regler('tranche.muet', 1, BASSE),
      regler('tranche.solo', 1, ARPEGE),
      regler('fut_jeu.solo', 1, BATTERIE, 2),
    );
    const q = projetAImprimer(p, BASSE);
    expect(q.pistes[BASSE]?.tranche).toEqual({});
    expect(q.pistes[BASSE]?.pas[0]?.verrous).toEqual({ 'filtre1.coupure': 400 });
    expect(q.pistes[BASSE]?.son.fils.map((f) => f?.cible).slice(0, 2)).toEqual([undefined, 'filtre1.coupure']);
    expect([q.pistes[ARPEGE]?.tranche['tranche.solo'], q.pistes[BATTERIE]?.futs[2]?.reglages['fut_jeu.solo']]).toEqual([undefined, undefined]); // prettier-ignore
    expect(q.pistes[ACCORDS]).toEqual(p.pistes[ACCORDS]);
    expect(types(compiler(q)).filter((t) => t.startsWith('piste_'))).toEqual(['piste_synthe']);
  });
});

describe('au morceau', () => {
  it('s’écrit en version 8 et se relit ; sans lui, pas un octet ne change', () => {
    const p = avecUnSynthe();
    const q = faire(p, imprimer(p, BASSE, [boucle(0), boucle(2, 'AAECAw==')]));
    const versionDe = (x: Projet): number => (JSON.parse(ecrireProjet(x)) as { version: number }).version;
    expect([versionDe(p), versionDe(q), VERSION_PROJET]).toEqual([7, 8, 10]);
    expect(lireProjet(ecrireProjet(q))).toEqual(q);
    expect(ecrireProjet(lireProjet(ecrireProjet(q)))).toBe(ecrireProjet(q));
    expect(ecrireProjet(faire(q, { op: 'imprimer', tranche: BASSE, imprime: null }))).toBe(ecrireProjet(p));
    expect(MIGRATIONS.get(7)?.({ version: 7, x: 1 })).toEqual({ version: 7, x: 1 });
    // Le fichier de la version 8 (contrats/vecteurs/projets/) : une basse au synthé, et son impression, à jour.
    const lu = lireProjet(lireVecteur('projets/v8_imprime.atelier'));
    expect(etatDImpression(lu, BASSE)).toMatchObject({ perime: false, manque: [] });
  });

  it('abîmé, il fait refuser le fichier, comme un sample', () => {
    const p = avecUnSynthe();
    const q = JSON.parse(ecrireProjet(faire(p, imprimer(p, BASSE)))) as { pistes: { imprime?: Impression }[] };
    const bras = q.pistes.findIndex((x) => x.imprime !== undefined);
    const avec = (imprime: unknown, ou = bras): string => JSON.stringify({ ...q, pistes: q.pistes.map((x, i) => (i === ou ? { ...x, imprime } : x)) }); // prettier-ignore
    for (const faux of [
      3,
      {},
      { boucles: [3] },
      { boucles: [boucle(16)] },
      { boucles: [boucle(0), boucle(0)] },
      { boucles: [boucle(0, 'é!')] },
      { boucles: [boucle(0, '')] },
      { boucles: [{ ...boucle(), trames: 1e9 }] },
      { boucles: [{ ...boucle(), gain: 1e3 }] },
    ])
      expect(() => lireProjet(avec(faux)), JSON.stringify(faux)).toThrow(ErreurProjet);
    expect(() => lireProjet(avec({ cle: '', boucles: [] }, 4))).toThrow(/kit/);
  });

  it('trop lourd : refusé, et rien n’est perdu ; il se compte avec les samples et les plugins', () => {
    const p = avecUnSynthe();
    const petite = faire(p, imprimer(p, BASSE));
    const grosse = imprimer(p, BASSE, [boucle(0, 'A'.repeat(ETATS_MAX))]);
    const h = new Historique(petite);
    expect(() => h.faire(grosse)).toThrow(ImpressionTropLourde);
    expect(h.projet).toBe(petite);
    expect([poidsDesImpressions(petite), h.annuler()]).toEqual([4, []]);
    // Elle prend la place de celle d'avant, pas la sienne en plus.
    const juste = placePourImprimer(petite, BASSE);
    const pleine = faire(petite, imprimer(p, BASSE, [boucle(0, 'A'.repeat(juste))]));
    expect(poidsDesImpressions(pleine)).toBe(juste);
    // Pleine, un plugin de plus ne rentre pas ; un pas, si.
    expect(() => faire(pleine, { op: 'poser_effet', tranche: ARPEGE, emplacement: 0, effet: plugin() })).toThrow();
    faire(pleine, { op: 'poser_pas', tranche: ARPEGE, rang: 0, pas: [pasDe({ 'pas.actif': 1 })] });
  });

  it('changé de type, elle l’y attend, et pèse toujours ; revenu, il la retrouve', () => {
    const p = avecUnSynthe();
    const q = faire(p, imprimer(p, BASSE));
    const sienne = q.pistes[BASSE]?.imprime;
    for (const sorte of ['batterie', 'melodie'] as const) {
      const autre = faire(q, { op: 'changer_sorte', tranche: BASSE, sorte });
      const la = autre.pistes.findIndex((x) => x.gardes?.basse?.imprime !== undefined);
      expect([sorte, autre.pistes.some((x) => x.imprime !== undefined), autre.pistes[la]?.gardes?.basse?.imprime === sienne]).toEqual([sorte, false, true]); // prettier-ignore
      expect(poidsDesImpressions(autre)).toBe(poidsDesImpressions(q));
      const relu = lireProjet(ecrireProjet(autre));
      expect([JSON.parse(ecrireProjet(autre)), relu.pistes[la]?.gardes?.basse?.imprime]).toMatchObject([{ version: 8 }, sienne]); // prettier-ignore
      const revenu = faire(autre, { op: 'changer_sorte', tranche: la, sorte: 'basse' });
      expect(revenu.pistes[BASSE]?.imprime).toBe(sienne);
      expect(etatDImpression(revenu, BASSE)).toMatchObject({ autresNotes: false });
    }
    expect(faire(q, { op: 'nommer', cible: { quoi: 'piste', tranche: BASSE }, nom: 'Sub' }).pistes[BASSE]?.imprime).toBe(sienne); // prettier-ignore
  });

  it('attrapé dans une boucle à sa place : elle attend de même', () => {
    const p = avecUnSynthe();
    const q = faire(p, imprimer(p, BASSE));
    const son = versBase64(new Uint8Array(64));
    const r = faire(q, attraper(q, { mesures: 2, mesure: 0, tempo: 120, frequence: 48_000, canaux: 1, gain: 0, tranches: Array.from({ length: 8 }, () => son) }, { tranche: BASSE })); // prettier-ignore
    expect(r.pistes.flatMap((x) => (x.gardes?.basse?.imprime === undefined ? [] : [x.futs.length]))).toEqual([8]);
  });

  it('copié : la copie l’a aussi, à jour ; si le morceau ne peut pas en porter une de plus, la copie s’en passe', () => {
    const p = avecUnSynthe();
    const q = faire(p, imprimer(p, BASSE));
    const copie = faire(q, { op: 'dupliquer_piste', tranche: BASSE });
    const la = copie.places.at(-1) ?? -1;
    expect(copie.pistes[la]?.imprime).toBe(q.pistes[BASSE]?.imprime);
    expect(etatDImpression(copie, la)).toMatchObject({ perime: false, autresNotes: false });
    const lourde = faire(p, imprimer(p, BASSE, [boucle(0, 'A'.repeat(4 * Math.floor(ETATS_MAX / 6)))]));
    const sans = faire(lourde, { op: 'dupliquer_piste', tranche: BASSE });
    expect([sans.pistes[la]?.imprime, sans.pistes[la]?.synthe]).toEqual([undefined, p.pistes[BASSE]?.synthe]);
    expect(sans.pistes[BASSE]?.imprime).toBe(lourde.pistes[BASSE]?.imprime);
  });

  it('un son chargé, une scène de plus, un geste sur ses pas : elle reste au morceau', () => {
    const p = avecUnSynthe();
    const q = faire(p, imprimer(p, BASSE));
    for (const o of [
      { op: 'poser_son', tranche: BASSE, son: SON_VIDE },
      { op: 'inserer_scene', rang: 0, scene: { nom: 'Drop', reglages: {} } },
      { op: 'vider_motif', tranche: BASSE },
      { op: 'deplacer_piste', tranche: BASSE, place: 3 },
      { op: 'retirer_piste', tranche: ARPEGE },
    ] satisfies Operation[])
      expect(faire(q, o).pistes[BASSE]?.imprime, JSON.stringify(o)).toBe(q.pistes[BASSE]?.imprime);
    // Retiré, le bras l'emporte.
    expect(poidsDesImpressions(faire(q, { op: 'retirer_piste', tranche: BASSE }))).toBe(0);
  });
});

describe('à jour, ou pas', () => {
  const p = avecUnSynthe();
  const q = faire(p, imprimer(p, BASSE));
  const perime = (...l: Operation[]): boolean | undefined => etatDImpression(faire(q, ...l), BASSE)?.perime;

  it('ce qui ne change pas son son avant le fader ne la périme pas', () => {
    expect(etatDImpression(p, BASSE)).toBeNull();
    expect(etatDImpression(q, BASSE)).toEqual({ perime: false, autresNotes: false, manque: [], poids: 4 });
    for (const o of [
      regler('tranche.volume', -9, BASSE),
      regler('tranche.muet', 1, BASSE),
      regler('tranche.envoi_echo', 30, BASSE),
      regler('filtre1.coupure', 300, ARPEGE),
      auMorceauDe('morceau.nb_scenes', 2),
      { op: 'nommer', cible: { quoi: 'piste', tranche: BASSE }, nom: 'Sub' },
      { op: 'teinter_piste', tranche: BASSE, teinte: 'vert' },
      { op: 'deplacer_piste', tranche: BASSE, place: 1 },
      { op: 'verrouiller', tranche: BASSE, pas: 2, cible: 'tranche.volume', valeur: -3 },
    ] satisfies Operation[])
      expect(perime(o), JSON.stringify(o)).toBe(false);
    // Enregistré, relu : le même.
    expect(etatDImpression(lireProjet(ecrireProjet(q)), BASSE)?.perime).toBe(false);
  });

  it('une note, un accord, le tempo, un effet, le plugin lui-même : si', () => {
    for (const o of [
      { op: 'poser_pas', tranche: BASSE, rang: 1, pas: [pasDe({ 'pas.actif': 1 })] },
      { op: 'verrouiller', tranche: BASSE, pas: 2, cible: 'filtre1.coupure', valeur: 500 },
      auMorceauDe('morceau.tempo', 133),
      auMorceauDe('accord.fondamentale', 5, 1),
      regler('saturation.gain', 6, BASSE),
      regler('motif.longueur', 12, BASSE),
      { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: null },
      { op: 'garder_etat', tranche: BASSE, emplacement: SYNTHE, id: '54414B4F455353414953594E00000001', etat: 'WFla' },
    ] satisfies Operation[])
      expect(perime(o), JSON.stringify(o)).toBe(true);
    // Une scène qui en demande une autre variation : elle manque, et le dit.
    const autre = faire(q, auMorceauDe('scene.variation_basse', 3, 0));
    expect(etatDImpression(autre, BASSE)).toMatchObject({ perime: true, manque: [2] });
  });

  it('la batterie qu’écoute sa Pompe compte aussi', () => {
    const pompe = faire(p, {
      op: 'poser_effet',
      tranche: BASSE,
      emplacement: 1,
      effet: { sorte: 'pompe', reglages: {} },
    });
    const r = faire(pompe, imprimer(pompe, BASSE));
    const kick: Operation = { op: 'poser_pas', tranche: BATTERIE, rang: 0, pas: [pasDe({ 'frappe.actif': 1 })] };
    expect(etatDImpression(faire(r, kick), BASSE)?.perime).toBe(true);
    expect(perime(kick)).toBe(false);
  });
});

describe('ce qu’on entend', () => {
  const p = avecUnSynthe();
  const q = faire(p, imprimer(p, BASSE, [boucle(0), boucle(3)]));

  it('le vivant là où sont ses plugins ; ses boucles, son fader et ses envois ailleurs', () => {
    // Rien n'est dit de l'impression à qui n'en a pas besoin : le morceau d'avant, message pour message.
    expect(compiler(q)).toEqual(compiler(p));
    expect(compiler(q, { manque: () => false })).toEqual(compiler(p));
    const m = compiler(q, SANS_PLUGIN);
    // Ses effets et ce qui les mène y sont encore, pour une variation sans boucle ; son synthé en plugin, non.
    expect(types(m).filter((t) => !['reglages', 'reglage'].includes(t))).toEqual(['projet_debut', 'piste_imprimee', 'piste_imprimee', 'effet', 'fil', 'fil', 'verrou', 'verrou', 'projet_fin']); // prettier-ignore
    expect(m.find((x) => x.type === 'piste_imprimee')).toEqual({ type: 'piste_imprimee', tranche: BASSE, ...boucle(0), octets: new Uint8Array(3) }); // prettier-ignore
    // Un morceau sans impression ne dépend pas de la machine ; ni un réglage écrit à la main dans un fichier.
    expect(compiler(p, SANS_PLUGIN)).toEqual(compiler(p));
    expect(compiler(faire(p, regler('piste.imprime', 1, BASSE)), SANS_PLUGIN)).toEqual(compiler(p));
    // Le plugin d'un autre bras manque : le sien non. Éteint, un effet en plugin ne manque à personne.
    expect(compiler(q, { manque: (id) => id === 'autre' })).toEqual(compiler(p));
  });

  it('le plugin s’en va, revient, on écoute l’impression : seulement ce qui change, et le même moteur au bout', () => {
    const ici: Machine = { manque: () => false, imprimes: [BASSE] };
    for (const [a, b] of [[RIEN_NE_MANQUE, SANS_PLUGIN], [SANS_PLUGIN, RIEN_NE_MANQUE], [RIEN_NE_MANQUE, ici]] as const) {
      const suivi = new FauxMoteur('fil gardé').recevoir(compiler(q, a)).recevoir(compilerEcart(q, q, b, a));
      expect(suivi.etat()).toEqual(etat(q, b));
    } // prettier-ignore
    expect(compilerEcart(q, q, SANS_PLUGIN)).toEqual([]);
    // Un fader bougé sur un bras imprimé : un réglage, pas ses boucles.
    expect(types(compilerOperation(q, regler('tranche.volume', -3, BASSE), SANS_PLUGIN).messages)).toEqual(['reglage']);
  });

  it('ses notes changées, il joue ses voix ; l’impression attend, et revient avec elles', () => {
    const joue = (x: Projet): boolean => joueSonImpression(x, BASSE, SANS_PLUGIN);
    const note: Operation = { op: 'poser_pas', tranche: BASSE, rang: 5, pas: [pasDe({ 'pas.actif': 1 })] };
    expect(joue(q)).toBe(true);
    for (const o of [note, regler('motif.longueur', 12, BASSE), auMorceauDe('accord.fondamentale', 5, 0), auMorceauDe('morceau.swing', 60), { op: 'vider_motif', tranche: BASSE }] satisfies Operation[]) {
      const r = appliquer(q, o);
      const e = etatDImpression(r.projet, BASSE);
      expect([joue(r.projet), e?.perime, e?.autresNotes], JSON.stringify(o)).toEqual([false, true, true]);
      expect(r.projet.pistes[BASSE]?.imprime).toBe(q.pistes[BASSE]?.imprime);
      expect(etat(r.projet, SANS_PLUGIN)).toEqual(etat(faire(p, o)));
      // Défaite, elle rejoue ; et le Mac, qui a le plugin, n'en a rien su.
      expect(joue(appliquer(r.projet, r.inverse).projet)).toBe(true);
      expect(compiler(r.projet)).toEqual(compiler(faire(p, o)));
    } // prettier-ignore
    // Son son, son tempo, ou les accords d'un bras qui ne les suit pas : elle est périmée, et joue encore.
    const libre = faire(p, regler('motif.suit', 0, BASSE));
    const r = faire(libre, imprimer(libre, BASSE));
    for (const [x, o] of [
      [q, regler('saturation.gain', 6, BASSE)],
      [q, auMorceauDe('morceau.tempo', 133)],
      [r, auMorceauDe('accord.fondamentale', 5, 0)],
    ] as const) {
      const y = faire(x, o);
      expect([joue(y), etatDImpression(y, BASSE)], JSON.stringify(o)).toMatchObject([true, { perime: true, autresNotes: false }]); // prettier-ignore
    }
    // Demandée, elle joue quoi qu'il en soit.
    expect(joueSonImpression(faire(q, note), BASSE, { manque: () => false, imprimes: [BASSE] })).toBe(true);
  });

  it('au hasard : par les différences ou d’un trait, le même moteur, avec ou sans les plugins', () => {
    for (const graine of [1, 2, 3]) {
      const h = new Hasard(graine);
      let x = faire(importerProjet(importALaMain(), SDS), { op: 'poser_effet', tranche: BASSE, emplacement: 1, effet: plugin() }); // prettier-ignore
      x = faire(x, regler('piste.cote', 1, BASSE), imprimer(x, BASSE));
      let machine: Machine = SANS_PLUGIN;
      const moteur = new FauxMoteur('fil gardé').recevoir(compiler(x, machine));
      for (let i = 0; i < 120; i++) {
        if (i % 20 === 19) {
          const autre = machine === SANS_PLUGIN ? RIEN_NE_MANQUE : SANS_PLUGIN;
          moteur.recevoir(compilerEcart(x, x, autre, machine));
          machine = autre;
        }
        const r = compilerOperation(x, operationAuHasard(h, x), machine);
        moteur.recevoir(r.messages);
        x = r.projet;
        if (i % 10 === 0) expect(moteur.etat(), `${graine}, ${i}`).toEqual(etat(x, machine));
      }
      expect(moteur.etat()).toEqual(etat(x, machine));
    }
  });
});
