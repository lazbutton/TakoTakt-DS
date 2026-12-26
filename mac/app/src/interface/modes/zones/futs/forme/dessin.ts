// Le grand dessin de « Shape » (laForme() d'outils/maquettes_batterie/ecrans.js) : les pas du morceau derrière, chaque
// couche dans sa teinte, le contour du corps et la note qui tombe.
import type { Reglages } from '../../../../../modele';
import type { Pinceau } from '../../../../composants/dessins';
import { meler } from '../../../../composants/teintes';
import { FUTS_FORME } from '../../../../textes/futs-forme';
import type { CoucheVue } from './forme.svelte';
import { chuteA, enveloppe, msA, xDe, yDeLaNote, type Geometrie } from './lois';

export interface DonneesDeForme {
  readonly g: Geometrie;
  readonly parPas: number;
  readonly couches: readonly CoucheVue[];
  readonly crete: number;
  /** Ce qu'on entend, les huit molettes comprises ; et le corps sur tout le dessin. null : pas de corps à tirer. */
  readonly corps: { readonly r: Reglages; readonly part: number } | null;
}

function trait(p: Pinceau, x0: number, y0: number, x1: number, y1: number, c: string): void {
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = 1;
  p.ctx.beginPath();
  p.ctx.moveTo(x0, y0);
  p.ctx.lineTo(x1, y1);
  p.ctx.stroke();
}
function mot(p: Pinceau, x: number, y: number, t: string, c: string): void {
  p.ctx.fillStyle = c;
  p.ctx.fillText(t, x, y);
}

function couche(p: Pinceau, g: Geometrie, v: CoucheVue, crete: number, teinte: string, force: number): void {
  const { ctx } = p;
  const e = ((g.demi / 127) * v.tout.crete) / crete;
  const y0 = g.h / 2;
  const hauts: number[] = [];
  const bas: number[] = [];
  for (let x = 0; x < g.l; x++) {
    const [de, a] = [msA(g, x), msA(g, x + 1)];
    const o = v.debut !== null && a < v.debut.couverte ? v.debut : v.tout;
    const i0 = Math.floor((de / o.couverte) * o.colonnes);
    const i1 = Math.min(Math.max(Math.ceil((a / o.couverte) * o.colonnes), i0 + 1), o.colonnes);
    let [m, M] = [127, -127];
    for (let i = i0; i < i1; i++) {
      m = Math.min(m, o.points[2 * i] ?? 0);
      M = Math.max(M, o.points[2 * i + 1] ?? 0);
    }
    if (m > M) [m, M] = [0, 0];
    hauts.push(y0 - e * M);
    bas.push(y0 - e * m);
  }
  ctx.beginPath();
  hauts.forEach((y, x) => ctx.lineTo(x, y));
  for (let x = bas.length - 1; x >= 0; x--) ctx.lineTo(x, bas[x] ?? y0);
  ctx.closePath();
  ctx.save();
  ctx.globalAlpha = force;
  ctx.fillStyle = ctx.strokeStyle = teinte;
  ctx.lineWidth = v.couche === 'corps' ? 1.6 : 1;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function dessinerLaForme(p: Pinceau, d: DonneesDeForme): void {
  const { ctx, teintes: t } = p;
  const { g } = d;
  const y0 = g.h / 2;
  ctx.font = '550 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let i = 1; i < g.pas; i++) {
    const x = xDe(g, i * d.parPas);
    trait(p, x, 6, x, g.h - 6, i % 4 === 0 ? t.bord : t.filet);
    if (i < 4 || (i % 2 === 0 && g.l - x > 24))
      mot(p, x + 5, g.h - 7, i === 1 ? FUTS_FORME.unPas : String(i), t.legende);
  }
  let dernier = 0;
  for (const m of [5, 10, 20, 40]) {
    const x = xDe(g, m);
    if (m > g.duree * 0.6 || x - dernier < 38 || Math.abs(x - xDe(g, d.parPas)) < 40) continue;
    dernier = x;
    trait(p, x, g.h - 14, x, g.h - 6, t.creux);
    mot(p, x + 4, g.h - 7, `${m} ms`, t.eteint);
  }
  trait(p, 0, y0, g.l, y0, t.filet);

  const duCorps = d.couches.some((c) => c.couche === 'corps');
  for (const v of d.couches) {
    // La couche qu'on entend d'abord porte la teinte du fût : le corps, ou le bruit d'un charley.
    if (v.couche === 'bruit') couche(p, g, v, d.crete, duCorps ? t.legende : t.piste, duCorps ? 0.5 : 1);
    else couche(p, g, v, d.crete, v.couche === 'corps' ? t.piste : t.blanc, v.couche === 'corps' ? 1 : 0.95);
  }
  if (d.corps === null) return;
  const { r, part } = d.corps;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = meler(t.piste, t.blanc, 0.5);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([1, 5]);
  ctx.beginPath();
  for (let x = 0; x <= g.l; x += 4) {
    const e = enveloppe(r, msA(g, x)) * part;
    if (e < 0.004) break;
    ctx.lineTo(x, y0 - e * g.demi);
  }
  ctx.stroke();
  ctx.strokeStyle = t.citron;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  for (let x = 0; x <= g.l; x += 4) ctx.lineTo(x, yDeLaNote(g, chuteA(r, msA(g, x))));
  ctx.stroke();
  ctx.restore();
}
