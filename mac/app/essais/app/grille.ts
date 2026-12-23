// De quoi mener la nouvelle fenêtre dans un essai de l'app entière : l'ouvrir devant le vrai moteur (ou le faux) avec
// le morceau des maquettes, passer à la nouvelle interface par le menu Présentation, puis la manier avec ce que
// parcours.ts donne déjà (toucher, touche, regler, lire, sonne, tait, crete, annuler…), qui trouve tout par son
// aria-label. Le mode d'emploi : src/interface/fenetre/LISEZMOI.md, « Dans un essai ».
import { TRANCHES } from '../../src/gen/registre';
import type { Lieu, Mode } from '../../src/interface/etat/lieux.svelte';
import { FENETRE } from '../../src/interface/textes/fenetre';
import type { Projet } from '../../src/modele';
import { morceau } from '../unitaires/morceau';
import { FAUX_MOTEUR } from './lancer';
import { partir, s, type Depart, type Parcours } from './parcours';

export { morceau };

export interface Grille extends Parcours {
  /** Va dans ce lieu par la barre, et attend ce qui s'y montre (le dossier de lieux/). */
  lieu(lieu: Lieu, montre?: string): Promise<void>;
  mode(mode: Mode): Promise<void>;
  /** Choisit une piste dans la boucle : elle a son dock. */
  choisir(tranche: number): Promise<void>;
  /** Ce que la fenêtre dit d'elle : le lieu montré, le mode, la feuille ouverte. */
  ou(): Promise<{ lieu: string; mode: string; feuille: string | null }>;
}

export interface DepartDeGrille extends Omit<Depart, 'projet'> {
  /** Le projet à ouvrir ; sans rien : le morceau des maquettes. null : le projet neuf de l'app. */
  projet?: Projet | null;
  /** Devant le faux moteur (essais/app/faux-moteur.ts) : il parle le protocole mais ne joue rien. Sans projet. */
  faux?: boolean;
}

const FENETRE_LA = `document.documentElement.dataset.interface === 'nouvelle' && document.querySelector('.fenetre.grille') !== null`;

/** Ouvre l'app, son projet, puis la nouvelle fenêtre. */
export async function ouvrirLaGrille(nom: string, depart: DepartDeGrille = {}): Promise<Grille> {
  const { projet, faux = false, env, ...reste } = depart;
  const aOuvrir = faux || projet === null ? undefined : (projet ?? morceau());
  const p = await partir(nom, {
    ...reste,
    interface: 'nouvelle',
    ...(aOuvrir === undefined ? {} : { projet: aOuvrir }),
    env: { ...(faux ? { ATELIER_MOTEUR: FAUX_MOTEUR } : {}), ...env },
  });
  await p.attendre('la nouvelle fenêtre', FENETRE_LA);
  // Sans projet, le départ s'ouvre au lancement : Échap revient à celui de l'app.
  if (aOuvrir === undefined && (await p.app.page(`document.querySelector('[data-feuille="depart"]') !== null`)))
    await p.touche('Escape', {}, '[data-feuille]');
  await p.attendre('aucune feuille', `document.querySelector('[data-feuille]') === null`);
  const g: Grille = {
    ...p,
    lieu: async (lieu, montre = lieu) => {
      await p.app.page(
        `[...document.querySelectorAll('header nav button')].find((b) => b.innerText.trim() === ${s(FENETRE.lieux.noms[lieu])}).click()`,
      );
      await p.attendre(`le lieu ${montre}`, `document.querySelector('.fenetre').dataset.lieu === ${s(montre)}`);
    },
    mode: async (mode) => {
      const rang = mode === 'complet' ? 1 : 0;
      await p.app.page(`document.querySelectorAll('header [role=radiogroup] [role=radio]')[${rang}].click()`);
      await p.attendre(`le mode ${mode}`, `document.querySelector('.fenetre').dataset.mode === ${s(mode)}`);
    },
    choisir: async (tranche) => {
      const piste = TRANCHES[tranche]?.nom ?? '';
      await p.toucher(FENETRE.boucle.choisir(piste));
      await p.attendre(
        `le dock de ${piste}`,
        `document.querySelector('[aria-label=${s(FENETRE.dock.nom(piste))}]') !== null`,
      );
    },
    ou: () =>
      p.app.page(`(() => {
        const f = document.querySelector('.fenetre');
        return { lieu: f.dataset.lieu, mode: f.dataset.mode, feuille: document.querySelector('[data-feuille]')?.dataset.feuille ?? null };
      })()`),
  };
  return g;
}
