// Le socle de l'écran d'un kit (mac/PLAN-BATTERIE.md, S300), sans fenêtre : la mise en page contre celle des maquettes,
// le fût choisi et ce qui le change, les zones qui s'échangent quand la piste choisie est un kit, les textes.
// L'app entière : essais/app/futs-socle.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import donnees from '../../../maquettes/batterie/donnees.json';
import type { IdReglage } from '../../src/gen/registre';
import { BATTERIE, ecrireCible, ecrireProjet, Historique, lireProjet, projetNeuf, valeurDe } from '../../src/modele';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { futs, TEINTES_DES_FUTS } from '../../src/interface/etat/futs.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { ZONES, taille, type TailleDesFuts } from '../../src/interface/modes/taille';
import { casesDuFut } from '../../src/interface/modes/zones/futs/lignes/cases';
import { GrilleDePiste } from '../../src/interface/modes/zones/grille/lois/grille';
import { morceauDesFuts } from './futs-morceau';

const INTERFACE = join(import.meta.dirname, '..', '..', 'src', 'interface');

describe('la mise en page d’un kit', () => {
  it.each(donnees.tailles.map((t) => [t.fenetre.join(' × '), t] as const))('à %s, celle des planches', (_, t) => {
    const [w, h] = [t.fenetre[0] ?? 0, t.fenetre[1] ?? 0];
    const dite = (f: TailleDesFuts): unknown => ({
      pad: f.pad,
      ecart_des_lignes: f.ecartDesLignes,
      lignes: { y: f.pas.y, hauteur: f.pas.hauteur },
      numeros_y: f.numerosY,
      loupe: { y: f.pieces.loupe.y, hauteur: f.pieces.loupe.hauteur },
      pied: { y: f.pieces.pied.y, hauteur: f.pieces.pied.hauteur },
    });
    const une = taille(w, h);
    const f = une.futs;
    expect(une.zones.futs).toEqual(t.zone);
    expect(une.zones.fut).toEqual(t.panneau);
    expect({
      marges: f.marges,
      mesures: f.mesures,
      pads_des_futs: f.padsDesFuts,
      pas_x: f.pas.x,
      pas_largeur: f.pas.largeur,
      niveaux: f.niveaux,
      tete: f.pieces.tete.hauteur,
    }).toEqual({
      marges: t.marges,
      mesures: t.mesures,
      pads_des_futs: t.pads_des_futs,
      pas_x: t.pas_x,
      pas_largeur: t.pas_largeur,
      niveaux: t.niveaux,
      tete: t.tete,
    });
    expect(dite(f)).toEqual(t.lignes);
    expect(dite(taille(w, h, { forme: true }).futs)).toEqual(t.forme);
    // Rien ne sort de la zone.
    for (const p of Object.values(f.pieces)) expect(p.y + p.hauteur).toBeLessThanOrEqual(f.dedans[1]);
  });

  it('toute la place va aux pas, et quatre mesures se serrent sur un portable', () => {
    // Une seule mesure sur un 27 pouces : les pas s'élargissent, les niveaux gardent leur largeur.
    const large = taille(2560, 1440, { voir: 1 }).futs;
    expect(large.pad[0]).toBeGreaterThan(90);
    expect(large.niveaux.largeur).toBeLessThan(110);
    const quatre = taille(1440, 900, { voir: 4 }).futs;
    expect(quatre.mesures).toBe(4);
    expect(quatre.pad[0]).toBeGreaterThanOrEqual(8);
    expect(quatre.niveaux.largeur).toBeGreaterThanOrEqual(62);
    expect(quatre.niveaux.x + quatre.niveaux.largeur).toBe(quatre.dedans[0]);
    // La plus petite fenêtre n'en montre que deux, et n'offre pas ce qu'elle ne montrerait pas.
    const petite = taille(1180, 760, { voir: 4 }).futs;
    expect([petite.mesures, petite.possibles]).toEqual([2, [1, 2]]);
  });
});

describe('le fût choisi', () => {
  beforeEach(async () => {
    await atelier.nouveau();
    lieux.choisirPiste(BATTERIE);
    futs.choisir(0);
  });

  it('suit ce qu’on frappe à la main sur la piste choisie, et revient avec le projet', () => {
    futs.onglet = 'kit';
    atelier.jeu.frapper(BATTERIE, 3, 100);
    expect([futs.choisi, futs.onglet]).toEqual([3, 'fut']);
    // Un pad MIDI, même déjà allumé ; un autre kit que celui qu'on regarde ne change rien.
    const jouee = { type: 'note_jouee', tranche: BATTERIE, note: 5, velocite: 90, midi: 1 } as const;
    atelier.jeu.entendre(jouee as Parameters<typeof atelier.jeu.entendre>[0], BATTERIE, true);
    expect(futs.choisi).toBe(5);
    atelier.jeu.entendre({ ...jouee, note: 6 } as Parameters<typeof atelier.jeu.entendre>[0], 8, true);
    expect(futs.choisi).toBe(5);
    expect(atelier.ecran['batterie.fut']).toBe(5);
  });

  it('en choisir un autre lâche la frappe qu’on tenait', () => {
    lieux.tenir({ pas: 4, rangee: 2 });
    futs.choisir(2);
    expect(lieux.pasTenu).not.toBeNull();
    futs.toucher(1);
    expect(lieux.pasTenu).toBeNull();
  });

  it('les épingles se gardent avec le projet', () => {
    futs.epingler(0);
    futs.epingler(7);
    expect(futs.epingles.flatMap((e, f) => (e ? [f] : []))).toEqual([0, 7]);
    futs.epingler(0);
    expect(atelier.ecran['futs.epingles']).toBe(128);
  });
});

describe('les zones d’un kit', () => {
  afterEach(() => {
    modes.posees = [];
    futs.scenes = futs.panneau = false;
    modes.aller('compo');
  });

  it('remplacent celles de tous, une à une, seulement quand elles sont là', async () => {
    await atelier.nouveau();
    lieux.choisirPiste(BATTERIE);
    expect(modes.zones).toEqual(['grille', 'son', 'pistes']);
    modes.posees = ['futs'];
    expect(modes.zones).toEqual(['futs', 'son', 'pistes']);
    modes.posees = ZONES;
    expect(modes.zones).toEqual(['futs', 'fut', 'pistes']);
    lieux.choisirPiste(0);
    expect(modes.zones).toEqual(['grille', 'son', 'pistes']);
    modes.aller('live');
    expect(modes.zones).toEqual(['scenes', 'live', 'pistes']);
    futs.scenes = true;
    expect(modes.zones).toEqual(['scenes-futs', 'live', 'pistes']);
    futs.panneau = true;
    expect(modes.zones).toEqual(['scenes-futs', 'live-futs', 'pistes']);
  });
});

describe('les règles du plan', () => {
  it('chaque fût a une teinte nommée, qui existe', () => {
    const css = readFileSync(join(INTERFACE, 'modes', 'teintes.css'), 'utf8');
    for (const t of TEINTES_DES_FUTS) expect(css).toMatch(new RegExp(`--${t}: #[0-9a-f]{6};`));
  });

  it('un texte de la batterie est en anglais ; une clé d’aide commence par « futs- » et n’est prise qu’une fois', async () => {
    const prises = new Map<string, string>();
    const dits = (v: unknown): string[] => {
      if (typeof v === 'string') return [v];
      if (typeof v === 'object' && v !== null) return Object.values(v).flatMap(dits);
      return [];
    };
    for (const f of readdirSync(join(INTERFACE, 'textes')).filter((n) => /^futs(-[\w-]+)?\.ts$/.test(n))) {
      const module = (await import(join(INTERFACE, 'textes', f))) as { AIDE?: Record<string, string> };
      for (const t of dits(module)) expect(t, `${f} : ${t}`).not.toMatch(/[àâçéèêëîïôùûüœ«»]/i);
      for (const cle of Object.keys(module.AIDE ?? {})) {
        expect(cle, f).toMatch(/^futs-[a-z0-9-]+$/);
        expect(prises.get(cle), `la clé d'aide « ${cle} » de ${f}`).toBeUndefined();
        prises.set(cle, f);
      }
    }
  });
});

describe('le morceau des planches', () => {
  it('s’écrit, se relit, et dit ce que dit donnees.json', () => {
    const p = lireProjet(ecrireProjet(morceauDesFuts()));
    const a = (id: IdReglage, rang = 0): number => valeurDe(p, { tranche: BATTERIE, rang, id });
    expect(donnees.futs.map((_, f) => a('fut_jeu.longueur', f))).toEqual([0, 0, 16, 0, 0, 0, 12, 16]);
    expect(a('frappe.roulement', 2 * 64 + 11)).toBe(3);
    expect(a('frappe.chance', 6 * 64 + 7)).toBe(75);
    expect(p.pistes[BATTERIE]?.son.nom).toBe('Béton');
    expect(p.morceau.scenes.slice(0, 6).map((s) => s.nom)).toEqual(donnees.scenes.map((s) => s.nom));
  });
});

describe('les cases d’une ligne', () => {
  it('le point citron : un verrou du fût lui-même, pas celui d’un autre', () => {
    const TOM = 5;
    const verrou = (cible: string): boolean => {
      const h = new Historique(projetNeuf(''), false);
      const rang = TOM * 64;
      h.faire({ op: 'regler', adresse: { tranche: BATTERIE, rang, id: 'frappe.actif' }, valeur: 1 });
      h.faire({ op: 'verrouiller', tranche: BATTERIE, pas: rang, cible, valeur: 3 });
      return casesDuFut(new GrilleDePiste(h.projet, BATTERIE), TOM, 0, 16, 100, null)[0]?.verrou === true;
    };
    expect(verrou(ecrireCible('fut_huit.accord', TOM))).toBe(true);
    expect(verrou(ecrireCible('fut_huit.accord', 0))).toBe(false);
  });
});
