// COMPO : ce que joue le bras choisi, et de quoi l'écrire. En haut le dessin de la mesure ; dessous la ligne A B C D ; la
// grille d'une mélodie, d'une basse ou d'un kit, ou la bande de pas des accords, de l'arpège et d'une boucle ; les réglages du pas.
// `compo` de la maquette (outils/maquettes_bureau/source/compo.js). Tout ce qui fait quelque chose est dans ../../compo/.
// La suite d'accords, l'idée et ce que montre le panneau de droite : ../../harmonie/.
import { bande } from '../../compo/bande';
import { leDessin, pasDuDessin } from '../../compo/dessin';
import { ecriture } from '../../compo/etat.svelte';
import { ENERGIE, energie } from '../../compo/energie';
import { grille, hauteurs, NOMS } from '../../compo/grille';
import { grilleDuKit, lesFuts } from '../../compo/kit';
import { ligne, LIGNE } from '../../compo/ligne';
import { reglages, REGLAGES } from '../../compo/reglages';
import { touche } from '../../compo/touches';
import { cote } from '../../harmonie/cote.svelte';
import { suite, SUITE } from '../../harmonie/suite';
import { poserUnDessin } from '../../dessin';
import type { Lieu, Zone } from '../../page';

/** Le dessin, en unités par point de dalle : sa part de la hauteur, entre deux bornes. */
const [PART, PETIT, GRAND] = [0.42, 1.7, 3.1] as const;
/** Celle d'un kit : ses huit lignes et sa rangée de plus passent d'abord. */
const PART_DU_KIT = 0.28;
/** La hauteur de ce qu'on joue en bas (../../bandes/jouer/). */
const JOUER = 54;
/** L'air sous le dessin, sous la ligne, sur les réglages. */
const [SOUS_LUI, SOUS_LA_LIGNE, SUR_LES_REGLAGES] = [6, 4, 10] as const;

export const lieu: Lieu = {
  besoins: () => ({ bras: true, droite: true, bas: JOUER }),
  bas: () => 'jouer',
  // Une boucle n'a pas de son à choisir : elle a son panneau.
  droite: () => (cote.nom === 'son' && ecriture.sorte === 'tranche' ? 'boucle' : cote.nom),
  zones(tout) {
    const b = { ...tout, y: tout.y + SUITE + 8, h: tout.h - SUITE - 8 };
    const laSuite: Zone = {
      nom: 'la suite',
      x: tout.x,
      y: tout.y,
      l: tout.l,
      h: SUITE,
      air: [4, 0, 4, 0],
      dessiner: suite,
    };
    const { sorte } = ecriture;
    const z = Math.min(b.l / 128, Math.max(PETIT, (b.h * (sorte === 'kit' ? PART_DU_KIT : PART)) / 64), GRAND);
    const dessin: Zone = {
      nom: 'le dessin des pas',
      x: b.x + (b.l - 128 * z) / 2,
      y: b.y + 4,
      l: 128 * z,
      h: 64 * z,
      dessiner(X, l, h) {
        poserUnDessin(X, leDessin(), 0, 0, z, { bord: 0 });
        X.cible(0, 0, l, h, {
          nom: 'dessin des pas',
          nue: true,
          faire(g) {
            const k = pasDuDessin(g.x / z);
            if (k === null) return;
            ecriture.toucher(k);
            ecriture.prendre(ecriture.notes.some((x) => x.c === k) ? [k] : []);
          },
        });
      },
    };
    const yl = dessin.y + dessin.h + SOUS_LUI;
    const laLigne: Zone = { nom: 'la ligne', x: b.x, y: yl, l: b.l, h: LIGNE, air: [6, 0, 4, 0], dessiner: ligne };
    if (sorte === null) return [laSuite, dessin, laLigne];
    const yg = yl + LIGNE + SOUS_LA_LIGNE;
    const kit = sorte === 'kit';
    // Les réglages du pas ont la même place pour tous les bras. Au-dessus, sous la grille d'un kit : ce qui le charge et l'allège.
    const yr = b.y + b.h - REGLAGES;
    const ye = yr - 4 - ENERGIE;
    const h = (kit ? ye - 2 : yr - SUR_LES_REGLAGES) - yg;
    const enLignes = sorte === 'note' || sorte === 'degre';
    return [
      laSuite,
      dessin,
      laLigne,
      ...(kit
        ? [
            { nom: 'les fûts', x: b.x, y: yg, l: NOMS, h, air: [4, 0, 0, 0], dessiner: lesFuts } as const,
            { nom: 'la grille', x: b.x + NOMS, y: yg, l: b.l - NOMS, h, air: [0, 1, 2, 1], dessiner: grilleDuKit } as const, // prettier-ignore
            { nom: 'l’énergie', x: b.x, y: ye, l: b.l, h: ENERGIE, air: [6, 1, 4, 2], dessiner: energie } as const,
          ]
        : enLignes
          ? [
              { nom: 'les hauteurs', x: b.x, y: yg, l: NOMS, h, air: [4, 0, 0, 0], dessiner: hauteurs } as const,
              {
                nom: 'la grille',
                x: b.x + NOMS,
                y: yg,
                l: b.l - NOMS,
                h,
                air: [0, 1, 2, 1],
                dessiner: grille,
              } as const,
            ]
          : [{ nom: 'la bande', x: b.x, y: yg, l: b.l, h, air: [1, 1, 2, 1], dessiner: bande } as const]),
      { nom: 'le pas', x: b.x, y: yr, l: b.l, h: REGLAGES, air: [6, 2, 4, 2], dessiner: reglages },
    ];
  },
  touche,
};
