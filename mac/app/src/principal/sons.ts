// TakoTakt Atelier : Pont.sons sur le Mac. Les sons à soi restent dans les dossiers que l'utilisateur choisit (un pour
// SAMPLES, un pour LOOPS, un pour LAB), lus sur place, un niveau de sous-dossiers : rien n'y est jamais écrit, copié ni
// effacé. Seul leur emplacement est retenu, dans sons.json de userData.
//
// La page ne reçoit qu'un chemin relatif, écrit comme sur l'iPhone (« Samples/Kicks/x.wav », « takotakt/sons/x.son ») :
// un morceau y reconnaît ses fichiers d'un appareil à l'autre. Elle ne peut relire que ce qui lui a été listé.
import { readFileSync, writeFileSync } from 'node:fs';
import { readdir, realpath, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';

import { SON_OCTETS_MAX, type Echec, type Resultat, type SonAMoi, type SorteDeSonAMoi } from '../pont/api';
import { relireParLeMoteur } from './ds';
import { echec, lire, nomDe } from './fichiers';

/** Comme sur l'iPhone (pont-coque/sons.ts). */
const DOSSIERS = { sample: 'Samples', boucle: 'Loops', lab: 'takotakt/sons' } as const satisfies Record<
  SorteDeSonAMoi,
  string
>;
export const SORTES = ['sample', 'boucle', 'lab'] as const;
const SONS = /\.(wav|aif|aiff|aifc|mp3|m4a|aac|flac)$/i;
const LAB = /\.son$/i;
/** Un dossier de maison choisi par mégarde ne doit pas tout lire. */
const ENTREES_MAX = 5000;

type Choisis = Partial<Record<SorteDeSonAMoi, string>>;

const refus = (detail: string): Echec => echec('refuse', detail);

export class SonsAMoi {
  /** Le chemin relatif que la page connaît, et le vrai, avec le dossier dont il ne doit pas sortir. */
  private readonly connus = new Map<string, { readonly vrai: string; readonly racine: string }>();

  constructor(private readonly o: { donnees: string; programme: string; arret?: AbortSignal | undefined }) {}

  private fichier(): string {
    return join(this.o.donnees, 'sons.json');
  }
  private choisis(): Choisis {
    try {
      const lu: unknown = JSON.parse(readFileSync(this.fichier(), 'utf8'));
      if (typeof lu !== 'object' || lu === null) return {};
      const o = lu as Record<string, unknown>;
      return Object.fromEntries(SORTES.flatMap((s) => (typeof o[s] === 'string' ? [[s, o[s]]] : [])));
    } catch {
      // Aucun dossier encore choisi, ou un fichier abîmé.
      return {};
    }
  }

  /** Retient ce dossier pour cette sorte, et rend ce qu'il contient. */
  async choisir(sorte: SorteDeSonAMoi, dossier: string): Promise<Resultat<{ sons: SonAMoi[] }>> {
    try {
      const vrai = await realpath(dossier);
      if (!(await stat(vrai)).isDirectory()) return echec('lecture', `${dossier}: not a folder`);
      writeFileSync(this.fichier(), JSON.stringify({ ...this.choisis(), [sorte]: vrai }));
    } catch (e) {
      return echec('lecture', e);
    }
    return { ok: true, sons: await this.deLaSorte(sorte) };
  }

  /** Les fichiers d'un dossier, et de ses dossiers à lui. Un lien qui mène ailleurs n'y est pas. */
  private async deLaSorte(sorte: SorteDeSonAMoi): Promise<SonAMoi[]> {
    const choisi = this.choisis()[sorte];
    for (const chemin of this.connus.keys()) if (chemin.startsWith(`${DOSSIERS[sorte]}/`)) this.connus.delete(chemin);
    if (choisi === undefined) return [];
    const voulu = sorte === 'lab' ? LAB : SONS;
    const l: SonAMoi[] = [];
    let racine: string;
    try {
      racine = await realpath(choisi);
    } catch {
      return [];
    }
    const dedans = (vrai: string): boolean => vrai.startsWith(racine.endsWith(sep) ? racine : racine + sep);
    const voir = async (dossier: string, prefixe: string, descendre: boolean): Promise<void> => {
      let entrees;
      try {
        entrees = await readdir(dossier, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entrees.slice(0, ENTREES_MAX)) {
        // Les fichiers cachés, et les « ._ » qu'un autre disque laisse.
        if (e.name.startsWith('.')) continue;
        try {
          const vrai = await realpath(join(dossier, e.name));
          if (!dedans(vrai)) continue;
          const infos = await stat(vrai);
          if (infos.isDirectory()) {
            if (descendre) await voir(vrai, `${prefixe}${e.name}/`, false);
          } else if (infos.isFile() && voulu.test(e.name) && infos.size <= SON_OCTETS_MAX) {
            const chemin = `${DOSSIERS[sorte]}/${prefixe}${e.name}`;
            const nom = nomDe(e.name);
            this.connus.set(chemin, { vrai, racine });
            l.push({ chemin, nom: sorte === 'lab' ? nom.replaceAll('_', ' ') : nom, sorte, modifie: infos.mtimeMs });
          }
        } catch {
          // Un lien cassé, un fichier parti pendant qu'on lisait.
        }
      }
    };
    await voir(racine, '', sorte !== 'lab');
    return l.sort((a, b) => a.nom.localeCompare(b.nom, 'en', { numeric: true, sensitivity: 'base' }));
  }

  async lister(): Promise<SonAMoi[]> {
    const l: SonAMoi[] = [];
    for (const sorte of SORTES) l.push(...(await this.deLaSorte(sorte)));
    return l;
  }

  /** Une prise, dans Musique/TakoTakt/Samples (Pont.sons.ranger). Le contrat seul : rien ne s'écrit encore. */
  ranger(sorte: unknown, nom: unknown, wav: unknown): Promise<Resultat<{ son: SonAMoi }>> {
    return Promise.resolve(refus(`not yet: ${typeof sorte}, ${typeof nom}, ${typeof wav}`));
  }

  /** Où est vraiment ce qu'on a listé ; après un redémarrage, on relit les dossiers d'abord. */
  private async trouver(chemin: unknown): Promise<Resultat<{ vrai: string }>> {
    if (typeof chemin !== 'string') return refus('not one of your sounds');
    if (!this.connus.has(chemin)) await this.lister();
    const connu = this.connus.get(chemin);
    if (connu === undefined) return refus('not one of your sounds');
    try {
      // Le fichier a pu devenir un lien depuis qu'on l'a listé.
      const vrai = await realpath(connu.vrai);
      return vrai === connu.vrai ? { ok: true, vrai } : refus('not one of your sounds');
    } catch (e) {
      return echec('lecture', e);
    }
  }

  async lire(chemin: unknown): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer> }>> {
    const t = await this.trouver(chemin);
    if (!t.ok) return t;
    const r = await lire(t.vrai, SON_OCTETS_MAX, { lien: false });
    return r.ok ? { ok: true, octets: r.octets } : r;
  }

  /** Un son du Lab, et ce que le moteur dit de son patch. Le moteur lit le fichier là où il est. */
  async lireDuLab(chemin: unknown): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer>; relu: unknown }>> {
    const lu = await this.lire(chemin);
    if (!lu.ok) return lu;
    const t = await this.trouver(chemin);
    if (!t.ok) return t;
    if (!LAB.test(t.vrai)) return refus('not a sound of the Lab');
    const r = await relireParLeMoteur(this.o.programme, t.vrai, { arret: this.o.arret, format: 'takotakt-lab' });
    return r.ok ? { ok: true, octets: lu.octets, relu: r.projet } : r;
  }
}
