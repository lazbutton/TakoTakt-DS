// La feuille des sons unique (mac/PLAN-SIMPLE.md, S221), devant un faux moteur : ses entrées hors Expert, la grande
// feuille qui n'est qu'à Expert, le tri à l'oreille au clavier (vingt sons, quitter, reprendre au vingt et unième),
// « Show », ses lignes d'aide, et sa tenue aux six tailles. Ce qu'elle fait entendre et rend au vrai moteur :
// compo-sons et grille-sons.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-sons
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CLE_TRI } from '../../src/interface/ecrans/sonotheque/tri.svelte';
import { AIDE, SIMPLE_SONS as TRI } from '../../src/interface/textes/simple-sons';
import { SONS_FEUILLE as T } from '../../src/interface/textes/sons-feuille';
import { s } from './parcours';

const MELODIE_T = 3;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille="sons"]';
const CHAMP = `${FEUILLE} input`;
const GRILLE = 'section[data-zone="grille"] .tete .son';
const TRIER = `${FEUILLE} [data-aide="sons-trier"]`;
const CARTE = `${FEUILLE} [data-aide="sons-carte"]`;
const COMPTES = `${FEUILLE} [data-comptes]`;
const tuile = (id: string): string => `${FEUILLE} [data-son="${id}"]`;
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `simple-sons-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  const lire = <X>(code: string): Promise<X> => g.executer<X>(code);
  const quand = (expression: string): Promise<unknown> =>
    lire(`new Promise((ok, non) => {
      let k = 0;
      const voir = () => {
        let v; try { v = (${expression}); } catch { v = false; }
        if (v) ok(true); else if (++k > 500) non(new Error(${s(expression)})); else setTimeout(voir, 10);
      };
      voir();
    })`);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const existe = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)} !== null`);
  /** La feuille ouverte, d'après son dossier. */
  const feuille = (): Promise<string | null> =>
    lire(`document.querySelector('[data-feuille]')?.dataset.feuille ?? null`);
  const attendreLaFeuille = (nom: string | null): Promise<unknown> =>
    quand(`(document.querySelector('[data-feuille]')?.dataset.feuille ?? null) === ${s(nom)}`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const tuiles = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.dataset.son)`);
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}?.innerText.trim() ?? ''`);
  const expert = async (oui: boolean): Promise<void> => {
    await lire(`void window.compo.modes.mettreExpert(${String(oui)})`);
    await image();
  };
  /** Ce son est tenu, et son fichier lu : sa tuile dit « écoute ». */
  const attendreLEcoute = (id: string): Promise<unknown> =>
    quand(`${q(tuile(id))}?.getAttribute('aria-pressed') === 'true' &&
      ${q(tuile(id))}.textContent.includes(${s(T.ecoute)})`);

  /** La fenêtre sur la Mélodie, sans Expert. « neuve » oublie le tri d'un essai d'avant. */
  async function fenetre(neuve = true, l = 1440, h = 900): Promise<void> {
    await g.ouvrir('planche', l, h);
    if (neuve) await lire(`localStorage.removeItem(${s(CLE_TRI)})`);
    expect(await g.ouvrir('compo-Son', l, h)).toBe(false);
    await g.executer(POSEE);
    await expert(false);
    await lire(`void window.compo.lieux.choisirPiste(${MELODIE_T})`);
    await image();
  }
  /** La feuille, par le nom du son en tête de la grille : la recherche a le focus. */
  async function ouvrirParLaGrille(): Promise<void> {
    await cliquer(GRILLE);
    await attendreLaFeuille('sons');
    await quand(`document.activeElement === ${q(CHAMP)}`);
  }
  const trier = async (): Promise<void> => {
    await cliquer(TRIER);
    await quand(`${q(COMPTES)} !== null`);
  };

  it('hors Expert, le nom du son en tête de la grille et « New track » l’ouvrent ; la grande feuille ne s’ouvre pas', async () => {
    await fenetre();
    await ouvrirParLaGrille();
    expect(await existe(CARTE)).toBe(false);
    // Tous les sons, la famille de la piste (les solos) d'abord.
    expect(await attribut(`${FEUILLE} [data-rayon="tous"]`, 'aria-pressed')).toBe('true');
    expect((await tuiles())[0]).toMatch(/^solos\//);
    await g.photographier(join(DOSSIER, 'ouverture.png'));
    await g.touche('Escape');
    await attendreLaFeuille(null);

    await cliquer('section[data-zone="pistes"] [data-place="7"]');
    await quand(`${q('.nouvelle-piste')} !== null`);
    await cliquer('.nouvelle-piste .son');
    await attendreLaFeuille('sons');
    expect(await lire('window.compo.atelier.places.length')).toBe(7);
    await g.touche('Escape');
    await attendreLaFeuille(null);

    await lire(`void window.compo.lieux.ouvrir('sons-complet')`);
    for (let k = 0; k < 3; k++) await image();
    expect(await feuille()).toBeNull();
  });

  it('en Expert, « The map » mène à la grande feuille, qui se referme quand on quitte Expert', async () => {
    await fenetre();
    await expert(true);
    await ouvrirParLaGrille();
    expect(await texte(CARTE)).toBe(TRI.carte);
    await cliquer(CARTE);
    await attendreLaFeuille('sons-complet');
    await expert(false);
    await attendreLaFeuille(null);
  });

  it('trier vingt sons au clavier, quitter, rouvrir : le tri est là et reprend au vingt et unième', async () => {
    await fenetre();
    await ouvrirParLaGrille();
    await trier();
    const liste = await tuiles();
    expect(liste.length).toBeGreaterThan(30);
    const n = (k: number): string => liste[k] ?? '';
    await attendreLEcoute(n(0));
    // Pendant le tri, la recherche part : les flèches sont à « garder » et « jeter ».
    expect(await existe(CHAMP)).toBe(false);
    expect(await texte(COMPTES)).toBe(TRI.comptes(0, 0, liste.length));

    for (let k = 0; k < 20; k++) {
      await g.touche(k % 2 === 0 ? 'ArrowRight' : 'ArrowLeft');
      await attendreLEcoute(n(k + 1));
    }
    expect(await texte(COMPTES)).toBe(TRI.comptes(10, 10, liste.length - 20));
    expect(await attribut(tuile(n(0)), 'data-tri')).toBe('garde');
    expect(await attribut(tuile(n(1)), 'data-tri')).toBe('jete');
    await g.photographier(join(DOSSIER, 'tri.png'));

    // ↓ et ↑ passent sans rien décider.
    await g.touche('ArrowDown');
    await attendreLEcoute(n(21));
    await g.touche('ArrowUp');
    await attendreLEcoute(n(20));
    // Une flèche tenue ne juge pas des sons qu'on n'a pas entendus.
    await lire(
      `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true, bubbles: true, cancelable: true }))`,
    );
    await image();
    expect(await texte(COMPTES)).toBe(TRI.comptes(10, 10, liste.length - 20));

    // Fermée, rouverte : « Trier » reprend au vingt et unième.
    await g.touche('Escape');
    await attendreLaFeuille(null);
    await ouvrirParLaGrille();
    await trier();
    await attendreLEcoute(n(20));
    // La fenêtre rechargée : ce qui est gardé avec l'app revient.
    await fenetre(false);
    await ouvrirParLaGrille();
    await trier();
    await attendreLEcoute(n(20));
    expect(await texte(COMPTES)).toBe(TRI.comptes(10, 10, liste.length - 20));

    // « Done » : on revient à la liste, la recherche a le focus. Les jetés n'y sont plus.
    await cliquer(TRIER);
    await quand(`document.activeElement === ${q(CHAMP)}`);
    expect(await existe(COMPTES)).toBe(false);
    const restants = await tuiles();
    expect(restants.length).toBe(liste.length - 10);
    expect(restants).not.toContain(n(1));
    expect(restants).toContain(n(0));
    // « Show: Kept » : les dix gardés, et eux seuls.
    await cliquer(`${FEUILLE} [data-aide="sons-montrer"] [role=radio]:nth-of-type(2)`);
    const gardes = await tuiles();
    expect(gardes.sort()).toEqual(liste.filter((_, k) => k < 20 && k % 2 === 0).sort());
    await cliquer(`${FEUILLE} [data-aide="sons-montrer"] [role=radio]:nth-of-type(1)`);
    expect((await tuiles()).length).toBe(liste.length - 10);
  });

  it('les éléments neufs ont leur ligne d’aide', async () => {
    await fenetre();
    await expert(true);
    await ouvrirParLaGrille();
    for (const cle of Object.keys(AIDE)) expect(await existe(`${FEUILLE} [data-aide="${cle}"]`), cle).toBe(true);
  });

  it.each(TAILLES)('%i × %i : la feuille tient, ses boutons se touchent, au tri comme à la liste', async (l, h) => {
    await fenetre(true, l, h);
    // En Expert, son en-tête est au plus large : « The map » y est.
    await expert(true);
    await ouvrirParLaGrille();
    const tient = async (quoi: string): Promise<void> => {
      const r = await lire<{ x: number; y: number; d: number; b: number; deborde: boolean }>(`(() => {
        const f = ${q(`${FEUILLE} .feuille`)};
        const r = f.getBoundingClientRect();
        const e = f.querySelector('header');
        return { x: r.left, y: r.top, d: r.right, b: r.bottom, deborde: e.scrollWidth > e.clientWidth };
      })()`);
      expect(r.x >= 0 && r.y >= 52 && r.d <= l && r.b <= h && !r.deborde, `${quoi} : ${JSON.stringify(r)}`).toBe(true);
      // Ce qu'on touche n'est couvert par rien.
      for (const sel of [TRIER, CARTE, `${FEUILLE} aside .gestes button:last-child`])
        expect(
          await lire(`(() => { const e = ${q(sel)}; const r = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
          `${quoi} : ${sel}`,
        ).toBe(true);
    };
    await tient('la liste');
    await g.photographier(join(DOSSIER, `liste-${l}-${h}.png`), l, h);
    await trier();
    const liste = await tuiles();
    await attendreLEcoute(liste[0] ?? '');
    await g.touche('ArrowRight');
    await attendreLEcoute(liste[1] ?? '');
    await tient('le tri');
    await g.photographier(join(DOSSIER, `tri-${l}-${h}.png`), l, h);
  });
});
