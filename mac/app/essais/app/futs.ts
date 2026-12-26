// De quoi mener l'écran d'un kit dans un essai de l'app entière (S300) : l'ouvrir devant le vrai moteur avec le morceau
// des planches batterie/…, la batterie choisie, à la taille qu'on veut. Le reste est ce que donne compo.ts (toucher,
// touche, lire, sonne, annuler, photo…).
import { ouvrirCompo, PORTABLE, type Compo, type DepartDeCompo } from './compo';
import { BATTERIE, s } from './parcours';
import { morceauDesFuts } from '../unitaires/futs-morceau';

export { morceauDesFuts };
export { GRAND, MOYEN, PORTABLE } from './compo';

export interface Futs extends Compo {
  /** Choisit la piste de cette tranche, dans la bande, et attend. */
  choisirLaPiste(tranche: number): Promise<void>;
  /** Le fût choisi, celui que garde l'app avec le projet ; lu sur la ligne qui le dit (data-fut-choisi de la fenêtre). */
  fut(): Promise<number>;
}

export async function ouvrirFuts(
  nom: string,
  taille: readonly [number, number] = PORTABLE,
  depart: DepartDeCompo = {},
): Promise<Futs> {
  const c = await ouvrirCompo(nom, taille, { projet: morceauDesFuts(), ...depart });
  const f: Futs = {
    ...c,
    choisirLaPiste: async (tranche) => {
      const bouton = `section [data-tranche="${tranche}"] .choisir`;
      await c.cliquer(bouton);
      await c.attendre(`la piste ${tranche} choisie`, `document.querySelector(${s(bouton)}).ariaPressed === 'true'`);
    },
    fut: () => c.app.page<number>(`Number(document.querySelector('.fenetre.modes').dataset.futChoisi)`),
  };
  await f.choisirLaPiste(BATTERIE);
  return f;
}
