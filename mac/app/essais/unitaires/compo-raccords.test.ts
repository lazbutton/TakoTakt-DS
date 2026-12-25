// Les raccords (S118), sans écran : ce que les fiches de Compo ont laissé hors de leur dossier.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { poserFil, retirerFil } from '../../src/interface/ecrans/modulation/fils';
import { periode } from '../../src/interface/ecrans/pas/partition';
import { fichiersDesPistes, nomsDesFichiers } from '../../src/interface/feuilles/exporter/plan';
import { montreDuBcr } from '../../src/interface/feuilles/manettes/bcr';
import { Sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin, magasin } from '../../src/interface/etat/magasin.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { ecouter } from '../../src/interface/modes/tiroirs/accords/palette/ecoute';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { nomDeFichier } from '../../src/pont/noms';
import { deNorme, reglage, TRANCHES } from '../../src/gen/registre';
import { appliquer, auMorceau, sorteDe, type Adresse, type Operation, type Projet } from '../../src/modele';
import { morceauCompo } from './compo-morceau';
import { huitPistes, NOM_DE_LA_SEPTIEME } from './compo-raccords-morceau';
import { FausseHorloge } from './horloge';

const faire = (p: Projet, operation: Operation): Projet => appliquer(p, operation).projet;
const regle = (p: Projet, adresse: Adresse, valeur: number): Projet => faire(p, { op: 'regler', adresse, valeur });

describe('l’export piste par piste, à huit pistes', () => {
  const P = huitPistes();

  it('la feuille annonce les huit pistes à leur place, sous les noms du projet, puis les retours', () => {
    expect(fichiersDesPistes(P)).toEqual([
      '1 Accords',
      '2 Basse',
      '3 Arpège',
      '4 Mélodie',
      '5 Batterie',
      '6 Acide',
      '7 Nappe air haute',
      '8 Accords',
      '9 Écho',
      '10 Réverbe',
    ]);
    expect(nomsDesFichiers(P)).toContainEqual({ tranche: 9, nom: '7 Nappe air haute' });
  });

  it('une piste de plus qu’une scène coupe, ou qu’on coupe, n’a pas de fichier', () => {
    const coupee = regle(P, { tranche: 9, rang: 0, id: 'tranche.muet' }, 1);
    expect(fichiersDesPistes(coupee)).not.toContain('7 Nappe air haute');
    let tue = P;
    for (let s = 0; s < 8; s++) tue = regle(tue, auMorceau('scene.piste8', s), 0);
    expect(fichiersDesPistes(tue)).not.toContain('8 Accords');
    expect(fichiersDesPistes(tue)).toContain('7 Nappe air haute');
  });

  it('déplacée, une piste porte le numéro de sa place ; le fichier suit sa tranche', () => {
    const p = faire(P, { op: 'deplacer_piste', tranche: 9, place: 1 });
    expect(fichiersDesPistes(p).slice(0, 2)).toEqual(['1 Nappe air haute', '2 Accords']);
    expect(nomsDesFichiers(p)).toContainEqual({ tranche: 9, nom: '1 Nappe air haute' });
  });

  it('un nom que le système de fichiers refuserait est nettoyé, et le reste tel quel', () => {
    expect(nomDeFichier(NOM_DE_LA_SEPTIEME)).toBe('Nappe air haute');
    expect(nomDeFichier('..caché')).toBe('caché');
    expect(nomDeFichier('a\u0000b\nc')).toBe('a b c');
    expect(nomDeFichier('  Ça, « et » ça  ')).toBe('Ça, « et » ça');
    expect(nomDeFichier('...')).toBe('');
    // 255 octets sous macOS, pas 255 lettres.
    expect(new TextEncoder().encode(nomDeFichier('é'.repeat(200))).length).toBeLessThanOrEqual(200);
    expect(nomDeFichier(nomDeFichier(`${'🎹'.repeat(80)} `))).toBe(nomDeFichier(`${'🎹'.repeat(80)} `));
  });
});

describe('la période du morceau, à huit pistes', () => {
  it('compte le motif des pistes 6 à 8 : sept pas en 1/16 ne se remettent au début qu’avec lui', () => {
    const P = huitPistes();
    for (const tranche of [8, 9, 10]) {
      const p = regle(P, { tranche, rang: 0, id: 'motif.longueur' }, 7);
      // Sept pas de six impulsions : 42.
      expect(periode(p) % 42, `${tranche}`).toBe(0);
    }
  });
});

describe('un son d’une piste de plus', () => {
  const P = huitPistes();
  const garde = (tranche: number) =>
    new Sonotheque({ getItem: () => null, setItem: () => undefined }).sonDeLaPiste(P, tranche);

  it('gardé sans son d’usine, il va dans la famille de sa sorte, et s’écoute à sa note', () => {
    // Une mélodie (tranche 9) et des accords (tranche 10), sans origine : pas des kits.
    expect([garde(9).famille, garde(9).note]).toEqual(['solos', 72]);
    expect([garde(10).famille, garde(10).note]).toEqual(['nappes', 60]);
  });

  it('une basse ou un arpège de plus aussi', () => {
    let p = faire(morceauCompo(), { op: 'ajouter_piste', sorte: 'basse' });
    p = faire(p, { op: 'ajouter_piste', sorte: 'arpege' });
    const s = new Sonotheque({ getItem: () => null, setItem: () => undefined });
    expect([s.sonDeLaPiste(p, 9).famille, s.sonDeLaPiste(p, 9).note]).toEqual(['basses', 36]);
    expect([s.sonDeLaPiste(p, 10).famille, s.sonDeLaPiste(p, 10).note]).toEqual(['claviers', 60]);
  });
});

describe('le titre de la feuille des sons', () => {
  it('dit les cinq premières pistes comme avant, et une autre par son nom', () => {
    expect(SONS_FEUILLE.titre(1, TRANCHES[1]?.nom, false)).toBe('A sound for Bass');
    expect(SONS_FEUILLE.titre(4, TRANCHES[4]?.nom, true)).toBe('A kit for Drums');
    expect(SONS_FEUILLE.titre(9, 'Nappe', false)).toBe('A sound for “Nappe”');
    expect(SONS_FEUILLE.titre(1, 'Grosse', false)).toBe('A sound for “Grosse”');
  });
});

describe('retirer un fil d’une piste de plus, pendant qu’elle sonne', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('ramène d’abord sa quantité à zéro, comme pour les cinq premières : ses voix viennent de « voix_suite »', async () => {
    const h = new FausseHorloge();
    const pont = new FauxPont();
    const m = new Magasin(h);
    const a = new Atelier(m);
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await a.ouvrirImporte(huitPistes());
    const tranche = 9;
    const rang = poserFil(a, tranche, 'lfo2', 'filtre1.coupure', 1) ?? -1;
    expect(rang).toBeGreaterThanOrEqual(0);
    pont.dire([
      { type: 'voix', total: 1, pistes: [0, 0, 0, 0, 0] },
      { type: 'voix_suite', premiere: 8, pistes: [0, 1, 0] },
    ]);
    h.avancer(50);
    retirerFil(a, m, tranche, rang, 2);
    const fil = () => a.projet.pistes[tranche]?.son.fils[rang] ?? null;
    expect(fil()).not.toBeNull();
    vi.advanceTimersByTime(1000);
    expect(fil()).toBeNull();
  });
});

describe('écouter un accord quand la piste des accords n’est plus la première', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sur la piste des accords du projet, où qu’elle soit ; sans elle, sur un instrument qui les jouerait', async () => {
    const pont = new FauxPont();
    const fins = [atelier.brancher(pont), magasin.brancher(pont)];
    /** Les tranches sur lesquelles un accord s’écoute. */
    const ecoutees = async (): Promise<number[]> => {
      pont.lots.length = 0;
      ecouter({ 'accord.fondamentale': 0, 'accord.qualite': 0 });
      await vi.advanceTimersByTimeAsync(2000);
      return [...new Set(pont.envoyes.flatMap((m) => (m.type === 'note' && m.velocite > 0 ? [m.tranche] : [])))];
    };
    try {
      pont.demarrer();
      await vi.advanceTimersByTimeAsync(100);
      expect(await atelier.ouvrirImporte(huitPistes())).toBe(true);
      expect(await ecoutees()).toEqual([0]);
      atelier.faire({ op: 'retirer_piste', tranche: 0 });
      expect(await ecoutees()).toEqual([10]);
      atelier.faire({ op: 'retirer_piste', tranche: 10 });
      const [tranche] = await ecoutees();
      expect(sorteDe(atelier.projet, tranche ?? -1)).toBe('arpege');
    } finally {
      for (const fin of fins) fin();
    }
  });
});

describe('la page BCR32 sur une piste de plus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('montre ses macros à elle, sous sa colonne et sa teinte, pas celles de la batterie', async () => {
    const pont = new FauxPont();
    // Le projet de l'essai d'avant est encore là, pas enregistré : on l'abandonne.
    pont.reponse = 'abandonner';
    const fins = [atelier.brancher(pont), magasin.brancher(pont)];
    try {
      pont.demarrer();
      await vi.advanceTimersByTimeAsync(100);
      expect(await atelier.ouvrirImporte(huitPistes())).toBe(true);
      const valeur = deNorme(reglage('macro.valeur'), 0.75);
      atelier.faire({ op: 'regler', adresse: { tranche: 9, rang: 0, id: 'macro.valeur' }, valeur });
      atelier.choisirPiste(9);
      const montre = montreDuBcr();
      expect(montre.colonne).toBe(6);
      expect(montre.teinte).toBe(atelier.teinteDe(9));
      expect(montre.macros[0]?.place).toBeCloseTo(0.75, 2);
    } finally {
      for (const fin of fins) fin();
    }
  });
});

describe('les modes d’emploi des essais', () => {
  it.each(['app', 'unitaires'])('celui d’essais/%s nomme chaque essai de Compo et chaque aide', (dossier) => {
    const ici = join(import.meta.dirname, '..', dossier);
    const emploi = readFileSync(join(ici, 'LISEZMOI.md'), 'utf8');
    const oublies = readdirSync(ici).filter((n) => /compo.*\.ts$/.test(n) && !emploi.includes(`\`${n}\``));
    expect(oublies).toEqual([]);
  });
});
