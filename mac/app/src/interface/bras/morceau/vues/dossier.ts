// Le dossier que les appareils partagent (S651, contrats/DOSSIER.md) : la ligne d'OPEN, et sa vue, où l'on en change et où
// l'on y renonce. Rien ne s'y décide ici : c'est l'étagère de l'établi, et le sélecteur du système.
import { etagere } from '../../../etabli/sections/song/etagere.svelte';
import { nomDuDisque, type Disque } from '../../../etabli/sections/song/lois';
import { pageDesDisques } from '../../../pupitre/pages';
import { SONG as T } from '../../../textes/bras-song';
import { ETABLI_SONG } from '../../../textes/etabli-song';
import type { Contexte, Page } from '../../page';
import { sansCadre } from '../../sound/epure';
import { BLANC, CLAIR, coupe, ETEINT, FAIBLE, lib, mot, trait } from '../../traits';
import { morceau } from '../etat.svelte';
import { dessinerLesMots } from '../mots';
import { retour } from './fermer';

const D = T.dossier;
/** Son nom, comme les lettres des dessins savent l'écrire. */
const enLettres = (nom: string): string => nomDuDisque(nom, 40);

/** Sous le nom d'un morceau : ce qu'on en a lu, s'il est au Mac aussi, s'il est encore dans iCloud. */
export function ceQuOnEnSait(d: Disque): string {
  const lu =
    d.ton === ETABLI_SONG.dansICloud
      ? [T.dansICloud]
      : // Pas encore lu, ou il ne se lit pas.
        d.ton === '-'
        ? []
        : [T.bpm(d.tempo), d.ton, T.minutes(d.minutes)];
  return [...lu, ...(d.partage ? [T.partage] : [])].join('   ');
}

/** Pas choisi, un toucher ouvre le sélecteur ; choisi ou perdu, sa vue. */
export function laLigneDuDossier(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const { commun } = etagere;
  const [m, r] = [y + h / 2 - 5, y + h / 2 - 2];
  trait(E, [[14, y + 0.5], [244, y + 0.5]], ETEINT, { gras: 0.4 }); // prettier-ignore
  const [dit, quoi] =
    commun === null
      ? D.choisir
      : commun.perdu
        ? [D.perdu(enLettres(commun.nom)), D.rechoisir]
        : [enLettres(commun.nom), D.gere];
  mot(E, 14, m, coupe(dit, 140, 2), { n: commun?.perdu === true ? BLANC : CLAIR });
  lib(E, 244, r, quoi, { n: FAIBLE, z: 1.2, a: 'd' });
  X.cible(0, y, 256, h, {
    nom: 'dossier partagé',
    faire: () => (commun === null ? void etagere.partager() : morceau.aller('dossier')),
  });
}

const [TETE, BAS] = [44, 30];
export const leDossier: Page = {
  besoins: () => ({ page: TETE + 2 * 44 + BAS, bande: 0, rail: false }),
  dessiner(X, y, h) {
    // Laissé, on est déjà revenu à la liste ; le temps d'une image, il n'a plus de nom.
    const { nom: tel, perdu } = etagere.commun ?? { nom: '', perdu: false };
    const nom = enLettres(tel);
    mot(X.E, 14, y + 8, coupe(perdu ? D.perdu(nom) : nom, 236, 2.4), { n: BLANC, z: 2.4 });
    lib(X.E, 14, y + 27, perdu ? D.ditPerdu : D.dit, { n: FAIBLE, z: 1.2 });
    const versLaListe = (faire: () => Promise<void>) => (): void =>
      void faire().then(() => {
        if (morceau.vue === 'dossier') morceau.aller('ouvrir');
      });
    const [autre, laisser] = [perdu ? D.reprendre : D.changer, D.laisser];
    dessinerLesMots(
      X,
      y + TETE,
      h - TETE - BAS,
      [
        { mot: autre[0], quoi: autre[1], actes: { faire: versLaListe(() => etagere.partager()) } },
        { mot: laisser[0], quoi: laisser[1], actes: { faire: versLaListe(() => etagere.nePlusPartager()) } },
      ],
      1,
    );
    retour(X, y + h - BAS, BAS, [], () => morceau.aller('ouvrir'));
  },
  dessin() {
    // Ses morceaux, et eux seuls.
    const la = etagere.liste.filter((d) => d.partage).slice(0, 15);
    return {
      ...pageDesDisques(0, 0, la.length === 0 ? [etagere.ici] : la, etagere.nomOuvert),
      sien: sansCadre('disques'),
    };
  },
};
