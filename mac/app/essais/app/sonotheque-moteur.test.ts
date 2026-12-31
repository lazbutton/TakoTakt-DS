// Les sons avec le vrai moteur et tous les vrais sons (S42), par la feuille des sons : chacun s'écoute et s'entend,
// l'écoute dans la boucle rend exactement ce qui jouait, un son choisi sur une piste de la DS se garde et se retrouve
// dans une autre app, un kit se charge dans la batterie. Varier et Croiser : sonotheque.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import { FUTS_PANNEAU } from '../../src/interface/textes/futs-panneau';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { CARACTERES, FAMILLES, lireIndex, valeurDe, type Caractere } from '../../src/modele';
import { SON_EN_GRAND, tiroirDuKit } from './compo';
import { enGrille, type Grille } from './grille';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  importer,
  MELODIE,
  partir,
  projetNu,
  regle,
  SONNE,
  s,
  toutFermer,
  type Depart,
} from './parcours';

const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille="sons"]';
const CHAMP = `${FEUILLE} input`;
const tuile = (id: string): string => `${FEUILLE} [data-son="${id}"]`;
const tuiles = `[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.dataset.son)`;
const rayon = (r: string): string => `${FEUILLE} [data-rayon="${r}"]`;
const VERSION = `${FEUILLE} aside [role=radiogroup] [role=radio]`;
const ANNULER = q(`header [aria-label=${s(CADRE.barre.annuler)}]`);

afterEach(toutFermer);

async function ouvrir(nom: string, depart: Omit<Depart, 'projet'> = {}): Promise<Grille> {
  return enGrille(await partir(nom, depart));
}
/** Le nom du son, en tête de la grille (du son en grand, pour un kit) : il ouvre la feuille, sur la piste choisie. */
async function changer(g: Grille, bouton = 'section[data-zone="grille"] button.son'): Promise<void> {
  await cliquer(g, bouton);
  await g.attendre('la feuille des sons', `document.activeElement === ${q(CHAMP)}`);
}
async function echapper(g: Grille): Promise<void> {
  await g.touche('Escape');
  await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
}
async function chercher(g: Grille, nom: string): Promise<void> {
  await g.app.page(`(() => {
    const champ = ${q(CHAMP)};
    champ.value = ${s(nom)};
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
}
const cliquer = async (g: Grille, selecteur: string, fois = 1): Promise<void> => {
  await g.attendre(selecteur, `${q(selecteur)} !== null && !${q(selecteur)}.disabled`);
  await g.app.page(`${q(selecteur)}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: ${fois} }))`);
};
const tenueEcoutee = (id: string): string => `${q(tuile(id))}?.textContent.includes(${s(SONS_FEUILLE.ecoute)})`;
/** Choisit cette tuile (double clic) : la feuille se ferme. */
async function choisir(g: Grille, id: string): Promise<void> {
  await cliquer(g, tuile(id), 2);
  await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
}

describe('tous les sons', () => {
  /** Écoute après ce geste : une note part, et la piste s'entend. */
  async function entendre(g: Grille, tranche: number, id: string, geste: () => Promise<unknown>): Promise<void> {
    await g.oublier();
    await geste();
    await g.attendre(
      `${id} s'entend`,
      `window.recus.some((m) => m.type === 'note_jouee' && m.velocite > 0) && window.haut(${tranche}, 1) > ${SONNE}`,
    );
  }

  // Par famille : chacune dans son app, pour que l'échec dise laquelle.
  it.each(FAMILLES.filter((f) => f !== 'kits'))(
    '%s : chacun s’écoute et s’entend, sa version poussée aussi',
    async (famille) => {
      const g = await ouvrir(`sons-${famille}`);
      await importer(g);
      await g.choisir(ARPEGE);
      await changer(g);
      await cliquer(g, rayon(famille));
      const attendus = INDEX.filter((x) => x.famille === famille && x.pousseDe === '');
      await g.attendre('la famille', `${tuiles}.length === ${attendus.length}`);
      const vus: string[] = [];
      for (const id of await g.app.page<string[]>(tuiles)) {
        await entendre(g, ARPEGE, id, async () => {
          await cliquer(g, tuile(id));
          await g.attendre(`${id} écouté`, tenueEcoutee(id));
        });
        vus.push(id);
        const pousse = INDEX.find((x) => x.pousseDe === id);
        if (pousse !== undefined) {
          await entendre(g, ARPEGE, pousse.id, async () => {
            await g.attendre('ses versions', `document.querySelectorAll(${s(VERSION)}).length === 2`);
            await g.app.page(`document.querySelectorAll(${s(VERSION)})[1].click()`);
            await g.attendre(
              `${pousse.id} écouté`,
              `document.querySelectorAll(${s(VERSION)})[1]?.getAttribute('aria-checked') === 'true'`,
            );
          });
          vus.push(pousse.id);
        }
      }
      expect(vus.sort()).toEqual(
        INDEX.filter((x) => x.famille === famille)
          .map((x) => x.id)
          .sort(),
      );
      // Rien ne s'est écrit : il n'y a rien à annuler, et la piste a toujours son son de la DS.
      await echapper(g);
      expect(await g.app.page(`${ANNULER}.disabled`)).toBe(true);
      const { projet } = await g.enregistrer();
      expect(projet.pistes[ARPEGE]?.son.origine).toBe('');
      await g.sansReproche();
    },
  );

  it('les kits : chacun se charge dans la batterie, joue, et s’annule', async () => {
    const g = await ouvrir('sons-kits');
    await importer(g);
    await g.choisir(BATTERIE);
    const avant = await g.enregistrer('avant');
    await g.lire();
    const kits = INDEX.filter((x) => x.famille === 'kits');
    expect(kits).toHaveLength(21);
    // Une fois déplié, le son en grand reste là, sous la feuille qu'il ouvre.
    await tiroirDuKit(g);
    for (const kit of kits) {
      await changer(g, SON_EN_GRAND);
      await cliquer(g, tuile(kit.id));
      await g.attendre(`${kit.nom} écouté`, tenueEcoutee(kit.id));
      await g.oublier();
      await g.sonne(BATTERIE, 10);
      await choisir(g, kit.id);
      await g.oublier();
      await g.sonne(BATTERIE, 10);
      // Les trois fûts de la démo sonnent, avec les frappes qu'elle a.
      for (const f of [0, 1, 2])
        await g.attendre(
          `${kit.nom}, fût ${f}`,
          `window.recus.some((m) => m.type === 'niveaux' && m.futs[${f}] > ${SONNE})`,
        );
      const { projet } = await g.enregistrer(kit.nom);
      expect(projet.pistes[BATTERIE]?.son.origine).toBe(kit.id);
      expect(valeurDe(projet, { tranche: BATTERIE, rang: 0, id: 'piste.cote' })).toBe(1);
      const frappes = (x: typeof projet) => x.pistes[BATTERIE]?.futs.map((f) => f.frappes);
      expect(frappes(projet)).toEqual(frappes(avant.projet));
      await g.annuler();
    }
    expect((await g.enregistrer('après')).projet.pistes).toEqual(avant.projet.pistes);
    // Les flèches du panneau, à l'onglet « Kit », passent d'un kit à l'autre.
    await g.tiroir(null);
    await g.toucher(FUTS_PANNEAU.kitSuivant);
    await g.attendre('un kit chargé', `!${ANNULER}.disabled`);
    await g.sansReproche();
  });
});

describe('chercher et trier', () => {
  it('chaque caractère, et une recherche dedans, ne montre que ses sons', async () => {
    const g = await ouvrir('sono-trier');
    await g.attendre('le départ', `${q('[data-feuille="depart"]')} !== null`);
    await g.touche('Escape', {}, '[data-feuille]');
    await g.attendre('le départ fermé', `${q('[data-feuille]')} === null`);
    await g.choisir(ACCORDS);
    await changer(g);
    await cliquer(g, rayon('tous'));
    await g.attendre('la liste', `${tuiles}.length > 100`);
    const tous = await g.app.page<number>(`${tuiles}.length`);
    /** Un son, ou sa version poussée, a ce caractère. */
    const a = (id: string, c: Caractere): boolean =>
      INDEX.some((x) => (x.id === id || x.pousseDe === id) && x.caracteres.includes(c));
    for (const c of CARACTERES) {
      await cliquer(g, `${FEUILLE} [data-caractere="${c}"]`);
      await g.attendre(`${c} trié`, `${tuiles}.length < ${tous}`);
      const ids = await g.app.page<string[]>(tuiles);
      expect(ids.length, c).toBeGreaterThan(3);
      expect(
        ids.filter((id) => !a(id, c)),
        c,
      ).toEqual([]);
      await cliquer(g, `${FEUILLE} [data-caractere="${c}"]`);
      await g.attendre('tous revenus', `${tuiles}.length === ${tous}`);
    }
    await chercher(g, 'Reese');
    const reese = INDEX.find((x) => x.nom === 'Reese')?.id ?? '';
    await g.attendre('Reese trouvé', `${q(tuile(reese))} !== null`);
    await g.sansReproche();
  });
});

describe('écouter, choisir, garder', () => {
  it('l’écoute dans la boucle s’entend, et rend exactement ce qui jouait', async () => {
    // Un sinus tenu d'un bout à l'autre : le moindre reste de l'écoute se verrait dans son niveau.
    const p = await partir('sono-boucle', {
      projet: projetNu(
        regle(MELODIE, 'osc1.onde', 3),
        regle(MELODIE, 'filtre1.actif', 0),
        regle(MELODIE, 'pas.actif', 1, 0),
        regle(MELODIE, 'pas.duree', 16, 0),
      ),
    });
    const g = enGrille(p);
    await g.choisir(MELODIE);
    await g.lire();
    await g.releves(20);
    await g.oublier();
    const avant = await g.crete(MELODIE, 4, 12);
    for (const nom of ['Reese', 'Brume', 'Chœur']) {
      const id = INDEX.find((x) => x.nom === nom)?.id ?? '';
      await changer(g);
      await cliquer(g, rayon('tous'));
      await chercher(g, nom);
      await cliquer(g, tuile(id));
      await g.attendre(`${nom} écouté`, tenueEcoutee(id));
      await g.oublier();
      await g.attendre(
        'un autre son',
        `Math.abs(window.haut(${MELODIE}, 20) - ${avant}) > 1 && window.haut(${MELODIE}, 20) > ${SONNE}`,
      );
      await echapper(g);
      await g.oublier();
      await g.attendre(
        'le sinus revenu',
        `((l) => l.length === 30 && l.every((c) => Math.abs(c - ${avant}) < 0.05))(window.derniers(${MELODIE}, 30) ?? [])`,
      );
    }
    await g.sansReproche();
  });

  it('choisi sur une piste de la DS, réglé, gardé : une autre app le retrouve et le pose ailleurs', async () => {
    const g = await ouvrir('sono-charger');
    await importer(g);
    await g.choisir(BASSE);
    await g.lire();
    await g.sonne(BASSE, 20);
    const reeseId = INDEX.find((x) => x.nom === 'Reese')?.id ?? '';
    await changer(g);
    await cliquer(g, rayon('tous'));
    await chercher(g, 'Reese');
    await choisir(g, reeseId);
    await g.attendre('le fader dit', `document.body.innerText.includes(${s(T.annonces.fader('Bass'))})`);
    await g.oublier();
    await g.sonne(BASSE, 20);
    // Réglé, puis gardé (à Sculpter) : c'est un son à soi.
    await g.lieu('sculpter');
    const coupure = await g.regler('filtre1.coupure', 'PageDown', 'ArrowUp');
    await g.toucher(CADRE.onglets.garder);
    await g.attendre('gardé', `/ is in My sounds/.test(document.body.innerText)`);
    const garde = /“(.+)” is in My sounds/.exec(await g.app.page<string>('document.body.innerText'))?.[1] ?? '';
    // Un nom à lui : celui du son d'usine est déjà pris.
    expect(garde).toMatch(/^Reese .+/);
    const { chemin, projet } = await g.enregistrer('Reese réglé');
    expect(projet.pistes[BASSE]?.son.origine).not.toBe('');
    expect(valeurDe(projet, { tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBeCloseTo(coupure, 3);
    await g.sansReproche();
    void g.app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await g.app.fin).toBe(0);

    const h = await ouvrir('sono-rouvrir', { env: { ATELIER_DONNEES: join(g.app.dossier, 'donnees') } });
    await h.ouvrir(chemin);
    // Le projet se rouvre où on l'a laissé (Sculpter) : on revient à Composer pour la zone du son.
    await h.lieu('composer');
    await h.choisir(ACCORDS);
    await changer(h);
    await cliquer(h, rayon('miens'));
    await h.attendre('mon son', `${q(`${FEUILLE} [data-son^="miens/"]`)} !== null`);
    const mien = await h.app.page<string>(`${q(`${FEUILLE} [data-son^="miens/"]`)}.dataset.son`);
    expect(await h.app.page(`${q(tuile(mien))}.getAttribute('aria-label')`)).toBe(garde);
    await choisir(h, mien);
    await h.lire();
    await h.sonne(ACCORDS, 20);
    await h.sonne(BASSE, 20);
    const apres = (await h.enregistrer('deux fois')).projet;
    // Le même son sur les deux pistes, réglage pour réglage.
    const son = (t: number) => ({ ...apres.pistes[t]?.son, origine: '', nom: '' });
    expect(son(ACCORDS)).toEqual(son(BASSE));
    expect(valeurDe(apres, { tranche: ACCORDS, rang: 0, id: 'filtre1.coupure' })).toBeCloseTo(coupure, 3);
    expect(reglage('filtre1.coupure').max).toBeGreaterThan(coupure);
    await h.sansReproche();
  });
});
