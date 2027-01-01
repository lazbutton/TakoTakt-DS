// TakoTakt Atelier : ce que la fenêtre peut demander au processus principal (pont/api.ts). La page
// n'est pas à croire : chaque demande vient de notre page ou n'est pas entendue, chaque argument est
// vérifié, et un chemin n'est lu ou écrit que si c'est l'app qui l'a donné (une boîte de dialogue,
// une liste, les récents).
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmdirSync, rmSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join } from 'node:path';

import { app, ipcMain, type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';

import { NOMBRES } from '../gen/registre';
import { EXPORTER } from '../interface/textes/exporter';
import type { FenetreMontree } from '../interface/textes/menus';

import {
  CANAUX,
  SON_OCTETS_MAX,
  type ApercuDs,
  type DossierSds,
  type Echec,
  type FichierEcrit,
  type FichierLu,
  type FichierRecu,
  type ImportSds,
  type MessageDeLInterface,
  type NomDeFichier,
  type ProjetAEcrire,
  type Reponse,
  type Resultat,
  type SonAMoi,
  type SonCuit,
  type SonLu,
  type SorteDeSonAMoi,
  type SorteRecue,
} from '../pont/api';
import { nomDeFichier } from '../pont/noms';
import { MessageRefuse, valider } from '../pont/valider';
import {
  demanderDossierPistes,
  demanderDossierProjets,
  demanderDossierSds,
  demanderDossierSons,
  demanderOuEnregistrer,
  demanderOuExporter,
  demanderProjet,
  demanderQuoiFaire,
  demanderSamples,
} from './dialogues';
import { apercevoir, programmeDApercu } from './apercu';
import { cuire, nomPourLeLab } from './cuire';
import { importerSds, listerCartes, listerSds, parPaquets, SDS_MAX, surUneCarte } from './ds';
import type { DocumentOuvert } from './document';
import { cheminLibre, echec, lire, PROJET_MAX, ranger, type Recents } from './fichiers';
import { demanderLeMicro, permissionMicro } from './micro';
import { enEssai } from './mode';
import type { Morceaux } from './morceaux';
import type { Moteur } from './moteur';
import type { Recus } from './recus';
import { SORTES, type SonsAMoi } from './sons';
import { vientDeLaPage } from './securite';
import type { Aquarium } from './aquarium';
import { DEMANDE_MAX, type VersDs } from './vers-ds';
import type { Wifi } from './wifi';

/** Un lot de l'interface part soixante fois par seconde ; un projet entier tient largement dedans. */
const LOT_MAX = 200_000;
/** Une carte porte quelques dizaines de projets. */
const PROJETS_A_LA_FOIS = 1000;
/** Le morceau entier, en JSON, en prend quelques dizaines de milliers. */
const NOUVELLE_MAX = 2_000_000;

export interface OptionsCanaux {
  fenetre: () => BrowserWindow | null;
  /** Le chemin de la page de l'interface. */
  page: string;
  moteur: Moteur;
  /** Le chemin de atelier-moteur, pour relire les `.sds`. */
  programme: string;
  recents: Recents;
  /** Les morceaux et leur dossier : tout projet se lit et s'écrit par lui. */
  morceaux: Morceaux;
  document: DocumentOuvert;
  /** Le fichier que macOS a donné. */
  recus: Recus;
  /** Laquelle des deux fenêtres la page montre : le menu la suit. */
  montrer: (fenetre: FenetreMontree) => void;
  /** Les morceaux qu'une DS envoie. */
  wifi: Wifi;
  /** Les morceaux qu'on envoie à la DS. */
  versDs: VersDs;
  /** L'écran de l'iPad. */
  aquarium: Aquarium;
  /** Le dossier des volumes de macOS (dans les essais, un faux). */
  volumes: string;
  /** Un dossier pour les copies que le moteur relit. */
  travail: string;
  /** Les sons à soi, des dossiers qu'on a choisis. */
  sons: SonsAMoi;
  /** L'app se ferme. */
  arret: AbortSignal;
}

const refus = (detail: string): Echec => echec('refuse', detail);
/** Une minute en stéréo fait quatre mégaoctets : large. */
const WAV_MAX = 32 * 1024 * 1024;

export function ouvrirCanaux(o: OptionsCanaux): void {
  // Les chemins que l'app a donnés à la page.
  const projets = new Set<string>();
  const sds = new Set<string>();
  // Ceux où elle peut exporter. « propose » : sous un nom libre, jamais par-dessus un fichier ; « confirme » : choisi
  // dans la boîte d'enregistrement, qui a demandé avant d'écraser ; « dossier » : celui des pistes, choisi.
  const destinations = new Map<string, 'propose' | 'confirme' | 'dossier'>();
  // Le dernier dossier choisi ; sans lui, « TakoTakt » de Musique (dans les essais, des données de l'essai).
  let dossierChoisi: string | null = null;
  const dossierDesExports = (): string =>
    dossierChoisi ?? join(enEssai() ? app.getPath('userData') : app.getPath('music'), 'TakoTakt');
  const unParUn = parPaquets();

  const deNotrePage = (e: IpcMainEvent | IpcMainInvokeEvent): boolean =>
    vientDeLaPage(e.senderFrame, o.fenetre()?.webContents, o.page);

  function repondre(canal: string, faire: (...args: unknown[]) => unknown): void {
    ipcMain.handle(canal, (e, ...args: unknown[]) => {
      if (!deNotrePage(e)) throw new Error(`${canal}: request from another page`);
      return faire(...args);
    });
  }

  /** Une demande qui ouvre une boîte de dialogue ; une seule à la fois. */
  let boite = false;
  /** Un fichier venu du Finder pendant qu'elle était là attendait qu'elle se ferme. */
  function boiteFermee(): void {
    boite = false;
    o.recus.rappeler();
  }
  async function parBoite<T>(faire: (f: BrowserWindow) => Promise<Resultat<T>>): Promise<Resultat<T>> {
    const f = o.fenetre();
    if (f === null || boite) return refus('a dialog is already open');
    boite = true;
    try {
      return await faire(f);
    } finally {
      boiteFermee();
    }
  }

  // Le moteur
  repondre(CANAUX.moteurEtat, () => o.moteur.etat);
  repondre(CANAUX.moteurEnvoyer, (lancement, lot) => {
    if (typeof lancement !== 'number' || !Array.isArray(lot) || lot.length > LOT_MAX) return ['unreadable batch'];
    const bons: MessageDeLInterface[] = [];
    const refuses: string[] = [];
    for (const m of lot as unknown[]) {
      try {
        bons.push(valider(m));
      } catch (e) {
        if (!(e instanceof MessageRefuse)) throw e;
        refuses.push(e.message);
      }
    }
    o.moteur.envoyer(bons, lancement);
    return refuses;
  });
  ipcMain.on(CANAUX.moteurRelancer, (e) => {
    if (deNotrePage(e)) o.moteur.relancer();
  });

  // Les projets
  /** Le lit, sans plus : ni en tête des récents, ni bon à écrire. */
  const regarderProjet = (chemin: string): Promise<Resultat<FichierLu>> => o.morceaux.lire(chemin);
  async function lireProjet(chemin: string): Promise<Resultat<FichierLu>> {
    const lu = await regarderProjet(chemin);
    if (!lu.ok) return lu;
    projets.add(chemin);
    await o.recents.ajouter(chemin);
    return lu;
  }
  /** « marque » : celle de ce qu'il remplace ; sans elle, ce qui est là s'écrase (l'utilisateur vient de le dire). */
  async function ecrireProjet(chemin: string, texte: string, marque?: string): Promise<Resultat<FichierEcrit>> {
    if (await surUneCarte(chemin, o.volumes)) return echec('carte_ds', chemin);
    return retenir(await o.morceaux.ecrire(chemin, texte, marque));
  }
  /** Un morceau vient de s'écrire là : la page peut l'y réécrire, et c'est le dernier. */
  async function retenir<T extends Resultat<FichierEcrit>>(ecrit: T): Promise<T> {
    if (!ecrit.ok) return ecrit;
    projets.add(ecrit.chemin);
    await o.recents.ajouter(ecrit.chemin);
    return ecrit;
  }
  const bonneMarque = (m: unknown): m is string => typeof m === 'string' && /^[0-9a-f]{64}$/.test(m);
  const bonTexte = (t: unknown): t is string => typeof t === 'string' && t.length <= PROJET_MAX;
  /** Un nom proposé : jamais un chemin. */
  const bonNom = (n: unknown): string =>
    (typeof n === 'string' ? n : '')
      .replaceAll(/[/:\p{Cc}]/gu, ' ')
      .replace(/^[.\s]+/, '')
      .slice(0, 100) || 'Untitled';

  repondre(CANAUX.fichiersOuvrir, () =>
    parBoite(async (f) => {
      const chemin = await demanderProjet(f);
      return chemin === null ? echec('annule', '') : lireProjet(chemin);
    }),
  );
  // Des fichiers de son pour les fûts : leurs octets et leur nom, jamais leur chemin.
  repondre(CANAUX.fichiersOuvrirSons, () =>
    parBoite<{ sons: SonLu[]; laisses: number }>(async (f) => {
      const chemins = await demanderSamples(f);
      if (chemins === null) return echec('annule', '');
      const sons: SonLu[] = [];
      for (const chemin of chemins.slice(0, NOMBRES.futs)) {
        const lu = await lire(chemin, SON_OCTETS_MAX);
        if (!lu.ok) return lu;
        sons.push({ nom: basename(chemin), octets: lu.octets });
      }
      return { ok: true, sons, laisses: chemins.length - sons.length };
    }),
  );
  /** Seulement un projet que l'app connaît : ouvert, enregistré, ou récent. */
  const siConnu =
    (faire: (chemin: string) => Promise<Resultat<FichierLu>>) =>
    async (chemin: unknown): Promise<Resultat<FichierLu>> => {
      if (typeof chemin !== 'string') return refus('not a path');
      if (!projets.has(chemin) && !(await o.recents.contient(chemin))) return refus(`${chemin}: not a known song`);
      return faire(chemin);
    };
  repondre(CANAUX.fichiersRouvrir, siConnu(lireProjet));
  repondre(CANAUX.fichiersRegarder, siConnu(regarderProjet));
  repondre(CANAUX.fichiersEnregistrer, (chemin, texte, marque) => {
    if (typeof chemin !== 'string' || !bonTexte(texte)) return refus('not a song');
    if (marque !== undefined && !bonneMarque(marque)) return refus('not a mark');
    if (!projets.has(chemin)) return refus(`${chemin}: neither opened nor saved here`);
    return ecrireProjet(chemin, texte, marque);
  });
  repondre(CANAUX.fichiersEnregistrerSous, (nom, texte) => {
    if (!bonTexte(texte)) return refus('not a song');
    return parBoite(async (f) => {
      const chemin = await demanderOuEnregistrer(f, bonNom(nom));
      if (chemin === null) return echec('annule', '');
      return ecrireProjet(extname(chemin) === '' ? `${chemin}.atelier` : chemin, texte);
    });
  });
  const aEcrire = (v: unknown): v is ProjetAEcrire =>
    typeof v === 'object' && v !== null && 'nom' in v && typeof v.nom === 'string' && 'texte' in v && bonTexte(v.texte);
  repondre(CANAUX.fichiersEnregistrerTous, (liste) => {
    if (!Array.isArray(liste) || liste.length > PROJETS_A_LA_FOIS || !liste.every(aEcrire)) return refus('not songs');
    return parBoite(async (f): Promise<Resultat<{ dossier: string; fichiers: FichierEcrit[] }>> => {
      const dossier = await demanderDossierProjets(f);
      if (dossier === null) return echec('annule', '');
      const fichiers: FichierEcrit[] = [];
      for (const p of liste) {
        const ecrit = await ecrireProjet(await cheminLibre(dossier, bonNom(p.nom), '.atelier'), p.texte);
        if (!ecrit.ok) return ecrit;
        fichiers.push({ chemin: ecrit.chemin, nom: ecrit.nom });
      }
      // C'est le premier qui s'ouvre : c'est lui, le dernier morceau que l'app rouvrira.
      const [premier] = fichiers;
      if (premier !== undefined) await o.recents.ajouter(premier.chemin);
      return { ok: true, dossier: basename(dossier), fichiers };
    });
  });

  // Le dossier des morceaux (S650)
  /** Ceux que la feuille a montrés : la page peut les regarder, les ouvrir, les ranger ; rien d'autre. */
  const duDossier = (chemin: unknown): chemin is string =>
    typeof chemin === 'string' && extname(chemin) === '.atelier' && projets.has(chemin);
  const unMorceau =
    <T>(faire: (chemin: string, ...args: unknown[]) => Promise<Resultat<T>>) =>
    async (chemin: unknown, ...args: unknown[]): Promise<Resultat<T>> => {
      if (!duDossier(chemin)) return refus('not a song of the app’s lists');
      if (await surUneCarte(chemin, o.volumes)) return echec('carte_ds', chemin);
      return faire(chemin, ...args);
    };
  repondre(CANAUX.dossierLister, async () => {
    const recents = (await o.recents.lister()).filter((r) => r.present).map((r) => r.chemin);
    const la = await o.morceaux.lister(recents);
    if (la.ok) for (const m of la.morceaux) projets.add(m.chemin);
    return la;
  });
  repondre(CANAUX.dossierRanger, async (nom, texte) =>
    bonTexte(texte) ? retenir(await o.morceaux.ranger(bonNom(nom), texte)) : refus('not a song'),
  );
  repondre(CANAUX.dossierRelire, (chemin, marque) =>
    duDossier(chemin) && bonneMarque(marque)
      ? o.morceaux.relire(chemin, marque)
      : refus('not a song of the app’s lists'),
  );
  repondre(CANAUX.dossierGarderAvant, async (chemin, texte) => {
    if (duDossier(chemin) && bonTexte(texte)) await o.morceaux.garderAvant(chemin, texte);
  });
  repondre(
    CANAUX.dossierRevenir,
    unMorceau(async (chemin) => {
      const lu = await o.morceaux.revenir(chemin);
      if (lu.ok) projets.add(lu.chemin);
      return lu;
    }),
  );
  repondre(
    CANAUX.dossierRenommer,
    unMorceau(async (chemin, nom) => {
      const r = await o.morceaux.renommer(chemin, bonNom(nom));
      if (r.ok) await o.recents.remplacer(chemin, r.chemin);
      if (r.ok) projets.add(r.chemin);
      return r;
    }),
  );
  repondre(
    CANAUX.dossierCopier,
    unMorceau(async (chemin) => {
      const r = await o.morceaux.copier(chemin);
      if (r.ok) projets.add(r.chemin);
      return r;
    }),
  );
  repondre(
    CANAUX.dossierJeter,
    unMorceau((chemin) => o.morceaux.jeter(chemin)),
  );

  repondre(CANAUX.fichiersRecents, () => o.recents.lister());
  repondre(CANAUX.fichiersOublierRecents, () => o.recents.oublier());
  const entier = (v: unknown, max: number): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
  const objet = (v: unknown): Record<string, unknown> =>
    (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;

  repondre(CANAUX.fichiersDestination, async (demande): Promise<Resultat<{ chemin: string }>> => {
    const d = objet(demande);
    const { quoi, changer } = d;
    if (!entier(quoi, 1) || typeof changer !== 'boolean') return refus('badly asked destination');
    const extension = quoi === 1 ? '' : '.wav';
    const propose = await cheminLibre(dossierDesExports(), bonNom(d['nom']), extension);
    if (!changer) {
      destinations.set(propose, 'propose');
      return { ok: true, chemin: propose };
    }
    return parBoite(async (f): Promise<Resultat<{ chemin: string }>> => {
      const dit =
        quoi === 1 ? await demanderDossierPistes(f) : await demanderOuExporter(f, propose.slice(0, -extension.length));
      if (dit === null || !isAbsolute(dit)) return echec('annule', '');
      if (await surUneCarte(dit, o.volumes)) return echec('carte_ds', dit);
      const chemin = quoi === 0 && extname(dit) === '' ? `${dit}${extension}` : dit;
      dossierChoisi = quoi === 1 ? chemin : dirname(chemin);
      destinations.set(chemin, quoi === 1 ? 'dossier' : 'confirme');
      return { ok: true, chemin };
    });
  });

  /** Le chemin donné, ou un autre quand un fichier a pris sa place depuis ; son dossier, fait. null : pas à nous. */
  async function destinationDonnee(chemin: unknown, quoi: number): Promise<Resultat<{ chemin: string }> | null> {
    if (typeof chemin !== 'string') return null;
    const sorte = destinations.get(chemin);
    if (sorte === undefined || (quoi === 1) === (extname(chemin) === '.wav')) return null;
    if (await surUneCarte(chemin, o.volumes)) return echec('carte_ds', chemin);
    const extension = quoi === 1 ? '' : '.wav';
    try {
      await mkdir(dirname(chemin), { recursive: true });
    } catch (e) {
      return echec('ecriture', String(e));
    }
    const libre =
      sorte === 'propose' ? await cheminLibre(dirname(chemin), basename(chemin, extension), extension) : chemin;
    // Confirmé une fois : au second export vers lui, rien ne sera écrasé sans le redemander.
    if (sorte !== 'dossier') destinations.set(libre, 'propose');
    return { ok: true, chemin: libre };
  }

  /** Les noms des fichiers des pistes, s'ils sont bien demandés ; chacun nettoyé, jamais un chemin. null : de travers. */
  function bonsNoms(v: unknown): ReadonlyMap<number, string> | null {
    if (v === undefined) return new Map();
    if (!Array.isArray(v) || v.length > 32) return null;
    const noms = new Map<number, string>();
    for (const x of v as unknown[]) {
      const { tranche, nom } = objet(x) as Partial<NomDeFichier>;
      if (!entier(tranche, 255) || typeof nom !== 'string' || nom.length > 1000 || nomDeFichier(nom) === '')
        return null;
      noms.set(tranche, nomDeFichier(nom));
    }
    return noms;
  }

  // L'export des pistes s'écrit d'abord dans un dossier à part, dans celui qu'on a choisi : le moteur nomme ses fichiers
  // d'après la tranche, et rien de ce qui est déjà là ne doit recevoir leur nom. Fini, ils prennent le leur.
  const aRanger = new Map<string, { dossier: string; noms: ReadonlyMap<number, string>; cree: boolean }>();
  o.moteur.retoucher((m) => {
    if (m.type !== 'export_fini') return m;
    const attendu = aRanger.get(m.chemin);
    if (attendu === undefined) return m;
    aRanger.delete(m.chemin);
    const rate = m.ok === 1 ? ranger(m.chemin, attendu.dossier, attendu.noms) : null;
    if (m.ok !== 1) laisserLeDossier(m.chemin, attendu);
    if (rate !== null) return { ...m, ok: 0, chemin: attendu.dossier, texte: EXPORTER.pasRanges(m.chemin, rate) };
    return { ...m, chemin: attendu.dossier };
  });

  /** Un export qui ne s'est pas fait ne laisse ni son dossier de travail, ni le dossier qu'on avait fait pour lui. */
  function laisserLeDossier(travail: string, { dossier, cree }: { dossier: string; cree: boolean }): void {
    rmSync(travail, { recursive: true, force: true });
    if (!cree) return;
    try {
      rmdirSync(dossier);
    } catch {
      // Pas vide : ce qui y est n'est pas à nous.
    }
  }

  repondre(CANAUX.fichiersExporter, async (demande): Promise<Resultat<{ chemin: string }>> => {
    const d = objet(demande);
    const { quoi, format, frequence, mesures, deroule = false, chemin: donne } = d;
    const noms = bonsNoms(d['noms']);
    if (
      !entier(quoi, 1) ||
      !entier(frequence, 768_000) ||
      !entier(mesures, 0xffff) ||
      !EXPORTER.formats.some((x) => x.code === format) ||
      typeof format !== 'number' ||
      typeof deroule !== 'boolean' ||
      noms === null
    ) {
      return refus('badly asked export');
    }
    const partir = (chemin: string): Resultat<{ chemin: string }> => {
      // Des pistes dont l'app dit les noms : le moteur les écrit à part, dans le dossier choisi.
      let ou = chemin;
      if (quoi === 1 && noms.size > 0) {
        let cree: boolean;
        ou = join(chemin, `.export-${randomBytes(6).toString('hex')}`);
        try {
          cree = mkdirSync(chemin, { recursive: true }) !== undefined;
          mkdirSync(ou);
        } catch (e) {
          return echec('ecriture', String(e));
        }
        aRanger.set(ou, { dossier: chemin, noms, cree });
      }
      const parti = o.moteur.envoyer([
        deroule
          ? { type: 'exporter_deroule', chemin: ou, quoi, format, frequence }
          : { type: 'exporter', chemin: ou, quoi, format, frequence, mesures },
      ]);
      if (parti) return { ok: true, chemin };
      const attendu = aRanger.get(ou);
      if (attendu !== undefined) laisserLeDossier(ou, attendu);
      aRanger.delete(ou);
      return echec('moteur', 'the engine is not there');
    };
    if (donne !== undefined) {
      const bon = await destinationDonnee(donne, quoi);
      if (bon === null) return refus(`${String(donne)}: not a destination the app gave`);
      return bon.ok ? partir(bon.chemin) : bon;
    }
    return parBoite(async (f): Promise<Resultat<{ chemin: string }>> => {
      const chemin = quoi === 1 ? await demanderDossierPistes(f) : await demanderOuExporter(f, bonNom(d['nom']));
      if (chemin === null || !isAbsolute(chemin)) return echec('annule', '');
      if (await surUneCarte(chemin, o.volumes)) return echec('carte_ds', chemin);
      return partir(chemin);
    });
  });

  // Le menu suit la fenêtre que montre la page
  ipcMain.on(CANAUX.menuMontrer, (e, fenetre: unknown) => {
    if (!deNotrePage(e) || typeof fenetre !== 'object' || fenetre === null) return;
    const { neuve, lieux } = fenetre as { neuve?: unknown; lieux?: unknown };
    if (typeof neuve !== 'boolean' || !Array.isArray(lieux)) return;
    o.montrer({ neuve, lieux: lieux.filter((l) => typeof l === 'string') });
  });

  // Le projet ouvert
  ipcMain.on(CANAUX.documentDire, (e, etat: unknown) => {
    // Son chemin va dans la barre de la fenêtre, d'où il se glisse vers le Finder : un de ceux que l'app a donnés.
    if (deNotrePage(e)) o.document.dire(etat, (chemin) => projets.has(chemin));
  });
  ipcMain.on(CANAUX.documentEnregistre, (e, fait: unknown) => {
    if (deNotrePage(e)) o.document.enregistre(fait === true);
  });
  repondre(CANAUX.documentQuoiFaire, async (): Promise<Reponse> => {
    const f = o.fenetre();
    if (f === null || boite) return 'annuler';
    boite = true;
    try {
      return await demanderQuoiFaire(f, o.document.nom);
    } finally {
      boiteFermee();
    }
  });

  // Les sons à soi : la page dit la sorte et un chemin relatif qu'on lui a listé ; les vrais dossiers restent ici.
  repondre(CANAUX.sonsLister, () => o.sons.lister());
  repondre(CANAUX.sonsImporter, (sorte) =>
    parBoite(async (f): Promise<Resultat<{ sons: SonAMoi[] }>> => {
      if (!SORTES.includes(sorte as SorteDeSonAMoi)) return refus('not a kind of sound');
      const dossier = await demanderDossierSons(f);
      return dossier === null ? echec('annule', '') : o.sons.choisir(sorte as SorteDeSonAMoi, dossier);
    }),
  );
  repondre(CANAUX.sonsLire, (chemin) => o.sons.lire(chemin));
  repondre(CANAUX.sonsRetirer, () => refus('your folders are only read'));
  repondre(CANAUX.sonsDuLab, (chemin) => o.sons.lireDuLab(chemin));
  repondre(CANAUX.sonsLab, () => refus('the Lab is not on the Mac'));
  repondre(CANAUX.sonsRanger, (sorte, nom, wav) => o.sons.ranger(sorte, nom, wav));
  repondre(CANAUX.microPermission, () => permissionMicro());
  repondre(CANAUX.microDemander, () => demanderLeMicro());

  // Les projets de la DS, en lecture seule
  const donner = (dossier: DossierSds): DossierSds => {
    for (const f of dossier.fichiers) sds.add(f.chemin);
    return dossier;
  };
  repondre(CANAUX.dsCartes, async () => (await listerCartes(o.volumes)).map(donner));
  repondre(CANAUX.dsEcouterLeWifi, (oui) => o.wifi.ecouter(oui === true));
  repondre(CANAUX.dsRecus, async () => donner(await o.wifi.lister()));

  // Vers la DS : la page dit la demande, et laquelle des destinations qu'on lui a données ; jamais un chemin.
  repondre(CANAUX.versDsChercher, (oui) => o.versDs.chercher(oui === true));
  repondre(CANAUX.versDsPreparer, async (demande) =>
    typeof demande === 'string' && demande.length <= DEMANDE_MAX
      ? o.versDs.preparer(demande)
      : { ok: false, raison: 'moteur', detail: 'not a request, or too large' },
  );
  repondre(CANAUX.versDsEnvoyer, (pret, vers) => o.versDs.envoyer(String(pret), String(vers)));
  ipcMain.on(CANAUX.versDsArreter, (e) => {
    if (deNotrePage(e)) o.versDs.arreter();
  });

  // L'écran de l'iPad : ce que la page écrit lui est transmis tel quel, sans être lu.
  repondre(CANAUX.aquariumEcouter, (oui) => o.aquarium.ecouter(oui === true));
  ipcMain.on(CANAUX.aquariumDire, (e, nouvelle: unknown, tout: unknown) => {
    if (deNotrePage(e) && typeof nouvelle === 'string' && nouvelle.length < NOUVELLE_MAX)
      o.aquarium.dire(nouvelle, tout === true);
  });
  repondre(CANAUX.dsChoisirDossier, () =>
    parBoite(async (f): Promise<Resultat<{ dossier: DossierSds }>> => {
      const chemin = await demanderDossierSds(f);
      if (chemin === null) return echec('annule', '');
      const liste = await listerSds(chemin);
      return liste.ok ? { ok: true, dossier: donner(liste.dossier) } : liste;
    }),
  );
  // Le fichier que macOS a donné : la page le demande sans le nommer (recus.ts).
  repondre(CANAUX.fichiersPrendreRecu, (): SorteRecue | null => (boite ? null : o.recus.prendre()));
  repondre(CANAUX.fichiersLireRecu, async (): Promise<Resultat<FichierRecu>> => {
    const recu = await o.recus.juger();
    if (!recu.ok) return recu;
    if (recu.sorte === 'sds') return { ok: true, sorte: 'sds', dossier: donner(recu.dossier) };
    const lu = await lireProjet(recu.chemin);
    return lu.ok ? { ...lu, sorte: 'atelier' } : lu;
  });
  repondre(CANAUX.dsImporter, async (chemin): Promise<Resultat<ImportSds>> => {
    if (typeof chemin !== 'string' || !sds.has(chemin)) return refus('not a .sds from one of the app’s lists');
    return unParUn(() => importerSds(chemin, { programme: o.programme, travail: o.travail, arret: o.arret }));
  });
  // Un son à la fois : le Lab calcule sans compter.
  const unSon = parPaquets(1);
  repondre(CANAUX.labCuire, async (type, nom, wav): Promise<Resultat<SonCuit>> => {
    if (type !== 'pluck' && type !== 'talk' && type !== 'pad' && type !== 'tape') return refus('not a Lab type');
    if (!nomPourLeLab(nom) || !(wav instanceof Uint8Array) || wav.length > WAV_MAX) return refus('not a sample');
    return unSon(() => cuire(type, nom, wav, { moteur: o.programme, travail: o.travail, arret: o.arret }));
  });
  // Sa propre file : l'aperçu de celui qu'on regarde n'attend pas que toute la carte soit relue.
  const unSeul = parPaquets(1);
  repondre(CANAUX.dsApercu, async (octets): Promise<Resultat<ApercuDs>> => {
    if (!(octets instanceof Uint8Array) || octets.length > SDS_MAX) return refus('not a .sds');
    const programme = programmeDApercu(o.programme);
    return unSeul(() => apercevoir(octets, { programme, travail: o.travail, arret: o.arret }));
  });
}
