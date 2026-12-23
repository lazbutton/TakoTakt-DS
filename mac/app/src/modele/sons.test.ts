// Les sons de la sonothèque : leur fichier, leur index, et ce qu'en charger un fait au projet.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { reglage } from '../gen/registre';
import { importe, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import {
  appliquer,
  CARACTERES,
  chargerSon,
  compiler,
  ecrireFichierSon,
  empreinteDe,
  ErreurOperation,
  ErreurProjet,
  FAMILLES,
  filsDeLaMacro,
  Historique,
  lireFichierSon,
  lireIndex,
  migrerSon,
  placesSurLaCarte,
  projetNeuf,
  sonDeLaPiste,
  sonProche,
  valeurDe,
  type FichierSon,
  type Migration,
  type Pas,
  type Projet,
} from './index';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const octets = (id: string): Uint8Array => new Uint8Array(readFileSync(join(SONS, `${id}.json`)));
const index = lireIndex(readFileSync(join(SONS, 'index.json'), 'utf8'));
const choeur = lireFichierSon(octets('nappes/choeur_pousse'));

const code = (f: () => unknown): string => {
  try {
    f();
  } catch (e) {
    if (e instanceof ErreurProjet) return `${e.code} ${e.ou}`.trim();
    throw e;
  }
  return 'lu';
};

describe('les sons d’usine', () => {
  it('se lisent tous, et se réécrivent à l’octet près', () => {
    for (const s of index) {
      const o = octets(s.id);
      expect(empreinteDe(o), `${s.id} : l'index ne le connaît pas ainsi (refaire l'index)`).toBe(s.empreinte);
      const f = lireFichierSon(o);
      expect(ecrireFichierSon(f)).toBe(new TextDecoder().decode(o));
      const { nom, famille, caracteres, note, ds, pousseDe } = f;
      expect({ nom, famille, caracteres, note, ds, pousseDe }).toEqual({
        nom: s.nom,
        famille: s.famille,
        caracteres: s.caracteres,
        note: s.note,
        ds: s.ds,
        pousseDe: s.pousseDe,
      });
    }
  });

  it('sont dans une famille et des caractères connus, sous un identifiant à eux', () => {
    expect(new Set(index.map((s) => s.id)).size).toBe(index.length);
    for (const s of index) {
      expect(FAMILLES).toContain(s.famille);
      expect(s.id.startsWith(`${s.famille}/`)).toBe(true);
      for (const c of s.caracteres) expect(CARACTERES).toContain(c);
      if (s.pousseDe !== '') expect(existsSync(join(SONS, `${s.pousseDe}.json`))).toBe(true);
    }
    expect(index.filter((s) => s.ds !== '' && s.pousseDe === '')).toHaveLength(57);
    expect(index.filter((s) => s.pousseDe !== '')).toHaveLength(57);
  });

  it('ont huit macros nommées, qui mènent chacune quelque chose', () => {
    for (const s of index) {
      const { son } = lireFichierSon(octets(s.id));
      son.macros.forEach((m, i) => {
        expect(m.nom).not.toBe('');
        expect(filsDeLaMacro(son, i).length, `${s.id} : ${m.nom}`).toBeGreaterThan(0);
      });
    }
  });
});

describe('le fichier d’un son', () => {
  const texte = new TextDecoder().decode(octets('nappes/choeur_pousse'));
  const avec = (plus: object): string => JSON.stringify({ ...(JSON.parse(texte) as object), ...plus });

  it('refuse ce qui n’en est pas un, et dit où', () => {
    expect(code(() => lireFichierSon('{'))).toBe('illisible');
    expect(code(() => lireFichierSon('{"format":"takotakt-atelier","version":1}'))).toBe('format');
    expect(code(() => lireFichierSon(avec({ version: 2 })))).toBe('version');
    expect(code(() => lireFichierSon(avec({ version: 0 })))).toBe('version version');
    expect(code(() => lireFichierSon(avec({ nom: '' })))).toBe('contenu nom');
    expect(code(() => lireFichierSon(avec({ note: 200 })))).toBe('contenu note');
    expect(code(() => lireFichierSon(avec({ caracteres: [3] })))).toBe('contenu caracteres[0]');
    expect(code(() => lireFichierSon(avec({ effets: Array(9).fill(null) })))).toBe('contenu effets');
    expect(code(() => lireFichierSon(avec({ son: { reglages: { 'filtre1.coupure': 'x' } } })))).toBe(
      'contenu son.reglages.filtre1.coupure',
    );
  });

  it('garde ce qu’une version plus neuve y a mis', () => {
    const neuf = lireFichierSon(avec({ famille: 'orchestres', humeur: { gaie: true } }));
    expect(neuf.famille).toBe('orchestres');
    expect(lireFichierSon(ecrireFichierSon(neuf))).toEqual(neuf);
    expect(ecrireFichierSon(neuf)).toContain('"humeur"');
  });

  it('monte d’une version à la suivante', () => {
    const f = { format: 'takotakt-son', version: 1, nom: 'x' };
    const migrations = new Map<number, Migration>([
      [1, (o) => ({ ...o, nom: 'y' })],
      [2, (o) => ({ ...o, auteur: 'z' })],
    ]);
    expect(migrerSon(f, 3, migrations)).toEqual({ ...f, version: 3, nom: 'y', auteur: 'z' });
    expect(code(() => migrerSon(f, 4, migrations))).toBe('version');
  });

  it('un kit garde ses fûts, chacun à sa place', () => {
    const kit = lireFichierSon(avec({ famille: 'kits', futs: [{}, { reglages: { 'fut.modele': 3 } }] }));
    expect(kit.futs).toHaveLength(8);
    expect(kit.futs?.[1]).toEqual({ 'fut.modele': 3 });
    expect(lireFichierSon(ecrireFichierSon(kit))).toEqual(kit);
  });
});

describe('charger un son', () => {
  const charger = (p: Projet, tranche: number, s: FichierSon): Projet =>
    appliquer(p, chargerSon(p, tranche, 'nappes/choeur_pousse', s)).projet;

  it('pose ses réglages, ses effets, ses envois, et laisse le reste', () => {
    const avant = projetPlein();
    const p = charger(avant, 0, choeur);
    const [a, b] = [avant.pistes[0], p.pistes[0]];
    expect(b?.son.nom).toBe('Chœur');
    expect(b?.son.origine).toBe('nappes/choeur_pousse');
    expect(b?.son.reglages).toEqual(choeur.son.reglages);
    expect(b?.son.fils).toEqual(choeur.son.fils);
    expect(b?.effets).toEqual(choeur.effets);
    // Ses pas restent, moins le verrou qui visait un effet de l'ancienne chaîne.
    const sansEffets = (pas: readonly Pas[] | undefined): unknown =>
      pas?.map((x) => ({ ...x, verrous: Object.fromEntries(Object.entries(x.verrous).filter(([c]) => !c.includes('@'))) })); // prettier-ignore
    expect(b?.pas).toEqual(sansEffets(a?.pas));
    expect(b?.motif).toBe(a?.motif);
    const v = (q: Projet, id: 'tranche.volume' | 'tranche.pano' | 'tranche.envoi_echo' | 'piste.cote'): number =>
      valeurDe(q, { tranche: 0, rang: 0, id });
    expect([v(p, 'tranche.volume'), v(p, 'tranche.pano')]).toEqual([v(avant, 'tranche.volume'), v(avant, 'tranche.pano')]); // prettier-ignore
    expect(v(p, 'tranche.envoi_echo')).toBe(choeur.tranche['tranche.envoi_echo']);
    // La piste était du côté de la DS : le son ne s'y entendrait pas.
    expect([v(avant, 'piste.cote'), v(p, 'piste.cote')]).toEqual([0, 1]);
    expect(p.pistes.slice(1)).toEqual(avant.pistes.slice(1));
  });

  it('ne laisse rien du son d’avant : ni effet, ni fil, ni envoi', () => {
    const nu: FichierSon = {
      ...choeur,
      son: { ...choeur.son, fils: choeur.son.fils.map(() => null) },
      effets: Array<null>(8).fill(null),
      tranche: {},
    };
    const p = charger(charger(projetNeuf('x'), 2, choeur), 2, nu);
    expect(p.pistes[2]?.effets.every((e) => e === null)).toBe(true);
    expect(p.pistes[2]?.son.fils.every((f) => f === null)).toBe(true);
    expect(valeurDe(p, { tranche: 2, rang: 0, id: 'tranche.envoi_echo' })).toBe(0);
  });

  it('s’annule d’un coup, et le moteur suit', () => {
    const avant = projetPlein();
    const h = new Historique(avant);
    const m = new FauxMoteur('fil gardé').recevoir(compiler(avant));
    const etatDe = (p: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p)).etat();
    m.recevoir(h.faire(chargerSon(h.projet, 0, 'nappes/choeur_pousse', choeur)));
    expect(m.etat()).toEqual(etatDe(h.projet));
    expect(h.projet).not.toEqual(avant);
    m.recevoir(h.annuler());
    expect(m.etat()).toEqual(etatDe(avant));
    expect(h.projet).toEqual(avant);
    expect(h.aAnnuler).toBeNull();
  });

  it('un kit va à la batterie, un instrument aux autres pistes', () => {
    const p = projetNeuf('x');
    const kit: FichierSon = { ...choeur, futs: Array.from({ length: 8 }, (_, i) => ({ 'fut.modele': i })) };
    expect(() => chargerSon(p, 4, 'x', choeur)).toThrow(ErreurOperation);
    expect(() => chargerSon(p, 1, 'x', kit)).toThrow(ErreurOperation);
    const q = charger(p, 4, { ...kit, son: { ...kit.son, reglages: {}, fils: kit.son.fils.map(() => null) } });
    expect(valeurDe(q, { tranche: 4, rang: 5, id: 'fut.modele' })).toBe(5);
    // Le clavier et l'horloge MIDI du projet retrouvent leurs fûts.
    expect(q.pistes[4]?.futs.map((f) => f.reglages['fut.note'])).toEqual(
      p.pistes[4]?.futs.map((f) => f.reglages['fut.note']),
    );
  });

  it('le son d’une piste se garde, et se recharge pareil', () => {
    const p = charger(projetNeuf('x'), 3, choeur);
    const { son, futs, effets, tranche, ...fiche } = choeur;
    expect(sonDeLaPiste(p, 3, fiche)).toEqual({ ...fiche, son, futs, effets, tranche });
    const kit = sonDeLaPiste(projetNeuf('x'), 4, { ...fiche, famille: 'kits' });
    expect(kit.futs?.every((f) => f['fut.note'] === undefined)).toBe(true);
    // Ni coupé, ni écouté seul : c'est le jeu du morceau, un kit gardé ne l'emporte pas.
    const jeu = (['fut_jeu.muet', 'fut_jeu.solo'] as const).reduce(
      (q, id) => appliquer(q, { op: 'regler', adresse: { tranche: 4, rang: 0, id }, valeur: 1 }).projet,
      projetNeuf('x'),
    );
    expect(valeurDe(jeu, { tranche: 4, rang: 0, id: 'fut_jeu.solo' })).toBe(1);
    expect(sonDeLaPiste(jeu, 4, { ...fiche, famille: 'kits' }).futs).toEqual(kit.futs);
  });
});

it('la carte : le percuté à gauche, le lent à droite, le sombre en bas, et personne l’un sur l’autre', () => {
  const places = placesSurLaCarte(index);
  const ou = (id: string): { x: number; y: number } => places.get(id) ?? { x: NaN, y: NaN };
  expect(places.size).toBe(index.length);
  for (const { x, y } of places.values()) expect(x >= 0 && x <= 1 && y >= 0 && y <= 1).toBe(true);
  expect(ou('percussions/clave').x).toBeLessThan(ou('claviers/harpe').x);
  expect(ou('claviers/harpe').x).toBeLessThan(ou('solos/orgue').x);
  expect(ou('solos/orgue').x).toBeLessThan(ou('nappes/aube').x);
  expect(ou('basses/sub').y).toBeLessThan(ou('solos/orgue').y);
  expect(ou('solos/orgue').y).toBeLessThan(ou('percussions/charley').y);
  expect(new Set([...places.values()].map((p) => `${p.x} ${p.y}`)).size).toBe(index.length);
  // Elle ne dépend pas de l'ordre de la liste.
  expect(placesSurLaCarte([...index].reverse()).get('solos/orgue')).toEqual(ou('solos/orgue'));
});

it('« d’après » : le son d’usine le plus proche, tant qu’il l’est encore', () => {
  const p = importe();
  // Cet import-là est d'avant « proches » : rien à dire.
  expect([0, 1, 2, 3].map((t) => sonProche(p, t))).toEqual([null, null, null, null]);
  const avec = (proche: unknown): Projet =>
    ({ ...p, pistes: p.pistes.with(1, { ...p.pistes[1], ds: { proche } } as never) }) as Projet;
  expect(sonProche(avec({ nom: 'Reese', ecart: 12.87 }), 1)).toEqual({ nom: 'Reese', leMeme: false });
  expect(sonProche(avec({ nom: 'Flûte', ecart: 0.85 }), 1)).toEqual({ nom: 'Flûte', leMeme: true });
  expect(sonProche(avec({ nom: 'Reese', ecart: 15.1 }), 1)).toBeNull();
  expect(sonProche(avec({ nom: 'Reese' }), 1)).toBeNull();
  expect(reglage('piste.cote').defaut).toBe(1);
});
