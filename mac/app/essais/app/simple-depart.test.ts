// Partir (mac/PLAN-SIMPLE.md, S210), dans l'app entière avec le vrai moteur : chaque style sonne dès qu'on le touche ;
// un envoi vers l'écho, puis vers la réverbe, s'entend dans un morceau neuf ; relancée, l'app rouvre le morceau quitté,
// là où on l'a laissé, et montre le départ quand il manque ; le départ tient aux six tailles.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-depart --maxWorkers=1
import { rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { projetNeufDe } from '../../src/interface/etat/departs';
import { CADRE } from '../../src/interface/textes/cadre';
import { SIMPLE_DEPART } from '../../src/interface/textes/simple-depart';
import { EMPTY, STYLES } from '../../src/modele';
import { auDepartDeCompo, HORS_D_ATTEINTE, ouvrirCompo, PORTABLE, type Compo } from './compo';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  GENERAL,
  MELODIE,
  MUETTE,
  partir,
  projetFait,
  regle,
  s,
  SONNE,
  toutFermer,
  type Parcours,
} from './parcours';

const [ECHO, REVERBE] = [5, 6] as const;
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
const carte = (id: string): string => `[data-depart="${id}"]`;
const titre = (p: Parcours, nom: string): Promise<unknown> =>
  p.attendre(`« ${nom} » ouvert`, `window.bouton(${s(CADRE.barre.projet(nom))}) !== undefined`);
/** La piste choisie, d'après la bande. */
const CHOISIE = `Number(document.querySelector('section[data-zone="pistes"] .choisir[aria-pressed="true"]')?.closest('[data-tranche]').dataset.tranche ?? -1)`;

afterEach(toutFermer);

async function quitter(p: Parcours): Promise<void> {
  void p.app.demander({ faire: 'quitter' }).catch(() => undefined);
  expect(await p.app.fin).toBe(0);
}

it('chaque style joue dès qu’on le touche, sa batterie sous les yeux ; « Empty » attend', async () => {
  const c = await auDepartDeCompo('simple-styles');
  for (const { id, tempo } of STYLES) {
    await c.cliquer(carte(id));
    await c.feuille(null);
    await c.attendre(`${id} qui joue`, 'window.ici?.lecture === 1');
    await c.oublier();
    await c.sonne(BATTERIE, 50);
    await c.sonne(GENERAL, 50);
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE]) await c.tait(t, 20);
    expect(await c.app.page(CHOISIE)).toBe(BATTERIE);
    expect(await c.app.page('document.querySelector("header").innerText')).toContain(String(tempo));
    await c.photo(`style-${id}`);
    // ⌘N y revient sans rien demander : on n'y a touché à rien.
    await c.touche('n', { metaKey: true });
    await c.feuille('depart');
  }
  await c.cliquer(carte('empty'));
  await c.feuille(null);
  await c.attendre('l’arrêt', 'window.ici?.lecture === 0');
  await titre(c, CADRE.sansTitre);
  await c.photo('empty');
  await c.sansReproche();
});

it('un envoi vers l’écho, puis vers la réverbe, s’entend dans un morceau neuf', async () => {
  // Une seule frappe de kick par mesure : ce qu'on entend d'un retour une demi-mesure plus tard ne vient que de son effet.
  const neuf = await projetNeufDe(EMPTY);
  const avec = (id: 'tranche.envoi_echo' | 'tranche.envoi_reverbe') =>
    projetFait(neuf, [
      regle(BATTERIE, 'frappe.actif', 1),
      regle(BATTERIE, 'tranche.envoi_echo', 0),
      regle(BATTERIE, 'tranche.envoi_reverbe', 0),
      regle(BATTERIE, id, 100),
    ]);
  for (const [nom, id, sonne, tait] of [
    ['echo', 'tranche.envoi_echo', ECHO, REVERBE],
    ['reverbe', 'tranche.envoi_reverbe', REVERBE, ECHO],
  ] as const) {
    const p = await partir(`simple-envoi-${nom}`, { projet: avec(id) });
    await p.lire();
    // L'écho : six pas après la frappe. La réverbe : 1,8 s, elle dure encore.
    expect(await p.crete(sonne, 6, 8), nom).toBeGreaterThan(SONNE);
    expect(await p.crete(tait, 0, 8), nom).toBeLessThan(MUETTE);
    await p.sansReproche();
    await p.fermer();
  }
});

it('relancée, l’app rouvre le morceau quitté, là où on l’a laissé ; disparu, le départ, qui le dit', async () => {
  const c = await auDepartDeCompo('simple-relance');
  const donnees = join(c.app.dossier, 'donnees');
  await c.cliquer(carte('house'));
  await c.feuille(null);
  const { chemin, texte } = await c.enregistrer('Quitté');
  // Après l'enregistrement : une autre piste, et Live. Le fichier n'en sait rien, l'app si.
  await c.cliquer(`section[data-zone="pistes"] [data-tranche="${BASSE}"] .choisir`);
  await c.mode('live');
  await quitter(c);

  const encore = (nom: string): Promise<Compo> =>
    ouvrirCompo(nom, PORTABLE, { projet: null, env: { ATELIER_DONNEES: donnees } });
  const d = await encore('simple-relance-2');
  await titre(d, 'Quitté');
  expect(await d.ou()).toMatchObject({ mode: 'live', feuille: null });
  await d.photo('rouvert');
  await d.mode('compo');
  expect(await d.app.page(CHOISIE)).toBe(BASSE);
  // Rouvert, il ne joue pas seul ; il est entier.
  expect(await d.app.page('window.ici?.lecture ?? 0')).toBe(0);
  await d.lire();
  await d.sonne(BATTERIE, 50);
  await d.sansReproche();
  expect(texte).toContain('kits/neon');
  await d.arreter();
  await quitter(d);

  rmSync(chemin);
  const e = await auDepartDeCompo('simple-relance-3', { env: { ATELIER_DONNEES: donnees } });
  await e.attendre('dit', `document.body.innerText.includes(${s(SIMPLE_DEPART.disparu('Quitté'))})`);
  await e.photo('disparu');
  await e.sansReproche();
});

it('le départ tient aux six tailles : tout s’y touche, rien n’est coupé', async () => {
  const c = await auDepartDeCompo('simple-tailles');
  for (const [largeur, hauteur] of TAILLES) {
    await c.taille(largeur, hauteur);
    expect(await c.app.page(HORS_D_ATTEINTE), `${largeur} × ${hauteur}`).toEqual([]);
    const coupes = await c.app.page<string[]>(
      `[...document.querySelectorAll('[data-depart] span, .gauche .titre')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.innerText)`,
    );
    expect(coupes, `${largeur} × ${hauteur}`).toEqual([]);
    await c.photo(`depart-${largeur}x${hauteur}`);
  }
  await c.sansReproche();
});
