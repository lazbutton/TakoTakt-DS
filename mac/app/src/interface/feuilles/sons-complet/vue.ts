// La feuille des sons en grand contre grille/SonsComplet.png : la Mélodie du morceau des maquettes, en mode complet,
// « Doux » allumé, le Siffleur écouté, le point de Croiser poussé aux flèches, puis la troisième variation tenue.
// Tout se pose par de vrais clics et de vraies touches dans la feuille.
import type { VueGrille } from '../../fenetre/vues';

/** Attend que ce qui répond au sélecteur soit là et se touche (les variations se font en un instant). */
async function venir(selecteur: string): Promise<HTMLElement> {
  for (let k = 0; k < 200; k++) {
    const e = document.querySelector<HTMLElement & { disabled?: boolean }>(selecteur);
    if (e !== null && e.disabled !== true) return e;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  throw new Error(`rien à toucher : ${selecteur}`);
}

async function toucher(o: { souffler(): Promise<void> }, selecteur: string): Promise<void> {
  (await venir(selecteur)).click();
  await o.souffler();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SonsComplet',
    planche: 'grille/SonsComplet',
    etat: { mode: 'complet', piste: 3, feuille: 'sons-complet', manettes: { apc: true, minilab: true } },
    poser: async (o) => {
      await toucher(o, '[data-caractere="doux"]');
      await toucher(o, '[data-son="solos/siffleur"]');
      // Le point de Croiser à (0,6 ; 0,35) : deux flèches à droite, trois vers le haut.
      const point = await venir('[data-croiser]');
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
        point.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        await o.souffler();
      }
      await toucher(o, '[data-variation="3"]');
    },
    zones: {
      'l’en-tête': { x: 16, y: 66, largeur: 1408, hauteur: 40 },
      'les familles, leur compte et les caractères': {
        x: 16,
        y: 118,
        largeur: 196,
        hauteur: 544,
      },
      'la recherche': { x: 224, y: 118, largeur: 526, hauteur: 56 },
      'les trois premières rangées de tuiles': { x: 224, y: 172, largeur: 526, hauteur: 292 },
      'le son et ses boutons': {
        x: 762,
        y: 118,
        largeur: 662,
        hauteur: 78,
        permis: 0.03,
        raison: 'la planche pousse Garder et Choisir 6 px au-delà de la marge de leur carte ; ici ils y tiennent',
      },
      'la ligne de la carte': { x: 762, y: 196, largeur: 662, hauteur: 20 },
      'la carte des sons': {
        x: 776,
        y: 218,
        largeur: 634,
        hauteur: 424,
        permis: 0.05,
        raison: 'les places sont celles des vrais sons, mesurés ; la planche en sème cent cinquante au hasard',
      },
      Varier: {
        x: 776,
        y: 652,
        largeur: 334,
        hauteur: 201,
        permis: 0.03,
        raison: 'les huit dessins sont ceux des vraies variations du Siffleur, la planche en invente',
      },
      Croiser: {
        x: 1120,
        y: 652,
        largeur: 290,
        hauteur: 201,
        permis: 0.04,
        raison: 'les noms des coins, les parts et la trace du point sont ceux des vrais voisins du Siffleur',
      },
    },
  },
];
