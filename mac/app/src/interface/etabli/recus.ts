// L'établi prend le fichier que le système lui donne (« Ouvrir avec », S411) : un morceau touché dans Fichiers, reçu par
// AirDrop ou d'une autre app. C'est à toute la page, pas à une section : entree.ts le branche après l'atelier.
//
// Au plus court, sans écran à lui (les morceaux du dossier sont à SONG, S442) :
//   un `.atelier`   s'ouvre à la place du morceau ouvert, qui s'enregistre d'abord s'il a changé ;
//   un `.sds`       est relu par le moteur et s'ouvre comme un morceau neuf, sans passer par une feuille d'import ;
//   autre chose     n'ouvre rien.
// Ce qui échoue se dit par atelier.annoncer, comme dans la fenêtre du Mac (etat/recus.ts, dont ceci est le pendant).
import { ErreurProjet, importerProjet } from '../../modele';
import type { Pont } from '../../pont/api';
import { atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { COQUE } from '../textes/coque';
import { RECUS } from '../textes/recus';

/** Suit les fichiers que le système donne à l'app ; rend de quoi ne plus suivre. */
export function prendreLesFichiers(pont: Pont): () => void {
  let enCours = false;
  let encore = false;

  const echouer = (raison: keyof typeof COQUE.fichiers, detail: string): void => {
    console.warn(`${raison} : ${detail}`);
    atelier.annoncer(raison === 'refuse' ? RECUS.autre : COQUE.fichiers[raison], true);
  };

  /** Un projet de la DS : le moteur le relit, et il s'ouvre comme un morceau importé, qui s'enregistrera tout seul. */
  async function reprendre(chemin: string): Promise<void> {
    const relu = await pont.ds.importer(chemin);
    if (!relu.ok) return echouer(relu.raison, relu.detail);
    try {
      await atelier.ouvrirImporte(importerProjet(relu.projet, relu.sds, relu.sons));
    } catch (e) {
      if (!(e instanceof ErreurProjet)) throw e;
      echouer('illisible', e.message);
    }
  }

  async function unFichier(): Promise<void> {
    const sorte = await pont.fichiers.prendreRecu();
    if (sorte === null) return;
    if (sorte === 'autre') return atelier.annoncer(RECUS.autre, true);
    // Un morceau prend la place de celui qui est ouvert ; un .sds aussi, et c'est la reprise qui le demande.
    if (sorte === 'atelier' && !(await atelier.peutPartir())) return;
    const recu = await pont.fichiers.lireRecu();
    if (!recu.ok) return echouer(recu.raison, recu.detail);
    if (recu.sorte === 'sds') {
      const [fichier] = recu.dossier.fichiers;
      if (fichier !== undefined) await reprendre(fichier.chemin);
    } else if (!atelier.ouvrirLe(recu)) {
      return;
    }
    // Ce qui était ouvert à la place des écrans cacherait le morceau qui arrive.
    etabli.fermer();
  }

  /** Un fichier à la fois : celui qui arrive pendant qu'on en ouvre un attend son tour. */
  async function recevoir(): Promise<void> {
    encore = true;
    if (enCours) return;
    enCours = true;
    try {
      while (encore) {
        encore = false;
        await unFichier();
      }
    } finally {
      enCours = false;
    }
  }

  const fin = pont.fichiers.suivreRecus(() => void recevoir());
  // Celui qui a lancé l'app attend peut-être déjà : on le demande sans être prévenu.
  void recevoir();
  return fin;
}
