// SETTINGS : la lumière, la vibration, l'horloge MIDI (../lumiere.ts).
import { bras } from '../../etat.svelte';
import type { Contexte, Page } from '../../page';
import { surLaDalle } from '../../pas/doigt';
import { sansCadre } from '../../sound/epure';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import { actesDeLHorloge, casesDeLApp, casesDeLHorloge, laLumiere } from '../lumiere';
import { retour } from './fermer';

const [RANG, BAS] = [50, 30];
const BLANCHE = [1, 1, 1] as const;

export const lesReglages: Page = {
  besoins: () => ({ page: 2 * RANG + BAS, bande: 0, rail: false }),
  dessiner(X: Contexte, y: number, h: number) {
    const r = Math.min((h - BAS) / 2, 70);
    for (const [i, { m, actes }] of casesDeLApp().entries())
      dessinerUneCase(X, 4 + i * LARGEUR, y, r, m, sound.lieu, BLANCHE, actes);
    for (const [i, m] of casesDeLHorloge().entries())
      dessinerUneCase(X, 4 + i * LARGEUR, y + r, r, m, sound.lieu, BLANCHE, actesDeLHorloge(m));
    retour(X, y + h - BAS, BAS);
  },
  dessin() {
    const m = casesDeLHorloge().find((x) => x.id === bras.croix) ?? casesDeLApp().find((x) => x.m.id === bras.croix)?.m;
    const page = m?.dessin.page ?? laLumiere(-1);
    return enHaut({ page, dessin: sansCadre(page.ecran) });
  },
  surLeDessin: () =>
    surLaDalle(() => {
      const la = casesDeLApp().find(({ m }) => m.id === (bras.croix ?? 'lumiere.clair'));
      if (la?.actes.glisser === undefined) return null;
      const v0 = la.actes.valeur?.() ?? 0;
      return { glisser: (t, numero) => la.actes.glisser?.(t * 90, v0, { numero, x: 0, y: 0 }) };
    }),
};
