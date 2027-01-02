// REC SAMPLE devant le vrai moteur, dans COMPOSE (S834) : ce qui vient de passer, d'ALL et d'un seul bras, et l'entrée, qui sans carte son est un
// câble qui ramène ce que l'app joue (moteur/src/materiel/). Ce qu'on prend est du son, compté, et revient sur un bras.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

afterEach(toutFermer);
const A = `${ICI}.atelier`;
const E = `${ICI}.entree`;
const BASSE = 1;

async function ouvrir(nom: string): Promise<BureauOuvert> {
  const b = await ouvrirLeBureau(nom, TAILLES.portable, { lieu: 'compose' });
  await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
  await b.image();
  // La lecture tient la section montrée, et l'Intro de la démo tait la basse : le refrain joue tout.
  await b.cliquer('section 2');
  await b.cliquer('la banque de sons');
  // Dans la bande de COMPOSE, les familles sont derrière un mot (S809).
  await b.cliquer('les familles');
  await b.cliquer('famille FILES');
  await b.cliquer('REC SAMPLE');
  return b;
}
const faite = (b: BureauOuvert): Promise<unknown> => b.attendre('une prise', `${ICI}.enregistreur.faite !== null`);
/** La prise à l'écran : sa crête et sa durée, en secondes et en temps du morceau. */
const dite = (b: BureauOuvert): Promise<{ crete: number; temps: number; mesures: number }> =>
  b.app
    .page(`(() => { const f = ${ICI}.enregistreur.faite, v = f.sons.voies[0]; let m = 0; for (const x of v) m = Math.max(m, Math.abs(x));
    return { crete: m, temps: (v.length / f.sons.frequence) * f.tempo / 60, mesures: f.mesures }; })()`);

describe('REC SAMPLE, devant le moteur', () => {
  it('CATCH : tout le morceau, puis un seul bras, plus doux ; la boucle revient sur le bras', async () => {
    const b = await ouvrir('prise-catch');
    await b.cliquer('ALL');
    await b.cliquer('mesures 1');
    await b.cliquer('le rond');
    await b.attendre('rien ne joue', `${ICI}.enregistreur.souci === 'arret'`);
    await b.frapper(' ');
    await b.attendre('il joue', `${A}.joue`);
    // Trop tôt : elle attend que la mesure soit passée, seule.
    await b.cliquer('le rond');
    await faite(b);
    const tout = await dite(b);
    expect(tout).toMatchObject({ mesures: 1 });
    expect(tout.temps).toBeCloseTo(4, 2);
    expect(tout.crete).toBeGreaterThan(0.05);
    await b.cliquer('AGAIN');
    await b.cliquer('prise du bras 2');
    await b.cliquer('le rond');
    await faite(b);
    const seul = await dite(b);
    expect(seul.temps).toBeCloseTo(4, 2);
    expect(seul.crete).toBeGreaterThan(0.005);
    expect(seul.crete).not.toBeCloseTo(tout.crete, 3);
    await b.cliquer('LOOP');
    await b.attendre('elle s’entend', `${A}.essai !== null`);
    await b.cliquer('DONE');
    await b.attendre('refermée', `${ICI}.bureau.feuille === null`);
    expect(readdirSync(join(b.app.dossier, 'donnees', 'TakoTakt', 'Samples'))).toHaveLength(1);
    expect(await b.plaintes()).toEqual([]);
  });

  it('INPUT : deux mesures qui partent à la barre, et le fichier les dit', async () => {
    const b = await ouvrir('prise-cable');
    await b.attendre('elle écoute', `${E}.ouverte !== null`);
    await b.cliquer('mesures 1');
    await b.cliquer('départ bar');
    await b.frapper(' ');
    await b.attendre('il joue', `${A}.joue`);
    await b.attendre('le niveau bouge', `${E}.niveau > 0.02`);
    await b.cliquer('le rond');
    await faite(b);
    const d = await dite(b);
    expect(d.mesures).toBe(1);
    expect(d.temps).toBeCloseTo(4, 2);
    expect(d.crete).toBeGreaterThan(0.05);
    await b.cliquer('KEEP');
    await b.ou('fichier Take');
    const o = readFileSync(join(b.app.dossier, 'donnees', 'TakoTakt', 'Samples', 'Take.wav'));
    expect(o.readUInt32LE(o.indexOf('acid') + 20)).toBe(4);
    expect(await b.plaintes()).toEqual([]);
  });
});
