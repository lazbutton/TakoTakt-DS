// OPEN : tous les morceaux du téléphone, le plus récent d'abord. La liste défile sous le doigt ; un toucher ouvre, et les
// trois points au bout d'une ligne mènent à ce qu'on fait de ce seul morceau. Celui qui est ouvert est en tête.
//
// Dessous, le dossier que voit aussi le Mac (S651), une ligne, puis d'où viennent ceux qui n'y sont pas : LES_SOURCES.
import { atelier } from '../../../etat/atelier.svelte';
import { etagere } from '../../../etabli/sections/song/etagere.svelte';
import type { Disque } from '../../../etabli/sections/song/lois';
import { pageDesDisques } from '../../../pupitre/pages';
import { SONG as T } from '../../../textes/bras-song';
import { bras } from '../../etat.svelte';
import type { Acte } from '../../feuilles/type/types';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { BLANC, choix, CLAIR, coupe, ETEINT, FAIBLE, grain, lib, MOT, mot, trait } from '../../traits';
import { Defile } from '../defiler.svelte';
import { reprendreDeLaDs } from '../ds';
import { sansCadre } from '../../sound/epure';
import { morceau } from '../etat.svelte';
import { ceQuOnEnSait, laLigneDuDossier } from './dossier';
import { retour } from './fermer';

const [TETE, RANGEE] = [30, 30];
/** Le bas : BACK et les sources ; au-dessus, le dossier partagé, là où l'app peut en avoir un. */
const leBas = (): number => (etagere.pont() === null ? 1 : 2) * RANGEE;
/** Les trois points, au bout d'une ligne. */
const PLUS = 212;

const LES_SOURCES: readonly Acte[] = [
  { mot: T.fichiers, faire: () => void siCaChange(() => etagere.importer()) },
  { mot: T.ds, faire: () => void siCaChange(reprendreDeLaDs) },
];
/** Un morceau est arrivé : la feuille se referme sur lui. */
async function siCaChange(faire: () => Promise<unknown>): Promise<void> {
  const avant = atelier.projet;
  await faire();
  if (atelier.projet !== avant) bras.fermer();
}
const ouvrir = (d: Disque): void => {
  morceau.devant(d.chemin);
  if (etagere.estOuvert) return bras.fermer();
  void siCaChange(() => etagere.ouvrir());
};

const defile = new Defile();
export const laListe: Page = {
  besoins: () => ({ page: TETE + 5 * 30 + leBas(), bande: 0, rail: false }),
  dessiner(X, y, h) {
    const { E } = X;
    const l = etagere.liste;
    const r = Math.max(30, DOIGT / E.s);
    const bas = leBas();
    const [haut, vu] = [y + TETE, h - TETE - bas];
    const passe = defile.dans(l.length * r, vu);
    const de = Math.floor(passe / r);
    for (let i = de; i < Math.min(l.length, Math.ceil((passe + vu) / r)); i++) {
      const d = l[i];
      if (d !== undefined) ligne(X, d, haut + i * r - passe, r, haut, haut + vu);
    }
    // Ce qui dépasse en haut et en bas passe dessous.
    E.vider(0, y, 256, TETE);
    E.vider(0, haut + vu, 256, bas);
    if (l.length * r > vu) {
      const k = vu / (l.length * r);
      trait(E, [[252.5, haut + passe * k], [252.5, haut + (passe + vu) * k]], MOT, { gras: 0.8 }); // prettier-ignore
    }
    for (const [k, nom] of T.tris.entries()) {
      const x = 4 + k * 82.6;
      choix(E, x + 41, y + TETE / 2 - 5, nom, etagere.tri === k, { n: MOT });
      X.cible(x, y, 82.6, TETE, {
        nom: `ordre ${nom}`,
        faire: () => {
          etagere.tri = k;
          defile.recommencer();
        },
      });
    }
    if (bas > RANGEE) laLigneDuDossier(X, y + h - bas, RANGEE);
    retour(X, y + h - RANGEE, RANGEE, LES_SOURCES);
  },
  dessin() {
    const { liste, rang, tri, nomOuvert } = etagere;
    const de = Math.min(Math.max(rang - 7, 0), Math.max(liste.length - 15, 0));
    return { ...pageDesDisques(rang - de, tri, liste.slice(de, de + 15), nomOuvert), sien: sansCadre('disques') };
  },
};

function ligne(X: Contexte, d: Disque, y: number, r: number, haut: number, bas: number): void {
  const { E } = X;
  const m = y + r / 2;
  const ouvert = d.chemin === (atelier.fichier?.chemin ?? null);
  // Ce qui passe sous le bord ne s'écrit pas : le mot du bas y est.
  const tient = (yy: number, hh: number): boolean => yy > haut - hh && yy + 1 < bas;
  if (ouvert) grain(E, 7, m - 3, BLANC, 1.6);
  if (tient(m - 11, 10)) mot(E, 14, m - 11, coupe(d.nom, PLUS - 20, 2), { n: ouvert ? BLANC : CLAIR });
  if (tient(m + 3.5, 6)) lib(E, 14, m + 3.5, ceQuOnEnSait(d), { n: FAIBLE, z: 1.2 });
  for (const k of [-1, 0, 1]) grain(E, 232 + k * 6, m - 2, MOT, 1.1);
  trait(E, [[14, y + r - 0.5], [244, y + r - 0.5]], ETEINT, { gras: 0.4 }); // prettier-ignore
  const [a, b] = [Math.max(y, haut), Math.min(y + r, bas)];
  if (b - a < 2) return;
  const suit = {
    valeur: () => defile.y,
    glisser: (dy: number, v0: number) => defile.mener(v0 + dy),
    lacher: (annule: boolean) => defile.lacher(annule),
  };
  X.cible(0, a, PLUS, b - a, { nom: `morceau ${d.chemin ?? ''}`, faire: () => ouvrir(d), ...suit });
  X.cible(PLUS, a, 256 - PLUS, b - a, {
    nom: `plus ${d.chemin ?? ''}`,
    faire: () => {
      morceau.devant(d.chemin);
      morceau.aller('un');
    },
    ...suit,
  });
}
