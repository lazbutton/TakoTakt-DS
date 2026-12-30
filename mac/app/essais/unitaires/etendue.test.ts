// Les écrans d'aujourd'hui devant un morceau de seize scènes et de cent vingt-huit pas (S730) : ils en montrent ce qu'ils
// montraient, soixante-quatre pas, quatre lettres et huit scènes, et ne mènent rien plus loin. S732 et S733 l'ôteront.
import { describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { dansLEcran, deNorme, montres, PAS_A_L_ECRAN, versNorme } from '../../src/interface/etendue';
import { GrilleDePiste } from '../../src/interface/modes/zones/grille/lois/grille';
import { appliquer, lireProjet, projetNeuf, type Operation } from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';

const p = lireProjet(lireVecteur('projets/v9_seize.atelier'));
const regler = (id: 'motif.longueur' | 'morceau.nb_scenes' | 'motif.octave', valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche: id === 'morceau.nb_scenes' ? 255 : 1, rang: 0, id },
  valeur,
});

describe('ce que montrent les écrans d’avant', () => {
  it('soixante-quatre pas par rangée, la même liste d’une image à l’autre', () => {
    const pas = p.pistes[1]?.pas ?? [];
    expect([pas.length, montres(pas).length]).toEqual([128, PAS_A_L_ECRAN]);
    expect(montres(pas)).toBe(montres(pas));
    expect([new GrilleDePiste(p, 1).pas.length, new GrilleDePiste(p, 4).pas.length]).toEqual([64, 512]);
    // Le rang d'une frappe y est celui de son adresse.
    const kick = new GrilleDePiste(p, 4).pas.flatMap((x, i) => (x.reglages['frappe.actif'] === 1 ? [i] : []));
    expect(kick).toEqual(Array.from({ length: 16 }, (_, k) => 4 * k));
  });

  it('les jauges s’arrêtent où elles s’arrêtaient', () => {
    const [longueur, scenes, octave] = [reglage('motif.longueur'), reglage('morceau.nb_scenes'), reglage('motif.octave')]; // prettier-ignore
    expect([deNorme(longueur, 1), deNorme(scenes, 1), deNorme(octave, 1)]).toEqual([64, 8, octave.max]);
    expect(versNorme(longueur, 64)).toBe(1);
  });

  it('rien de réglé à l’écran ne les dépasse, même dans un ensemble', () => {
    expect(dansLEcran(regler('motif.longueur', 96))).toEqual(regler('motif.longueur', 64));
    const juste = regler('motif.longueur', 48);
    expect(dansLEcran(juste)).toBe(juste);
    const deux: Operation = { op: 'ensemble', nom: 'x', operations: [juste, regler('morceau.nb_scenes', 12)] };
    expect(dansLEcran(deux)).toEqual({ ...deux, operations: [juste, regler('morceau.nb_scenes', 8)] });
    const court: Operation = { op: 'ensemble', nom: 'x', operations: [juste] };
    expect(dansLEcran(court)).toBe(court);
    // Le modèle, lui, les prend.
    expect(appliquer(projetNeuf(''), regler('motif.longueur', 96)).projet.pistes[1]?.motif['motif.longueur']).toBe(96);
  });
});
