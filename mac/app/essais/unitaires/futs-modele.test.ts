// Les fûts dans le modèle (S304) : le niveau, la carte, le mélange, prendre, varier, épingler, et les trois petites lois.
// Chaque opération s'annule d'un coup, au même octet.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUTS, NOMS_MODELES, reglage, REGLAGES, versNorme } from '../../src/gen/registre';
import {
  appliquer,
  BATTERIE,
  coller,
  colleDuKit,
  ecrireProjet,
  entreeDuModele,
  etouffePar,
  etoufferPar,
  futsDAilleurs,
  laBasse,
  lireFichierSon,
  lireProjet,
  niveauDuFut,
  placeDuFut,
  pousseeDeLaBasse,
  pousserLaBasse,
  prendreUnFut,
  prendreUnKit,
  projetNeuf,
  reglerLeNiveau,
  sonALaPlace,
  sonDuFut,
  SONS_DES_FUTS,
  sonsDuFut,
  sonVoisin,
  valeurParmi,
  varierUnFut,
  type FichierSon,
  type Operation,
  type Projet,
  type Reglages,
} from '../../src/modele';
import { index } from '../../src/modele/essais/sons';
import { CLE_DES_FUTS, garderUnFut, lireMesFuts, oublierUnFut } from '../../src/interface/ecrans/batterie/miens';

/** Tous ceux d'usine, dans l'ordre de l'index. */
const KITS = index.flatMap((s) => (s.famille === 'kits' ? [s.id.replace('kits/', '')] : []));
const kit = (id: string): FichierSon =>
  lireFichierSon(readFileSync(new URL(`../../../sons/kits/${id}.json`, import.meta.url), 'utf8'));
const v = (r: Reglages, id: string): number => valeurParmi(r, reglage(id as 'fut.note'));
const futDe = (p: Projet, f: number) => p.pistes[BATTERIE]?.futs[f] ?? { reglages: {}, frappes: [] };

/** Applique, et vérifie que l'annulation rend le même fichier. */
function faire(p: Projet, o: Operation | null): Projet {
  if (o === null) throw new Error('rien à faire');
  const { projet, inverse } = appliquer(p, o);
  expect(ecrireProjet(appliquer(projet, inverse).projet)).toBe(ecrireProjet(p));
  expect(ecrireProjet(lireProjet(ecrireProjet(projet)))).toBe(ecrireProjet(projet));
  return projet;
}
const regler = (p: Projet, rang: number, id: string, valeur: number): Projet =>
  appliquer(p, { op: 'regler', adresse: { tranche: BATTERIE, rang, id: id as 'fut.note' }, valeur }).projet;
const beton = (): Projet => faire(projetNeuf(''), prendreUnKit(projetNeuf(''), BATTERIE, 'kits/beton', kit('beton')));

/** Combien de modèles a ce fût : huit, et ceux que la DS a gagnés. */
const modelesDe = (f: number): number => NOMS_MODELES[FUTS[f]?.[0] ?? '']?.length ?? 0;

describe('les 640 sons', () => {
  it('sont ceux des kits et des modèles', () => {
    expect(SONS_DES_FUTS).toHaveLength(640);
    const lus = KITS.map(kit);
    for (const s of SONS_DES_FUTS) {
      const pareils =
        s.sorte === 'kit'
          ? lus.find((k) => k.nom === s.de)?.futs?.[s.fut]
          : Array.from({ length: modelesDe(s.fut) }, (_, m) => entreeDuModele(s.fut, m)).find(
              (e) => (e['fut.modele'] ?? 0) === (s.reglages['fut.modele'] ?? 0),
            );
      for (const id of new Set([...Object.keys(s.reglages), ...Object.keys(pareils ?? {})]))
        if (id !== 'fut.groupe') expect([s.nom, id, v(s.reglages, id)]).toEqual([s.nom, id, v(pareils ?? {}, id)]);
    }
    for (let f = 0; f < FUTS.length; f++) expect(sonsDuFut(f)).toHaveLength(KITS.length + modelesDe(f));
  });
});

describe('la carte', () => {
  it('rend un son sur sa place, et son voisin ailleurs', () => {
    for (const s of SONS_DES_FUTS) expect(sonALaPlace(s.fut, s.x, s.y)?.son).toBe(s);
    const p = beton();
    const vus = new Set<string>();
    let q = p;
    const tous = sonsDuFut(0).length;
    for (let i = 0; i < tous; i++) {
      const s = sonVoisin(q, BATTERIE, 0, 1);
      vus.add(`${s.de}/${s.nom}`);
      q = appliquer(q, prendreUnFut(q, BATTERIE, 0, s)).projet;
    }
    expect(vus.size).toBe(tous);
    expect(sonDuFut(q, BATTERIE, 0)).toEqual(sonDuFut(p, BATTERIE, 0));
  });

  it('ne fait sauter aucun réglage continu d’un bout à l’autre', { timeout: 60_000 }, () => {
    const continus = REGLAGES.filter((r) => r.portee === 'fut' && r.genre === 'continu');
    // Près de quatre-vingts sons par fût : la carte est serrée, les pentes sont raides. Un vrai saut, lui, ne rétrécit pas avec le pas.
    const N = 12_000;
    for (let f = 0; f < 8; f++) {
      let pire = { saut: 0, ou: '' };
      let avant: Reglages | null = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const la = sonALaPlace(f, 0.05 + 0.9 * t, 0.5 + 0.4 * Math.sin(7 * t))?.son.reglages ?? {};
        for (const r of continus) {
          if (avant === null) break;
          // Un réglage d'une couche éteinte ne s'entend pas ; un niveau s'entend en puissance (il va au carré).
          const couche = `${r.module}.niveau`;
          const poids = (x: Reglages): number =>
            /^fut_(corps|claque|bruit)$/.test(r.module) ? (v(x, couche) / 100) ** 4 * v(x, `${r.module}.actif`) : 1;
          const [a, b] = [v(avant, r.id), v(la, r.id)];
          const saut =
            r.court === 'niveau'
              ? Math.abs(poids(avant) - poids(la))
              : Math.abs(versNorme(r, a) - versNorme(r, b)) * Math.min(poids(avant), poids(la));
          if (saut > pire.saut) pire = { saut, ou: `${FUTS[f]?.[0]} ${r.id} ${t}` };
        }
        avant = la;
      }
      expect(pire.saut, pire.ou).toBeLessThan(0.03);
    }
  });
});

describe('prendre un fût', () => {
  it('ne change que son son : ce qui est au morceau reste, ses molettes reviennent au repos', () => {
    let p = beton();
    const dit = { 'fut_jeu.muet': 1, 'fut_jeu.longueur': 12, 'fut.note': 41, 'fut.groupe': 2, 'fut_couleur.pano': -30, 'fut_couleur.reverbe': 22 }; // prettier-ignore
    for (const [id, x] of Object.entries({ ...dit, 'fut_huit.accord': 5 })) p = regler(p, 5, id, x);
    const laser = sonsDuFut(5).find((s) => s.nom === 'Laser' && s.de === 'Néon');
    if (laser === undefined) throw new Error('le Laser de Néon n’est plus là');
    const q = faire(p, prendreUnFut(p, BATTERIE, 5, laser));
    expect(Object.fromEntries(Object.keys(dit).map((id) => [id, v(futDe(q, 5).reglages, id)]))).toEqual(dit);
    expect(v(futDe(q, 5).reglages, 'fut_huit.accord')).toBe(0);
    expect(v(futDe(q, 5).reglages, 'fut_corps.accord')).toBe(v(laser.reglages, 'fut_corps.accord'));
    for (const f of [0, 1, 2, 3, 4, 6, 7]) expect(futDe(q, f)).toBe(futDe(p, f));
    expect(sonDuFut(q, BATTERIE, 5)).toMatchObject({ nom: 'Laser', sorte: 'kit', de: 'Néon' });
    expect(futsDAilleurs(q, BATTERIE)).toEqual([5]);
    const garde = appliquer(p, prendreUnFut(p, BATTERIE, 5, laser, { garderLesHuit: true })).projet;
    expect(v(futDe(garde, 5).reglages, 'fut_huit.accord')).toBe(5);
    // Relu, il porte le même nom.
    expect(sonDuFut(lireProjet(ecrireProjet(q)), BATTERIE, 5)).toEqual(sonDuFut(q, BATTERIE, 5));
  });

  it('retrouve le nom d’un fût qui n’en dit rien, et n’en écrit pas', () => {
    const p = beton();
    expect(ecrireProjet(p)).not.toContain('"sorte": "kit"');
    expect(sonDuFut(p, BATTERIE, 0)).toMatchObject({ nom: 'Sheet', sorte: 'kit', de: 'Béton' });
    expect(futsDAilleurs(p, BATTERIE)).toEqual([]);
    expect(sonDuFut(projetNeuf(''), BATTERIE, 0)).toMatchObject({ nom: 'Round', sorte: 'modele', de: '' });
    expect(sonDuFut(regler(p, 0, 'fut_couleur.volume', 40), BATTERIE, 0)).toMatchObject({ nom: 'Sheet', de: 'Béton' });
    const tourne = regler(p, 0, 'fut_corps.declin', 555);
    expect(sonDuFut(tourne, BATTERIE, 0)).toEqual({ nom: 'Sheet', sorte: 'modele', de: '' });
    expect(placeDuFut(tourne, BATTERIE, 0).x).toBeGreaterThan(0);
  });

  it('laisse un nom abîmé au fichier, sans le lire', () => {
    const texte = ecrireProjet(projetNeuf('')).replace('"futs": [\n', '"futs": [\n');
    const o = JSON.parse(texte) as { pistes: { futs: Record<string, unknown>[] }[] };
    const premier = o.pistes[4]?.futs[0];
    if (premier === undefined) throw new Error('pas de fût');
    premier.son = { nom: 3 };
    const p = lireProjet(JSON.stringify(o));
    expect(futDe(p, 0)).not.toHaveProperty('son');
    expect(ecrireProjet(p)).toContain('"son": {"nom": 3}');
  });
});

describe('prendre un kit', () => {
  it('garde les fûts épinglés, molettes comprises, et la colle', () => {
    let p = regler(beton(), 0, 'fut_huit.declin', 2);
    p = faire(p, coller(p, BATTERIE, 40));
    p = faire(p, prendreUnFut(p, BATTERIE, 4, sonsDuFut(4)[3] ?? SONS_DES_FUTS[0]!)); // eslint-disable-line @typescript-eslint/no-non-null-assertion
    let q = p;
    for (const id of KITS) {
      q = faire(q, prendreUnKit(q, BATTERIE, `kits/${id}`, kit(id), [0, 4]));
      expect(futDe(q, 0).reglages).toEqual(futDe(p, 0).reglages);
      expect(futDe(q, 4).reglages).toEqual(futDe(p, 4).reglages);
      expect(colleDuKit(q, BATTERIE)).toBe(40);
      expect(sonDuFut(q, BATTERIE, 1)).toMatchObject({ sorte: 'kit', de: kit(id).nom });
      expect(sonDuFut(q, BATTERIE, 0)).toMatchObject({ nom: 'Sheet', de: 'Béton' });
    }
    expect(futsDAilleurs(q, BATTERIE)).toEqual([0, 4]);
  });
});

describe('varier un fût', () => {
  it('part du son, semé, et laisse sa hauteur, son niveau et ses molettes', () => {
    for (const f of [0, 1, 4]) {
      const r: Reglages = { ...sonsDuFut(f)[0]?.reglages, 'fut_huit.accord': 3 };
      const [a, b] = [varierUnFut(f, r, 1), varierUnFut(f, r, 2)];
      expect(varierUnFut(f, r, 1)).toEqual(a);
      expect(a).not.toEqual(b);
      for (const id of ['fut_corps.accord', 'fut_corps.chute', 'fut_couleur.volume', 'fut_huit.accord'])
        expect(v(a, id)).toBe(v({ ...entreeDuModele(f, v(r, 'fut.modele')), ...r }, id));
    }
  });
});

describe('mes fûts', () => {
  it('se gardent, se relisent sur la carte, et laissent ce qui ne se lit pas', () => {
    const memoire = new Map([[CLE_DES_FUTS, '[{"id": "plus tard"}]']]);
    const r = {
      getItem: (c: string) => memoire.get(c) ?? null,
      setItem: (c: string, x: string) => void memoire.set(c, x),
    };
    const son = sonALaPlace(0, 0.33, 0.61)?.son;
    if (son === undefined) throw new Error('rien sur la carte');
    const [a, b] = [garderUnFut(r, son), garderUnFut(r, son)];
    expect([a.nom, b.nom]).toEqual([son.nom, `${son.nom} 2`]);
    expect(lireMesFuts(r)).toEqual([a, b]);
    expect(sonALaPlace(0, 0.33, 0.61, [a])?.son.reglages).toEqual(son.reglages);
    oublierUnFut(r, a.id);
    expect(lireMesFuts(r)).toEqual([b]);
    expect(memoire.get(CLE_DES_FUTS)).toContain('plus tard');
  });
});

describe('le niveau, étouffer, pousser, coller', () => {
  it('compte en dB, 0 au plus', () => {
    expect(niveauDuFut({ 'fut.modele': 5, 'fut_couleur.volume': 50 })).toBeCloseTo(-12.04, 2);
    expect(niveauDuFut({ 'fut.modele': 0, 'fut.ds_volume': 127, 'fut_couleur.volume': 10 })).toBe(0);
    const p = beton();
    for (const db of [-3, -20, 5, -60]) {
      const r = futDe(faire(p, reglerLeNiveau(BATTERIE, 1, futDe(p, 1).reglages, db)), 1).reglages;
      const n = niveauDuFut(r);
      if (db > -48) expect(n).toBeCloseTo(Math.min(db, 0), 3);
      else expect(n).toBe(-Infinity);
    }
  });

  it('étouffe un fût par un autre', () => {
    const p = beton();
    expect(etouffePar(p, BATTERIE, 3)).toBe(2);
    const q = faire(p, etoufferPar(p, BATTERIE, 3, 0));
    expect([etouffePar(q, BATTERIE, 3), etouffePar(q, BATTERIE, 0), etouffePar(q, BATTERIE, 2)]).toEqual([0, 3, null]);
    expect(etouffePar(faire(q, etoufferPar(q, BATTERIE, 3, null)), BATTERIE, 3)).toBeNull();
    expect(etoufferPar(p, BATTERIE, 3, 2)).toBeNull();
  });

  it('pousse la basse et colle le kit sans toucher aux effets de l’utilisateur', () => {
    let p = beton();
    const basse = laBasse(p) ?? -1;
    const sien = { sorte: 'pompe', reglages: { 'pompe.quantite': 80 } };
    p = faire(p, { op: 'poser_effet', tranche: basse, emplacement: 0, effet: sien });
    const avant = ecrireProjet(p);
    let q = faire(p, pousserLaBasse(p, BATTERIE, 60));
    expect([pousseeDeLaBasse(q, BATTERIE), q.pistes[basse]?.effets[0], q.pistes[basse]?.effets[1]?.sorte]).toEqual([60, sien, 'pompe']); // prettier-ignore
    q = faire(q, pousserLaBasse(q, BATTERIE, 30));
    expect(pousseeDeLaBasse(q, BATTERIE)).toBe(30);
    // Un second kit a sa pompe à lui.
    const deux = faire(q, pousserLaBasse(q, 8, 45));
    expect([pousseeDeLaBasse(deux, BATTERIE), pousseeDeLaBasse(deux, 8)]).toEqual([30, 45]);
    q = faire(q, coller(q, BATTERIE, 25));
    expect(colleDuKit(q, BATTERIE)).toBe(25);
    q = faire(q, coller(q, BATTERIE, 0));
    q = faire(q, pousserLaBasse(q, BATTERIE, 0));
    expect(ecrireProjet(q)).toBe(avant);
    expect(pousserLaBasse(q, BATTERIE, 0)).toBeNull();
  });
});
