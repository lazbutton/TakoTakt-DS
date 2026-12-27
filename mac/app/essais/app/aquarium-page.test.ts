// La page de l'iPad, dans un navigateur caché. Ses dessins sont ceux de la mini-fenêtre, au même trait : chacun se compare
// sur les deux toiles, celle de l'iPad réécrite pour iOS 12 comme la page (outils/ios12.mjs), l'autre comme dans l'app. Puis
// la page elle-même : elle vit, et ne se plaint de rien.
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import electron from 'electron';
import { build, type Plugin } from 'vite';
import { expect, it } from 'vitest';

import type { Comparaison } from './aquarium/comparer';
import { aquarium, lecture, pourIOS12 } from '../../outils/aquarium.mjs';

const ICI = join(import.meta.dirname, 'aquarium');
const DOSSIER = mkdtempSync(join(tmpdir(), 'aquarium-'));

/** Ce que dit la page, une fois « attente » vraie. */
const ouvrir = <T>(page: string, attente = 'window.bilan'): Promise<{ bilan: T; reproches: string[] }> =>
  new Promise((ok, non) => {
    const args = ['--force-color-profile=srgb', join(ICI, 'principal.mjs'), page, attente];
    execFile(electron as unknown as string, args, { maxBuffer: 1 << 24 }, (e, dit) => {
      const l = dit.split('\n').find((x) => x.startsWith('BILAN '));
      if (l === undefined) non(e ?? new Error(dit));
      else ok(JSON.parse(l.slice(6)) as { bilan: T; reproches: string[] });
    });
  });

/** Un programme de l'essai, en un morceau. */
async function fabriquer(fichier: string, nom: string, plugins: Plugin[]): Promise<string> {
  const sorties = await build({
    root: ICI,
    configFile: false,
    logLevel: 'warn',
    plugins,
    build: {
      write: false,
      target: 'chrome140',
      lib: { entry: join(ICI, fichier), formats: ['iife'], name: nom, fileName: nom },
    },
  });
  const [premiere] = [sorties].flat();
  if (premiere === undefined || !('output' in premiere)) throw new Error('vite');
  return `<script>${premiere.output[0].code.replaceAll('</script', '<\\/script')}</script>`;
}

it('dessine comme la mini-fenêtre, dessin par dessin', async () => {
  const page = join(DOSSIER, 'comparer.html');
  const mini = await fabriquer('mini.ts', 'Mini', [lecture]);
  const ipad = await fabriquer('comparer.ts', 'Comparer', [lecture, pourIOS12]);
  writeFileSync(page, `<!doctype html><meta charset="utf-8">${mini}${ipad}`);
  const { bilan, reproches } = await ouvrir<Comparaison[]>(page);
  expect(reproches).toEqual([]);
  expect(bilan.length).toBeGreaterThan(350);
  expect(bilan.filter((x) => x.erreur !== undefined)).toEqual([]);
  // Le coin d'un angle vif se peint à un point près : deux ou trois pavés, jamais davantage.
  expect(bilan.filter((x) => x.loin > 4 || x.part > 0.05)).toEqual([]);
});

it('vit toute seule, ramenée à ce que lit iOS 12', async () => {
  const page = join(DOSSIER, 'demo.html');
  // Ce que Safari 12 n'a pas : la page s'en passe, ou l'apporte (src/aquarium/secours.ts).
  const sans = `for (const [o, l] of [[Array.prototype, ['at', 'findLast', 'findLastIndex', 'toSorted', 'toReversed', 'with']], [String.prototype, ['at', 'replaceAll', 'matchAll']], [window, ['structuredClone', 'ResizeObserver', 'PointerEvent', 'OffscreenCanvas']], [Object, ['hasOwn', 'groupBy']], [CanvasRenderingContext2D.prototype, ['roundRect']]]) for (const k of l) delete o[k];`;
  writeFileSync(page, (await aquarium({ demo: true })).replace('<script>', `<script>${sans}</script><script>`));
  const { bilan, reproches } = await ouvrir<number>(
    page,
    `(window.images = (window.images ?? 0) + 1) > 40 ? (() => {
      const c = document.querySelector('canvas'), x = Object.assign(document.createElement('canvas'), { width: 256, height: 192 }).getContext('2d');
      return new Promise((ok) => requestAnimationFrame(() => { x.drawImage(c, 0, 0, 256, 192); ok([...x.getImageData(0, 0, 256, 192).data].filter((v, i) => i % 4 === 0 && v > 40).length); }));
    })() : undefined`,
  );
  expect(reproches).toEqual([]);
  expect(bilan).toBeGreaterThan(200);
});
