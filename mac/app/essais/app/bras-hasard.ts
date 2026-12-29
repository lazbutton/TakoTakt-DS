// Des gestes au hasard sur une page de l'iPhone debout, dans la page, sur tout ce qui s'y touche (S521, S522). Ce qu'ils ont
// cassé : les erreurs de la console, et ce que le moteur ou la page ont écrit au journal.
import { TIRAGE } from '../tirage';
import type { BrasOuverts } from './bras';
import { ETAT } from './bras';

export interface Bilan {
  readonly gestes: number;
  readonly erreurs: string[];
  /** Le calcul d'une image, en moyenne, en ms. */
  readonly ms: number;
}
/** « loin » : les cibles qu'on évite ; « ailleurs » : ce qui ramène à la page quand un geste en est sorti. */
export const auHasard = (
  b: BrasOuverts,
  onglet: string,
  tranche: number,
  combien: number,
  graine = Number(process.env['BRAS_GRAINE'] ?? 7),
  /** La feuille qu'on essaie, au-dessus de cette page ; null : la page. */
  feuille: string | null = null,
): Promise<Bilan> =>
  b.page<Bilan>(`(async () => {
    const B = ${ETAT}, e = B.ecran, erreurs = [];
    const dire = console.error; console.error = (...x) => { erreurs.push(x.map(String).join(' ')); };
    const h = (${TIRAGE})(${graine});
    const image = () => new Promise((ok) => requestAnimationFrame(ok));
    const [de, avant] = [e.images, e.cout];
    const LOIN = /^onglet|^LIVE|^lecture|^bras|^un bras/;
    let gestes = 0;
    while (gestes < ${combien}) {
      for (let k = 0; k < 8; k++, gestes++) {
        try {
          const la = e.cibles.filter((q) => !LOIN.test(q.nom)); const q = la[Math.floor(h() * la.length)];
          if (!q) break;
          const id = 1 + Math.floor(h() * 3); let [x, y] = [q.x + h() * q.l, q.y + h() * q.h];
          e.doigts.poser(id, x, y);
          for (let i = Math.floor(h() * 5); i > 0; i--) { x += (h() - 0.5) * 120; y += (h() - 0.5) * 90; e.doigts.bouger(id, x, y); }
          if (h() < 0.9) e.doigts.lever(id, h() < 0.1);
        } catch (x) { erreurs.push(String(x?.stack ?? x)); }
      }
      await image();
      // Revenue, la page se redessine : jusque-là, ce qui se touche est à l'autre.
      if (B.bras.onglet !== '${onglet}' || B.bras.feuille !== ${JSON.stringify(feuille)}) {
        B.bras.aller('${onglet}'); if (${JSON.stringify(feuille)} !== null) B.bras.ouvrir(${JSON.stringify(feuille)}); for (let i = 0; i < 3; i++) await image(); }
      if (gestes % 400 === 0) B.atelier.basculerLecture();
      if (gestes % 200 === 0 && B.atelier.piste !== ${tranche}) B.bras.choisir(${tranche});
    }
    e.doigts.toutLever(); if (B.atelier.joue) B.atelier.basculerLecture(); await image(); console.error = dire;
    return { gestes, erreurs: [...new Set(erreurs)].slice(0, 10), ms: (e.cout - avant) / (e.images - de) };
  })()`);

/** Les pistes, le morceau, les retours et le général, clés rangées : une annulation les rend dans un autre ordre. */
export const morceau = (b: BrasOuverts): Promise<string> =>
  b.page(`JSON.stringify(['pistes', 'morceau', 'retours', 'general'].map((x) => ${ETAT}.atelier.projet[x]), (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
