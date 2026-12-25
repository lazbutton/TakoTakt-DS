// Les gestes de l'écran Pas, sans écran : ce que chacun change au projet, ce qui part au moteur, et une seule
// annulation par geste, qui rend le projet d'avant exactement.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { nouveauGeste } from '../../src/interface/composants/gestes';
import { Edition } from '../../src/interface/ecrans/pas/edition.svelte';
import { estActif, estOccupe, valeurDuPas } from '../../src/interface/ecrans/pas/partition';
import { cibleDe, groupes, proposees, type Cible } from '../../src/interface/ecrans/pas/verrous';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { importerProjet, type Projet } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const demo = importerProjet(DEMO, DEMO_SDS);
const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3];

interface Monte {
  a: Atelier;
  e: Edition;
  pont: FauxPont;
  messages(): MessageDeLInterface[];
}
async function monter(piste: number): Promise<Monte> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  await a.ouvrirImporte(demo);
  a.piste = piste;
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  messages();
  return { a, e: new Edition(a), pont, messages };
}

/** Les pas qui jouent, et leur note. */
const notes = (e: Edition): [number, number][] =>
  e.motif.flatMap((p, i) => (estActif(p) ? [[i, valeurDuPas(p, 'pas.note')] as [number, number]] : []));
const cible = (a: Atelier, texte: string): Cible => {
  const c = cibleDe(a.projet, a.piste, texte);
  if (c === null) throw new Error(texte);
  return c;
};

/** Fait un geste ; vérifie qu'une seule annulation rend le projet d'avant, et que rétablir le refait. */
function unGeste(a: Atelier, faire: () => void): { avant: Projet; apres: Projet } {
  const avant = a.projet;
  faire();
  const apres = a.projet;
  expect(apres).not.toBe(avant);
  a.annuler();
  expect(a.projet).toEqual(avant);
  a.refaire();
  expect(a.projet).toEqual(apres);
  return { avant, apres };
}

describe('poser et effacer', () => {
  it('une note posée part au moteur et se choisit', async () => {
    const { a, e, messages } = await monter(MELODIE);
    expect(notes(e)).toEqual([
      [0, 94],
      [16, 94],
      [32, 93],
      [48, 90],
    ]);
    unGeste(a, () => e.poser(5, 70));
    expect(notes(e)).toContainEqual([5, 70]);
    expect(e.vue.choisis).toEqual([5]);
    const envoyes = messages();
    expect(envoyes).toContainEqual({
      type: 'reglages',
      tranche: MELODIE,
      valeurs: [
        { rang: 5, id: reglage('pas.actif').code, valeur: 1 },
        { rang: 5, id: reglage('pas.note').code, valeur: 70 },
      ],
    });
  });
  it('sur un pas qui joue déjà, elle prend sa place ; à un autre tour du motif, c’est le même pas', async () => {
    const { a, e } = await monter(MELODIE);
    unGeste(a, () => e.poser(16, 80));
    unGeste(a, () => e.poser(64 + 32, 81));
    expect(notes(e).map(([, n]) => n)).toEqual([94, 80, 81, 90]);
  });
  it('la basse prend le degré le plus proche ; l’arpège s’allume seulement', async () => {
    const { a, e } = await monter(BASSE);
    unGeste(a, () => e.poser(1, 53));
    expect(valeurDuPas(e.motif[1] ?? e.pas, 'pas.degre')).toBe(2);
    a.piste = ARPEGE;
    e.choisir(3);
    unGeste(a, () => e.effacer());
    expect(e.actif).toBe(false);
    unGeste(a, () => e.poser(3, 20));
    expect(e.actif).toBe(true);
    expect(e.motif[3]?.reglages['pas.note']).toBeUndefined();
  });
  it('effacer plusieurs notes : leur note et leurs verrous, d’une annulation', async () => {
    const { a, e } = await monter(MELODIE);
    e.verrouillerA(cible(a, 'filtre1.coupure'), 900);
    e.toutChoisir();
    expect(e.vue.choisis).toEqual([0, 16, 32, 48]);
    unGeste(a, () => e.effacer());
    expect(e.motif.some(estOccupe)).toBe(false);
    expect(e.vue.choisis).toHaveLength(1);
  });
  it('éteindre garde les réglages du pas', async () => {
    const { a, e } = await monter(MELODIE);
    unGeste(a, () => e.basculer());
    expect(e.actif).toBe(false);
    e.basculer();
    expect(notes(e)[0]).toEqual([0, 94]);
  });
});

describe('déplacer et étirer', () => {
  it('un glissé se compte depuis son départ : passer sur une note ne l’efface pas', async () => {
    const { a, e } = await monter(MELODIE);
    const g = nouveauGeste();
    const depuis = { choisis: [0], ici: 0 };
    unGeste(a, () => {
      for (const dk of [4, 16, 20]) e.mener(depuis, dk, -2, g);
    });
    expect(notes(e)).toEqual([
      [16, 94],
      [20, 92],
      [32, 93],
      [48, 90],
    ]);
    expect(e.vue.choisis).toEqual([20]);
    expect(e.vue.ici).toBe(20);
  });
  it('un glissé revenu à son départ n’a rien fait', async () => {
    const { a, e } = await monter(MELODIE);
    const [avant, projet] = [a.aAnnuler, a.projet];
    const g = nouveauGeste();
    e.mener({ choisis: [0], ici: 0 }, 3, 1, g);
    e.mener({ choisis: [0], ici: 0 }, 0, 0, g);
    expect(a.aAnnuler).toBe(avant);
    expect(a.projet.pistes[MELODIE]).toEqual(projet.pistes[MELODIE]);
  });
  it('plusieurs notes gardent leurs écarts, et le motif tourne', async () => {
    const { a, e } = await monter(MELODIE);
    unGeste(a, () => e.mener({ choisis: [32, 48], ici: 32 }, 20, 1, nouveauGeste()));
    expect(notes(e)).toEqual([
      [0, 94],
      [4, 91],
      [16, 94],
      [52, 94],
    ]);
  });
  it('avec Option, elles se recopient', async () => {
    const { a, e } = await monter(MELODIE);
    unGeste(a, () => e.mener({ choisis: [0], ici: 0 }, 2, 0, nouveauGeste(), true));
    expect(notes(e).slice(0, 2)).toEqual([
      [0, 94],
      [2, 94],
    ]);
  });
  it('la basse monte de degré en degré, et le garde quand elle change d’accord', async () => {
    const { a, e } = await monter(BASSE);
    const degre = (i: number): number => valeurDuPas(e.motif[i] ?? e.pas, 'pas.degre');
    e.choisir(2);
    expect(degre(2)).toBe(0);
    unGeste(a, () => e.pousser(0, 7));
    expect(degre(2)).toBe(2);
    unGeste(a, () => e.pousser(-1, 0));
    expect(degre(1)).toBe(2);
  });
  it('l’arpège se déplace dans le temps, pas en hauteur', async () => {
    const { a, e } = await monter(ACCORDS);
    const avant = a.projet;
    e.pousser(0, 3);
    expect(a.projet).toBe(avant);
    unGeste(a, () => e.pousser(1, 0));
    expect(estActif(e.motif[1] ?? e.pas)).toBe(true);
  });
  it('une touche tenue est un seul geste, et ne sort pas du début', async () => {
    const { a, e } = await monter(MELODIE);
    e.choisir(16);
    const g = nouveauGeste();
    unGeste(a, () => {
      for (let i = 0; i < 18; i++) e.pousser(-1, 0, g);
    });
    expect(e.vue.ici).toBe(0);
  });
  it('étirer : autant de pas pour chacun, un au moins', async () => {
    const { a, e } = await monter(MELODIE);
    e.regler('pas.duree', 5);
    e.choisirCeux([0, 16]);
    const g = nouveauGeste();
    unGeste(a, () => {
      e.etirer(9, g);
      e.etirer(3, g);
    });
    expect([0, 16].map((i) => valeurDuPas(e.motif[i] ?? e.pas, 'pas.duree'))).toEqual([8, 4]);
    e.etirer(-60);
    expect([0, 16].map((i) => valeurDuPas(e.motif[i] ?? e.pas, 'pas.duree'))).toEqual([1, 1]);
  });
});

describe('copier et coller', () => {
  it('colle à sa place les notes et leurs écarts ; la fin du motif coupe', async () => {
    const { a, e } = await monter(MELODIE);
    e.choisirCeux([0, 16]);
    expect(e.copier()).toBe(true);
    e.choisir(4);
    unGeste(a, () => e.coller());
    expect(notes(e).map(([i]) => i)).toEqual([0, 4, 16, 20, 32, 48]);
    expect(e.vue.choisis).toEqual([4, 20]);
    e.choisir(50);
    unGeste(a, () => e.coller());
    expect(notes(e).map(([i]) => i)).toContain(50);
    expect(e.vue.choisis).toEqual([50]);
  });
  it('couper, puis coller ailleurs : deux annulations', async () => {
    const { a, e } = await monter(MELODIE);
    const avant = a.projet;
    e.choisir(0);
    e.couper();
    e.choisir(8);
    e.coller();
    expect(notes(e).map(([i]) => i)).toEqual([8, 16, 32, 48]);
    a.annuler();
    a.annuler();
    expect(a.projet).toEqual(avant);
  });
  it('vers une autre piste, sans les verrous d’un effet qu’elle n’a pas', async () => {
    const { a, e } = await monter(MELODIE);
    a.faire({ op: 'poser_effet', tranche: MELODIE, emplacement: 2, effet: { sorte: 'saturation', reglages: {} } });
    e.verrouillerA(cible(a, 'saturation.gain@2'), 6);
    e.verrouillerA(cible(a, 'filtre1.coupure'), 900);
    e.copier();
    a.piste = ARPEGE;
    e.choisir(1);
    e.coller();
    expect(e.motif[1]?.verrous).toEqual({ 'filtre1.coupure': 900 });
  });
  it('rien de copié : coller ne fait rien ; un pas vide ne se copie pas', async () => {
    const { a, e } = await monter(MELODIE);
    const avant = a.projet;
    e.choisir(3);
    expect(e.copier()).toBe(false);
    expect(e.peutColler).toBe(false);
    e.coller();
    expect(a.projet).toBe(avant);
  });
  it('dupliquer : juste après ; tout choisi, le motif double, d’une annulation', async () => {
    const { a, e } = await monter(BASSE);
    e.choisirCeux([0, 1]);
    unGeste(a, () => e.dupliquer());
    expect(e.vue.choisis).toEqual([2]);
    a.annuler();
    e.toutChoisir();
    unGeste(a, () => e.dupliquer());
    expect(e.partition.longueur).toBe(32);
    expect(e.motif.slice(16, 32)).toEqual(e.motif.slice(0, 16));
    expect(Math.min(...e.vue.choisis)).toBe(16);
  });
});

describe('régler les pas choisis', () => {
  it('les autres bougent d’autant depuis le début du geste ; un choix se prend tel quel', async () => {
    const { a, e } = await monter(MELODIE);
    e.regler('pas.velocite', 60);
    e.choisirCeux([0, 16]);
    const v = (id: 'pas.velocite' | 'pas.glisse'): number[] => [0, 16].map((i) => valeurDuPas(e.motif[i] ?? e.pas, id));
    expect(e.vue.ici).toBe(0);
    const g = nouveauGeste();
    unGeste(a, () => {
      e.regler('pas.velocite', 110, g); // l'autre touche le plafond
      e.regler('pas.velocite', 70, g); // et retrouve son écart
    });
    expect(v('pas.velocite')).toEqual([70, 110]);
    unGeste(a, () => e.regler('pas.glisse', 1));
    expect(v('pas.glisse')).toEqual([1, 1]);
  });
});

describe('les verrous', () => {
  it('se posent, bougent d’autant et se libèrent ; chacun part au moteur', async () => {
    const { a, e, messages } = await monter(ARPEGE);
    const c = cible(a, 'tranche.envoi_echo');
    e.choisirCeux([2, 3]);
    expect(e.valeurDe(c).verrouille).toBe(false);
    unGeste(a, () => e.verrouillerA(c, 62));
    expect(e.valeurDe(c)).toEqual({ valeur: 62, verrouille: true });
    a.annuler();
    messages();
    e.verrouillerA(c, 62);
    expect(messages()).toMatchObject([
      { type: 'verrou', tranche: ARPEGE, pas: 2, cible_rang: 0, cible_id: c.r.code, valeur: 62, pose: 1 },
      { type: 'verrou', pas: 3, valeur: 62, pose: 1 },
    ]);
    unGeste(a, () => e.liberer([c.texte]));
    expect(e.valeurDe(c).verrouille).toBe(false);
  });
  it('« Verrouiller » prend la valeur du moment, garde ceux qui y sont, et la voie tenue la montre', async () => {
    const { a, e } = await monter(ARPEGE);
    const reso = cible(a, 'filtre1.reso');
    a.regler({ tranche: ARPEGE, rang: 0, id: 'filtre1.reso' }, 30);
    e.choisir(4);
    e.verrouillerA(reso, 80);
    e.choisirCeux([4, 5]);
    unGeste(a, () => e.verrouiller(reso));
    expect([4, 5].map((i) => e.motif[i]?.verrous['filtre1.reso'])).toEqual([80, 30]);
    expect(e.vue.voies).toEqual(['filtre1.reso', 'tranche.envoi_echo']);
    // Celle que montrait déjà l'autre voie : elles échangent.
    e.montrerVoie(0, 'tranche.envoi_echo');
    expect(e.vue.voies).toEqual(['tranche.envoi_echo', 'filtre1.reso']);
  });
  it('un trait dans une voie passe sur des pas, d’un seul geste', async () => {
    const { a, e } = await monter(ARPEGE);
    const g = nouveauGeste();
    unGeste(a, () => {
      e.peindre(1, [0, 1], 0.5, g);
      e.peindre(1, [2], 1, g);
      e.peindre(1, [1], null, g);
    });
    expect([0, 1, 2].map((i) => e.motif[i]?.verrous['filtre1.coupure'])).toEqual([
      expect.closeTo(632.46, 1),
      undefined,
      20000,
    ]);
    const h = nouveauGeste();
    unGeste(a, () => e.peindre(0, [0, 1], 0.5, h));
    expect([0, 1].map((i) => valeurDuPas(e.motif[i] ?? e.pas, 'pas.velocite'))).toEqual([64, 64]);
  });
  it('ce qui se verrouille : le son, la tranche, les macros par leur nom, les effets posés', async () => {
    const { a } = await monter(ARPEGE);
    a.faire({ op: 'poser_effet', tranche: ARPEGE, emplacement: 1, effet: { sorte: 'saturation', reglages: {} } });
    a.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: ARPEGE, rang: 0 }, nom: 'Souffle' });
    const g = groupes(a.projet, ARPEGE);
    expect(g.map((x) => x.nom)).toEqual(
      expect.arrayContaining(['Osc 1', 'Filter 2', 'Channel', 'Macro', '2. Saturation']),
    );
    expect(g.find((x) => x.nom === 'Macro')?.cibles[0]).toMatchObject({ nom: 'Souffle', long: 'Souffle' });
    expect(cibleDe(a.projet, ARPEGE, 'saturation.gain@2')).toBeNull();
    expect(proposees(a.projet, ARPEGE).map((c) => c.texte)).toContain('filtre1.coupure');
  });
});

describe('la fenêtre', () => {
  it('suit la lecture tant qu’on la laisse avec elle', async () => {
    const { e } = await monter(ARPEGE);
    e.elargir(-1, 0);
    expect(e.vue.mesures).toBe(2);
    e.suivreLaLecture(0);
    e.suivreLaLecture(200);
    expect(e.vue.debut).toBe(192);
    e.tourner(-1);
    e.suivreLaLecture(220);
    e.suivreLaLecture(0);
    e.suivreLaLecture(200);
    expect(e.vue.debut).toBe(192); // elle l'a retrouvée au tour suivant
    e.tourner(9);
    expect(e.vue.debut).toBe(192); // pas plus loin que la période
  });
  it('un pas choisi au clavier hors de la fenêtre l’y amène', async () => {
    const { e } = await monter(ARPEGE);
    e.elargir(-2, 0);
    e.choisir(15);
    e.voisin(1, false);
    expect(e.vue.debut).toBe(96);
    e.voisin(1, true);
    expect(e.vue.choisis).toEqual([16, 17]);
  });
  it('une période qui raccourcit ramène la fenêtre et le choix', async () => {
    const { a, e } = await monter(ARPEGE);
    const longueur = { tranche: ARPEGE, rang: 0, id: 'motif.longueur' } as const;
    a.regler(longueur, 12);
    e.tourner(2);
    e.choisir(130);
    expect([e.periode, e.vue.debut]).toEqual([3 * 384, 768]);
    e.revenir();
    expect([e.vue.debut, e.vue.ici]).toEqual([768, 130]);
    a.regler(longueur, 16);
    e.revenir();
    expect([e.vue.debut, e.vue.choisis]).toEqual([0, [2]]);
  });
  it('la lecture se ramène dans la période', async () => {
    const { e, pont } = await monter(ARPEGE);
    const place = {
      mesure: 6,
      temps: 0,
      pas: 1,
      accord: 1,
      scene: 0,
      scene_suivante: 255,
      mesure_scene: 2,
      tempo: 124,
    };
    pont.dire([{ type: 'position', lecture: 1, pas_morceau: 97.5, ...place }]);
    expect(e.tete).toBe(33.5 * 6);
    expect(e.joue).toBe(33);
    pont.dire([{ type: 'position', lecture: 0, pas_morceau: 0, ...place }]);
    expect(e.tete).toBeNull();
  });
});
