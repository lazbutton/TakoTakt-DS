// TakoTakt Atelier : demander au moteur ce qui vient de passer (S511). Une demande à la fois : une autre remplace celle qui
// attendait. Le mode d'emploi : LISEZMOI.md, « Attraper ».
import { Rassemblee, type Boucle, type PasDeBoucle } from '../../modele';
import { magasin, type Magasin } from './magasin.svelte';

let jeton = 0;
let lacher: (() => void) | null = null;

/** Ce qu'on peut attraper d'un coup, en mesures. Toujours en huit tranches : huit mesures en font une par mesure. */
export type MesuresAAttraper = 1 | 2 | 4 | 8;

/** Les dernières mesures entières de ce qui joue, ou pourquoi il n'y en a pas ; null : le moteur n'est pas là, est tombé
 * entre-temps, ou une autre demande a pris la place de celle-ci. « tranche » : d'une seule piste, ce qu'elle donne au mélange
 * après ses effets et son volume ; sans elle, de tout ce qui joue. */
export function attraperCeQuiVientDePasser(
  mesures: MesuresAAttraper = 2,
  m: Magasin = magasin,
  tranche?: number,
): Promise<Boucle | PasDeBoucle | null> {
  lacher?.();
  const rassemblee = new Rassemblee((jeton = (jeton + 1) % 0x1_0000_0000));
  return new Promise((rendre) => {
    const finir = (r: Boucle | PasDeBoucle | null): void => {
      lacher = null;
      finEcoute();
      finGuet();
      rendre(r);
    };
    const finEcoute = m.entendre((x) => {
      if (x.type !== 'attrapee' && x.type !== 'attrapee_mesure' && x.type !== 'attrapee_son') return;
      const r = rassemblee.prendre(x);
      if (r !== null) finir(r);
    });
    const finGuet = m.auChangement(() => finir(null));
    lacher = () => finir(null);
    const demande =
      tranche === undefined
        ? ({ type: 'attraper', jeton, mesures } as const)
        : ({ type: 'attraper_piste', jeton, mesures, tranche } as const);
    if (!m.envoyer(demande)) finir(null);
  });
}
