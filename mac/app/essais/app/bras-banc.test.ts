// Le banc de l'app entière (S541) devant le vrai moteur : ses quatre phases de bout en bout, le téléphone couché pour la
// dernière ; et rien n'en reste, ni fichier ni préférence. Les nombres sont ceux d'une fenêtre cachée du Mac : ils ne jugent rien.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { PHASES, type Mesure, type Releves } from '../../src/interface/textes/bras-banc';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques } from './bras';

afterEach(toutFermerLesCoques);

it('le morceau plein, un doigt sur TOUCH, une boucle, le spectacle : tout se mesure, et rien ne s’écrit', async () => {
  const b = await ouvrirLesBras('banc', IPHONES.pro);
  await b.page('localStorage.setItem("temoin", "là")');
  const garde = (): Promise<string> => b.page('JSON.stringify(Object.entries(localStorage).sort())');
  const dossier = (): Promise<string> => b.page('window.atelier.morceaux.lister().then((x) => JSON.stringify(x))');
  const [avant, la] = [await garde(), await dossier()];
  const mesures: Partial<Record<(typeof PHASES)[number], Mesure>> = {};
  const banc = <T>(quoi: string): Promise<T> => b.page<T>(`window.bancDeLApp().then((b) => b.${quoi})`);

  await banc('preparer().then(() => true)');
  expect(await b.page(`${ETAT}.atelier.places.length`)).toBe(8);
  for (const p of PHASES) {
    if (p === 'view') await b.tourner(true);
    mesures[p] = await banc<Mesure>(`phase('${p}', 3)`);
    expect([p, mesures[p].rate]).toEqual([p, '']);
    expect(mesures[p].part).toBeGreaterThan(0.01);
    expect(mesures[p].pire).toBeGreaterThanOrEqual(mesures[p].part);
    expect(mesures[p].images).toBeGreaterThan(10);
    expect(mesures[p].cout).toBeGreaterThan(0);
  }
  expect(await b.page(`window.spectacleOuvert.atelier.places.filter((t) => window.spectacleOuvert.atelier.entendues[t] === false).length`)).toBe(0); // prettier-ignore
  // Ce que l'app écrit toute seule quand un morceau a changé : ici, rien ; et une page qui a servi ne resservira pas.
  await b.page('window.dispatchEvent(new Event("pagehide"))');
  expect(await b.page('window.atelier.fichiers.enregistrerSous("x", "y").then((r) => r.ok)')).toBe(false);
  expect(await dossier()).toBe(la);
  expect(await garde()).toBe(avant);
  await expect(banc('preparer()')).rejects.toThrow();

  const releves: Releves = {
    appareil: 'Electron',
    quand: 'essai',
    simulateur: true,
    phases: PHASES.map((phase) => ({ phase, mesure: mesures[phase] ?? null, memoire: 0, chaleur: 0 })),
    batterie: [null, null],
    branche: false,
    quittee: false,
    minutes: 0.2,
  };
  const dit = await banc<{ texte: string }>(`dire(${JSON.stringify(releves)})`);
  writeFileSync(join(import.meta.dirname, '..', '..', '..', 'build', 'bras-banc.txt'), dit.texte);
});
