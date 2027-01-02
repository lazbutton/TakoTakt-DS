// Un bras d'un morceau qu'on n'ouvre pas, rendu par le moteur : la banque y mesure la note d'un son à soi (S809). Dans un
// processus à part, comme une impression (PRINT) : rien n'en va au morceau ouvert, et ce qui joue continue. Le moteur n'a
// qu'un rendu à la fois, export compris.
import { deBase64, type BoucleImprimee, type Projet } from '../../modele';
import { atelier } from './atelier.svelte';
import { Impressions } from './impressions.svelte';
import { magasin } from './magasin.svelte';

/** Loin de ceux de serre.svelte.ts, qui pose la même question au moteur. */
let jeton = 0x8090_0000;
/** Cette boucle, décodée par le moteur ; null : il n'est pas là. */
function deplier({ trames, tete, octets }: BoucleImprimee): Promise<Int16Array | null> {
  const mien = jeton++;
  return new Promise((rendre) => {
    const finir = (x: Int16Array | null): void => {
      finEcoute();
      finGuet();
      rendre(x);
    };
    const finEcoute = magasin.entendre((r) => {
      if (r.type === 'sample_deplie' && r.jeton === mien) finir(new Int16Array(r.octets.slice().buffer));
    });
    const finGuet = magasin.auChangement(() => finir(null));
    const demande = { type: 'sample_deplier', jeton: mien, canaux: 2, trames, tete, octets: deBase64(octets) } as const;
    if (!magasin.envoyer(demande)) finir(null);
  });
}

/** La boucle de ce bras, effets compris, sans son fader : des entiers de 16 bits à 48 kHz, deux voies entrelacées. null : le
 * moteur est occupé, il n'est pas là, ou rien ne sonne. */
export async function rendreUnBras(projet: Projet, tranche: number): Promise<Int16Array | null> {
  if (!magasin.pret || atelier.impressions.enCours !== null) return null;
  const boucles: BoucleImprimee[] = [];
  const presse = new Impressions({
    projet: () => projet,
    leNotre: () => true,
    envoyer: (m) => magasin.envoyer(m),
    relire: () => null,
    muets: () => [],
    operer: (o) => void (o.op === 'imprimer' && boucles.push(...(o.imprime?.boucles ?? []))),
    jouerSur: () => undefined,
  });
  const fins = [magasin.entendre(presse.prendre), magasin.auChangement(() => presse.moteurNeuf())];
  try {
    const fin = await presse.imprimer(tranche);
    const boucle = boucles[0];
    return fin.ok && boucle !== undefined ? await deplier(boucle) : null;
  } finally {
    for (const f of fins) f();
  }
}
