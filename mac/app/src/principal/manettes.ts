// TakoTakt Atelier : éteindre les contrôleurs avant de partir. La page allume leurs pads (etat/manettes.svelte.ts), mais
// quand l'app se ferme le moteur s'arrête, et la page avec lui, sans qu'elle ait son mot à dire : c'est donc le
// processus principal qui leur dit adieu. Il ne parle qu'aux ports à qui la page a parlé : jamais à un appareil dont on
// ne se sert pas.
import type { MessageVersMoteur } from '../gen/protocole';
import { ADIEU, reconnaitre } from '../modele/manettes';
import type { MessageDuMoteur } from '../pont/api';

export class Adieux {
  private readonly parles = new Set<string>();
  private noms = new Map<string, string>();

  /** Ce que la page envoie au moteur. */
  readonly envoyes = (messages: readonly MessageVersMoteur[]): void => {
    for (const m of messages) if (m.type === 'midi_envoyer') this.parles.add(m.id);
  };
  /** Ce que dit le moteur : les ports branchés. */
  readonly recu = (m: MessageDuMoteur): void => {
    if (m.type === 'midi_ports') this.noms = new Map(m.sorties.map((s) => [s.id, s.nom]));
  };
  /** Le dernier mot à chaque contrôleur encore branché. */
  readonly messages = (): MessageVersMoteur[] =>
    [...this.parles].flatMap((id) => {
      const appareil = reconnaitre(this.noms.get(id) ?? '')?.appareil;
      if (appareil === undefined) return [];
      return [{ type: 'midi_envoyer' as const, id, messages: Uint8Array.from(ADIEU[appareil].flat()) }];
    });
}
