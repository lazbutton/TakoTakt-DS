// De quoi mener l'écran d'un kit dans un essai de l'app entière (S300) : l'ouvrir devant le vrai moteur avec le morceau
// des planches batterie/…, la batterie choisie, à la taille qu'on veut. Le reste est ce que donne compo.ts (toucher,
// touche, lire, sonne, annuler, photo…).
import { enPlace } from '../../src/interface/modes/zones/fut/noms';
import { ecartSurLaCarte, sonsDuFut } from '../../src/modele';
import { ouvrirCompo, PORTABLE, type Compo, type DepartDeCompo } from './compo';
import { BATTERIE, s } from './parcours';
import { morceauDesFuts } from '../unitaires/futs-morceau';

export { morceauDesFuts };
export { GRAND, MOYEN, PORTABLE } from './compo';

/** Lâché près d'un son, c'est lui qu'on prend : de quoi finir un trait sur la carte d'un fût entre les sons, au plus près
 * de « vers » (en parts de sa largeur et de sa hauteur), la carte faisant « l » sur « h ». */
export function entreLesSons(fut: number, l: number, h: number, vers: readonly [number, number]): [number, number] {
  const libres: [number, number][] = [];
  for (let i = -30; i <= 30; i++)
    for (let j = -30; j <= 30; j++) {
      const [x, y] = [vers[0] + i / 100, vers[1] + j / 100];
      const [px, py] = enPlace(x * l, y * h, l, h);
      if (px < 0 || px > 1 || py < 0 || py > 1) continue;
      if (sonsDuFut(fut).every((son) => ecartSurLaCarte(son, { x: px, y: py }) > 0.055)) libres.push([x, y]);
    }
  const loin = (p: readonly [number, number]): number => Math.hypot(p[0] - vers[0], p[1] - vers[1]);
  const [ici] = libres.sort((a, b) => loin(a) - loin(b));
  if (ici === undefined) throw new Error('aucune place libre sur la carte');
  return ici;
}

export interface Futs extends Compo {
  /** Choisit la piste de cette tranche, dans la bande, et attend. */
  choisirLaPiste(tranche: number): Promise<void>;
  /** De vrais gestes de la souris, au milieu de cet élément : un clic, ou un glissé de (dx, dy). */
  souris(selecteur: string, glisse?: readonly [number, number]): Promise<void>;
  /** Le fût choisi, de 0 à 7 (data-fut-choisi de la fenêtre). */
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
    souris: async (selecteur, glisse = [0, 0]) => {
      await c.attendre(selecteur, `document.querySelector(${s(selecteur)}) !== null`);
      const [x, y] = await c.app.page<[number, number]>(
        `((r) => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector(${s(selecteur)}).getBoundingClientRect())`,
      );
      const envoyer = (type: string, a: number, b: number, buttons: number): Promise<unknown> =>
        c.app.demander({
          faire: 'commande',
          nom: 'Input.dispatchMouseEvent',
          parametres: {
            type,
            x: a,
            y: b,
            button: type === 'mouseMoved' && buttons === 0 ? 'none' : 'left',
            buttons,
            clickCount: 1,
          },
        });
      const [dx, dy] = glisse;
      await envoyer('mouseMoved', x, y, 0);
      await envoyer('mousePressed', x, y, 1);
      if (dx !== 0 || dy !== 0)
        for (let i = 1; i <= 4; i++) await envoyer('mouseMoved', x + (dx * i) / 4, y + (dy * i) / 4, 1);
      await envoyer('mouseReleased', x + dx, y + dy, 0);
    },
    fut: () => c.app.page<number>(`Number(document.querySelector('.fenetre.modes').dataset.futChoisi)`),
  };
  await f.choisirLaPiste(BATTERIE);
  return f;
}
