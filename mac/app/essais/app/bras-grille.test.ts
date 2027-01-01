// STEPS debout, la grille d'une mélodie et d'un kit, devant le vrai moteur (S521) : un trait du doigt, un seul « défaire »,
// dans la seule variation qu'on voit ; le retard entre le doigt et le pas que tient le moteur ; IDEA, qui n'écrit rien avant
// KEEP ; quatre mille gestes au hasard, à deux tailles. Les photos : mac/build/bras-photos/grille-…
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { PAS as T } from '../../src/interface/textes/bras-pas';
import { appliquer, motifsPour, poserLeMotif, type Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `grille-${nom}.png`));
};
const [MELODIE, KIT] = [3, 4];

async function ouvrir(nom: string, tranche: number, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone);
  await choisir(b, tranche);
  await b.toucher('onglet steps');
  return b;
}
/** Change de bras, et attend que la page soit la sienne : jusque-là, ses cibles sont celles de l'autre. */
async function choisir(b: BrasOuverts, tranche: number): Promise<void> {
  await b.page(`${ETAT}.bras.choisir(${tranche})`);
  await b.image();
}
/** Le milieu de cette case, en points. */
async function laCase(b: BrasOuverts, l: number, c: number, lignes: number): Promise<[number, number]> {
  const q = await b.ou('grille');
  // La cible va jusqu'au bord de l'écran, un peu plus loin que la dernière colonne.
  const large = (q.l * 222) / 226;
  return [q.x + ((c + 0.5) * large) / 16, q.y + ((l + 0.5) * q.h) / lignes];
}
/** Les pas qui jouent, par leur rang parmi les 64 ; « fut » : ceux de ce fût. */
const joues = (b: BrasOuverts, tranche: number, fut?: number): Promise<number[]> =>
  b.page(
    `(() => { const p = ${ETAT}.atelier.projet.pistes[${tranche}]; const l = ${fut === undefined ? 'p.pas' : `p.futs[${fut}].frappes`};
      return l.flatMap((x, i) => (x.reglages['${fut === undefined ? 'pas' : 'frappe'}.actif'] === 1 ? [i] : [])); })()`,
  );
const seize = (de: number): number[] => Array.from({ length: 16 }, (_, i) => de + i);

describe('la grille, debout', () => {
  it('un trait d’un bord à l’autre : seize coups, un seul « défaire », dans la variation qu’on voit', async () => {
    const b = await ouvrir('grille-trait', KIT);
    await b.toucher('variation C');
    const avant = await morceau(b);
    const [de, a] = [await laCase(b, 5, 0, 8), await laCase(b, 5, 15, 8)];
    await b.doigts('touchStart', [de]);
    await b.doigts('touchMove', [a]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect((await joues(b, KIT, 5)).filter((k) => k >= 32 && k < 48)).toEqual(seize(32));
    await photographier(b, 'trait');
    // Partir d'un coup efface tout le long.
    await b.doigts('touchStart', [a]);
    await b.doigts('touchMove', [de]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect((await joues(b, KIT, 5)).filter((k) => k >= 32 && k < 48)).toEqual([]);
    await b.toucher('défaire');
    expect((await joues(b, KIT, 5)).filter((k) => k >= 32 && k < 48)).toEqual(seize(32));
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);

    // Une mélodie : on peint, on défile par les noms, rien n'est posé ailleurs.
    await choisir(b, MELODIE);
    await b.toucher('variation D');
    const dAvant = await morceau(b);
    const siens = await joues(b, MELODIE);
    await b.glisser('noms de la grille', 0, 90);
    expect(await morceau(b)).toBe(dAvant);
    await b.doigts('touchStart', [await laCase(b, 2, 1, 10)]);
    await b.doigts('touchMove', [await laCase(b, 6, 9, 10)]);
    await b.doigts('touchEnd', []);
    await b.image();
    const poses = (await joues(b, MELODIE)).filter((k) => !siens.includes(k));
    expect(poses).toEqual(
      seize(48)
        .slice(1, 10)
        .filter((k) => !siens.includes(k)),
    );
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(dAvant);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(/^touche/)).toEqual([]);
  });

  it('le retard, du doigt posé au pas que tient le moteur', async () => {
    const b = await ouvrir('grille-retard', KIT);
    await b.toucher('variation D');
    // Une question part derrière le pas, dans la même file : sa réponse dit que le moteur a pris ce qui la précède.
    const mesures = await b.page<number[]>(`(async () => {
      const B = ${ETAT}, e = B.ecran, m = B.magasin, l = [];
      const q = () => e.cibles.find((c) => c.nom === 'grille');
      for (let i = 0; i < 48; i++) {
        const c = q(), x = c.x + ((i % 16) + 0.5) * 13.875, y = c.y + c.h * (0.5 + (i % 3)) / 8;
        const de = performance.now();
        const la = new Promise((ok) => { const fin = m.entendre((r) => { if (r.type === 'sorties') { fin(); ok(performance.now() - de); } }); });
        e.doigts.poser(1, x, y); m.envoyer({ type: 'sorties_lire' });
        l.push(await la); e.doigts.lever(1);
        await new Promise((ok) => setTimeout(ok, 7 + (i * 13) % 23));
      }
      return l;
    })()`);
    mesures.sort((x, y) => x - y);
    const [milieu, pire] = [mesures[24] ?? 0, mesures.at(-1) ?? 0];
    writeFileSync(join(PHOTOS, 'grille-retard.txt'), `milieu ${milieu.toFixed(1)} ms, pire ${pire.toFixed(1)} ms\n`);
    expect(mesures.length).toBe(48);
    // Une borne large : la machine est partagée ; la mesure est dans le fichier.
    expect(milieu).toBeLessThan(60);
  });

  it('IDEA : rien n’est écrit avant KEEP, ni au morceau ni au fichier ; BACK et l’onglet la rendent', async () => {
    const b = await ouvrir('grille-idee', MELODIE);
    const avant = await morceau(b);
    const essai = (): Promise<string | null> =>
      b.page(`${ETAT}.atelier.essai === null ? null : JSON.stringify(${ETAT}.atelier.essai.pistes[${MELODIE}].pas)`);
    await b.toucher(T.idee);
    const une = await essai();
    expect(une).not.toBeNull();
    await photographier(b, 'idee');
    expect(await b.petites()).toEqual([]);
    // Le fichier qu'on enregistre pendant ce temps est celui du morceau.
    const lesFichiers = (): string => readdirSync(b.fichiers).filter((f) => f.endsWith('.atelier')).map((f) => readFileSync(join(b.fichiers, f), 'utf8')).join('\n'); // prettier-ignore
    await b.page(`${ETAT}.atelier.enregistrer()`);
    const garde = lesFichiers();
    expect(await essai()).toBe(une);
    await b.toucher(T.encore);
    expect(await essai()).not.toBe(une);
    // On retouche ce qu'elle propose : toujours rien d'écrit.
    await b.doigts('touchStart', [await laCase(b, 1, 6, 10)]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await morceau(b)).toBe(avant);
    await b.toucher(T.revenir);
    expect([await essai(), await morceau(b)]).toEqual([null, avant]);
    await b.toucher(T.idee);
    await b.toucher('onglet sound');
    expect([await essai(), await morceau(b)]).toEqual([null, avant]);
    await b.toucher('onglet steps');
    await b.page(`${ETAT}.atelier.enregistrer()`);
    expect(lesFichiers()).toBe(garde);
    // KEEP l'écrit, d'un seul « défaire », et seulement dans la variation qu'on voit.
    await b.toucher('variation B');
    const enB = await morceau(b);
    const ailleurs = (await joues(b, MELODIE)).filter((k) => k < 16 || k >= 32);
    await b.toucher(T.idee);
    await b.toucher(T.garder);
    expect((await joues(b, MELODIE)).filter((k) => k < 16 || k >= 32)).toEqual(ailleurs);
    expect((await joues(b, MELODIE)).some((k) => k >= 16 && k < 32)).toBe(true);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(enB);
  });

  it('les motifs prêts, par IDEA : ‹ › les font entendre sans rien écrire, KEEP en écrit un d’un seul « défaire »', async () => {
    const b = await ouvrir('grille-motifs', KIT);
    for (const [tranche, combien] of [
      [KIT, 7],
      [MELODIE, 3],
    ] as const) {
      await choisir(b, tranche);
      const avant = await morceau(b);
      const projet = await b.page<Projet>(`${ETAT}.atelier.projet`);
      const motifs = motifsPour(projet, tranche);
      expect(motifs).toHaveLength(combien);
      const notes = tranche === KIT ? '.futs.map((f) => f.frappes)' : '.pas';
      const entendu = (): Promise<string> =>
        b.page(`JSON.stringify(${ETAT}.atelier.essai?.pistes[${tranche}]${notes})`);
      const attendu = (rang: number): string => {
        const piste = appliquer(projet, poserLeMotif(projet, tranche, 0, rang)).projet.pistes[tranche];
        return JSON.stringify(tranche === KIT ? piste?.futs.map((f) => f.frappes) : piste?.pas);
      };
      await b.toucher(T.idee);
      for (const rang of motifs.keys()) {
        await b.toucher(T.motifApres);
        expect(JSON.parse(await entendu()), motifs[rang]?.nom).toEqual(JSON.parse(attendu(rang)));
        expect(await morceau(b)).toBe(avant);
        if (rang === 0) {
          await photographier(b, tranche === KIT ? 'motif-kit' : 'motif-basse');
          expect(await b.petites()).toEqual([]);
        }
      }
      // Après le dernier, l'idée tirée au sort ; avant elle, le dernier.
      await b.toucher(T.motifApres);
      expect(JSON.parse(await entendu())).not.toEqual(JSON.parse(attendu(combien - 1)));
      await photographier(b, tranche === KIT ? 'motif-kit-idee' : 'motif-basse-idee');
      await b.toucher(T.motifAvant);
      expect(JSON.parse(await entendu())).toEqual(JSON.parse(attendu(combien - 1)));
      // On dessine par-dessus : la barre garde son nom, et rien n'est encore écrit.
      await b.doigts('touchStart', [await laCase(b, 1, 6, tranche === KIT ? 8 : 10)]);
      await b.doigts('touchEnd', []);
      await b.image();
      await b.toucher(T.motifAvant);
      expect(JSON.parse(await entendu())).toEqual(JSON.parse(attendu(combien - 2)));
      expect(await morceau(b)).toBe(avant);
      await b.toucher(T.garder);
      const ecrit = await b.page<string>(`JSON.stringify(${ETAT}.atelier.projet.pistes[${tranche}]${notes})`);
      expect(JSON.parse(ecrit)).toEqual(JSON.parse(attendu(combien - 2)));
      await b.toucher('défaire');
      expect(await morceau(b)).toBe(avant);
    }
  });

  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    // prettier-ignore
    it(`quatre mille gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`grille-hasard-${nom}`, KIT, iphone);
      const kit = await auHasard(b, 'steps', KIT, 2000);
      await choisir(b, MELODIE);
      const melodie = await auHasard(b, 'steps', MELODIE, 2000, 11);
      expect([...kit.erreurs, ...melodie.erreurs]).toEqual([]);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
      expect(await b.hors()).toEqual([]);
      writeFileSync(join(PHOTOS, `grille-cout-${nom}.txt`), `kit ${kit.ms.toFixed(2)} ms, mélodie ${melodie.ms.toFixed(2)} ms\n`); // prettier-ignore
    });

  it('les photos, à côté des planches', async () => {
    const b = await ouvrir('grille-photos', MELODIE);
    await b.toucher('variation B');
    for (const [l, c] of [
      [5, 0],
      [4, 3],
      [2, 4],
      [3, 9],
      [5, 12],
    ] as const) {
      // prettier-ignore
      await b.doigts('touchStart', [await laCase(b, l, c, 10)]);
      await b.doigts('touchEnd', []);
    }
    for (const [c, n] of [
      [0, 3],
      [4, 4],
      [9, 2],
      [12, 4],
    ] as const)
      // prettier-ignore
      await b.page(`${ETAT}.atelier.regler({ tranche: ${MELODIE}, rang: ${16 + c}, id: 'pas.duree' }, ${n})`);
    await photographier(b, 'melodie');
    await choisir(b, KIT);
    await photographier(b, 'kit');
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.battement.direct?.pas > 3`);
    await photographier(b, 'kit-joue');
    await b.page(`${ETAT}.atelier.arreter()`);
    await b.toucher(T.idee);
    await photographier(b, 'kit-idee');
    const petit = await ouvrir('grille-photos-petit', MELODIE, IPHONES.petit);
    await photographier(petit, 'petit');
    expect(await petit.petites(/^touche/)).toEqual([]);
  });
});
