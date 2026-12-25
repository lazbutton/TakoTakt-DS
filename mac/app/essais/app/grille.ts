// La fenêtre ouverte avec le morceau des planches de la grille (mac/maquettes/grille/) : celui des essais des feuilles,
// du son et des raccords. Les gestes sont ceux de compo.ts, plus le choix d'une piste dans la bande.
import { TRANCHES } from '../../src/gen/registre';
import type { Projet } from '../../src/modele';
import { morceau } from '../unitaires/morceau';
import {
  auDepartDeCompo,
  enCompo,
  ouvrirCompo,
  partoutEnCompo,
  PORTABLE,
  type Compo,
  type DepartDeCompo,
} from './compo';
import { s, type Depart, type Parcours } from './parcours';

export { A_PORTEE, HORS_D_ATTEINTE } from './compo';
export { morceau, partoutEnCompo as partout };

/** Le nom du son de la piste choisie, tel que la zone du son le dit. */
export const NOM_DU_SON = `document.querySelector('section[data-zone="son"] .nom')?.textContent.trim()`;

export type Lieu = 'composer' | 'jouer' | 'sculpter' | 'mixer' | 'accords';

export interface Grille extends Compo {
  /** Mène à ce qui se fait là : Compo, Live, le son en grand, le mixage ou les accords. */
  lieu(lieu: Lieu): Promise<void>;
  /** Choisit une piste dans la bande, par sa tranche ou son nom. */
  choisir(piste: number | string): Promise<void>;
  /** Ouvre la grande feuille des sons, par « Changer » de la zone du son (la piste choisie). */
  changerDeSon(): Promise<void>;
}

export interface DepartDeGrille extends Omit<DepartDeCompo, 'projet'> {
  /** Le projet à ouvrir ; sans rien : le morceau des maquettes. null : le projet neuf de l'app. */
  projet?: Projet | null;
}

const avecLeChoix = (c: Compo): Grille => ({
  ...c,
  lieu: async (lieu) => {
    if (lieu === 'sculpter') return c.tiroir('son');
    await c.app.demander({ faire: 'menu', id: lieu });
    if (lieu === 'mixer')
      await c.attendre('le mixage', `document.querySelector('section[data-tiroir="mixage"]') !== null`);
    else if (lieu === 'accords')
      await c.attendre('les accords', `document.querySelector('section[data-tiroir="accords"]') !== null`);
    else {
      const mode = lieu === 'jouer' ? 'live' : 'compo';
      await c.attendre(
        `le mode ${mode}`,
        `document.querySelector('.fenetre.modes').dataset.mode === ${s(mode)} && document.querySelector('section[data-tiroir]') === null`,
      );
    }
  },
  // « Changer » n'est qu'à Expert (S220).
  changerDeSon: async () => {
    await c.expert(true);
    await c.cliquer('section[data-zone="son"] .changer button');
  },
  choisir: async (piste) => {
    const tranche = typeof piste === 'number' ? piste : TRANCHES.findIndex((t) => t.nom === piste);
    const bouton = `section [data-tranche="${tranche}"] .choisir`;
    await c.cliquer(bouton);
    await c.attendre(`la piste ${tranche} choisie`, `document.querySelector(${s(bouton)}).ariaPressed === 'true'`);
  },
});

/** Les gestes de la fenêtre, sur un parcours déjà parti. */
export const enGrille = (p: Parcours): Grille => avecLeChoix(enCompo(p));

/** L'app telle qu'elle s'ouvre sans projet : au départ. */
export const auDepart = async (nom: string, depart: Omit<Depart, 'projet'> = {}): Promise<Grille> =>
  avecLeChoix(await auDepartDeCompo(nom, depart));

/** Ouvre l'app et son projet. */
export async function ouvrirLaGrille(nom: string, depart: DepartDeGrille = {}): Promise<Grille> {
  const projet = depart.projet === undefined ? morceau() : depart.projet;
  return avecLeChoix(await ouvrirCompo(nom, PORTABLE, { ...depart, projet }));
}
