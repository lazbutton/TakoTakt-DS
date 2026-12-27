// Le dessin de la loupe (loupe() et ondesDuFut() d'outils/maquettes_batterie/ecrans.js) : les pas en colonnes, l'onde de
// chaque coup par-dessus, puis la voie qu'on règle et ses nombres.
import type { Pinceau } from '../../../../composants/dessins';
import { meler } from '../../../../composants/teintes';
import type { VoieDesFuts } from '../../../../etat/futs.svelte';
import type { Colonne, CoupVu } from './loupe.svelte';
import { LOIS, type Hauteurs, type Ou } from './lois';

export interface DonneesDeLoupe {
  readonly xs: readonly number[];
  readonly pw: number;
  readonly parTemps: number;
  readonly hauteurs: Hauteurs;
  readonly colonnes: readonly Colonne[];
  readonly coups: readonly CoupVu[];
  readonly voie: VoieDesFuts;
  readonly ou: Ou;
  readonly muet: boolean;
  /** La hauteur de la barre de chaque colonne ; null : elle ne joue pas. */
  readonly barres: readonly (number | null)[];
}

function rect(p: Pinceau, x: number, y: number, l: number, h: number, c: string, r: number): void {
  p.ctx.fillStyle = c;
  p.ctx.beginPath();
  p.ctx.roundRect(x, y, l, h, r);
  p.ctx.fill();
}
function pointille(p: Pinceau, x0: number, y0: number, x1: number, y1: number, c: string): void {
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = 1;
  p.ctx.setLineDash([2, 4]);
  p.ctx.beginPath();
  p.ctx.moveTo(x0, y0);
  p.ctx.lineTo(x1, y1);
  p.ctx.stroke();
  p.ctx.setLineDash([]);
}

/** L'onde d'un coup, de son départ à ce qui la reprend : une aire, du plus haut au plus bas de chaque colonne. */
function onde(p: Pinceau, a: CoupVu, milieu: number, demi: number, c: string): void {
  if (a.onde === null) return;
  const { points, colonnes } = a.onde;
  let n = Math.min(colonnes, Math.max(Math.ceil(a.fin - a.x), 0));
  // La fin muette ne se dessine pas.
  while (n > 0 && points[2 * n - 2] === 0 && points[2 * n - 1] === 0) n--;
  if (n < 1) return;
  const { ctx } = p;
  const e = (demi * (a.force / LOIS.force.max)) / 127;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-1, 0, a.fin + 1, 2 * milieu + 2);
  ctx.clip();
  ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(a.x + i, milieu - e * (points[2 * i + 1] ?? 0));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(a.x + i, milieu - e * (points[2 * i] ?? 0));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = c;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  const chance = LOIS.chance.lire(a.pas, { fut: 0, de: {} }) / 100;
  ctx.globalAlpha = a.genre === 'ajoute' ? 0.55 : chance < 1 ? 0.4 + 0.5 * chance : 1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function dessinerLaLoupe(p: Pinceau, d: DonneesDeLoupe): void {
  const { ctx, teintes: t } = p;
  const { h, milieu, demi } = d.hauteurs;
  const c = d.muet ? meler(t.eteint, t.piste, 0.3) : t.piste;
  const clair = meler(t.ecran, t.releve, 0.55);
  for (const x of d.colonnes) {
    const joue = x.genre !== 'vide' && x.genre !== 'retire';
    const teinte = x.genre === 'fill' ? t.citron : c;
    const fond = joue ? meler(t.ecran, teinte, x.redit ? 0.09 : 0.17) : x.c % d.parTemps === 0 ? clair : t.ecran;
    const g = d.xs[x.c] ?? 0;
    rect(p, g, 0, d.pw, h, fond, Math.min(7, d.pw / 3));
    if (x.genre !== 'retire') continue;
    // L'énergie la tait : sa place reste, en pointillé.
    ctx.strokeStyle = meler(t.ecran, c, 0.4);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.roundRect(g + 1, 1, d.pw - 2, h - 2, 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const a of d.coups) onde(p, a, milieu, demi, a.genre === 'fill' ? t.citron : c);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const marge = Math.min(5, d.pw / 8);
  for (const x of d.colonnes) {
    const y = d.barres[x.c];
    if (y === null || y === undefined) continue;
    const g = d.xs[x.c] ?? 0;
    const teinte = x.tenu ? t.blanc : x.redit ? t.legende : t.texte;
    if (d.voie === 'avance') {
      pointille(p, g + d.pw / 2, 4, g + d.pw / 2, h - 17, t.creux);
      const part = LOIS.avance.lire(x.jouee, d.ou) / (2 * LOIS.avance.max);
      rect(p, g + d.pw / 2 + part * d.pw * 0.9 - 1.5, 4, 3, h - 21, teinte, 1.5);
    } else {
      // Un fill est déjà citron : sa barre reste claire.
      const verrou = d.voie === 'note' && x.genre !== 'fill' && LOIS.note.lire(x.jouee, d.ou) !== 0;
      if (d.voie === 'note') pointille(p, g + 3, 5 + (h - 24) / 2, g + d.pw - 3, 5 + (h - 24) / 2, t.creux);
      rect(p, g + marge, y - 1.5, d.pw - 2 * marge, 3, verrou ? t.citron : teinte, 1.5);
    }
    // Trop serrés (quatre mesures dans une petite fenêtre), les nombres se toucheraient : celui qu'on tient seul reste.
    if (d.pw >= 26 || x.tenu) {
      ctx.font = `${x.tenu ? 750 : 620} 10px Inter, system-ui, sans-serif`;
      ctx.fillStyle = x.redit ? t.legende : x.tenu ? t.blanc : t.second;
      ctx.fillText(LOIS[d.voie].dire(x.jouee, d.ou), g + d.pw / 2, h - 4);
    }
    if (x.tenu) {
      ctx.strokeStyle = t.blanc;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(g, 1, d.pw, h - 2, Math.min(7, d.pw / 3));
      ctx.stroke();
    }
  }
}

/** Ses pas qui jouent toujours, en bandeau au-dessus de la forme : les mêmes ondes, sans la voie. */
export function dessinerLeRythme(p: Pinceau, d: Omit<DonneesDeLoupe, 'voie' | 'ou' | 'barres' | 'hauteurs'>): void {
  const { teintes: t, h } = p;
  const c = d.muet ? meler(t.eteint, t.piste, 0.3) : t.piste;
  for (const x of d.colonnes) {
    const joue = x.genre !== 'vide' && x.genre !== 'retire';
    const clair = x.c % d.parTemps === 0 ? meler(t.ecran, t.releve, 0.55) : t.ecran;
    rect(p, d.xs[x.c] ?? 0, 0, d.pw, h, joue ? meler(t.ecran, c, x.redit ? 0.09 : 0.17) : clair, Math.min(6, d.pw / 3));
  }
  for (const a of d.coups) onde(p, a, h / 2, h / 2 - 4, a.genre === 'fill' ? t.citron : c);
}
