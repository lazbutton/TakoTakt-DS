// Le fil entre l'iPad et l'Atelier : une prise WebSocket, qui se rebranche toute seule. L'adresse est celle d'où vient la
// page ; aucune : c'est la copie que porte l'app de l'iPad, elle attend qu'on lui en trouve une autre.
import { LANGUE, type Nouvelle, type Reponse } from './nouvelle';

/** Entre deux essais, en millisecondes : de plus en plus long, jusqu'au second. */
const ESSAIS = [150, 300, 600, 1200, 2000] as const;
/** Une prise qui ne dit plus rien est perdue, même si personne ne l'a fermée : le Mac s'est endormi, le Wi-Fi est parti. */
const MUETTE = 4000;

export class Lien {
  private prise: WebSocket | null = null;
  private essai = 0;
  private entendue = 0;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly adresse: string,
    private readonly recevoir: (n: Nouvelle, ms: number) => void,
    private readonly perdre: () => void,
    private readonly noter: (texte: string) => void,
  ) {
    setInterval(() => {
      if (this.prise?.readyState === WebSocket.OPEN && performance.now() - this.entendue > MUETTE) this.prise.close();
    }, 1000);
    this.ouvrir();
  }

  dire(r: Reponse): void {
    if (this.prise?.readyState === WebSocket.OPEN) this.prise.send(JSON.stringify(r));
  }

  private ouvrir(): void {
    clearTimeout(this.minuterie);
    if (this.adresse === '') return;
    const p = new WebSocket(`ws://${this.adresse}/fil?langue=${LANGUE}`);
    this.prise = p;
    p.onmessage = (e: MessageEvent<unknown>) => {
      if (this.prise !== p || typeof e.data !== 'string') return;
      const ms = performance.now();
      this.entendue = ms;
      this.essai = 0;
      this.recevoir(JSON.parse(e.data) as Nouvelle, ms);
    };
    p.onopen = () => {
      this.entendue = performance.now();
      this.noter(`fil ouvert : ${this.adresse}`);
    };
    p.onclose = (e) => {
      if (this.prise !== p) return;
      this.noter(`fil fermé : ${e.code}`);
      this.prise = null;
      this.perdre();
      const attente = ESSAIS[Math.min(this.essai++, ESSAIS.length - 1)];
      this.minuterie = setTimeout(() => this.ouvrir(), attente);
    };
  }
}
