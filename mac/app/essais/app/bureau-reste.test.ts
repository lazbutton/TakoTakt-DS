// Ce que le tour a ajouté à la nouvelle fenêtre (S660, src/interface/bureau/RESTE.md), sous une vraie souris : les réglages de plus
// du son, RAMP, un fût coupé du bouton droit. Chacun s'écrit, s'entend de la page qui le montre, et se défait.
import { afterEach, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { MENU } from '../../src/interface/textes/compose-aide';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { laDemoReprise, regle } from './parcours';
import { appliquer, type Projet, PAS_PAR_VARIATION, rangDeFrappe } from '../../src/modele';

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const [MELODIE, KIT] = [3, 4] as const;
const lAtelier = (): Projet => [MELODIE, KIT].reduce((p, t) => appliquer(p, regle(t, 'piste.cote', 1)).projet, laDemoReprise()); // prettier-ignore
const cible = async (b: BureauOuvert, id: string): Promise<string> => {
  const la = (await b.cibles()).map((q) => q.nom);
  const nom = la.find((n) => n === `réglage ${id}` || n.startsWith(`réglage ${id}@`));
  if (nom === undefined) throw new Error(`pas de ${id} : ${la.join(', ')}`);
  return nom;
};
const aller = async (b: BureauOuvert, tranche: number, etape: string, page = 0): Promise<void> => {
  await b.app.page(`(${ICI}.bureau.aller('compose'), ${ICI}.bureau.choisir(${tranche}), ${ICI}.son.ouvrir(), ${ICI}.son.aller('${etape}', ${page}))`); // prettier-ignore
  await b.image();
};

it('les réglages de plus s’écrivent et se défont ; ce qui ne ferait rien ne se touche pas', async () => {
  const b = await ouvrirLeBureau('bureau-reste', TAILLES.petite, { projet: lAtelier() });
  const PAGES: readonly (readonly [number, string, number, readonly IdReglage[]])[] = [
    [MELODIE, 'osc', 0, ['osc1.phase']],
    [MELODIE, 'filtre', 0, ['filtre1.melange']],
    [MELODIE, 'env', 0, ['env_ampli.courbe_attaque']],
    [MELODIE, 'env', 2, ['env_mod.palier', 'env_mod.courbe_attaque']],
    [KIT, 'kit', 0, ['grondement.quantite']],
    [KIT, 'fut', 0, ['fut.groupe', 'fut_jeu.longueur']],
  ];
  for (const [tranche, etape, page, ids] of PAGES) {
    await aller(b, tranche, etape, page);
    for (const id of ids) {
      const a = { tranche, rang: 0, id };
      const avant = await b.valeur(a);
      await b.tirer(await cible(b, id), avant > (reglage(id).min + reglage(id).max) / 2 ? -45 : 45, 0);
      expect(await b.valeur(a), id).not.toBe(avant);
      await b.cliquer('défaire');
      expect(await b.valeur(a), id).toBe(avant);
    }
    expect(await b.hors()).toEqual([]);
    // Le bord d'une section, sur la carte, se tire : plus étroit que 24 points à dessein.
    expect(await b.petites(/^bord \d+$/)).toEqual([]);
  }
  // La voyelle n'est qu'au filtre qui en dit une ; le grain du sub et du bruit, qu'à ceux qu'on entend.
  await aller(b, MELODIE, 'filtre', 0);
  await expect(cible(b, 'filtre1.voyelle')).rejects.toThrow('pas de');
  await b.app.page(`(${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'filtre1.actif' }, 1), ${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'filtre1.type' }, 6))`); // prettier-ignore
  await b.image();
  await b.tirer(await cible(b, 'filtre1.voyelle'), 45, 0);
  expect(await b.valeur({ tranche: MELODIE, rang: 0, id: 'filtre1.voyelle' })).toBeGreaterThan(0);
  await b.app.page(`(${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'melange.sub' }, 50), ${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'melange.bruit' }, 0))`); // prettier-ignore
  await aller(b, MELODIE, 'osc', 3);
  await cible(b, 'melange.sub_onde');
  await expect(cible(b, 'melange.bruit_sorte')).rejects.toThrow('pas de');
  await b.sansReproche();
});

it('RAMP vient avec les répétitions ; le bouton droit coupe un fût, et le rend', async () => {
  const b = await ouvrirLeBureau('bureau-ramp', TAILLES.petite, { lieu: 'compose', projet: lAtelier() });
  await b.app.page(`${ICI}.bureau.choisir(${KIT})`);
  await b.image();
  const q = await b.ou('fûts');
  const muet = { tranche: KIT, rang: 1, id: 'fut_jeu.muet' } as const;
  await b.auMenu('fûts', MENU.futMuet, { ou: [0.5, 1.5 / 8] });
  expect(await b.valeur(muet)).toBe(1);
  await b.auMenu('fûts', MENU.futMuet, { ou: [0.5, 1.5 / 8] });
  expect(await b.valeur(muet)).toBe(0);
  expect(q.h).toBeGreaterThan(8 * 12);
  // Une frappe qu'on prend, qu'on fait rouler, et dont les répétitions montent.
  const c = await b.app.page<number>(`${A}.projet.pistes[${KIT}].futs[0].frappes.findIndex((x) => x.reglages['frappe.actif'] === 1)`); // prettier-ignore
  await b.app.page(`${ICI}.ecriture.prendre([${c}])`);
  await b.image();
  const noms = async (): Promise<string[]> => (await b.cibles()).map((x) => x.nom);
  expect(await noms()).not.toContain('réglage frappe.elan');
  await b.app.page(`${A}.regler({ tranche: ${KIT}, rang: ${c}, id: 'frappe.roulement' }, 4)`);
  await b.image();
  await b.tirer('réglage frappe.elan', 0, -40);
  // COMPOSE écrit dans le motif de la section qu'on voit : la copie qu'il vient d'en faire, s'il était partagé.
  const depart = await b.app.page<number>(`${ICI}.ecriture.vue.depart`);
  const rang = rangDeFrappe(0, depart * PAS_PAR_VARIATION + c);
  expect(await b.valeur({ tranche: KIT, rang, id: 'frappe.elan' })).toBeGreaterThan(0);
  await b.sansReproche();
});
