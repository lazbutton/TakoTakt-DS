// Ce que l'écran Batterie écrit dans le projet, et ce qu'il dessine, sans page : choisir un modèle, passer un
// son de la DS en couches, poser une frappe, chacun en une annulation ; la colonne où passe la lecture ; les
// dessins de tous les modèles du moteur.
import { describe, expect, it } from 'vitest';

import { FUTS, MODULES, NOMS_MODELES, reglage, type IdReglage } from '../../src/gen/registre';
import {
  axe,
  dessinBruit,
  dessinClaque,
  dessinCorps,
  dessinCouleur,
  formeDuSon,
  saturer,
  type DessinId,
} from '../../src/interface/ecrans/batterie/dessins';
import {
  allumerCouleur,
  colonneJouee,
  couleurAllumee,
  couleurMuette,
  donnerLaCouleur,
  frappeAllumee,
  joue,
  kitDe,
  modeleDe,
  passerEnCouches,
  poserFrappe,
  reglagesDuModele,
  revenirTelQuel,
  telQuel,
  valeurMontree,
} from '../../src/interface/ecrans/batterie/fut';
import {
  BATTERIE,
  entreeDuModele,
  Historique,
  importerProjet,
  PAS_VIDE,
  type Projet,
  type Reglages,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const demo = importerProjet(DEMO, DEMO_SDS);
const fut = (p: Projet, f: number): Reglages => kitDe(p, BATTERIE).futs[f]?.reglages ?? {};

describe('les réglages d’un modèle', () => {
  it('le son change, le jeu reste : muet, note, groupe, pano et envois', () => {
    const avant: Reglages = {
      'fut_jeu.muet': 1,
      'fut.note': 36,
      'fut.groupe': 2,
      'fut.couches': 1,
      'fut.ds_accord': 50,
      'fut_corps.rapport': 3,
      'fut_couleur.saturation': 80,
      'fut_couleur.pano': -20,
      'fut_couleur.echo': 30,
      'fut_couleur.reverbe': 10,
    };
    const apres = reglagesDuModele(0, 4, avant);
    expect(apres).toEqual({
      'fut_jeu.muet': 1,
      'fut.note': 36,
      'fut.groupe': 2,
      'fut_couleur.pano': -20,
      'fut_couleur.echo': 30,
      'fut_couleur.reverbe': 10,
      ...entreeDuModele(0, 4),
    });
    expect(modeleDe(apres)).toBe(4);
    expect(telQuel(apres)).toBe(false);
  });

  it('un modèle de la DS revient tel quel', () => {
    for (const [f] of FUTS.entries()) expect(telQuel(reglagesDuModele(f, 0, { 'fut.couches': 1 }))).toBe(true);
  });

  it('un son de la DS tel quel montre les couches qu’on lui poserait, et les pose en les tournant', () => {
    const h = new Historique(demo);
    const r = fut(h.projet, 0);
    expect(telQuel(r)).toBe(true);
    // Les couches se montrent d'après le modèle ; la couleur est la leur, et ne sonne pas sur le son tel quel.
    const modele = entreeDuModele(0, modeleDe(r));
    for (const [id, v] of Object.entries(modele))
      if (/^fut_(corps|claque|bruit)\./.test(id)) expect(valeurMontree(0, r, id as IdReglage)).toBeCloseTo(v, 6);

    h.faire(passerEnCouches(BATTERIE, 0, r));
    const apres = fut(h.projet, 0);
    expect(telQuel(apres)).toBe(false);
    // Ses couches à lui restent : l'import écrit celles du kit du projet (le volume du kick de la démo n'est
    // pas celui d'un kit neuf). Ce qu'il n'a pas : celles du modèle.
    for (const [id, v] of Object.entries(modele)) {
      const sien = r[id];
      if (id.startsWith('fut_'))
        expect(valeurMontree(0, apres, id as IdReglage)).toBeCloseTo(typeof sien === 'number' ? sien : v, 6);
    }
    // Une seule annulation rend le projet d'avant.
    h.annuler();
    expect(h.projet.pistes[BATTERIE]).toEqual(demo.pistes[BATTERIE]);
  });

  it('revenir tel quel garde les couches, pour y retourner', () => {
    const h = new Historique(demo);
    h.faire(passerEnCouches(BATTERIE, 0, fut(h.projet, 0)));
    h.faire({ op: 'regler', adresse: { tranche: BATTERIE, rang: 0, id: 'fut_corps.accord' }, valeur: 80 });
    h.faire(revenirTelQuel(BATTERIE, 0));
    expect(telQuel(fut(h.projet, 0))).toBe(true);
    h.faire(passerEnCouches(BATTERIE, 0, fut(h.projet, 0)));
    expect(fut(h.projet, 0)['fut_corps.accord']).toBe(80);
  });
});

describe('la couleur d’un son de la DS tel quel', () => {
  const CELLULES = ['saturation', 'ecrase', 'graves', 'aigus', 'volume', 'pano', 'echo', 'reverbe'] as const;
  const muettes = (r: Reglages): string[] => CELLULES.filter((c) => couleurMuette(r, `fut_couleur.${c}`) !== null);
  const TIMBRE = ['saturation', 'ecrase', 'graves', 'aigus'];
  const faire = (r: Reglages, o: ReturnType<typeof donnerLaCouleur>): Reglages => {
    const h = new Historique(demo);
    const piste = kitDe(h.projet, BATTERIE);
    h.faire({ op: 'poser_son', tranche: BATTERIE, son: piste.son, futs: piste.futs.map(() => r) });
    if (o !== null) h.faire(o);
    return fut(h.projet, 0);
  };
  const dur = reglagesDuModele(0, 3, {}); // Kick Dur : ses couches ont une saturation et un volume

  it('n’en prend que le pano et les envois', () => {
    expect(muettes(dur)).toEqual([...TIMBRE, 'volume']);
    expect(couleurAllumee(dur)).toBe(false);
    expect(couleurMuette(dur, 'fut_corps.accord')).toBeNull();
    // En couches, ou un modèle de l'Atelier : tout s'entend.
    expect(muettes({ ...dur, 'fut.couches': 1 })).toEqual([]);
    expect(muettes(reglagesDuModele(0, 4, {}))).toEqual([]);
    expect(muettes(reglagesDuModele(0, 4, { 'fut_couleur.actif': 0 }))).toEqual([]);
  });

  it('un kit mis à niveau (S34) : seul le volume vaut, et le voyant est éteint', () => {
    const nivele = { ...dur, 'fut.ds_couleur': 1, 'fut_couleur.actif': 0 };
    expect(muettes(nivele)).toEqual(TIMBRE);
    expect(couleurAllumee(nivele)).toBe(false);
    expect(couleurMuette(nivele, 'fut_couleur.graves')).toBe('eteinte');
    expect(donnerLaCouleur(BATTERIE, 0, nivele, 'fut_couleur.volume')).toBeNull();
    const allumee = faire(nivele, allumerCouleur(BATTERIE, 0, nivele, true));
    expect(couleurAllumee(allumee)).toBe(true);
    expect(muettes(allumee)).toEqual([]);
  });

  it('l’allumer la lui donne, l’éteindre rend le son de la console', () => {
    const allumee = faire(dur, allumerCouleur(BATTERIE, 0, dur, true));
    expect(couleurAllumee(allumee)).toBe(true);
    expect(telQuel(allumee)).toBe(true);
    expect(faire(allumee, allumerCouleur(BATTERIE, 0, allumee, false))).toEqual(dur);
    // Un son en couches, lui, s'éteint par son propre voyant.
    const couches = { ...dur, 'fut.couches': 1 };
    expect(couleurAllumee(faire(couches, allumerCouleur(BATTERIE, 0, couches, false)))).toBe(false);
  });

  it('tourner une cellule muette la fait entendre ; le volume n’amène pas la saturation des couches', () => {
    expect(muettes(faire(dur, donnerLaCouleur(BATTERIE, 0, dur, 'fut_couleur.graves')))).toEqual([]);
    expect(muettes(faire(dur, donnerLaCouleur(BATTERIE, 0, dur, 'fut_couleur.volume')))).toEqual(TIMBRE);
    const rond = reglagesDuModele(0, 0, {}); // pas de saturation dans ses couches : rien à éteindre
    expect(couleurAllumee(faire(rond, donnerLaCouleur(BATTERIE, 0, rond, 'fut_couleur.volume')))).toBe(true);
    expect(donnerLaCouleur(BATTERIE, 0, dur, 'fut_couleur.pano')).toBeNull();
  });

  it('la vélocité n’y pousse jamais dans la saturation', () => {
    expect(couleurMuette({ ...dur, 'fut.ds_couleur': 1 }, 'fut_couleur.velocite')).toBe('velocite');
    expect(couleurMuette({ ...dur, 'fut.couches': 1 }, 'fut_couleur.velocite')).toBeNull();
  });

  it('un autre modèle repart sans', () => {
    expect(reglagesDuModele(0, 1, { ...dur, 'fut.ds_couleur': 1 })['fut.ds_couleur']).toBeUndefined();
  });
});

describe('les frappes', () => {
  it('poser ou ôter un pas garde sa vélocité et sa chance', () => {
    const p = { reglages: { 'frappe.velocite': 40, 'frappe.chance': 75 }, verrous: {} };
    expect(joue(p)).toBe(false);
    const allumee = frappeAllumee(p, true);
    expect(joue(allumee)).toBe(true);
    expect(allumee.reglages).toMatchObject(p.reglages);
    expect(frappeAllumee(allumee, false)).toEqual(p);
  });

  it('le pas 5 de la Caisse est à sa place, en une annulation', () => {
    const h = new Historique(demo);
    const vide = kitDe(h.projet, BATTERIE).futs[1]?.frappes[5] ?? PAS_VIDE;
    expect(joue(vide)).toBe(false);
    h.faire(poserFrappe(BATTERIE, 1, 5, frappeAllumee(vide, true)));
    expect(joue(kitDe(h.projet, BATTERIE).futs[1]?.frappes[5])).toBe(true);
    h.annuler();
    expect(h.projet.pistes[BATTERIE]).toEqual(demo.pistes[BATTERIE]);
  });

  it('la lecture passe sur la colonne du motif', () => {
    const DOUBLE_CROCHE = 3;
    expect(colonneJouee(33.4, DOUBLE_CROCHE, 64)).toBe(33);
    expect(colonneJouee(70, DOUBLE_CROCHE, 64)).toBe(6);
    expect(colonneJouee(20, DOUBLE_CROCHE, 16)).toBe(20); // 64 colonnes : quatre tours du motif
    expect(colonneJouee(20, DOUBLE_CROCHE, 12)).toBe(8);
    expect(colonneJouee(8, 2 - 1, 64)).toBe(4); // en croches
    expect(colonneJouee(-1, DOUBLE_CROCHE, 64)).toBe(0);
  });
});

describe('les modules', () => {
  it('chaque module montre huit réglages, sans son voyant ni son choix', () => {
    for (const nom of ['fut_corps', 'fut_claque', 'fut_bruit', 'fut_couleur']) {
      const m = MODULES.find((x) => x.module === nom);
      expect(m?.facade).toHaveLength(8);
      for (const c of m?.facade ?? []) {
        expect(m?.reglages).toContain(c);
        expect(['actif', 'onde', 'sorte', 'genre']).not.toContain(c);
        const r = reglage(`${nom}.${c}` as IdReglage);
        expect(r.code & 0xff).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('les dessins', () => {
  const fini = (chemin: string): void => expect(chemin).not.toMatch(/NaN|Infinity|undefined/);

  it('tous les modèles de tous les fûts se dessinent', () => {
    let vus = 0;
    for (const [f, [nom]] of FUTS.entries())
      for (const [m] of (NOMS_MODELES[nom] ?? []).entries()) {
        const r = reglagesDuModele(f, m, {});
        const v = (id: DessinId): number => valeurMontree(f, r, id);
        const forme = formeDuSon(v, 1200, 152);
        fini(forme.corps + forme.aireCorps + forme.claque + forme.hauteur);
        for (const b of [...forme.bruit, ...dessinBruit(v, 292, 118)]) fini(`${b.x} ${b.y} ${b.h}`);
        const c = dessinCorps(v, 292, 70);
        fini(c.enveloppe + c.aire + c.hauteur);
        fini(dessinClaque(v, 292, 118));
        fini(dessinCouleur(v, 292, 118).courbe);
        expect(forme.duree).toBeGreaterThan(0);
        vus++;
      }
    // Quatre de l'Atelier par fût, et ceux de la DS : 61 au kick et au tom, 51 à la caisse, au clap et à la percussion, 55 aux charleys.
    expect(vus).toBe(2 * 65 + 3 * 55 + 3 * 59);
  }, 60_000);

  it('l’axe du temps contient tout le son', () => {
    const r = reglagesDuModele(0, 0, {});
    const v = (id: DessinId): number => (id === 'fut_corps.declin' ? 285 : valeurMontree(0, r, id));
    expect(axe(v).duree).toBe(300);
    expect(axe(v).pas).toBe(50);
  });

  it('la saturation garde la crête, et ne touche à rien à zéro', () => {
    for (let genre = 0; genre < 4; genre++) {
      expect(saturer(genre, 0, 0.3)).toBe(0.3);
      expect(saturer(genre, 60, 1) - saturer(genre, 60, -1)).toBeCloseTo(2, 6);
    }
  });
});
