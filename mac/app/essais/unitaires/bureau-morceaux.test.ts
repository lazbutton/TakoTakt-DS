// Un morceau qui s'enregistre seul, et qu'un autre appareil change aussi (S650), dans la page, devant un faux dossier en
// mémoire. Les vrais fichiers : morceaux.test.ts.
import { createHash } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { faireVoir, leJour, leMoment } from '../../src/interface/bureau/feuilles/songs/loi';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { AU_PLUS, CALME, Seul } from '../../src/interface/etat/seul.svelte';
import { appliquer, auMorceau, ecrireProjet, lireProjet, projetNeuf, valeurDe, type Projet } from '../../src/modele';
import type { Echec, FichierEcrit, MessageDeLInterface, Pont, Resultat } from '../../src/pont/api';
import { nomDuSecond } from '../../src/pont/partage';
import { FausseHorloge } from './horloge';

const marqueDe = (t: string): string => createHash('sha256').update(t).digest('hex');
const TEMPO = auMorceau('morceau.tempo');
const auTempo = (v: number, p: Projet = projetNeuf('')): Projet =>
  appliquer(p, { op: 'regler', adresse: TEMPO, valeur: v }).projet;
const tempoDe = (texte: string | undefined): number => valeurDe(lireProjet(texte ?? ''), TEMPO);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Le dossier, comme le tient l'app (principal/morceaux.ts), sans disque. */
class FauxDossier {
  readonly fichiers = new Map<string, string>();
  readonly avant = new Map<string, string>();
  /** Ce que répondent les écritures qui échouent ; null : elles réussissent. */
  panne: Echec | null = null;
  /** Combien d'écritures, et une attente avant chacune. */
  ecritures = 0;
  retard = 0;
  poser(chemin: string, texte: string): void {
    this.fichiers.set(chemin, texte);
  }
  async ecrire(chemin: string, texte: string, marque: string | undefined): Promise<Resultat<FichierEcrit>> {
    if (this.retard > 0) await new Promise((ok) => setTimeout(ok, this.retard));
    if (this.panne !== null) return this.panne;
    this.ecritures++;
    const la = this.fichiers.get(chemin);
    const separe = la !== undefined && marque !== undefined && marqueDe(la) !== marque;
    const ou = separe ? nomDuSecond(chemin, 'Studio') : chemin;
    this.fichiers.set(ou, texte);
    return { ok: true, chemin: ou, nom: ou, marque: marqueDe(texte), separe };
  }
  readonly pont: NonNullable<Pont['dossier']> = {
    lister: () => Promise.resolve({ ok: true, sorte: 'icloud', refuse: false, morceaux: [] }),
    ranger: (nom, texte) => this.ecrire(this.fichiers.has(nom) ? `${nom} 2` : nom, texte, undefined),
    relire: (chemin, marque) => {
      const texte = this.fichiers.get(chemin);
      if (texte === undefined) return Promise.resolve({ ok: false, raison: 'absent', detail: '' });
      const lu = marqueDe(texte) === marque ? null : { chemin, nom: chemin, texte, marque: marqueDe(texte) };
      return Promise.resolve({ ok: true, lu });
    },
    garderAvant: (chemin, texte) => Promise.resolve(void this.avant.set(chemin, texte)),
    revenir: (chemin) => {
      const [texte, la] = [this.avant.get(chemin) ?? '', this.fichiers.get(chemin) ?? ''];
      this.fichiers.set(chemin, texte);
      this.avant.set(chemin, la);
      return Promise.resolve({ ok: true, chemin, nom: chemin, texte, marque: marqueDe(texte) });
    },
    renommer: (chemin, nom) => {
      this.fichiers.set(nom, this.fichiers.get(chemin) ?? '');
      this.fichiers.delete(chemin);
      return Promise.resolve({ ok: true, chemin: nom, nom });
    },
    copier: () => Promise.reject(new Error('pas ici')),
    jeter: () => Promise.reject(new Error('pas ici')),
    suivre: () => () => undefined,
  };
}

async function monter(ouvert?: Projet) {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const d = new FauxDossier();
  pont.dossier = d.pont;
  pont.fichiers = {
    ...pont.fichiers,
    enregistrer: (chemin, texte, marque) => d.ecrire(chemin, texte, marque),
    enregistrerSous: () => Promise.reject(new Error('aucune boîte ne doit s’ouvrir')),
    rouvrir: (chemin) => {
      const texte = d.fichiers.get(chemin) ?? '';
      return Promise.resolve({ ok: true, chemin, nom: chemin, texte, marque: marqueDe(texte) });
    },
  };
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  a.enregistrerSeul(true);
  const seul = new Seul(a);
  if (ouvert !== undefined) {
    d.poser('Kelp', ecrireProjet(ouvert));
    await a.rouvrir('Kelp');
  } else await a.nouveau();
  /** Tourne le tempo ; ce que l'effet de la page ferait ensuite. */
  const regler = (v: number, geste?: number): void => {
    a.regler(TEMPO, v, geste);
    seul.noter();
  };
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  messages();
  const passe = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
  return { a, d, pont, seul, regler, messages, passe };
}

describe('il s’enregistre seul', () => {
  it('neuf, il ne s’écrit pas tant qu’on n’y touche pas ; puis dans le dossier, une fois la main levée', async () => {
    const { a, d, seul, regler, passe } = await monter();
    seul.noter();
    await passe(60_000);
    expect([d.ecritures, a.fichier]).toEqual([0, null]);
    regler(130);
    await passe(CALME - 1);
    expect(d.ecritures).toBe(0);
    await passe(1);
    expect([d.ecritures, a.modifie, a.fichier?.nom]).toEqual([1, false, a.titre]);
    expect(tempoDe(d.fichiers.get(a.fichier?.chemin ?? ''))).toBe(130);
    // La suite va au même endroit, et rien ne s'annonce.
    regler(131);
    await passe(CALME);
    expect([d.fichiers.size, d.ecritures, a.annonce]).toEqual([1, 2, null]);
  });

  it('la main qui ne se lève pas : dix secondes au plus, et le geste reste une seule annulation', async () => {
    const { a, d, regler, passe } = await monter(auTempo(120));
    for (let i = 0; i < 24; i++) {
      regler(121 + i, 7);
      await passe(1000);
    }
    expect(d.ecritures).toBe(2);
    expect(24 * 1000).toBeGreaterThan(2 * AU_PLUS);
    a.annuler();
    expect(a.valeur(TEMPO)).toBe(120);
    expect(a.modifie).toBe(true);
  });

  it('pas pendant une prise : à sa fin', async () => {
    const { a, d, regler, passe } = await monter(auTempo(120));
    const finir = a.ouvrirUnePrise({ avantDeFaire: () => undefined, defaite: () => undefined });
    regler(130);
    await passe(30_000);
    expect(d.ecritures).toBe(0);
    finir();
    await passe(0);
    expect([d.ecritures, tempoDe(d.fichiers.get('Kelp'))]).toEqual([1, 130]);
  });

  it('en ouvrir un autre l’écrit d’abord, sans rien demander ; fermer l’app aussi', async () => {
    const { a, d, pont, regler } = await monter(auTempo(120));
    d.poser('Low Tide', ecrireProjet(auTempo(96)));
    regler(130);
    expect(pont.documents.at(-1)).toMatchObject({ modifie: true, seul: true });
    // La réponse à la question, si elle se posait : « annuler », et rien ne s'ouvrirait.
    pont.reponse = 'annuler';
    await a.rouvrir('Low Tide');
    expect([a.titre, tempoDe(d.fichiers.get('Kelp'))]).toEqual(['Low Tide', 130]);
    regler(97);
    expect(await pont.fermer()).toBe(true);
    expect(tempoDe(d.fichiers.get('Low Tide'))).toBe(97);
  });

  it('deux écritures se suivent : la seconde sait ce qu’a laissé la première', async () => {
    const { a, d, regler, passe } = await monter(auTempo(120));
    d.retard = 400;
    regler(130);
    await passe(CALME);
    // La première est en route.
    regler(131);
    const fait = a.enregistrer();
    await passe(1000);
    expect([await fait, a.modifie, [...d.fichiers.keys()]]).toEqual([true, false, ['Kelp']]);
    expect(tempoDe(d.fichiers.get('Kelp'))).toBe(131);
  });

  it('un disque plein : une annonce, la barre le dit tant que cela dure, et ce n’est pas perdu', async () => {
    const { a, d, pont, seul, regler, passe } = await monter(auTempo(120));
    d.panne = { ok: false, raison: 'ecriture', detail: 'ENOSPC' };
    regler(130);
    await passe(CALME);
    expect([seul.rate, a.annonce?.erreur, a.modifie]).toEqual(['ecriture', true, true]);
    a.annoncer('');
    regler(131);
    await passe(20_000);
    expect([seul.rate, a.annonce]).toEqual(['ecriture', null]);
    // Il ne s'écrit pas : la question vaut mieux que de le perdre.
    pont.reponse = 'annuler';
    await a.nouveau();
    expect(a.titre).toBe('Kelp');
    d.panne = null;
    await passe(20_000);
    seul.noter();
    expect([seul.rate, a.modifie, tempoDe(d.fichiers.get('Kelp'))]).toEqual([null, false, 131]);
  });

  it('le dossier ne répond pas : la barre dit qu’il attend, l’app peut se fermer, et il s’écrit dès que c’est possible', async () => {
    const { a, d, seul, regler, passe } = await monter(auTempo(120));
    d.panne = { ok: false, raison: 'attend', detail: 'the folder does not answer' };
    regler(130);
    await passe(CALME);
    expect([seul.rate, a.annonce?.erreur, a.modifie]).toEqual(['attend', true, true]);
    // Ce que demande l'app en se fermant : il est à l'abri, rien ne la retient.
    expect(await a.enregistrer()).toBe(true);
    d.panne = null;
    await passe(20_000);
    seul.noter();
    expect([seul.rate, a.modifie, tempoDe(d.fichiers.get('Kelp'))]).toEqual([null, false, 130]);
  });

  it('d’une carte ou d’un disque où l’on n’écrit pas : il continue dans le dossier', async () => {
    const { a, d, pont, regler, passe } = await monter(auTempo(120));
    pont.fichiers = { ...pont.fichiers, enregistrer: () => Promise.resolve({ ok: false, raison: 'carte_ds', detail: '' }) }; // prettier-ignore
    regler(130);
    await passe(CALME);
    expect([a.fichier?.chemin, a.modifie, a.annonce, tempoDe(d.fichiers.get('Kelp'))]).toEqual(['Kelp 2', false, null, 120]); // prettier-ignore
    expect(tempoDe(d.fichiers.get('Kelp 2'))).toBe(130);
  });

  it('dans la fenêtre d’avant, rien ne change : il se dit modifié, et ne s’écrit pas', async () => {
    const { a, d, pont, regler, passe } = await monter(auTempo(120));
    a.enregistrerSeul(false);
    regler(130);
    await passe(60_000);
    expect(d.ecritures).toBe(0);
    expect(pont.documents.at(-1)).toEqual({ nom: 'Kelp', chemin: 'Kelp', modifie: true });
  });
});

describe('changé sur un autre appareil', () => {
  it('rien de neuf ici : on prend le sien, sans arrêter la musique, et l’ancien se garde', async () => {
    const { a, d, messages } = await monter(auTempo(120));
    a.lire();
    messages();
    d.poser('Kelp', ecrireProjet(auTempo(140)));
    expect(await a.relireAilleurs()).toBe(true);
    expect([a.valeur(TEMPO), a.modifie, a.titre]).toEqual([140, false, 'Kelp']);
    expect(messages().map((m) => m.type)).toEqual(['reglage']);
    expect(tempoDe(d.avant.get('Kelp'))).toBe(120);
    // Et le suivant s'écrit à sa place, sans faire deux morceaux.
    a.regler(TEMPO, 141);
    expect(await a.ecrireEnPassant()).toBe('ecrit');
    expect([...d.fichiers.keys()]).toEqual(['Kelp']);
    expect(await a.relireAilleurs()).toBe(false);
  });

  it('changé des deux côtés : les deux restent, et l’on continue dans le sien', async () => {
    const { a, d, regler, passe } = await monter(auTempo(120));
    regler(130);
    d.poser('Kelp', ecrireProjet(auTempo(140)));
    expect(await a.relireAilleurs()).toBe(false);
    expect(a.valeur(TEMPO)).toBe(130);
    await passe(CALME);
    expect([a.titre, a.modifie]).toEqual(['Kelp (Studio)', false]);
    expect([tempoDe(d.fichiers.get('Kelp')), tempoDe(d.fichiers.get('Kelp (Studio)'))]).toEqual([140, 130]);
    regler(131);
    await passe(CALME);
    expect(d.fichiers.size).toBe(2);
  });

  it('illisible, ou d’une app plus neuve : on garde le nôtre', async () => {
    const { a, d } = await monter(auTempo(120));
    d.poser('Kelp', '{"rien": 1}');
    expect(await a.relireAilleurs()).toBe(false);
    expect(a.valeur(TEMPO)).toBe(120);
  });
});

describe('renommer, revenir', () => {
  it('le fichier change de nom ; ce qui s’écrit ensuite y va', async () => {
    const { a, d, regler, passe } = await monter(auTempo(120));
    regler(130);
    expect(await a.renommer('Low Tide')).toBe(true);
    await passe(CALME);
    expect([[...d.fichiers.keys()], tempoDe(d.fichiers.get('Low Tide')), a.titre]).toEqual([['Low Tide'], 130, 'Low Tide']); // prettier-ignore
  });
  it('sans fichier encore, c’est sous ce nom qu’il en aura un', async () => {
    const { a, d, seul, passe } = await monter();
    await a.renommer('First');
    seul.noter();
    await passe(CALME);
    expect([...d.fichiers.keys()]).toEqual(['First']);
  });
  it('la version d’avant revient, et celle d’aujourd’hui, écrite entière, devient celle d’avant', async () => {
    const { a, d, regler } = await monter(auTempo(120));
    d.avant.set('Kelp', ecrireProjet(auTempo(100)));
    regler(130);
    expect(await a.revenir()).toBe(true);
    expect([a.valeur(TEMPO), a.modifie, tempoDe(d.avant.get('Kelp'))]).toEqual([100, false, 130]);
  });
});

describe('la feuille des morceaux', () => {
  it('dit quand', () => {
    const maintenant = new Date(2026, 11, 29, 10, 0).getTime();
    const le = (...x: [number, number, number, number, number]): number => new Date(...x).getTime();
    expect(leJour(le(2026, 11, 29, 0, 5), maintenant)).toBe('TODAY');
    expect(leJour(le(2026, 11, 28, 23, 59), maintenant)).toBe('YESTERDAY');
    expect(leJour(le(2026, 11, 25, 12, 0), maintenant)).toBe('FRIDAY');
    expect(leJour(le(2026, 11, 20, 12, 0), maintenant)).toBe('DEC 20');
    expect(leJour(le(2025, 6, 3, 12, 0), maintenant)).toBe('JUL 3 2025');
    // Une horloge en avance, sur un autre appareil.
    expect(leJour(le(2026, 11, 30, 12, 0), maintenant)).toBe('DEC 30');
    expect(leMoment(le(2026, 11, 29, 9, 5), maintenant)).toBe('TODAY 09:05');
  });
  it('fait voir celui qu’on choisit sans bouger plus qu’il ne faut', () => {
    expect([faireVoir(0, 3, 5, 20), faireVoir(0, 5, 5, 20), faireVoir(8, 3, 5, 20)]).toEqual([0, 1, 3]);
    expect([faireVoir(18, 19, 5, 20), faireVoir(3, 0, 5, 2)]).toEqual([15, 0]);
  });
});
