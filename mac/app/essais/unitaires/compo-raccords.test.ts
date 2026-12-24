// Les raccords (S118), sans écran : ce que les fiches de Compo ont laissé hors de leur dossier.
import { describe, expect, it } from 'vitest';

import { periode } from '../../src/interface/ecrans/pas/partition';
import { fichiersDesPistes, nomsDesFichiers } from '../../src/interface/feuilles/exporter/plan';
import { nomDeFichier } from '../../src/pont/noms';
import { appliquer, auMorceau, type Adresse, type Operation, type Projet } from '../../src/modele';
import { huitPistes, NOM_DE_LA_SEPTIEME } from './compo-raccords-morceau';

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
