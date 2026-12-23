// Le vrai cadre et le vrai écran Importer contre Main.png et Importer.png, zone par zone, dans l'état que
// montrent les maquettes (galerie/EnVrai.svelte : un faux moteur, une fausse carte, la vraie démo). Et les
// fenêtres petites : rien n'y sort de l'écran.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, VUES_DU_CADRE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { IMPORTER } from '../../src/interface/textes/importer';
import { comparerAMaquette } from '../captures/comparer';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `cadre-${process.pid}`);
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

async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
  expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
}

describe('l’écart avec les maquettes', () => {
  // Ce qui diffère, et pourquoi. Tout le reste est à moins de 0,05 %.
  const PERMIS: Readonly<Record<string, number>> = {
    // La capture ne s'allume en rouge que s'il y a quelque chose à capturer.
    'la barre : ce qui joue': 0.0012,
    // Un projet de la DS n'a pas de réverbe : « Vide », où la maquette écrit « Salle ».
    'les retours et le mixage': 0.0046,
    // La Flûte d'un projet de la DS ne vient pas de la sonothèque : rien ne la dit « modifié ».
    'le son de la piste': 0.0075,
    // La maquette écrit le modèle (« Rond ») plus pâle que le fût ; ici les deux sont du même corps.
    'Batterie : le son de la piste': 0.0089,
    // La modulation est à zéro ; la maquette la montre à 18 %.
    'le dock : molettes': 0.042,
    // La Sonothèque (ecrans/sonotheque/LISEZMOI.md dit chaque écart). La recherche : le haut de la
    // barre de défilement. La liste : cette barre (0,65 %), les formes, qui sont les mesures du vrai moteur, et une
    // ligne de plus en bas, puisqu'il y a plus de seize nappes. La carte : les points sont placés d'après les mesures des vrais sons.
    // Varier : l'onde de chaque vraie variation, là où la maquette en illustre huit, et aucune n'est écoutée dans la
    // scène. Croiser : la maquette montre la trace d'un glissé, la scène pose le point sans le glisser.
    'Sonothèque : la recherche': 0.0043,
    'Sonothèque : la liste': 0.0215,
    'Sonothèque : la carte': 0.052,
    'Sonothèque : les cellules de la carte': 0.0015,
    'Sonothèque : Varier': 0.119,
    'Sonothèque : Croiser': 0.0028,
    // « Reese », où la maquette écrit « d'après Reese ».
    'ce qui arrive': 0.0032,
    // L'écran Pas (galerie/maquettePas.ts).
    // La maquette a tiré deux points de la coupure verrouillée ailleurs que le registre.
    'la coupure': 0.001,
    // « 0 » et « 121 ms » sont de vrais textes, posés au pixel.
    'le pas choisi : son écran': 0.0017,
    // Des jauges placées par le registre : la note, la durée, le roulement (un nombre, pas un choix).
    'le pas choisi : ses réglages': 0.0033,
    // Le pas choisi y a son cadre blanc, que la maquette n'a pas.
    'le motif : son écran': 0.0026,
    // Les octaves sont un nombre : une jauge, là où la maquette a quatre segments.
    'le motif : ses réglages': 0.0026,
    // Modulation (mac/app/src/interface/ecrans/modulation/LISEZMOI.md dit chaque écart). La phase, que la
    // maquette ne montre pas, et les divisions à la place d'une jauge de vitesse.
    'Modulation : le LFO': 0.0081,
    // Le kick dessiné d'après ses frappes, pas d'après son onde.
    'Modulation : le suiveur': 0.022,
    // La courbe selon la loi du moteur, et les seize sources du « via ».
    'Modulation : le lien': 0.021,
    // L'écran Son (ecrans/son/LISEZMOI.md dit chaque écart). Les cellules tombent sur la maquette ; ce qui diffère
    // est dans les dessins, calculés d'après les réglages : les lois du moteur, et non les courbes de la maquette.
    // Les traces de chaque étage ont leur forme propre, et les effets leurs quatre salves.
    'Son : le fil': 0.06,
    // « 0 dt » (l'unité du registre), la jauge de l'unisson et la phase des copies.
    'Son : Osc 1': 0.0079,
    // Le triangle part de sa crête, comme à la DS.
    'Son : Osc 2': 0.019,
    // Les vraies tables d'ondes, en relief.
    'Son : Osc 3': 0.055,
    // Le lit du bruit et les harmoniques des vraies ondes ; « ⋯ » mène à la seconde face.
    'Son : Mélange': 0.0215,
    // La réponse selon lois.h, les raies des notes tenues, et « ⋯ ».
    'Son : Filtres': 0.0165,
    // La loi des enveloppes du moteur, et un point de plus au milieu de l'attaque.
    'Son : Enveloppes': 0.0495,
    // Pas de tête de lecture : le moteur de la scène ne dit pas où en est un LFO libre ; et huit formes au registre.
    'Son : LFO': 0.0029,
    // L'écran Batterie (mac/app/src/interface/ecrans/batterie/LISEZMOI.md dit chaque écart). L'onde est dessinée
    // d'après les réglages du Kick (aucun message ne porte la sienne), là où la maquette montre celle de la DS ;
    // et « Tel quel | Couches », qu'elle n'a pas.
    'Batterie : la forme du son': 0.048,
    // L'enveloppe suit la courbe du moteur et la hauteur la vitesse ; la maquette les dessine à sa façon.
    'Batterie : le corps': 0.0215,
    // La claque et le bruit sont des tirages : pas le même hasard que la maquette.
    'Batterie : la claque': 0.026,
    'Batterie : le bruit': 0.043,
    // La courbe « Lampe » du moteur.
    'Batterie : la couleur': 0.012,
    // Les noms et les voyants au pixel près.
    'Batterie : la grille': 0.0017,
    // Effets (ecrans/effets/LISEZMOI.md dit chaque écart). La courbe du moteur, là où la maquette en illustre une.
    'Effets : la saturation': 0.0082,
    // Le spectre derrière la courbe est celui de la Mélodie ; la maquette en a tiré un au hasard.
    'Effets : l’égaliseur': 0.036,
    // Des jauges placées par le registre (les voix sont un nombre, pas un choix).
    'Effets : le chorus': 0.0033,
    // Un autre tirage des grains, des points et des raies que celui de Python.
    'Effets : les grains': 0.056,
    'Effets : l’écho': 0.0016,
    'Effets : la réverbe': 0.013,
    'Effets : la largeur': 0.024,
    // Mixage (mac/app/src/interface/ecrans/mixage/LISEZMOI.md dit chaque écart). La maquette montre aux
    // vumètres du haut et de la colonne d'autres niveaux qu'à ceux des tranches : on a pris ceux des tranches.
    'Mixage : la barre, le moteur': 0.0015,
    'Mixage : les retours et le mixage': 0.0125,
    // Le morceau est dessiné d'après les notes ; la maquette le tirait du son.
    'Mixage : le morceau': 0.152,
    // « Avant pano » sous les envois de chaque piste (S46, S47) : le moteur l'a, la maquette non. 0,17 % à chacune.
    'Mixage : Basse': 0.0022,
    'Mixage : Mélodie': 0.0023,
    // Et des spectres et des niveaux arrondis au dixième.
    'Mixage : Accords': 0.0032,
    'Mixage : Batterie': 0.0033,
    // Et la maquette dessine une courbe d'égaliseur à une chaîne qui n'en a pas.
    'Mixage : Arpège': 0.0049,
    // Les parts des pistes viennent de leurs spectres ; la maquette les pesait par leurs crêtes. Et les deux bascules
    // du bout, le coupe-continu et le limiteur, qu'elle n'a pas (1,15 % sans elles).
    'Mixage : le général': 0.0155,
  };
  it.each(VUES_DU_CADRE)('$vue contre $planche.png', async ({ vue, planche, zones }) => {
    await ouvrir(vue);
    await g.photographier(join(DOSSIER, `${vue}.png`));
    // La barre réserve la largeur du plus long accord de la progression (Bmaj7 › Bm7), pour que la touche
    // de lecture ne bouge pas : tout le milieu est décalé. Sans cette réserve, il tombe sur la maquette.
    await g.executer(`document.querySelectorAll('.gabarit').forEach((e) => e.remove())`);
    const photo = join(DOSSIER, `${vue}-sans-reserve.png`);
    await g.photographier(photo);
    for (const [nom, zone] of Object.entries(zones)) {
      const ecarts = join(DOSSIER, 'ecarts', `${vue}-${nom.replace(/[^\p{L}\d]+/gu, '-')}.png`);
      const r = comparerAMaquette(photo, planche, { zone, ecarts });
      expect(r.part, `${planche}, ${nom}`).toBeLessThan(PERMIS[nom] ?? 0.0005);
    }
  });
});

describe('une fenêtre de n’importe quelle taille', () => {
  it.each([
    ['cadre-Main', 1180, 760],
    ['cadre-Importer', 1180, 760],
    ['cadre-Main', 1440, 760],
    ['cadre-Importer', 1440, 760],
    ['cadre-Importer', 1920, 1100],
    ['cadre-Sonotheque', 1180, 760],
    ['cadre-Sonotheque', 1440, 760],
    ['cadre-Sonotheque', 1920, 1100],
  ])('%s, %i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (vue, l, h) => {
    await ouvrir(vue, l, h);
    await g.photographier(join(DOSSIER, `${vue}-${l}-${h}.png`), l, h);
    const dehors = await g.executer<string[]>(`[...document.querySelectorAll('button, [role=slider]')]
      // Ce qu'une fenêtre étroite cache exprès (le swing, les diodes des voix) n'est pas à toucher.
      .filter((e) => e.checkVisibility() && e.closest('tbody, [role=rowgroup]') === null)
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
  });

  it('la touche de lecture ne bouge pas quand l’accord change', async () => {
    await ouvrir('cadre-Main');
    const places = new Set<number>();
    for (let pas = 0; pas < 64; pas += 4) {
      const x = await g.executer<number>(`(async () => {
        window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0, pas_morceau: ${pas},
          accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);
        await new Promise((ok) => requestAnimationFrame(ok));
        return document.querySelector('.lecture').getBoundingClientRect().x;
      })()`);
      places.add(x);
    }
    expect(places.size).toBe(1);
  });

  it('suivre une horloge reçue montre son tempo, et rien ne bouge', async () => {
    await ouvrir('cadre-Main');
    const voir = (message: string): Promise<{ x: number; mot: string; tempo: string; suivie: boolean }> =>
      g.executer(`(async () => {
        ${message}
        await new Promise((ok) => requestAnimationFrame(ok));
        const horloge = document.querySelector('header .horloge');
        return { x: document.querySelector('.lecture').getBoundingClientRect().x, mot: horloge.innerText,
          tempo: document.querySelector('header .grand').innerText, suivie: horloge.classList.contains('suivie') };
      })()`);
    const avant = await voir('');
    expect(avant).toMatchObject({ mot: 'INT', tempo: '124,0', suivie: false });
    expect(await voir(`document.querySelector('header .horloge').click();`)).toMatchObject({
      mot: 'EXT',
      tempo: '124,0',
      suivie: false,
    });
    const suivie = await voir(`window.galerie.dire([{ type: 'horloge_midi', etat: 2, tempo: 131.52 }]);`);
    expect(suivie).toMatchObject({ mot: 'EXT', tempo: '131,5', suivie: true });
    expect(suivie.x).toBe(avant.x);
    await g.photographier(join(DOSSIER, 'horloge-suivie.png'));
  });
});

describe('la souris et le clavier dans la barre', () => {
  const lire = (nom: string, attribut: string): Promise<string | null> =>
    g.executer(`document.querySelector('[aria-label="${nom}"]')?.getAttribute('${attribut}') ?? null`);

  it('le tempo se tape au dixième et se glisse', async () => {
    await ouvrir('cadre-Main');
    const [x, y] = await g.milieu('header [aria-label="Tempo"]');
    await g.cliquer(x, y, 2);
    await g.ecrire('130,4');
    await g.touche('Enter');
    expect(await lire('Tempo', 'aria-valuenow')).toBe('130.4');
    await g.glisser([
      [x, y],
      [x + 21, y],
    ]);
    expect(Number(await lire('Tempo', 'aria-valuenow'))).toBe(151.4);
  });

  it('les voix se comptent sur 32 d’un seul côté, sur 64 quand les deux jouent', async () => {
    const voir = (total: number): Promise<{ compte: string; bulle: string }> =>
      g.executer(`(async () => {
        window.galerie.dire([{ type: 'voix', total: ${total}, pistes: [${total}, 0, 0, 0, 0] }]);
        await new Promise((ok) => setTimeout(ok, 60));
        const e = document.querySelector('header .compte');
        return { compte: e.innerText, bulle: e.closest('[title]').title };
      })()`);
    // Tout le morceau à l'Atelier.
    await ouvrir('cadre-Main');
    expect(await voir(28)).toEqual({ compte: '28/32', bulle: CADRE.barre.voix(28, 32) });
    // Les Accords reviennent à la DS.
    await g.executer(`document.querySelector('[aria-label="${CADRE.onglets.cote}"] button').click()`);
    expect(await voir(37)).toEqual({ compte: '37/64', bulle: CADRE.barre.voix(37, 64) });
    expect((await voir(28)).compte).toBe('28/64');
    await g.photographier(join(DOSSIER, 'voix-des-deux-cotes.png'));
  });

  it('après un clic sur Couper, la barre d’espace reste à la lecture', async () => {
    await ouvrir('cadre-Main');
    const [x, y] = await g.milieu('[aria-label="Couper Basse"]');
    await g.cliquer(x, y);
    expect(await lire('Couper Basse', 'aria-pressed')).toBe('true');
    await g.touche(' ');
    // Elle jouait : elle s'arrête, et la Basse reste coupée.
    await g.executer(`new Promise((ok) => {
      const voir = () => (document.querySelector('.lecture.joue') === null ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
    expect(await lire('Couper Basse', 'aria-pressed')).toBe('true');
  });

  it('le menu du projet s’ouvre, se parcourt et se ferme au clavier', async () => {
    await ouvrir('cadre-Main');
    const [x, y] = await g.milieu('.projet');
    await g.cliquer(x, y);
    // Il s'ouvre une fois les projets récents lus, et prend le focus.
    await g.executer(`new Promise((ok) => {
      const voir = () => (document.activeElement.getAttribute('role') === 'option' ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
    expect(await g.executer('document.activeElement.innerText')).toBe(CADRE.menu.nouveau);
    await g.touche('End');
    await g.touche('Enter');
    expect(await g.executer(`document.querySelector('h1').innerText`)).toBe(IMPORTER.titre);
    expect(await g.executer(`document.querySelector('[role=listbox]')`)).toBeNull();
  });
});
