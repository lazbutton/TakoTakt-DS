// TakoTakt Atelier : l'entrée de la page d'une coque (mac/build/app/coque/). Elle trouve sa coque, pose le pont sous
// window.atelier, puis charge l'interface, la même que sur le Mac : celle-ci lit window.atelier dès sa première ligne,
// d'où l'ordre.
import { coqueParFil, posteDeLaPage } from '../fil';
import { poser } from '../poser';

/** La version de l'app, écrite à la construction (outils/construire.mjs). */
declare const VERSION_DE_L_APP: string | undefined;

const poste = posteDeLaPage();
if (poste === null) {
  // Ouverte dans un navigateur, sans rien autour : rien à montrer, et de quoi comprendre pourquoi.
  document.body.textContent = 'TakoTakt Atelier: this page needs its app around it.';
} else {
  const { coque, dire } = coqueParFil(poste);
  window.coque = { dire };
  poser(coque, { versionApp: typeof VERSION_DE_L_APP === 'undefined' ? '0.0.0' : VERSION_DE_L_APP });
  await import('../../interface/entree');
}
