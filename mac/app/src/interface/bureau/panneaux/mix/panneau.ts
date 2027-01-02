// La tranche choisie de MIX, à droite : son dessin, ses réglages, ses effets. Un bras, un retour ou ce qui sort : ce que
// chacun a de réglages est dans ../../mix/reglages.ts.
import { nomDeLaPiste } from '../../../../modele';
import { poserLeRetour, sePose, rangDuRetour } from '../../../etabli/sections/mix/retours';
import { atelier } from '../../../etat/atelier.svelte';
import { sonEntendu } from '../../../etat/vues';
import { MIX as T } from '../../../textes/bureau-mix';
import { poserUnDessin } from '../../dessin';
import { effetsEnLigne } from '../../effets/enLigne';
import { bureau } from '../../etat.svelte';
import { ouvrirLExport } from '../../feuilles/export/etat.svelte';
import { estAMix, GENERAL } from '../../mix/chaine';
import { mix } from '../../mix/etat.svelte';
import { etapeDe } from '../../sound/etapes';
import { son } from '../../sound/etat.svelte';
import { deLaTranche, estUnBus, estUnRetour, leBallon } from '../../mix/reglages';
import type { Contexte, Panneau } from '../../page';
import { BLANC, bouton, coupe, couleurDuBras, court, FAIBLE, largeurMot, lib, mot, type Teinte } from '../../traits';
import { poserLeDessin } from '../reglage/dessin';
import { nomme } from '../reglage/groupe';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../reglage/place';

const NOM = 26;
const LIGNES = SOUS + NOM + 4;
const EFFETS = LIGNES + 2 * RANG + 12;
const SORTIR = 34;
const SORTES = { 5: 'echo', 6: 'reverbe' } as const;

const teinteDe = (t: number): Teinte | null => {
  const place = t >= 5 && t <= GENERAL ? null : atelier.placeDe(t);
  return place === null || place === undefined ? null : couleurDuBras(place);
};

export const panneau: Panneau = {
  zones: (b) => [
    { ...b, nom: 'mix, le dessin', h: SOUS, dessiner: leDessin },
    { ...b, nom: 'mix, le nom', y: b.y + SOUS, h: NOM, dessiner: leNom },
    { ...b, nom: 'mix, les réglages', y: b.y + LIGNES, h: 2 * RANG, dessiner: lesReglages },
    { ...b, nom: 'mix, les effets', y: b.y + EFFETS, h: b.h - EFFETS - 4, dessiner: lesEffets },
  ],
};

function leDessin(X: Contexte): void {
  const t = mix.choisie;
  const p = atelier.projet;
  const g = deLaTranche(t);
  // Tant qu'on n'y règle rien, ce qui sort est un ballon sous son plafond.
  if (t === GENERAL && nomme(g, p, bureau.croix) === null) poserUnDessin(X, leBallon(p), MARGE, DESSIN, ZOOM);
  else poserLeDessin(X, MARGE, DESSIN, ZOOM, p, g);
}
function leNom({ E }: Contexte, l: number): void {
  const t = mix.choisie;
  const p = atelier.projet;
  const nom = t === GENERAL ? T.tout : estUnRetour(t) ? T.retours[t] : nomDeLaPiste(p, t);
  // En entier : la lettre rétrécit pour un nom long.
  const entier = court(nom, 24);
  const z = Math.min(2, 150 / Math.max(largeurMot(entier, 1), 1));
  const w = mot(E, 12, NOM / 2 - 2.5 * z, entier, { n: BLANC, z });
  if (p.pistes[t] !== undefined) lib(E, 22 + w, NOM / 2 - 3, coupe(court(sonEntendu(p, t), 24), l - w - 34, 1.35), { n: FAIBLE, z: 1.35 }); // prettier-ignore
}
function lesReglages(X: Contexte, _: number, h: number): void {
  const t = mix.choisie;
  // Un morceau d'avant peut n'avoir ni écho ni réverbe dans son retour : on lui en propose un.
  if (estUnRetour(t) && rangDuRetour(atelier.projet, SORTES[t]) === null) {
    const r = SORTES[t];
    bouton(X, 12, (h - RANG) / 2 + RANG / 2, 140, 30, T.ajouterLeRetour[t], sePose(atelier.projet, r) ? () => poserLeRetour(r) : null, { a: 'g', n: BLANC }); // prettier-ignore
  }
  const g = deLaTranche(t);
  poserLesLignes(X, MARGE, 0, g.lire(atelier.projet), g, { teinte: teinteDe(t) });
}
/** Cet effet dans tout le son, à la place des notes de COMPOSE, d'un bras, d'un retour ou de ce qui sort ; null : en choisir un de plus. */
function ouvrirDansSound(place: number | null): void {
  const t = mix.choisie;
  if (estUnBus(t)) son.ouvrirLeBus(t);
  else if (!son.ouvrir()) return;
  if (place === null) son.choisir('ajouter');
  else son.aller(etapeDe(place));
}
function lesEffets(X: Contexte, _: number, h: number): void {
  const t = mix.choisie;
  const bas = t === GENERAL ? SORTIR : 0;
  X.dans(MARGE, 0, (Y) =>
    effetsEnLigne(Y, t, LARGE, h - bas, {
      teinte: teinteDe(t),
      ouvrir: ouvrirDansSound,
      sauf: estAMix,
    }),
  );
  if (t === GENERAL) bouton(X, 8, h - SORTIR, 150, SORTIR, T.exporter, ouvrirLExport, { a: 'g', n: BLANC });
}
