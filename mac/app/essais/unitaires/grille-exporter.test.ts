// Exporter, sans écran (S70) : les durées dites d'avance, les fichiers qu'écriront les pistes, ce qui part au moteur,
// les chemins montrés, et ce que l'atelier demande à l'app.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { formatsPour } from '../../src/interface/feuilles/exporter/format.svelte';
import {
  CHOIX,
  demandeDe,
  dureeDeLaBoucle,
  dureeDite,
  fichiersDesPistes,
  montrer,
  nomPropose,
} from '../../src/interface/feuilles/exporter/plan';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FINE } from '../../src/gen/registre';
import { appliquer, auMorceau, type Adresse, type Projet } from '../../src/modele';
import type { DemandeExport } from '../../src/pont/api';
import { FausseHorloge } from './horloge';
import { morceau } from './morceau';

const DEMO = morceau();
const regle = (p: Projet, adresse: Adresse, valeur: number): Projet =>
  appliquer(p, { op: 'regler', adresse, valeur }).projet;
const tranche = (p: Projet, t: number, id: 'tranche.muet' | 'tranche.solo', v: number): Projet =>
  regle(p, { tranche: t, rang: 0, id }, v);
const UNE = `${FINE}s`;

describe('les durées dites d’avance', () => {
  it('le morceau des maquettes : 72 mesures à 124, la boucle quatre', () => {
    expect(dureeDite(DEMO, 'morceau')).toBe('2 min 19');
    expect(dureeDite(DEMO, 'boucle')).toBe(`7.7${UNE}`);
    expect(dureeDeLaBoucle(DEMO)).toBeCloseTo((4 * 240) / 124, 9);
    expect(dureeDite(DEMO, 'pistes')).toBe(`${fichiersDesPistes(DEMO).length} × 2 min 19`);
  });

  it('suivent le tempo et les scènes', () => {
    const lent = regle(DEMO, auMorceau('morceau.tempo'), 62);
    expect(dureeDite(lent, 'morceau')).toBe('4 min 38');
    expect(dureeDite(lent, 'boucle')).toBe(`15.4${UNE}`);
    // Une seule scène de huit mesures : 15.48 s, et le point des secondes.
    const courte = regle(DEMO, auMorceau('morceau.nb_scenes'), 1);
    expect(dureeDite(courte, 'morceau')).toBe(`15.4${UNE}`);
  });

  it('se tronquent comme à Jouer, sans jamais écrire 60 secondes', () => {
    expect(EXPORTER.duree(59.99)).toBe(`59.9${UNE}`);
    expect(EXPORTER.duree(60)).toBe('1 min 00');
    expect(EXPORTER.duree(139.35)).toBe('2 min 19');
  });
});

describe('les fichiers des pistes', () => {
  const TOUS = fichiersDesPistes(DEMO);

  it('portent les noms du moteur, les cinq pistes d’abord, les retours ensuite', () => {
    expect(TOUS.slice(0, 5)).toEqual(['1 Accords', '2 Basse', '3 Arpège', '4 Mélodie', '5 Batterie']);
    for (const f of TOUS.slice(5)) expect(['6 Écho', '7 Réverbe']).toContain(f);
  });

  it('une piste coupée n’a pas le sien, une écoute seule n’en laisse qu’une', () => {
    const coupee = tranche(DEMO, 1, 'tranche.muet', 1);
    expect(fichiersDesPistes(coupee)).not.toContain('2 Basse');
    const seule = tranche(DEMO, 1, 'tranche.solo', 1);
    expect(fichiersDesPistes(seule).filter((f) => /^[1-5] /.test(f))).toEqual(['2 Basse']);
  });

  it('une piste qu’aucune scène ne joue n’a pas le sien', () => {
    let p = DEMO;
    for (let s = 0; s < 8; s++) p = regle(p, auMorceau('scene.arpege', s), 0);
    expect(fichiersDesPistes(p)).not.toContain('3 Arpège');
  });

  it('sans envoi, aucun retour ; un envoi de fût donne le sien', () => {
    let p = DEMO;
    for (let t = 0; t < 5; t++) {
      p = regle(p, { tranche: t, rang: 0, id: 'tranche.envoi_echo' }, 0);
      p = regle(p, { tranche: t, rang: 0, id: 'tranche.envoi_reverbe' }, 0);
    }
    for (let f = 0; f < 8; f++) {
      p = regle(p, { tranche: 4, rang: f, id: 'fut_couleur.echo' }, 0);
      p = regle(p, { tranche: 4, rang: f, id: 'fut_couleur.reverbe' }, 0);
    }
    expect(fichiersDesPistes(p)).toEqual(TOUS.slice(0, 5));
    const fut = regle(p, { tranche: 4, rang: 0, id: 'fut_couleur.echo' }, 30);
    expect(fichiersDesPistes(fut)).toEqual([...TOUS.slice(0, 5), '6 Écho']);
    // Un retour coupé n'écrit rien.
    const retourCoupe = regle(fut, { tranche: 5, rang: 0, id: 'tranche.muet' }, 1);
    expect(fichiersDesPistes(retourCoupe)).toEqual(TOUS.slice(0, 5));
  });

  it('un retour écouté seul ne laisse que lui, et les pistes seules avec lui', () => {
    const seul = tranche(DEMO, 6, 'tranche.solo', 1);
    expect(fichiersDesPistes(seul)).toEqual(['7 Réverbe']);
    expect(fichiersDesPistes(tranche(seul, 6, 'tranche.muet', 1))).toEqual(['7 Réverbe']);
    expect(fichiersDesPistes(tranche(seul, 3, 'tranche.solo', 1))).toEqual(['4 Mélodie', '7 Réverbe']);
  });

  it('un fût isolé ne laisse que la batterie, même coupé, même sans scène ; sans frappe, rien', () => {
    let p = regle(DEMO, { tranche: 4, rang: 0, id: 'fut_jeu.solo' }, 1);
    p = regle(p, { tranche: 4, rang: 0, id: 'fut_jeu.muet' }, 1);
    for (let s = 0; s < 8; s++) p = regle(p, auMorceau('scene.fut1', s), 0);
    expect(fichiersDesPistes(p).filter((f) => /^[1-5] /.test(f))).toEqual(['5 Batterie']);
    let vide = p;
    for (let k = 0; k < 64; k++) vide = regle(vide, { tranche: 4, rang: k, id: 'frappe.actif' }, 0);
    expect(fichiersDesPistes(vide)).toEqual([]);
  });
});

describe('ce qui part au moteur', () => {
  const demande = (choix: (typeof CHOIX)[number]): ReturnType<typeof demandeDe> =>
    demandeDe({ choix, format: 1, frequence: 44_100 }, 'Démo', '/x/Démo.wav');
  const commun = { nom: 'Démo', format: 1, frequence: 44_100, chemin: '/x/Démo.wav' };

  it('le morceau et les pistes déroulent, la boucle prend ses quatre mesures', () => {
    expect(demande('morceau')).toEqual({ quoi: 'morceau', choix: { ...commun, deroule: true } });
    expect(demande('pistes')).toEqual({ quoi: 'pistes', choix: { ...commun, deroule: true } });
    expect(demande('boucle')).toEqual({ quoi: 'morceau', choix: { ...commun, mesures: 4 } });
  });

  it('propose le titre, et le dit pour la boucle', () => {
    expect([nomPropose('morceau', 'Démo'), nomPropose('pistes', 'Démo'), nomPropose('boucle', 'Démo')]).toEqual([
      'Démo',
      'Démo',
      EXPORTER.nomDeLaBoucle('Démo'),
    ]);
  });
});

describe('les formats montrés', () => {
  const noms = (...x: Parameters<typeof formatsPour>): string[] => formatsPour(...x).map((f) => f.nom);

  it('les deux de la planche ; le 32 bits avec les pistes, ou une fois choisi', () => {
    for (const choix of ['morceau', 'boucle'] as const) {
      expect(noms(choix, 0)).toEqual(['WAV 24 bits', 'WAV 16 bits']);
      expect(noms(choix, 2)).toEqual(['WAV 24 bits', 'WAV 16 bits']);
      expect(noms(choix, 1)).toEqual(['WAV 24 bits', 'WAV 16 bits', 'WAV 32 bits']);
    }
    expect(noms('pistes', 0)).toEqual(['WAV 24 bits', 'WAV 16 bits', 'WAV 32 bits']);
  });
});

describe('un chemin montré', () => {
  it.each([
    ['/Users/x/Music/TakoTakt/Démo.wav', 'Music › TakoTakt › Démo.wav'],
    ['/Users/x/Desktop/Démo', 'Desktop › Démo'],
    ['/Volumes/Disque/sons/Démo.wav', 'Disque › sons › Démo.wav'],
    ['/Users/x/Documents/a/b/c/Démo.wav', 'Documents › … › c › Démo.wav'],
    ['/tmp/Démo.wav', 'tmp › Démo.wav'],
  ])('%s → %s', (chemin, dit) => {
    expect(montrer(chemin)).toBe(dit);
  });
});

describe('l’atelier', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  async function monter(): Promise<{ a: Atelier; pont: FauxPont }> {
    const h = new FausseHorloge();
    const pont = new FauxPont();
    const m = new Magasin(h);
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    return { a, pont };
  }

  it('passe la demande de la feuille, un export à la fois, et dit si c’est parti', async () => {
    const { a, pont } = await monter();
    const demandes: DemandeExport[] = [];
    pont.fichiers.exporter = (d) => {
      demandes.push(d);
      return Promise.resolve({ ok: true, chemin: d.chemin ?? '/x' });
    };
    await a.ouvrirImporte(DEMO);
    const d = demandeDe({ choix: 'pistes', format: 0, frequence: 48_000 }, 'Démo', '/x/Démo');
    expect(await a.exporter(d.quoi, d.choix)).toBe(true);
    expect(demandes).toEqual([
      { nom: 'Démo', quoi: 1, format: 0, frequence: 48_000, mesures: 0, deroule: true, chemin: '/x/Démo' },
    ]);
    expect(await a.exporter()).toBe(false);
    expect(demandes).toHaveLength(1);
    pont.dire([{ type: 'export_fini', ok: 1, chemin: '/x/Démo', texte: '' }]);
    expect(a.exporte).toBe(false);
  });

  it('rend le chemin que l’app propose, et rien quand on renonce', async () => {
    const { a, pont } = await monter();
    expect(await a.destination({ nom: 'Démo', quoi: 0, changer: false })).toBe('/Users/moi/Music/TakoTakt/Démo.wav');
    pont.fichiers.destination = () => Promise.resolve({ ok: false, raison: 'annule', detail: '' });
    expect(await a.destination({ nom: 'Démo', quoi: 0, changer: true })).toBeNull();
    expect(a.annonce).toBeNull();
    pont.fichiers.destination = () => Promise.resolve({ ok: false, raison: 'carte_ds', detail: '/Volumes/R4' });
    expect(await a.destination({ nom: 'Démo', quoi: 0, changer: true })).toBeNull();
    expect(a.annonce?.erreur).toBe(true);
  });
});
