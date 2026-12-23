// La feuille des sons (S67) : au clavier et à la souris devant un faux moteur, puis, avec le vrai, qu'écouter
// n'écrit rien et s'entend, qu'annuler rend le son d'avant et que choisir ne fait qu'une annulation. Sa zone contre
// la planche : grille-vues.test.ts (la vue « Sons »).
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SONS_FEUILLE as T } from '../../src/interface/textes/sons-feuille';
import { ouvrirLaGrille } from './grille';
import { BATTERIE, MELODIE, s, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille="sons"]';
const CHAMP = `${FEUILLE} input`;
const dock = (piste: string): string => `[aria-label=${s(FENETRE.dock.nom(piste))}]`;
const tuile = (id: string): string => `${FEUILLE} [data-son="${id}"]`;
const rayon = (r: string): string => `${FEUILLE} [data-rayon="${r}"]`;
const variation = (n: number): string => `${FEUILLE} [data-variation="${n}"]`;
/** Le bouton du dock dont le texte est celui-ci. */
const dansLeDock = (piste: string, nom: string): string =>
  `[...${q(dock(piste))}.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.innerText.trim()) === ${s(nom)})`;
/** Annuler et Choisir, au bas de la fiche (la barre a son propre « Annuler »). */
const auBas = (nom: string): string =>
  `[...document.querySelectorAll('${FEUILLE} aside button')].find((b) => b.innerText.trim() === ${s(nom)})`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-sons-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  const lire = <X>(code: string): Promise<X> => g.executer<X>(code);
  const quand = (expression: string): Promise<unknown> =>
    lire(`new Promise((ok, non) => {
      let k = 0;
      const voir = () => {
        let v; try { v = (${expression}); } catch { v = false; }
        if (v) ok(true); else if (++k > 500) non(new Error(${s(expression)})); else setTimeout(voir, 10);
      };
      voir();
    })`);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}?.innerText.trim() ?? ''`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const ouverte = (): Promise<boolean> => lire(`${q(FEUILLE)} !== null`);
  /** La tuile tenue, et celle qui dit « écoute ». */
  const tenue = (): Promise<string | null> =>
    lire(`${q(`${FEUILLE} [data-son][aria-pressed="true"]`)}?.dataset.son ?? null`);
  const entendue = (): Promise<string | null> =>
    lire(
      `[...document.querySelectorAll('${FEUILLE} [data-son]')].find((b) => b.textContent.includes(${s(T.ecoute)}))?.dataset.son ?? null`,
    );
  const tuiles = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.dataset.son)`);
  const focusSurLaRecherche = (): Promise<boolean> => lire(`document.activeElement === ${q(CHAMP)}`);
  const nomDuDock = (piste: string): Promise<string> => texte(`${dock(piste)} .nom`);
  const annulable = (): Promise<boolean> => lire(`!${q(`header [aria-label=${s(CADRE.barre.annuler)}]`)}.disabled`);
  /** La tuile est tenue, et son fichier lu : elle dit « écoute ». */
  const attendreLaTuile = async (id: string): Promise<void> => {
    await quand(
      `${q(tuile(id))}?.getAttribute('aria-pressed') === 'true' && ${q(tuile(id))}.textContent.includes(${s(T.ecoute)})`,
    );
  };

  /** La fenêtre sur la Mélodie du morceau, puis « Changer » : la feuille est là, la recherche a le focus. */
  async function ouvrir(vue = 'grille-SocleMelodie', piste = 'Mélodie', largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
    await lire(`${dansLeDock(piste, FENETRE.dock.changer)}.click()`);
    await quand(`document.activeElement === ${q(CHAMP)}`);
  }

  it('elle s’ouvre sur la famille du son de la piste : tous les comptes, les kits fermés, la recherche', async () => {
    await ouvrir();
    expect(await texte(`${FEUILLE} h2`)).toBe(T.titre(MELODIE));
    expect(await texte(`${FEUILLE} header`)).toContain(T.aLaPlace('Lead chant'));
    expect(await attribut(rayon('solos'), 'aria-pressed')).toBe('true');
    expect(await texte(`${rayon('tous')} .compte`)).toBe('265');
    expect(await texte(`${rayon('solos')} .compte`)).toBe('42');
    expect(await texte(`${rayon('nappes')} .compte`)).toBe('42');
    expect(await lire(`${q(rayon('kits'))}.disabled`)).toBe(true);
    expect(await lire(`${q(rayon('nappes'))}.disabled`)).toBe(false);
    // Rien d'écouté : aucune tuile tenue ; la fiche montre le son de la piste.
    expect(await tenue()).toBeNull();
    expect(await texte(`${FEUILLE} aside .nom`)).toBe('Lead chant');
    await g.photographier(join(DOSSIER, 'ouverture.png'));
  });

  it('les 265 sons s’y trouvent : les instruments ici, leur version poussée dans leur fiche, les kits à la batterie', async () => {
    await ouvrir();
    await cliquer(rayon('tous'));
    const instruments = await tuiles();
    const doubles = await lire<number>(
      `(async () => { let n = 0;
        for (const b of document.querySelectorAll('${FEUILLE} [data-son]')) {
          b.click();
          // La fiche suit dès que le fichier est lu.
          while (${q(`${FEUILLE} aside .nom`)}.textContent !== b.getAttribute('aria-label'))
            await new Promise((ok) => setTimeout(ok, 5));
          if (${q(`${FEUILLE} aside [role=radiogroup]`)} !== null) n++;
        }
        return n; })()`,
    );
    await ouvrir('grille-Socle', 'Batterie');
    const kits = await tuiles();
    expect(instruments.length + doubles + kits.length).toBe(265);
  });

  it('les flèches écoutent, la recherche garde le focus, un clic aussi', async () => {
    await ouvrir();
    const liste = await tuiles();
    // Du son de la piste, à droite puis une rangée plus bas.
    const depart = liste.indexOf('solos/lead_chant');
    expect(depart).toBeGreaterThanOrEqual(0);
    await g.touche('ArrowRight');
    await attendreLaTuile(liste[depart + 1] ?? '');
    await g.touche('ArrowDown');
    await attendreLaTuile(liste[depart + 5] ?? '');
    await g.touche('ArrowUp');
    await attendreLaTuile(liste[depart + 1] ?? '');
    await g.touche('ArrowLeft');
    await attendreLaTuile('solos/lead_chant');
    expect(await focusSurLaRecherche()).toBe(true);
    // Une flèche tenue : on arrive au bout sans en sortir.
    for (let k = 0; k < 20; k++) await g.touche('ArrowDown');
    await attendreLaTuile(liste.at(-1) ?? '');
    expect(await ouverte()).toBe(true);
    // Un clic sur une tuile : écoutée, et la recherche garde le focus.
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    expect(await entendue()).toBe('solos/banjo');
    expect(await focusSurLaRecherche()).toBe(true);
    expect(await nomDuDock('Mélodie')).toBe('Banjo');
    await g.photographier(join(DOSSIER, 'ecoute.png'));
  });

  it('Entrée choisit : le dock a le son, une seule annulation le rend', async () => {
    await ouvrir();
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await g.touche('Enter');
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuDock('Mélodie')).toBe('Banjo');
    await cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
    expect(await nomDuDock('Mélodie')).toBe('Lead chant');
    // Il ne restait que le dernier geste des planches.
    await cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
    expect(await annulable()).toBe(false);
  });

  it.each([
    ['Échap', async () => void (await g.touche('Escape'))],
    ['la croix', () => cliquer(`${FEUILLE} header [aria-label="${T.fermer}"]`)],
    ['« Annuler »', async () => void (await lire(`${auBas(T.annuler)}.click()`))],
    ['un clic sur le voile', () => g.cliquer(40, 500)],
  ])('%s rend le son d’avant, et n’écrit rien', async (_, fermer) => {
    await ouvrir();
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await fermer();
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuDock('Mélodie')).toBe('Lead chant');
    expect(await lire(`${q(dock('Mélodie'))}.textContent.includes(${s(T.ecoute)})`)).toBe(false);
    await cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
    expect(await annulable()).toBe(false);
  });

  it('la recherche, les caractères et les familles filtrent ; les flèches d’une recherche restent au texte', async () => {
    await ouvrir();
    await cliquer(rayon('tous'));
    await g.ecrire('flute');
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length < 20`);
    expect(await tuiles()).toContain('solos/flute');
    // La flèche gauche reste au texte ; la droite, au bout, écoute.
    await g.touche('ArrowLeft');
    expect(await lire(`${q(CHAMP)}.selectionStart`)).toBe(4);
    expect(await tenue()).toBeNull();
    await g.touche('ArrowRight');
    expect(await lire(`${q(CHAMP)}.selectionStart`)).toBe(5);
    await g.touche('ArrowRight');
    await quand(`${q(`${FEUILLE} [data-son][aria-pressed="true"]`)} !== null`);
    await g.touche('Delete');
    await lire(`${q(CHAMP)}.value = ''; ${q(CHAMP)}.dispatchEvent(new Event('input', { bubbles: true }))`);

    await cliquer(rayon('solos'));
    await cliquer(`${FEUILLE} [data-caractere="doux"]`);
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length === 9`);
    expect(await attribut(`${FEUILLE} [data-caractere="doux"]`, 'aria-pressed')).toBe('true');
    await cliquer(`${FEUILLE} [data-caractere="souffle"]`);
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length === 3`);
    // Le compte des familles ne suit pas les filtres.
    expect(await texte(`${rayon('solos')} .compte`)).toBe('42');
    await cliquer(rayon('miens'));
    await quand(`${q(`${FEUILLE} p`)} !== null`);
    expect(await texte(`${FEUILLE} p`)).toBe(T.rienAMoi);
  });

  it('à la batterie, des kits et rien d’autre : on les écoute, on en choisit un', async () => {
    await ouvrir('grille-Socle', 'Batterie');
    expect(await texte(`${FEUILLE} h2`)).toBe(T.titre(BATTERIE));
    expect(await attribut(rayon('kits'), 'aria-pressed')).toBe('true');
    expect(await lire(`${q(rayon('nappes'))}.disabled`)).toBe(true);
    const liste = await tuiles();
    expect(liste.length).toBe(8);
    expect(liste.every((id) => id.startsWith('kits/'))).toBe(true);
    await cliquer(rayon('tous'));
    expect(await tuiles()).toEqual(liste);
    const autre = liste.find((id) => id !== 'kits/neon') ?? '';
    await cliquer(tuile(autre));
    await attendreLaTuile(autre);
    await g.touche('Enter');
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuDock('Batterie')).not.toBe('Néon');
  });

  it('la version poussée se choisit dans la fiche, et c’est elle qu’on charge', async () => {
    await ouvrir();
    await cliquer(tuile('solos/flute'));
    await attendreLaTuile('solos/flute');
    const boutons = `${FEUILLE} aside [role=radiogroup] [role=radio]`;
    await quand(`${q(`${FEUILLE} aside .nom`)}.textContent === 'Flûte'`);
    expect(await lire(`document.querySelectorAll('${boutons}')[0].getAttribute('aria-checked')`)).toBe('true');
    await lire(`document.querySelectorAll('${boutons}')[1].click()`);
    await quand(`${q(tuile('solos/flute'))}.textContent.includes(${s(T.ecoute)})`);
    expect(await lire(`document.querySelectorAll('${boutons}')[1].getAttribute('aria-checked')`)).toBe('true');
    expect(await focusSurLaRecherche()).toBe(true);
    // Une autre tuile, puis la Flûte : elle revient poussée.
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await quand(`${q(tuile('solos/flute'))}.textContent.includes(${s(T.pousse)})`);
  });

  it('le dé : les flèches parcourent les variations, Entrée charge celle qu’on tient, « Encore » en sème d’autres', async () => {
    expect(await g.ouvrir('grille-SocleMelodie', 1440, 900)).toBe(false);
    await g.executer(POSEE);
    await lire(`${dansLeDock('Mélodie', FENETRE.dock.varier)}.click()`);
    await quand(`document.activeElement === ${q(CHAMP)}`);
    await quand(`${q(variation(1))}?.disabled === false`);
    await g.touche('ArrowRight');
    await quand(`${q(variation(1))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('ArrowDown');
    await quand(`${q(variation(5))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('ArrowLeft');
    await quand(`${q(variation(4))}.getAttribute('aria-pressed') === 'true'`);
    expect(await nomDuDock('Mélodie')).toBe('Lead chant, variation 4');
    await g.photographier(join(DOSSIER, 'varier.png'));
    // « Encore » : huit autres, et celle qu'on entendait n'est plus sur un pad.
    const avant = await lire<string>(`${q(variation(4))}.innerHTML`);
    await lire(
      `[...document.querySelectorAll('${FEUILLE} aside button')].find((b) => b.innerText.trim() === ${s(T.encore)}).click()`,
    );
    await quand(`${q(variation(4))}.disabled === false && ${q(variation(4))}.innerHTML !== ${s(avant)}`);
    expect(await lire(`document.querySelectorAll('${FEUILLE} [data-variation][aria-pressed="true"]').length`)).toBe(0);
    await g.touche('ArrowRight');
    await quand(`${q(variation(1))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('Enter');
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuDock('Mélodie')).toBe('Lead chant, variation 1');
    await cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
    expect(await nomDuDock('Mélodie')).toBe('Lead chant');
  });

  it('un clic sur une tuile ramène les flèches aux sons ; taper aussi', async () => {
    await ouvrir();
    await quand(`${q(variation(1))}?.disabled === false`);
    await cliquer(variation(2));
    await quand(`${q(variation(2))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('ArrowRight');
    await quand(`${q(variation(3))}.getAttribute('aria-pressed') === 'true'`);
    const liste = await tuiles();
    await cliquer(tuile(liste[0] ?? ''));
    await attendreLaTuile(liste[0] ?? '');
    await g.touche('ArrowRight');
    await attendreLaTuile(liste[1] ?? '');
  });

  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : la feuille tient dans la fenêtre, ses deux boutons aussi', async (l, h) => {
    await ouvrir('grille-SocleMelodie', 'Mélodie', l, h);
    await cliquer(tuile('solos/flute'));
    await attendreLaTuile('solos/flute');
    const rect = await lire<{ x: number; y: number; d: number; b: number }>(`(() => {
      const r = ${q(`${FEUILLE} .feuille`)}.getBoundingClientRect();
      return { x: r.left, y: r.top, d: r.right, b: r.bottom };
    })()`);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(52);
    expect(rect.d).toBeLessThanOrEqual(l);
    expect(rect.b).toBeLessThanOrEqual(h);
    for (const nom of [T.annuler, T.choisir]) {
      expect(
        await lire(`(() => { const e = ${auBas(nom)}; const r = e.getBoundingClientRect();
          return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
        nom,
      ).toBe(true);
    }
    await g.photographier(join(DOSSIER, `feuille-${l}-${h}.png`), l, h);
  });
});

describe('avec le vrai moteur, le morceau des maquettes', () => {
  afterEach(toutFermer);

  it('écouter s’entend et n’écrit rien ; annuler rend le son ; choisir fait une seule annulation', async () => {
    const g = await ouvrirLaGrille('grille-sons-moteur');
    const feuille = async (): Promise<void> => {
      await g.app.page(`${dansLeDock('Mélodie', FENETRE.dock.changer)}.click()`);
      await g.attendre('la feuille', `document.activeElement === ${q(CHAMP)}`);
    };
    const tenir = async (id: string): Promise<void> => {
      // Un son d'une autre famille : on l'ouvre.
      await g.app.page(`${q(rayon('percussions'))}.click()`);
      await g.attendre(id, `${q(tuile(id))} !== null`);
      await g.app.page(`${q(tuile(id))}.click()`);
      await g.attendre(`${id} écouté`, `${q(tuile(id))}.textContent.includes(${s(T.ecoute)})`);
    };
    /**
     * La crête médiane de la Mélodie sur un tour entier de la boucle (7,7 s à 124 : 240 relevés le couvrent). Une
     * moyenne se laisserait mener par les coups d'un son percussif ; la médiane dit ce qui sonne le plus souvent : un
     * chant tenu y reste haut, un claquement de 24 ms y tombe au silence.
     */
    const niveau = async (): Promise<number> => {
      await g.oublier();
      await g.releves(240);
      const cretes = await g.app.page<number[]>(`window.releves.map((r) => r.c[${MELODIE}]).sort((a, b) => a - b)`);
      return cretes[Math.floor(cretes.length / 2)] ?? -200;
    };
    await g.choisir(MELODIE);
    const avant = await g.enregistrer('avant');

    // À l'arrêt, écouter donne une note ; aucune touche ne part sans écoute.
    await feuille();
    await g.oublier();
    await tenir('percussions/clave');
    await g.sonne(MELODIE, 2);
    await g.touche('Escape');
    await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);

    // La boucle joue : on entend le son qu'on écoute, sans rien écrire.
    await g.lire();
    await g.sonne(MELODIE);
    const lead = await niveau();
    await feuille();
    await tenir('percussions/clave');
    const clave = await niveau();
    const pendant = await g.enregistrer('pendant');
    expect(pendant.texte, 'écouter n’écrit rien').toBe(avant.texte);
    await g.app.page(`${auBas(T.annuler)}.click()`);
    await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
    const rendu = await niveau();
    expect(lead - clave, `Lead chant ${lead.toFixed(1)} dB, Clave ${clave.toFixed(1)} dB`).toBeGreaterThan(10);
    expect(Math.abs(rendu - lead), `rendu à ${rendu.toFixed(1)} dB, contre ${lead.toFixed(1)}`).toBeLessThan(2);
    expect((await g.enregistrer('rendu')).texte).toBe(avant.texte);
    console.log(
      `Mélodie, crête médiane sur un tour : ${lead.toFixed(2)} dB ; Clave écouté : ${clave.toFixed(2)} dB ; rendu : ${rendu.toFixed(2)} dB`,
    );

    // Choisir : un seul geste, qu'une seule annulation défait.
    await feuille();
    await tenir('percussions/clave');
    await g.app.page(`${auBas(T.choisir)}.click()`);
    await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
    const choisi = await g.enregistrer('choisi');
    expect(choisi.projet.pistes[MELODIE]?.son.origine).toBe('percussions/clave');
    await g.annuler();
    expect((await g.enregistrer('annule')).texte, 'une seule annulation').toBe(avant.texte);
    await g.arreter();
    await g.sansReproche();
  });

  it('« Mes sons » y sont : on en écoute un, on le choisit', async () => {
    const g = await ouvrirLaGrille('grille-sons-miens');
    const mien = {
      ...(JSON.parse(readFileSync(join(import.meta.dirname, '../../../sons/solos/siffleur.json'), 'utf8')) as Record<
        string,
        unknown
      >),
      nom: 'Mon sifflet',
    };
    await g.app.page(
      `localStorage.setItem('mes-sons', ${s(JSON.stringify([{ id: 'miens/mon_sifflet', fichier: JSON.stringify(mien) }]))})`,
    );
    await g.choisir(MELODIE);
    await g.app.page(`${dansLeDock('Mélodie', FENETRE.dock.changer)}.click()`);
    await g.attendre('la feuille', `${q(FEUILLE)} !== null`);
    await g.attendre('le compte de Mes sons', `${q(`${rayon('miens')} .compte`)}.innerText === '1'`);
    expect(await g.app.page(`${q(`${rayon('tous')} .compte`)}.innerText`)).toBe('266');
    await g.app.page(`${q(rayon('miens'))}.click()`);
    await g.attendre('mon son', `${q(tuile('miens/mon_sifflet'))} !== null`);
    await g.app.page(`${q(tuile('miens/mon_sifflet'))}.click()`);
    await g.attendre('écouté', `${q(tuile('miens/mon_sifflet'))}.textContent.includes(${s(T.ecoute)})`);
    await g.app.page(`${auBas(T.choisir)}.click()`);
    await g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
    expect((await g.enregistrer('mien')).projet.pistes[MELODIE]?.son.origine).toBe('miens/mon_sifflet');
    await g.sansReproche();
  });
});
