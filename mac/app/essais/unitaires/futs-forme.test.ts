// Les lois de « Shape » (S320), sur les 128 sons d'usine : une poignée se prend toujours, revient à la valeur exacte, et
// tirée, on entend ce qu'elle dit, molettes tournées ou non.
import { expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { joueTelQuel, menerLesHuit, SONS_DES_FUTS, type Reglages } from '../../src/modele';
import { entreeDuModele } from '../../src/modele/kit';
import { FUTS_FORME } from '../../src/interface/textes/futs-forme';
import donnees from '../../../maquettes/batterie/donnees.json';
import { taille } from '../../src/interface/modes/taille';
import * as L from '../../src/interface/modes/zones/futs/forme/lois';

const PAR_PAS = 60000 / (170 * 4);
/** La page aux six tailles de fenêtre : sa hauteur, son bandeau, son dessin. */
const PAGES = donnees.tailles.map(({ fenetre: [l = 0, h = 0] }) => {
  const t = taille(l, h, { forme: true });
  const { hauteur } = t.futs.pieces.forme;
  return { fenetre: `${l} × ${h}`, large: t.futs.pas.largeur, hauteur, ...L.partager(hauteur, t.grand) };
});
/** Les places du dessin : de la plus petite fenêtre à la plus grande. */
const PLACES = PAGES.map((p) => [p.large, p.dessin] as const);
/** Un son de la DS joué tel quel se tire en couches. */
const SONS = SONS_DES_FUTS.map((s): { nom: string; duree: number; r: Reglages } => ({
  nom: `${s.fut} ${s.de} ${s.nom}`,
  duree: s.duree,
  r: joueTelQuel(s.reglages)
    ? { ...entreeDuModele(s.fut, Number(s.reglages['fut.modele'] ?? 0)), ...s.reglages, 'fut.couches': 1 }
    : s.reglages,
}));
const TOURNEES = { 'fut_huit.accord': 5, 'fut_huit.declin': 0.6, 'fut_huit.claque': 20, 'fut_huit.bruit': 10 };

it('la page tient dans sa hauteur, et le dessin où l’on tire passe avant le bandeau du rythme', () => {
  for (const { fenetre, hauteur, bandeau, dessin } of PAGES) {
    // Les cartes font 84, les deux écarts 20.
    expect(bandeau + dessin + 84 + 20, fenetre).toBe(hauteur);
    expect(dessin, fenetre).toBeGreaterThan(bandeau);
    // Quatre étiquettes l'une sous l'autre.
    expect(dessin, fenetre).toBeGreaterThanOrEqual(4 * L.HAUT_DU_MOT + 3);
  }
});

it('deux poignées ne se recouvrent jamais, et toutes sont dans le dessin', () => {
  for (const [l, h] of PLACES)
    for (const s of SONS)
      for (const r of [s.r, { ...s.r, ...TOURNEES }]) {
        const g = L.geometrieDe(l, h, s.duree, PAR_PAS);
        const p = L.poigneesDe(g, menerLesHuit(r), 0.8, FUTS_FORME.poignees);
        for (const [i, a] of p.entries()) {
          expect(a.vx >= 13 && a.vx <= l - 13 && a.vy >= 13 && a.vy <= h - 13, `${s.nom} ${a.nom}`).toBe(true);
          for (const b of p.slice(0, i))
            expect(Math.hypot(a.vx - b.vx, a.vy - b.vy), `${s.nom} ${a.nom} ${b.nom} ${l}`).toBeGreaterThanOrEqual(24);
        }
      }
});

it('ramenée à sa place, la valeur exacte ; tirée, la poignée est sous le doigt', () => {
  const [l, h] = [800, 182];
  const VUS: Partial<Record<L.NomDePoignee, IdReglage>> = { vitesse: 'fut_corps.vitesse', chute: 'fut_corps.chute' };
  for (const s of SONS)
    for (const r of [s.r, { ...s.r, ...TOURNEES }]) {
      const g = L.geometrieDe(l, h, s.duree, PAR_PAS);
      for (const p of L.poigneesDe(g, menerLesHuit(r), 0.8, FUTS_FORME.poignees)) {
        for (const [id, v] of Object.entries(L.tirer(g, r, p, 0, 0, 0.8))) expect(v, `${s.nom} ${id}`).toBe(r[id] ?? v);
        if (p.nom === 'note') continue;
        // Une course qui reste dans les bornes de ses réglages.
        const [dx, dy] = [p.x > l / 2 ? -30 : 30, p.y > h / 2 + 20 ? -6 : 6];
        const apres = { ...r, ...L.tirer(g, r, p, p.sens === 'y' ? 0 : dx, p.sens === 'x' ? 0 : dy, 0.8) };
        const q = L.poigneesDe(g, menerLesHuit(apres), 0.8, FUTS_FORME.poignees).find((x) => x.nom === p.nom);
        if (q === undefined) continue;
        if (p.sens !== 'y' && VUS[p.nom] !== 'fut_corps.chute') expect(Math.abs(q.x - p.x - dx), `${s.nom} ${p.nom} x`).toBeLessThan(2); // prettier-ignore
        if (p.nom === 'chute') expect(Math.abs(q.y - Math.max(p.y + dy, 18)), `${s.nom} chute`).toBeLessThan(2);
      }
    }
});

it('Note va de demi-ton en demi-ton ; Snap éteinte s’allume quand on la descend', () => {
  const g = L.geometrieDe(800, 182, 300, PAR_PAS);
  const r: Reglages = { 'fut.modele': 4, 'fut_corps.accord': 55, 'fut_claque.actif': 0, 'fut_huit.accord': 12 };
  const de = (nom: L.NomDePoignee) =>
    L.poigneesDe(g, menerLesHuit(r), 1, FUTS_FORME.poignees).find((p) => p.nom === nom);
  const [note, claque] = [de('note'), de('claque')];
  if (note === undefined || claque === undefined) throw new Error('une poignée manque');
  // On entend 110 Hz (la molette monte d'une octave) ; un demi-ton de plus, 116,54 : la base, sa moitié.
  expect(L.tirer(g, r, note, 0, -9, 1)['fut_corps.accord']).toBeCloseTo(58.27, 1);
  expect(L.tirer(g, r, claque, 0, 20, 1)).toMatchObject({ 'fut_claque.actif': 1 });
});

it('un sample prend la carte du corps : son niveau et son sens, jamais une onde qui ne s’entendrait pas', () => {
  const r: Reglages = { 'fut.couches': 1, 'fut_corps.niveau': 80, 'fut_echantillon.niveau': 40 };
  expect(L.niveauDe(r, 'corps')).toBe(80);
  const sample = { ...r, 'fut_echantillon.actif': 1 };
  expect(L.niveauDe(sample, 'corps')).toBe(40);
  expect(L.reglagesDeLaCouche(sample, 'corps').matiere).toBe('fut_echantillon.sens');
  expect(L.reglagesDeLaCouche(sample, 'claque')).toEqual(L.reglagesDeLaCouche(r, 'claque'));
});

it('deux étiquettes ne se recouvrent jamais, où que soient les poignées', () => {
  const ENTIERS = [0, 12, 40, 90, 200, 750, 3000];
  const partout = ENTIERS.flatMap((declin) =>
    ENTIERS.flatMap((bruit) =>
      [1, 30, 300].map((duree): Reglages => ({
        ...{ 'fut.modele': 4, 'fut_corps.declin': declin, 'fut_bruit.declin': bruit, 'fut_claque.duree': duree },
        ...{ 'fut_bruit.niveau': 100, 'fut_claque.niveau': 100, 'fut_corps.chute': 2, 'fut_corps.vitesse': declin },
      })),
    ),
  );
  for (const [l, h] of PLACES)
    for (const { nom, duree, r } of [...SONS, ...partout.map((r) => ({ nom: JSON.stringify(r), duree: 300, r }))]) {
      const g = L.geometrieDe(l, h, duree, PAR_PAS);
      const mots = L.poigneesDe(g, menerLesHuit(r), 0.8, FUTS_FORME.poignees).map((p) => p.mot);
      for (const [i, a] of mots.entries()) {
        expect(a.x >= 0 && a.x + a.l <= l && a.y >= 0 && a.y + L.HAUT_DU_MOT <= h, `${nom} ${l}`).toBe(true);
        for (const b of mots.slice(0, i))
          expect(a.x >= b.x + b.l || b.x >= a.x + a.l || Math.abs(a.y - b.y) >= L.HAUT_DU_MOT, `${nom} ${l}`).toBe(true); // prettier-ignore
      }
    }
});
