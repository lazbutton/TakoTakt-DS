// TakoTakt Atelier : demander au moteur ce qui vient de passer (S511). Une demande à la fois : une autre remplace celle qui
// attendait. Le mode d'emploi : LISEZMOI.md, « Attraper ».
import { Rassemblee, type Boucle, type PasDeBoucle } from '../../modele';
import { magasin, type Magasin } from './magasin.svelte';

let jeton = 0;
let lacher: (() => void) | null = null;

/** Les dernières mesures entières de ce qui joue, ou pourquoi il n'y en a pas ; null : le moteur n'est pas là, est tombé
 * entre-temps, ou une autre demande a pris la place de celle-ci. */
export function attraperCeQuiVientDePasser(
  mesures: 1 | 2 = 2,
  m: Magasin = magasin,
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
    if (!m.envoyer({ type: 'attraper', jeton, mesures })) finir(null);
  });
}
