// Choisir un effet, sous la chaîne : les nôtres, une rangée par famille, chacun avec son dessin ; les plugins de ce Mac
// (greffons.ts), quand il y en a. Taper cherche dans ce qu'on voit, Entrée prend le premier, Échap referme.
import type { Projet } from '../../../modele';
import { appliquer } from '../../../modele';
import { pageDeLaPlace } from '../../etabli/pieces/chaine/pages';
import { neuf, poser } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import type { Page } from '../../pupitre/pages';
import { EFFETS_COURTS } from '../../textes/bras-sound';
import { SOUND as T } from '../../textes/bureau-sound';
import { taper } from '../banque/liste';
import { poserUnDessin } from '../dessin';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, bouton, CLAIR, couleurDuBras, FAIBLE, lib, MOT, mot, mots, trait, voile } from '../traits';
import { FAMILLES, type Famille } from './effets';
import { son } from './etat.svelte';
import { lesGreffons } from './greffons';

const [TETE, NOM] = [30, 58];
/** Ce que prend un nom d'effet sous son dessin. */
const SOUS = 15;
const RANGEES = Object.keys(FAMILLES) as readonly Famille[];
const COLONNES = Math.max(...Object.values(FAMILLES).map((l) => l.length));

const nomDe = (sorte: string): string => (EFFETS_COURTS[sorte]?.[0] ?? sorte).toUpperCase();
/** Ce qu'on a tapé s'y trouve ; rien de tapé : tous. */
const convient = (sorte: string): boolean => nomDe(sorte).includes(son.cherche.trim().toUpperCase());
const lesPlugins = (): boolean => son.choix === 'synthe' || (son.rayon === 'plugins' && lesGreffons() !== null);

/** Chaque effet tel qu'il est neuf, sur un morceau à part : son dessin se lit là. */
let vitrine: { readonly tranche: number; readonly pages: ReadonlyMap<string, Page | null> } | null = null;
function pageDe(p: Projet, sorte: string): Page | null {
  const { piste: tranche } = atelier;
  if (vitrine?.tranche !== tranche)
    vitrine = {
      tranche,
      pages: new Map(
        Object.values(FAMILLES)
          .flat()
          .map((x) => {
            const q = appliquer(p, poser(tranche, 0, neuf(tranche, x))).projet;
            const page = pageDeLaPlace(q, tranche, 0);
            return [x, page === null ? null : { ...page, molette: -1, etat: (_, d) => page.etat(q, d) }];
          }),
      ),
    };
  return vitrine.pages.get(sorte) ?? null;
}

export function leChoix(b: Boite): readonly Zone[] {
  const corps = { ...b, y: b.y + TETE + 8, h: b.h - TETE - 8 };
  const tete: Zone = { nom: 'choisir', ...b, h: TETE, air: [13, 0, 8, 4], dessiner: laTete };
  const quoi = son.choix === 'synthe' ? 'synthe' : 'effet';
  return [tete, ...(lesPlugins() ? (lesGreffons()?.liste(corps, quoi) ?? []) : lesFamilles(corps))];
}

function laTete(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const teinte = couleurDuBras(bureau.place);
  const m = h / 2;
  if (son.choix === 'synthe') mot(E, 0, m - 5, T.synthes, { n: BLANC });
  else if (lesGreffons() === null) mot(E, 0, m - 5, T.effets, { n: BLANC });
  else {
    const vers = (rayon: typeof son.rayon) => () => (son.rayon = rayon);
    mots(
      X,
      0,
      0,
      h,
      [
        [T.effets, vers('effets'), { la: !lesPlugins() }],
        [T.plugins, vers('plugins'), { la: lesPlugins() }],
      ],
      { z: 2, teinte, n: MOT, ecart: 24 },
    );
  }
  const x = l - 184;
  const w = lib(E, x, m - 3.5, son.cherche === '' ? T.chercher : son.cherche, { n: son.cherche === '' ? FAIBLE : BLANC }); // prettier-ignore
  trait(E, [[x, m + 10], [x + 110, m + 10]], son.cherche === '' ? 3 : CLAIR, { gras: 0.7 }); // prettier-ignore
  if (son.cherche !== '') trait(E, [[x + w + 3, m - 6], [x + w + 3, m + 6]], BLANC, { gras: 1 }); // prettier-ignore
  bouton(X, l - 58, 0, 58, h, T.annuler, () => son.fermer(), { a: 'd' });
}

const lesFamilles = (b: Boite): readonly Zone[] => {
  const r = b.h / RANGEES.length;
  return RANGEES.map((famille, k) => ({
    nom: `effets ${famille}`,
    ...b,
    y: b.y + k * r,
    h: r,
    dessiner: (X, l, h) => laFamille(X, l, h, famille),
  }));
};
function laFamille(X: Contexte, l: number, h: number, famille: Famille): void {
  const { E } = X;
  const w = (l - NOM) / COLONNES;
  const z = Math.min(0.72, (w - 14) / 128, (h - SOUS - 6) / 64);
  const ceux = FAMILLES[famille];
  const y = (h - 64 * z - SOUS) / 2;
  lib(E, 0, y + 32 * z - 3.5, T.familles[famille], { n: ceux.some(convient) ? MOT : FAIBLE });
  for (const [k, sorte] of ceux.entries()) {
    const cx = NOM + (k + 0.5) * w;
    const oui = convient(sorte);
    const page = pageDe(atelier.projet, sorte);
    voile(E, oui ? 0.8 : 0.2, () => {
      if (page !== null) poserUnDessin(X, page, cx - 64 * z, y, z, { bord: 0, muet: true, fige: true });
    });
    lib(E, cx, y + 64 * z + 4, nomDe(sorte), { a: 'c', n: oui ? CLAIR : FAIBLE, z: 1.35 });
    if (oui) X.cible(cx - w / 2 + 2, 1, w - 4, h - 2, { nom: `prendre ${sorte}`, faire: () => son.prendre(sorte) });
  }
}

/** Le clavier, tant qu'on choisit ; vrai : la touche est prise. */
export function toucheDuChoix(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  if (e.key === 'Escape') {
    if (son.cherche === '') son.fermer();
    else son.cherche = '';
    return true;
  }
  if (e.key === 'Enter') {
    if (lesPlugins()) lesGreffons()?.premier?.(son.choix === 'synthe' ? 'synthe' : 'effet');
    else {
      const premier = son.cherche.trim() === '' ? undefined : RANGEES.flatMap((f) => FAMILLES[f]).find(convient);
      if (premier !== undefined) son.prendre(premier);
    }
    return true;
  }
  const s = taper(son.cherche, e.key);
  if (s === null) return false;
  son.cherche = s;
  return true;
}
