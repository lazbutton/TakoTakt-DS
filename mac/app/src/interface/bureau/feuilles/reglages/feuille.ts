// Les réglages de l'app (S660) : six onglets, DONE. Les planches `mac/maquettes/bureau/reglages.png` et `horloge.png`. Un
// onglet se dessine seul, dans son fichier ; ce qu'il demande au moteur est dans etat.svelte.ts.
import { REGLAGES_DU_BUREAU as T } from '../../../textes/bureau-reglages';
import type { Contexte, Lieu, Zone } from '../../page';
import { BLANC, bouton, mots } from '../../traits';
import { apropos } from './apropos';
import { ecrans } from './ecrans';
import { ONGLETS, reglages, type Onglet } from './etat.svelte';
import { greffons } from './greffons';
import { zonesDeLHorloge } from './horloge';
import { raccourcis } from './raccourcis';
import { son } from './son';

const TETE = 58;
const SEULS: Readonly<Record<Exclude<Onglet, 'horloge'>, (X: Contexte, l: number, h: number) => void>> = {
  son,
  greffons,
  ecrans,
  raccourcis,
  apropos,
};

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  page: () => reglages.onglet,
  zones(b): readonly Zone[] {
    const { onglet } = reglages;
    const dessous = { x: b.x, y: b.y + 8 + TETE, l: b.l, h: b.h - 8 - TETE };
    const tete: Zone = {
      nom: 'les onglets',
      x: b.x,
      y: b.y + 8,
      l: b.l,
      h: 36,
      air: [12, 0, 12, 2],
      dessiner: onglets,
    };
    if (onglet === 'horloge') return [tete, ...zonesDeLHorloge(dessous)];
    return [tete, { nom: `réglages, ${onglet}`, ...dessous, air: [12, 4, 10, 0], dessiner: SEULS[onglet] }];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const sens = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const defile = { ArrowDown: 1, ArrowUp: -1, PageDown: 12, PageUp: -12 }[e.key];
    if (e.key === 'Escape') reglages.fermer();
    else if (sens !== undefined) {
      const o = ONGLETS[ONGLETS.indexOf(reglages.onglet) + sens];
      if (o !== undefined) reglages.montrer(o);
    } else if (defile !== undefined) reglages.defiler(defile);
    else return false;
    return true;
  },
};

function onglets(X: Contexte, l: number, h: number): void {
  mots(X, 0, 0, h, ONGLETS.map((o) => [T.onglets[o], () => reglages.montrer(o), { la: o === reglages.onglet, nom: `onglet ${o}` }]), { ecart: 24, z: 2 }); // prettier-ignore
  bouton(X, l - 60, 0, 60, h, T.fini, () => reglages.fermer(), { a: 'd', z: 2, n: BLANC, marge: 8 });
}
