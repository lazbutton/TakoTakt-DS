// Le socle de la fenêtre à deux modes (S100), sans écran : la mise en page (modes/taille.ts) contre ce qu'écrivent
// les maquettes, l'état (etat/modes.svelte.ts), le morceau des planches, les planches et chaque vue.ts déclaré, et les
// règles que tient modes/ (ses teintes, aucun texte hors de textes/).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import grille from '../../../maquettes/grille/donnees.json';
import { vuesDeCompo, vuesDeLaGrille } from '../../outils/galerie';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { Modes, modes, MODES, ZONES_DU_MODE } from '../../src/interface/etat/modes.svelte';
import { PISTES_DU_MORCEAU } from '../../src/interface/galerie/compo/morceau';
import {
  BARRE,
  debutDuPas,
  PAD_LARGE,
  PAD_QUI_SE_TOUCHE,
  seRecouvrent,
  taille,
  TIROIRS,
  ZONES,
  type Place,
  type Taille,
} from '../../src/interface/modes/taille';
import { PERMIS, PLANCHES_COMPO, tailleDeLaPlanche, TAILLES_DE_CAPTURE } from '../../src/interface/modes/vues';
import { COMMANDES } from '../../src/interface/textes/menus';
import { MODES_TEXTES } from '../../src/interface/textes/modes';
import { auMorceau, ecrireProjet, lireProjet, nomDeLaPiste, teinteDeLaPiste, valeurDe } from '../../src/modele';
import { MAQUETTES, tailleDeLaMaquette } from '../captures/comparer';
import { morceauCompo } from './compo-morceau';
import { morceau } from './morceau';

const APP = join(import.meta.dirname, '..', '..');
const INTERFACE = join(APP, 'src', 'interface');
const GENERATEUR = readFileSync(join(APP, '..', '..', 'outils', 'maquettes_compo.py'), 'utf8');

/** Ce que donnees.json écrit d'une taille, lu de la mise en page. */
const commeLesMaquettes = (t: Taille) => ({
  fenetre: [...t.fenetre],
  mesures: t.mesures,
  pad: [...t.pad],
  grille: [...t.grille],
  ecart_pad: t.ecartPad,
  ecart_temps: t.ecartTemps,
  ecart_mesure: t.ecartMesure,
  noms_des_rangees: t.nomsDesRangees,
  marge: t.marge,
  marge_haut: t.margeHaut,
  ecart: t.ecart,
  panneau_du_son: t.panneauDuSon,
  bande: t.bande,
  hauteur_bande: t.hauteurBande,
  place: [...t.place],
  tranche: t.tranche,
  voie_de_la_force: t.voieDeLaForce,
  rang_du_haut: t.rangDuHaut,
});

describe('la taille : la règle des maquettes, recopiée', () => {
  it('aux six tailles de donnees.json, la mise en page est celle qu’écrit le générateur', () => {
    expect(compo.tailles).toHaveLength(6);
    for (const ecrite of compo.tailles) {
      const [w = 0, h = 0] = ecrite.fenetre;
      expect(commeLesMaquettes(taille(w, h)), `${w} × ${h}`).toEqual(ecrite);
    }
  });

  it('les trois zones gardent leur place : la grille et le son côte à côte, les pistes dessous', () => {
    expect(taille(1440, 900).zones).toMatchObject({
      grille: { x: 16, y: 66, largeur: 1080, hauteur: 636 },
      son: { x: 1108, y: 66, largeur: 316, hauteur: 636 },
      pistes: { x: 16, y: 714, largeur: 1408, hauteur: 170 },
    });
    expect(taille(1920, 1080).zones).toMatchObject({
      grille: { x: 16, y: 66, largeur: 1528, hauteur: 571 },
      son: { x: 1556, y: 66, largeur: 348, hauteur: 571 },
      pistes: { x: 16, y: 649, largeur: 1888, hauteur: 415 },
    });
    expect(taille(2560, 1440).zones).toMatchObject({
      grille: { x: 20, y: 70, largeur: 2114, hauteur: 761 },
      son: { x: 2148, y: 70, largeur: 392, hauteur: 761 },
      pistes: { x: 20, y: 845, largeur: 2520, hauteur: 575 },
    });
    // En Live, les scènes ont la place de la grille et le live celle du son (compo/CompoStructure).
    const t = taille(1440, 900);
    expect([t.zones.scenes, t.zones.live]).toEqual([t.zones.grille, t.zones.son]);
  });

  it('le tiroir du mixage est celui de compo/CompoMixage ; le son en grand et les accords laissent la bande', () => {
    const t = taille(1440, 900);
    expect(t.tiroirs.mixage).toEqual({ x: 16, y: 310, largeur: 1408, hauteur: 574 });
    expect(t.tiroirs.son).toEqual({ x: 16, y: 66, largeur: 1408, hauteur: 636 });
    expect(t.tiroirs.accords).toEqual(t.zones.grille);
    expect(seRecouvrent(t.tiroirs.son, t.zones.pistes)).toBe(false);
    expect(seRecouvrent(t.tiroirs.accords, t.zones.son)).toBe(false);
    expect(ZONES.every((z) => seRecouvrent(t.tiroirs.mixage, t.zones[z]))).toBe(true);
    // Dans la plus petite fenêtre, il tient sous la barre.
    expect(taille(1180, 760).tiroirs.mixage.y).toBeGreaterThanOrEqual(BARRE);
  });

  it('en tirant la fenêtre : rien ne sort, rien ne se recouvre, tout tombe sur un pixel', () => {
    const dedans = (p: Place, w: number, h: number): boolean =>
      p.x >= 0 && p.y >= BARRE && p.x + p.largeur <= w && p.y + p.hauteur <= h && p.largeur > 0 && p.hauteur > 0;
    let vues = 0;
    for (let w = 1180; w <= 3200; w += 13) {
      for (let h = 760; h <= 1800; h += 17) {
        const t = taille(w, h);
        const ou = `${w} × ${h}`;
        const { grille: g, son, pistes } = t.zones;
        for (const p of [g, son, pistes, ...TIROIRS.map((n) => t.tiroirs[n])]) {
          expect(dedans(p, w, h), ou).toBe(true);
          expect([p.x, p.y, p.largeur, p.hauteur].every(Number.isInteger), ou).toBe(true);
        }
        expect(seRecouvrent(g, son) || seRecouvrent(g, pistes) || seRecouvrent(son, pistes), ou).toBe(false);
        // Les marges et les écarts font le compte, à la largeur comme à la hauteur.
        expect(g.largeur + t.ecart + son.largeur + 2 * t.marge, ou).toBe(w);
        expect(BARRE + t.margeHaut + t.rangDuHaut + t.ecart + t.hauteurBande + t.marge, ou).toBe(h);
        // La grille tient dans sa carte, avec les noms de ses rangées.
        expect(t.grille[0] + t.nomsDesRangees + 8 + 36, ou).toBeLessThanOrEqual(g.largeur);
        expect(t.pad[0], ou).toBeLessThanOrEqual(PAD_LARGE);
        // Le plus bas des pads : 31, dans une fenêtre de 2400 de large au moins et de 760 de haut (ses marges sont plus
        // larges) ; 33 dans la plus petite.
        expect(t.pad[1], ou).toBeGreaterThanOrEqual(31);
        expect(t.pad[1], ou).toBeLessThanOrEqual(60);
        expect(t.grille[0], ou).toBe(debutDuPas(16 * t.mesures - 1, t.pad[0]) + t.pad[0]);
        // Une mesure de plus ne vient que si un pad garde 34 de large ; les tranches, que s'il reste 410 au mixage.
        if (t.mesures > 1) expect(t.pad[0], ou).toBeGreaterThanOrEqual(34);
        expect(t.hauteurBande, ou).toBeGreaterThanOrEqual(t.bande === 'tranches' ? 410 : 170);
        if (t.bande === 'places') expect(t.hauteurBande, ou).toBe(170);
        // Huit places, puis le général, tiennent dans la bande ; huit tranches, deux retours et le général aussi.
        expect(8 * t.place[0] + 8 * 8 + 116 + 28, ou).toBeLessThanOrEqual(pistes.largeur);
        expect(8 * t.tranche + 2 * t.retour + t.general + 11 * 8 + 1 + 28, ou).toBeLessThanOrEqual(pistes.largeur);
        expect([316, 348, 392], ou).toContain(t.panneauDuSon);
        vues++;
      }
    }
    expect(vues).toBeGreaterThan(9000);
  });

  it('sous la plus petite fenêtre, la mise en page ne se tasse plus', () => {
    expect(taille(900, 500)).toEqual(taille(1180, 760));
    expect(taille(1439.6, 900.4)).toEqual(taille(1439, 900));
  });

  it('« Voir » : les mesures demandées, en pads tant qu’ils se touchent, sinon en rouleau dans la même place', () => {
    // Le 27 pouces montre deux mesures de lui-même, les quatre au choix (compo/CompoGrandQuatre : des pads de 23).
    expect(taille(2560, 1440)).toMatchObject({ mesures: 2, tiennent: 2, rouleau: false, pad: [55, 60] });
    expect(taille(2560, 1440, { voir: 4 })).toMatchObject({ mesures: 4, tiennent: 2, rouleau: false, pad: [23, 60] });
    expect(taille(2560, 1440, { voir: 1 })).toMatchObject({ mesures: 1, rouleau: false, pad: [64, 60] });
    // Le portable n'en montre qu'une : quatre n'y tiennent qu'en rouleau, dans la grille d'une mesure (compo/CompoQuatre).
    expect(taille(1440, 900, { voir: 4 })).toMatchObject({
      mesures: 1,
      rouleau: true,
      pad: [53, 51],
      grille: [944, 443],
    });
    expect(taille(1440, 900, { voir: 2 })).toMatchObject({ mesures: 2, rouleau: false, pad: [23, 51] });
    expect(taille(1440, 900, { voir: 1 })).toEqual(taille(1440, 900));
    for (const voir of [1, 2, 4] as const) {
      for (const [w, h] of compo.tailles.map((t) => t.fenetre as [number, number])) {
        const t = taille(w, h, { voir });
        if (!t.rouleau) expect(t.mesures).toBe(voir);
        if (t.mesures > t.tiennent) expect(t.pad[0]).toBeGreaterThanOrEqual(PAD_QUI_SE_TOUCHE);
        // Les zones, elles, ne bougent pas quand on change ce qu'on voit, tant que la bande garde sa forme.
        if (t.bande === taille(w, h).bande) expect(t.zones.pistes).toEqual(taille(w, h).zones.pistes);
      }
    }
  });

  it('la bande repliée : des places, même là où les tranches tiendraient', () => {
    expect(taille(1920, 1080).bande).toBe('tranches');
    const replie = taille(1920, 1080, { replie: true });
    expect(replie).toMatchObject({ bande: 'places', hauteurBande: 170, pad: [37, 60] });
    expect(replie.zones.pistes).toEqual({ x: 16, y: 894, largeur: 1888, hauteur: 170 });
    expect(taille(1440, 900, { replie: true })).toEqual(taille(1440, 900));
  });
});

describe('l’état : le mode, le tiroir, la taille', () => {
  beforeEach(async () => {
    await atelier.nouveau();
    modes.mesurer(1440, 900);
    modes.voirMesures(null);
    modes.replie = false;
    modes.fermerTiroir();
    modes.aller('compo');
    lieux.fermer();
  });

  it('au départ : cette fenêtre, Compo, aucun tiroir, les mesures qui tiennent', () => {
    const neuf = new Modes();
    expect([neuf.fenetre, neuf.mode, neuf.tiroir, neuf.voir, neuf.replie]).toEqual([
      'modes',
      'compo',
      null,
      null,
      false,
    ]);
    expect(neuf.taille).toEqual(taille(1440, 900));
    expect(neuf.zones).toEqual(['grille', 'son', 'pistes']);
  });

  it('le choix gardé : « lieux » n’en est un que depuis la bascule ; avant, c’était ce qui s’ouvrait', () => {
    const garde = new Map<string, string>([['fenetre', 'lieux']]);
    vi.stubGlobal('localStorage', {
      getItem: (cle: string) => garde.get(cle) ?? null,
      setItem: (cle: string, v: string) => void garde.set(cle, v),
    });
    try {
      const venu = new Modes();
      expect(venu.fenetre).toBe('modes');
      venu.changerDeFenetre();
      expect(new Modes().fenetre).toBe('lieux');
      venu.changerDeFenetre();
      expect(new Modes().fenetre).toBe('modes');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Compo et Live s’échangent : les zones changent, le tiroir se replie, le pas tenu se lâche', () => {
    modes.ouvrirTiroir('son');
    lieux.tenir({ pas: 4, rangee: 0 });
    modes.basculer();
    expect([modes.mode, modes.tiroir, lieux.pasTenu, modes.zones]).toEqual([
      'live',
      null,
      null,
      ['scenes', 'live', 'pistes'],
    ]);
    modes.basculer();
    expect([modes.mode, modes.zones]).toEqual(['compo', ZONES_DU_MODE.compo]);
    // Aller où l'on est déjà ne replie rien.
    modes.ouvrirTiroir('accords');
    modes.aller('compo');
    expect(modes.tiroir).toBe('accords');
  });

  it('le mode se garde avec le projet, et un projet neuf revient à Compo', async () => {
    modes.aller('live');
    expect(atelier.ecran['modes.mode']).toBe('live');
    const relu = lireProjet(ecrireProjet({ ...atelier.projet, ecran: atelier.ecran }));
    expect(relu.ecran['modes.mode']).toBe('live');
    await atelier.nouveau();
    expect(modes.mode).toBe('compo');
    // Ce qu'un fichier dit de travers vaut le défaut.
    atelier.noterEcran('modes.mode', 'ailleurs');
    expect(modes.mode).toBe('compo');
    // Le lieu de la fenêtre d'aujourd'hui n'en est pas changé.
    modes.aller('live');
    expect(lieux.lieu).toBe('composer');
  });

  it('la teinte : celle de la piste choisie en Compo, celle de l’app en Live', () => {
    lieux.choisirPiste(3);
    expect(modes.teinte).toBe('violet');
    lieux.choisirPiste(4);
    expect(modes.teinte).toBe('cyan');
    modes.aller('live');
    expect(modes.teinte).toBe('rose');
  });

  it('un tiroir à la fois ; ce qu’il recouvre ne se touche plus, le reste vit', () => {
    expect(modes.placeDuTiroir).toBeNull();
    modes.ouvrirTiroir('mixage');
    expect(modes.placeDuTiroir).toEqual(modes.taille.tiroirs.mixage);
    expect(modes.zones.map((z) => modes.couverte(z))).toEqual([true, true, true]);
    modes.ouvrirTiroir('son');
    expect([modes.tiroir, modes.couverte('grille'), modes.couverte('son'), modes.couverte('pistes')]).toEqual([
      'son',
      true,
      true,
      false,
    ]);
    modes.basculerTiroir('accords');
    expect([modes.couverte('grille'), modes.couverte('son'), modes.couverte('pistes')]).toEqual([true, false, false]);
    modes.basculerTiroir('accords');
    expect([modes.tiroir, modes.couverte('grille')]).toEqual([null, false]);
    // Un tiroir que la mise en page ne connaît pas prend le rang du haut.
    modes.ouvrirTiroir('autre');
    expect(modes.placeDuTiroir).toEqual(modes.taille.tiroirs.son);
  });

  it('le mixage : un tiroir dans une petite fenêtre, les tranches de la bande dans une grande', () => {
    expect(modes.mixageDeplie).toBe(false);
    modes.deplierLeMixage();
    expect([modes.tiroir, modes.mixageDeplie, modes.taille.bande]).toEqual(['mixage', true, 'places']);
    // On agrandit la fenêtre : la bande porte les tranches, le tiroir n'a plus rien à montrer.
    modes.mesurer(1920, 1080);
    expect([modes.tiroir, modes.mixageDeplie, modes.taille.bande]).toEqual([null, true, 'tranches']);
    modes.ouvrirTiroir('mixage');
    expect(modes.tiroir).toBeNull();
    // Replier : la bande revient à ses places, la grille reprend la hauteur ; Mixage la rend.
    modes.replierLeMixage();
    expect([modes.replie, modes.mixageDeplie, modes.taille.bande, modes.taille.hauteurBande]).toEqual([
      true,
      false,
      'places',
      170,
    ]);
    modes.deplierLeMixage();
    expect([modes.replie, modes.tiroir, modes.taille.bande]).toEqual([false, null, 'tranches']);
    // Revenu au portable : Replier referme le tiroir, sans rien retenir pour la grande fenêtre.
    modes.mesurer(1440, 900);
    modes.deplierLeMixage();
    modes.replierLeMixage();
    expect([modes.tiroir, modes.replie]).toEqual([null, false]);
  });

  it('« Voir » et la taille : la mise en page suit', () => {
    modes.mesurer(2560, 1440);
    expect(modes.taille).toEqual(taille(2560, 1440));
    modes.voirMesures(4);
    expect(modes.taille.pad).toEqual([23, 60]);
    modes.mesurer(1440, 900);
    expect([modes.taille.rouleau, modes.taille.mesures]).toEqual([true, 1]);
    modes.voirMesures(null);
    expect(modes.taille).toEqual(taille(1440, 900));
  });

  it('changer de fenêtre : l’une ou l’autre, et rien d’ouvert ne suit', () => {
    expect(modes.fenetre).toBe('modes');
    modes.ouvrirTiroir('son');
    modes.changerDeFenetre();
    expect([modes.fenetre, modes.tiroir]).toEqual(['lieux', null]);
    modes.changerDeFenetre();
    expect(modes.fenetre).toBe('modes');
    expect(COMMANDES.fenetre.nom).toBeTruthy();
  });

  it('chaque zone et chaque mode a son nom, et un mot pour sa place vide', () => {
    expect(Object.keys(MODES_TEXTES.zones).sort()).toEqual([...ZONES].sort());
    expect(Object.keys(MODES_TEXTES.vides).sort()).toEqual([...ZONES].sort());
    expect(Object.keys(MODES_TEXTES.modes.noms)).toEqual([...MODES]);
    for (const m of MODES) for (const z of ZONES_DU_MODE[m]) expect(ZONES).toContain(z);
  });
});

describe('le morceau des planches', () => {
  it('les deux jeux de maquettes disent le même morceau : seules les pistes en disent plus', () => {
    const [a, b] = [grille as Record<string, unknown>, compo as Record<string, unknown>];
    const autres = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    expect(autres.sort()).toEqual(['pistes', 'quoi']);
    expect(
      Object.keys(b)
        .filter((k) => !(k in a))
        .sort(),
    ).toEqual(['acide', 'melodie_deux_octaves', 'planches', 'retours', 'sortes', 'tailles', 'teintes'].sort());
  });

  it('six pistes : celles de la grille, puis Acide, avec les noms, les teintes, les envois et les macros de Compo', () => {
    const [p, base] = [morceauCompo(), morceau()];
    // La sixième, à la première tranche d'après le général : ses notes sont celles de la planche, depuis B3.
    expect(p.places).toEqual([0, 1, 2, 3, 4, 8]);
    for (const [k, piste] of compo.pistes.entries()) {
      const tranche = p.places[k] ?? -1;
      expect([nomDeLaPiste(p, tranche), teinteDeLaPiste(p, tranche)]).toEqual([piste.nom, piste.teinte]);
      expect(p.pistes[tranche]?.son.nom, piste.nom).toBe(piste.son);
      expect(valeurDe(p, { tranche, rang: 0, id: 'tranche.volume' }), piste.nom).toBeCloseTo(piste.volume_db, 6);
      expect(p.pistes[tranche]?.son.macros.map((m) => m.nom)).toEqual(piste.macros.map((m) => m.nom));
    }
    const jouees = (p.pistes[8]?.pas ?? []).flatMap((x, i) => (x.reglages['pas.actif'] === 1 ? [i] : []));
    expect(jouees).toEqual(compo.acide.notes.map((n) => n.pas));
    expect(valeurDe(p, { tranche: 8, rang: 56, id: 'pas.note' })).toBe(83);
    expect(PISTES_DU_MORCEAU.map((x) => [x.place, x.nom])).toEqual([
      [1, 'Accords'],
      [2, 'Basse'],
      [3, 'Arpège'],
      [4, 'Mélodie'],
      [5, 'Batterie'],
    ]);
    expect(compo.pistes[5]).toMatchObject({ place: 6, nom: 'Acide', teinte: 'ambre' });
    for (const [tranche, piste] of PISTES_DU_MORCEAU.entries()) {
      const lu = (id: Parameters<typeof valeurDe>[1]['id'], rang = 0): number => valeurDe(p, { tranche, rang, id });
      expect(lu('tranche.volume'), piste.nom).toBeCloseTo(piste.volume_db, 6);
      expect(lu('tranche.pano'), piste.nom).toBe(piste.pano);
      expect(lu('tranche.envoi_echo'), piste.nom).toBe(piste.echo);
      expect(lu('tranche.envoi_reverbe'), piste.nom).toBe(piste.reverbe);
      piste.macros.forEach((m, rang) => {
        expect(lu('macro.valeur', rang), `${piste.nom}, ${m.nom}`).toBe(m.valeur);
        expect(p.pistes[tranche]?.son.macros[rang]?.nom).toBe(m.nom);
      });
      // Les motifs sont ceux du morceau de la grille, pas pour pas.
      expect(p.pistes[tranche]?.pas).toEqual(base.pistes[tranche]?.pas);
      expect(p.pistes[tranche]?.futs).toEqual(base.pistes[tranche]?.futs);
    }
    expect(valeurDe(p, auMorceau('morceau.tempo'))).toBe(124);
    expect(p.morceau).toEqual(base.morceau);
    // Il s'écrit et se relit tel quel.
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
  });
});

describe('les planches et les vues', () => {
  it('les 17 planches de mac/maquettes/compo/, à la taille que dit donnees.json', () => {
    expect(Object.keys(PLANCHES_COMPO).sort()).toEqual(compo.planches.map((p) => p.nom).sort());
    const photos = readdirSync(join(MAQUETTES, 'compo')).filter((f) => f.endsWith('.png'));
    expect(photos.map((f) => f.slice(0, -4)).sort()).toEqual(Object.keys(PLANCHES_COMPO).sort());
    for (const { nom, taille: ecrite } of compo.planches) {
      const planche = `compo/${nom}` as Parameters<typeof tailleDeLaPlanche>[0];
      expect([...tailleDeLaPlanche(planche)], nom).toEqual(ecrite);
      expect([...tailleDeLaMaquette(planche)], nom).toEqual(ecrite);
      expect(TAILLES_DE_CAPTURE.map(String), nom).toContain(String(ecrite));
    }
  });

  it('chaque vue déclarée : un nom unique, sa planche, des zones dans la planche, une tolérance qui dit sa raison', async () => {
    const vues = await vuesDeCompo();
    expect(vues.length).toBeGreaterThanOrEqual(6);
    for (const v of vues) {
      expect(existsSync(join(MAQUETTES, `${v.planche}.png`)), v.nom).toBe(true);
      const [largeur, hauteur] = tailleDeLaPlanche(v.planche);
      expect(Object.keys(v.zones).length, v.nom).toBeGreaterThan(0);
      for (const [nom, z] of Object.entries(v.zones)) {
        const ou = `${v.nom}, ${nom}`;
        expect(z.x >= 0 && z.y >= 0 && z.x + z.largeur <= largeur && z.y + z.hauteur <= hauteur, ou).toBe(true);
        expect(z.largeur * z.hauteur, ou).toBeGreaterThan(0);
        if ((z.permis ?? PERMIS) > PERMIS) expect(z.raison, `${ou} : une tolérance sans raison`).toBeTruthy();
        if (z.raison !== undefined) expect(z.permis, `${ou} : une raison sans tolérance`).toBeDefined();
      }
    }
    // Les vues de la fenêtre d'aujourd'hui se trouvent toujours, et aucune n'a changé de jeu.
    const grilles = await vuesDeLaGrille();
    expect(grilles.length).toBeGreaterThan(20);
    for (const v of grilles) expect(v.planche.startsWith('grille/'), v.nom).toBe(true);
  });
});

describe('les règles de modes/', () => {
  const lire = (...ou: string[]): string => readFileSync(join(INTERFACE, ...ou), 'utf8');
  const fichiers = ['modes', 'galerie/compo'].flatMap((d) =>
    readdirSync(join(INTERFACE, d), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(svelte|ts|css)$/.test(f))
      .map((f) => [`${d}/${f}`, lire(d, f)] as const),
  );

  it('la teinte de plus, l’ambre, est celle du générateur et de donnees.json', () => {
    const ambre = /--ambre:\s*(#[0-9a-f]{6});/i.exec(lire('modes', 'teintes.css'))?.[1];
    expect(ambre?.toUpperCase()).toBe(/\nAMBRE = '(#[0-9A-F]{6})'/.exec(GENERATEUR)?.[1]);
    expect(ambre?.toUpperCase()).toBe(compo.teintes.ambre);
    // Chaque piste des planches a une teinte que l'app connaît.
    const feuilles = lire('teintes.css') + lire('composants', 'grille', 'teintes.css') + lire('modes', 'teintes.css');
    for (const p of compo.pistes) expect(feuilles, p.teinte).toContain(`--${p.teinte}:`);
  });

  it('aucune couleur en dur : tout vient des feuilles de teintes', () => {
    for (const [nom, texte] of fichiers) {
      if (nom === 'modes/teintes.css') continue;
      const sans = texte.replaceAll(/\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');
      expect(sans.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [], nom).toEqual([]);
    }
  });

  it('chaque teinte employée existe', () => {
    const feuilles =
      lire('teintes.css') +
      lire('composants', 'composants.css') +
      lire('composants', 'grille', 'teintes.css') +
      lire('modes', 'teintes.css');
    const connues = new Set([...feuilles.matchAll(/--([\w]+):/g)].map((m) => m[1]));
    for (const [nom, texte] of fichiers) {
      const locales = new Set([...texte.matchAll(/style:--([\w]+)=|^\s*--(\w+):/gm)].map((m) => m[1] ?? m[2]));
      for (const [, v] of texte.matchAll(/var\(--([\w]+)\)/g)) {
        expect(connues.has(v) || locales.has(v), `${nom} : --${v ?? ''}`).toBe(true);
      }
    }
  });

  it('aucun texte français écrit dans la fenêtre, une zone ou un tiroir : ils sont dans textes/', () => {
    for (const [nom, texte] of fichiers) {
      if (!nom.startsWith('modes/') || !nom.endsWith('.svelte')) continue;
      const balises = texte.replaceAll(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
      const attributs = [...balises.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"{]+)"/g)].map((m) => m[1]);
      expect(attributs, nom).toEqual([]);
      let fond = 0;
      const sans = [...balises].filter((c) => (c === '{' ? fond++ : c === '}' ? fond-- : fond) === 0 && c !== '{');
      const nus = sans.join('').replaceAll(/<[^>]*>/g, '');
      expect(nus.replaceAll(/[^\p{L}]/gu, ''), nom).toBe('');
    }
  });

  it('un vue.ts n’importe que des types, et exporte VUES_COMPO', () => {
    const vues = fichiers.filter(([nom]) => nom.endsWith('/vue.ts'));
    expect(vues.length).toBeGreaterThanOrEqual(2);
    for (const [nom, texte] of vues) {
      const imports = [...texte.matchAll(/^import\s+(type\s+)?/gm)];
      expect(imports.length, nom).toBeGreaterThan(0);
      for (const m of imports) expect(m[1], `${nom} : un import qui n'est pas « import type »`).toBeDefined();
      expect(texte, nom).toMatch(/^export const VUES_COMPO\b/m);
    }
  });

  it('modes/ n’importe de la fenêtre d’aujourd’hui que ce qu’elle garde, et n’y change rien', () => {
    // La fenêtre d'aujourd'hui ne sait rien de la nouvelle, sauf le menu qui passe de l'une à l'autre.
    for (const d of ['fenetre', 'lieux']) {
      for (const f of readdirSync(join(INTERFACE, d), { recursive: true, encoding: 'utf8' })) {
        if (!/\.(svelte|ts)$/.test(f) || `${d}/${f}` === 'fenetre/commandes.ts') continue;
        expect(lire(d, f), `${d}/${f}`).not.toMatch(/from '[./]*\/(modes|etat\/modes\.svelte)/);
      }
    }
  });
});
