// L'éditeur de COMPOSE : ce que joue le bras choisi dans la section choisie. La grille d'une mélodie ou d'une basse, la bande des
// accords, d'un arpège et d'une boucle, les fûts d'un kit et leur énergie ; dessous, les réglages du pas. Ce sont les zones de
// COMPO, dans la boîte de COMPOSE. Entre les deux, une ligne dit de qui est ce motif, et qui change quand on l'écrit (dire.ts).
import { faireJouer, lesSections } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { ECRIRE as T } from '../../../textes/compose-ecrire';
import { ecriture } from '../../compo/etat.svelte';
import { reglages, REGLAGES } from '../../compo/reglages';
import { touche } from '../../compo/touches';
import { zonesDeLaGrille } from '../../compo/zones-grille';
import { KIT_AU_LARGE, zonesDuKit } from '../../compo/zones-kit';
import type { Contexte } from '../../page';
import { bouton, CLAIR, court, largeurMot, lib, MOT } from '../../traits';
import { compose } from '../etat.svelte';
import type { Piece } from '../piece';
import { NOMS } from '../place';
import { texteDe } from './dire';
import { parole } from './parole.svelte';

/** La ligne qui dit, entre la grille et les réglages du pas ; la même au plus court ; ses petites capitales. */
const [LIGNE, COURTE, PETIT] = [14, 6, 1.25] as const;
/** Ce qu'il faut aux réglages du pas pour que huit s'y mettent sans se serrer. */
const AU_LARGE = 496;

/** Dans cette section, le bras joue de nouveau : ce que fait aussi la première note qu'on y pose. */
function rallumer(): void {
  const o = faireJouer(atelier.projet, compose.section, atelier.piste);
  if (o !== null) atelier.faire(o);
}
function laLigneQuiDit(X: Contexte, l: number, h: number, cible: number): void {
  const d = parole.ici;
  if (d === null) return;
  const sections = lesSections(atelier.projet);
  const jouer = d.rallumer ? largeurMot(T.rallumer, PETIT) + 12 : 0;
  const dit = texteDe(
    d,
    (s) => court(sections[s]?.nom ?? '', 24),
    (s) => largeurMot(s, PETIT) <= l - jouer,
  );
  const w = lib(X.E, 0, h / 2 - 3.2, dit, { n: d.fort ? CLAIR : MOT, z: PETIT });
  if (d.rallumer) bouton(X, w + 8, (h - cible) / 2, jouer, cible, T.rallumer, rallumer, { nom: 'rallumer le bras ici', a: 'g', z: PETIT, n: CLAIR }); // prettier-ignore
}

export const piece: Piece = {
  zones({ editeur: e, grille: g, cible }) {
    const { sorte } = ecriture;
    if (e === null || g === null || sorte === null) return [];
    // Ils commencent où commence la ligne ; la banque ouverte, ils prennent toute la largeur.
    const gauche = e.x + NOMS;
    const debut = e.l - NOMS >= AU_LARGE ? gauche : e.x;
    const pas = { x: debut, y: e.y + e.h - REGLAGES, l: e.x + e.l - debut, h: REGLAGES };
    // Un kit passe de peu sous ce qu'il lui faut : elle lui rend alors l'air qui l'entoure, et rien ne se serre.
    const reste = e.h - REGLAGES;
    const h = sorte === 'kit' && reste - LIGNE < KIT_AU_LARGE && reste - COURTE >= KIT_AU_LARGE - 1e-6 ? COURTE : LIGNE;
    const dit = { x: gauche, y: pas.y - h, l: e.x + e.l - gauche, h };
    const ecrit = { x: e.x, y: e.y, l: e.l, h: dit.y - e.y };
    return [
      ...(sorte === 'kit' ? zonesDuKit(ecrit) : zonesDeLaGrille(ecrit)),
      { nom: 'de qui est ce motif', ...dit, air: [4, 0, 4, 0], dessiner: (X, l, h) => laLigneQuiDit(X, l, h, cible) },
      { nom: 'le pas', ...pas, air: [6, 0, 4, 2], dessiner: reglages },
    ];
  },
  touche: (e) => compose.etage === 'notes' && touche(e),
};
