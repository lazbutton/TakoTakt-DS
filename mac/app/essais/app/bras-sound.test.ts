// SOUND de l'iPhone debout, devant le vrai moteur (S502) : le doigt sur l'iris règle CUTOFF et un seul « défaire » le rend ;
// la chaîne, les listes, un kit ; quatre mille gestes au hasard sans une erreur ; les photos des six planches.
// Les photos : mac/build/bras-photos/sound-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import type { Operation } from '../../src/modele';
import { sonDUsine } from '../../src/modele/essais/sons';
import { TIRAGE } from '../tirage';
import { ouvrirLesBras, ETAT, IPHONES, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `sound-${nom}.png`));
};
const [BASSE, KIT] = [1, 4];
const cutoff = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;

async function ouvrir(nom: string, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone);
  await b.page(`${ETAT}.bras.choisir(${BASSE})`);
  await b.toucher('onglet sound');
  return b;
}
/** Les pistes, pour dire si elles ont changé. Leurs clés rangées : une annulation les rend dans un autre ordre. */
const PISTES = `JSON.stringify(${ETAT}.atelier.projet.pistes, (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`;
const projet = (b: BrasOuverts): Promise<string> => b.page(PISTES);
const croix = (b: BrasOuverts): Promise<string | null> => b.page(`${ETAT}.bras.croix`);

/** Glisse jusqu'à cette valeur, en autant de fois qu'il faut. */
async function viser(b: BrasOuverts, nom: string, vers: number, lire: () => Promise<number>): Promise<void> {
  for (let i = 0; i < 12 && (await lire()) !== vers; i++) {
    const ecart = vers - (await lire());
    await b.glisser(nom, Math.sign(ecart) * (5 + 3 * Math.abs(ecart)));
  }
  expect(await lire(), nom).toBe(vers);
}

describe('SOUND, debout', () => {
  it('le doigt sur l’iris règle CUTOFF ; un seul « défaire » le rend', async () => {
    const b = await ouvrir('sound-iris');
    await b.toucher('groupe filtre');
    const [avant, tout] = [await b.valeur(cutoff), await projet(b)];
    await b.glisser('dessin', -100);
    const apres = await b.valeur(cutoff);
    expect(apres).toBeLessThan(avant);
    expect(await croix(b)).toBe('filtre1.coupure@0');
    // Une demi-course par traversée : cent points, moins les cinq du seuil, sur la largeur du dessin.
    const { l } = await b.ou('dessin');
    expect(Math.log(avant / apres) / Math.log(20_000 / 20)).toBeCloseTo((0.5 * 95) / l, 1);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(tout);
    // Un toucher sur la droite du dessin choisit NOISE ; la case RESO se règle seule.
    const d = await b.ou('dessin');
    await b.doigts('touchStart', [[d.x + d.l * 0.9, d.my]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await croix(b)).toBe('melange.bruit@0');
    await b.glisser('réglage filtre1.reso@0', 40);
    expect(await croix(b)).toBe('filtre1.reso@0');
    await b.toucher('défaire');
    expect(await projet(b)).toBe(tout);
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(/^touche/)).toEqual([]);
  });

  it('la chaîne : poser, éteindre, emmener, régler, ôter', async () => {
    const b = await ouvrir('sound-chaine');
    await b.toucher('groupe fx');
    const sortes = (): Promise<(string | null)[]> =>
      b.page(`${ETAT}.atelier.projet.pistes[${BASSE}].effets.map((e) => e?.sorte ?? null)`);
    const avant = await sortes();
    const libre = avant.indexOf(null);
    await b.toucher(`effet ${libre + 1}`);
    await b.toucher('prendre reverbe');
    expect((await sortes())[libre]).toBe('reverbe');
    expect(await b.petites()).toEqual([]);
    await b.toucher('fini');
    await b.tenir(`effet ${libre + 1}`);
    expect(await b.valeur({ tranche: BASSE, rang: libre, id: 'emplacement.actif' })).toBe(0);
    const la = await b.ou(`effet ${libre + 1}`);
    await b.glisser(`effet ${libre + 1}`, la.l * 2 + 5);
    expect((await sortes())[libre + 2]).toBe('reverbe');
    await b.toucher('défaire');
    expect((await sortes())[libre]).toBe('reverbe');
    await b.toucher(`effet ${libre + 1}`);
    await b.toucher(`réglage reverbe.taille@${libre}`);
    await b.glisser('dessin', 0, -40);
    await b.toucher('défaire');
    await b.toucher('défaire');
    await b.toucher('défaire');
    expect(await sortes()).toEqual(avant);
  });

  it('la liste des sons : parcourir n’écrit rien, un toucher prend, un seul « défaire »', async () => {
    const b = await ouvrir('sound-liste');
    const tout = await projet(b);
    await b.toucher('la liste des sons');
    await b.toucher('famille 1');
    await b.toucher('page 2');
    expect(await projet(b)).toBe(tout);
    await b.toucher('les noms');
    await b.attendre('un autre son', `${ETAT}.atelier.projet.pistes[${BASSE}].son.origine !== ''`);
    expect(await b.page(`${ETAT}.atelier.projet.pistes[${BASSE}].son.origine`)).toMatch(/^nappes\//);
    // Un doigt repris par le système rend le son d'avant.
    const ici = await projet(b);
    const q = await b.ou('les noms');
    await b.doigts('touchStart', [[q.x + 20, q.y + 20]]);
    for (let i = 1; i <= 4; i++) await b.doigts('touchMove', [[q.x + 20, q.y + 20 + i * 40]]);
    await new Promise((ok) => setTimeout(ok, 300));
    await b.doigts('touchCancel', []);
    await b.attendre('rien d’essayé', `${ETAT}.atelier.essai === null`);
    expect(await projet(b)).toBe(ici);
    await b.toucher('fini');
    await b.toucher('défaire');
    expect(await projet(b)).toBe(tout);
  });

  it('le bras devenu un kit pendant que le son arrive : le son ne s’essaie pas, et rien ne casse', async () => {
    const b = await ouvrir('sound-type-change');
    await b.toucher('la liste des sons');
    await b.toucher('famille 1');
    const kit = { id: 'kits/neon', fichier: sonDUsine('kits/neon') };
    const o: Operation = { op: 'changer_sorte', tranche: BASSE, sorte: 'batterie', son: kit };
    // Le doigt reste sur un nom ; le type change dans les trente millisecondes où la piste se tait.
    const dit = await b.page<{ tue: boolean; essai: boolean; erreurs: string[] }>(`(async () => {
      const { ecran: e, atelier: a } = ${ETAT}, erreurs = [], q = e.cibles.find((c) => c.nom === 'les noms');
      addEventListener('unhandledrejection', (x) => erreurs.push(String(x.reason)));
      e.doigts.poser(1, q.x + 10, q.y + 10);
      let tue = false;
      for (let i = 0; i < 400 && !tue; i++) { await new Promise((ok) => setTimeout(ok, 5)); tue = a.sourdines[${BASSE}] !== undefined; }
      a.faire(${JSON.stringify(o)});
      await new Promise((ok) => setTimeout(ok, 300));
      const essai = a.essai !== null;
      e.doigts.lever(1);
      await new Promise((ok) => setTimeout(ok, 300));
      return { tue, essai, erreurs };
    })()`);
    expect(dit).toEqual({ tue: true, essai: false, erreurs: [] });
    expect(await b.page(`${ETAT}.atelier.projet.pistes[${BASSE}].son.origine`)).toBe(kit.id);
  });

  it('un kit : en prendre un autre, régler son fût, un « défaire » chacun ; le ciel se touche', async () => {
    const b = await ouvrir('sound-kit');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    const origine = (t: number): Promise<string> => b.page(`${ETAT}.atelier.projet.pistes[${t}].son.origine`);
    await b.toucher('groupe kit');
    const tout = await projet(b);
    const kit = (await b.cibles()).find((q) => q.nom.startsWith('kit '));
    await b.toucher(kit?.nom ?? '');
    await b.attendre('le kit', `${ETAT}.atelier.projet.pistes[${KIT}].son.origine !== ''`);
    expect(await origine(KIT)).toMatch(/^kits\//);
    const pris = await projet(b);
    await b.toucher('groupe fut');
    const huit = { tranche: KIT, rang: 0, id: 'fut_huit.declin' } as const;
    await b.toucher('réglage fut_huit.declin@0');
    await b.glisser('dessin', 90);
    expect(await b.valeur(huit)).toBeGreaterThan(1);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(pris);
    await b.toucher('défaire');
    expect(await projet(b)).toBe(tout);
    // Un autre bras touché pendant que le son arrive : le son va au bras où était le doigt.
    await b.toucher('groupe kit');
    await b.page(`(async () => { const e = ${ETAT}.ecran, q = (n) => e.cibles.find((c) => c.nom.startsWith(n));
      for (const n of ['kit ', 'bras 1']) { const c = q(n); e.doigts.poser(7, c.x + 5, c.y + 5); e.doigts.lever(7); } })()`);
    await b.attendre('le kit, sur son bras', `${ETAT}.atelier.projet.pistes[${KIT}].son.origine !== ''`);
    expect(await origine(0)).toBe('');
    // Une étoile se prend comme un nom.
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await b.toucher('la liste des sons');
    await b.toucher('famille 1');
    const d = await b.ou('dessin');
    await b.doigts('touchStart', [[d.x + (d.l * 26) / 128, d.y + (d.h * 21) / 64]]);
    await b.doigts('touchEnd', []);
    await b.attendre('l’étoile', `${ETAT}.atelier.projet.pistes[${BASSE}].son.origine.startsWith('nappes/')`);
  });

  it('un fût seul : ‹ ›, sa liste, un son pris d’un toucher, défait d’un geste', async () => {
    const b = await ouvrir('sound-fut');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    await b.toucher('groupe fut');
    const modele = { tranche: KIT, rang: 0, id: 'fut.modele' } as const;
    const tout = await projet(b);
    await b.toucher('la liste des sons');
    await b.toucher('rayon 1');
    await b.toucher('page 3');
    await photographier(b, 'sons-fut');
    expect(await b.hors()).toEqual([]);
    // La page 3 de ses modèles : Hangar, Minimal… ; le premier nom, en haut à gauche, est le vingt-cinquième.
    const l = await b.ou('les noms');
    await b.doigts('touchStart', [[l.x + 12, l.y + l.h / 8]]);
    await b.doigts('touchEnd', []);
    await b.attendre('son son', `${ETAT}.atelier.projet.pistes[${KIT}].futs[0].reglages['fut.modele'] === 24`);
    await b.toucher('fini');
    await photographier(b, 'fut-son');
    await b.toucher('son du fût d’après');
    expect(await b.valeur(modele)).toBe(25);
    await b.toucher('son du fût d’avant');
    expect(await b.valeur(modele)).toBe(24);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await projet(b)).toBe(tout);
  });

  it('les couches d’un kick de la DS : quatre pages, TUNE TO KEY, et « défaire » le rend tel quel', async () => {
    const b = await ouvrir('sound-couches');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    await b.page(`${ETAT}.atelier.regler({ tranche: 255, rang: 0, id: 'morceau.tonique' }, 5)`);
    const tout = await projet(b);
    const de = (id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang: 0, id });
    await b.toucher('groupe fut');
    await b.toucher('groupe fut');
    const gestes = [
      ['body', [['fut_corps.chute', -25], ['fut_corps.declin', 25]]],
      ['snap', [['fut_claque.niveau', 40], ['fut_claque.hauteur', -25]]],
      ['noise', [['fut_bruit.niveau', 40], ['fut_bruit.coupure', 25]]],
      ['color', [['fut_couleur.saturation', 30], ['fut_couleur.graves', 20]]],
    ] as const; // prettier-ignore
    const etats = [tout];
    for (const [nom, l] of gestes) {
      await b.toucher('groupe fut');
      await photographier(b, `couche-${nom}-avant`);
      for (const [id, d] of l) {
        const avant = await de(id);
        await b.glisser(`réglage ${id}@0`, d);
        expect(await de(id), id).not.toBe(avant);
        etats.push(await projet(b));
      }
      await photographier(b, `couche-${nom}`);
      expect([await b.hors(), await b.petites(/^touche/)], nom).toEqual([[], []]);
      if (nom !== 'body') continue;
      await b.toucher('accorder au morceau');
      expect(await de('fut_corps.accord')).toBeCloseTo(43.654, 2);
      etats.push(await projet(b));
      await photographier(b, 'accorder');
    }
    for (const etat of etats.toReversed()) {
      expect(await projet(b)).toBe(etat);
      if (etat !== tout) await b.toucher('défaire');
    }
  });

  it('BODY et TUNE TO KEY tiennent sur le plus petit téléphone', async () => {
    const b = await ouvrirLesBras('sound-body-petit', IPHONES.petit);
    await b.toucher('onglet sound');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    for (let i = 0; i < 3; i++) await b.toucher('groupe fut');
    await b.toucher('accorder au morceau');
    await b.toucher('réglage fut_corps.onde@0');
    await photographier(b, 'body-petit');
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
  });

  it('LOOPS, LATE, CHOKE et RUMBLE : sept pas contre onze à deux fûts, un « défaire » par geste', async () => {
    const b = await ouvrir('sound-jeu-du-fut');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    const tout = await projet(b);
    const de = (rang: number, id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang, id });
    const regles = async (): Promise<string[]> =>
      (await b.cibles()).flatMap((q) => (q.nom.startsWith('réglage ') ? [q.nom.slice(8)] : []));
    for (const [fut, nom, pas] of [
      [0, 'Kick', 7],
      [2, 'Hat', 11],
    ] as const) {
      // Jouer un fût le choisit.
      await b.toucher(`jouer ${nom.toUpperCase()}`);
      await b.toucher('groupe fut');
      // Un toucher de plus sur son mot passe à la page suivante, et fait le tour.
      for (let i = 0; i < 6 && !(await regles()).includes(`fut_jeu.longueur@${fut}`); i++) await b.toucher('groupe fut'); // prettier-ignore
      expect(await regles()).toEqual([`fut_jeu.longueur@${fut}`, `fut_jeu.decalage@${fut}`, `fut.groupe@${fut}`]);
      await viser(b, `réglage fut_jeu.longueur@${fut}`, pas, () => de(fut, 'fut_jeu.longueur'));
      await photographier(b, `loops-${nom}`);
    }
    expect([await de(0, 'fut_jeu.longueur'), await de(2, 'fut_jeu.longueur')]).toEqual([7, 11]);
    await b.glisser('réglage fut_jeu.decalage@2', 40);
    expect(await de(2, 'fut_jeu.decalage')).toBeGreaterThan(0);
    await photographier(b, 'late');
    await b.toucher('réglage fut.groupe@2');
    const groupe = await de(2, 'fut.groupe');
    await b.glisser('réglage fut.groupe@2', 60);
    expect(await de(2, 'fut.groupe')).not.toBe(groupe);
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);

    // RUMBLE : ses trois autres réglages ne se touchent qu'une fois qu'il sonne.
    await b.toucher('groupe tout');
    if (!(await regles()).includes('grondement.quantite@0')) await b.toucher('groupe tout');
    expect(await regles()).toEqual(['grondement.quantite@0']);
    await photographier(b, 'rumble-muet');
    await b.glisser('réglage grondement.quantite@0', 60);
    expect(await regles()).toHaveLength(4);
    for (const nom of ['coupure', 'duree', 'creux'] as const) {
      const avant = await de(0, `grondement.${nom}`);
      await b.glisser(`réglage grondement.${nom}@0`, -30);
      expect(await de(0, `grondement.${nom}`), nom).toBeLessThan(avant);
    }
    await photographier(b, 'rumble');
    await b.toucher('défaire');
    expect(await de(0, 'grondement.creux')).toBe(100);
    // Les nombres les plus longs, côte à côte.
    await b.page(`['quantite', 'duree'].forEach((n, i) => ${ETAT}.atelier.regler({ tranche: ${KIT}, rang: 0, id: 'grondement.' + n }, [100, 2400][i]))`); // prettier-ignore
    await photographier(b, 'rumble-plein');
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    await b.page(
      `(() => { const a = ${ETAT}.atelier; for (let n = 0; n < 60 && a.aAnnuler !== null; n++) a.annuler(); })()`,
    );
    expect(await projet(b)).toBe(tout);
    expect(b.journal()).not.toMatch(/Erreur/);
  });

  it('RATE d’un LFO calé va jusqu’aux triolets et à seize mesures', async () => {
    const b = await ouvrir('sound-rate');
    await b.toucher('groupe lfo');
    const synchro = { tranche: BASSE, rang: 0, id: 'lfo1.synchro' } as const;
    if ((await b.valeur(synchro)) !== 1) await b.page(`${ETAT}.atelier.regler(${JSON.stringify(synchro)}, 1)`);
    await b.image();
    const { choix } = reglage('lfo1.division');
    const division = async (): Promise<string> => choix[await b.valeur({ ...synchro, id: 'lfo1.division' })] ?? '';
    for (let i = 0; i < 3; i++) await b.glisser('réglage lfo1.division@0', -300);
    expect(await division()).toBe('16 bars');
    await photographier(b, 'rate-lente');
    const lues = new Set<string>();
    for (let i = 0; i < choix.length; i++) {
      lues.add(await division());
      if ((await division()) === '1/8 T') await photographier(b, 'rate-triolet');
      if ((await division()) === '5/16') await photographier(b, 'rate-5-16');
      await b.toucher('réglage lfo1.division@0');
    }
    expect([...lues].toSorted()).toEqual([...choix].toSorted());
  });

  it('quatre mille gestes au hasard, sans une erreur', { timeout: 240_000 }, async () => {
    const b = await ouvrir('sound-hasard');
    const bilan = await b.page<{ gestes: number; erreurs: string[]; bandes: number; ms: number }>(`(async () => {
      const B = ${ETAT}, e = B.ecran, erreurs = [];
      const dire = console.error; console.error = (...x) => { erreurs.push(x.map(String).join(' ')); };
      const h = (${TIRAGE})(5020);
      const image = () => new Promise((ok) => requestAnimationFrame(ok));
      const LOIN = /^onglet|^LIVE|^lecture/;
      let gestes = 0;
      while (gestes < 4000) {
        for (let k = 0; k < 8; k++, gestes++) {
          try {
            const la = e.cibles.filter((q) => !LOIN.test(q.nom)); const q = la[Math.floor(h() * la.length)];
            if (!q) { B.bras.aller('sound'); break; }
            const id = 1 + Math.floor(h() * 3); let [x, y] = [q.x + h() * q.l, q.y + h() * q.h];
            e.doigts.poser(id, x, y);
            for (let i = Math.floor(h() * 5); i > 0; i--) { x += (h() - 0.5) * 90; y += (h() - 0.5) * 60; e.doigts.bouger(id, x, y); }
            if (h() < 0.9) e.doigts.lever(id, h() < 0.1);
          } catch (x) { erreurs.push(String(x?.stack ?? x)); }
        }
        await image();
        if (B.bras.onglet !== 'sound') B.bras.aller('sound');
        if (gestes % 400 === 0) B.atelier.basculerLecture();
      }
      e.doigts.toutLever(); await image(); console.error = dire;
      return { gestes, erreurs: [...new Set(erreurs)].slice(0, 10), bandes: e.cibles.length, ms: e.cout / e.images };
    })()`);
    expect(bilan.erreurs).toEqual([]);
    expect(b.journal()).not.toMatch(/Erreur/);
    expect(bilan.gestes).toBeGreaterThanOrEqual(4000);
    expect(bilan.bandes).toBeGreaterThan(10);
    // Une image de cet écran, calcul seul : pour le dire, pas pour en juger.
    writeFileSync(join(PHOTOS, 'sound-cout.txt'), `${bilan.ms.toFixed(2)} ms\n${b.journal()}`);
  });

  it('les photos, à côté des planches', async () => {
    const b = await ouvrir('sound-photos');
    await photographier(b, 'main');
    await b.toucher('groupe filtre');
    await b.toucher('réglage filtre1.coupure@0');
    await photographier(b, 'filtre');
    await b.toucher('réglage filtre1.env@0');
    await photographier(b, 'filtre-env');
    await b.toucher('groupe osc');
    await b.toucher('réglage osc1.demi_tons@0');
    await photographier(b, 'osc');
    await b.toucher('groupe env');
    await b.toucher('réglage env_ampli.attaque@0');
    await photographier(b, 'env');
    await b.toucher('groupe lfo');
    await photographier(b, 'lfo');
    await b.toucher('groupe fx');
    await photographier(b, 'fx-vide');
    await b.page(
      `${ETAT}.atelier.faire({ op: 'poser_effet', tranche: ${BASSE}, emplacement: 0, effet: { sorte: 'echo', reglages: {} } })`,
    );
    await b.toucher('effet 1');
    if ((await b.page(`${ETAT}.bras.feuille`)) !== null) await b.toucher('fini');
    await b.toucher('réglage echo.retour@0');
    await photographier(b, 'fx');
    await b.toucher('effet 1');
    await photographier(b, 'effets');
    await b.toucher('fini');
    await b.toucher('la liste des sons');
    await photographier(b, 'sons');
    await b.toucher('fini');
    await b.page(`${ETAT}.bras.choisir(${KIT})`);
    await b.toucher('groupe kit');
    await photographier(b, 'son-kit');
    await b.toucher('groupe fut');
    await photographier(b, 'fut');
    await b.toucher('groupe kit');
    await b.toucher('la liste des sons');
    await photographier(b, 'sons-kit');
  });
  it('sur le plus petit iPhone', async () => {
    const b = await ouvrir('sound-petit', IPHONES.petit);
    await b.toucher('groupe filtre');
    await b.toucher('réglage filtre1.coupure@0');
    await photographier(b, 'petit');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(/^touche/)).toEqual([]);
    await b.toucher('la liste des sons');
    await photographier(b, 'petit-sons');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);
  });
});
