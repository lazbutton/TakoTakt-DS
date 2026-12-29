// PLUG-INS : ceux que le moteur a trouvés, par éditeur, où il a cherché, et ceux qu'il a laissés de côté. On n'en pose aucun
// d'ici : c'est dans SOUND.
import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { parEditeur } from '../../../etat/plugins';
import { REGLAGES_DU_BUREAU } from '../../../textes/bureau-reglages';
import type { Contexte } from '../../page';
import { BLANC, bouton, CLAIR, coupe, court, ETEINT, FAIBLE, largeurMot, lib, MOT, mot, trait } from '../../traits';
import { reglages } from './etat.svelte';
import { lignesDe } from './pieces';

const T = REGLAGES_DU_BUREAU.greffons;
const [TETE, RANG, NOM] = [58, 15, 176] as const;
/** « /Library/…/Untel.vst3 » : « Untel ». */
const paquet = (chemin: string): string => chemin.slice(chemin.lastIndexOf('/') + 1).replace(/\.vst3$/i, '');
const net = (s: string): string => court(s, 200);

/** Une ligne de la liste : à gauche un nom, une fois ; à droite, ce qu'il a. « titre » : une partie commence. */
interface Rang {
  readonly nom: string;
  readonly dit: string;
  readonly titre?: boolean;
}
export function rangsDe(l: number): readonly Rang[] {
  const { liste } = atelier.plugins;
  if (liste === null) return [];
  const de = (nom: string, dit: string, entre = ' '): Rang[] =>
    lignesDe(net(dit), l - NOM, 1.5, entre).map((ligne, i) => ({ nom: i === 0 ? net(nom) : '', dit: ligne }));
  const partie = (titre: string, rangs: readonly Rang[]): Rang[] => [{ nom: '', dit: '' }, { nom: titre, dit: '', titre: true }, ...rangs]; // prettier-ignore
  return [
    ...parEditeur(liste.trouves, '', T.autres).flatMap((e) => de(e.nom, e.plugins.map((p) => p.nom).join('  ·  '), '  ·  ')), // prettier-ignore
    ...(liste.refuses.length === 0 ? [] : partie(T.ecartes, liste.refuses.flatMap((r) => de(paquet(r.chemin), r.pourquoi)))), // prettier-ignore
    ...partie(T.dossiers, liste.dossiers.length === 0 ? de('', T.aucunDossier) : liste.dossiers.flatMap((d) => de('', d, '/'))), // prettier-ignore
  ];
}

export function greffons(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { liste, cherche } = atelier.plugins;
  if (!magasin.pret) return void lib(E, 0, 8, REGLAGES_DU_BUREAU.sansMoteur, { z: 1.7, n: MOT });
  const dit =
    liste === null ? T.demande : cherche ? T.cherche(liste.faits, liste.total) : T.trouves(liste.trouves.length);
  mot(E, 0, 6, dit, { n: BLANC, z: 2.4 });
  const w = largeurMot(T.encore, 1.7);
  bouton(X, l - w - 12, 0, w + 12, 28, T.encore, cherche ? null : () => atelier.plugins.chercher(true), { z: 1.7, n: BLANC, a: 'd', marge: 8 }); // prettier-ignore
  lib(E, l, 30, T.encoreAide, { n: FAIBLE, z: 1.25, a: 'd' });

  const rangs = rangsDe(l - 12);
  const tient = Math.max(Math.floor((h - TETE) / RANG), 1);
  reglages.bout = Math.max(rangs.length - tient, 0);
  const debut = Math.min(reglages.haut, reglages.bout);
  for (const [k, r] of rangs.slice(debut, debut + tient).entries()) {
    const y = TETE + k * RANG;
    lib(E, 0, y, coupe(r.nom, NOM - 12, 1.5), { n: r.titre === true ? BLANC : CLAIR });
    lib(E, NOM, y, r.dit, { n: MOT });
  }
  X.cible(-4, TETE - 4, l + 8, h - TETE + 4, { nom: 'la liste des plugins', nue: true, curseur: 'default', molette: (crans) => reglages.defiler(-crans) }); // prettier-ignore
  if (reglages.bout === 0) return;
  const [de, part] = [debut / rangs.length, tient / rangs.length];
  const place = h - TETE;
  trait(E, [[l + 3, TETE + de * place], [l + 3, TETE + (de + part) * place]], ETEINT, { gras: 1.2 }); // prettier-ignore
}
