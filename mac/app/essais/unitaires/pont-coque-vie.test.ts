// La vie de l'app du côté de la page (S452), sans fenêtre : l'ordre dans lequel le pont fait suivre ce que dit la coque
// (pont-coque/vie.ts), puis ce qu'en fait l'établi (interface/etabli/vie.svelte.ts) : ce qui se lâche, la partie que le
// moteur tient à sa place, ce qui s'oublie, ce qui se dit d'un dessin. Devant le vrai moteur : essais/app/etabli-vie.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { ondes } from '../../src/interface/etat/ondes.svelte';
import { etabli } from '../../src/interface/etat/etabli.svelte';
import { battement } from '../../src/interface/etabli/battement.svelte';
import { partieQuiTourne } from '../../src/interface/etabli/boucle.svelte';
import { briques } from '../../src/interface/etabli/briques.svelte';
import { largeurPetit } from '../../src/interface/etabli/lettres';
import { AnnoncesDeLApp, CLE_CASQUE, vivreAvecLApp } from '../../src/interface/etabli/vie.svelte';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { enCourt, ETABLI_VIE } from '../../src/interface/textes/etabli-vie';
import { SIMPLE_DEPART } from '../../src/interface/textes/simple-depart';
import type { MomentDeVie, Pont, RaisonFichier } from '../../src/pont/api';
import { poser } from '../../src/pont-coque/poser';
import { VieDeLApp } from '../../src/pont-coque/vie';
import { FausseCoque } from './pont-coque-faux';

const RAISONS = Object.keys(COQUE.fichiers).filter((r) => r !== 'annule') as RaisonFichier[];

describe('le pont', () => {
  it('derrière : l’interface lâche, le moteur cesse d’être surveillé, le morceau s’enregistre ; devant, l’inverse', () => {
    const coque = new FausseCoque();
    const vus: string[] = [];
    const vie = new VieDeLApp({
      vie: coque.vie,
      surveiller: (m) => vus.push(`moteur ${m}`),
      garder: () => vus.push('garder'),
    });
    const fin = vie.suivre((m) => vus.push(`page ${m}`));
    for (const m of ['derriere', 'memoire', 'devant', 'casque'] as const) coque.vivre(m);
    expect(vus).toEqual([
      'page derriere',
      'moteur derriere',
      'garder',
      'page memoire',
      'moteur devant',
      'page devant',
      'page casque',
    ]);
    fin();
    coque.vivre('derriere');
    expect(vus.slice(7)).toEqual(['moteur derriere', 'garder']);
  });

  it('un écran qui échoue n’empêche pas le morceau de s’enregistrer', () => {
    const dit = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const coque = new FausseCoque();
    const garder = vi.fn();
    const vie = new VieDeLApp({ vie: coque.vie, surveiller: () => undefined, garder });
    vie.suivre(() => {
      throw new Error('exprès');
    });
    coque.vivre('derriere');
    expect([garder.mock.calls.length, dit.mock.calls.length]).toEqual([1, 1]);
    dit.mockRestore();
  });

  it('un casque dit avant l’interface l’attend ; le reste ne s’attend pas', () => {
    const coque = new FausseCoque();
    const vie = new VieDeLApp({ vie: coque.vie, surveiller: () => undefined, garder: () => undefined });
    coque.vivre('casque');
    coque.vivre('memoire');
    const vus: MomentDeVie[] = [];
    vie.suivre((m) => vus.push(m));
    vie.suivre((m) => vus.push(m));
    expect(vus).toEqual(['casque']);
  });

  it('donne à l’écran verrouillé le nom du morceau, une fois par nom', () => {
    const coque = new FausseCoque();
    const pont = poser(coque, { page: null, rangement: null, journal: () => undefined });
    for (const nom of ['Demo', 'Demo', 'Autre']) pont.document.dire({ nom, chemin: null, modifie: false });
    expect(coque.titres).toEqual(['Demo', 'Autre']);
  });
});

describe('les mots', () => {
  it('chaque échec de fichier et de projet a les siens, qui tiennent dans le dessin', () => {
    const phrases = [
      ...RAISONS.map((r) => COQUE.fichiers[r]),
      ...Object.values(CADRE.projets),
      CADRE.annonces.sortie,
      CADRE.annonces.exportCoupe,
      CADRE.annonces.exportRate('no space left'),
      SIMPLE_DEPART.disparu('Demo'),
      SIMPLE_DEPART.refuse('Demo'),
    ];
    for (const p of phrases) {
      expect(enCourt(p), p).not.toBe(ETABLI_VIE.autre);
      expect(enCourt(p).length, p).toBeLessThanOrEqual(20);
    }
    expect(enCourt('Something nobody wrote down')).toBe(ETABLI_VIE.autre);
    // Le dessin du casque coupe un nom plus long (annonce-casque.js).
    expect(largeurPetit(ETABLI_VIE.casque.toUpperCase())).toBeLessThanOrEqual(46);
  });
});

describe('l’établi', () => {
  let faux: FauxPont;
  let moments: ((m: MomentDeVie) => void)[] = [];
  let fins: (() => void)[] = [];
  let annonces: AnnoncesDeLApp;
  /** Ce que font les effets de la page (ici, sans page, ils ne tournent pas). */
  const relever = (): void => {
    annonces.releverLesErreurs();
    annonces.releverLeMoteur();
    annonces.passer();
    partieQuiTourne.dire();
  };
  const garde = new Map<string, string>();
  const passer = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
  const vivre = async (m: MomentDeVie): Promise<void> => {
    for (const s of moments) s(m);
    relever();
    await passer(20);
  };
  /** Ce qui est parti au moteur, par sorte. */
  const partis = (type: string): unknown[] => faux.envoyes.filter((m) => m.type === type);
  /** Un écran sur la page, où une annonce peut passer. */
  const ecran = (id = 'iris'): (() => void) => briques.poser({ id, ou: 'etabli', tenue: () => false });

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('localStorage', {
      getItem: (c: string) => garde.get(c) ?? null,
      setItem: (c: string, v: string) => void garde.set(c, v),
      removeItem: (c: string) => void garde.delete(c),
    });
    garde.clear();
    moments = [];
    faux = new FauxPont();
    annonces = new AnnoncesDeLApp();
    fins = [magasin.brancher(faux)];
    const vie: Pont['vie'] = {
      suivre: (s) => {
        moments.push(s);
        return () => void (moments = moments.filter((x) => x !== s));
      },
    };
    fins.push(vivreAvecLApp({ ...faux, vie } as unknown as Pont, { reveil: false, annonces }));
    faux.demarrer();
    await passer(50);
    relever();
    faux.lots.length = 0;
  });
  afterEach(() => {
    for (const f of fins) f();
    etabli.fermer();
    etabli.aller('sound');
    partieQuiTourne.oui = false;
    atelier.annoncer('');
    briques.passage = null;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('derrière, rien ne reste tenu : la page perd la main, et les notes se relâchent', async () => {
    const perdue = vi.fn();
    window.addEventListener('blur', perdue);
    atelier.jeu.jouer(0, 60, 100);
    await vivre('derriere');
    expect(perdue).toHaveBeenCalledOnce();
    expect(atelier.jeu.notes).toEqual([]);
    expect(partis('tout_relacher')).toHaveLength(1);
  });

  it('le moteur tient la partie, devant comme derrière : passer derrière et revenir ne dit rien de plus', async () => {
    await vivre('derriere');
    await vivre('devant');
    expect(partis('partie_tenue')).toEqual([]);
    // À COMPOSE, l'établi à l'écran, la dernière partie tourne d'elle-même ; LOOP tient celle qui joue.
    etabli.aller('compose');
    const oter = partieQuiTourne.montrer();
    await vivre('derriere');
    await vivre('devant');
    partieQuiTourne.oui = true;
    await vivre('derriere');
    await vivre('derriere');
    await vivre('devant');
    oter();
    await vivre('devant');
    partieQuiTourne.oui = false;
    await vivre('devant');
    expect(partis('partie_tenue').map((m) => (m as { laquelle: number }).laquelle)).toEqual([2, 1, 0]);
  });

  it('la mémoire basse : les ondes s’oublient ; les images aussi, mais seulement derrière', async () => {
    const oublier = vi.spyOn(ondes, 'oublier');
    const lacher = vi.fn();
    const oter = battement.inscrire({ sale: false, dessiner: () => undefined, lacher });
    await vivre('memoire');
    expect([oublier.mock.calls.length, lacher.mock.calls.length]).toEqual([1, 0]);
    await vivre('derriere');
    await vivre('memoire');
    expect([oublier.mock.calls.length, lacher.mock.calls.length]).toEqual([2, 1]);
    oter();
    oublier.mockRestore();
  });

  it('un casque sans fil se dit une fois, quand il y a un écran pour le dire', async () => {
    await vivre('casque');
    expect([briques.passage, garde.get(CLE_CASQUE)]).toEqual([null, undefined]);
    fins.push(ecran());
    relever();
    expect(briques.passage).toMatchObject({ ecran: 'annonce-casque', etat: { nom: ETABLI_VIE.casque } });
    expect(garde.has(CLE_CASQUE)).toBe(true);
    await passer(5000);
    briques.passage = null;
    await vivre('casque');
    expect(briques.passage).toBeNull();
  });

  it('ce que l’app annonce d’erreur se dit d’un dessin, une chose à la fois ; une bonne nouvelle ne se dit pas', async () => {
    fins.push(ecran());
    atelier.annoncer(CADRE.annonces.enregistre('Demo'));
    relever();
    expect(briques.passage).toBeNull();
    atelier.annoncer(COQUE.fichiers.trop_grand, true);
    relever();
    expect(briques.passage).toMatchObject({ ecran: 'annonce-oups', etat: { quoi: 'File too big' } });
    // Dite une fois : elle reste à l'app, comme sur le Mac, et ne repasse pas.
    expect(atelier.annonce?.erreur).toBe(true);
    atelier.annoncer(CADRE.projets.contenu, true);
    relever();
    expect(briques.passage).toMatchObject({ etat: { quoi: 'File too big' } });
    await passer(2300);
    relever();
    expect(briques.passage).toMatchObject({ etat: { quoi: 'Damaged song' } });
    await passer(2300);
    briques.passage = null;
    relever();
    expect(briques.passage).toBeNull();
  });

  it('le moteur tombé se dit ; parti pour de bon, une feuille l’ouvre, et se referme quand il revient', async () => {
    fins.push(ecran());
    faux.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    relever();
    expect(briques.passage).toMatchObject({ ecran: 'annonce-oups', etat: { quoi: ETABLI_VIE.moteur.relance } });
    faux.changer({ etat: 'absent', raison: 'arrete', detail: '' });
    relever();
    expect(etabli.choix).toBe('panne');
    faux.demarrer('arrete');
    relever();
    expect(etabli.choix).toBeNull();
  });
});
