// Pour les essais : l'état qu'un moteur tire des messages, d'après messages.json, sans rien savoir du projet.
import { NOMBRES, reglage, SOURCE_AUCUNE, reglageDeCode } from '../../gen/registre';
import { coder, decoder, type MessageVersMoteur } from '../../gen/protocole';
import { BATTERIE, idDeLaPlace, SYNTHE, versBase64 } from '../projet';

/** Ce que le protocole ne dit pas du message fil : garde-t-il les réglages de la place, ou les remet-il par défaut ?
 * Les messages doivent mener au même état dans les deux cas. */
export type Variante = 'fil remis à zéro' | 'fil gardé';

export class FauxMoteur {
  private valeurs = new Map<string, number>();
  private effets = new Map<string, number>();
  private plugins = new Map<string, string>();
  /** Le bouton que tient chaque place d'un plugin : « tranche/emplacement/place ». */
  private tenus = new Map<string, number>();
  private fils = new Map<string, string>();
  private dessins = new Map<string, string>();
  private verrous = new Map<string, number>();
  /** Ce que les scènes retiennent des pistes : « tranche/scène n/cible ». */
  private retenus = new Map<string, number>();
  private ds = '';
  /** Les sons du Lab qu'on lui a dits, et celui que lit chaque piste. */
  private sons = new Map<string, string>();
  private lus = new Map<string, string>();

  constructor(private readonly variante: Variante) {}

  recevoir(messages: readonly MessageVersMoteur[]): this {
    for (const m of messages) {
      // Par les octets : ce que le moteur recevra vraiment, lots entiers compris.
      const recu = decoder(coder(m).subarray(4)) as MessageVersMoteur;
      const unes: MessageVersMoteur[] =
        recu.type === 'reglages' ? recu.valeurs.map((v) => ({ type: 'reglage', tranche: recu.tranche, ...v })) : [recu];
      for (const u of unes) this.un(u);
    }
    return this;
  }

  private regler(tranche: number, rang: number, code: number, valeur: number): void {
    const r = reglageDeCode(code);
    if (r === undefined) throw new Error(`réglage inconnu envoyé au moteur : ${code}`);
    if (r.portee === 'app') throw new Error(`${r.id} n'est pas pour le moteur`);
    if (valeur < r.min || valeur > r.max) throw new Error(`${r.id} hors de ses bornes : ${valeur}`);
    if (r.portee === 'fil' && !this.fils.has(`${tranche}/${rang}`)) throw new Error(`${r.id} sans fil`);
    if (r.portee === 'effet') {
      const sorte = this.effets.get(`${tranche}/${rang}`);
      if (sorte === undefined) throw new Error(`${r.id} sans effet`);
      if (r.module !== 'emplacement' && r.codeModule !== sorte) throw new Error(`${r.id} sur un autre effet`);
    }
    const cle = `${tranche}/${rang}/${r.portee}/${r.id}`;
    if (valeur === r.defaut) this.valeurs.delete(cle);
    else this.valeurs.set(cle, valeur);
  }

  private oublier(debut: string): void {
    for (const cle of this.valeurs.keys()) if (cle.startsWith(debut)) this.valeurs.delete(cle);
  }

  private un(m: MessageVersMoteur): void {
    switch (m.type) {
      case 'projet_debut':
        this.ds = '';
        for (const t of [this.valeurs, this.effets, this.plugins, this.fils, this.dessins, this.verrous]) t.clear();
        this.tenus.clear();
        this.retenus.clear();
        for (const t of [this.sons, this.lus]) t.clear();
        break;
      case 'projet_fin':
        break;
      case 'ds_projet':
        this.ds = Buffer.from(m.sds).toString('hex');
        break;
      case 'fut_echantillon':
        if (m.octets.length === 0) this.lus.delete(`${m.tranche}/${m.fut}`);
        else this.lus.set(`${m.tranche}/${m.fut}`, `${m.frequence} ${m.canaux} ${versBase64(m.octets)}`);
        break;
      case 'fut_echantillon_serre':
        this.lus.set(`${m.tranche}/${m.fut}`, `${m.frequence} ${m.canaux} ${m.trames} ${m.tete} ${versBase64(m.octets)}`); // prettier-ignore
        break;
      case 'piste_imprimee': {
        const { octets, impulsions, trames, tete, gain } = m;
        const x = { impulsions, trames, tete, gain };
        const cle = `imprime ${m.tranche}/${m.variation}`;
        if (octets.length === 0) this.lus.delete(cle);
        else this.lus.set(cle, `${JSON.stringify(x)} ${versBase64(octets)}`);
        break;
      }
      case 'son_lab':
        if (m.octets.length === 0) this.sons.delete(m.nom);
        else this.sons.set(m.nom, versBase64(m.octets));
        break;
      case 'piste_son': {
        const son = this.sons.get(m.nom);
        if (m.nom === '') this.lus.delete(`${m.tranche}`);
        else if (son === undefined) throw new Error(`un son qu'on n'a pas dit : ${m.nom}`);
        // Ce qu'elle lit, pas le nom qu'on lui donne : deux chemins peuvent le nommer autrement.
        else this.lus.set(`${m.tranche}`, `${m.boucle} ${m.envers} ${son}`);
        break;
      }
      case 'reglage':
        this.regler(m.tranche, m.rang, m.id, m.valeur);
        break;
      case 'piste_synthe':
        if (m.tranche === BATTERIE || m.tranche === 5 || m.tranche === 6 || m.tranche === 7)
          throw new Error(`${m.tranche} : pas une piste d'instrument`);
        this.un({
          type: 'effet',
          tranche: m.tranche,
          emplacement: SYNTHE,
          sorte: m.present === 0 ? 0 : reglage('plugin.melange').codeModule,
        });
        break;
      case 'effet':
        this.oublier(`${m.tranche}/${m.emplacement}/effet/`);
        this.plugins.delete(`${m.tranche}/${m.emplacement}`);
        this.lacher(m.tranche, m.emplacement);
        if (m.sorte === 0) this.effets.delete(`${m.tranche}/${m.emplacement}`);
        else this.effets.set(`${m.tranche}/${m.emplacement}`, m.sorte);
        break;
      case 'plugin':
      case 'plugin_etat': {
        const place = `${m.tranche}/${m.emplacement}`;
        const id = this.plugins.get(place)?.slice(0, 32);
        if (this.effets.get(place) !== reglage('plugin.melange').codeModule)
          throw new Error(`${place} : pas un plugin`);
        if (m.type === 'plugin') {
          if (id !== m.id) this.lacher(m.tranche, m.emplacement);
          this.plugins.set(place, `${m.id} `);
        } else if (id === undefined) throw new Error(`${place} : un état avant son plugin`);
        else this.plugins.set(place, `${id} ${versBase64(m.etat)}`);
        break;
      }
      case 'plugin_tenir': {
        if (!this.plugins.has(`${m.tranche}/${m.emplacement}`)) throw new Error('des boutons tenus sans plugin');
        const avant = new Map(this.tenus);
        this.lacher(m.tranche, m.emplacement);
        for (const p of m.places) {
          const place = `${m.tranche}/${m.emplacement}/${p.place}`;
          this.tenus.set(place, p.bouton);
          // Une place qui prend un bouton prend sa valeur ; une autre garde la sienne.
          if (avant.get(place) !== p.bouton)
            this.regler(m.tranche, m.emplacement, reglage(idDeLaPlace(p.place)).code, p.valeur);
        }
        break;
      }
      case 'effet_deplacer':
        this.deplacer(m.tranche, m.de, m.vers);
        break;
      case 'scene_deplacer':
        this.deplacerUneScene(m.de, m.vers);
        this.regler(255, 0, reglage('morceau.nb_scenes').code, m.nombre);
        break;
      case 'fil': {
        const place = `${m.tranche}/${m.rang}`;
        if (m.source === SOURCE_AUCUNE) this.fils.delete(place);
        else this.fils.set(place, `${m.source} vers ${m.cible_id}@${m.cible_rang}`);
        if (this.variante === 'fil remis à zéro') this.oublier(`${place}/fil/`);
        break;
      }
      case 'lfo_dessin':
        if (m.points.length === 0) this.dessins.delete(`${m.tranche}/${m.lfo}`);
        else this.dessins.set(`${m.tranche}/${m.lfo}`, JSON.stringify(m.points));
        break;
      case 'verrou': {
        const cle = `${m.tranche}/${m.pas}/${m.cible_id}@${m.cible_rang}`;
        if (m.pose === 1) this.verrous.set(cle, m.valeur);
        else if (!this.verrous.delete(cle)) throw new Error(`verrou relâché sans être posé : ${cle}`);
        break;
      }
      case 'verrou_frappe': {
        // À côté des pas : le même rang y est une autre adresse. Sur la batterie, c'est celle de « verrou ».
        const rang = m.tranche === BATTERIE ? `${m.frappe}` : `frappe ${m.frappe}`;
        const cle = `${m.tranche}/${rang}/${m.cible_id}@${m.cible_rang}`;
        if (m.pose === 1) this.verrous.set(cle, m.valeur);
        else if (!this.verrous.delete(cle)) throw new Error(`verrou relâché sans être posé : ${cle}`);
        break;
      }
      case 'verrou_scene': {
        const cle = `${m.tranche}/scène ${m.scene}/${m.cible_id}@${m.cible_rang}`;
        if (m.pose === 1) this.retenus.set(cle, m.valeur);
        else if (!this.retenus.delete(cle)) throw new Error(`une scène relâche ce qu'elle ne retient pas : ${cle}`);
        break;
      }
      default:
        throw new Error(`message inattendu : ${m.type}`);
    }
  }

  private deplacerUneScene(de: number, vers: number): void {
    const places = Array.from({ length: NOMBRES.scenes }, (_, i) =>
      [...this.valeurs].filter(([cle]) => cle.startsWith(`255/${i}/scene/`)),
    );
    const rangs = places.map((_, i) => i);
    rangs.splice(vers, 0, ...rangs.splice(de, 1));
    this.retenus = new Map(
      [...this.retenus].map(([cle, v]) => [
        cle.replace(/scène (\d+)/, (_, scene) => `scène ${rangs.indexOf(Number(scene))}`),
        v,
      ]),
    );
    const [prise] = places.splice(de, 1);
    if (prise !== undefined) places.splice(vers, 0, prise);
    for (const i of rangs) this.oublier(`255/${i}/scene/`);
    places.forEach((p, i) => {
      for (const [cle, v] of p) this.valeurs.set(cle.replace(/^255\/\d+/, `255/${i}`), v);
    });
  }

  private deplacer(tranche: number, de: number, vers: number): void {
    const places = Array.from({ length: 8 }, (_, i) => ({
      sorte: this.effets.get(`${tranche}/${i}`),
      plugin: this.plugins.get(`${tranche}/${i}`),
      tenus: Array.from({ length: 8 }, (_, k) => this.tenus.get(`${tranche}/${i}/${k}`)),
      valeurs: [...this.valeurs].filter(([cle]) => cle.startsWith(`${tranche}/${i}/effet/`)),
    }));
    const [pris] = places.splice(de, 1);
    if (pris !== undefined) places.splice(vers, 0, pris);
    for (let i = 0; i < 8; i++) this.oublier(`${tranche}/${i}/effet/`);
    places.forEach((p, i) => {
      if (p.sorte === undefined) this.effets.delete(`${tranche}/${i}`);
      else this.effets.set(`${tranche}/${i}`, p.sorte);
      if (p.plugin === undefined) this.plugins.delete(`${tranche}/${i}`);
      else this.plugins.set(`${tranche}/${i}`, p.plugin);
      this.lacher(tranche, i);
      p.tenus.forEach((b, k) => b !== undefined && this.tenus.set(`${tranche}/${i}/${k}`, b));
      for (const [cle, v] of p.valeurs) this.valeurs.set(cle.replace(/^\d+\/\d+/, `${tranche}/${i}`), v);
    });
  }

  private lacher(tranche: number, emplacement: number): void {
    for (let k = 0; k < 8; k++) this.tenus.delete(`${tranche}/${emplacement}/${k}`);
  }

  /** Tout ce qui s'entend, dans un ordre fixe. Les réglages d'une place sans fil ne comptent pas. */
  etat(): Record<string, unknown> {
    const trie = <T>(m: Map<string, T>): [string, T][] => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
    const vivants = trie(this.valeurs).filter(([cle]) => {
      const [tranche, rang, portee] = cle.split('/');
      return portee !== 'fil' || this.fils.has(`${tranche}/${rang}`);
    });
    return {
      ds: this.ds,
      valeurs: vivants,
      effets: trie(this.effets),
      plugins: trie(this.plugins),
      tenus: trie(this.tenus),
      fils: trie(this.fils),
      dessins: trie(this.dessins),
      verrous: trie(this.verrous),
      retenus: trie(this.retenus),
      samples: trie(this.lus),
    };
  }
}
