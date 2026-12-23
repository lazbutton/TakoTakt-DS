// Le socle de la nouvelle interface, sans écran : où l'on est (etat/lieux.svelte.ts), la gamme, ce que dessine la
// boucle, le morceau des maquettes, et chaque vue.ts déclaré.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { beforeEach, describe, expect, it } from 'vitest';

import donnees from '../../../maquettes/grille/donnees.json';
import { vuesDeLaGrille } from '../../outils/galerie';
import { reglage } from '../../src/gen/registre';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { Lieux, lieux, NOMS_DE_LIEUX } from '../../src/interface/etat/lieux.svelte';
import { tempo, tonalite } from '../../src/interface/etat/vues';
import { accordsDeLaBoucle, miniatureDe, rangDeLAccordAuPas, TOUR } from '../../src/interface/fenetre/boucle';
import { FORCES, forceDe, velociteDe } from '../../src/interface/fenetre/force';
import { degreDe, echelon, GAMMES, gammeDe, noteDeLEchelon } from '../../src/interface/fenetre/gamme';
import { PERMIS, PLANCHES_GRILLE } from '../../src/interface/fenetre/vues';
import { FENETRE } from '../../src/interface/textes/fenetre';
import {
  auMorceau,
  compiler,
  ecrireProjet,
  Historique,
  lireProjet,
  projetNeuf,
  valeurDe,
  type Projet,
} from '../../src/modele';
import { MAQUETTES } from '../captures/comparer';
import { morceau } from './morceau';

const DEMO = morceau();

describe('où l’on est', () => {
  beforeEach(async () => {
    await atelier.nouveau();
    lieux.choisirMode('simple');
    lieux.aller('composer');
    lieux.choisirPiste(0);
    lieux.fermer();
  });

  it('au départ : Composer, en simple, une piste choisie, la première mesure', () => {
    const neuf = new Lieux();
    expect([neuf.interface, neuf.mode, neuf.lieu, neuf.montre, neuf.accord, neuf.mesure, neuf.feuille]).toEqual([
      'ancienne',
      'simple',
      'composer',
      'composer',
      null,
      0,
      null,
    ]);
  });

  it('ce qui se montre : le lieu, le mode, et la progression à la place d’une piste', () => {
    expect([lieux.montre, lieux.entoure]).toEqual(['composer', true]);
    lieux.choisirAccord(1);
    expect([lieux.montre, lieux.accord, lieux.teinte]).toEqual(['accords', 1, 'rose']);
    lieux.choisirPiste(3);
    expect([lieux.montre, lieux.accord, atelier.piste, lieux.teinte]).toEqual(['composer', null, 3, 'violet']);
    lieux.choisirMode('complet');
    expect(lieux.montre).toBe('composer-complet');
    lieux.choisirAccord(0);
    expect(lieux.montre).toBe('accords');
    lieux.aller('jouer');
    expect([lieux.montre, lieux.entoure, lieux.teinte]).toEqual(['jouer-complet', false, 'rose']);
    lieux.aller('sculpter');
    expect([lieux.montre, lieux.teinte]).toEqual(['sculpter', 'violet']);
    lieux.aller('mixer');
    expect(lieux.montre).toBe('mixer');
    lieux.choisirMode('simple');
    lieux.aller('jouer');
    expect(lieux.montre).toBe('jouer');
  });

  it('chaque lieu qui peut se montrer a sa place vide, et un nom dans la barre', () => {
    expect(Object.keys(FENETRE.vides.lieux).sort()).toEqual([...NOMS_DE_LIEUX].sort());
    for (const l of lieux.offerts) expect(FENETRE.lieux.noms[l]).toBeTruthy();
  });

  it('Sculpter et Mixer n’existent qu’en complet : y aller l’ouvre, revenir en simple ramène à Composer', () => {
    expect(lieux.offerts).toEqual(['composer', 'jouer']);
    lieux.aller('sculpter');
    expect([lieux.mode, lieux.lieu, lieux.offerts.length]).toEqual(['complet', 'sculpter', 4]);
    lieux.choisirMode('simple');
    expect([lieux.lieu, lieux.montre]).toEqual(['composer', 'composer']);
  });

  it('la mesure regardée reste dans la boucle ; tenir un pas la suit', () => {
    lieux.regarder(9);
    expect(lieux.mesure).toBe(3);
    lieux.regarder(-2);
    expect(lieux.mesure).toBe(0);
    lieux.tenir({ pas: 37, rangee: 2 });
    expect([lieux.mesure, lieux.pasTenu]).toEqual([2, { pas: 37, rangee: 2 }]);
    // Une autre piste : le pas tenu n'est plus le sien.
    lieux.choisirPiste(2);
    expect(lieux.pasTenu).toBeNull();
  });

  it('l’accord choisi ne sort pas de la progression', () => {
    lieux.choisirAccord(12);
    expect(lieux.accord).toBe(valeurDe(atelier.projet, auMorceau('morceau.nb_accords')) - 1);
  });

  it('une feuille s’ouvre, dit pour quoi, se ferme ; changer de lieu la ferme', () => {
    lieux.ouvrir('exporter', { quoi: 'boucle' });
    expect(lieux.feuille).toEqual({ nom: 'exporter', pour: { quoi: 'boucle' } });
    lieux.fermer();
    expect(lieux.feuille).toBeNull();
    lieux.ouvrirSons();
    expect(lieux.feuille?.nom).toBe('sons');
    lieux.aller('jouer');
    expect(lieux.feuille).toBeNull();
    lieux.choisirMode('complet');
    lieux.ouvrirSons();
    expect(lieux.feuille?.nom).toBe('sons-complet');
  });

  it('le lieu et la mesure se gardent avec le projet, sans le dire modifié ; le mode non', () => {
    lieux.aller('jouer');
    lieux.regarder(2);
    expect(atelier.ecran).toMatchObject({ 'grille.lieu': 'jouer', 'grille.mesure': 2 });
    expect(atelier.modifie).toBe(false);
    expect(Object.keys(atelier.ecran).some((cle) => cle.includes('mode'))).toBe(false);
  });

  it('passer d’une interface à l’autre ne change rien au projet', () => {
    const avant = atelier.projet;
    lieux.choisirInterface('nouvelle');
    expect(lieux.interface).toBe('nouvelle');
    lieux.choisirInterface('ancienne');
    expect([lieux.interface, atelier.projet === avant, atelier.modifie]).toEqual(['ancienne', true, false]);
  });
});

describe('la gamme', () => {
  const dans = (tonique: number, mode: number): Projet => {
    const h = new Historique(projetNeuf(''));
    h.faire({ op: 'regler', adresse: auMorceau('morceau.tonique'), valeur: tonique });
    h.faire({ op: 'regler', adresse: auMorceau('morceau.mode'), valeur: mode });
    return h.projet;
  };

  it('un mode par choix du registre, sept notes chacun, de la tonique à l’octave', () => {
    expect(GAMMES).toHaveLength(reglage('morceau.mode').choix.length);
    for (const g of GAMMES) {
      expect(g).toHaveLength(7);
      expect(g[0]).toBe(0);
      expect([...g].sort((a, b) => a - b)).toEqual([...g]);
      expect(Math.max(...g)).toBeLessThan(12);
    }
  });

  it('une note de la gamme tombe sur un échelon, une autre entre deux ; et retour', () => {
    for (let tonique = 0; tonique < 12; tonique++) {
      for (let mode = 0; mode < GAMMES.length; mode++) {
        const g = gammeDe(dans(tonique, mode));
        for (let note = 24; note < 108; note++) {
          const e = echelon(g, note);
          const enGamme = (g.demiTons as number[]).includes((((note - tonique) % 12) + 12) % 12);
          expect(Number.isInteger(e), `${tonique} ${mode} ${note}`).toBe(enGamme);
          if (enGamme) expect(noteDeLEchelon(g, e)).toBe(note);
          else expect(noteDeLEchelon(g, Math.floor(e))).toBeLessThan(note);
        }
      }
    }
  });

  it('les degrés des planches : I, i, bIII ; et ceux de la tonalité majeure', () => {
    const qualite = (nom: string): number => reglage('accord.qualite').choix.indexOf(nom);
    const accord = (fondamentale: number, nom: string) => ({
      'accord.fondamentale': fondamentale,
      'accord.qualite': qualite(nom),
    });
    const SI = 11;
    expect(degreDe(SI, accord(11, 'maj7'))).toBe('I');
    expect(degreDe(SI, accord(11, 'm7'))).toBe('i');
    expect(degreDe(SI, accord(2, 'maj'))).toBe('bIII');
    const attendus = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'];
    const qualites = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'];
    for (const [i, demi] of (GAMMES[0] ?? []).entries()) {
      expect(degreDe(SI, accord((SI + demi) % 12, qualites[i] ?? ''))).toBe(attendus[i]);
    }
  });
});

describe('la force d’une note', () => {
  it('doux, moyen, fort : les trois forces des planches, et retour', () => {
    expect([FORCES.doux, FORCES.moyen, FORCES.fort].map(forceDe)).toEqual([0.45, 0.72, 1]);
    expect([0.45, 0.72, 1].map(velociteDe)).toEqual([45, 72, 100]);
    expect(forceDe(reglage('pas.velocite').defaut)).toBe(1);
    expect(forceDe(127)).toBe(1);
  });
});

describe('le morceau des maquettes', () => {
  it('est celui de donnees.json : son tempo, sa tonalité, ses trois accords, ses cinq sons', () => {
    expect([DEMO.nom, tempo(DEMO), tonalite(DEMO)]).toEqual(['Démo', donnees.tempo, donnees.tonalite]);
    expect(accordsDeLaBoucle(DEMO).map((a) => [a.nom, a.degre, a.debut, a.duree])).toEqual(
      donnees.accords.map((a) => [a.nom, a.degre, a.depart_temps, a.duree_temps]),
    );
    expect(DEMO.pistes.map((p) => p.son.nom)).toEqual(donnees.sons.map((s) => s.nom));
    for (const [t, s] of donnees.sons.entries()) {
      expect(DEMO.pistes[t]?.son.macros.map((m) => m.nom)).toEqual(s.macros.map((m) => m.nom));
      expect(s.macros.map((_, rang) => valeurDe(DEMO, { tranche: t, rang, id: 'macro.valeur' }))).toEqual(
        s.macros.map((m) => m.valeur),
      );
      expect(valeurDe(DEMO, { tranche: t, rang: 0, id: 'tranche.volume' })).toBe(donnees.volumes_db[t]);
      expect(valeurDe(DEMO, { tranche: t, rang: 0, id: 'piste.cote' })).toBe(1);
    }
  });

  it('six scènes, 72 mesures', () => {
    const n = valeurDe(DEMO, auMorceau('morceau.nb_scenes'));
    expect(DEMO.morceau.scenes.slice(0, n).map((s) => s.nom)).toEqual(donnees.scenes.map((s) => s.nom));
    const cycles = donnees.scenes.map((_, rang) => valeurDe(DEMO, auMorceau('scene.cycle', rang)));
    expect(cycles).toEqual(donnees.scenes.map((s) => s.mesures));
    expect(cycles.reduce((somme, c) => somme + c, 0)).toBe(72);
    // Le Pont : ni basse, ni arpège, ni kick, ni caisse.
    const pont = (id: Parameters<typeof auMorceau>[0]): number => valeurDe(DEMO, auMorceau(id, 3));
    expect(
      ['scene.basse', 'scene.arpege', 'scene.melodie', 'scene.fut1', 'scene.fut3'].map((id) => pont(id as never)),
    ).toEqual([0, 0, 1, 0, 1]);
  });

  it('se relit tel qu’il s’écrit, et se compile en messages', () => {
    const texte = ecrireProjet(DEMO);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
    expect(compiler(DEMO).length).toBeGreaterThan(100);
  });
});

describe('ce que dessine la boucle', () => {
  it('chaque piste sur ses rangées : quatre notes d’accord au plus, six degrés, huit marches, huit notes, huit fûts', () => {
    expect([0, 1, 2, 3, 4].map((t) => miniatureDe(DEMO, t).rangees)).toEqual([4, 6, 8, 8, 8]);
  });

  it('les accords : un motif d’une mesure recopié quatre fois, chaque accord avec ses notes', () => {
    const mini = miniatureDe(DEMO, 0);
    const parMesure = donnees.accords_pas.filter((a) => a.pas < 16);
    // Bmaj7 deux mesures, Bm7, puis D, qui n'en a que trois.
    expect(mini.notes).toHaveLength(parMesure.length * (4 + 4 + 4 + 3));
    expect(mini.notes.filter((n) => n.rangee === 0).map((n) => [n.pas, n.duree, n.force])).toEqual(
      donnees.accords_pas.map((a) => [a.pas, a.duree, a.force]),
    );
  });

  it('la basse : le degré de chaque pas, R en bas, l’octave en haut, la quinte bémol entre la tierce et la quinte', () => {
    const rangee = ['R', '3', '5b', '5', '7', '8'];
    expect(miniatureDe(DEMO, 1).notes.map((n) => [n.pas, n.rangee, n.duree, n.force])).toEqual(
      donnees.basse.notes.map((n) => [n.pas, rangee.indexOf(n.degre), n.duree, n.force]),
    );
  });

  it('l’arpège : les pas muets manquent, et n’avancent pas la marche', () => {
    const mini = miniatureDe(DEMO, 2);
    const muets = donnees.arpege.pas_muets_par_mesure;
    expect(mini.notes.map((n) => n.pas)).toEqual(
      Array.from({ length: TOUR }, (_, p) => p).filter((p) => !muets.includes(p % 16)),
    );
    // Sous Bmaj7, huit marches : deux mesures, sept pas joués sur huit.
    const joues = mini.notes.filter((n) => n.pas < 32);
    expect(joues.map((n) => n.rangee)).toEqual(joues.map((_, i) => i % 8));
  });

  it('la mélodie : les rangées de la gamme, comme sur les planches', () => {
    expect(miniatureDe(DEMO, 3).notes.map((n) => [n.pas, n.rangee, n.duree, n.force])).toEqual(
      donnees.melodie.notes.map((n) => [n.pas, n.rangee, n.duree, n.force]),
    );
  });

  it('la batterie : un fût par rangée, le kick en haut', () => {
    const mini = miniatureDe(DEMO, 4);
    const frappes = donnees.batterie.flatMap((f, fut) => f.frappes.map((x) => [x.pas, 7 - fut, x.force]));
    const tri = (l: number[][]): number[][] => l.sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0) || (a[0] ?? 0) - (b[0] ?? 0));
    expect(tri(mini.notes.map((n) => [n.pas, n.rangee, n.force]))).toEqual(tri(frappes));
  });

  it('une note hors de la gamme se voit, entre deux rangées', () => {
    const h = new Historique(DEMO);
    // Un do bécarre, au premier pas de la mélodie : entre B et C#.
    h.faire({ op: 'regler', adresse: { tranche: 3, rang: 0, id: 'pas.note' }, valeur: 72 });
    const premiere = miniatureDe(h.projet, 3).notes.find((n) => n.pas === 0);
    expect(premiere?.rangee).toBe(0.5);
  });

  it('un projet neuf : rien à dessiner, et la progression tient ses seize temps', () => {
    const neuf = projetNeuf('');
    for (let t = 0; t < 5; t++) expect(miniatureDe(neuf, t).notes).toEqual([]);
    const accords = accordsDeLaBoucle(neuf);
    expect(accords.reduce((somme, a) => somme + a.duree, 0)).toBe(16);
    expect(accords.at(-1)?.rang).toBe(3);
  });

  it('l’accord qui joue à un pas : la progression tourne', () => {
    expect([0, 31, 32, 47, 48, 63, 64, 100].map((pas) => rangDeLAccordAuPas(DEMO, pas))).toEqual([
      0, 0, 1, 1, 2, 2, 0, 1,
    ]);
  });
});

describe('les vues', async () => {
  const vues = await vuesDeLaGrille();

  it('celles du socle sont là, chacune sous son nom', () => {
    const noms = vues.map((v) => v.nom);
    expect(noms).toEqual(expect.arrayContaining(['Socle', 'SocleComplet', 'Systeme']));
    expect(new Set(noms).size).toBe(noms.length);
  });

  it.each(vues)('$nom : sa planche existe, ses zones y tiennent, toute tolérance au-delà de 1 % dit sa raison', (v) => {
    const nom = v.planche.replace('grille/', '');
    expect(PLANCHES_GRILLE as readonly string[]).toContain(nom);
    const fichier = join(MAQUETTES, `${v.planche}.png`);
    expect(existsSync(fichier)).toBe(true);
    const image = PNG.sync.read(readFileSync(fichier));
    expect(image.height).toBe(v.hauteur ?? 900);
    expect(Object.keys(v.zones).length).toBeGreaterThan(0);
    for (const [zone, z] of Object.entries(v.zones)) {
      expect(z.x >= 0 && z.y >= 0 && z.x + z.largeur <= image.width && z.y + z.hauteur <= image.height, zone).toBe(
        true,
      );
      if ((z.permis ?? PERMIS) > PERMIS) expect(z.raison ?? '', `${zone} : sa raison`).not.toBe('');
      expect(z.permis ?? 0, zone).toBeLessThan(0.5);
    }
  });
});

describe('la boucle ne refait que ce qui a changé', () => {
  it('une piste intacte garde sa miniature ; une note de plus, une autre tonalité la refont', () => {
    const h = new Historique(DEMO);
    const avant = [0, 1, 2, 3, 4].map((t) => miniatureDe(h.projet, t));
    // Une macro de la basse : aucun motif n'a bougé, mais la piste n'est plus le même objet.
    h.faire({ op: 'regler', adresse: { tranche: 1, rang: 0, id: 'macro.valeur' }, valeur: 80 });
    expect([0, 2, 3, 4].map((t) => miniatureDe(h.projet, t) === avant[t])).toEqual([true, true, true, true]);
    expect(miniatureDe(h.projet, 1)).toEqual(avant[1]);
    // Un pas de plus à la mélodie.
    h.faire({ op: 'regler', adresse: { tranche: 3, rang: 1, id: 'pas.actif' }, valeur: 1 });
    expect(miniatureDe(h.projet, 3).notes).toHaveLength((avant[3]?.notes.length ?? 0) + 1);
    expect(miniatureDe(h.projet, 4)).toBe(avant[4]);
    // La gamme range la mélodie : une autre tonalité la refait.
    const melodie = miniatureDe(h.projet, 3);
    h.faire({ op: 'regler', adresse: auMorceau('morceau.mode'), valeur: 1 });
    expect(miniatureDe(h.projet, 3)).not.toBe(melodie);
  });
});
