// Un seul morceau de la liste, sans l'ouvrir : l'ouvrir, le doubler, l'envoyer, l'ôter après une question.
import { atelier } from '../../../etat/atelier.svelte';
import { etagere } from '../../../etabli/sections/song/etagere.svelte';
import { pageDesDisques } from '../../../pupitre/pages';
import { SONG as T } from '../../../textes/bras-song';
import { bras } from '../../etat.svelte';
import type { Page } from '../../page';
import { BLANC, coupe, FAIBLE, lib, mot } from '../../traits';
import { sansCadre } from '../../sound/epure';
import { morceau } from '../etat.svelte';
import { dessinerLesMots } from '../mots';
import { retour } from './fermer';
import { question } from './morceau';

const [TETE, BAS] = [44, 30];
export const leSeul: Page = {
  besoins: () => ({ page: TETE + 2 * 50 + BAS, bande: 0, rail: false }),
  dessiner(X, y, h) {
    const d = etagere.ici;
    mot(X.E, 14, y + 8, coupe(d.nom, 236, 2.4), { n: BLANC, z: 2.4 });
    if (d.ton !== '-') lib(X.E, 14, y + 27, `${T.bpm(d.tempo)}   ${d.ton}   ${T.minutes(d.minutes)}`, { n: FAIBLE, z: 1.2 }); // prettier-ignore
    const [haut, reste] = [y + TETE, h - TETE - BAS];
    const u = T.un;
    if (morceau.question) question(X, haut, reste);
    else
      dessinerLesMots(X, haut, reste, [
        { mot: u.ouvrir, quoi: '', actes: { faire: () => void ouvrir() } },
        { mot: u.copier, quoi: '', actes: { faire: () => void etagere.doubler().then(() => morceau.aller('ouvrir')) } },
        { mot: u.partager, quoi: '', actes: { faire: () => void etagere.envoyer() } },
        { mot: u.oter, quoi: '', actes: { faire: () => (morceau.question = true) } },
      ]);
    retour(X, y + h - BAS, BAS, [], () => morceau.aller('ouvrir'));
  },
  dessin: () => ({ ...pageDesDisques(0, 0, [etagere.ici], etagere.nomOuvert), sien: sansCadre('disques') }),
};
async function ouvrir(): Promise<void> {
  const avant = atelier.projet;
  await etagere.ouvrir();
  if (atelier.projet !== avant || etagere.estOuvert) bras.fermer();
}
