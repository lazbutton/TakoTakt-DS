// Un morceau de huit lettres, de seize scènes, avec un son et un tempo à chacune (S732, S733) : ouvert et parcouru sur
// l'iPhone, puis sur le Mac, il se réécrit à l'octet près.
import { afterEach, describe, expect, it } from 'vitest';

import { ecrireProjet, lireProjet, type Projet } from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';
import { ETAT, ouvrirLesBras, toutFermerLesCoques } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer } from './bureau';

afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});

const TEXTE = lireVecteur('projets/v9_seize.atelier');
/** Le fichier qu'écrirait ce qu'on a ouvert ; l'écran où l'on en est n'est pas le morceau. */
const fichier = (dit: string): string =>
  ecrireProjet({ ...(JSON.parse(dit) as Projet), ecran: lireProjet(TEXTE).ecran });

describe('de l’iPhone au Mac, et retour', () => {
  it('huit lettres, seize scènes, leurs sons et leurs tempos : les mêmes octets', async () => {
    const telephone = await ouvrirLesBras('aller-iphone', undefined, { projet: lireProjet(TEXTE) });
    await telephone.page(`${ETAT}.bras.aller('steps')`);
    await telephone.page(`${ETAT}.bras.aller('scenes')`);
    await telephone.toucher('les autres scènes');
    await telephone.tenir('scène 9');
    await telephone.toucher('SOUND');
    const la = fichier(await telephone.page(`JSON.stringify(${ETAT}.atelier.projet)`));
    expect(la).toBe(TEXTE);
    const mac = await ouvrirLeBureau('aller-mac', TAILLES.portable, { projet: lireProjet(la) });
    for (const lieu of ['compo', 'live']) await mac.app.page(`${ICI}.bureau.aller('${lieu}')`);
    await mac.image();
    await mac.cliquer('les autres scènes');
    await mac.cliquer('scène 9');
    await mac.cliquer('le son de la scène');
    expect(fichier(await mac.app.page(`JSON.stringify(${ICI}.atelier.projet)`))).toBe(TEXTE);
  });
});
