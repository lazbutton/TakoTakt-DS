// Le dossier que les appareils partagent (S651), pour la coque d'essai : un vrai dossier, « TakoTakt », à côté de celui de
// l'app, où l'essai écrit comme le ferait le Mac. Ce que fait mac/iphone/Atelier/Fichiers/Commun.swift, sans iCloud : un
// fichier y est toujours descendu, et rien n'y est mis de côté.
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  watch,
  writeFileSync,
  type FSWatcher,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

import type { Echec } from '../../src/pont/api';
import type { EntreeCommune, Pose } from '../../src/pont-coque/coque';

type Rend = Echec | ({ ok: true } & Record<string, unknown>);
const refus = (raison: Echec['raison'], detail: string): Echec => ({ ok: false, raison, detail });
const marqueDe = (octets: Uint8Array): string => createHash('sha256').update(octets).digest('hex');

export class CommunDEssai {
  /** On l'a choisi : il sert ; faux : la page n'en a pas. */
  choisi = false;
  private veilleur: FSWatcher | null = null;
  constructor(
    /** Le dossier lui-même. L'essai y écrit, d'un autre appareil. */
    readonly dossier: string,
    private readonly corbeille = join(dirname(dossier), 'corbeille'),
  ) {
    mkdirSync(dossier, { recursive: true });
    mkdirSync(corbeille, { recursive: true });
  }

  suivre(suite: () => void): void {
    this.veilleur ??= watch(this.dossier, () => {
      if (this.choisi) suite();
    });
  }
  fermer(): void {
    this.veilleur?.close();
    this.veilleur = null;
  }

  servir(d: Record<string, unknown>): Rend {
    const quoi = String(d['quoi']).slice('commun.'.length);
    const perdu = this.choisi && !existsSync(this.dossier);
    if (quoi === 'ou') return { ok: true, nom: this.choisi ? basename(this.dossier) : null, appareil: 'iPhone', perdu };
    if (quoi === 'choisir') {
      this.choisi = true;
      return { ok: true, nom: basename(this.dossier) };
    }
    if (quoi === 'oublier') {
      this.choisi = false;
      return { ok: true };
    }
    if (!this.choisi || perdu) return refus('absent', 'no shared folder');
    if (quoi === 'conflits') return { ok: true, versions: [] };
    if (quoi === 'resoudre') return { ok: true };
    if (quoi === 'lister') {
      const entrees = readdirSync(this.dossier, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e): EntreeCommune => {
          const s = statSync(join(this.dossier, e.name));
          return { nom: e.name, taille: s.size, modifie: s.mtimeMs, la: true };
        });
      return { ok: true, entrees };
    }
    const chemin = this.dedans(d['nom'] ?? d['de']);
    if (chemin === null) return refus('refuse', 'not a name of the shared folder');
    const la = existsSync(chemin);
    if (quoi === 'poser') {
      const octets = Buffer.from(String(d['octets']), 'base64');
      const rendre = (pose: Pose): Rend => ({ ok: true, pose, marque: marqueDe(octets) });
      if (d['marque'] === null && la) return rendre('pris');
      if (d['marque'] !== null && !la) return rendre('absent');
      if (d['marque'] !== null && marqueDe(readFileSync(chemin)) !== d['marque']) return rendre('change');
      const provisoire = join(this.corbeille, 'pret');
      writeFileSync(provisoire, octets);
      renameSync(provisoire, chemin);
      return rendre('fait');
    }
    if (quoi === 'jeter') {
      if (la) renameSync(chemin, join(this.corbeille, basename(chemin)));
      return { ok: true };
    }
    if (!la) return refus('absent', basename(chemin));
    if (quoi === 'lire') {
      const octets = readFileSync(chemin);
      return { ok: true, octets: octets.toString('base64'), marque: marqueDe(octets) };
    }
    const vers = this.dedans(d['vers']);
    if (quoi !== 'deplacer' || vers === null) return refus('refuse', quoi);
    if (chemin.toLowerCase() !== vers.toLowerCase() && existsSync(vers)) return refus('refuse', 'this name is taken');
    renameSync(chemin, vers);
    return { ok: true };
  }
  private dedans(nom: unknown): string | null {
    return typeof nom === 'string' && nom !== '' && !nom.includes('/') && !nom.startsWith('.')
      ? join(this.dossier, nom)
      : null;
  }
}
