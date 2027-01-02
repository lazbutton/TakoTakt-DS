// Tout le son à la place des notes (S825), sans écran : ce qui s'y range, à six tailles et d'un à huit bras ; ce que chaque étape
// dit d'elle ; la hauteur d'un niveau. Devant le vrai moteur : essais/app/compose-son.test.ts.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bureau } from '../../src/interface/bureau/etat.svelte';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { effetTire } from '../../src/interface/bureau/compose/son/tirer.svelte';
import { prise } from '../../src/interface/bureau/rec/prise.svelte';
import { son } from '../../src/interface/bureau/sound/etat.svelte';
import { nouveauGeste } from '../../src/interface/composants/gestes';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import type { MessageDuMoteur } from '../../src/pont/api';
import { placeDeCompose } from '../../src/interface/bureau/compose/place';
import { direLEtape } from '../../src/interface/bureau/compose/son/dire';
import { hauteurDuNiveau, sature } from '../../src/interface/bureau/compose/son/niveau';
import { FAMILLES } from '../../src/interface/bureau/sound/effets';
import { etapesDe } from '../../src/interface/bureau/sound/etapes';
import { placeSurPlace } from '../../src/interface/bureau/sound/place';
import { mettreEnPlace, type Boite } from '../../src/interface/bureau/place';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { appliquer, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise } from '../app/parcours';

const TAILLES = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1440]] as const; // prettier-ignore
const DEMO = laDemoReprise();
const [BASSE, KIT] = [1, 4];
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const regler = (tranche: number, rang: number, id: string, valeur: number): Operation =>
  ({ op: 'regler', adresse: { tranche, rang, id }, valeur }) as Operation;

describe('la place', () => {
  it.each(TAILLES)('%i × %i : rien ne se couvre, rien ne sort, et trois rangs de réglages tiennent', (l, h) => {
    const P = mettreEnPlace(l, h, { bras: false, droite: true, bas: 54, debout: true });
    for (let bras = 1; bras <= 8; bras++)
      for (const partage of [0, -1000, 60, 1000])
        for (const banque of [false, true])
          for (const bus of [false, true]) {
            const C = placeDeCompose(P.milieu, { s: P.s, bras, kit: false, partage, etage: 'son', banque }, P.droite ?? undefined); // prettier-ignore
            const b = C.son as Boite;
            const L = placeSurPlace(b, bus);
            const ou = `${bras} bras, ${partage}, ${banque ? 'banque' : ''} ${bus ? 'bus' : ''}`;
            if (!banque) expect(L.vues, ou).not.toBe(null);
            const { comparer = null, ...vues } = L.vues ?? {};
            // Le mot de « comparer » commence à douze unités de sa boîte.
            const c = comparer === null ? null : { ...comparer, x: comparer.x + 12, l: comparer.l - 12 };
            const tout = Object.entries({ chaine: L.chaine, fermer: L.fermer, cote: L.cote, ...vues, comparer: c }).flatMap(([nom, a]) => (a === null ? [] : [[nom, a] as const])); // prettier-ignore
            for (const [k, [nom, a]] of tout.entries()) {
              expect(Math.min(a.l, a.h), `${nom}, ${ou}`).toBeGreaterThan(18);
              expect(a.x >= b.x - 1e-9 && a.x + a.l <= b.x + b.l + 1e-9, `${nom}, ${ou}`).toBe(true);
              expect(a.y >= b.y - 1e-9 && a.y + a.h <= b.y + b.h + 1e-9, `${nom}, ${ou}`).toBe(true);
              for (const [autre, d] of tout.slice(k + 1)) {
                const touche = a.x < d.x + d.l - 0.01 && d.x < a.x + a.l - 0.01 && a.y < d.y + d.h - 0.01 && d.y < a.y + a.h - 0.01; // prettier-ignore
                expect(touche, `${nom} et ${autre}, ${ou}`).toBe(false);
              }
            }
            // Ses pages, trois rangs, un mot d'acte, MOVED BY. Un réglage a 34 unités de son mot à sa jauge : il lui en reste.
            expect((L.cote.h - 26 - 4 - 28 - 8 - 48) / 3, ou).toBeGreaterThanOrEqual(37.5);
            // MAC, PHONE et DS, puis PRINT, sous le panneau : trois lignes qui se lisent, un mot qui se touche.
            expect((C.mesures.h - 26) / 3, ou).toBeGreaterThanOrEqual(16);
            expect(C.carte.y + C.carte.h).toBeLessThanOrEqual(b.y + 1e-9);
          }
  });
});

describe('ce que dit une étape', () => {
  const dit = (p: Projet, tranche: number, e: string, fut = 0) => direLEtape(p, tranche, e as 'osc', fut);

  it('un filtre, son type et son ouverture ; éteints tous les deux, OFF', () => {
    const p = faire(DEMO, regler(BASSE, 0, 'filtre1.actif', 1), regler(BASSE, 0, 'filtre1.type', 0), regler(BASSE, 0, 'filtre1.coupure', 900), regler(BASSE, 0, 'filtre2.actif', 0)); // prettier-ignore
    const un = dit(p, BASSE, 'filtre');
    expect(un.allumee).toBe(true);
    expect(un.mots).toHaveLength(2);
    expect(un.mots[1]).toBe('900 HZ');
    expect(dit(faire(p, regler(BASSE, 0, 'filtre1.actif', 0)), BASSE, 'filtre')).toEqual({ allumee: false, mots: ['OFF'] }); // prettier-ignore
  });

  it('les LFO : celui qui mène ; aucun ne mène rien, OFF', () => {
    const fils = DEMO.pistes[BASSE]?.son.fils ?? [];
    const nu = faire(DEMO, ...fils.flatMap((f, rang): Operation[] => (f?.source.startsWith('lfo') === true ? [{ op: 'poser_fil', tranche: BASSE, rang, fil: null }] : []))); // prettier-ignore
    expect(dit(nu, BASSE, 'lfo')).toEqual({ allumee: false, mots: ['OFF'] });
    const mene = faire(nu, regler(BASSE, 0, 'lfo3.synchro', 0), regler(BASSE, 0, 'lfo3.vitesse', 5), { op: 'poser_fil', tranche: BASSE, rang: 20, fil: { source: 'lfo3', cible: 'filtre1.coupure', reglages: {} } }); // prettier-ignore
    expect(dit(mene, BASSE, 'lfo').mots[1]).toBe('5 HZ');
  });

  it('chaque effet, chaque étape : deux valeurs au plus, jamais un nombre nu ; éteint, OFF', () => {
    const lignes: string[] = [];
    const noter = (p: Projet, tranche: number, e: string): void => {
      const { allumee, mots } = dit(p, tranche, e);
      lignes.push(`${tranche} ${e} ${allumee ? '' : '(éteinte) '}${mots.join(' · ')}`);
      expect(mots.length > 0 && mots.length <= 2, e).toBe(true);
      for (const m of mots) expect(m, e).toMatch(/[A-Z%]/);
    };
    for (const t of [0, 1, 2, 3, KIT]) for (const e of etapesDe(DEMO, t)) noter(DEMO, t, e);
    for (const sorte of Object.values(FAMILLES).flat()) {
      const p = faire(DEMO, { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: neuf(BASSE, sorte) });
      lignes.push(sorte);
      noter(p, BASSE, 'fx0');
      expect(dit(faire(p, regler(BASSE, 0, 'emplacement.actif', 0)), BASSE, 'fx0')).toEqual({ allumee: false, mots: ['OFF'] }); // prettier-ignore
    }
    for (const t of [5, 6, 7]) for (const e of etapesDe(DEMO, t)) noter(DEMO, t, e);
    const ou = join(import.meta.dirname, '..', '..', '..', 'build');
    mkdirSync(ou, { recursive: true });
    writeFileSync(join(ou, 'compose-son-etapes.txt'), `${lignes.join('\n')}\n`);
  });
});

describe('le niveau entre deux étapes', () => {
  it('autant de décibels, autant de haut ; la pleine échelle en haut, rien en bas', () => {
    expect([hauteurDuNiveau(0), hauteurDuNiveau(1e-9), hauteurDuNiveau(1), hauteurDuNiveau(3)]).toEqual([0, 0, 1, 1]);
    const pas = (a: number): number => hauteurDuNiveau(a) - hauteurDuNiveau(a / 2);
    expect(pas(1)).toBeCloseTo(pas(0.25), 9);
    expect([sature(1), sature(0.9)]).toEqual([true, false]);
  });
});

describe('un effet rangé, puis emmené ailleurs du même geste', () => {
  const [MELODIE, ACCORDS] = [3, 0];
  const sortes = (t: number): (string | null)[] => (atelier.projet.pistes[t]?.effets ?? []).map((e) => e?.sorte ?? null); // prettier-ignore
  const notes = (): string => JSON.stringify(atelier.projet.pistes[MELODIE]?.pas);
  const position = (pas: number): MessageDuMoteur =>
    ({ type: 'position', lecture: 1, pas_morceau: pas, mesure: Math.floor(pas / 16), tempo: 120, scene: 0, scene_suivante: 255, mesure_scene: 0, accord: 0 }) as unknown as MessageDuMoteur; // prettier-ignore
  const jouee = (pas: number, note: number, velocite: number): MessageDuMoteur =>
    ({
      type: 'note_jouee',
      tranche: MELODIE,
      note,
      velocite,
      midi: 1,
      lecture: 1,
      pas_morceau: pas,
    }) as MessageDuMoteur;
  /** Quatre mesures, une note tous les quatre pas. */
  function jouer(): void {
    for (let pas = 0; pas < 64; pas += 4)
      pont.dire([position(pas), jouee(pas, 60 + ((pas / 4) % 12), 90), position(pas + 1.5), jouee(pas + 1.5, 60 + ((pas / 4) % 12), 0)]); // prettier-ignore
  }
  /** Le premier effet, une place de côté, puis hors de la chaîne ; comme la souris, sous un seul numéro. */
  function emmener(): void {
    const numero = nouveauGeste();
    const g = (x: number, y: number) => ({ x, y, dx: x, dy: y, sens: 'x', numero, maj: false, alt: false, cmd: false }) as const; // prettier-ignore
    son.aller('fx0');
    expect(effetTire.mener(0, g(60, 20), 62)).toBe(false);
    son.ranger(1, numero);
    expect(sortes(MELODIE).slice(0, 2)).toEqual(['echo', 'bits']);
    expect(effetTire.mener(0, g(60, -40), 62)).toBe(true);
  }

  let pont: FauxPont;
  let fins: (() => void)[] = [];
  beforeEach(async () => {
    pont = new FauxPont();
    pont.reponse = 'abandonner';
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont }));
    fins = [atelier.brancher(pont), magasin.brancher(pont)];
    pont.demarrer();
    const vider = (t: number): Operation[] => Array.from({ length: 8 }, (_, i) => ({ op: 'poser_effet', tranche: t, emplacement: i, effet: null })); // prettier-ignore
    const p = faire(DEMO, ...vider(MELODIE), ...vider(ACCORDS), { op: 'poser_effet', tranche: MELODIE, emplacement: 0, effet: neuf(MELODIE, 'bits') }, { op: 'poser_effet', tranche: MELODIE, emplacement: 1, effet: neuf(MELODIE, 'echo') }); // prettier-ignore
    expect(await atelier.ouvrirImporte(p)).toBe(true);
    magasin.presser();
    bureau.aller('compose');
    bureau.choisir(MELODIE);
    expect(son.ouvrir()).toBe(true);
    fins.push(prise.suivre());
  });
  afterEach(() => {
    effetTire.lacher();
    for (const f of fins.toReversed()) f();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('pendant REC : l’effet reprend sa place, la prise reste, et la copie en est', () => {
    const avant = notes();
    prise.basculer();
    jouer();
    const jouees = notes();
    expect(jouees).not.toBe(avant);
    emmener();
    expect(sortes(MELODIE).slice(0, 2)).toEqual(['bits', 'echo']);
    expect(notes()).toBe(jouees);
    // La console le prend, comme au lever de la souris.
    const { tire } = compose;
    compose.tire = null;
    tire?.lacher({ section: null, tranche: ACCORDS });
    effetTire.lacher();
    expect([sortes(ACCORDS)[0], sortes(MELODIE).slice(0, 2)]).toEqual(['bits', ['bits', 'echo']]);
    expect(notes()).toBe(jouees);
  });

  it('sans REC : lâché dans le vide, rien n’est à défaire, et le « défaire » d’avant est toujours le sien', () => {
    atelier.faire(regler(MELODIE, 0, 'tranche.volume', -9));
    const tout = JSON.stringify(atelier.projet);
    const { aAnnuler } = atelier;
    emmener();
    effetTire.lacher();
    expect([JSON.stringify(atelier.projet), atelier.aAnnuler, compose.tire]).toEqual([tout, aAnnuler, null]);
  });
});
