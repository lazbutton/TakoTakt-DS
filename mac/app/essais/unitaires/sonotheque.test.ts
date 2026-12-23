// La sonothèque sans fenêtre : ce que montrent la liste et la carte, « Mes sons », le fader au chargement, l'écoute
// qui ne s'écrit pas, et les sons poussés à l'import. Les sons sont les vrais de mac/sons/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import {
  compter,
  entreeDe,
  entreesDe,
  filtrer,
  ORIGINES,
  places,
  voisinDansLaListe,
  type Filtre,
  type Sorte,
} from '../../src/interface/ecrans/sonotheque/catalogue';
import { sous, versLeCote, voisins } from '../../src/interface/ecrans/sonotheque/carte';
import { estModifie, operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { ATTENTE, parts, valeurDeMacro } from '../../src/interface/ecrans/sonotheque/melangeurs';
import {
  ajouter,
  identifiantDe,
  lireMiens,
  nomLibre,
  retirer,
  type Rangement,
} from '../../src/interface/ecrans/sonotheque/miens';
import { aPousser, pousser } from '../../src/interface/ecrans/importer/pousses';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import {
  appliquer,
  filsDeLaMacro,
  importerProjet,
  lireFichierSon,
  lireIndex,
  projetNeuf,
  valeurDe,
  type FichierSon,
  type SonIndexe,
} from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

const SONS = join(import.meta.dirname, '../../../sons');
const INDEX = lireIndex(readFileSync(join(SONS, 'index.json'), 'utf8'));
const lire = (id: string): FichierSon => lireFichierSon(readFileSync(join(SONS, `${id}.json`), 'utf8'));
const demo = importerProjet({ ...DEMO, prereglages: ['Flûte', 'Reese', 'Chœur', 'Caisse'] }, DEMO_SDS);
const fader = (tranche: number) => ({ tranche, rang: 0, id: 'tranche.volume' }) as const;

/** Un stockage en mémoire, qu'on peut remplir. */
function memoire(plein = false): Rangement & { contenu: Map<string, string> } {
  const contenu = new Map<string, string>();
  return {
    contenu,
    getItem: (c) => contenu.get(c) ?? null,
    setItem: (c, v) => {
      if (plein) throw new Error('QuotaExceededError');
      contenu.set(c, v);
    },
  };
}

const sorte = (s: Partial<Sorte> & Pick<Sorte, 'id' | 'nom' | 'famille'>): Sorte => ({
  caracteres: [],
  description: '',
  ds: '',
  pousseDe: '',
  forme: [],
  mesures: null,
  ...s,
});
const TOUT: Filtre = { famille: null, origines: ORIGINES, caracteres: [], recherche: '', kits: false };

describe('ce que montre la liste', () => {
  const entrees = entreesDe(INDEX, []);

  it('la version poussée est une version de sa ligne, pas un son de plus', () => {
    const pousses = INDEX.filter((s) => s.pousseDe !== '');
    expect(pousses.length).toBeGreaterThan(0);
    expect(entrees).toHaveLength(INDEX.length - pousses.length);
    const choeur = entreeDe(entrees, 'nappes/choeur_pousse');
    expect(choeur?.son.id).toBe('nappes/choeur');
    expect(choeur?.pousse?.id).toBe('nappes/choeur_pousse');
  });

  it('un poussé dont le son manque se montre quand même', () => {
    const seul = INDEX.filter((s) => s.id === 'nappes/choeur_pousse');
    expect(entreesDe(seul, []).map((e) => e.son.id)).toEqual(['nappes/choeur_pousse']);
  });

  it('la recherche ignore majuscules, accents et « œ », et veut chaque mot', () => {
    const noms = (recherche: string) => filtrer(entrees, { ...TOUT, recherche }).map((e) => e.son.nom);
    expect(noms('CHOEUR')).toContain('Chœur');
    expect(noms('flute')).toContain('Flûte');
    expect(noms('nappes chœur')).toContain('Chœur');
    expect(noms('choeur basses')).toEqual([]);
  });

  it('famille, origines et caractères se cumulent ; la batterie ne prend que les kits', () => {
    const nappes = filtrer(entrees, { ...TOUT, famille: 'nappes' });
    expect(nappes.every((e) => e.son.famille === 'nappes')).toBe(true);
    expect(filtrer(entrees, { ...TOUT, origines: ['atelier'] }).every((e) => e.son.ds === '')).toBe(true);
    const [premier] = nappes;
    const deux = (premier?.son.caracteres ?? []).slice(0, 2) as Filtre['caracteres'];
    const avec = filtrer(entrees, { ...TOUT, caracteres: deux });
    expect(avec.every((e) => deux.every((c) => e.son.caracteres.includes(c)))).toBe(true);
    expect(filtrer(entrees, { ...TOUT, kits: true }).every((e) => e.son.famille === 'kits')).toBe(true);
  });

  it('les familles comptent selon les origines allumées, les origines tout ce qu’il y a', () => {
    const miens = [sorte({ id: 'miens/a', nom: 'A', famille: 'nappes' })];
    const l = entreesDe(INDEX, miens);
    const tout = compter(l, ORIGINES, false);
    const sansMiens = compter(l, ['ds', 'atelier'], false);
    expect(sansMiens.familles['nappes']).toBe((tout.familles['nappes'] ?? 0) - 1);
    expect(sansMiens.origines).toEqual(tout.origines);
    expect(tout.origines.miens).toBe(1);
  });

  it('précédent et suivant tournent dans la liste', () => {
    const l = filtrer(entrees, { ...TOUT, famille: 'nappes' });
    const [a, b] = l;
    expect(voisinDansLaListe(l, a?.son.id ?? null, 1)).toBe(b);
    expect(voisinDansLaListe(l, a?.son.id ?? null, -1)).toBe(l.at(-1));
    expect(voisinDansLaListe(l, 'pas/la', 1)).toBe(a);
    expect(voisinDansLaListe([], null, 1)).toBeNull();
  });
});

describe('la carte', () => {
  const carte = places(entreesDe(INDEX, []));

  it('les voisins sont rangés du plus proche au plus lointain, dans le rayon', () => {
    const tous = voisins(carte, 'nappes/choeur', 50);
    const pres = voisins(carte, 'nappes/choeur', 10);
    expect(pres.length).toBeLessThan(tous.length);
    expect(tous.slice(0, pres.length)).toEqual(pres);
    expect(tous).not.toContain('nappes/choeur');
  });

  it('un clic prend le point le plus proche à portée, les flèches celui de ce côté', () => {
    const points = new Map([
      ['a', { x: 100, y: 100 }],
      ['b', { x: 140, y: 104 }],
      ['c', { x: 100, y: 40 }],
    ]);
    expect(sous(points, 104, 100)).toBe('a');
    expect(sous(points, 300, 300)).toBeNull();
    expect(versLeCote(points, 'a', 1, 0)).toBe('b');
    expect(versLeCote(points, 'a', 0, -1)).toBe('c');
    expect(versLeCote(points, 'a', -1, 0)).toBeNull();
  });
});

describe('« Mes sons »', () => {
  const choeur = lire('nappes/choeur');

  it('se rangent au format d’un son, se relisent et s’effacent', () => {
    const r = memoire();
    const mien = ajouter(r, { ...choeur, nom: 'Chœur 2' });
    expect(mien.id).toBe('miens/choeur_2');
    const [relu] = lireMiens(r);
    expect(relu?.son.nom).toBe('Chœur 2');
    expect(relu?.son.son).toEqual(choeur.son);
    retirer(r, mien.id);
    expect(lireMiens(r)).toEqual([]);
  });

  it('ce qui ne se relit pas reste rangé', () => {
    const r = memoire();
    r.setItem('mes-sons', JSON.stringify([{ id: 'miens/futur', fichier: '{"format":99}' }]));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    ajouter(r, choeur);
    expect(lireMiens(r)).toHaveLength(1);
    expect(r.contenu.get('mes-sons')).toContain('miens/futur');
  });

  it('un stockage plein ne change rien', () => {
    expect(() => ajouter(memoire(true), choeur)).toThrow();
  });

  it('chaque son a un nom et un identifiant libres', () => {
    expect(nomLibre('Chœur', ['chœur'])).toBe('Chœur 2');
    expect(nomLibre('Chœur 2', ['Chœur', 'Chœur 2'])).toBe('Chœur 3');
    expect(nomLibre('Pluie', [])).toBe('Pluie');
    expect(identifiantDe('Été & Cie', new Set(['miens/ete_cie']))).toBe('miens/ete_cie_2');
  });
});

describe('charger un son', () => {
  const choeur = lire('nappes/choeur');

  it('sur une piste importée de la DS, le fader revient à 0 dB ; une variation le garde', () => {
    expect(valeurDe(demo, fader(2))).toBeLessThan(0);
    const a = operationCharger(demo, 2, 'nappes/choeur', choeur);
    expect(a.faderRemis).toBe(true);
    const apres = appliquer(demo, a.operation).projet;
    expect(valeurDe(apres, fader(2))).toBe(0);
    expect(valeurDe(apres, { tranche: 2, rang: 0, id: 'piste.cote' })).toBe(1);
    expect(apres.pistes[2]?.son.origine).toBe('nappes/choeur');
    const garde = operationCharger(demo, 2, 'nappes/choeur', choeur, true);
    expect(garde.faderRemis).toBe(false);
    expect(valeurDe(appliquer(demo, garde.operation).projet, fader(2))).toBe(valeurDe(demo, fader(2)));
  });

  it('un son qu’on a réglé soi-même garde son fader au suivant', () => {
    const charge = appliquer(demo, operationCharger(demo, 2, 'nappes/choeur', choeur).operation).projet;
    const regle = appliquer(charge, { op: 'regler', adresse: fader(2), valeur: -6 }).projet;
    const a = operationCharger(regle, 2, 'nappes/brume', lire('nappes/brume'));
    expect(a.faderRemis).toBe(false);
    expect(valeurDe(appliquer(regle, a.operation).projet, fader(2))).toBe(-6);
  });

  it('un projet neuf n’a rien à remettre', () => {
    expect(operationCharger(projetNeuf('x'), 0, 'nappes/choeur', choeur).faderRemis).toBe(false);
  });

  it('« modifié » : le son s’écarte de son origine, pas le côté', () => {
    const p = appliquer(demo, operationCharger(demo, 2, 'nappes/choeur', choeur).operation).projet;
    expect(estModifie(p, 2, 'nappes/choeur', choeur)).toBe(false);
    const cote = appliquer(p, { op: 'regler', adresse: { tranche: 2, rang: 0, id: 'piste.cote' }, valeur: 0 }).projet;
    expect(estModifie(cote, 2, 'nappes/choeur', choeur)).toBe(false);
    const regle = appliquer(p, {
      op: 'regler',
      adresse: { tranche: 2, rang: 0, id: 'macro.valeur' },
      valeur: 40,
    }).projet;
    expect(estModifie(regle, 2, 'nappes/choeur', choeur)).toBe(true);
  });
});

describe('varier et croiser, en attendant S31', () => {
  const choeur = lire('nappes/choeur');

  it('huit variations semées : la même graine les redonne, un écart nul rend le son', () => {
    const a = ATTENTE.varier(choeur, 3, 0.4, 'rien');
    expect(a).toHaveLength(8);
    expect(ATTENTE.varier(choeur, 3, 0.4, 'rien')).toEqual(a);
    expect(ATTENTE.varier(choeur, 4, 0.4, 'rien')).not.toEqual(a);
    expect(ATTENTE.varier(choeur, 3, 0, 'rien')[0]?.son.macros.map(valeurDeMacro)).toEqual(
      choeur.son.macros.map(valeurDeMacro),
    );
    for (const s of a) for (const m of s.son.macros) expect(valeurDeMacro(m)).toBeGreaterThanOrEqual(0);
  });

  it('« Garde » ne touche pas la macro qui mène cette partie', () => {
    const rang = choeur.son.macros.findIndex((_, i) =>
      filsDeLaMacro(choeur.son, i).some((f) => f.cible.startsWith('filtre')),
    );
    expect(rang).toBeGreaterThanOrEqual(0);
    const la = (l: readonly FichierSon[]) => l.map((s) => valeurDeMacro(s.son.macros[rang]));
    expect(
      la(ATTENTE.varier(choeur, 3, 0.4, 'filtres')).every((v) => v === valeurDeMacro(choeur.son.macros[rang])),
    ).toBe(true);
    expect(new Set(la(ATTENTE.varier(choeur, 3, 0.4, 'rien'))).size).toBeGreaterThan(1);
  });

  it('aux coins, le point rend leur son ; au milieu, les quatre pèsent', () => {
    const coins = [choeur, lire('basses/reese'), lire('solos/flute'), lire('percussions/caisse')] as const;
    expect(ATTENTE.croiser(coins, 0, 0)).toBe(coins[0]);
    expect(ATTENTE.croiser(coins, 1, 0)).toBe(coins[1]);
    expect(ATTENTE.croiser(coins, 0, 1)).toBe(coins[2]);
    expect(ATTENTE.croiser(coins, 1, 1)).toBe(coins[3]);
    expect(parts(0.5, 0.5)).toEqual([0.25, 0.25, 0.25, 0.25]);
  });
});

describe('les sons arrivent poussés', () => {
  it('chaque piste venue d’un son de la DS reçoit sa version poussée ; la batterie reste', async () => {
    const prevu = aPousser(demo, INDEX);
    expect(prevu).toEqual([
      { tranche: 0, id: 'solos/flute_pousse' },
      { tranche: 1, id: 'basses/reese_pousse' },
      { tranche: 2, id: 'nappes/choeur_pousse' },
      { tranche: 3, id: 'percussions/caisse_pousse' },
    ]);
    const q = await pousser(demo, INDEX, (id) => Promise.resolve(lire(id)));
    for (const { tranche, id } of prevu) {
      expect(q.pistes[tranche]?.son.origine).toBe(id);
      expect(valeurDe(q, { tranche, rang: 0, id: 'piste.cote' })).toBe(1);
      expect(valeurDe(q, fader(tranche))).toBe(0);
    }
    expect(valeurDe(q, { tranche: 4, rang: 0, id: 'piste.cote' })).toBe(0);
  });

  it('un son qui ne se lit pas laisse sa piste telle quelle', async () => {
    const q = await pousser(demo, INDEX, (id) => Promise.resolve(id.startsWith('solos/') ? null : lire(id)));
    expect(q.pistes[0]).toBe(demo.pistes[0]);
    expect(q.pistes[2]?.son.origine).toBe('nappes/choeur_pousse');
  });

  it('un son sans version poussée reste tel quel', () => {
    const sansPousse: SonIndexe[] = INDEX.filter((s) => s.pousseDe === '');
    expect(aPousser(demo, sansPousse)).toEqual([]);
  });
});

describe('écouter sans charger', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function monter() {
    const h = new FausseHorloge();
    const pont = new FauxPont();
    const m = new Magasin(h);
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    const messages = (): MessageDeLInterface[] => {
      h.avancer(50);
      return pont.lots.splice(0).flatMap((l) => l.lot);
    };
    await a.ouvrirImporte(demo);
    messages();
    return { a, messages };
  }
  const choeur = operationCharger(demo, 2, 'nappes/choeur', lire('nappes/choeur')).operation;

  it('le moteur reçoit le son, ni le projet ni son historique ; finir lui rend le sien', async () => {
    const { a, messages } = await monter();
    // Un import est « modifié » tant qu'il n'est pas enregistré : l'écoute n'y ajoute rien.
    const avant = a.projet;
    const modifie = a.modifie;
    a.essayer(choeur);
    const essai = messages();
    expect(essai.length).toBeGreaterThan(0);
    expect(a.projet).toBe(avant);
    expect(a.modifie).toBe(modifie);
    expect(a.aAnnuler).toBeNull();
    a.finirEssai();
    expect(a.essai).toBeNull();
    const retour = messages();
    // Le fader, remis à 0 dB pour l'écoute, revient à sa valeur (les réglages d'une tranche partent ensemble).
    const volume = reglage('tranche.volume').code;
    const rendus = retour.flatMap((m) => (m.type === 'reglages' && m.tranche === 2 ? m.valeurs : []));
    expect(rendus).toContainEqual(expect.objectContaining({ id: volume, valeur: valeurDe(avant, fader(2)) }));
    expect(messages()).toEqual([]);
  });

  it('écouter un autre son part de celui qu’on écoutait ; régler défait l’écoute d’abord', async () => {
    const { a, messages } = await monter();
    a.essayer(choeur);
    messages();
    a.essayer(choeur);
    expect(messages()).toEqual([]);
    a.basculer(1, 'tranche.muet');
    expect(a.essai).toBeNull();
    expect(messages().at(-1)).toMatchObject({ type: 'reglage', tranche: 1, id: reglage('tranche.muet').code });
  });

  it('changer de piste, annuler et changer de page rendent le son', async () => {
    const { a } = await monter();
    for (const geste of [() => a.choisirPiste(1), () => a.annuler(), () => a.aller('mixage')]) {
      a.essayer(choeur);
      expect(a.essai).not.toBeNull();
      geste();
      expect(a.essai).toBeNull();
    }
  });
});
