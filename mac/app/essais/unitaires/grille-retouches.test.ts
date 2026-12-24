// Les retouches du socle (S85), sans écran : la boucle dit la même chose que la grille, ses traits, sa loupe ; le degré
// du lydien ; une note écoutée ne se garde pas ; une piste coupée se dit ; « abandonner » se retient tant que le départ
// est là. Avec de vrais événements et le vrai moteur : essais/app/grille-retouches.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgNoteJouee } from '../../src/gen/protocole';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { MESURE } from '../../src/interface/ecrans/pas/partition';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Prises } from '../../src/interface/etat/prises.svelte';
import { loupeDuRouleau, miniatureDe, TOUR, traitsDe } from '../../src/interface/ecrans/morceau/boucle';
import { degreDe, echelon, gammeDe } from '../../src/interface/ecrans/morceau/gamme';
import { Lecture } from '../../src/interface/ecrans/morceau/lecture.svelte';
import { Silences } from '../../src/interface/ecrans/morceau/silences';
import { GrilleDePiste, HUIT } from '../../src/interface/modes/zones/grille/lois/grille';
import { Des } from '../../src/interface/modes/zones/grille/lois/idees';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { appliquer, auMorceau, ecrireProjet, projetNeuf, type Projet } from '../../src/modele';
import { FausseHorloge } from './horloge';
import { morceau } from './morceau';

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4] as const;
const DEMO = morceau();
const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: tranche === 255 ? auMorceau(id, rang) : { tranche, rang, id }, valeur }).projet;

describe('la boucle dit ce que dit la grille', () => {
  /** Chaque note que la grille montre sur les quatre mesures : « place.rangée.durée.force », la rangée comptée du bas. */
  function deLaGrille(p: Projet, tranche: number): string[] {
    const g = new GrilleDePiste(p, tranche);
    const pasDe = (g.partition.d * 16) / MESURE;
    return [0, 1, 2, 3].flatMap((m) => {
      const { cellules, rangees } = g.mesure(m);
      return cellules.flatMap((c) => {
        if (c.quoi !== 'note' || c.k * pasDe >= TOUR) return [];
        const duree = Math.min(g.duree(g.pasA(c.k, c.r)) * pasDe, TOUR - c.k * pasDe);
        return [`${(c.k * pasDe).toFixed(3)} r${rangees.length - 1 - c.r} d${duree.toFixed(3)} f${c.force}`];
      });
    });
  }
  const deLaBoucle = (p: Projet, tranche: number): string[] =>
    miniatureDe(p, tranche).notes.map((n) => `${n.pas.toFixed(3)} r${n.rangee} d${n.duree.toFixed(3)} f${n.force}`);

  it('le morceau des maquettes : les accords, la basse, l’arpège, la batterie, note pour note', () => {
    for (const t of [ACCORDS, BASSE, ARPEGE, BATTERIE])
      expect(deLaBoucle(DEMO, t).sort(), `piste ${t}`).toEqual(deLaGrille(DEMO, t).sort());
  });

  it('l’arpège n’avance que sur les pas qui jouent, et repart à chaque accord', () => {
    const marches = miniatureDe(DEMO, ARPEGE).notes.filter((n) => n.pas < 12);
    // Le pas 8 se tait : le 9 prend la marche qu'il aurait eue.
    expect(marches.map((n) => [n.pas, n.rangee])).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11].map((pas, i) => [pas, i % 8]),
    );
    // Bm7, à la mesure 3 : de nouveau la première. D n'a que trois notes : six marches.
    expect(miniatureDe(DEMO, ARPEGE).notes.find((n) => n.pas === 32)?.rangee).toBe(0);
    const surD = miniatureDe(DEMO, ARPEGE).notes.filter((n) => n.pas >= 48);
    expect(surD.map((n) => n.rangee)).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1]);
  });

  it('des motifs et des accords tirés au hasard : tout sens, toute vitesse, toute longueur', () => {
    const des = new Des(85);
    const sens = reglage('motif.sens').choix.length;
    let comparees = 0;
    for (let tour = 0; tour < 200; tour++) {
      const t = des.entier(5);
      let p = regler(DEMO, t, 'motif.longueur', 1 + des.entier(64));
      p = regler(p, t, 'motif.division', des.entier(5));
      for (let a = 0; a < 3; a++) {
        p = regler(p, 255, 'accord.qualite', des.entier(21), a);
        p = regler(p, 255, 'accord.fondamentale', des.entier(12), a);
        p = regler(p, 255, 'accord.renversement', des.entier(3), a);
        p = regler(p, 255, 'accord.voicing', des.entier(4), a);
        p = regler(p, 255, 'accord.duree', 1 + des.entier(8), a);
      }
      p = regler(p, 255, 'morceau.nb_accords', 1 + des.entier(3));
      if (t < BATTERIE) {
        p = regler(p, t, 'motif.sens', des.entier(sens));
        p = regler(p, t, 'motif.suit', des.entier(4) === 0 ? 0 : 1);
        p = regler(p, t, 'motif.octaves', 1 + des.entier(3));
        p = regler(p, t, 'motif.transposition', des.entier(13) - 6);
        const pas = Array.from({ length: 64 }, () => ({
          reglages: {
            'pas.actif': des.entier(2),
            'pas.note': 30 + des.entier(60),
            'pas.duree': 1 + des.entier(6),
            'pas.degre': des.entier(6),
            'pas.velocite': 30 + des.entier(80),
          },
          verrous: {},
        }));
        p = appliquer(p, { op: 'poser_pas', tranche: t, rang: 0, pas }).projet;
      }
      const g = new GrilleDePiste(p, t);
      const ou = `tour ${tour}, ${g.genre}, sens ${g.partition.sens}`;
      const mini = miniatureDe(p, t);
      for (const n of mini.notes) expect(n.rangee >= 0 && n.rangee < mini.rangees, ou).toBe(true);
      comparees += mini.notes.length;
      if (g.genre === 'melodie') {
        // La grille n'en montre que huit rangées ; la boucle, toutes : la même échelle, depuis la note la plus grave.
        const gamme = gammeDe(p);
        const dites = mini.notes.map((n) => {
          const k = Math.round(n.pas / ((g.partition.d * 16) / MESURE));
          return echelon(gamme, g.partition.notes(k).notes[0] ?? 0) - n.rangee;
        });
        expect(new Set(dites).size, ou).toBeLessThanOrEqual(1);
        expect(g.bas).toBeGreaterThanOrEqual((dites[0] ?? g.bas) - HUIT);
      } else if (g.genre === 'arpege' && g.partition.sens === 3) {
        // Au hasard, la grille allume tout ce qui peut sonner ; la boucle en montre une.
        const place = (x: string): string => x.slice(0, x.indexOf(' d'));
        const possibles = new Set(deLaGrille(p, t).map(place));
        for (const n of deLaBoucle(p, t)) expect(possibles.has(place(n)), `${ou} : ${n}`).toBe(true);
      } else {
        expect(deLaBoucle(p, t).sort(), ou).toEqual(deLaGrille(p, t).sort());
      }
    }
    expect(comparees).toBeGreaterThan(5000);
  });

  it('en triolets, rien ne déborde : la dernière frappe finit avec la boucle', () => {
    const p = regler(regler(DEMO, BATTERIE, 'motif.division', 2), BATTERIE, 'motif.longueur', 16);
    const { notes } = miniatureDe(p, BATTERIE);
    for (const n of notes) expect([n.pas < TOUR, n.duree > 1]).toEqual([true, true]);
  });

  it('un autre accord refait l’arpège et les accords ; la batterie, elle, reste la même', () => {
    const autre = regler(DEMO, 255, 'accord.qualite', 16, 0);
    expect(miniatureDe(autre, ACCORDS)).not.toEqual(miniatureDe(DEMO, ACCORDS));
    expect(miniatureDe(autre, ARPEGE)).not.toEqual(miniatureDe(DEMO, ARPEGE));
    expect(miniatureDe(autre, BATTERIE)).toBe(miniatureDe(DEMO, BATTERIE));
    expect(miniatureDe(DEMO, ACCORDS)).toEqual(miniatureDe(morceau(), ACCORDS));
  });
});

describe('les traits d’une miniature', () => {
  const pleine = (a: (i: number) => number): Projet =>
    appliquer(DEMO, {
      op: 'poser_pas',
      tranche: BATTERIE,
      rang: 0,
      pas: Array.from({ length: 512 }, (_, i) => ({
        reglages: { 'frappe.actif': 1, 'frappe.velocite': a(i) },
        verrous: {},
      })),
    }).projet;
  const forces = (i: number): number => [100, 72, 45][i % 3] ?? 100;

  it('trois au plus par mesure, un par force, quel que soit le nombre de notes', () => {
    const traits = traitsDe(miniatureDe(pleine(forces), BATTERIE), 18.75, 30);
    expect(traits.map((t) => t.opacite)).toEqual([0, 1, 2, 3].flatMap(() => [1, 0.78, 0.5]));
    expect(traits.map((t) => t.d.split('M').length - 1).reduce((a, b) => a + b)).toBe(512);
    expect(traitsDe({ notes: [], rangees: 8 }, 18.75, 30)).toEqual([]);
  });

  it('une note changée ne change que les traits de sa mesure', () => {
    const avant = traitsDe(miniatureDe(pleine(forces), BATTERIE), 18.75, 30);
    // Le pas 36 du kick (la troisième mesure), de fort à doux.
    const apres = traitsDe(
      miniatureDe(
        pleine((i) => (i === 36 ? 45 : forces(i))),
        BATTERIE,
      ),
      18.75,
      30,
    );
    expect(apres.filter((t, i) => t.d !== avant[i]?.d).map((t) => [Math.floor(t.cle / 3), t.opacite])).toEqual([
      [2, 1],
      [2, 0.5],
    ]);
  });

  it('une note : à sa place, coins ronds compris, jamais plus fine qu’un point', () => {
    const une = (duree: number, pas: number, hauteur: number): string =>
      traitsDe({ notes: [{ pas: 4, rangee: 0, duree, force: 1 }], rangees: 8 }, pas, hauteur)[0]?.d ?? '';
    expect(une(2, 18.75, 30)).toBe(
      'M77.7 24.5h32.1a1.2 1 0 0 1 1.2 1v0a1.2 1 0 0 1 -1.2 1h-32.1a1.2 1 0 0 1 -1.2 -1v0a1.2 1 0 0 1 1.2 -1z',
    );
    expect(une(0.5, 5, 18)).toMatch(/^M22 14h0a0\.5 0\.8 /);
  });
});

describe('la loupe', () => {
  it('une, deux ou quatre mesures : la fenêtre du rouleau, ramenée dans la boucle', () => {
    expect(loupeDuRouleau(0, 4)).toEqual({ debut: 0, mesures: 4 });
    expect(loupeDuRouleau(2 * MESURE, 2)).toEqual({ debut: 2, mesures: 2 });
    expect(loupeDuRouleau(3 * MESURE, 1)).toEqual({ debut: 3, mesures: 1 });
    // La progression et les motifs peuvent dépasser quatre mesures : la sixième est la deuxième de la boucle.
    expect(loupeDuRouleau(5 * MESURE, 1)).toEqual({ debut: 1, mesures: 1 });
    expect(loupeDuRouleau(4 * MESURE, 4)).toEqual({ debut: 0, mesures: 4 });
  });
});

describe('le triton', () => {
  const accord = (nom: string) => ({
    'accord.fondamentale': 6,
    'accord.qualite': reglage('accord.qualite').choix.indexOf(nom),
  });
  it('« #iv » sous un accord mineur ou diminué, le quatrième degré du lydien ; « bV » sous un accord majeur', () => {
    expect(['dim', 'm7b5', 'm'].map((q) => degreDe(0, accord(q)))).toEqual(['#iv', '#iv', '#iv']);
    expect(['maj', '7'].map((q) => degreDe(0, accord(q)))).toEqual(['bV', 'bV']);
  });
});

const jouee = (m: Partial<MsgNoteJouee>): MsgNoteJouee => ({
  type: 'note_jouee',
  tranche: ACCORDS,
  note: 60,
  velocite: 100,
  midi: 0,
  lecture: 1,
  pas_morceau: 4,
  ...m,
});

describe('écouter sans rien garder', () => {
  it('une note écartée ne s’ajoute pas aux prises, et sa fin n’en ferme aucune', () => {
    const p = new Prises();
    p.prendre(jouee({ midi: 1, note: 60 }));
    p.ecarter(ACCORDS, 60);
    p.ecarter(ACCORDS, 64);
    p.prendre(jouee({ note: 60, pas_morceau: 5 }));
    p.prendre(jouee({ note: 64, pas_morceau: 5 }));
    p.prendre(jouee({ note: 60, pas_morceau: 6, velocite: 0 }));
    p.prendre(jouee({ note: 64, pas_morceau: 6, velocite: 0 }));
    expect(p.nombres).toEqual([1, 0, 0, 0, 0]);
    // Celle du clavier, à la même hauteur, sonne toujours.
    expect(p.retirer(ACCORDS)).toMatchObject([{ note: 60, debut: 4, fin: null }]);
  });

  it('une seule fois par demande : la suivante, à la même hauteur, se garde ; sur une autre piste aussi', () => {
    const p = new Prises();
    p.ecarter(ACCORDS, 60);
    p.prendre(jouee({ tranche: BASSE }));
    p.prendre(jouee({}));
    p.prendre(jouee({ velocite: 0, pas_morceau: 5 }));
    p.prendre(jouee({ pas_morceau: 6 }));
    p.prendre(jouee({ velocite: 0, pas_morceau: 7 }));
    expect(p.nombres).toEqual([1, 1, 0, 0, 0]);
    expect(p.retirer(ACCORDS)).toMatchObject([{ debut: 6, fin: 7 }]);
  });

  it('écartée à l’arrêt aussi ; un moteur neuf oublie ce qui était en route', () => {
    const p = new Prises();
    p.ecarter(ACCORDS, 60);
    p.prendre(jouee({ lecture: 0 }));
    p.prendre(jouee({ pas_morceau: 5 }));
    expect(p.nombres[ACCORDS]).toBe(1);
    p.ecarter(ACCORDS, 62);
    p.recommencer();
    p.prendre(jouee({ note: 62 }));
    expect(p.nombres[ACCORDS]).toBe(1);
  });
});

describe('dans l’app', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  async function monter(): Promise<{ a: Atelier; pont: FauxPont; demandes: () => number }> {
    const pont = new FauxPont();
    let demandes = 0;
    pont.document.quoiFaire = () => {
      demandes++;
      return Promise.resolve(pont.reponse);
    };
    const m = new Magasin(new FausseHorloge());
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await a.ouvrirImporte(DEMO);
    a.basculer(BASSE, 'tranche.muet');
    expect(a.modifie).toBe(true);
    return { a, pont, demandes: () => demandes };
  }

  describe('« abandonner » se retient tant que le départ est là', () => {
    it('ce qu’on y choisit ne le redemande pas', async () => {
      const { a, pont, demandes } = await monter();
      pont.reponse = 'abandonner';
      expect(await a.laisserLaPlace()).toBe(true);
      // Un fichier qu'on renonce à ouvrir laisse au départ : toujours rien à redemander.
      await a.ouvrir();
      expect(a.projet.pistes).toHaveLength(5);
      pont.fichiers.ouvrir = () =>
        Promise.resolve({ ok: true, chemin: '/x', nom: 'autre', texte: ecrireProjet(projetNeuf('Autre')) });
      await a.ouvrir();
      expect([a.titre, demandes()]).toEqual(['autre', 1]);
    });

    it('revenu au projet, ou le projet changé : il redemande', async () => {
      const { a, pont, demandes } = await monter();
      pont.reponse = 'abandonner';
      await a.laisserLaPlace();
      a.reprendreLaPlace();
      pont.reponse = 'annuler';
      await a.nouveau();
      expect([a.titre, demandes()]).toEqual(['Démo', 2]);

      pont.reponse = 'abandonner';
      await a.laisserLaPlace();
      a.basculer(BASSE, 'tranche.muet');
      pont.reponse = 'annuler';
      await a.nouveau();
      expect([a.titre, demandes()]).toEqual(['Démo', 4]);
    });

    it('« annuler » et un abandon hors du départ ne retiennent rien', async () => {
      const { a, pont, demandes } = await monter();
      expect(await a.laisserLaPlace()).toBe(false);
      pont.reponse = 'abandonner';
      // ⌘O, « abandonner », puis la boîte refermée : le projet est toujours là, et n'est pas perdu pour autant.
      await a.ouvrir();
      pont.reponse = 'annuler';
      await a.nouveau();
      expect([a.titre, demandes()]).toEqual(['Démo', 3]);
    });
  });

  it('la lecture au pas près : la même position tant que le pas est le même ; rien quand le moteur tombe', async () => {
    const { a, pont } = await monter();
    const l = new Lecture(a.magasin);
    const dire = (pas_morceau: number, lecture = 1): void =>
      pont.dire([
        {
          type: 'position',
          lecture,
          mesure: 0,
          temps: Math.floor(pas_morceau / 4),
          pas: Math.floor(pas_morceau % 4),
          pas_morceau,
          accord: 0,
          scene: 0,
          scene_suivante: 255,
          mesure_scene: 0,
          tempo: 124,
        },
      ]);
    dire(8);
    const la = l.position;
    expect([la?.pas_morceau, l.joue]).toEqual([8, true]);
    dire(8.4);
    dire(8.9);
    expect(l.position).toBe(la);
    dire(9.1);
    expect(l.position?.pas_morceau).toBe(9.1);
    dire(9.1, 0);
    expect(l.joue).toBe(false);
    dire(10);
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect([l.position, l.joue]).toEqual([null, false]);
  });

  describe('une note sur une piste qu’on n’entend pas', () => {
    const T = FENETRE.silences;
    it('se dit une fois, puis de nouveau quand la piste est revenue', async () => {
      const { a } = await monter();
      const s = new Silences(a);
      s.prendre(jouee({ tranche: MELODIE }));
      expect(a.annonce).toBeNull();
      s.prendre(jouee({ tranche: BASSE, velocite: 0 }));
      expect(a.annonce).toBeNull();
      s.prendre(jouee({ tranche: BASSE }));
      expect(a.annonce).toEqual({ texte: T.coupee('Basse'), erreur: false });
      a.annoncer('');
      s.prendre(jouee({ tranche: BASSE }));
      expect(a.annonce).toBeNull();

      a.basculer(BASSE, 'tranche.muet');
      s.revenues(a.entendues);
      a.basculer(BASSE, 'tranche.muet');
      s.revenues(a.entendues);
      s.prendre(jouee({ tranche: BASSE }));
      expect(a.annonce?.texte).toBe(T.coupee('Basse'));
    });

    it('dit pourquoi : une autre piste s’écoute seule, la scène la coupe', async () => {
      const { a, pont } = await monter();
      const s = new Silences(a);
      a.basculer(BATTERIE, 'tranche.solo');
      s.prendre(jouee({ tranche: MELODIE }));
      expect(a.annonce?.texte).toBe(T.uneAutreSeule('Mélodie'));
      a.basculer(BATTERIE, 'tranche.solo');
      pont.dire([{ type: 'jouent', pistes: [0, 0, 1, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] }]);
      s.prendre(jouee({ tranche: ACCORDS }));
      expect(a.annonce?.texte).toBe(T.parLaScene('Accords'));
      s.revenues(a.entendues);
      a.basculer(5, 'tranche.solo');
      s.prendre(jouee({ tranche: MELODIE }));
      expect(a.annonce?.texte).toBe(T.unRetourSeul('Mélodie'));
    });
  });
});
