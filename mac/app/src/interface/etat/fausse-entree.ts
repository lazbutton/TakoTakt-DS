// TakoTakt Atelier : une fausse entrée son, pour jouer une prise sans moteur ni micro (essais unitaires, galerie, captures).
// Elle répond aux messages 57230 à 57235 comme le moteur ; FauxPont en a une (`pont.entree`). Le temps n'y passe que quand on
// le dit : passer(secondes).
//
// Le vrai moteur lancé sans son (--sans-son, les essais de essais/app) n'a pas besoin d'elle : son entrée est un câble qui
// ramène ce que l'app joue.
import type { EntreeSon } from '../../gen/protocole.ts';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api.ts';

const MORCEAU = 1 << 16;
const FREQUENCE = 48_000;

interface EnCours {
  readonly jeton: number;
  /** Ce qu'elle attend encore ; 0 : elle s'enregistre. */
  attend: 'son' | 'barre' | null;
  readonly mesures: number;
  readonly duree: number;
  secondes: number;
}

export class FausseEntree {
  /** Ce qui est branché. */
  liste: EntreeSon[] = [
    { id: 'micro', nom: 'Microphone', canaux: 1, frequences: [44_100, 48_000] },
    { id: 'carte', nom: 'Interface', canaux: 2, frequences: [44_100, 48_000, 96_000] },
  ];
  /** Ce qu'on y joue : la crête d'un la de 220 Hz. Au-dessus du seuil, il fait partir une prise qui attend un son. */
  son = 0.5;
  /** Le morceau : son tempo, et les noires d'ici la prochaine barre ; null : il ne joue pas. */
  tempo = 120;
  barre: number | null = 1;
  /** Pourquoi la prochaine ne s'ouvrira pas (entree_ouverte.pourquoi) ; 0 : elle s'ouvre. */
  refus = 0;
  ouverte: EntreeSon | null = null;
  private prise: EnCours | null = null;

  constructor(private readonly dire: (lot: MessageDuMoteur[]) => void) {}

  /** Un message de l'interface. Rend ce que le moteur y répond ; les autres messages ne sont pas pour elle. */
  recu(m: MessageDeLInterface): MessageDuMoteur[] {
    switch (m.type) {
      case 'entrees_lire':
        return [{ type: 'entrees', liste: this.liste, id: this.ouverte?.id ?? this.liste[0]?.id ?? '' }];
      case 'entree_ouvrir': {
        const e = m.id === '' ? this.liste[0] : this.liste.find((x) => x.id === m.id);
        if (this.refus !== 0 || e === undefined) return [this.fermee(this.refus === 0 ? 2 : this.refus)];
        this.ouverte = e;
        return [
          {
            type: 'entree_ouverte',
            ouverte: 1,
            pourquoi: 0,
            id: e.id,
            nom: e.nom,
            frequence: FREQUENCE,
            canaux: Math.min(e.canaux, 2),
            retard: 12,
            texte: '',
          },
        ];
      }
      case 'entree_fermer':
        return [...this.finir(), this.fermee(0)];
      case 'entree_prendre': {
        if (this.ouverte === null) return [this.suite(m.jeton, 3)];
        const duree = (m.mesures * 4 * 60) / this.tempo;
        this.prise = {
          jeton: m.jeton,
          attend: m.depart === 1 ? 'son' : m.depart === 2 ? 'barre' : null,
          mesures: m.mesures,
          duree,
          secondes: 0,
        };
        return [this.ou(this.prise)];
      }
      case 'entree_arreter': {
        const p = this.prise;
        if (p?.jeton !== m.jeton) return [];
        if (p.attend === null) return this.finir();
        this.prise = null;
        return [this.suite(m.jeton, 3)];
      }
      case 'entree_oublier':
        if (this.prise?.jeton === m.jeton) this.prise = null;
        return [];
      default:
        return [];
    }
  }

  /** Le temps passe : le niveau, le départ qu'elle attendait, ce qui s'enregistre, et la fin d'une prise comptée. */
  passer(secondes: number): void {
    if (this.ouverte === null) return;
    const lot: MessageDuMoteur[] = [{ type: 'entree_niveau', gauche: this.son, droite: this.son }];
    const p = this.prise;
    let reste = secondes;
    if (p?.attend === 'son' && this.son > 0) p.attend = null;
    if (this.barre !== null) {
      const ici = (this.barre * 60) / this.tempo;
      if (p?.attend === 'barre') {
        if (reste >= ici) {
          p.attend = null;
          reste -= ici;
        } else reste = 0;
      }
      // Quatre noires plus loin, la suivante.
      this.barre = 4 - (((secondes * this.tempo) / 60 - this.barre + 4) % 4);
    }
    if (p?.attend === null) {
      p.secondes += reste;
      if (p.duree > 0 && p.secondes >= p.duree) p.secondes = p.duree;
      lot.push(...(p.secondes === p.duree && p.duree > 0 ? this.finir() : [this.ou(p)]));
    } else if (p !== null) lot.push(this.ou(p));
    this.dire(lot);
  }

  /** L'app d'un téléphone passe derrière : le moteur s'endort, et n'écoute plus. */
  endormir(): void {
    this.dire([...this.finir(), this.fermee(0)]);
  }

  /** On la débranche : une prise en route s'arrête, et reste. */
  debrancher(): void {
    const fin = this.finir();
    this.liste = this.liste.filter((e) => e !== this.ouverte);
    this.dire([...fin, this.fermee(3)]);
  }

  private fermee(pourquoi: number): MessageDuMoteur {
    this.ouverte = null;
    return {
      type: 'entree_ouverte',
      ouverte: 0,
      pourquoi,
      id: '',
      nom: '',
      frequence: 0,
      canaux: 0,
      retard: 0,
      texte: '',
    };
  }
  private suite(jeton: number, etat: number, secondes = 0, duree = 0, reste = 0): MessageDuMoteur {
    return { type: 'entree_suite', jeton, etat, reste, secondes, duree };
  }
  private ou(p: EnCours): MessageDuMoteur {
    return this.suite(p.jeton, p.attend === null ? 1 : 0, p.secondes, p.duree, this.barre ?? -1);
  }

  private finir(): MessageDuMoteur[] {
    const p = this.prise;
    this.prise = null;
    if (p === null) return [];
    if (p.attend !== null || p.secondes <= 0) return [this.suite(p.jeton, 3)];
    const canaux = Math.min(this.ouverte?.canaux ?? 1, 2);
    const trames = Math.round(p.secondes * FREQUENCE);
    const octets = new Uint8Array(trames * canaux * 3);
    const v = new DataView(octets.buffer);
    for (let i = 0; i < trames; i++) {
      const x = Math.round(this.son * Math.sin((2 * Math.PI * 220 * i) / FREQUENCE) * 0x7f_ffff);
      for (let c = 0; c < canaux; c++) {
        v.setUint16((i * canaux + c) * 3, x & 0xffff, true);
        v.setUint8((i * canaux + c) * 3 + 2, (x >> 16) & 0xff);
      }
    }
    const lot: MessageDuMoteur[] = [
      this.suite(p.jeton, 2, p.secondes, p.duree),
      {
        type: 'entree_prise',
        jeton: p.jeton,
        canaux,
        frequence: FREQUENCE,
        trames,
        mesures: p.duree > 0 && p.secondes >= p.duree ? p.mesures : 0,
        tempo: this.tempo,
        noire: this.barre === null ? -1 : 0,
        crete: this.son,
      },
    ];
    for (let i = 0; i < octets.length; i += MORCEAU)
      lot.push({ type: 'entree_prise_son', jeton: p.jeton, octets: octets.slice(i, i + MORCEAU) });
    return lot;
  }
}
