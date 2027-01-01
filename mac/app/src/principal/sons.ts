// TakoTakt Atelier : Pont.sons sur le Mac. Les sons à soi restent dans les dossiers que l'utilisateur choisit (un pour
// SAMPLES, un pour LOOPS, un pour LAB), lus sur place, un niveau de sous-dossiers : rien n'y est jamais écrit, copié ni
// effacé. Seul leur emplacement est retenu, dans sons.json de userData.
//
// Ce qu'on enregistre va dans le seul dossier de l'app, « TakoTakt/Samples » de Musique, que SAMPLES montre d'abord.
//
// La page ne reçoit qu'un chemin relatif, écrit comme sur l'iPhone (« Samples/Kicks/x.wav », « takotakt/sons/x.son ») :
// un morceau y reconnaît ses fichiers d'un appareil à l'autre. Elle ne peut relire que ce qui lui a été listé.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { constants, copyFile, link, lstat, mkdir, open, readdir, realpath, rm, stat } from 'node:fs/promises';
import { basename, join, sep } from 'node:path';

import {
  DOSSIER_DES_PRISES,
  SON_OCTETS_MAX,
  type Echec,
  type Resultat,
  type SonAMoi,
  type SorteDeSonAMoi,
} from '../pont/api';
import { relireParLeMoteur } from './ds';
import { cheminLibre, codeDe, echec, lire, nomDe, raisonDe } from './fichiers';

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

const estUnWav = (o: Uint8Array): boolean =>
  o.length > 44 && Buffer.from(o.subarray(0, 4)).toString('latin1') === 'RIFF' && Buffer.from(o.subarray(8, 12)).toString('latin1') === 'WAVE'; // prettier-ignore
/** Un nom de fichier : sans barre ni deux-points, sans point devant (il serait caché), et pas trop long. */
function nomDePrise(nom: string): string {
  const net = nom
    .normalize('NFC')
    .replace(/[\p{Cc}/\\:]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+/, '');
  return [...net].slice(0, 60).join('').trim() || 'Take';
}
/** Deux prises rangées ensemble peuvent viser le même nom : « link » refuse celui qui vient d'être pris, on cherche encore. */
async function poserSousUnNomLibre(provisoire: string, dossier: string, nom: string): Promise<string> {
  for (let essai = 0; ; essai++) {
    const chemin = await cheminLibre(dossier, nom, '.wav');
    try {
      // Un disque sans liens (exFAT) : une copie, qui refuse aussi un nom pris.
      await link(provisoire, chemin).catch((e: unknown) => {
        if (codeDe(e) !== 'ENOTSUP' && codeDe(e) !== 'EPERM') throw e;
        return copyFile(provisoire, chemin, constants.COPYFILE_EXCL);
      });
      return chemin;
    } catch (e) {
      if (codeDe(e) !== 'EEXIST' || essai > 20) throw e;
    }
  }
}

export class SonsAMoi {
  /** Le chemin relatif que la page connaît, et le vrai, avec le dossier dont il ne doit pas sortir. */
  private readonly connus = new Map<string, { readonly vrai: string; readonly racine: string }>();

  constructor(
    private readonly o: {
      donnees: string;
      programme: string;
      arret?: AbortSignal | undefined;
      /** Le dossier de l'app, où vont les prises ; il se fait à la première. Absent : rien ne s'y range. */
      prises?: string | undefined;
      /** Met un fichier à la corbeille du système. */
      jeter?: ((chemin: string) => Promise<void>) | undefined;
    },
  ) {}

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

  /** Les fichiers d'une sorte : d'abord les prises, puis le dossier qu'on a choisi. */
  private async deLaSorte(sorte: SorteDeSonAMoi): Promise<SonAMoi[]> {
    for (const chemin of this.connus.keys()) if (chemin.startsWith(`${DOSSIERS[sorte]}/`)) this.connus.delete(chemin);
    const { prises } = this.o;
    const choisi = this.choisis()[sorte];
    const miennes =
      sorte !== 'sample' || prises === undefined
        ? []
        : await this.duDossier(sorte, prises, `${DOSSIER_DES_PRISES}/`, false);
    // Le dossier des prises peut être celui qu'on a choisi, ou dedans : chacune n'y est qu'une fois.
    const deja = new Set(miennes.map((x) => this.connus.get(x.chemin)?.vrai));
    const siennes = choisi === undefined ? [] : await this.duDossier(sorte, choisi, '', sorte !== 'lab', deja);
    return [
      // La dernière faite est la première qu'on cherche.
      ...miennes.sort((a, b) => b.modifie - a.modifie),
      ...siennes.sort((a, b) => a.nom.localeCompare(b.nom, 'en', { numeric: true, sensitivity: 'base' })),
    ];
  }

  /** Les fichiers d'un dossier, et de ses dossiers à lui. Un lien qui mène ailleurs n'y est pas. */
  private async duDossier(
    sorte: SorteDeSonAMoi,
    dossier: string,
    devant: string,
    sousDossiers: boolean,
    deja: ReadonlySet<string | undefined> = new Set(),
  ): Promise<SonAMoi[]> {
    const voulu = sorte === 'lab' ? LAB : SONS;
    const l: SonAMoi[] = [];
    let racine: string;
    try {
      racine = await realpath(dossier);
    } catch {
      return [];
    }
    const dedans = (vrai: string): boolean => vrai.startsWith(racine.endsWith(sep) ? racine : racine + sep);
    const voir = async (ici: string, prefixe: string, descendre: boolean): Promise<void> => {
      let entrees;
      try {
        entrees = await readdir(ici, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entrees.slice(0, ENTREES_MAX)) {
        // Les fichiers cachés, et les « ._ » qu'un autre disque laisse.
        if (e.name.startsWith('.')) continue;
        try {
          const vrai = await realpath(join(ici, e.name));
          if (!dedans(vrai) || deja.has(vrai)) continue;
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
    await voir(racine, devant, sousDossiers);
    return l;
  }

  async lister(): Promise<SonAMoi[]> {
    const l: SonAMoi[] = [];
    for (const sorte of SORTES) l.push(...(await this.deLaSorte(sorte)));
    return l;
  }

  /**
   * Range une prise dans le dossier de l'app, sous un nom que rien n'y porte (« Take 2 ») : jamais par-dessus un fichier,
   * jamais ailleurs, et entière ou pas du tout.
   */
  async ranger(sorte: unknown, nom: unknown, wav: unknown): Promise<Resultat<{ son: SonAMoi }>> {
    const { prises } = this.o;
    if (prises === undefined || (sorte !== 'sample' && sorte !== 'boucle')) return refus('not a folder of the app');
    if (typeof nom !== 'string' || !(wav instanceof Uint8Array) || !estUnWav(wav)) return refus('not a take');
    if (wav.length > SON_OCTETS_MAX) return echec('trop_grand', `${wav.length} bytes, ${SON_OCTETS_MAX} at most`);
    let provisoire: string | null = null;
    try {
      await mkdir(prises, { recursive: true });
      // Un lien posé là mènerait dans un dossier qui n'est pas à l'app.
      if (!(await lstat(prises)).isDirectory()) return echec('ecriture', `${prises}: not a folder`);
      provisoire = join(prises, `.prise-${randomBytes(6).toString('hex')}.tmp`);
      const fichier = await open(provisoire, 'wx', 0o644);
      try {
        await fichier.writeFile(wav);
        await fichier.sync();
      } finally {
        await fichier.close();
      }
      const chemin = await poserSousUnNomLibre(provisoire, prises, nomDePrise(nom));
      const vrai = await realpath(chemin);
      const relatif = `${DOSSIERS.sample}/${DOSSIER_DES_PRISES}/${basename(chemin)}`;
      this.connus.set(relatif, { vrai, racine: await realpath(prises) });
      return {
        ok: true,
        son: { chemin: relatif, nom: nomDe(chemin), sorte: 'sample', modifie: (await stat(vrai)).mtimeMs },
      };
    } catch (e) {
      return echec(raisonDe(e, 'ecriture'), e);
    } finally {
      if (provisoire !== null) await rm(provisoire, { force: true }).catch(() => undefined);
    }
  }

  /** Une prise qu'on ne garde pas va à la corbeille. Rien d'autre ne s'ôte : les dossiers choisis ne sont pas à l'app. */
  async retirer(chemin: unknown): Promise<Resultat<object>> {
    if (typeof chemin !== 'string' || !chemin.startsWith(`${DOSSIERS.sample}/${DOSSIER_DES_PRISES}/`))
      return refus('your folders are only read');
    const t = await this.trouver(chemin);
    if (!t.ok) return t;
    try {
      if (this.o.jeter === undefined) return refus('no trash here');
      await this.o.jeter(t.vrai);
      this.connus.delete(chemin);
      return { ok: true };
    } catch (e) {
      return echec(raisonDe(e, 'ecriture'), e);
    }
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
