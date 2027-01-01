// REC SAMPLE de l'iPhone debout, sous de vrais doigts et devant le vrai moteur : du micro (une fausse entrée, dans la page) à un
// bras qui joue, sans arrêter le morceau ; taillée au doigt ; de tout ce qui joue ; d'un seul bras ; le micro refusé.
// Les photos : mac/build/bras-photos/prise-…
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { aUnKit, estUneBoucle, mesuresDeLaBoucle, sonDuFut, sorteDe, valeurDe, type Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { fausseCarte } from './fausse-carte';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`prise-${nom}`), join(PHOTOS, `prise-${nom}.png`));
};
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
/** Ce que Fichiers montrerait dans Samples. */
const ranges = (b: BrasOuverts): string[] => {
  const d = join(b.fichiers, 'Samples');
  return existsSync(d) ? readdirSync(d).sort() : [];
};
const A = `${ETAT}.atelier`;
const [BASSE, KIT] = [1, 4];
const projet = (b: BrasOuverts): Promise<Projet> => b.page(`JSON.parse(JSON.stringify(${A}.projet))`);
const joue = async (b: BrasOuverts): Promise<void> => {
  await b.toucher('lecture');
  await b.attendre('elle joue', `${ETAT}.magasin.position?.pas_morceau > 4`);
};
const rienDeTravers = async (b: BrasOuverts): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);
  expect(plaintes(b)).toEqual([]);
};
async function ouvrir(nom: string, tranche: number, fausse = true): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, IPHONES.pro);
  if (fausse) await b.page(fausseCarte(`${ETAT}.entree`));
  // La coque d'essai n'a pas de micro : la permission est donnée.
  await b.page(`void (${ETAT}.entree.pont = () => ({ sons: window.atelier.sons }))`);
  await b.page(`${A}.choisirPiste(${tranche})`);
  await b.page(`${ETAT}.fichiers.ouvrir()`);
  await b.toucher('enregistrer');
  return b;
}
const en = async (b: BrasOuverts, quoi: string): Promise<void> => {
  await b.toucher(`en faire ${quoi}`);
  await b.attendre(`${quoi}, c'est fait`, `!${ETAT}.fichiers.occupe && ${ETAT}.prise.souci === null`);
  await b.attendre('elle est au bras', `${A}.projet.pistes[${A}.piste] !== undefined`);
  await b.image();
};

describe('du micro', () => {
  it('à un bras qui joue, sans arrêter le morceau ; taillée ; en boucle ; coupée ; gardée dans Samples', async () => {
    const b = await ouvrir('prise-micro', BASSE);
    await joue(b);
    await b.attendre('le micro écoute', `${ETAT}.entree.ouverte !== null`);
    await b.toucher('mesures 2');
    await b.toucher('départ bar');
    await photo(b, 'avant');
    await rienDeTravers(b);
    await b.toucher('le rond');
    await b.attendre('elle attend la barre', `${ETAT}.entree.etat === 'attend'`);
    await photo(b, 'attend');
    await b.page('window.carte.passer(1.7)');
    await b.attendre('elle se fait', `${ETAT}.entree.etat === 'enregistre'`);
    await photo(b, 'enregistre');
    await b.page('window.carte.passer(9)');
    await b.attendre('elle est là', `${ETAT}.prise.faite !== null`);
    await photo(b, 'apres');
    await rienDeTravers(b);
    // Le micro s'est refermé : il n'écoute que le temps d'une prise.
    await b.attendre('le micro se tait', `${ETAT}.entree.ouverte === null`);
    // Le bout de droite, au doigt, jusqu'à la moitié : il se pose sur un temps.
    const d = await b.ou('dessin');
    await b.doigts('touchStart', [[d.x + d.l * 0.9, d.my]]);
    for (let i = 1; i <= 6; i++) await b.doigts('touchMove', [[d.x + d.l * (0.9 - (0.4 * i) / 6), d.my]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await b.page(`${ETAT}.prise.bouts`)).toEqual({ de: 0, a: 0.5 });
    await photo(b, 'taillee');
    const avant = await morceau(b);
    await en(b, 'son');
    await b.attendre(
      'le fichier est au bras',
      `${A}.projet.pistes[${BASSE}].son.origine === 'fichiers/Samples/Take.wav'`,
    );
    await photo(b, 'donnee');
    expect(await b.page(`${ETAT}.magasin.position.lecture`)).toBe(1);
    expect(await b.page(`${A}.joue`)).toBe(true);
    expect(ranges(b)).toEqual(['Take.wav']);
    await b.page(`${A}.annuler()`);
    expect(await morceau(b)).toBe(avant);
    // La même, en boucle : une mesure, au tempo du morceau, sur le même bras.
    await en(b, 'boucle');
    await b.attendre('une boucle', `${A}.projet.pistes[${A}.piste]?.futs.length === 8`);
    const p = await projet(b);
    const t = await b.page<number>(`${A}.piste`);
    expect([estUneBoucle(p, t), mesuresDeLaBoucle(p, t)]).toEqual([true, 1]);
    await en(b, 'decoupe');
    await b.attendre('coupée', `${A}.projet.pistes[${A}.piste]?.son.origine.startsWith('fichiers/Samples/Take.wav//')`);
    expect(sorteDe(await projet(b), await b.page<number>(`${A}.piste`))).toBe('melodie');
    expect(await b.page(`${A}.joue`)).toBe(true);
    await b.toucher('garder');
    await b.attendre('la liste', `${ETAT}.bras.feuille === 'fichiers'`);
    await photo(b, 'liste');
    expect(await b.page(`${ETAT}.fichiers.liste.map((x) => x.nom)`)).toEqual(['Take']);
    await rienDeTravers(b);
  });

  it('par la vraie entrée du moteur, un câble qui ramène ce qu’il joue : une mesure, à la barre, en boucle', async () => {
    const b = await ouvrir('prise-cable', BASSE, false);
    await joue(b);
    await b.attendre('elle écoute', `${ETAT}.entree.ouverte !== null`);
    await b.attendre('le niveau bouge', `${ETAT}.entree.niveau > 0.01`);
    await b.toucher('mesures 1');
    await b.toucher('départ bar');
    await b.toucher('le rond');
    await b.attendre('elle est là', `${ETAT}.prise.faite !== null`);
    const f = await b.page<[number, number, number]>(
      `((f) => [f.mesures, f.sons.voies[0].length / f.sons.frequence, f.tempo])(${ETAT}.prise.faite)`,
    );
    expect(f[0]).toBe(1);
    expect(f[1]).toBeCloseTo(240 / f[2], 3);
    await photo(b, 'cable');
    await en(b, 'boucle');
    await b.attendre('une boucle', `${A}.projet.pistes[${A}.piste]?.futs.length === 8`);
    expect(mesuresDeLaBoucle(await projet(b), await b.page<number>(`${A}.piste`))).toBe(1);
    expect(await b.page(`${A}.joue`)).toBe(true);
    await rienDeTravers(b);
  });

  it('débranché en route, ce qui était entré reste ; refusé, il le dit ; sur un kit, elle va au fût choisi', async () => {
    const b = await ouvrir('prise-refus', KIT);
    await b.attendre('le micro écoute', `${ETAT}.entree.ouverte !== null`);
    await b.toucher('mesures 0');
    await b.toucher('départ now');
    await b.toucher('le rond');
    await b.page('window.carte.passer(0.8)');
    await b.page('window.carte.debrancher()');
    await b.attendre('ce qui était entré', `${ETAT}.prise.faite !== null`);
    expect(await b.page(`${ETAT}.prise.faite.sons.voies[0].length`)).toBe(38_400);
    await photo(b, 'kit');
    await en(b, 'son');
    await b.attendre('au fût', `${A}.projet.pistes[${KIT}].futs.some((f) => f.echantillon !== undefined)`);
    const p = await projet(b);
    expect([aUnKit(p, KIT), sonDuFut(p, KIT, 0).nom]).toEqual([true, 'Take']);
    await b.toucher('encore');
    expect(ranges(b)).toEqual(['Take.wav']);
    await b.page(`${ETAT}.entree.pourquoi = 'permission'`);
    await photo(b, 'refus');
    await rienDeTravers(b);
  });
});

describe('de ce qui joue', () => {
  it('de tout, puis d’un seul bras : huit mesures, sans rien arrêter', async () => {
    const b = await ouvrir('prise-attrapee', BASSE);
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 240)`);
    await b.toucher('de tout');
    await b.toucher('mesures 2');
    await joue(b);
    await b.toucher('le rond');
    await photo(b, 'attrape');
    await b.attendre('elle vient', `${ETAT}.prise.faite !== null`);
    expect(await b.page(`[${ETAT}.prise.faite.mesures, ${ETAT}.prise.faite.origine]`)).toEqual([2, 'tout']);
    await b.toucher('encore');
    await b.toucher('d’un bras');
    await b.toucher('mesures 8');
    await photo(b, 'un-bras');
    await b.attendre('huit mesures ont passé', `${ETAT}.magasin.position?.pas_morceau > ${8 * 16 + 6}`);
    await b.toucher('le rond');
    await b.attendre('elle vient', `${ETAT}.prise.faite !== null`);
    expect(await b.page(`[${ETAT}.prise.faite.mesures, ${ETAT}.prise.faite.origine]`)).toEqual([8, BASSE]);
    await photo(b, 'huit');
    await en(b, 'boucle');
    await b.attendre('huit mesures au bras', `${A}.projet.pistes[${A}.piste]?.futs.length === 8`);
    expect(mesuresDeLaBoucle(await projet(b), await b.page<number>(`${A}.piste`))).toBe(8);
    expect(await b.page(`${A}.joue`)).toBe(true);
    await rienDeTravers(b);
  });

  it('LOOP : huit mesures d’un seul bras ; lui seul se tait, elle prend ses envois ; un seul « défaire »', async () => {
    const b = await ouvrirLesBras('prise-loop', IPHONES.pro);
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 240)`);
    await b.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'tranche.envoi_echo' }, 40)`);
    await joue(b);
    await b.attendre('huit mesures ont passé', `${ETAT}.magasin.position?.pas_morceau > ${8 * 16 + 6}`);
    const avant = await morceau(b);
    const places = await b.page<number[]>(`${A}.places`);
    await b.toucher('ajouter un bras');
    for (let i = 0; i < 2; i++) await b.toucher('combien de mesures');
    for (let i = 0; i <= places.indexOf(BASSE); i++) await b.toucher('d’où l’attraper');
    await photo(b, 'loop-choix');
    await rienDeTravers(b);
    await b.toucher('type boucle');
    await b.attendre('la boucle', `${A}.places.length === ${places.length + 1}`);
    const p = await projet(b);
    const t = await b.page<number>(`${A}.piste`);
    const lu = (tranche: number, id: 'tranche.muet' | 'tranche.envoi_echo'): number =>
      valeurDe(p, { tranche, rang: 0, id });
    expect(mesuresDeLaBoucle(p, t)).toBe(8);
    expect(p.places.map((x) => lu(x, 'tranche.muet'))).toEqual(p.places.map((x) => (x === BASSE ? 1 : 0)));
    expect(lu(t, 'tranche.envoi_echo')).toBe(40);
    await b.attendre('elle sonne', `${ETAT}.battement.direct.niveaux[${t}] > 0.02`);
    await b.page(`${ETAT}.bras.aller('steps')`);
    // Les ondes viennent du moteur, une à une.
    await b.page('new Promise((ok) => setTimeout(ok, 1500))');
    await photo(b, 'loop-steps');
    await rienDeTravers(b);
    await b.page(`${ETAT}.bras.aller('sound')`);
    await photo(b, 'loop-sound');
    await rienDeTravers(b);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
  });
});
