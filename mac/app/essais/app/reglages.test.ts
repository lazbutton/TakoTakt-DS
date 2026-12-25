// La feuille Réglages dans l'app entière, avec le vrai moteur sans carte son (sa sortie muette, qui avance à l'heure
// d'une carte) : la sortie, une carte absente, ce qui est gardé, les pages. La carte changée en jouant, le moteur
// relancé et la plus petite fenêtre : grille-reglages.test.ts.
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FINE } from '../../src/gen/registre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { REGLAGES as T } from '../../src/interface/textes/reglages';
import { attendreLaFin, lancerApp, type Lancee } from './lancer';

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('reglages', { ATELIER_RESTE: '1' });
  await app.resultat();
  await app.quand(`document.querySelector('.fenetre.grille') !== null`);
  await app.page(`(() => {
    window.erreurs = [];
    window.atelier.moteur.recevoir((lot) => window.erreurs.push(...lot.filter((m) => m.type === 'erreur')));
  })()`);
});
afterAll(async () => {
  app.processus.kill();
  await attendreLaFin(app.processus.pid ?? 0);
});

const BOITE = '[data-feuille="reglages"]';
/** Le nom que le moteur donne à sa sortie muette. */
const SANS_SON = 'No sound';
const s = JSON.stringify;
const texte = (): Promise<string> => app.page(`document.querySelector(${s(BOITE)}).innerText`);
/** Attend ce texte dans la fenêtre des réglages. */
const montre = (bout: string): Promise<unknown> =>
  app.quand(`document.querySelector(${s(BOITE)})?.textContent.includes(${s(bout)})`);
/** Clique, dans le groupe de ce nom, le choix qui porte ce texte. */
const choisir = (groupe: string, nom: string): Promise<unknown> =>
  app.page(`[...document.querySelectorAll('[data-feuille] [aria-label=${s(groupe)}] [role=radio]')]
    .find((b) => b.innerText.trim().split('\\n')[0] === ${s(nom)}).click()`);
const page = (nom: string): Promise<unknown> => choisir(T.titre, nom);
const photo = (nom: string): Promise<unknown> =>
  app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
/** La lecture avance : la position n'est plus celle-là. */
const position = `document.querySelector('header .position').textContent.trim()`;
const avance = async (): Promise<void> => {
  const ici = await app.page<string>(position);
  await app.quand(`${position} !== ${s(ici)}`);
};
const moteur = async (): Promise<{ etat: string; pid: number }> =>
  ((await app.demander({ faire: 'etat' })) as { moteur: { etat: string; pid: number } }).moteur;

describe('les réglages', () => {
  it('montrent la sortie du moteur', async () => {
    await app.demander({ faire: 'menu', id: 'reglages' });
    await montre(`${SANS_SON} · 48${FINE}kHz`);
    const t = await texte();
    for (const bout of [T.son.systeme, SANS_SON, `44.1${FINE}kHz`, `96${FINE}kHz`, '1024']) {
      expect(t).toContain(bout);
    }
    await photo('son');
  });

  it('une carte qui n’est pas là : une erreur, et la lecture continue', async () => {
    await app.demander({ faire: 'menu', id: 'lire' });
    await avance();
    await app.page(`window.atelier.moteur.etat().then((e) => window.atelier.moteur.envoyer(e.lancement,
      [{ type: 'sortie', id: 'partie', frequence: 0, bloc: 0 }]))`);
    await app.quand('window.erreurs.length > 0');
    await avance();
    expect((await moteur()).etat).toBe('pret');
  });

  it('gardent la sortie choisie', async () => {
    await app.demander({ faire: 'menu', id: 'reglages' });
    await app.quand(`document.querySelector(${s(`${BOITE} [data-en-ce-moment]`)}) !== null`);
    await choisir(T.son.sortie, SANS_SON);
    await choisir(T.son.frequence, `96${FINE}kHz`);
    await choisir(T.son.bloc, '256');
    await montre(`${SANS_SON} · 96${FINE}kHz · ${T.son.echantillons(256)}`);
    expect(await app.page(`JSON.parse(localStorage.getItem('atelier.sortie'))`)).toEqual({
      id: 'muette',
      nom: SANS_SON,
      frequence: 96000,
      bloc: 256,
    });
    expect((await moteur()).etat).toBe('pret');
  });

  it('les autres pages : claviers (aucun n’est branché), raccourcis, À propos avec les licences', async () => {
    await page(T.onglets[1]);
    await montre(CLAVIERS.page.aucun);
    await montre(CLAVIERS.page.nullePart);
    await photo('claviers');
    await page(T.onglets[2]);
    await montre('⇧⌘S');
    await photo('raccourcis');
    await page(T.onglets[3]);
    await montre(T.apropos.travail);
    const t = await texte();
    for (const bout of [T.apropos.moteur(''), 'Electron', 'Svelte', 'OFL-1.1']) expect(t).toContain(bout);
    expect(t).not.toContain('vite');
    await photo('apropos');
  });
});
