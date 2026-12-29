// Ce que montre la page MIDI : ce qui est branché, en numéros. Le nom d'un port est celui de sa machine : il ne se montre
// pas, une entrée s'allume quand on y touche. Un contrôleur qui a plusieurs ports ne fait qu'une ligne.
//
// Le moteur dit d'où vient un bouton, pas d'où vient une note : une touche n'allume son clavier que s'il est seul à jouer.
import type { EntreeMidi } from '../../../../gen/protocole';
import { APPAREILS, reconnaitre, type NomAppareil } from '../../../../modele/manettes';
import type { MessageDuMoteur } from '../../../../pont/api';
import { atelier } from '../../../etat/atelier.svelte';
import { manettes } from '../../../etat/manettes.svelte';

/** Combien de temps une entrée reste allumée, en ms. */
const LUEUR = 400;

export interface Entree {
  readonly ids: readonly string[];
  /** Un contrôleur que l'app connaît ; null : des touches. */
  readonly appareil: NomAppareil | null;
  /** Des touches : ce que le moteur en dit. */
  readonly e: EntreeMidi;
  readonly sert: boolean;
}

/** De quel contrôleur est ce port. Le clavier en a que l'app ne prend pas (son DIN, son mode MCU) : ils sont à lui aussi. */
const deLAppareil = (nom: string): NomAppareil | null =>
  reconnaitre(nom)?.appareil ?? (/^mini ?lab ?3(?!\d)/i.test(nom) ? 'minilab' : null);

/** Les contrôleurs d'abord, puis les claviers, dans l'ordre du Mac. */
export function entreesDe(l: readonly EntreeMidi[], utilise: (a: NomAppareil) => boolean): readonly Entree[] {
  const de = (e: EntreeMidi): NomAppareil | null => (e.reseau === 0 ? deLAppareil(e.nom) : null);
  const siens = APPAREILS.flatMap((appareil): Entree[] => {
    const la = l.filter((e) => de(e) === appareil);
    const [e] = la;
    return e === undefined ? [] : [{ ids: la.map((x) => x.id), appareil, e, sert: utilise(appareil) && la.some((x) => x.active !== 0) }]; // prettier-ignore
  });
  return [...siens, ...l.filter((e) => de(e) === null).map((e) => ({ ids: [e.id], appareil: null, e, sert: e.active !== 0 }))]; // prettier-ignore
}

class Midi {
  /** Ce qu'on vient de toucher. */
  private allumees = $state.raw<readonly string[]>([]);
  private readonly minuteries = new Map<string, ReturnType<typeof setTimeout>>();

  readonly entrees = $derived(entreesDe(atelier.claviers.ports?.entrees ?? [], (a) => manettes.utilise(a)));
  luit(x: Entree): boolean {
    return x.ids.some((id) => this.allumees.includes(id));
  }

  basculer(x: Entree): void {
    if (x.appareil !== null) manettes.utiliser(x.appareil, !x.sert);
    // Une entrée coupée dans la fenêtre d'avant ne dirait rien, même servie.
    if (x.appareil === null || !x.sert)
      for (const e of atelier.claviers.ports?.entrees ?? [])
        if (x.ids.includes(e.id) && (e.active !== 0) === x.sert) atelier.claviers.regler(e, { active: !x.sert });
  }

  /** L'horloge du morceau part là ; vide : nulle part. */
  envoyer(id: string): void {
    const adresse = { tranche: 255, rang: 0, id: 'morceau.envoi_horloge' } as const;
    if (id !== '') atelier.claviers.choisirSortie(id);
    if ((atelier.valeur(adresse) !== 0) !== (id !== '')) atelier.regler(adresse, id === '' ? 0 : 1);
  }

  /** Tant que la page est là. */
  ecouter(): () => void {
    const fin = atelier.magasin.entendre((m) => this.entendre(m));
    return () => {
      fin();
      atelier.claviers.apprendre(null);
      for (const t of this.minuteries.values()) clearTimeout(t);
      this.minuteries.clear();
      this.allumees = [];
    };
  }
  private entendre(m: MessageDuMoteur): void {
    if (m.type === 'surface_midi' || m.type === 'controle_midi') this.allumer(m.entree);
    if (m.type !== 'note_jouee' || m.midi !== 1 || m.velocite === 0) return;
    const quiJouent = this.entrees.filter((x) => x.sert && x.appareil !== 'apc');
    const [seul] = quiJouent;
    if (seul !== undefined && quiJouent.length === 1) this.allumer(seul.ids[0] ?? '');
  }
  private allumer(id: string): void {
    clearTimeout(this.minuteries.get(id));
    if (!this.allumees.includes(id)) this.allumees = [...this.allumees, id];
    this.minuteries.set(
      id,
      setTimeout(() => (this.allumees = this.allumees.filter((x) => x !== id)), LUEUR),
    );
  }
}
export const midi = new Midi();
