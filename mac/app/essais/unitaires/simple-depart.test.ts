// Partir (mac/PLAN-SIMPLE.md, S210), sans fenêtre : les quatre styles et « Empty », leurs sons, leur boucle, leurs
// retours ; ce que l'app ouvre en se lançant ; où l'on avait laissé le morceau ; un style qui joue dès que le moteur
// est là. L'app entière, avec le vrai moteur : essais/app/simple-depart.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';
import { Atelier, atelier } from '../../src/interface/etat/atelier.svelte';
import { projetNeufDe, projetVide } from '../../src/interface/etat/departs';
import { FauxPont } from '../../src/interface/etat/faux';
import { placeLaissee } from '../../src/interface/etat/laisse.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { auLancement } from '../../src/interface/feuilles/depart/ouvrir';
import { projetDuStyle } from '../../src/interface/feuilles/depart/styles';
import { SIMPLE_DEPART } from '../../src/interface/textes/simple-depart';
import {
  auMorceau,
  avecLesMacrosDOffice,
  BATTERIE,
  ecrireProjet,
  EMPTY,
  lireProjet,
  motifVide,
  projetDuDepart,
  projetNeuf,
  STYLES,
  valeurDe,
  type Depart,
  type Projet,
  type Style,
} from '../../src/modele';
import type { FichierLu, Recent, Resultat } from '../../src/pont/api';
import { FausseHorloge } from './horloge';

/** Les pas où ce fût frappe, dans la première mesure et après elle. */
const frappes = (p: Projet, fut: number): number[] =>
  (p.pistes[BATTERIE]?.futs[fut]?.frappes ?? []).flatMap((f, i) => (f.reglages['frappe.actif'] === 1 ? [i] : []));

describe('les départs', () => {
  it('quatre styles, chacun son nom, son tempo et ses sons', () => {
    expect(STYLES).toHaveLength(4);
    const differents = (dire: (x: Style) => string | number): number => new Set(STYLES.map((x) => dire(x))).size;
    expect(differents((x) => x.nom)).toBe(4);
    expect(differents((x) => x.tempo)).toBe(4);
    expect(differents((x) => JSON.stringify(x.pistes))).toBe(4);
  });

  it('« Empty » : les pistes d’un projet neuf, leurs places et leurs noms ; seuls s’y ajoutent les sons et les retours', () => {
    const vide = projetDuDepart(EMPTY, new Map());
    // Les macros d'office suivent les retours : équipés, deux d'entre elles mènent l'écho et la réverbe.
    const nu = avecLesMacrosDOffice({ ...projetNeuf(''), retours: vide.retours });
    expect(vide.pistes).toEqual(nu.pistes);
    expect(vide.places).toEqual(nu.places);
    expect(vide.general).toEqual(nu.general);
    expect(vide.morceau).toEqual(nu.morceau);
    // Le projet neuf des essais, lui, reste nu.
    expect(projetNeuf('').retours.every((r) => r.effets.every((e) => e === null))).toBe(true);
  });

  const departs: readonly (readonly [string, Depart, () => Promise<Projet>])[] = [
    ['empty', EMPTY, projetVide],
    ...STYLES.map((s) => [s.id, s, () => projetDuStyle(s)] as const),
  ];
  it.each(departs)('%s : un vrai son par piste, de la bonne sorte ; les deux retours équipés', async (_, d, faire) => {
    const p = await faire();
    expect(valeurDe(p, auMorceau('morceau.tempo'))).toBe(d.tempo);
    expect(p.places).toEqual([0, 1, 2, 3, BATTERIE]);
    for (const [place, { son }] of d.pistes.entries()) {
      const tranche = p.places[place] ?? -1;
      const fiche = INDEX.find((s) => s.id === son);
      expect(fiche, son).toBeDefined();
      expect(p.pistes[tranche]?.son).toMatchObject({ origine: son, nom: fiche?.nom });
      expect(fiche?.famille === 'kits', son).toBe(tranche === BATTERIE);
      expect(valeurDe(p, { tranche, rang: 0, id: 'piste.cote' })).toBe(1);
      expect(
        p.pistes[tranche]?.son.macros.every((m) => m.nom !== ''),
        son,
      ).toBe(true);
    }
    expect(p.retours.map((r) => r.effets.filter((e) => e !== null).map((e) => e.sorte))).toEqual([
      ['echo'],
      ['reverbe'],
    ]);
    // Un envoi n'ajoute pas de son direct : le mélange des deux vaut 100.
    expect(valeurDe(p, { tranche: 5, rang: 0, id: 'echo.melange' })).toBe(100);
    expect(valeurDe(p, { tranche: 6, rang: 0, id: 'reverbe.melange' })).toBe(100);
    // Il s'écrit et se relit comme un autre.
    expect(ecrireProjet(lireProjet(ecrireProjet(p)))).toBe(ecrireProjet(p));
  });

  it.each(STYLES)('$id : une mesure de batterie, le reste attend ses notes ; il s’ouvre sur elle', async (s) => {
    const p = await projetDuStyle(s);
    expect(valeurDe(p, { tranche: BATTERIE, rang: 0, id: 'motif.longueur' })).toBe(16);
    const kick = frappes(p, 0);
    if (s.id === 'ambient') expect(kick[0]).toBe(0);
    else expect(kick).toEqual([0, 4, 8, 12]);
    expect(kick.every((i) => i < 16)).toBe(true);
    for (const t of [0, 1, 2, 3]) expect(motifVide(p, t), `piste ${t}`).toBe(true);
    expect(p.ecran).toEqual({ piste: BATTERIE });
  });

  it('un son qui ne se lit pas ne retient pas le morceau : sa piste s’ouvre sans lui', async () => {
    const dit = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const p = await projetNeufDe({ tempo: 100, pistes: [{ sorte: 'basse', son: 'basses/aucun' }] });
    expect(p.places).toHaveLength(1);
    expect(dit).toHaveBeenCalledOnce();
    dit.mockRestore();
  });
});

describe('un morceau neuf dans l’app', () => {
  beforeEach(() => void vi.stubGlobal('requestAnimationFrame', () => 1));
  afterEach(() => void vi.unstubAllGlobals());

  const transports = (pont: FauxPont): number[] =>
    pont.envoyes.flatMap((m) => (m.type === 'transport' ? [m.lecture] : []));

  it('un style joue aussitôt ; demandé avant que le moteur soit là, il joue dès qu’il arrive, une fois', async () => {
    const h = new FausseHorloge();
    const pont = new FauxPont();
    const m = new Magasin(h);
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    expect(await a.nouveau(projetVide, true)).toBe(true);
    pont.demarrer();
    h.avancer(50);
    expect(transports(pont).at(-1)).toBe(1);
    // Un moteur relancé ensuite ne repart pas de lui-même.
    pont.lots.length = 0;
    pont.demarrer('arrete');
    h.avancer(50);
    expect(transports(pont)).not.toContain(1);

    pont.lots.length = 0;
    await a.nouveau(projetVide, true);
    h.avancer(50);
    expect(transports(pont).at(-1)).toBe(1);
    expect(a.modifie).toBe(false);
    // « Empty » ne joue pas : il n'a rien à jouer.
    pont.lots.length = 0;
    await a.nouveau();
    h.avancer(50);
    expect(transports(pont)).not.toContain(1);
  });
});

describe('au lancement', () => {
  const garde = new Map<string, string>();
  beforeEach(() => {
    garde.clear();
    vi.stubGlobal('localStorage', {
      getItem: (cle: string) => garde.get(cle) ?? null,
      setItem: (cle: string, valeur: string) => void garde.set(cle, valeur),
    });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    while (lieux.feuille !== null) lieux.fermer();
    atelier.annoncer('');
  });
  afterEach(() => {
    while (lieux.feuille !== null) lieux.fermer();
    atelier.annoncer('');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const recent = (nom: string, present = true): Recent => ({ chemin: `/p/${nom}.atelier`, nom, present });
  const texte = ecrireProjet({ ...projetNeuf('Nuit'), ecran: { piste: 1, 'modes.mode': 'compo' } });
  const lu = (nom: string, t = texte): Resultat<FichierLu> => ({
    ok: true,
    chemin: `/p/${nom}.atelier`,
    nom,
    texte: t,
  });
  function pontAvec(recents: Recent[], reponse: Resultat<FichierLu>): { pont: FauxPont; demandes: string[] } {
    const pont = new FauxPont();
    const demandes: string[] = [];
    pont.fichiers.recents = () => Promise.resolve(recents);
    pont.fichiers.rouvrir = (chemin) => {
      demandes.push(chemin);
      return Promise.resolve(reponse);
    };
    return { pont, demandes };
  }
  const auDepart = (): void => {
    expect(lieux.feuille?.nom).toBe('depart');
    // Derrière lui, « Empty » : plus aucun son neuf, même si on le ferme sans rien choisir.
    expect(atelier.fichier).toBeNull();
    expect(atelier.projet.pistes[1]?.son.origine).toBe('basses/basse_ronde_pousse');
    expect(atelier.modifie).toBe(false);
  };

  it('le dernier morceau, et lui seul ; pas de départ', async () => {
    const { pont, demandes } = pontAvec([recent('Nuit'), recent('Hier')], lu('Nuit'));
    await auLancement(pont, false);
    expect(demandes).toEqual(['/p/Nuit.atelier']);
    expect(lieux.feuille).toBeNull();
    expect([atelier.titre, atelier.piste, atelier.modifie]).toEqual(['Nuit', 1, false]);
  });

  it('là où on l’a laissé, même sans l’avoir enregistré depuis ; d’un autre fichier, ou abîmé, c’est oublié', async () => {
    const note = (chemin: string): string => JSON.stringify({ chemin, ecran: { piste: 3, 'modes.mode': 'live' } });
    garde.set('depart.laisse', note('/p/Nuit.atelier'));
    const { pont } = pontAvec([recent('Nuit')], lu('Nuit'));
    await auLancement(pont, false);
    expect([atelier.piste, atelier.ecran['modes.mode'], atelier.modifie]).toEqual([3, 'live', false]);
    garde.set('depart.laisse', note('/p/Hier.atelier'));
    await auLancement(pont, false);
    expect([atelier.piste, atelier.ecran['modes.mode']]).toEqual([1, 'compo']);
    for (const abime of ['pas du JSON', '[]', '3', '{"chemin":"/x","ecran":[]}', 'null'])
      expect(placeLaissee('/x', abime)).toEqual({});
  });

  it('aucun morceau : le départ, sans rien annoncer', async () => {
    const { pont, demandes } = pontAvec([], lu('Nuit'));
    await auLancement(pont, false);
    auDepart();
    expect(demandes).toEqual([]);
    expect(atelier.annonce).toBeNull();
  });

  it('disparu : le départ, et on le dit ; pas le morceau d’avant à sa place', async () => {
    const { pont, demandes } = pontAvec([recent('Nuit', false), recent('Hier')], lu('Hier'));
    await auLancement(pont, false);
    auDepart();
    expect(demandes).toEqual([]);
    expect(atelier.annonce?.texte).toBe(SIMPLE_DEPART.disparu('Nuit'));
  });

  it('il refuse de s’ouvrir (un disque, un contenu) : le départ, et on le dit', async () => {
    const { pont } = pontAvec([recent('Nuit')], { ok: false, raison: 'interdit', detail: '' });
    await auLancement(pont, false);
    auDepart();
    expect(atelier.annonce?.texte).toBe(SIMPLE_DEPART.refuse('Nuit'));
    const abime = pontAvec([recent('Nuit')], lu('Nuit', '{"format":"autre"}'));
    await auLancement(abime.pont, false);
    auDepart();
    expect(atelier.annonce?.erreur).toBe(true);
  });

  it('un disque qui ne répond pas ne retient pas l’app ; sa réponse, tard venue, ne prend la place de rien', async () => {
    const { pont } = pontAvec([], lu('Nuit'));
    let repondre: (l: Recent[]) => void = () => undefined;
    pont.fichiers.recents = () => new Promise((ok) => (repondre = ok));
    await auLancement(pont, false, 10);
    auDepart();
    repondre([recent('Nuit')]);
    await new Promise((ok) => setTimeout(ok, 5));
    auDepart();
  });

  it('une page rechargée après un plantage : ni départ, ni dernier morceau ; « Empty »', async () => {
    const { pont, demandes } = pontAvec([recent('Nuit')], lu('Nuit'));
    await auLancement(pont, true);
    expect(demandes).toEqual([]);
    expect(lieux.feuille).toBeNull();
    expect(atelier.projet.pistes[0]?.son.origine).toBe('claviers/piano_elec_pousse');
  });
});
