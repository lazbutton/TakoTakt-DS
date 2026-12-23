// L'aperçu de la console dans l'app entière, avec le vrai moteur et le vrai programme : Importer montre les
// deux écrans de la DS pour la démo (ceux de la maquette), pour un autre projet, et rien pour un fichier
// abîmé. Le moteur qui joue n'en sait rien, la carte n'est pas touchée.
import { mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { VUES_DU_CADRE } from '../../outils/galerie';
import { APERCU } from '../../src/interface/textes/apercu';
import { CADRE } from '../../src/interface/textes/cadre';
import { comparer, comparerAMaquette, type Zone } from '../captures/comparer';
import { lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

const DEMO = readFileSync(join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds'));
const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const CONSOLE = ['la console : l’écran du haut', 'la console : l’écran du bas'] as const;
const ZONES = VUES_DU_CADRE.find((v) => v.planche === 'Importer')?.zones ?? {};

let app: Lancee | null = null;
afterEach(() => {
  if (app !== null && vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
  app = null;
});

/** La démo, à 97 BPM, sur 64 pas, avec le deuxième allumé (les places : projet_t, source/coeur/projet.h). */
function autreProjet(): Buffer {
  const o = Buffer.from(DEMO);
  o.fill(0, 8, 32);
  o.write('Marée basse', 8, 'utf8');
  o.writeUInt16LE(97, 32);
  const PISTES = 48 + 16 * 6;
  o[PISTES + 5] = 1;
  o[PISTES + 64 * 5] = 64;
  return o;
}

describe('les écrans de la DS dans Importer', () => {
  it('pour la démo, pour un autre projet, et aucun pour un fichier abîmé', async () => {
    const volumes = join(BUILD, `volumes-apercu-${process.pid}`);
    const projets = join(volumes, 'R4', 'takotakt', 'projets');
    rmSync(volumes, { recursive: true, force: true });
    mkdirSync(projets, { recursive: true });
    const contenus: [string, Uint8Array | string][] = [
      ['demo', DEMO],
      ['maree_basse', autreProjet()],
      ['casse', 'rien de bon'],
    ];
    contenus.forEach(([nom, contenu], i) => {
      const ou = join(projets, `${nom}.sds`);
      writeFileSync(ou, contenu);
      const jour = new Date(Date.now() - i * 86_400_000);
      utimesSync(ou, jour, jour);
    });
    const a = lancerApp('apercu', { ATELIER_RESTE: '1', ATELIER_VOLUMES: volumes });
    app = a;
    await a.resultat();
    await montrerLInterface(a, 'ancienne');
    const images = `[...document.querySelectorAll('.console img')]`;
    const choisir = (nom: string): Promise<unknown> =>
      a.quand(`(() => {
        const l = [...document.querySelectorAll('tbody tr')].find((l) => l.innerText.includes(${JSON.stringify(nom)}));
        l?.click();
        return l !== undefined;
      })()`);
    const photo = async (nom: string): Promise<string> => {
      const chemin = join(a.dossier, `${nom}.png`);
      await a.demander({ faire: 'capture', chemin });
      return chemin;
    };
    // Chaque image se décode dans le dessin même : une photo ne la trouve jamais absente. Surtout pas d'« img.decode() »
    // ici : il garde l'image en pleine taille, et s'il passe avant le premier dessin (une machine chargée), Chromium
    // réduit celle-là et non l'original : 0,8 % de l'écran du haut change, pour de bon.
    await a.page(`void new MutationObserver(() => {
      for (const i of ${images}) i.decoding = 'sync';
    }).observe(document.body, { subtree: true, childList: true })`);
    /** Attend les deux écrans, autres que « avant » ; rend leur image. */
    const ecrans = async (avant = ''): Promise<string> => {
      await a.quand(`${images}.length === 2 && ${images}[0].src !== ${JSON.stringify(avant)}
        && ${images}.every((i) => i.complete && i.naturalWidth > 0)`);
      return a.page<string>(`${images}[0].src`);
    };

    await a.quand(`document.querySelector('[data-moteur=pret]') !== null`);
    await a.page(`[...document.querySelectorAll('button')].find(
      (b) => b.innerText.trim() === ${JSON.stringify(CADRE.pistes.importer)}).click()`);
    const demo = await ecrans();
    const vueDemo = await photo('demo');
    for (const nom of CONSOLE) {
      const ecarts = join(a.dossier, 'ecarts', `${nom.replace(/[^\p{L}]+/gu, '-')}.png`);
      // Un seuil bas : un coin rogné, sombre sur sombre, doit se voir.
      const r = comparerAMaquette(vueDemo, 'Importer', { zone: ZONES[nom] as Zone, ecarts, seuil: 0.02 });
      expect(r.part, nom).toBeLessThan(0.0005);
    }

    await choisir('Marée basse');
    const autre = await ecrans(demo);
    const vueAutre = await photo('autre');
    for (const nom of CONSOLE) {
      const r = comparer(readFileSync(vueAutre), readFileSync(vueDemo), { zone: ZONES[nom] as Zone });
      expect(r.part, nom).toBeGreaterThan(0.005);
    }

    await choisir('casse');
    await a.quand(`document.querySelector('.console').innerText.includes(${JSON.stringify(APERCU.manque)})`);
    expect(await a.page(`${images}.length`)).toBe(0);
    await photo('casse');

    // Revenir au premier : il est gardé.
    await choisir('Démo');
    expect(await ecrans(autre)).toBe(demo);

    expect(await a.page('document.documentElement.dataset.moteur')).toBe('pret');
    expect(await a.page(`window.atelier.ds.apercu('pas des octets')`)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(readdirSync(projets).sort()).toEqual(['casse.sds', 'demo.sds', 'maree_basse.sds']);
    expect(readdirSync(join(a.dossier, 'donnees')).filter((n) => n.startsWith('atelier-apercu'))).toEqual([]);
    expect(a.journal()).not.toMatch(/Uncaught/);
  });
});
