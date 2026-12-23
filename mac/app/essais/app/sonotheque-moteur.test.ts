// La Sonothèque avec le vrai moteur et tous les vrais sons (S42) : chacun s'écoute et s'entend, l'écoute dans la
// boucle rend exactement ce qui jouait, un son chargé sur une piste de la DS se garde et se retrouve dans une autre
// app, un kit se charge dans la batterie. Varier et Croiser n'y sont pas : S26 les branche.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import { CARACTERES, FAMILLES, lireIndex, valeurDe, type Caractere } from '../../src/modele';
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
  type Parcours,
} from './parcours';

const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
const grille = `document.querySelector('[role=grid]')`;
const ligne = (nom: string): string => `document.querySelector('[role=row][aria-label=${s(nom)}]')`;
const bandeau = `(document.querySelector('.bandeau span')?.innerText ?? '')`;

afterEach(toutFermer);

async function chercher(p: Parcours, nom: string): Promise<void> {
  await p.attendre('la recherche', `document.querySelector('input[aria-label=${s(T.liste.chercher)}]') !== null`);
  await p.app.page(`(() => {
    const champ = document.querySelector('input[aria-label=${s(T.liste.chercher)}]');
    champ.value = ${s(nom)};
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await p.attendre(nom, nom === '' ? 'true' : `${ligne(nom)} !== null`);
}
const cliquer = (p: Parcours, nom: string, fois = 1): Promise<unknown> =>
  p.app.page(`${ligne(nom)}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: ${fois} }))`);

describe('tous les sons', () => {
  /** Écoute la ligne tenue après ce geste : le bandeau porte son nom, une note part, et la piste s'entend. */
  async function entendre(p: Parcours, tranche: number, id: string, geste: string): Promise<void> {
    await p.oublier();
    await p.app.page(geste);
    const son = INDEX.find((x) => x.id === id);
    await p.attendre(`${id} écouté`, `${bandeau} === ${s(T.ecoute.bandeau(son?.nom ?? ''))}`);
    await p.attendre(
      `${id} s'entend`,
      `window.recus.some((m) => m.type === 'note_jouee' && m.velocite > 0) && window.haut(${tranche}, 1) > ${SONNE}`,
    );
  }

  // Par famille : chacune dans son app, pour que l'échec dise laquelle.
  it.each(FAMILLES.filter((f) => f !== 'kits'))(
    '%s : chacun s’écoute et s’entend, sa version poussée aussi',
    async (famille) => {
      const p = await partir(`sons-${famille}`);
      await importer(p);
      await p.piste(ARPEGE);
      await p.onglet('sonotheque');
      await p.app.page(`[...document.querySelectorAll('.filtres button')]
      .find((b) => b.innerText.startsWith(${s(T.familles.noms[famille])})).click()`);
      const attendus = INDEX.filter((x) => x.famille === famille && x.pousseDe === '');
      await p.attendre(
        'la famille',
        `parseFloat(document.querySelector('[role=rowgroup]').style.height) === ${attendus.length * 34}`,
      );
      const vus: string[] = [];
      let geste = `window.touche(document.querySelector('[role=row][data-son]'), 'Home')`;
      for (let i = 0; i < attendus.length; i++) {
        const rang = `document.querySelector('[role=row][aria-rowindex="${i + 2}"]')`;
        await p.attendre(`la ligne ${i}`, `${rang} !== null || (${grille}.scrollTop = ${i * 34}, false)`);
        const id = await p.app.page<string>(`${rang}.dataset.son`);
        await entendre(p, ARPEGE, id, geste);
        vus.push(id);
        const pousse = INDEX.find((x) => x.pousseDe === id);
        if (pousse !== undefined) {
          await entendre(p, ARPEGE, pousse.id, `${rang}.querySelector('.badge').click()`);
          vus.push(pousse.id);
        }
        geste = `window.touche(${rang}, 'ArrowDown')`;
      }
      expect(vus.sort()).toEqual(
        INDEX.filter((x) => x.famille === famille)
          .map((x) => x.id)
          .sort(),
      );
      // Rien ne s'est écrit : il n'y a rien à annuler, et la piste est toujours à la DS.
      await p.touche('Escape', {}, '[role=row][tabindex="0"]');
      await p.attendre('l’écoute finie', `${bandeau} === ''`);
      expect(await p.app.page(`window.bouton(${s(CADRE.barre.annuler)}) === undefined`)).toBe(true);
      const { projet } = await p.enregistrer();
      expect(valeurDe(projet, { tranche: ARPEGE, rang: 0, id: 'piste.cote' })).toBe(0);
      await p.sansReproche();
    },
  );

  it('les kits : chacun se charge dans la batterie, joue, et s’annule', async () => {
    const p = await partir('sons-kits');
    await importer(p);
    await p.piste(BATTERIE);
    await p.onglet('sonotheque');
    const avant = await p.enregistrer('avant');
    await p.lire();
    const kits = INDEX.filter((x) => x.famille === 'kits');
    expect(kits).toHaveLength(8);
    for (const kit of kits) {
      await p.attendre(kit.nom, `${ligne(kit.nom)} !== null`);
      await cliquer(p, kit.nom);
      await p.attendre(`${kit.nom} écouté`, `${bandeau} === ${s(T.ecoute.bandeau(kit.nom))}`);
      await p.oublier();
      await p.sonne(BATTERIE, 10);
      await cliquer(p, kit.nom, 2);
      await p.attendre(
        `${kit.nom} chargé`,
        `${bandeau} === '' && window.bouton(${s(CADRE.onglets.cotes[1])}).getAttribute('aria-checked') === 'true'`,
      );
      await p.oublier();
      await p.sonne(BATTERIE, 10);
      // Les trois fûts de la démo sonnent, avec les frappes qu'elle a.
      for (const f of [0, 1, 2])
        await p.attendre(
          `${kit.nom}, fût ${f}`,
          `window.recus.some((m) => m.type === 'niveaux' && m.futs[${f}] > ${SONNE})`,
        );
      const { projet } = await p.enregistrer(kit.nom);
      expect(projet.pistes[BATTERIE]?.son.origine).toBe(kit.id);
      const frappes = (x: typeof projet) => x.pistes[BATTERIE]?.futs.map((f) => f.frappes);
      expect(frappes(projet)).toEqual(frappes(avant.projet));
      await p.annuler();
    }
    expect((await p.enregistrer('après')).projet.pistes).toEqual(avant.projet.pistes);
    // Les flèches de l'en-tête passent d'un kit à l'autre.
    await p.toucher(CADRE.onglets.suivant);
    await p.attendre('un kit écouté', `${bandeau} !== '' || window.bouton(${s(CADRE.barre.annuler)}) !== undefined`);
    await p.sansReproche();
  });
});

describe('chercher et trier', () => {
  it('chaque caractère, et une recherche dedans, ne montre que ses sons', async () => {
    const p = await partir('sono-trier');
    await p.onglet('sonotheque');
    const montres = `[...document.querySelectorAll('[role=row][data-son]')].map((l) => l.dataset.son)`;
    const nombre = `parseFloat(document.querySelector('[role=rowgroup]').style.height) / 34`;
    await p.attendre('la liste', `${nombre} > 100`);
    const tous = await p.app.page<number>(nombre);
    /** Un son, ou sa version poussée, a ce caractère. */
    const a = (id: string, c: Caractere): boolean =>
      INDEX.some((x) => (x.id === id || x.pousseDe === id) && x.caracteres.includes(c));
    for (const c of CARACTERES) {
      await p.toucher(T.caractere.noms[c]);
      await p.attendre(`${c} trié`, `${nombre} < ${tous}`);
      const ids = await p.app.page<string[]>(montres);
      expect(ids.length, c).toBeGreaterThan(3);
      expect(
        ids.filter((id) => !a(id, c)),
        c,
      ).toEqual([]);
      await p.toucher(T.caractere.noms[c]);
      await p.attendre('tous revenus', `${nombre} === ${tous}`);
    }
    await chercher(p, 'Reese');
    expect(await p.app.page<string[]>(montres)).toContain(INDEX.find((x) => x.nom === 'Reese')?.id);
    await p.sansReproche();
  });
});

describe('écouter, charger, garder', () => {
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
    await p.piste(MELODIE);
    await p.onglet('sonotheque');
    await p.lire();
    await p.releves(20);
    await p.oublier();
    const avant = await p.crete(MELODIE, 4, 12);
    for (const nom of ['Reese', 'Brume', 'Chœur']) {
      await chercher(p, nom);
      await cliquer(p, nom);
      await p.attendre(`${nom} écouté`, `${bandeau} === ${s(T.ecoute.bandeau(nom))}`);
      await p.oublier();
      await p.attendre(
        'un autre son',
        `Math.abs(window.haut(${MELODIE}, 20) - ${avant}) > 1 && window.haut(${MELODIE}, 20) > ${SONNE}`,
      );
      await p.touche('Escape', {}, '[role=row][tabindex="0"]');
      await p.attendre('l’écoute finie', `${bandeau} === ''`);
      await p.attendre(
        'le sinus revenu',
        `((l) => l.length === 30 && l.every((c) => Math.abs(c - ${avant}) < 0.05))(window.derniers(${MELODIE}, 30) ?? [])`,
      );
    }
    await p.sansReproche();
  });

  it('chargé sur une piste de la DS, réglé, gardé : une autre app le retrouve et le pose ailleurs', async () => {
    const p = await partir('sono-charger');
    await importer(p);
    await p.piste(BASSE);
    await p.onglet('sonotheque');
    await p.lire();
    await p.sonne(BASSE, 20);
    await chercher(p, 'Reese');
    await cliquer(p, 'Reese', 2);
    await p.attendre('chargé', `document.body.innerText.includes(${s(T.annonces.fader('Basse'))})`);
    await p.oublier();
    await p.sonne(BASSE, 20);
    // Réglé, puis gardé : c'est un son à soi.
    await p.onglet('son');
    const coupure = await p.regler('filtre1.coupure', 'PageDown', 'ArrowUp');
    await p.toucher(CADRE.onglets.garder);
    await p.attendre('gardé', `/est dans Mes sons/.test(document.body.innerText)`);
    const garde = /« (.+) » est dans Mes sons/.exec(await p.app.page<string>('document.body.innerText'))?.[1] ?? '';
    expect(garde).not.toBe('');
    const { chemin, projet } = await p.enregistrer('Reese réglé');
    expect(projet.pistes[BASSE]?.son.origine).not.toBe('');
    expect(valeurDe(projet, { tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBeCloseTo(coupure, 3);
    await p.sansReproche();
    void p.app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await p.app.fin).toBe(0);

    const q = await partir('sono-rouvrir', { env: { ATELIER_DONNEES: join(p.app.dossier, 'donnees') } });
    await q.ouvrir(chemin);
    await q.piste(ACCORDS);
    await q.onglet('sonotheque');
    // Celui d'usine porte le même nom : le nôtre est la ligne qu'on peut effacer.
    await chercher(q, garde);
    const mien = `[...document.querySelectorAll('[role=row][data-son]')].find((l) => l.querySelector('.effacer') !== null)`;
    await q.attendre('le son gardé', `${mien} !== undefined`);
    await q.app.page(`${mien}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))`);
    await q.attendre('chargé', `window.bouton(${s(CADRE.barre.annuler)}) !== undefined`);
    await q.lire();
    await q.sonne(ACCORDS, 20);
    await q.sonne(BASSE, 20);
    const apres = (await q.enregistrer('deux fois')).projet;
    // Le même son sur les deux pistes, réglage pour réglage.
    const son = (t: number) => ({ ...apres.pistes[t]?.son, origine: '', nom: '' });
    expect(son(ACCORDS)).toEqual(son(BASSE));
    expect(valeurDe(apres, { tranche: ACCORDS, rang: 0, id: 'filtre1.coupure' })).toBeCloseTo(coupure, 3);
    expect(reglage('filtre1.coupure').max).toBeGreaterThan(coupure);
    await q.sansReproche();
  });
});
