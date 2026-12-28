// TakoTakt Atelier : ce que fait la page d'une coque en s'ouvrant (mac/build/app/coque/). Elle trouve sa coque, pose le
// pont sous window.atelier, puis charge l'interface : celle-ci lit window.atelier dès sa première ligne, d'où l'ordre.
// Deux pages s'en servent : index.html, l'établi (entree.ts), et fenetre.html, la fenêtre du Mac (fenetre.ts).
import { coqueParFil, posteDeLaPage } from '../fil';
import { poser } from '../poser';

/** La version de l'app, écrite à la construction (outils/construire.mjs). */
declare const VERSION_DE_L_APP: string | undefined;

/** « interface » : charge celle que la page montre, une fois le pont posé. */
export async function demarrer(interface_: () => Promise<unknown>): Promise<void> {
  const poste = posteDeLaPage();
  if (poste === null) {
    // Ouverte dans un navigateur, sans rien autour : rien à montrer, et de quoi comprendre pourquoi.
    document.body.textContent = 'TakoTakt Atelier: this page needs its app around it.';
    return;
  }
  const { coque, dire } = coqueParFil(poste);
  window.coque = { dire };
  poser(coque, { versionApp: typeof VERSION_DE_L_APP === 'undefined' ? '0.0.0' : VERSION_DE_L_APP });
  await interface_();
}
