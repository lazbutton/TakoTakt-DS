// TakoTakt Atelier : les fils de calcul restés hors du groupe de travail audio de la carte (fils_du_son). Le son
// peut décrocher, et le moteur ne le dit qu'une fois, à l'ouverture de la carte. Quand tout va bien il ne dit rien :
// c'est donc ici qu'on sait si ce qu'il a dit vaut encore. Cela ne vaut plus :
//
//   - quand l'app choisit une sortie : la carte se rouvre, et le moteur le redira s'il le faut ;
//   - quand le moteur dit une autre carte que celle dont il parlait (un casque débranché, une autre fréquence) ;
//   - quand une sortie refuse de s'ouvrir : il n'y a plus de carte, ou celle d'avant, dont il reparlera ;
//   - quand rien n'a sonné depuis une minute : il ferme la carte, et la rouvrira au prochain son.
//
// Gardé hors de la page (le stockage de session) : une page rechargée le sait encore, le moteur ne le redira pas.
import { ERREURS, type MsgFilsDuSon, type MsgSorties } from '../../gen/protocole';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';
import type { Horloge } from '../../pont/regroupeur';

/** Le moteur ferme la carte après ce repos (REPOS de moteur/src/lien/moteur.cpp). */
export const REPOS = 60_000;
const CLE = 'atelier.fils';

export type Rangement = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Fils = Pick<MsgFilsDuSon, 'fils' | 'hors_groupe'>;

export class FilsDuSon {
  private dits: Fils | null = null;
  /** La carte dont il parlait ; null : pas encore dite. */
  private carte: string | null = null;
  /** Le dernier signe que la carte sert. */
  private vie = 0;
  /** Une horloge reçue la garde ouverte, même en silence. */
  private bat = false;
  private guette = false;
  private lancement: number | null = null;

  /** « change » : ce qu'il y a à montrer, à chaque changement (null : rien). */
  constructor(
    private readonly change: (fils: Fils | null) => void,
    private readonly horloge: Horloge,
    private readonly rangement: Rangement | null,
  ) {}

  /** Un autre moteur, ou plus de moteur. Le même, pour une page rechargée : ce qu'il avait dit vaut encore. */
  changer(lancement: number | null): void {
    this.lancement = lancement;
    this.carte = null;
    this.bat = false;
    this.poser(lancement === null ? null : relire(this.rangement?.getItem(CLE) ?? null, lancement));
  }

  entendre(m: MessageDuMoteur): void {
    switch (m.type) {
      case 'fils_du_son':
        this.carte = null;
        this.poser(m.hors_groupe > 0 ? { fils: m.fils, hors_groupe: m.hors_groupe } : null);
        break;
      case 'sorties': {
        const carte = nommer(m);
        if (this.carte !== null && this.carte !== carte) this.poser(null);
        this.carte = carte;
        break;
      }
      case 'erreur':
        if (m.code === ERREURS.sortie) this.poser(null);
        break;
      case 'horloge_midi':
        this.bat = m.etat > 0;
        this.vie = this.horloge.maintenant();
        break;
      case 'position':
      case 'niveaux':
      case 'voix':
      case 'charge':
        this.vie = this.horloge.maintenant();
        break;
    }
  }

  dire(m: MessageDeLInterface): void {
    if (m.type === 'sortie') this.poser(null);
  }

  private poser(fils: Fils | null): void {
    if (fils === null && this.dits === null) return;
    this.dits = fils;
    if (fils === null) this.rangement?.removeItem(CLE);
    else {
      this.rangement?.setItem(CLE, JSON.stringify({ lancement: this.lancement, ...fils }));
      this.vie = this.horloge.maintenant();
      this.guetter(REPOS);
    }
    this.change(fils);
  }

  /** Voit dans tant de millisecondes si la carte a servi entre-temps. */
  private guetter(ms: number): void {
    if (this.guette) return;
    this.guette = true;
    this.horloge.plusTard(ms, () => {
      this.guette = false;
      if (this.dits === null) return;
      const reste = this.bat ? REPOS : this.vie + REPOS - this.horloge.maintenant();
      if (reste > 0) this.guetter(reste);
      else this.poser(null);
    });
  }
}

const nommer = (m: MsgSorties): string => `${m.id} ${m.frequence} ${m.bloc}`;

function relire(texte: string | null, lancement: number): Fils | null {
  if (texte === null) return null;
  try {
    const v = JSON.parse(texte) as Partial<Record<string, unknown>>;
    if (v['lancement'] !== lancement) return null;
    const [fils, hors] = [v['fils'], v['hors_groupe']];
    return typeof fils === 'number' && typeof hors === 'number' && hors > 0 ? { fils, hors_groupe: hors } : null;
  } catch {
    return null;
  }
}
