// La fenêtre des réglages dans l'app entière, avec le vrai moteur sans carte son (sa sortie muette, qui
// avance à l'heure d'une carte) : la sortie changée pendant la lecture, le moteur relancé, chaque page.
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FINE } from '../../src/gen/registre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { attendreLaFin, lancerApp, montrerLInterface, type Lancee } from './lancer';

let app: Lancee;
beforeAll(async () => {
  app = lancerApp('reglages', { ATELIER_RESTE: '1' });
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
  await app.page(`(() => {
    window.erreurs = [];
    window.atelier.moteur.recevoir((lot) => window.erreurs.push(...lot.filter((m) => m.type === 'erreur')));
  })()`);
});
afterAll(async () => {
  app.processus.kill();
  await attendreLaFin(app.processus.pid ?? 0);
});

const BOITE = 'dialog[open]';
const s = JSON.stringify;
const texte = (): Promise<string> => app.page(`document.querySelector(${s(BOITE)}).innerText`);
/** Attend ce texte dans la fenêtre des réglages. */
const montre = (bout: string): Promise<unknown> =>
  app.quand(`document.querySelector(${s(BOITE)})?.textContent.includes(${s(bout)})`);
/** Clique, dans le groupe de ce nom, le choix qui porte ce texte. */
const choisir = (groupe: string, nom: string): Promise<unknown> =>
  app.page(`[...document.querySelectorAll('dialog [aria-label=${s(groupe)}] button')]
    .find((b) => b.textContent.trim() === ${s(nom)}).click()`);
const page = (nom: string): Promise<unknown> => choisir('Réglages', nom);
const photo = (nom: string): Promise<unknown> =>
  app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
const pasDuMorceau = (): Promise<string> =>
  app.page(`document.querySelector('[aria-label^="Position"]').textContent.trim()`);
/** La lecture avance : la position n'est plus celle-là. */
const avance = async (): Promise<void> => {
  const ici = await pasDuMorceau();
  await app.quand(`document.querySelector('[aria-label^="Position"]').textContent.trim() !== ${s(ici)}`);
};
const moteur = async (): Promise<{ etat: string; pid: number }> =>
  ((await app.demander({ faire: 'etat' })) as { moteur: { etat: string; pid: number } }).moteur;

describe('les réglages', () => {
  it('montrent la sortie du moteur', async () => {
    await app.demander({ faire: 'menu', id: 'reglages' });
    await montre('En cours : Sans son');
    const t = await texte();
    for (const bout of ['Celle du système', 'Sans son', `44,1${FINE}kHz`, `96${FINE}kHz`, '1024']) {
      expect(t).toContain(bout);
    }
    await photo('son');
  });

  it('changent de carte pendant la lecture sans rien planter', async () => {
    await app.demander({ faire: 'menu', id: 'lire' });
    // La commande a refermé la fenêtre : on la rouvre.
    await app.demander({ faire: 'menu', id: 'reglages' });
    await avance();
    const avant = await moteur();

    await choisir('Sortie', 'Sans son');
    await choisir('Fréquence', `44,1${FINE}kHz`);
    await montre(`Sans son · 44,1${FINE}kHz`);
    await choisir('Taille du bloc', '64');
    await montre('64 échantillons');
    await avance();
    // Coup sur coup, sans attendre les réponses.
    for (const bloc of ['32', '1024', '128', '512', '256']) await choisir('Taille du bloc', bloc);
    for (const f of ['96', '48', '88,2']) await choisir('Fréquence', `${f}${FINE}kHz`);
    await choisir('Sortie', 'Celle du système');
    await choisir('Sortie', 'Sans son');
    await choisir('Fréquence', `96${FINE}kHz`);
    await montre(`Sans son · 96${FINE}kHz · 256 échantillons`);
    await avance();

    expect(await moteur()).toEqual(avant);
    expect(await app.page('window.erreurs')).toEqual([]);
  });

  it('une carte qui n’est pas là : une erreur, et la lecture continue', async () => {
    await app.page(`window.atelier.moteur.etat().then((e) => window.atelier.moteur.envoyer(e.lancement,
      [{ type: 'sortie', id: 'partie', frequence: 0, bloc: 0 }]))`);
    await app.quand('window.erreurs.length > 0');
    await avance();
    expect((await moteur()).etat).toBe('pret');
  });

  it('sont gardées, et redites à un moteur relancé', async () => {
    expect(await app.page(`JSON.parse(localStorage.getItem('atelier.sortie'))`)).toEqual({
      id: 'muette',
      nom: 'Sans son',
      frequence: 96000,
      bloc: 256,
    });
    const avant = (await moteur()).pid;
    // Le moteur de cette app, lancé par elle : tué par son numéro.
    process.kill(avant, 'SIGKILL');
    for (;;) {
      const m = await moteur();
      if (m.etat === 'pret' && m.pid !== avant) break;
      await new Promise((suite) => setTimeout(suite, 100));
    }
    await montre(`Sans son · 96${FINE}kHz · 256 échantillons`);
  });

  it('les autres pages : claviers (aucun n’est branché), raccourcis, À propos avec les licences', async () => {
    await page('Claviers');
    await montre(CLAVIERS.page.aucun);
    await montre(CLAVIERS.page.nullePart);
    await photo('claviers');
    await page('Raccourcis');
    await montre('⇧⌘S');
    await photo('raccourcis');
    await page('À propos');
    await montre('Version de travail');
    const t = await texte();
    for (const bout of ['Moteur ', 'Electron', 'Svelte', 'OFL-1.1']) expect(t).toContain(bout);
    expect(t).not.toContain('vite');
    await photo('apropos');
    await choisir('Réglages', 'Son');
    await app.page(
      `[...document.querySelectorAll('dialog header button')].find((b) => b.textContent.trim() === 'Fermer').click()`,
    );
    await app.quand(`document.querySelector('dialog') === null`);
  });

  it('tient dans la plus petite fenêtre de l’app, 1180 × 760', async () => {
    await app.demander({ faire: 'menu', id: 'reglages' });
    await montre('En cours');
    const boite = await app.page<{ l: number; h: number; dedans: boolean }>(`(() => {
      const d = document.querySelector('dialog');
      const r = d.getBoundingClientRect();
      const corps = d.querySelector('.corps');
      return { l: r.width, h: r.height, dedans: corps.scrollWidth <= corps.clientWidth && r.width <= 1180 - 48 && r.height <= 760 - 48 };
    })()`);
    expect(boite.dedans, s(boite)).toBe(true);
  });
});
